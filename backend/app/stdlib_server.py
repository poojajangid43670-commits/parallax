"""Zero-dependency Python 3.11 HTTP server entrypoint for environments without FastAPI/Uvicorn.

Routes HTTP requests directly into the production PARALLAX services
(AnalysisService, GeminiProvider, brief_service, and serializer) with identical
input validation, CORS headers, and JSON contracts as FastAPI (`app.main:app`).
"""

from __future__ import annotations

import json
import sys
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any, Dict, Tuple

BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.config import Settings, get_settings
from app.domain.models import DeliverableItem, RequirementStatus
from app.services.analysis_service import AnalysisService
from app.services.brief_service import generate_project_brief
from app.services.gemini_provider import GeminiProvider
from app.services.serializer import (
    compute_summary_counts,
    hydrate_session_from_payload,
    serialize_analyze_response,
    serialize_brief_response,
    serialize_clarification,
    serialize_priority_item,
    serialize_rejected_span,
    serialize_session_state,
    serialize_slot,
    serialize_span,
    session_to_frontend_analysis,
)


def _validate_analyze_payload(body: Dict[str, Any], settings: Settings) -> Tuple[str, str | None, str | None]:
    if not isinstance(body, dict):
        raise ValueError("Request body must be a JSON object.")
    raw = body.get("raw_request")
    if raw is None:
        raw = body.get("rawRequest")
    if not isinstance(raw, str):
        raise ValueError("Field 'raw_request' is required and must be a string.")
    trimmed = raw.strip()
    if not trimmed:
        raise ValueError("Client request text cannot be empty.")
    if len(trimmed) < 10:
        raise ValueError("Client request must contain at least 10 characters.")
    if len(trimmed) > settings.max_request_chars:
        raise ValueError(f"Client request exceeds maximum length of {settings.max_request_chars} characters.")

    title = body.get("title")
    client_name = body.get("client_name") or body.get("clientName")
    return trimmed, str(title) if title else None, str(client_name) if client_name else None


def _validate_resolve_payload(body: Dict[str, Any], settings: Settings) -> Tuple[Dict[str, Any], str, str, str | None]:
    if not isinstance(body, dict):
        raise ValueError("Request body must be a JSON object.")
    session_data = body.get("session") or body.get("analysis")
    if not isinstance(session_data, dict):
        raise ValueError("Stateless resolve requires existing session or analysis data.")
    slot_id = body.get("slot_id") or body.get("requirementId")
    if not isinstance(slot_id, str) or not slot_id.strip():
        raise ValueError("Field 'slot_id' (or 'requirementId') is required.")
    client_reply = body.get("client_reply")
    if client_reply is None:
        client_reply = body.get("replyText", "")
    if not isinstance(client_reply, str):
        raise ValueError("Field 'client_reply' must be a string.")
    if len(client_reply) > settings.max_reply_chars:
        raise ValueError(f"Client reply exceeds maximum length of {settings.max_reply_chars} characters.")
    working_assumption = body.get("working_assumption") or body.get("workingAssumption")
    if working_assumption is not None and not isinstance(working_assumption, str):
        raise ValueError("Field 'working_assumption' must be a string.")
    if not client_reply.strip() and not (working_assumption and working_assumption.strip()):
        raise ValueError("Provide either a client reply or a working assumption.")
    return session_data, slot_id.strip(), client_reply, working_assumption


class ParallaxHTTPHandler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, format: str, *args: Any) -> None:
        # Never log request bodies or raw client text
        return

    def _send_cors_headers(self) -> None:
        settings = get_settings()
        origin = self.headers.get("Origin", "")
        if origin and origin in settings.cors_origins:
            self.send_header("Access-Control-Allow-Origin", origin)
        elif settings.cors_origins:
            self.send_header("Access-Control-Allow-Origin", settings.cors_origins[0])
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")

    def _send_json(self, status_code: int, payload: Any) -> None:
        raw = json.dumps(payload).encode("utf-8")
        self.send_response(status_code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self._send_cors_headers()
        self.end_headers()
        self.wfile.write(raw)

    def _send_html(self, status_code: int, html: str) -> None:
        raw = html.encode("utf-8")
        self.send_response(status_code)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self._send_cors_headers()
        self.end_headers()
        self.wfile.write(raw)

    def _read_json_body(self) -> Dict[str, Any]:
        content_len = int(self.headers.get("Content-Length", "0"))
        if content_len <= 0:
            raise ValueError("Empty request body.")
        if content_len > 256 * 1024:
            raise ValueError("Payload too large.")
        raw = self.rfile.read(content_len).decode("utf-8")
        parsed = json.loads(raw)
        if not isinstance(parsed, dict):
            raise ValueError("JSON body must be an object.")
        return parsed

    def do_OPTIONS(self) -> None:
        self.send_response(204)
        self.send_header("Content-Length", "0")
        self._send_cors_headers()
        self.end_headers()

    def do_GET(self) -> None:
        path = self.path.split("?", 1)[0]
        settings = get_settings()

        if path == "/health":
            configured = settings.gemini_configured
            self._send_json(
                200,
                {
                    "status": "ok",
                    "mode": "api",
                    "api_version": settings.api_version,
                    "ai_provider": f"gemini:{settings.gemini_model}" if configured else "conservative-fallback",
                    "ai_configured": configured,
                    "timestamp": datetime.now(timezone.utc).isoformat(),
                    "message": (
                        "PARALLAX backend ready with Gemini API key configured."
                        if configured
                        else "PARALLAX backend ready (Gemini API key not configured; fallback mode active)."
                    ),
                },
            )
            return

        if path == "/openapi.json":
            self._send_json(
                200,
                {
                    "openapi": "3.1.0",
                    "info": {
                        "title": "PARALLAX Scope Intelligence API",
                        "version": settings.api_version,
                    },
                    "paths": {
                        "/health": {"get": {"summary": "Health Check"}},
                        "/api/v1/analyze": {"post": {"summary": "Analyze Client Request"}},
                        "/api/v1/resolve": {"post": {"summary": "Resolve Client Reply"}},
                        "/api/v1/brief": {"post": {"summary": "Generate Project Brief"}},
                    },
                },
            )
            return

        if path == "/docs":
            self._send_html(
                200,
                "<!doctype html><html><head><title>PARALLAX API Docs</title></head>"
                "<body><h1>PARALLAX Scope Intelligence API</h1>"
                "<ul><li>GET /health</li><li>POST /api/v1/analyze</li>"
                "<li>POST /api/v1/resolve</li><li>POST /api/v1/brief</li>"
                "<li>GET /openapi.json</li></ul></body></html>",
            )
            return

        self._send_json(404, {"detail": "Not Found"})

    def do_POST(self) -> None:
        path = self.path.split("?", 1)[0]
        settings = get_settings()
        service = AnalysisService(settings=settings, ai_provider=GeminiProvider(settings))

        try:
            body = self._read_json_body()
        except (json.JSONDecodeError, ValueError) as exc:
            self._send_json(422, {"detail": str(exc)})
            return

        if path == "/api/v1/analyze":
            try:
                raw_request, title, client_name = _validate_analyze_payload(body, settings)
                session = service.analyze_request(
                    raw_request=raw_request,
                    title=title,
                    client_name=client_name,
                )
                self._send_json(200, serialize_analyze_response(session))
            except ValueError as exc:
                self._send_json(422, {"detail": str(exc)})
            except Exception:  # noqa: BLE001
                self._send_json(500, {"detail": "An internal processing error occurred."})
            return

        if path == "/api/v1/resolve":
            try:
                session_data, slot_id, client_reply, working_assumption = _validate_resolve_payload(
                    body, settings
                )
                session = hydrate_session_from_payload(session_data, service)
                prior_slot = next((s for s in session.slots if s.slot_id == slot_id), None)
                if prior_slot is None:
                    self._send_json(404, {"detail": f"Decision slot '{slot_id}' was not found in session."})
                    return

                updated_session, reply_verified, reply_rejected = service.resolve_reply(
                    session=session,
                    slot_id=slot_id,
                    client_reply=client_reply,
                    working_assumption=working_assumption,
                )
                updated_slot = next(s for s in updated_session.slots if s.slot_id == slot_id)
                vague_phrase = updated_slot.vague_terms[0].phrase if updated_slot.vague_terms else None
                extracted_evidence = (
                    reply_verified[0].text
                    if reply_verified
                    else (updated_slot.verified_spans[0].text if updated_slot.verified_spans else None)
                )
                self._send_json(
                    200,
                    {
                        "source": "api",
                        "requirementId": updated_slot.slot_id,
                        "previousStatus": prior_slot.status.value,
                        "proposedStatus": updated_slot.status.value,
                        "extractedEvidence": extracted_evidence,
                        "vagueTerm": vague_phrase,
                        "explanation": updated_slot.reason_for_classification,
                        "canConfirm": updated_slot.status == RequirementStatus.CONFIRMED,
                        "verified_reply_evidence": [serialize_span(sp) for sp in reply_verified],
                        "rejected_reply_evidence": [serialize_rejected_span(r) for r in reply_rejected],
                        "updated_slots": [serialize_slot(s) for s in updated_session.slots],
                        "updated_statuses": {s.slot_id: s.status.value for s in updated_session.slots},
                        "updated_priority_ranking": [
                            serialize_priority_item(p) for p in updated_session.priority_ranking
                        ],
                        "updated_clarification_questions": [
                            serialize_clarification(q) for q in updated_session.clarifications
                        ],
                        "updated_workflow_state": {
                            q.slot_id: q.workflow_status.value for q in updated_session.clarifications
                        },
                        "working_assumptions": list(updated_session.working_assumptions),
                        "summary_counts": compute_summary_counts(updated_session.slots),
                        "ai_fallback_mode": updated_session.ai_fallback_mode,
                        "ai_status_message": updated_session.ai_status_message,
                        "session": serialize_session_state(updated_session),
                        "analysis": session_to_frontend_analysis(updated_session),
                    },
                )
            except ValueError as exc:
                self._send_json(422, {"detail": str(exc)})
            except Exception:  # noqa: BLE001
                self._send_json(500, {"detail": "An internal processing error occurred."})
            return

        if path == "/api/v1/brief":
            try:
                session_data = body.get("session") or body.get("analysis")
                if not isinstance(session_data, dict):
                    raise ValueError("Field 'session' (or 'analysis') is required.")
                session = hydrate_session_from_payload(session_data, service)
                edited_overview = body.get("edited_overview") or body.get("overview")
                raw_delivs = body.get("edited_deliverables") or body.get("deliverables")
                edited_deliverables = None
                if isinstance(raw_delivs, list):
                    edited_deliverables = [
                        DeliverableItem(
                            deliverable_id=str(d.get("deliverable_id") or d.get("id") or f"del-{idx}"),
                            text=str(d["text"]),
                            completed=bool(d.get("completed", False)),
                            linked_slot_id=str(d.get("linked_slot_id") or d.get("linkedRequirementId") or ""),
                            verified_evidence=str(d.get("verified_evidence", "")),
                        )
                        for idx, d in enumerate(raw_delivs, start=1)
                        if isinstance(d, dict) and d.get("text")
                    ]
                edited_assumptions = body.get("edited_working_assumptions") or body.get("workingAssumptions")
                brief = generate_project_brief(
                    session=session,
                    edited_overview=str(edited_overview) if edited_overview else None,
                    edited_deliverables=edited_deliverables,
                    edited_working_assumptions=[str(a) for a in edited_assumptions] if isinstance(edited_assumptions, list) else None,
                )
                self._send_json(200, serialize_brief_response(brief, session))
            except ValueError as exc:
                self._send_json(422, {"detail": str(exc)})
            except Exception:  # noqa: BLE001
                self._send_json(500, {"detail": "An internal processing error occurred."})
            return

        self._send_json(404, {"detail": "Not Found"})


def run_server(host: str | None = None, port: int | None = None) -> None:
    import os

    resolved_host = host or os.getenv("PARALLAX_BACKEND_HOST", "127.0.0.1")
    resolved_port = port or int(os.getenv("PARALLAX_BACKEND_PORT", "8010"))
    server = ThreadingHTTPServer((resolved_host, resolved_port), ParallaxHTTPHandler)
    print(f"PARALLAX stdlib backend listening on http://{resolved_host}:{resolved_port}", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    run_server()
