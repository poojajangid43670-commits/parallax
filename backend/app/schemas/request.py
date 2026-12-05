"""Pydantic v2 request schemas with input validation and frontend compatibility."""

from __future__ import annotations

from typing import Any, Dict, List, Optional
from pydantic import AliasChoices, BaseModel, Field, field_validator, model_validator


class SessionConfig(BaseModel):
    allow_fallback: bool = True


class AnalyzeRequest(BaseModel):
    raw_request: str = Field(
        ...,
        validation_alias=AliasChoices("raw_request", "rawRequest"),
        description="Original client project request text (website projects only).",
    )
    title: Optional[str] = Field(default=None, max_length=160)
    client_name: Optional[str] = Field(
        default=None,
        max_length=160,
        validation_alias=AliasChoices("client_name", "clientName"),
    )
    session_config: Optional[SessionConfig] = None

    @field_validator("raw_request")
    @classmethod
    def validate_raw_request(cls, value: str) -> str:
        trimmed = value.strip()
        if not trimmed:
            raise ValueError("Client request text cannot be empty.")
        if len(trimmed) < 10:
            raise ValueError("Client request must contain at least 10 characters.")
        if len(trimmed) > 8000:
            raise ValueError("Client request exceeds maximum length of 8000 characters.")
        return trimmed


class ResolveRequest(BaseModel):
    session: Optional[Dict[str, Any]] = Field(
        default=None,
        validation_alias=AliasChoices("session", "analysis"),
        description="Current stateless session or frontend ScopeAnalysis payload.",
    )
    slot_id: str = Field(
        ...,
        min_length=1,
        max_length=80,
        validation_alias=AliasChoices("slot_id", "requirementId"),
    )
    client_reply: str = Field(
        default="",
        validation_alias=AliasChoices("client_reply", "replyText"),
    )
    working_assumption: Optional[str] = Field(
        default=None,
        max_length=1000,
        validation_alias=AliasChoices("working_assumption", "workingAssumption"),
    )
    analysis_id: Optional[str] = Field(
        default=None,
        validation_alias=AliasChoices("analysis_id", "analysisId"),
    )

    @field_validator("client_reply")
    @classmethod
    def validate_reply_length(cls, value: str) -> str:
        if len(value) > 4000:
            raise ValueError("Client reply exceeds maximum length of 4000 characters.")
        return value

    @model_validator(mode="after")
    def ensure_session_and_content(self) -> "ResolveRequest":
        if not self.session:
            raise ValueError("Stateless resolve requires existing session or analysis data.")
        if not self.client_reply.strip() and not (self.working_assumption and self.working_assumption.strip()):
            raise ValueError("Provide either a client reply or a working assumption.")
        return self


class EditedDeliverableInput(BaseModel):
    deliverable_id: Optional[str] = Field(
        default=None,
        validation_alias=AliasChoices("deliverable_id", "id"),
    )
    text: str = Field(..., min_length=1, max_length=500)
    completed: bool = False
    linked_slot_id: Optional[str] = Field(
        default=None,
        validation_alias=AliasChoices("linked_slot_id", "linkedRequirementId"),
    )
    verified_evidence: str = ""


class BriefRequest(BaseModel):
    session: Dict[str, Any] = Field(
        ...,
        validation_alias=AliasChoices("session", "analysis"),
        description="Current verified session or frontend ScopeAnalysis payload.",
    )
    edited_overview: Optional[str] = Field(
        default=None,
        max_length=2500,
        validation_alias=AliasChoices("edited_overview", "overview"),
    )
    edited_deliverables: Optional[List[EditedDeliverableInput]] = Field(
        default=None,
        validation_alias=AliasChoices("edited_deliverables", "deliverables"),
    )
    edited_working_assumptions: Optional[List[str]] = Field(
        default=None,
        validation_alias=AliasChoices("edited_working_assumptions", "workingAssumptions"),
    )
