"""Pydantic schemas for decision slots, evidence spans, vague terms, and clarifications."""

from __future__ import annotations

from typing import List, Literal, Optional
from pydantic import BaseModel, Field


RequirementStatusLiteral = Literal["Confirmed", "Unclear", "Missing"]
SourceTypeLiteral = Literal["original_request", "client_reply"]
WorkflowStatusLiteral = Literal["Open", "Asked", "Answered", "Deferred"]


class EvidenceSpanSchema(BaseModel):
    span_id: str
    text: str
    start_offset: int = Field(ge=0)
    end_offset: int = Field(gt=0)
    slot_id: str
    source_type: SourceTypeLiteral


class RejectedSpanSchema(BaseModel):
    span: EvidenceSpanSchema
    is_valid: bool = False
    failure_reason: Optional[str] = None


class VagueTermSchema(BaseModel):
    phrase: str
    start_offset: int = Field(ge=0)
    end_offset: int = Field(gt=0)
    slot_id: str
    source_type: SourceTypeLiteral
    why_vague: str
    what_needs_clarification: str
    blocks_confirmation: bool = True


class CandidateInterpretationSchema(BaseModel):
    candidate_id: str
    interpretation: str
    pass1_entailed: bool
    pass2_entailed: bool
    surviving: bool
    supporting_span_ids: List[str] = Field(default_factory=list)
    is_assumption: bool = False


class DecisionSlotSchema(BaseModel):
    slot_id: str
    requirement_name: str
    category: str
    status: RequirementStatusLiteral
    exact_evidence: str
    evidence_span_ids: List[str] = Field(default_factory=list)
    candidate_interpretations: List[CandidateInterpretationSchema] = Field(default_factory=list)
    reason_for_classification: str
    ambiguity_score: int = Field(ge=1, le=5)
    scope_impact_score: int = Field(ge=1, le=5)
    relative_effort_score: int = Field(ge=1, le=5)
    priority_score: int = Field(ge=2, le=50)
    clarification_question: Optional[str] = None


class PriorityRankingSchema(BaseModel):
    rank: int = Field(ge=1)
    slot_id: str
    requirement_name: str
    status: RequirementStatusLiteral
    ambiguity_score: int = Field(ge=1, le=5)
    scope_impact_score: int = Field(ge=1, le=5)
    relative_effort_score: int = Field(ge=1, le=5)
    priority_score: int
    formula_breakdown: str
    ambiguity_reason: str
    scope_impact_reason: str
    relative_effort_reason: str
    ranking_reason: str
    heuristic_notice: str


class ClarificationQuestionSchema(BaseModel):
    question_id: str
    slot_id: str
    requirement_name: str
    question: str
    why_it_matters: str
    suggested_options: List[str] = Field(default_factory=list)
    workflow_status: WorkflowStatusLiteral
    priority_score: int
