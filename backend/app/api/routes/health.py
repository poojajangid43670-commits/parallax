"""GET /health endpoint."""

from __future__ import annotations

from datetime import datetime, timezone
from fastapi import APIRouter

from app.config import get_settings
from app.schemas.response import HealthResponse

router = APIRouter(tags=["Health"])


@router.get("/health", response_model=HealthResponse)
def health_check() -> HealthResponse:
    settings = get_settings()
    configured = settings.gemini_configured
    return HealthResponse(
        status="ok",
        mode="api",
        api_version=settings.api_version,
        ai_provider=f"gemini:{settings.gemini_model}" if configured else "conservative-fallback",
        ai_configured=configured,
        timestamp=datetime.now(timezone.utc).isoformat(),
        message=(
            "PARALLAX FastAPI backend ready with Gemini AI configured."
            if configured
            else "PARALLAX FastAPI backend ready (Gemini API key not configured; fallback mode active)."
        ),
    )
