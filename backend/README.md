# PARALLAX Backend (FastAPI + Deterministic Scope Verification)

Stateless, evidence-driven project scope intelligence API for website projects.

## Architecture Overview

- **FastAPI + Pydantic v2** (`app/main.py`, `app/api/routes/`, `app/schemas/`): Validates requests, enforces size limits and CORS, and exposes REST endpoints without storing client text or maintaining a database.
- **Pluggable AI Provider** (`app/services/ai_provider.py`, `app/services/gemini_provider.py`): Calls hosted Gemini server-side using `GEMINI_API_KEY` with structured JSON output and two independent entailment passes (`pass1_entailed` and `pass2_entailed`). Falls back gracefully to a non-inventive conservative mode when Gemini is unconfigured, times out, hits rate limits, or returns malformed JSON.
- **Deterministic Core Engine** (`app/core/`):
  - `decision_slots.py`: 15 configurable website decision slots.
  - `evidence_verifier.py`: Verifies exact character offsets, substring equality, source type (`original_request` vs `client_reply`), and slot relevance.
  - `vague_terms.py`: Configurable vague-word detector (`modern`, `simple`, `attractive`, `professional`, `user-friendly`, `fast`, `quickly`, `asap`, `easy to use`, etc.).
  - `classification_engine.py`: Sole authority for `Confirmed`, `Unclear`, and `Missing` statuses.
  - `prioritization.py`: Heuristic ranking via `Priority Score = A * (S + E)`.
- **Services** (`app/services/`): Clarification generator (`Open -> Asked -> Answered -> Deferred`), reply re-evaluation, and Confirmed-only project brief generator.

## Environment Variables

Copy `backend/.env.example` to `backend/.env`:

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` | Optional (needed for live Gemini mode) | empty (triggers fallback mode) | Server-side Gemini API key |
| `GEMINI_MODEL` | No | `gemini-2.5-flash` | Gemini model identifier |
| `AI_TIMEOUT_SECONDS` | No | `15.0` | Timeout per Gemini request |
| `MAX_REQUEST_CHARS` | No | `8000` | Max client request length |
| `MAX_REPLY_CHARS` | No | `4000` | Max client reply length |
| `CORS_ORIGINS` | No | `http://localhost:3000,http://127.0.0.1:3000` | Allowed frontend origins |

## Local Run Instructions

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# Optionally set GEMINI_API_KEY in .env
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

Verify health:

```bash
curl http://localhost:8000/health
```

## Running Automated Tests

With `pytest` installed in `.venv`:

```bash
cd backend
pytest -v
```

Zero-dependency stdlib verification (runs in Python 3.11 without pip packages):

```bash
python3 -m unittest backend/tests/run_stdlib_tests.py -v
```

## API Endpoints

- `GET /health`: Service health, API version, and AI provider configuration state (never exposes secrets).
- `POST /api/v1/analyze`: Validates and analyzes a client website request into 15 decision slots, verified spans, vague terms, priority ranking, clarification questions, and summary counts.
- `POST /api/v1/resolve`: Accepts stateless `session`/`analysis`, `slot_id`, `client_reply`, and optional `working_assumption`; verifies reply spans and re-evaluates only affected slots. Working assumptions never confirm a requirement.
- `POST /api/v1/brief`: Generates an editable project brief keeping Confirmed requirements, Deliverables, To Be Confirmed items, and Working Assumptions strictly separated.

## Connecting the Existing Frontend

Set `VITE_API_BASE_URL=http://localhost:8000` in the frontend environment and start Vite on port `3000`. All existing frontend types (`ScopeAnalysis`, `ResolveResponse`, `ProjectBrief`) remain compatible.
