"""Tests for client reply re-evaluation and working assumption rules (Section 16C)."""

from app.config import Settings
from app.domain.models import QuestionWorkflowStatus, RequirementStatus
from app.services.analysis_service import AnalysisService


def _make_service() -> AnalysisService:
    return AnalysisService(settings=Settings(gemini_api_key=""))


def test_reply_explicitly_answers_missing_question():
    service = _make_service()
    session = service.analyze_request("Build a modern, mobile-friendly website quickly.")

    page_slot_before = next(s for s in session.slots if s.slot_id == "page_count")
    assert page_slot_before.status == RequirementStatus.MISSING

    updated, verified_reply, _ = service.resolve_reply(
        session=session,
        slot_id="page_count",
        client_reply="We need 5 pages: Home, About, Services, Work, Contact.",
    )
    page_slot_after = next(s for s in updated.slots if s.slot_id == "page_count")
    assert page_slot_after.status == RequirementStatus.CONFIRMED
    assert "5 pages" in page_slot_after.exact_evidence
    assert len(verified_reply) >= 1


def test_vague_reply_keeps_slot_unclear():
    service = _make_service()
    session = service.analyze_request("Build a modern, mobile-friendly website quickly.")

    updated, _, _ = service.resolve_reply(
        session=session,
        slot_id="deadline",
        client_reply="We really need it asap!",
    )
    deadline_slot = next(s for s in updated.slots if s.slot_id == "deadline")
    assert deadline_slot.status == RequirementStatus.UNCLEAR


def test_conflicting_reply_marks_slot_unclear():
    service = _make_service()
    session = service.analyze_request("Build a 5 pages website.")
    page_slot_before = next(s for s in session.slots if s.slot_id == "page_count")
    assert page_slot_before.status == RequirementStatus.CONFIRMED

    updated, _, _ = service.resolve_reply(
        session=session,
        slot_id="page_count",
        client_reply="Actually let's make it 12 pages instead.",
    )
    page_slot_after = next(s for s in updated.slots if s.slot_id == "page_count")
    assert page_slot_after.status == RequirementStatus.UNCLEAR
    assert page_slot_after.has_conflicting_evidence is True


def test_unrelated_reply_does_not_confirm_slot():
    service = _make_service()
    session = service.analyze_request("Build a modern, mobile-friendly website quickly.")

    updated, _, _ = service.resolve_reply(
        session=session,
        slot_id="content_responsibility",
        client_reply="Thanks, looking forward to working together!",
    )
    content_slot = next(s for s in updated.slots if s.slot_id == "content_responsibility")
    assert content_slot.status == RequirementStatus.MISSING


def test_working_assumption_never_confirms_requirement():
    service = _make_service()
    session = service.analyze_request("Build a modern, mobile-friendly website quickly.")

    updated, _, _ = service.resolve_reply(
        session=session,
        slot_id="hosting_deployment",
        client_reply="",
        working_assumption="Assume client will host on Vercel.",
    )
    hosting_slot = next(s for s in updated.slots if s.slot_id == "hosting_deployment")
    assert hosting_slot.status == RequirementStatus.MISSING
    assert "Assume client will host on Vercel." in updated.working_assumptions
    assert updated.clarifications[0].workflow_status != QuestionWorkflowStatus.ANSWERED
