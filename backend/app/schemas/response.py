"""Pydantic v2 response schemas for /health, /analyze, /resolve, and /brief."""

from __future__ import annotations

from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field

from app.schemas.decisions import (
    ClarificationQuestionSchema,
    DecisionSlotSchema,
    EvidenceSpanSchema,
    PriorityRankingSchema,
    RejectedSpanSchema,
    RequirementStatusLiteral,
    VagueTermSchema,
)


class HealthResponse(BaseModel):
    status: Literal["ok", "unavailable"]
    mode: Literal["api", "demo-local"]
    api_version: str
    ai_provider: str
    ai_configured: bool
    timestamp: str
    message: str


class SummaryCountsSchema(BaseModel):
    Confirmed: int = Field(ge=0)
    Unclear: int = Field(ge=0)
    Missing: int = Field(ge=0)
    total: int = Field(ge=0)


class AnalyzeResponse(BaseModel):
    session_id: str
    original_request: str
    decision_slots: List[DecisionSlotSchema]
    verified_evidence_spans: List[EvidenceSpanSchema]
    rejected_evidence_spans: List[RejectedSpanSchema]
    vague_terms: List[VagueTermSchema]
    priority_ranking: List[PriorityRankingSchema]
    scoring_scale: Dict[str, str]
    clarification_questions: List[ClarificationQuestionSchema]
    summary_counts: SummaryCountsSchema
    working_assumptions: List[str] = Field(default_factory=list)
    ai_provider: str
    ai_fallback_mode: bool
    ai_status_message: str
    session: Dict[str, Any]
    analysis: Dict[str, Any]


class ResolveResponse(BaseModel):
    source: Literal["api", "demo-local"] = "api"
    requirementId: str
    previousStatus: RequirementStatusLiteral
    proposedStatus: RequirementStatusLiteral
    extractedEvidence: Optional[str] = None
    vagueTerm: Optional[str] = None
    explanation: str
    canConfirm: bool
    verified_reply_evidence: List[EvidenceSpanSchema]
    rejected_reply_evidence: List[RejectedSpanSchema]
    updated_slots: List[DecisionSlotSchema]
    updated_statuses: Dict[str, RequirementStatusLiteral]
    updated_priority_ranking: List[PriorityRankingSchema]
    updated_clarification_questions: List[ClarificationQuestionSchema]
    updated_workflow_state: Dict[str, str]
    working_assumptions: List[str]
    summary_counts: SummaryCountsSchema
    ai_fallback_mode: bool
    ai_status_message: str
    session: Dict[str, Any]
    analysis: Dict[str, Any]


class DeliverableSchema(BaseModel):
    deliverable_id: str
    text: str
    completed: bool
    linked_slot_id: str
    verified_evidence: str


class BriefResponse(BaseModel):
    source: Literal["api", "demo-local"] = "api"
    project_overview: str
    confirmed_requirements: List[DecisionSlotSchema]
    deliverables_checklist: List[DeliverableSchema]
    confirmed_scope: List[str]
    unresolved_items: List[DecisionSlotSchema]
    to_be_confirmed_label: str = "To be confirmed"
    working_assumptions: List[str]
    open_questions: List[ClarificationQuestionSchema]
    ai_fallback_mode: bool
    brief: Dict[str, Any]
