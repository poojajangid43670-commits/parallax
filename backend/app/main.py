"""PARALLAX FastAPI application entrypoint."""

from __future__ import annotations

from dotenv import load_dotenv
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.routes.analyze import router as analyze_router
from app.api.routes.brief import router as brief_router
from app.api.routes.health import router as health_router
from app.api.routes.resolve import router as resolve_router
from app.config import get_settings

load_dotenv()


def create_app() -> FastAPI:
    settings = get_settings()

    app = FastAPI(
        title="PARALLAX Scope Intelligence API",
        description=(
            "Stateless evidence-driven project scope intelligence backend for website projects. "
            "See the scope. Spot the gaps. Align expectations."
        ),
        version=settings.api_version,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=False,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["Content-Type", "Authorization"],
    )

    @app.exception_handler(Exception)
    async def safe_unhandled_exception_handler(
        request: Request, exc: Exception
    ) -> JSONResponse:
        # Never expose internal stack traces or raw client text in error responses
        del request, exc
        return JSONResponse(
            status_code=500,
            content={"detail": "An internal processing error occurred."},
        )

    app.include_router(health_router)
    app.include_router(analyze_router)
    app.include_router(resolve_router)
    app.include_router(brief_router)

    return app


app = create_app()
