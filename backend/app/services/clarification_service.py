"""Clarification question generator and workflow state manager."""

from __future__ import annotations

from typing import Dict, List

from app.domain.models import (
    ClarificationItem,
    DecisionSlotDefinition,
    EvaluatedDecisionSlot,
    QuestionWorkflowStatus,
    RequirementStatus,
)


def generate_clarifications(
    slots: List[EvaluatedDecisionSlot],
    slot_definitions: Dict[str, DecisionSlotDefinition],
    existing_questions: List[ClarificationItem] | None = None,
) -> List[ClarificationItem]:
    """Generate copy-ready clarification questions strictly for Unclear or Missing slots.

    - Never asks questions for Confirmed slots.
    - Deduplicates by slot_id and normalized question text.
    - Preserves workflow status (Open -> Asked -> Answered -> Deferred) when re-evaluating.
    """
    existing_by_slot: Dict[str, ClarificationItem] = {
        q.slot_id: q for q in (existing_questions or [])
    }
    questions: List[ClarificationItem] = []
    seen_texts: set[str] = set()

    unresolved = [s for s in slots if s.status != RequirementStatus.CONFIRMED]
    unresolved.sort(key=lambda s: (-s.priority_score, s.requirement_name))

    for slot in unresolved:
        definition = slot_definitions.get(slot.slot_id)
        question_text = (
            slot.clarification_question
            or (definition.clarification_question if definition else "")
            or f"Could you clarify the requirements for {slot.requirement_name}?"
        ).strip()

        normalized = question_text.lower()
        if normalized in seen_texts:
            continue
        seen_texts.add(normalized)

        prior = existing_by_slot.get(slot.slot_id)
        workflow_status = prior.workflow_status if prior else QuestionWorkflowStatus.OPEN

        questions.append(
            ClarificationItem(
                question_id=prior.question_id if prior else f"q-{slot.slot_id}",
                slot_id=slot.slot_id,
                requirement_name=slot.requirement_name,
                question=question_text,
                why_it_matters=slot.why_it_matters,
                suggested_options=list(slot.suggested_options),
                workflow_status=workflow_status,
                priority_score=slot.priority_score,
            )
        )

    return questions


def update_question_workflow_status(
    questions: List[ClarificationItem],
    question_id: str,
    new_status: QuestionWorkflowStatus,
) -> List[ClarificationItem]:
    """Transition a clarification question across Open -> Asked -> Answered -> Deferred."""
    updated: List[ClarificationItem] = []
    for q in questions:
        if q.question_id == question_id:
            updated.append(
                ClarificationItem(
                    question_id=q.question_id,
                    slot_id=q.slot_id,
                    requirement_name=q.requirement_name,
                    question=q.question,
                    why_it_matters=q.why_it_matters,
                    suggested_options=list(q.suggested_options),
                    workflow_status=new_status,
                    priority_score=q.priority_score,
                )
            )
        else:
            updated.append(q)
    return updated
