"""Tests for deterministic evidence span verification (Section 16B)."""

from app.core.decision_slots import load_decision_slots, slots_by_id
from app.core.evidence_verifier import verify_evidence_span, verify_evidence_spans
from app.domain.models import EvidenceSpan, SourceType

SLOTS = slots_by_id(load_decision_slots())
ORIGINAL = "Build a modern, mobile-friendly website quickly."
REPLY = "We need 5 pages and launch on June 15."


def test_valid_exact_span():
    start = ORIGINAL.index("mobile-friendly")
    span = EvidenceSpan(
        span_id="sp-1",
        text="mobile-friendly",
        start_offset=start,
        end_offset=start + len("mobile-friendly"),
        slot_id="mobile_responsiveness",
        source_type=SourceType.ORIGINAL_REQUEST,
    )
    res = verify_evidence_span(span, {SourceType.ORIGINAL_REQUEST: ORIGINAL}, SLOTS)
    assert res.is_valid is True
    assert res.failure_reason is None


def test_incorrect_offsets_rejected():
    span = EvidenceSpan(
        span_id="sp-bad-offset",
        text="website",
        start_offset=0,
        end_offset=7,
        slot_id="website_purpose",
        source_type=SourceType.ORIGINAL_REQUEST,
    )
    res = verify_evidence_span(span, {SourceType.ORIGINAL_REQUEST: ORIGINAL}, SLOTS)
    assert res.is_valid is False
    assert "mismatch" in (res.failure_reason or "").lower()


def test_invented_phrase_rejected():
    span = EvidenceSpan(
        span_id="sp-invented",
        text="e-commerce checkout",
        start_offset=0,
        end_offset=19,
        slot_id="required_features",
        source_type=SourceType.ORIGINAL_REQUEST,
    )
    res = verify_evidence_span(span, {SourceType.ORIGINAL_REQUEST: ORIGINAL}, SLOTS)
    assert res.is_valid is False


def test_paraphrased_phrase_rejected():
    start = ORIGINAL.index("mobile-friendly")
    span = EvidenceSpan(
        span_id="sp-paraphrase",
        text="responsive layout",
        start_offset=start,
        end_offset=start + len("mobile-friendly"),
        slot_id="mobile_responsiveness",
        source_type=SourceType.ORIGINAL_REQUEST,
    )
    verified, rejected = verify_evidence_spans(
        [span], {SourceType.ORIGINAL_REQUEST: ORIGINAL}, SLOTS
    )
    assert len(verified) == 0
    assert len(rejected) == 1


def test_wrong_source_rejected():
    start = REPLY.index("5 pages")
    span = EvidenceSpan(
        span_id="sp-wrong-src",
        text="5 pages",
        start_offset=start,
        end_offset=start + len("5 pages"),
        slot_id="page_count",
        source_type=SourceType.ORIGINAL_REQUEST,  # Wrongly claims original request
    )
    res = verify_evidence_span(
        span,
        {SourceType.ORIGINAL_REQUEST: ORIGINAL, SourceType.CLIENT_REPLY: REPLY},
        SLOTS,
    )
    assert res.is_valid is False
