"""Configurable vague-term detection engine."""

from __future__ import annotations

import json
import re
from dataclasses import dataclass
from pathlib import Path
from typing import List, Optional

from app.domain.models import SourceType, VagueTermMatch


@dataclass(frozen=True)
class VagueTermRule:
    phrase: str
    slot_id: str
    why_vague: str
    what_needs_clarification: str
    blocks_confirmation: bool = True


DEFAULT_VAGUE_TERM_RULES: List[VagueTermRule] = [
    VagueTermRule(
        phrase="modern",
        slot_id="design_style",
        why_vague='"modern" is subjective and does not specify layout density, typography, color direction, or reference sites.',
        what_needs_clarification="Ask for 2–3 reference websites or an existing design kit/style guide.",
    ),
    VagueTermRule(
        phrase="simple",
        slot_id="required_features",
        why_vague='"simple" often hides unstated interactive workflows, edge states, or page requirements.',
        what_needs_clarification="Confirm the exact pages, user actions, and features needed for launch.",
    ),
    VagueTermRule(
        phrase="attractive",
        slot_id="design_style",
        why_vague='"attractive" reflects personal taste without concrete visual benchmarks or brand assets.',
        what_needs_clarification="Request example websites and existing brand guidelines.",
    ),
    VagueTermRule(
        phrase="professional",
        slot_id="design_style",
        why_vague='"professional" does not specify visual tone, imagery ownership, or brand assets.',
        what_needs_clarification="Clarify brand materials, tone, and reference examples.",
    ),
    VagueTermRule(
        phrase="user-friendly",
        slot_id="required_features",
        why_vague='"user-friendly" names a broad usability goal without defining target user flows or accessibility criteria.',
        what_needs_clarification="Clarify primary visitor tasks, navigation structure, and accessibility expectations.",
    ),
    VagueTermRule(
        phrase="easy to use",
        slot_id="required_features",
        why_vague='"easy to use" lacks measurable UX workflows, admin editing expectations, or user roles.',
        what_needs_clarification="Confirm whether the client needs CMS editing or specific visitor workflows.",
    ),
    VagueTermRule(
        phrase="fast",
        slot_id="deadline",
        why_vague='"fast" is ambiguous between delivery timeline speed and runtime page-load performance.',
        what_needs_clarification="Confirm whether this refers to a target launch date or performance targets.",
    ),
    VagueTermRule(
        phrase="quickly",
        slot_id="deadline",
        why_vague='"quickly" signals urgency without providing a calendar date, milestone window, or launch dependency.',
        what_needs_clarification="Ask for the exact expected delivery date or launch window.",
    ),
    VagueTermRule(
        phrase="asap",
        slot_id="deadline",
        why_vague='"asap" expresses unbounded urgency without a verifiable delivery date.',
        what_needs_clarification="Confirm the earliest acceptable launch date and feedback turnaround time.",
    ),
    VagueTermRule(
        phrase="soon",
        slot_id="deadline",
        why_vague='"soon" provides no measurable target date or milestone schedule.',
        what_needs_clarification="Ask for a specific target launch date or week.",
    ),
    VagueTermRule(
        phrase="clean",
        slot_id="design_style",
        why_vague='"clean" is a subjective aesthetic descriptor lacking layout or reference examples.',
        what_needs_clarification="Ask for reference sites or existing brand guidelines.",
    ),
    VagueTermRule(
        phrase="seamless",
        slot_id="integrations",
        why_vague='"seamless" obscures technical complexity around third-party syncs, error handling, and credentials.',
        what_needs_clarification="List the specific external tools and exact data flows required.",
    ),
]


def load_vague_term_rules(config_path: Optional[str] = None) -> List[VagueTermRule]:
    if config_path:
        path = Path(config_path)
        if path.is_file():
            raw_items = json.loads(path.read_text(encoding="utf-8"))
            return [VagueTermRule(**item) for item in raw_items]
    return list(DEFAULT_VAGUE_TERM_RULES)


def detect_vague_terms(
    text: str,
    source_type: SourceType,
    rules: Optional[List[VagueTermRule]] = None,
) -> List[VagueTermMatch]:
    """Detect configured vague phrases with exact character offsets in the source text."""
    active_rules = rules if rules is not None else DEFAULT_VAGUE_TERM_RULES
    matches: List[VagueTermMatch] = []

    for rule in active_rules:
        escaped = re.escape(rule.phrase).replace(r"\ ", r"\s+").replace(r"\-", r"[-\s]?")
        pattern = re.compile(rf"\b{escaped}\b", re.IGNORECASE)
        for found in pattern.finditer(text):
            matches.append(
                VagueTermMatch(
                    phrase=text[found.start() : found.end()],
                    start_offset=found.start(),
                    end_offset=found.end(),
                    slot_id=rule.slot_id,
                    source_type=source_type,
                    why_vague=rule.why_vague,
                    what_needs_clarification=rule.what_needs_clarification,
                    blocks_confirmation=rule.blocks_confirmation,
                )
            )

    matches.sort(key=lambda m: (m.start_offset, m.end_offset))
    return matches
