"""Groq client with retry and fallback model, plus provider wrapper for decision verdicts."""

import json
import re
from typing import Any, Dict, List, Optional

from app.config import get_settings


class LLMClient:
    """Groq client supporting primary and fallback LLM models."""

    async def generate(self, prompt: str, system_prompt: Optional[str] = None) -> str:
        """Generate response from Groq API with retries and fallback."""
        settings = get_settings()
        if not settings.groq_api_key:
            raise RuntimeError("GROQ_API_KEY is not configured.")

        from groq import AsyncGroq

        client = AsyncGroq(api_key=settings.groq_api_key)
        models = list(dict.fromkeys([settings.llm_primary, settings.llm_fallback]))
        last_error: Optional[Exception] = None

        for model in models:
            try:
                response = await client.chat.completions.create(
                    model=model,
                    messages=[
                        {
                            "role": "system",
                            "content": system_prompt or "Answer using only the supplied context.",
                        },
                        {"role": "user", "content": prompt},
                    ],
                    temperature=0.1,
                    max_tokens=800,
                )
                answer = response.choices[0].message.content
                if not answer or not answer.strip():
                    raise ValueError(f"Groq model {model} returned an empty answer.")
                return answer.strip()
            except Exception as exc:
                last_error = exc

        raise RuntimeError(
            f"Groq primary and fallback models failed: {last_error}"
        ) from last_error


def _extract_json_object(raw_text: str) -> Dict[str, Any]:
    """Extract and parse a JSON object from raw LLM output."""
    cleaned = raw_text.strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
        cleaned = re.sub(r"\s*```$", "", cleaned)

    try:
        parsed = json.loads(cleaned)
        if isinstance(parsed, dict):
            return parsed
    except json.JSONDecodeError:
        pass

    match = re.search(r"\{[\s\S]*\}", cleaned)
    if match:
        parsed = json.loads(match.group(0))
        if isinstance(parsed, dict):
            return parsed

    raise ValueError("Response did not contain a valid JSON object.")


def _normalize_verdict_payload(data: Dict[str, Any], default_cited: List[str]) -> Dict[str, Any]:
    """Validate and normalize decision verdict JSON shape."""
    verdict = str(data.get("verdict", "caution")).strip().lower()
    if verdict not in {"repeat", "caution", "clear"}:
        verdict = "caution"

    headline = str(data.get("headline", "")).strip()
    why = str(data.get("why", "")).strip()
    cited_raw = data.get("cited", default_cited)
    if not isinstance(cited_raw, list):
        cited_raw = default_cited
    cited = [str(item) for item in cited_raw if item is not None]

    if not headline:
        raise ValueError("Missing required 'headline' field in LLM verdict JSON.")
    if not why:
        raise ValueError("Missing required 'why' field in LLM verdict JSON.")

    return {
        "verdict": verdict,
        "headline": headline,
        "why": why,
        "cited": cited,
    }


async def _call_anthropic_json(prompt: str, system_prompt: str) -> str:
    """Invoke Anthropic Messages API using anthropic SDK and ANTHROPIC_MODEL."""
    from anthropic import AsyncAnthropic

    settings = get_settings()
    if not settings.anthropic_api_key:
        raise RuntimeError("ANTHROPIC_API_KEY is not configured.")

    client = AsyncAnthropic(api_key=settings.anthropic_api_key)
    response = await client.messages.create(
        model=settings.anthropic_model,
        max_tokens=1024,
        system=system_prompt,
        messages=[{"role": "user", "content": prompt}],
    )
    text_parts = [
        block.text for block in response.content if getattr(block, "type", None) == "text"
    ]
    return "\n".join(text_parts).strip()


async def _call_groq_json(prompt: str, system_prompt: str) -> str:
    """Invoke Groq Chat Completions API as a swappable provider."""
    from groq import AsyncGroq

    settings = get_settings()
    if not settings.groq_api_key:
        raise RuntimeError("GROQ_API_KEY is not configured.")

    client = AsyncGroq(api_key=settings.groq_api_key)
    response = await client.chat.completions.create(
        model=settings.llm_primary,
        messages=[
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": prompt},
        ],
        response_format={"type": "json_object"},
    )
    return (response.choices[0].message.content or "").strip()


async def generate_decision_verdict(
    prompt: str,
    system_prompt: str,
    fallback_cited: Optional[List[str]] = None,
) -> Dict[str, Any]:
    """
    Generate structured decision verdict JSON: {verdict, headline, why, cited[]}.
    Uses Anthropic by default (swappable via DECISION_LLM_PROVIDER env var).
    Retries once on JSON/parse errors, then returns a safe fallback.
    """
    settings = get_settings()
    provider = settings.decision_llm_provider.strip().lower()
    call_fn = _call_groq_json if provider == "groq" else _call_anthropic_json
    cited_defaults = fallback_cited or []

    last_error: Optional[Exception] = None
    current_prompt = prompt

    for attempt in range(2):
        try:
            raw_text = await call_fn(current_prompt, system_prompt)
            parsed = _extract_json_object(raw_text)
            return _normalize_verdict_payload(parsed, cited_defaults)
        except Exception as exc:
            last_error = exc
            if attempt == 0:
                current_prompt = (
                    f"{prompt}\n\n"
                    "IMPORTANT: Your previous response could not be parsed as valid JSON. "
                    "Respond ONLY with a valid JSON object matching: "
                    '{"verdict": "repeat" | "caution" | "clear", "headline": "...", "why": "...", "cited": ["..."]}.'
                )

    return {
        "verdict": "caution" if cited_defaults else "clear",
        "headline": (
            "Potential overlap with past memories — review cited context."
            if cited_defaults
            else "No conflicting precedent found (automated fallback)."
        ),
        "why": (
            f"Automated verdict analysis fell back safely ({last_error}). "
            "Please review the recalled decisions and incidents directly."
        ),
        "cited": cited_defaults,
    }
