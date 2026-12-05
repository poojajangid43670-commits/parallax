"""Zero-dependency Python 3.11 unittest suite verifying all PARALLAX backend rules.

Executes directly with `python3 -m unittest backend/tests/run_stdlib_tests.py`
even when FastAPI/Pydantic/pytest are not installed in the host container.
"""

from __future__ import annotations

import json
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.config import Settings
from app.core.classification_engine import classify_decision_slot
from app.core.decision_slots import load_decision_slots, slots_by_id
from app.core.evidence_verifier import verify_evidence_span, verify_evidence_spans
from app.core.prioritization import build_priority_ranking, compute_priority_score
from app.core.vague_terms import detect_vague_terms
from app.domain.models import (
    CandidateInterpretation,
    DeliverableItem,
    EvidenceSpan,
    QuestionWorkflowStatus,
    RequirementStatus,
    SourceType,
)
from app.services.ai_provider import (
    AIInvalidResponseError,
    AIProvider,
    AITimeoutError,
    AIUnavailableError,
)
from app.services.analysis_service import AnalysisService
from app.services.brief_service import generate_project_brief
from app.services.clarification_service import update_question_workflow_status
from app.services.gemini_provider import GeminiProvider
from app.services.serializer import (
    hydrate_session_from_payload,
    serialize_analyze_response,
    serialize_brief_response,
)


class _FailingAIProvider(AIProvider):
    def __init__(self, exc: Exception) -> None:
        self._exc = exc

    @property
    def name(self) -> str:
        return "mock-failing-ai"

    def is_configured(self) -> bool:
        return True

    def extract_candidates(self, raw_request, slots):
        raise self._exc

    def evaluate_reply(self, original_request, client_reply, slot, existing_spans):
        raise self._exc


class TestClassificationRules(unittest.TestCase):
    def setUp(self):
        self.slots = slots_by_id(load_decision_slots())

    def test_explicit_entailed_confirmed(self):
        text = "Build a modern, mobile-friendly website quickly."
        idx = text.index("website")
        span = EvidenceSpan("s1", "website", idx, idx + 7, "website_purpose", SourceType.ORIGINAL_REQUEST)
        cand = CandidateInterpretation("c1", "website_purpose", "Website requested", True, True, ["s1"])
        status, ev, _, amb = classify_decision_slot(self.slots["website_purpose"], [span], [], [cand], [])
        self.assertEqual(status, RequirementStatus.CONFIRMED)
        self.assertEqual(ev, '"website"')
        self.assertEqual(amb, 1)

    def test_vague_wording_blocks_confirmation(self):
        text = "Build a modern website quickly."
        idx = text.index("modern")
        span = EvidenceSpan("s1", "modern", idx, idx + 6, "design_style", SourceType.ORIGINAL_REQUEST)
        vague = [v for v in detect_vague_terms(text, SourceType.ORIGINAL_REQUEST) if v.slot_id == "design_style"]
        cand = CandidateInterpretation("c1", "design_style", "Minimalist", True, True, ["s1"])
        status, ev, reason, _ = classify_decision_slot(self.slots["design_style"], [span], [], [cand], vague)
        self.assertEqual(status, RequirementStatus.UNCLEAR)
        self.assertEqual(ev, '"modern"')
        self.assertIn("vague", reason.lower())

    def test_no_evidence_is_missing(self):
        status, ev, _, amb = classify_decision_slot(self.slots["page_count"], [], [], [], [])
        self.assertEqual(status, RequirementStatus.MISSING)
        self.assertEqual(ev, "No evidence")
        self.assertEqual(amb, 5)

    def test_multiple_interpretations_is_unclear(self):
        span = EvidenceSpan("s1", "portal or store", 0, 15, "website_purpose", SourceType.ORIGINAL_REQUEST)
        c1 = CandidateInterpretation("c1", "website_purpose", "Portal", True, True, ["s1"])
        c2 = CandidateInterpretation("c2", "website_purpose", "Store", True, True, ["s1"])
        status, _, _, _ = classify_decision_slot(self.slots["website_purpose"], [span], [], [c1, c2], [])
        self.assertEqual(status, RequirementStatus.UNCLEAR)

    def test_conflicting_evidence_is_unclear(self):
        span = EvidenceSpan("s1", "5 pages", 0, 7, "page_count", SourceType.ORIGINAL_REQUEST)
        c1 = CandidateInterpretation("c1", "page_count", "5 pages", True, True, ["s1"])
        status, _, _, _ = classify_decision_slot(
            self.slots["page_count"], [span], [], [c1], [], has_conflicting_evidence=True
        )
        self.assertEqual(status, RequirementStatus.UNCLEAR)

    def test_pass_disagreement_is_unclear(self):
        span = EvidenceSpan("s1", "soon", 0, 4, "deadline", SourceType.ORIGINAL_REQUEST)
        c1 = CandidateInterpretation("c1", "deadline", "2 weeks", True, False, ["s1"])
        status, _, reason, _ = classify_decision_slot(self.slots["deadline"], [span], [], [c1], [])
        self.assertEqual(status, RequirementStatus.UNCLEAR)
        self.assertIn("disagreed", reason.lower())

    def test_related_but_insufficient_evidence_is_unclear(self):
        span = EvidenceSpan("s1", "some animations", 0, 15, "required_features", SourceType.ORIGINAL_REQUEST)
        c1 = CandidateInterpretation("c1", "required_features", "Custom animations", False, False, ["s1"])
        status, _, reason, _ = classify_decision_slot(self.slots["required_features"], [span], [], [c1], [])
        self.assertEqual(status, RequirementStatus.UNCLEAR)
        self.assertIn("insufficient", reason.lower())


class TestEvidenceVerifier(unittest.TestCase):
    def setUp(self):
        self.slots = slots_by_id(load_decision_slots())
        self.orig = "Build a modern, mobile-friendly website quickly."
        self.reply = "We need 5 pages and launch on June 15."

    def test_valid_exact_span(self):
        idx = self.orig.index("website")
        span = EvidenceSpan("sp1", "website", idx, idx + 7, "website_purpose", SourceType.ORIGINAL_REQUEST)
        res = verify_evidence_span(span, {SourceType.ORIGINAL_REQUEST: self.orig}, self.slots)
        self.assertTrue(res.is_valid)

    def test_incorrect_offsets(self):
        span = EvidenceSpan("sp2", "website", 0, 7, "website_purpose", SourceType.ORIGINAL_REQUEST)
        res = verify_evidence_span(span, {SourceType.ORIGINAL_REQUEST: self.orig}, self.slots)
        self.assertFalse(res.is_valid)

    def test_invented_phrase(self):
        span = EvidenceSpan("sp3", "Stripe payments", 0, 15, "integrations", SourceType.ORIGINAL_REQUEST)
        res = verify_evidence_span(span, {SourceType.ORIGINAL_REQUEST: self.orig}, self.slots)
        self.assertFalse(res.is_valid)

    def test_paraphrased_phrase(self):
        idx = self.orig.index("mobile-friendly")
        span = EvidenceSpan("sp4", "responsive layout", idx, idx + 15, "mobile_responsiveness", SourceType.ORIGINAL_REQUEST)
        verified, rejected = verify_evidence_spans([span], {SourceType.ORIGINAL_REQUEST: self.orig}, self.slots)
        self.assertEqual(len(verified), 0)
        self.assertEqual(len(rejected), 1)

    def test_wrong_source_rejected(self):
        idx = self.reply.index("5 pages")
        span = EvidenceSpan("sp5", "5 pages", idx, idx + 7, "page_count", SourceType.ORIGINAL_REQUEST)
        res = verify_evidence_span(
            span,
            {SourceType.ORIGINAL_REQUEST: self.orig, SourceType.CLIENT_REPLY: self.reply},
            self.slots,
        )
        self.assertFalse(res.is_valid)


class TestReplyResolutionAndWorkflow(unittest.TestCase):
    def setUp(self):
        self.service = AnalysisService(settings=Settings(gemini_api_key=""))

    def test_reply_answers_missing_question(self):
        session = self.service.analyze_request("Build a modern, mobile-friendly website quickly.")
        updated, verified_reply, _ = self.service.resolve_reply(
            session, "page_count", "We need 5 pages: Home, About, Services, Work, Contact."
        )
        slot = next(s for s in updated.slots if s.slot_id == "page_count")
        self.assertEqual(slot.status, RequirementStatus.CONFIRMED)
        self.assertIn("5 pages", slot.exact_evidence)
        self.assertGreaterEqual(len(verified_reply), 1)

    def test_vague_reply_remains_unclear(self):
        session = self.service.analyze_request("Build a modern, mobile-friendly website quickly.")
        updated, _, _ = self.service.resolve_reply(session, "deadline", "We need it asap!")
        slot = next(s for s in updated.slots if s.slot_id == "deadline")
        self.assertEqual(slot.status, RequirementStatus.UNCLEAR)

    def test_conflicting_reply_is_unclear(self):
        session = self.service.analyze_request("Build a 5 pages website.")
        updated, _, _ = self.service.resolve_reply(session, "page_count", "Actually make it 12 pages.")
        slot = next(s for s in updated.slots if s.slot_id == "page_count")
        self.assertEqual(slot.status, RequirementStatus.UNCLEAR)
        self.assertTrue(slot.has_conflicting_evidence)

    def test_unrelated_reply_does_not_confirm(self):
        session = self.service.analyze_request("Build a modern, mobile-friendly website quickly.")
        updated, _, _ = self.service.resolve_reply(session, "content_responsibility", "Sounds great, thanks!")
        slot = next(s for s in updated.slots if s.slot_id == "content_responsibility")
        self.assertEqual(slot.status, RequirementStatus.MISSING)

    def test_working_assumption_never_confirms(self):
        session = self.service.analyze_request("Build a modern, mobile-friendly website quickly.")
        updated, _, _ = self.service.resolve_reply(
            session, "hosting_deployment", "", working_assumption="Assume client uses Vercel."
        )
        slot = next(s for s in updated.slots if s.slot_id == "hosting_deployment")
        self.assertEqual(slot.status, RequirementStatus.MISSING)
        self.assertIn("Assume client uses Vercel.", updated.working_assumptions)

    def test_workflow_transitions_open_asked_answered_deferred(self):
        session = self.service.analyze_request("Build a modern, mobile-friendly website quickly.")
        q = session.clarifications[0]
        self.assertEqual(q.workflow_status, QuestionWorkflowStatus.OPEN)
        asked = update_question_workflow_status(session.clarifications, q.question_id, QuestionWorkflowStatus.ASKED)
        self.assertEqual(asked[0].workflow_status, QuestionWorkflowStatus.ASKED)
        deferred = update_question_workflow_status(asked, q.question_id, QuestionWorkflowStatus.DEFERRED)
        self.assertEqual(deferred[0].workflow_status, QuestionWorkflowStatus.DEFERRED)


class TestPrioritizationAndBrief(unittest.TestCase):
    def test_priority_formula_and_brief_rules(self):
        self.assertEqual(compute_priority_score(5, 5, 4), 45)
        service = AnalysisService(settings=Settings(gemini_api_key=""))
        session = service.analyze_request("Build a modern, mobile-friendly website quickly.")
        session.working_assumptions.append("Assume English copy only.")

        ranking = build_priority_ranking(session.slots)
        scores = [item.priority_score for item in ranking]
        self.assertEqual(scores, sorted(scores, reverse=True))

        brief = generate_project_brief(
            session,
            edited_deliverables=[
                DeliverableItem("d1", "Website requested", False, "website_purpose", '"website"'),
                DeliverableItem("d2", "Sneaky unconfirmed page count", False, "page_count", ""),
            ],
        )
        confirmed_ids = {s.slot_id for s in brief.confirmed_requirements}
        self.assertEqual(confirmed_ids, {"website_purpose", "mobile_responsiveness"})
        self.assertEqual([d.linked_slot_id for d in brief.deliverables_checklist], ["website_purpose"])
        self.assertEqual(brief.working_assumptions, ["Assume English copy only."])
        self.assertEqual(len(brief.to_be_confirmed), 13)


class TestFallbackAndSerializerContracts(unittest.TestCase):
    def test_ai_errors_trigger_conservative_fallback(self):
        for exc in (
            AIUnavailableError("No key"),
            AIInvalidResponseError("Bad JSON"),
            AITimeoutError("Timeout"),
        ):
            service = AnalysisService(
                settings=Settings(gemini_api_key="dummy"),
                ai_provider=_FailingAIProvider(exc),
            )
            session = service.analyze_request("Build a modern, mobile-friendly website quickly.")
            self.assertTrue(session.ai_fallback_mode)
            payload = serialize_analyze_response(session)
            self.assertEqual(payload["summary_counts"]["Confirmed"], 2)
            self.assertEqual(payload["summary_counts"]["Unclear"], 2)
            self.assertEqual(payload["summary_counts"]["Missing"], 11)
            self.assertEqual(len(payload["analysis"]["requirements"]), 15)

    def test_gemini_provider_handles_invalid_json(self):
        provider = GeminiProvider(Settings(gemini_api_key="test-key"))
        with self.assertRaises(AIInvalidResponseError):
            provider._parse_json_dict("not valid json {")
        with self.assertRaises(AIInvalidResponseError):
            provider._parse_json_dict("[]")

    def test_gemini_provider_handles_timeout(self):
        provider = GeminiProvider(Settings(gemini_api_key="test-key", ai_timeout_seconds=0.1))
        with patch("urllib.request.urlopen", side_effect=TimeoutError("timed out")):
            with self.assertRaises(AITimeoutError):
                provider._call_gemini_rest("sys", "user")

    def test_stateless_session_hydration_and_brief_serialization(self):
        service = AnalysisService(settings=Settings(gemini_api_key=""))
        session = service.analyze_request("Build a modern, mobile-friendly website quickly.")
        payload = serialize_analyze_response(session)
        rehydrated = hydrate_session_from_payload(payload["session"], service)
        self.assertEqual(rehydrated.session_id, session.session_id)
        brief_resp = serialize_brief_response(generate_project_brief(rehydrated), rehydrated)
        self.assertEqual(len(brief_resp["confirmed_requirements"]), 2)
        self.assertEqual(brief_resp["to_be_confirmed_label"], "To be confirmed")
        # Ensure JSON-serializable end-to-end
        json.dumps(payload)
        json.dumps(brief_resp)


if __name__ == "__main__":
    unittest.main(verbosity=2)
