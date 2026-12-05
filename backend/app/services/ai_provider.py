"""AI Provider interface and conservative fallback extractor."""

from __future__ import annotations

import re
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Dict, List, Optional

from app.domain.models import (
    CandidateInterpretation,
    DecisionSlotDefinition,
    EvidenceSpan,
    SourceType,
)


class AIProviderError(Exception):
    """Base error for AI provider failures."""


class AIUnavailableError(AIProviderError):
    """Raised when the AI service or API key is not available."""


class AITimeoutError(AIProviderError):
    """Raised when the AI service times out."""


class AIRateLimitError(AIProviderError):
    """Raised when the AI service returns HTTP 429 / quota limit."""


class AIInvalidResponseError(AIProviderError):
    """Raised when the AI response is empty, malformed JSON, or fails schema validation."""


@dataclass
class AISlotProposal:
    slot_id: str
    spans: List[EvidenceSpan] = field(default_factory=list)
    candidates: List[CandidateInterpretation] = field(default_factory=list)
    has_conflicting_evidence: bool = False


@dataclass
class AIExtractionOutput:
    provider_name: str
    proposals_by_slot: Dict[str, AISlotProposal] = field(default_factory=dict)


@dataclass
class AIReplyEvaluationOutput:
    provider_name: str
    slot_id: str
    spans: List[EvidenceSpan] = field(default_factory=list)
    candidates: List[CandidateInterpretation] = field(default_factory=list)
    conflicts_with_original: bool = False


class AIProvider(ABC):
    """Pluggable provider interface so Gemini can be swapped without changing core logic."""

    @property
    @abstractmethod
    def name(self) -> str:
        """Human-readable provider identifier."""

    @abstractmethod
    def is_configured(self) -> bool:
        """Whether credentials and runtime config are present."""

    @abstractmethod
    def extract_candidates(
        self,
        raw_request: str,
        slots: List[DecisionSlotDefinition],
    ) -> AIExtractionOutput:
        """Extract candidate interpretations and exact text spans with two-pass entailment."""

    @abstractmethod
    def evaluate_reply(
        self,
        original_request: str,
        client_reply: str,
        slot: DecisionSlotDefinition,
        existing_spans: List[EvidenceSpan],
    ) -> AIReplyEvaluationOutput:
        """Evaluate a pasted client reply against a target decision slot."""


def _find_span(
    text: str,
    pattern: re.Pattern[str],
    slot_id: str,
    source_type: SourceType,
    span_prefix: str,
    idx: int,
) -> Optional[EvidenceSpan]:
    match = pattern.search(text)
    if not match:
        return None
    return EvidenceSpan(
        span_id=f"{span_prefix}-{slot_id}-{idx}",
        text=text[match.start() : match.end()],
        start_offset=match.start(),
        end_offset=match.end(),
        slot_id=slot_id,
        source_type=source_type,
    )


class ConservativeFallbackExtractor:
    """Deterministic, non-inventive extractor used when Gemini AI is unavailable.

    Never invents interpretations or guesses meaning for vague terms.
    """

    _SLOT_PATTERNS: Dict[str, List[tuple[re.Pattern[str], str, bool]]] = {
        # (regex, interpretation_template, explicit_entailment)
        "website_purpose": [
            (
                re.compile(
                    r"\b(e-?commerce\s+store|online\s+store|marketing\s+website|portfolio\s+website|landing\s+page|company\s+website|website|web\s+app|site)\b",
                    re.IGNORECASE,
                ),
                "Client requests a {match}",
                True,
            ),
        ],
        "mobile_responsiveness": [
            (
                re.compile(
                    r"\b(mobile-friendly|mobile\s+responsive|responsive\s+design|responsive|mobile\s+devices)\b",
                    re.IGNORECASE,
                ),
                "Mobile responsiveness required ({match})",
                True,
            ),
        ],
        "page_count": [
            (
                re.compile(
                    r"\b(\d+\s*(?:-\s*\d+\s*)?(?:pages?|screens?|views?)|single[\s-]page|one[\s-]page)\b",
                    re.IGNORECASE,
                ),
                "Scope specifies {match}",
                True,
            ),
        ],
        "design_style": [
            (
                re.compile(
                    r"\b(figma\s+(?:file|design|mockups?)|https?://\S+)\b",
                    re.IGNORECASE,
                ),
                "Visual reference provided ({match})",
                True,
            ),
            (
                re.compile(
                    r"\b(modern|attractive|professional|clean|sleek)\b",
                    re.IGNORECASE,
                ),
                "Subjective style descriptor ({match})",
                False,
            ),
        ],
        "branding_assets": [
            (
                re.compile(
                    r"\b(brand\s+guidelines|brand\s+kit|style\s+guide|existing\s+logo)\b",
                    re.IGNORECASE,
                ),
                "Branding asset status stated ({match})",
                True,
            ),
        ],
        "required_features": [
            (
                re.compile(
                    r"\b(blog|cms|wordpress|webflow|shopify|user\s+accounts?|login|dashboard|booking|catalog)\b",
                    re.IGNORECASE,
                ),
                "Feature explicitly requested ({match})",
                True,
            ),
            (
                re.compile(r"\b(simple|user-friendly|easy\s+to\s+use)\b", re.IGNORECASE),
                "Broad usability phrase ({match})",
                False,
            ),
        ],
        "forms_interactions": [
            (
                re.compile(
                    r"\b(contact\s+form|lead\s+form|inquiry\s+form|newsletter\s+signup|signup\s+form)\b",
                    re.IGNORECASE,
                ),
                "Form interaction requested ({match})",
                True,
            ),
        ],
        "content_responsibility": [
            (
                re.compile(
                    r"\b((?:we|client)\s+will\s+provide\s+(?:all\s+)?(?:written\s+)?(?:copy|content|text)|copy\s+is\s+ready|copywriting\s+included)\b",
                    re.IGNORECASE,
                ),
                "Content ownership specified ({match})",
                True,
            ),
        ],
        "media_responsibility": [
            (
                re.compile(
                    r"\b((?:we|client)\s+will\s+provide\s+(?:product\s+)?(?:photos|images|photography)|stock\s+photos)\b",
                    re.IGNORECASE,
                ),
                "Media responsibility stated ({match})",
                True,
            ),
        ],
        "integrations": [
            (
                re.compile(
                    r"\b(stripe|paypal|hubspot|calendly|google\s+analytics|mailchimp)\b",
                    re.IGNORECASE,
                ),
                "Specific integration named ({match})",
                True,
            ),
            (
                re.compile(r"\b(seamless)\b", re.IGNORECASE),
                "Unspecified integration expectation ({match})",
                False,
            ),
        ],
        "seo_requirements": [
            (
                re.compile(
                    r"\b(301\s+redirects|meta\s+tags|sitemap|technical\s+seo|seo)\b",
                    re.IGNORECASE,
                ),
                "SEO item mentioned ({match})",
                True,
            ),
        ],
        "deadline": [
            (
                re.compile(
                    r"\b((?:january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{1,2}(?:st|nd|rd|th)?(?:\s*,?\s*\d{4})?|\d+\s*(?:weeks?|days?|months?)|\d{4}-\d{2}-\d{2})\b",
                    re.IGNORECASE,
                ),
                "Concrete timeline stated ({match})",
                True,
            ),
            (
                re.compile(r"\b(quickly|asap|soon|fast)\b", re.IGNORECASE),
                "Unbounded urgency term ({match})",
                False,
            ),
        ],
        "hosting_deployment": [
            (
                re.compile(
                    r"\b(vercel|netlify|cloudflare|aws|webflow\s+hosting|wordpress\s+hosting|domain\s+and\s+hosting)\b",
                    re.IGNORECASE,
                ),
                "Hosting target specified ({match})",
                True,
            ),
        ],
        "maintenance_support": [
            (
                re.compile(
                    r"\b(monthly\s+maintenance|ongoing\s+support|post-launch\s+support|handoff\s+only)\b",
                    re.IGNORECASE,
                ),
                "Support expectation stated ({match})",
                True,
            ),
        ],
    }

    def extract_candidates(
        self,
        raw_request: str,
        slots: List[DecisionSlotDefinition],
    ) -> AIExtractionOutput:
        proposals: Dict[str, AISlotProposal] = {}

        for slot in slots:
            rules = self._SLOT_PATTERNS.get(slot.slot_id, [])
            spans: List[EvidenceSpan] = []
            candidates: List[CandidateInterpretation] = []

            for idx, (pattern, template, explicit_entail) in enumerate(rules, start=1):
                span = _find_span(
                    text=raw_request,
                    pattern=pattern,
                    slot_id=slot.slot_id,
                    source_type=SourceType.ORIGINAL_REQUEST,
                    span_prefix="fb-req",
                    idx=idx,
                )
                if span is not None:
                    spans.append(span)
                    candidates.append(
                        CandidateInterpretation(
                            candidate_id=f"cand-{slot.slot_id}-{idx}",
                            slot_id=slot.slot_id,
                            interpretation=template.format(match=span.text),
                            pass1_entailed=explicit_entail,
                            pass2_entailed=explicit_entail,
                            supporting_span_ids=[span.span_id],
                            is_assumption=False,
                        )
                    )

            proposals[slot.slot_id] = AISlotProposal(
                slot_id=slot.slot_id,
                spans=spans,
                candidates=candidates,
                has_conflicting_evidence=False,
            )

        return AIExtractionOutput(provider_name="conservative-fallback", proposals_by_slot=proposals)

    def evaluate_reply(
        self,
        original_request: str,
        client_reply: str,
        slot: DecisionSlotDefinition,
        existing_spans: List[EvidenceSpan],
    ) -> AIReplyEvaluationOutput:
        rules = self._SLOT_PATTERNS.get(slot.slot_id, [])
        spans: List[EvidenceSpan] = []
        candidates: List[CandidateInterpretation] = []

        for idx, (pattern, template, explicit_entail) in enumerate(rules, start=1):
            span = _find_span(
                text=client_reply,
                pattern=pattern,
                slot_id=slot.slot_id,
                source_type=SourceType.CLIENT_REPLY,
                span_prefix="fb-rep",
                idx=idx,
            )
            if span is not None:
                spans.append(span)
                candidates.append(
                    CandidateInterpretation(
                        candidate_id=f"rep-cand-{slot.slot_id}-{idx}",
                        slot_id=slot.slot_id,
                        interpretation=template.format(match=span.text),
                        pass1_entailed=explicit_entail,
                        pass2_entailed=explicit_entail,
                        supporting_span_ids=[span.span_id],
                        is_assumption=False,
                    )
                )

        # Check simple conflict between different explicit answers in original vs reply
        conflicts = False
        if existing_spans and spans:
            orig_nums = {
                n for s in existing_spans for n in re.findall(r"\b\d+\b", s.text)
            }
            rep_nums = {n for s in spans for n in re.findall(r"\b\d+\b", s.text)}
            if orig_nums and rep_nums and orig_nums != rep_nums:
                conflicts = True

        return AIReplyEvaluationOutput(
            provider_name="conservative-fallback",
            slot_id=slot.slot_id,
            spans=spans,
            candidates=candidates,
            conflicts_with_original=conflicts,
        )
