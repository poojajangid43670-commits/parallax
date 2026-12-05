"""Core analysis and reply resolution orchestration service."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Dict, List, Optional

from app.config import Settings
from app.core.classification_engine import classify_decision_slot
from app.core.decision_slots import load_decision_slots, slots_by_id
from app.core.evidence_verifier import verify_evidence_spans
from app.core.prioritization import build_priority_ranking, compute_priority_score
from app.core.vague_terms import detect_vague_terms, load_vague_term_rules
from app.domain.models import (
    AnalysisSession,
    ClarificationItem,
    DecisionSlotDefinition,
    EvaluatedDecisionSlot,
    EvidenceSpan,
    QuestionWorkflowStatus,
    RequirementStatus,
    SourceType,
    SpanVerificationResult,
    VagueTermMatch,
)
from app.services.ai_provider import (
    AIExtractionOutput,
    AIProvider,
    AIProviderError,
    AIReplyEvaluationOutput,
    AISlotProposal,
    ConservativeFallbackExtractor,
)
from app.services.clarification_service import generate_clarifications


class AnalysisService:
    """Coordinates AI extraction/fallback with deterministic verification and rules."""

    def __init__(self, settings: Settings, ai_provider: Optional[AIProvider] = None) -> None:
        self._settings = settings
        self._ai_provider = ai_provider
        self._fallback = ConservativeFallbackExtractor()
        self._slot_defs = load_decision_slots(settings.decision_slots_config_path or None)
        self._slot_map = slots_by_id(self._slot_defs)
        self._vague_rules = load_vague_term_rules(settings.vague_terms_config_path or None)

    @property
    def slot_definitions(self) -> List[DecisionSlotDefinition]:
        return list(self._slot_defs)

    def analyze_request(
        self,
        raw_request: str,
        title: Optional[str] = None,
        client_name: Optional[str] = None,
    ) -> AnalysisSession:
        now = datetime.now(timezone.utc).isoformat()
        session_id = f"an-{uuid.uuid4().hex[:12]}"

        ai_fallback_mode = False
        ai_provider_used = "conservative-fallback"
        ai_status_message = "AI provider not configured; running deterministic fallback mode."

        extraction: Optional[AIExtractionOutput] = None
        if self._ai_provider and self._ai_provider.is_configured():
            try:
                extraction = self._ai_provider.extract_candidates(raw_request, self._slot_defs)
                ai_provider_used = extraction.provider_name
                ai_status_message = "AI extraction completed and verified deterministically."
            except AIProviderError as exc:
                ai_fallback_mode = True
                ai_provider_used = "conservative-fallback"
                ai_status_message = f"Fallback mode active: {exc}"
        else:
            ai_fallback_mode = True

        if extraction is None:
            extraction = self._fallback.extract_candidates(raw_request, self._slot_defs)

        vague_matches = detect_vague_terms(
            raw_request, SourceType.ORIGINAL_REQUEST, self._vague_rules
        )
        vague_by_slot: Dict[str, List[VagueTermMatch]] = {}
        for vt in vague_matches:
            vague_by_slot.setdefault(vt.slot_id, []).append(vt)

        source_texts = {SourceType.ORIGINAL_REQUEST: raw_request}
        evaluated_slots: List[EvaluatedDecisionSlot] = []
        all_verified_spans: List[EvidenceSpan] = []
        all_rejected_spans: List[SpanVerificationResult] = []

        for slot_def in self._slot_defs:
            proposal = extraction.proposals_by_slot.get(
                slot_def.slot_id, AISlotProposal(slot_id=slot_def.slot_id)
            )
            verified_spans, rejected_spans = verify_evidence_spans(
                spans=proposal.spans,
                source_texts=source_texts,
                valid_slots=self._slot_map,
                expected_slot_id=slot_def.slot_id,
            )
            all_verified_spans.extend(verified_spans)
            all_rejected_spans.extend(rejected_spans)

            slot_vague_terms = vague_by_slot.get(slot_def.slot_id, [])

            # If vague terms exist for this slot without already-captured verified spans,
            # attach verified spans from the exact vague phrase offsets so Evidence Breakdown displays them!
            for vt in slot_vague_terms:
                already_covered = any(
                    sp.start_offset <= vt.start_offset and sp.end_offset >= vt.end_offset
                    for sp in verified_spans
                )
                if not already_covered:
                    vt_span = EvidenceSpan(
                        span_id=f"vt-{slot_def.slot_id}-{vt.start_offset}",
                        text=vt.phrase,
                        start_offset=vt.start_offset,
                        end_offset=vt.end_offset,
                        slot_id=slot_def.slot_id,
                        source_type=SourceType.ORIGINAL_REQUEST,
                    )
                    vt_verified, _ = verify_evidence_spans(
                        [vt_span], source_texts, self._slot_map, slot_def.slot_id
                    )
                    verified_spans.extend(vt_verified)
                    all_verified_spans.extend(vt_verified)

            status, exact_evidence, reason, ambiguity = classify_decision_slot(
                slot=slot_def,
                verified_spans=verified_spans,
                rejected_spans=rejected_spans,
                candidates=proposal.candidates,
                vague_terms=slot_vague_terms,
                has_conflicting_evidence=proposal.has_conflicting_evidence,
            )

            priority = compute_priority_score(
                ambiguity=ambiguity,
                scope_impact=slot_def.default_scope_impact,
                relative_effort=slot_def.default_relative_effort,
            )

            clarification_q = (
                None if status == RequirementStatus.CONFIRMED else slot_def.clarification_question
            )

            evaluated_slots.append(
                EvaluatedDecisionSlot(
                    slot_id=slot_def.slot_id,
                    requirement_name=slot_def.requirement_name,
                    category=slot_def.category,
                    status=status,
                    exact_evidence=exact_evidence,
                    evidence_span_ids=[s.span_id for s in verified_spans],
                    verified_spans=verified_spans,
                    rejected_spans=rejected_spans,
                    candidate_interpretations=proposal.candidates,
                    vague_terms=slot_vague_terms,
                    has_conflicting_evidence=proposal.has_conflicting_evidence,
                    reason_for_classification=reason,
                    ambiguity_score=ambiguity,
                    scope_impact_score=slot_def.default_scope_impact,
                    relative_effort_score=slot_def.default_relative_effort,
                    priority_score=priority,
                    clarification_question=clarification_q,
                    why_it_matters=slot_def.why_it_matters,
                    suggested_options=list(slot_def.suggested_options),
                )
            )

        priority_ranking = build_priority_ranking(evaluated_slots)
        clarifications = generate_clarifications(evaluated_slots, self._slot_map)

        clean_title = (title or "").strip() or "Website Scope Analysis"
        clean_client = (client_name or "").strip() or "Client Inquiry"

        return AnalysisSession(
            session_id=session_id,
            title=clean_title,
            client_name=clean_client,
            original_request=raw_request,
            created_at=now,
            updated_at=now,
            ai_provider_used=ai_provider_used,
            ai_fallback_mode=ai_fallback_mode,
            ai_status_message=ai_status_message,
            slots=evaluated_slots,
            verified_spans=all_verified_spans,
            rejected_spans=all_rejected_spans,
            vague_terms=vague_matches,
            priority_ranking=priority_ranking,
            clarifications=clarifications,
        )

    def resolve_reply(
        self,
        session: AnalysisSession,
        slot_id: str,
        client_reply: str,
        working_assumption: Optional[str] = None,
    ) -> tuple[AnalysisSession, List[EvidenceSpan], List[SpanVerificationResult]]:
        """Re-evaluate affected decision slot using verified reply spans only.

        Working assumptions are stored separately and NEVER confirm a requirement.
        """
        if slot_id not in self._slot_map:
            raise ValueError(f"Unknown decision slot '{slot_id}'.")

        slot_def = self._slot_map[slot_id]
        target_slot = next((s for s in session.slots if s.slot_id == slot_id), None)
        if target_slot is None:
            raise ValueError(f"Decision slot '{slot_id}' not found in session.")

        now = datetime.now(timezone.utc).isoformat()
        updated_assumptions = list(session.working_assumptions)
        if working_assumption and working_assumption.strip():
            note = working_assumption.strip()
            if note not in updated_assumptions:
                updated_assumptions.append(note)

        # If only a working assumption was provided with an empty reply, do NOT modify slot status!
        if not client_reply.strip():
            updated_session = AnalysisSession(
                session_id=session.session_id,
                title=session.title,
                client_name=session.client_name,
                original_request=session.original_request,
                created_at=session.created_at,
                updated_at=now,
                ai_provider_used=session.ai_provider_used,
                ai_fallback_mode=session.ai_fallback_mode,
                ai_status_message=session.ai_status_message,
                slots=list(session.slots),
                verified_spans=list(session.verified_spans),
                rejected_spans=list(session.rejected_spans),
                vague_terms=list(session.vague_terms),
                priority_ranking=list(session.priority_ranking),
                clarifications=list(session.clarifications),
                working_assumptions=updated_assumptions,
                client_replies=list(session.client_replies),
            )
            return updated_session, [], []

        ai_fallback_mode = session.ai_fallback_mode
        ai_provider_used = session.ai_provider_used
        ai_status_message = session.ai_status_message

        reply_eval: Optional[AIReplyEvaluationOutput] = None
        if self._ai_provider and self._ai_provider.is_configured():
            try:
                reply_eval = self._ai_provider.evaluate_reply(
                    original_request=session.original_request,
                    client_reply=client_reply,
                    slot=slot_def,
                    existing_spans=target_slot.verified_spans,
                )
                ai_provider_used = reply_eval.provider_name
                ai_fallback_mode = False
                ai_status_message = "Reply evaluated with Gemini and verified deterministically."
            except AIProviderError as exc:
                ai_fallback_mode = True
                ai_provider_used = "conservative-fallback"
                ai_status_message = f"Fallback mode active during reply resolution: {exc}"
        else:
            ai_fallback_mode = True

        if reply_eval is None:
            reply_eval = self._fallback.evaluate_reply(
                original_request=session.original_request,
                client_reply=client_reply,
                slot=slot_def,
                existing_spans=target_slot.verified_spans,
            )

        reply_source_texts = {SourceType.CLIENT_REPLY: client_reply}
        reply_verified, reply_rejected = verify_evidence_spans(
            spans=reply_eval.spans,
            source_texts=reply_source_texts,
            valid_slots=self._slot_map,
            expected_slot_id=slot_id,
        )

        reply_vague_all = detect_vague_terms(client_reply, SourceType.CLIENT_REPLY, self._vague_rules)
        reply_vague_for_slot = [vt for vt in reply_vague_all if vt.slot_id == slot_id]

        # Ensure any vague term in the reply is also recorded as a verified span so it shows in evidence
        for vt in reply_vague_for_slot:
            covered = any(
                sp.start_offset <= vt.start_offset and sp.end_offset >= vt.end_offset
                for sp in reply_verified
            )
            if not covered:
                vt_span = EvidenceSpan(
                    span_id=f"vt-rep-{slot_id}-{vt.start_offset}",
                    text=vt.phrase,
                    start_offset=vt.start_offset,
                    end_offset=vt.end_offset,
                    slot_id=slot_id,
                    source_type=SourceType.CLIENT_REPLY,
                )
                vt_ok, _ = verify_evidence_spans(
                    [vt_span], reply_source_texts, self._slot_map, slot_id
                )
                reply_verified.extend(vt_ok)

        # Combine verified spans: if reply adds valid concrete evidence and no conflict,
        # resolve prior vague-only blockers if the reply itself has no vague blockers!
        if reply_eval.conflicts_with_original:
            combined_spans = list(target_slot.verified_spans) + reply_verified
            combined_vague = list(target_slot.vague_terms) + reply_vague_for_slot
            combined_candidates = reply_eval.candidates
            has_conflict = True
        elif reply_verified and not reply_vague_for_slot:
            # New non-vague reply evidence supersedes earlier vague-only blockers for this slot
            non_vague_orig_spans = [
                sp
                for sp in target_slot.verified_spans
                if not any(vt.phrase.lower() == sp.text.lower() for vt in target_slot.vague_terms)
            ]
            combined_spans = non_vague_orig_spans + reply_verified
            combined_vague = []
            combined_candidates = reply_eval.candidates
            has_conflict = False
        else:
            combined_spans = list(target_slot.verified_spans) + reply_verified
            combined_vague = list(target_slot.vague_terms) + reply_vague_for_slot
            combined_candidates = list(target_slot.candidate_interpretations) + reply_eval.candidates
            has_conflict = target_slot.has_conflicting_evidence or reply_eval.conflicts_with_original

        status, exact_evidence, reason, ambiguity = classify_decision_slot(
            slot=slot_def,
            verified_spans=combined_spans,
            rejected_spans=list(target_slot.rejected_spans) + reply_rejected,
            candidates=combined_candidates,
            vague_terms=combined_vague,
            has_conflicting_evidence=has_conflict,
        )

        priority = compute_priority_score(
            ambiguity=ambiguity,
            scope_impact=target_slot.scope_impact_score,
            relative_effort=target_slot.relative_effort_score,
        )

        updated_slot = EvaluatedDecisionSlot(
            slot_id=target_slot.slot_id,
            requirement_name=target_slot.requirement_name,
            category=target_slot.category,
            status=status,
            exact_evidence=exact_evidence,
            evidence_span_ids=[s.span_id for s in combined_spans],
            verified_spans=combined_spans,
            rejected_spans=list(target_slot.rejected_spans) + reply_rejected,
            candidate_interpretations=combined_candidates,
            vague_terms=combined_vague,
            has_conflicting_evidence=has_conflict,
            reason_for_classification=reason,
            ambiguity_score=ambiguity,
            scope_impact_score=target_slot.scope_impact_score,
            relative_effort_score=target_slot.relative_effort_score,
            priority_score=priority,
            clarification_question=(
                None if status == RequirementStatus.CONFIRMED else slot_def.clarification_question
            ),
            why_it_matters=target_slot.why_it_matters,
            suggested_options=list(target_slot.suggested_options),
        )

        updated_slots = [
            updated_slot if s.slot_id == slot_id else s for s in session.slots
        ]

        # Transition matching clarification item to Answered when client reply was submitted
        updated_clarifications_input: List[ClarificationItem] = []
        for q in session.clarifications:
            if q.slot_id == slot_id:
                updated_clarifications_input.append(
                    ClarificationItem(
                        question_id=q.question_id,
                        slot_id=q.slot_id,
                        requirement_name=q.requirement_name,
                        question=q.question,
                        why_it_matters=q.why_it_matters,
                        suggested_options=list(q.suggested_options),
                        workflow_status=QuestionWorkflowStatus.ANSWERED,
                        priority_score=priority,
                    )
                )
            else:
                updated_clarifications_input.append(q)

        new_priority_ranking = build_priority_ranking(updated_slots)
        new_clarifications = generate_clarifications(
            updated_slots, self._slot_map, updated_clarifications_input
        )

        updated_replies = list(session.client_replies) + [
            {
                "slot_id": slot_id,
                "previous_status": target_slot.status.value,
                "new_status": status.value,
                "verified_reply_spans": [s.text for s in reply_verified],
                "timestamp": now,
            }
        ]

        updated_session = AnalysisSession(
            session_id=session.session_id,
            title=session.title,
            client_name=session.client_name,
            original_request=session.original_request,
            created_at=session.created_at,
            updated_at=now,
            ai_provider_used=ai_provider_used,
            ai_fallback_mode=ai_fallback_mode,
            ai_status_message=ai_status_message,
            slots=updated_slots,
            verified_spans=list(session.verified_spans) + reply_verified,
            rejected_spans=list(session.rejected_spans) + reply_rejected,
            vague_terms=list(session.vague_terms) + reply_vague_for_slot,
            priority_ranking=new_priority_ranking,
            clarifications=new_clarifications,
            working_assumptions=updated_assumptions,
            client_replies=updated_replies,
        )
        return updated_session, reply_verified, reply_rejected
