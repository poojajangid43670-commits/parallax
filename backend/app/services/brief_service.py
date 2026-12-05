"""Project Brief Generator enforcing strict Confirmed-only eligibility rules."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import List, Optional

from app.domain.models import (
    AnalysisSession,
    DeliverableItem,
    ProjectBriefData,
    RequirementStatus,
)


def generate_project_brief(
    session: AnalysisSession,
    edited_overview: Optional[str] = None,
    edited_deliverables: Optional[List[DeliverableItem]] = None,
    edited_working_assumptions: Optional[List[str]] = None,
) -> ProjectBriefData:
    """Compile an editable project brief from verified session state.

    STRICT RULES:
    - Only Confirmed requirements enter confirmed_requirements, confirmed_scope,
      and auto-generated deliverables_checklist.
    - Unclear and Missing requirements remain in unresolved_decisions / to_be_confirmed.
    - Working assumptions remain strictly separate and never count as confirmed scope.
    """
    confirmed = [s for s in session.slots if s.status == RequirementStatus.CONFIRMED]
    unresolved = [s for s in session.slots if s.status != RequirementStatus.CONFIRMED]
    confirmed_slot_ids = {s.slot_id for s in confirmed}

    confirmed_scope = [
        f"{slot.requirement_name} — Verified evidence: {slot.exact_evidence}"
        for slot in confirmed
    ]

    if edited_deliverables is not None:
        # Keep only user deliverables that do NOT smuggle an unconfirmed slot as confirmed
        deliverables = [
            d
            for d in edited_deliverables
            if not d.linked_slot_id or d.linked_slot_id in confirmed_slot_ids
        ]
    else:
        deliverables = [
            DeliverableItem(
                deliverable_id=f"del-{slot.slot_id}",
                text=f"{slot.requirement_name} (evidenced by {slot.exact_evidence})",
                completed=False,
                linked_slot_id=slot.slot_id,
                verified_evidence=slot.exact_evidence,
            )
            for slot in confirmed
        ]

    default_overview = (
        f'Project "{session.title}" ({session.client_name}). '
        f"{len(confirmed)} website requirement(s) confirmed from verified client evidence; "
        f"{len(unresolved)} item(s) remain To be confirmed before fixed scope lock."
    )

    assumptions = (
        list(edited_working_assumptions)
        if edited_working_assumptions is not None
        else list(session.working_assumptions)
    )

    return ProjectBriefData(
        project_overview=(edited_overview.strip() if edited_overview and edited_overview.strip() else default_overview),
        confirmed_requirements=confirmed,
        deliverables_checklist=deliverables,
        confirmed_scope=confirmed_scope,
        unresolved_decisions=unresolved,
        to_be_confirmed=unresolved,
        working_assumptions=assumptions,
        open_questions=list(session.clarifications),
        generated_at=datetime.now(timezone.utc).isoformat(),
    )
