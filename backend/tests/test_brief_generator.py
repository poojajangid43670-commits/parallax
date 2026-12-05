"""Tests for strict Confirmed-only Project Brief generation (Section 16D)."""

from app.config import Settings
from app.domain.models import RequirementStatus
from app.services.analysis_service import AnalysisService
from app.services.brief_service import generate_project_brief


def test_brief_strictly_separates_confirmed_unclear_missing_and_assumptions():
    service = AnalysisService(settings=Settings(gemini_api_key=""))
    session = service.analyze_request("Build a modern, mobile-friendly website quickly.")
    session.working_assumptions.append("Assume standard contact form unless specified.")

    brief = generate_project_brief(session)

    confirmed_ids = {s.slot_id for s in brief.confirmed_requirements}
    tbc_ids = {s.slot_id for s in brief.to_be_confirmed}

    assert confirmed_ids == {"website_purpose", "mobile_responsiveness"}
    assert "design_style" in tbc_ids
    assert "deadline" in tbc_ids
    assert "page_count" in tbc_ids
    assert "content_responsibility" in tbc_ids

    # Confirmed scope & deliverables must only contain Confirmed slots
    assert all(s.status == RequirementStatus.CONFIRMED for s in brief.confirmed_requirements)
    assert all(d.linked_slot_id in confirmed_ids for d in brief.deliverables_checklist)

    # Working assumptions remain separate and never enter confirmed_scope
    assert brief.working_assumptions == ["Assume standard contact form unless specified."]
    assert all("Assume standard contact form" not in item for item in brief.confirmed_scope)
