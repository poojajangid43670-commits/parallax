"""Backend configuration loaded strictly from environment variables."""

from __future__ import annotations

import os
from dataclasses import dataclass, field
from typing import List


def _parse_csv(raw: str, default: List[str]) -> List[str]:
    if not raw.strip():
        return default
    return [item.strip() for item in raw.split(",") if item.strip()]


@dataclass(frozen=True)
class Settings:
    api_version: str = field(default_factory=lambda: os.getenv("API_VERSION", "1.0.0"))
    environment: str = field(default_factory=lambda: os.getenv("ENVIRONMENT", "development"))
    gemini_api_key: str = field(default_factory=lambda: os.getenv("GEMINI_API_KEY", "").strip())
    gemini_model: str = field(default_factory=lambda: os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite").strip())
    ai_timeout_seconds: float = field(
        default_factory=lambda: float(os.getenv("AI_TIMEOUT_SECONDS", "25.0"))
    )
    max_request_chars: int = field(
        default_factory=lambda: int(os.getenv("MAX_REQUEST_CHARS", "8000"))
    )
    max_reply_chars: int = field(
        default_factory=lambda: int(os.getenv("MAX_REPLY_CHARS", "4000"))
    )
    cors_origins: List[str] = field(
        default_factory=lambda: _parse_csv(
            os.getenv("CORS_ORIGINS", ""),
            ["http://localhost:3000", "http://127.0.0.1:3000"],
        )
    )
    decision_slots_config_path: str = field(
        default_factory=lambda: os.getenv("DECISION_SLOTS_CONFIG_PATH", "").strip()
    )
    vague_terms_config_path: str = field(
        default_factory=lambda: os.getenv("VAGUE_TERMS_CONFIG_PATH", "").strip()
    )

    @property
    def gemini_configured(self) -> bool:
        return bool(self.gemini_api_key)


def get_settings() -> Settings:
    return Settings()
