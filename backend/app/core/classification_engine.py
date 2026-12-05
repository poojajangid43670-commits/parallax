"""Deterministic requirement classification engine.

Final authority over requirement status (Confirmed, Unclear, Missing).
AI suggestions cannot bypass these deterministic rules.
"""

from __future__ import annotations

from typing import List, Optional, Tuple

from app.domain.models import (
    CandidateInterpretation,
    DecisionSlotDefinition,
    EvidenceSpan,
    RequirementStatus,
    SpanVerificationResult,
    VagueTermMatch,
)


def classify_decision_slot(
    slot: DecisionSlotDefinition,
    verified_spans: List[EvidenceSpan],
    rejected_spans: List[SpanVerificationResult],
    candidates: List[CandidateInterpretation],
    vague_terms: List[VagueTermMatch],
    has_conflicting_evidence: bool = False,
) -> Tuple[RequirementStatus, str, str, int]:
    """Classify a decision slot deterministically.

    Returns:
        (status, exact_evidence_display, reason_for_classification, ambiguity_score)
    """
    verified_span_ids = {s.span_id for s in verified_spans}

    # Filter out assumptions and candidates lacking verified spans
    grounded_candidates = [
        c
        for c in candidates
        if not c.is_assumption
        and any(sid in verified_span_ids for sid in c.supporting_span_ids)
    ]

    # Condition 1 & 2: Candidate survives ONLY if entailed in BOTH independent passes
    surviving_candidates = [
        c
        for c in grounded_candidates
        if c.pass1_entailed and c.pass2_entailed
    ]

    blocking_vague_terms = [vt for vt in vague_terms if vt.blocks_confirmation]

    # Case C: MISSING — no verified source span supports this decision
    if len(verified_spans) == 0:
        reason = "No verified source span supports this decision slot."
        if rejected_spans:
            reason += f" ({len(rejected_spans)} unverified span(s) were rejected.)"
        return RequirementStatus.MISSING, "No evidence", reason, 5

    # Format exact verbatim evidence string from verified spans
    unique_quotes: List[str] = []
    for span in verified_spans:
        quoted = f'"{span.text}"'
        if quoted not in unique_quotes:
            unique_quotes.append(quoted)
    exact_evidence_display = ", ".join(unique_quotes)

    # Case B: UNCLEAR checks (strictly enforced in order)
    if has_conflicting_evidence:
        return (
            RequirementStatus.UNCLEAR,
            exact_evidence_display,
            "Conflicting evidence exists across client statements for this decision slot.",
            5,
        )

    if len(blocking_vague_terms) > 0:
        phrases = ", ".join(f'"{vt.phrase}"' for vt in blocking_vague_terms)
        return (
            RequirementStatus.UNCLEAR,
            exact_evidence_display,
            f"Vague-term blocker detected ({phrases}); subjective wording cannot confirm concrete requirements.",
            4 if len(verified_spans) > 0 and slot.slot_id != "deadline" else 5,
        )

    if len(grounded_candidates) == 0:
        return (
            RequirementStatus.UNCLEAR,
            exact_evidence_display,
            "Related wording exists, but no non-assumption candidate interpretation is entailed by verified spans.",
            4,
        )

    if len(surviving_candidates) == 0:
        # Check if passes disagreed or failed entailment
        pass1_only = any(c.pass1_entailed and not c.pass2_entailed for c in grounded_candidates)
        pass2_only = any(c.pass2_entailed and not c.pass1_entailed for c in grounded_candidates)
        if pass1_only or pass2_only:
            return (
                RequirementStatus.UNCLEAR,
                exact_evidence_display,
                "Independent judging passes disagreed on whether the evidence explicitly entails the requirement.",
                4,
            )
        return (
            RequirementStatus.UNCLEAR,
            exact_evidence_display,
            "Evidence is related but insufficient to explicitly entail a single interpretation in both judging passes.",
            4,
        )

    if len(surviving_candidates) > 1:
        return (
            RequirementStatus.UNCLEAR,
            exact_evidence_display,
            f"Multiple candidate interpretations ({len(surviving_candidates)}) survive; ambiguity must be resolved.",
            4,
        )

    # Case A: CONFIRMED — ALL 5 conditions satisfied
    winning: CandidateInterpretation = surviving_candidates[0]
    return (
        RequirementStatus.CONFIRMED,
        exact_evidence_display,
        f"Confirmed: single interpretation ('{winning.interpretation}') explicitly entailed across both judging passes with verified evidence and no vague-term blockers or conflicts.",
        1,
    )
