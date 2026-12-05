"""Prioritization heuristic engine: Priority = A * (S + E)."""

from __future__ import annotations

from typing import List

from app.domain.models import (
    EvaluatedDecisionSlot,
    PriorityRankingItem,
    RequirementStatus,
)


SCALE_DOCUMENTATION = {
    "scale": "1 (lowest) to 5 (highest)",
    "formula": "Priority Score = A * (S + E)",
    "A": "Ambiguity — degree of uncertainty or missing definition (1 = explicit & verified, 5 = missing or unbounded urgency/scope)",
    "S": "Scope impact — potential to reshape deliverables or trigger rework (1 = isolated detail, 5 = structural architecture/page scope)",
    "E": "Relative effort — comparative build/design sensitivity (1 = trivial tweak, 5 = major multi-component effort)",
    "disclaimer": "Heuristic prioritization score only; never predicts exact cost, hours, or deadlines.",
}


def compute_priority_score(ambiguity: int, scope_impact: int, relative_effort: int) -> int:
    a = max(1, min(5, ambiguity))
    s = max(1, min(5, scope_impact))
    e = max(1, min(5, relative_effort))
    return a * (s + e)


def build_priority_ranking(slots: List[EvaluatedDecisionSlot]) -> List[PriorityRankingItem]:
    """Rank unresolved decisions (Unclear and Missing) descending by Priority = A * (S + E)."""
    unresolved = [s for s in slots if s.status != RequirementStatus.CONFIRMED]
    unresolved.sort(
        key=lambda s: (
            -s.priority_score,
            0 if s.status == RequirementStatus.MISSING else 1,
            s.requirement_name,
        )
    )

    ranked: List[PriorityRankingItem] = []
    for idx, slot in enumerate(unresolved, start=1):
        a = slot.ambiguity_score
        s = slot.scope_impact_score
        e = slot.relative_effort_score
        formula_str = f"{a} * ({s} + {e}) = {slot.priority_score}"

        ambiguity_reason = (
            "No verified evidence exists in the client request."
            if slot.status == RequirementStatus.MISSING
            else f"Evidence ({slot.exact_evidence}) remains ambiguous or blocked."
        )
        scope_reason = f"Scope impact rated {s}/5 for {slot.category.lower()} decisions."
        effort_reason = f"Relative build sensitivity rated {e}/5."
        ranking_reason = (
            f"Ranked #{idx} among unresolved items with heuristic score {slot.priority_score} "
            f"({formula_str}) because {ambiguity_reason.lower()}"
        )

        ranked.append(
            PriorityRankingItem(
                rank=idx,
                slot_id=slot.slot_id,
                requirement_name=slot.requirement_name,
                status=slot.status,
                ambiguity_score=a,
                scope_impact_score=s,
                relative_effort_score=e,
                priority_score=slot.priority_score,
                formula_breakdown=formula_str,
                ambiguity_reason=ambiguity_reason,
                scope_impact_reason=scope_reason,
                relative_effort_reason=effort_reason,
                ranking_reason=ranking_reason,
            )
        )

    return ranked
