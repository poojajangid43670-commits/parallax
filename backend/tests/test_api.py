"""FastAPI endpoint & error handling tests (Section 16E)."""

from __future__ import annotations

import json
from typing import Any, Dict

from fastapi.testclient import TestClient

from app.api.dependencies import get_analysis_service
from app.config import Settings
from app.main import create_app
from app.services.ai_provider import (
    AIInvalidResponseError,
    AIProvider,
    AITimeoutError,
    AIUnavailableError,
)
from app.services.analysis_service import AnalysisService


class _FailingProvider(AIProvider):
    def __init__(self, exc: Exception) -> None:
        self._exc = exc

    @property
    def name(self) -> str:
        return "mock-failing-gemini"

    def is_configured(self) -> bool:
        return True

    def extract_candidates(self, raw_request, slots):
        raise self._exc

    def evaluate_reply(self, original_request, client_reply, slot, existing_spans):
        raise self._exc


def test_health_and_analyze_valid_request():
    app = create_app()
    client = TestClient(app)

    h = client.get("/health")
    assert h.status_code == 200
    assert h.json()["status"] == "ok"

    resp = client.post(
        "/api/v1/analyze",
        json={"raw_request": "Build a modern, mobile-friendly website quickly."},
    )
    assert resp.status_code == 200
    data: Dict[str, Any] = resp.json()
    assert data["summary_counts"]["Confirmed"] == 2
    assert data["summary_counts"]["Unclear"] == 2
    assert data["summary_counts"]["Missing"] == 11
    assert data["ai_fallback_mode"] is True


def test_empty_invalid_and_oversized_requests_rejected():
    app = create_app()
    client = TestClient(app)

    empty_resp = client.post("/api/v1/analyze", json={"raw_request": "   "})
    assert empty_resp.status_code == 422

    short_resp = client.post("/api/v1/analyze", json={"raw_request": "hi"})
    assert short_resp.status_code == 422

    invalid_resp = client.post("/api/v1/analyze", json={})
    assert invalid_resp.status_code == 422

    oversized_resp = client.post("/api/v1/analyze", json={"raw_request": "a" * 8005})
    assert oversized_resp.status_code == 422


def test_ai_unavailable_invalid_json_and_timeout_engage_fallback():
    for err in (
        AIUnavailableError("Service unavailable"),
        AIInvalidResponseError("Malformed JSON"),
        AITimeoutError("Timed out"),
    ):
        app = create_app()
        app.dependency_overrides[get_analysis_service] = lambda exc=err: AnalysisService(
            settings=Settings(gemini_api_key="test"),
            ai_provider=_FailingProvider(exc),
        )
        client = TestClient(app)
        resp = client.post(
            "/api/v1/analyze",
            json={"raw_request": "Build a modern, mobile-friendly website quickly."},
        )
        assert resp.status_code == 200
        body = resp.json()
        assert body["ai_fallback_mode"] is True
        assert body["summary_counts"]["Confirmed"] == 2
        assert body["summary_counts"]["Unclear"] == 2
