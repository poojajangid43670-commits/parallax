"""Deterministic evidence verification engine.

Every evidence span proposed by an AI provider or extractor must pass strict
independent verification against the exact original source text before it can
participate in classification.
"""

from __future__ import annotations

from typing import Dict, Iterable, List, Set, Tuple

from app.domain.models import (
    DecisionSlotDefinition,
    EvidenceSpan,
    SourceType,
    SpanVerificationResult,
)


def verify_evidence_span(
    span: EvidenceSpan,
    source_texts: Dict[SourceType, str],
    valid_slots: Dict[str, DecisionSlotDefinition],
    expected_slot_id: str | None = None,
) -> SpanVerificationResult:
    """Verify a single evidence span against all 5 deterministic integrity rules."""
    # Rule 3: Source exists and matches expected source buffer
    if span.source_type not in source_texts:
        return SpanVerificationResult(
            is_valid=False,
            span=span,
            failure_reason=f"Source buffer '{span.source_type.value}' is not present in this session.",
        )

    source_text = source_texts[span.source_type]

    # Rule 5: Relevance — slot must be configured and match expected slot if scoped
    if span.slot_id not in valid_slots:
        return SpanVerificationResult(
            is_valid=False,
            span=span,
            failure_reason=f"Unknown decision slot '{span.slot_id}'.",
        )

    if expected_slot_id is not None and span.slot_id != expected_slot_id:
        return SpanVerificationResult(
            is_valid=False,
            span=span,
            failure_reason=(
                f"Span slot_id '{span.slot_id}' does not match evaluated slot '{expected_slot_id}'."
            ),
        )

    # Rule 1: Offsets must be valid bounds
    if (
        not isinstance(span.start_offset, int)
        or not isinstance(span.end_offset, int)
        or span.start_offset < 0
        or span.end_offset <= span.start_offset
        or span.end_offset > len(source_text)
    ):
        return SpanVerificationResult(
            is_valid=False,
            span=span,
            failure_reason=(
                f"Invalid character offsets [{span.start_offset}, {span.end_offset}) "
                f"for source length {len(source_text)}."
            ),
        )

    # Rule 4: Non-empty, non-whitespace-only span
    if not span.text or not span.text.strip():
        return SpanVerificationResult(
            is_valid=False,
            span=span,
            failure_reason="Evidence span text cannot be empty or whitespace.",
        )

    # Rule 2 & 4: Exact slice match — never invent, paraphrase, or silently rewrite
    actual_slice = source_text[span.start_offset : span.end_offset]
    if actual_slice != span.text:
        return SpanVerificationResult(
            is_valid=False,
            span=span,
            failure_reason=(
                f"Extracted text mismatch: expected exact slice '{actual_slice}' "
                f"at [{span.start_offset}:{span.end_offset}], got '{span.text}'."
            ),
        )

    return SpanVerificationResult(is_valid=True, span=span, failure_reason=None)


def verify_evidence_spans(
    spans: Iterable[EvidenceSpan],
    source_texts: Dict[SourceType, str],
    valid_slots: Dict[str, DecisionSlotDefinition],
    expected_slot_id: str | None = None,
) -> Tuple[List[EvidenceSpan], List[SpanVerificationResult]]:
    """Verify a batch of spans, separating verified spans from rejected ones."""
    verified: List[EvidenceSpan] = []
    rejected: List[SpanVerificationResult] = []
    seen_ids: Set[str] = set()

    for span in spans:
        if span.span_id in seen_ids:
            rejected.append(
                SpanVerificationResult(
                    is_valid=False,
                    span=span,
                    failure_reason=f"Duplicate span_id '{span.span_id}'.",
                )
            )
            continue

        result = verify_evidence_span(
            span=span,
            source_texts=source_texts,
            valid_slots=valid_slots,
            expected_slot_id=expected_slot_id,
        )
        if result.is_valid:
            seen_ids.add(span.span_id)
            verified.append(span)
        else:
            rejected.append(result)

    return verified, rejected
