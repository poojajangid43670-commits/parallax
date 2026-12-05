"""FastAPI dependency injection providers."""

from __future__ import annotations

from app.config import Settings, get_settings
from app.services.analysis_service import AnalysisService
from app.services.gemini_provider import GeminiProvider


def get_analysis_service() -> AnalysisService:
    settings: Settings = get_settings()
    provider = GeminiProvider(settings)
    return AnalysisService(settings=settings, ai_provider=provider)
