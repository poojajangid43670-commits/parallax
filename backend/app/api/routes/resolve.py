"""POST /api/v1/resolve endpoint."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status

from app.api.dependencies import get_analysis_service
from app.domain.models import RequirementStatus
from app.schemas.request import ResolveRequest
from app.schemas.response import ResolveResponse
from app.services.analysis_service import AnalysisService
from app.services.serializer import (
    compute_summary_counts,
    hydrate_session_from_payload,
    serialize_clarification,
    serialize_priority_item,
    serialize_rejected_span,
    serialize_session_state,
    serialize_slot,
    serialize_span,
    session_to_frontend_analysis,
)

router = APIRouter(prefix="/api/v1", tags=["Resolution"])


@router.post("/resolve", response_model=ResolveResponse)
def resolve_client_reply(
    payload: ResolveRequest,
    service: AnalysisService = Depends(get_analysis_service),
) -> dict:
    try:
        session = hydrate_session_from_payload(payload.session or {}, service)
        prior_slot = next((s for s in session.slots if s.slot_id == payload.slot_id), None)
        if prior_slot is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Decision slot '{payload.slot_id}' was not found in session.",
            )

        updated_session, reply_verified, reply_rejected = service.resolve_reply(
            session=session,
            slot_id=payload.slot_id,
            client_reply=payload.client_reply,
            working_assumption=payload.working_assumption,
        )
    except HTTPException:
        raise
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc

    updated_slot = next(s for s in updated_session.slots if s.slot_id == payload.slot_id)
    vague_phrase = updated_slot.vague_terms[0].phrase if updated_slot.vague_terms else None
    extracted_evidence = (
        reply_verified[0].text
        if reply_verified
        else (updated_slot.verified_spans[0].text if updated_slot.verified_spans else None)
    )

    return {
        "source": "api",
        "requirementId": updated_slot.slot_id,
        "previousStatus": prior_slot.status.value,
        "proposedStatus": updated_slot.status.value,
        "extractedEvidence": extracted_evidence,
        "vagueTerm": vague_phrase,
        "explanation": updated_slot.reason_for_classification,
        "canConfirm": updated_slot.status == RequirementStatus.CONFIRMED,
        "verified_reply_evidence": [serialize_span(sp) for sp in reply_verified],
        "rejected_reply_evidence": [serialize_rejected_span(r) for r in reply_rejected],
        "updated_slots": [serialize_slot(s) for s in updated_session.slots],
        "updated_statuses": {s.slot_id: s.status.value for s in updated_session.slots},
        "updated_priority_ranking": [
            serialize_priority_item(p) for p in updated_session.priority_ranking
        ],
        "updated_clarification_questions": [
            serialize_clarification(q) for q in updated_session.clarifications
        ],
        "updated_workflow_state": {
            q.slot_id: q.workflow_status.value for q in updated_session.clarifications
        },
        "working_assumptions": list(updated_session.working_assumptions),
        "summary_counts": compute_summary_counts(updated_session.slots),
        "ai_fallback_mode": updated_session.ai_fallback_mode,
        "ai_status_message": updated_session.ai_status_message,
        "session": serialize_session_state(updated_session),
        "analysis": session_to_frontend_analysis(updated_session),
    }
