"""Tests for deterministic requirement classification rules (Section 16A)."""

from app.core.classification_engine import classify_decision_slot
from app.core.decision_slots import load_decision_slots, slots_by_id
from app.core.vague_terms import detect_vague_terms
from app.domain.models import (
    CandidateInterpretation,
    EvidenceSpan,
    RequirementStatus,
    SourceType,
)

SLOTS = slots_by_id(load_decision_slots())


def test_explicitly_supported_requirement_is_confirmed():
    text = "Build a modern, mobile-friendly website quickly."
    start = text.index("website")
    span = EvidenceSpan(
        span_id="s1",
        text="website",
        start_offset=start,
        end_offset=start + len("website"),
        slot_id="website_purpose",
        source_type=SourceType.ORIGINAL_REQUEST,
    )
    cand = CandidateInterpretation(
        candidate_id="c1",
        slot_id="website_purpose",
        interpretation="Client requests a website",
        pass1_entailed=True,
        pass2_entailed=True,
        supporting_span_ids=["s1"],
    )
    status, evidence, _, ambiguity = classify_decision_slot(
        slot=SLOTS["website_purpose"],
        verified_spans=[span],
        rejected_spans=[],
        candidates=[cand],
        vague_terms=[],
        has_conflicting_evidence=False,
    )
    assert status == RequirementStatus.CONFIRMED
    assert evidence == '"website"'
    assert ambiguity == 1


def test_vague_wording_blocks_confirmation():
    text = "Build a modern, mobile-friendly website quickly."
    start = text.index("modern")
    span = EvidenceSpan(
        span_id="s-mod",
        text="modern",
        start_offset=start,
        end_offset=start + len("modern"),
        slot_id="design_style",
        source_type=SourceType.ORIGINAL_REQUEST,
    )
    vague = [
        vt for vt in detect_vague_terms(text, SourceType.ORIGINAL_REQUEST) if vt.slot_id == "design_style"
    ]
    cand = CandidateInterpretation(
        candidate_id="c-mod",
        slot_id="design_style",
        interpretation="Minimalist style",
        pass1_entailed=True,
        pass2_entailed=True,
        supporting_span_ids=["s-mod"],
    )
    status, evidence, reason, _ = classify_decision_slot(
        slot=SLOTS["design_style"],
        verified_spans=[span],
        rejected_spans=[],
        candidates=[cand],
        vague_terms=vague,
        has_conflicting_evidence=False,
    )
    assert status == RequirementStatus.UNCLEAR
    assert evidence == '"modern"'
    assert "vague" in reason.lower()


def test_no_evidence_is_missing():
    status, evidence, _, ambiguity = classify_decision_slot(
        slot=SLOTS["page_count"],
        verified_spans=[],
        rejected_spans=[],
        candidates=[],
        vague_terms=[],
        has_conflicting_evidence=False,
    )
    assert status == RequirementStatus.MISSING
    assert evidence == "No evidence"
    assert ambiguity == 5


def test_multiple_surviving_candidates_is_unclear():
    text = "Need a portal or brochure site."
    span = EvidenceSpan("s1", "portal or brochure site", 7, 30, "website_purpose", SourceType.ORIGINAL_REQUEST)
    c1 = CandidateInterpretation("c1", "website_purpose", "Client portal", True, True, ["s1"])
    c2 = CandidateInterpretation("c2", "website_purpose", "Brochure site", True, True, ["s1"])
    status, _, reason, _ = classify_decision_slot(
        slot=SLOTS["website_purpose"],
        verified_spans=[span],
        rejected_spans=[],
        candidates=[c1, c2],
        vague_terms=[],
        has_conflicting_evidence=False,
    )
    assert status == RequirementStatus.UNCLEAR
    assert "multiple" in reason.lower()


def test_conflicting_evidence_is_unclear():
    span = EvidenceSpan("s1", "5 pages", 0, 7, "page_count", SourceType.ORIGINAL_REQUEST)
    c1 = CandidateInterpretation("c1", "page_count", "5 pages", True, True, ["s1"])
    status, _, reason, _ = classify_decision_slot(
        slot=SLOTS["page_count"],
        verified_spans=[span],
        rejected_spans=[],
        candidates=[c1],
        vague_terms=[],
        has_conflicting_evidence=True,
    )
    assert status == RequirementStatus.UNCLEAR
    assert "conflicting" in reason.lower()


def test_disagreement_between_judging_passes_is_unclear():
    span = EvidenceSpan("s1", "launch soon", 0, 11, "deadline", SourceType.ORIGINAL_REQUEST)
    cand = CandidateInterpretation(
        candidate_id="c1",
        slot_id="deadline",
        interpretation="Launch within 2 weeks",
        pass1_entailed=True,
        pass2_entailed=False,
        supporting_span_ids=["s1"],
    )
    status, _, reason, _ = classify_decision_slot(
        slot=SLOTS["deadline"],
        verified_spans=[span],
        rejected_spans=[],
        candidates=[cand],
        vague_terms=[],
        has_conflicting_evidence=False,
    )
    assert status == RequirementStatus.UNCLEAR
    assert "disagreed" in reason.lower()


def test_related_but_insufficient_evidence_is_unclear():
    span = EvidenceSpan("s1", "some animations", 0, 15, "required_features", SourceType.ORIGINAL_REQUEST)
    cand = CandidateInterpretation(
        candidate_id="c1",
        slot_id="required_features",
        interpretation="Interactive micro-animations",
        pass1_entailed=False,
        pass2_entailed=False,
        supporting_span_ids=["s1"],
    )
    status, _, reason, _ = classify_decision_slot(
        slot=SLOTS["required_features"],
        verified_spans=[span],
        rejected_spans=[],
        candidates=[cand],
        vague_terms=[],
        has_conflicting_evidence=False,
    )
    assert status == RequirementStatus.UNCLEAR
    assert "insufficient" in reason.lower()
