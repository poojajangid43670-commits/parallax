"""Hosted Gemini API provider with structured JSON output and two-pass judging.

Reads GEMINI_API_KEY strictly from environment configuration. Never logs raw
client text or secrets.
"""

from __future__ import annotations

import json
import socket
import urllib.error
import urllib.request
from typing import Any, Dict, List

from app.config import Settings
from app.domain.models import (
    CandidateInterpretation,
    DecisionSlotDefinition,
    EvidenceSpan,
    SourceType,
)
from app.services.ai_provider import (
    AIExtractionOutput,
    AIInvalidResponseError,
    AIProvider,
    AIRateLimitError,
    AIReplyEvaluationOutput,
    AISlotProposal,
    AITimeoutError,
    AIUnavailableError,
)


def _align_exact_verbatim_offsets(
    source_text: str, quote: str, hinted_start: int, hinted_end: int
) -> tuple[int, int]:
    """Resolve exact character offsets only when quote appears verbatim in source_text.

    Never modifies quote or accepts paraphrased text; fixes LLM off-by-one indexing.
    """
    if (
        0 <= hinted_start < hinted_end <= len(source_text)
        and source_text[hinted_start:hinted_end] == quote
    ):
        return hinted_start, hinted_end

    if quote:
        matches: List[int] = []
        pos = 0
        while True:
            idx = source_text.find(quote, pos)
            if idx == -1:
                break
            matches.append(idx)
            pos = idx + 1
        if matches:
            best_start = min(matches, key=lambda idx: abs(idx - hinted_start))
            return best_start, best_start + len(quote)

    return hinted_start, hinted_end


def _strip_json_fences(raw_text: str) -> str:
    cleaned = raw_text.strip()
    if cleaned.startswith("```"):
        lines = cleaned.splitlines()
        if lines and lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].strip().startswith("```"):
            lines = lines[:-1]
        cleaned = "\n".join(lines).strip()
    return cleaned


class GeminiProvider(AIProvider):
    """Backend-only Gemini AI provider with two independent entailment passes."""

    def __init__(self, settings: Settings) -> None:
        self._settings = settings

    @property
    def name(self) -> str:
        return f"gemini:{self._settings.gemini_model}"

    def is_configured(self) -> bool:
        return self._settings.gemini_configured

    def _call_gemini_json(self, system_instruction: str, user_prompt: str) -> Dict[str, Any]:
        if not self.is_configured():
            raise AIUnavailableError("GEMINI_API_KEY is not configured on the backend.")

        # Prefer google-genai SDK when installed; fall back to direct HTTPS REST API
        try:
            from google import genai  # type: ignore
            from google.genai import types  # type: ignore

            client = genai.Client(api_key=self._settings.gemini_api_key)
            response = client.models.generate_content(
                model=self._settings.gemini_model,
                contents=user_prompt,
                config=types.GenerateContentConfig(
                    system_instruction=system_instruction,
                    response_mime_type="application/json",
                    http_options=types.HttpOptions(
                        timeout=int(self._settings.ai_timeout_seconds * 1000)
                    ),
                ),
            )
            raw_text = (response.text or "").strip()
            if not raw_text:
                raise AIInvalidResponseError("Gemini returned an empty response body.")
            return self._parse_json_dict(raw_text)
        except ImportError:
            return self._call_gemini_rest(system_instruction, user_prompt)
        except AIInvalidResponseError:
            raise
        except TimeoutError as exc:
            raise AITimeoutError("Gemini API request timed out.") from exc
        except Exception as exc:  # noqa: BLE001
            msg = str(exc).lower()
            if "429" in msg or "resource_exhausted" in msg or "rate" in msg:
                raise AIRateLimitError("Gemini API rate limit exceeded.") from exc
            if "timeout" in msg or "timed out" in msg:
                raise AITimeoutError("Gemini API request timed out.") from exc
            raise AIUnavailableError("Gemini AI service is currently unavailable.") from exc

    def _call_gemini_rest(self, system_instruction: str, user_prompt: str) -> Dict[str, Any]:
        import time

        endpoint = (
            "https://generativelanguage.googleapis.com/v1beta/models/"
            f"{self._settings.gemini_model}:generateContent"
        )
        gen_config: Dict[str, Any] = {"responseMimeType": "application/json"}
        if self._settings.gemini_model.startswith("gemini-4"):
            gen_config["thinkingConfig"] = {"thinkingLevel": "LOW"}

        body = json.dumps(
            {
                "systemInstruction": {"parts": [{"text": system_instruction}]},
                "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
                "generationConfig": gen_config,
            }
        ).encode("utf-8")

        last_exc: Exception | None = None
        payload: Dict[str, Any] | None = None

        for attempt in range(2):
            req = urllib.request.Request(
                endpoint,
                data=body,
                method="POST",
                headers={
                    "Content-Type": "application/json",
                    "x-goog-api-key": self._settings.gemini_api_key,
                },
            )
            try:
                with urllib.request.urlopen(
                    req, timeout=self._settings.ai_timeout_seconds
                ) as resp:
                    payload = json.loads(resp.read().decode("utf-8"))
                break
            except urllib.error.HTTPError as exc:
                last_exc = exc
                if exc.code == 429:
                    raise AIRateLimitError("Gemini API rate limit exceeded.") from exc
                if exc.code in (401, 403):
                    raise AIUnavailableError("Gemini API authentication failed.") from exc
                if exc.code == 503 and attempt == 0:
                    time.sleep(1.0)
                    continue
                raise AIUnavailableError(f"Gemini API returned HTTP {exc.code}.") from exc
            except (urllib.error.URLError, socket.timeout, TimeoutError) as exc:
                if isinstance(exc, (socket.timeout, TimeoutError)) or "timed out" in str(exc).lower():
                    raise AITimeoutError("Gemini API request timed out.") from exc
                raise AIUnavailableError("Unable to reach Gemini API.") from exc

        if payload is None:
            raise AIUnavailableError("Gemini API unavailable.") from last_exc

        try:
            parts = payload["candidates"][0]["content"]["parts"]
            text_parts = [
                p["text"]
                for p in parts
                if isinstance(p, dict)
                and not p.get("thought")
                and isinstance(p.get("text"), str)
            ]
            text = text_parts[-1] if text_parts else parts[0]["text"]
        except (KeyError, IndexError, TypeError) as exc:
            raise AIInvalidResponseError("Malformed Gemini response envelope.") from exc

        return self._parse_json_dict(text)

    @staticmethod
    def _parse_json_dict(raw_text: str) -> Dict[str, Any]:
        cleaned = _strip_json_fences(raw_text)
        if not cleaned:
            raise AIInvalidResponseError("Gemini returned empty JSON text.")
        try:
            parsed = json.loads(cleaned)
        except json.JSONDecodeError as exc:
            raise AIInvalidResponseError("Gemini returned invalid JSON.") from exc
        if not isinstance(parsed, dict):
            raise AIInvalidResponseError("Gemini JSON root must be an object.")
        return parsed

    def _run_independent_pass2(
        self,
        source_text: str,
        source_label: str,
        pass1_items: List[Dict[str, Any]],
    ) -> Dict[str, bool]:
        """Second independent judging pass verifying strict entailment."""
        system = (
            "You are an independent strict scope auditor. For each candidate interpretation, "
            "determine whether the EXACT quoted source text EXPLICITLY entails the candidate "
            "without any assumptions, compatible guesses, or subjective interpretation. "
            "Explicit deliverable terms like 'website' explicitly entail 'A website is requested', "
            "and 'mobile-friendly' explicitly entails 'Mobile responsiveness is required'. "
            "Vague adjectives like 'modern', 'quickly', 'simple', 'clean', 'asap' NEVER explicitly entail a concrete style or deadline. "
            "Return JSON: {\"judgments\": [{\"candidate_id\": string, \"entailed\": boolean}]}"
        )
        prompt = json.dumps(
            {
                "source_label": source_label,
                "source_text": source_text,
                "candidates": pass1_items,
            }
        )
        data = self._call_gemini_json(system, prompt)
        judgments = data.get("judgments")
        if not isinstance(judgments, list):
            raise AIInvalidResponseError("Pass 2 JSON missing 'judgments' list.")

        entail_map: Dict[str, bool] = {}
        for entry in judgments:
            if isinstance(entry, dict) and isinstance(entry.get("candidate_id"), str):
                entail_map[entry["candidate_id"]] = bool(entry.get("entailed", False))
        return entail_map

    def extract_candidates(
        self,
        raw_request: str,
        slots: List[DecisionSlotDefinition],
    ) -> AIExtractionOutput:
        slot_catalog = [
            {
                "slot_id": s.slot_id,
                "requirement_name": s.requirement_name,
                "description": s.description,
            }
            for s in slots
        ]
        pass1_system = (
            "Extract ONLY exact verbatim substrings and candidate interpretations from raw_request for the "
            "listed website decision slots. Omit slots that have no evidence in raw_request (only include slots with >=1 span). "
            "If the client explicitly asks for a 'website', map 'website' to website_purpose with interpretation 'A website is requested'. "
            "start_offset and end_offset MUST be 0-based character indices such that "
            "raw_request[start_offset:end_offset] == text exactly. Never invent text or paraphrase quotes. Return JSON:\n"
            "{\n"
            '  "slots": [\n'
            "    {\n"
            '      "slot_id": string,\n'
            '      "has_conflicting_evidence": boolean,\n'
            '      "spans": [{"span_id": string, "text": string, "start_offset": int, "end_offset": int}],\n'
            '      "candidates": [{"candidate_id": string, "interpretation": string, "entailed": boolean, "supporting_span_ids": [string], "is_assumption": boolean}]\n'
            "    }\n"
            "  ]\n"
            "}"
        )
        pass1_prompt = json.dumps({"raw_request": raw_request, "decision_slots": slot_catalog})
        pass1_data = self._call_gemini_json(pass1_system, pass1_prompt)
        raw_slots = pass1_data.get("slots")
        if not isinstance(raw_slots, list):
            raise AIInvalidResponseError("Pass 1 JSON missing 'slots' list.")

        # Prepare candidate list for independent Pass 2 judging
        pass2_inputs: List[Dict[str, Any]] = []
        for s_item in raw_slots:
            if not isinstance(s_item, dict):
                continue
            for cand in s_item.get("candidates", []) or []:
                if isinstance(cand, dict) and isinstance(cand.get("candidate_id"), str):
                    pass2_inputs.append(
                        {
                            "candidate_id": cand["candidate_id"],
                            "slot_id": s_item.get("slot_id"),
                            "interpretation": cand.get("interpretation", ""),
                            "supporting_span_ids": cand.get("supporting_span_ids", []),
                        }
                    )

        pass2_map = (
            self._run_independent_pass2(raw_request, "original_request", pass2_inputs)
            if pass2_inputs
            else {}
        )

        proposals: Dict[str, AISlotProposal] = {}
        for s_item in raw_slots:
            if not isinstance(s_item, dict):
                continue
            slot_id = str(s_item.get("slot_id", ""))
            if not slot_id:
                continue

            spans: List[EvidenceSpan] = []
            for sp in s_item.get("spans", []) or []:
                if not isinstance(sp, dict):
                    continue
                try:
                    quote = str(sp["text"])
                    start_off, end_off = _align_exact_verbatim_offsets(
                        raw_request,
                        quote,
                        int(sp["start_offset"]),
                        int(sp["end_offset"]),
                    )
                    spans.append(
                        EvidenceSpan(
                            span_id=str(sp["span_id"]),
                            text=quote,
                            start_offset=start_off,
                            end_offset=end_off,
                            slot_id=slot_id,
                            source_type=SourceType.ORIGINAL_REQUEST,
                        )
                    )
                except (KeyError, ValueError, TypeError):
                    continue

            candidates: List[CandidateInterpretation] = []
            for cand in s_item.get("candidates", []) or []:
                if not isinstance(cand, dict):
                    continue
                cid = str(cand.get("candidate_id", ""))
                if not cid:
                    continue
                candidates.append(
                    CandidateInterpretation(
                        candidate_id=cid,
                        slot_id=slot_id,
                        interpretation=str(cand.get("interpretation", "")),
                        pass1_entailed=bool(cand.get("entailed", False)),
                        pass2_entailed=bool(pass2_map.get(cid, False)),
                        supporting_span_ids=[
                            str(sid) for sid in (cand.get("supporting_span_ids") or [])
                        ],
                        is_assumption=bool(cand.get("is_assumption", False)),
                    )
                )

            proposals[slot_id] = AISlotProposal(
                slot_id=slot_id,
                spans=spans,
                candidates=candidates,
                has_conflicting_evidence=bool(s_item.get("has_conflicting_evidence", False)),
            )

        return AIExtractionOutput(provider_name=self.name, proposals_by_slot=proposals)

    def evaluate_reply(
        self,
        original_request: str,
        client_reply: str,
        slot: DecisionSlotDefinition,
        existing_spans: List[EvidenceSpan],
    ) -> AIReplyEvaluationOutput:
        pass1_system = (
            "Evaluate whether client_reply adds verbatim evidence spans for the target website "
            "decision slot and whether it conflicts with existing_spans. Never invent quotes. Return JSON:\n"
            "{\n"
            '  "conflicts_with_original": boolean,\n'
            '  "spans": [{"span_id": string, "text": string, "start_offset": int, "end_offset": int}],\n'
            '  "candidates": [{"candidate_id": string, "interpretation": string, "entailed": boolean, "supporting_span_ids": [string], "is_assumption": boolean}]\n'
            "}"
        )
        pass1_prompt = json.dumps(
            {
                "slot_id": slot.slot_id,
                "requirement_name": slot.requirement_name,
                "original_request": original_request,
                "existing_evidence": [s.text for s in existing_spans],
                "client_reply": client_reply,
            }
        )
        pass1_data = self._call_gemini_json(pass1_system, pass1_prompt)
        if not isinstance(pass1_data.get("spans"), list) or not isinstance(
            pass1_data.get("candidates"), list
        ):
            raise AIInvalidResponseError("Reply evaluation JSON missing spans or candidates.")

        pass2_inputs = [
            {
                "candidate_id": c.get("candidate_id"),
                "slot_id": slot.slot_id,
                "interpretation": c.get("interpretation", ""),
                "supporting_span_ids": c.get("supporting_span_ids", []),
            }
            for c in pass1_data["candidates"]
            if isinstance(c, dict) and isinstance(c.get("candidate_id"), str)
        ]
        pass2_map = (
            self._run_independent_pass2(client_reply, "client_reply", pass2_inputs)
            if pass2_inputs
            else {}
        )

        spans: List[EvidenceSpan] = []
        for sp in pass1_data["spans"]:
            if not isinstance(sp, dict):
                continue
            try:
                quote = str(sp["text"])
                start_off, end_off = _align_exact_verbatim_offsets(
                    client_reply,
                    quote,
                    int(sp["start_offset"]),
                    int(sp["end_offset"]),
                )
                spans.append(
                    EvidenceSpan(
                        span_id=str(sp["span_id"]),
                        text=quote,
                        start_offset=start_off,
                        end_offset=end_off,
                        slot_id=slot.slot_id,
                        source_type=SourceType.CLIENT_REPLY,
                    )
                )
            except (KeyError, ValueError, TypeError):
                continue

        candidates: List[CandidateInterpretation] = []
        for cand in pass1_data["candidates"]:
            if not isinstance(cand, dict):
                continue
            cid = str(cand.get("candidate_id", ""))
            if not cid:
                continue
            candidates.append(
                CandidateInterpretation(
                    candidate_id=cid,
                    slot_id=slot.slot_id,
                    interpretation=str(cand.get("interpretation", "")),
                    pass1_entailed=bool(cand.get("entailed", False)),
                    pass2_entailed=bool(pass2_map.get(cid, False)),
                    supporting_span_ids=[
                        str(sid) for sid in (cand.get("supporting_span_ids") or [])
                    ],
                    is_assumption=bool(cand.get("is_assumption", False)),
                )
            )

        return AIReplyEvaluationOutput(
            provider_name=self.name,
            slot_id=slot.slot_id,
            spans=spans,
            candidates=candidates,
            conflicts_with_original=bool(pass1_data.get("conflicts_with_original", False)),
        )
