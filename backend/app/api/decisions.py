"""Decision Memory API endpoints: retain, list, ask, feedback, and insights."""

from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from uuid import uuid4

from fastapi import APIRouter, Depends
from fastapi.responses import JSONResponse

from app.auth import get_current_user, require_roles
from app.agent.llm_client import generate_decision_verdict
from app.agent.schemas import (
    DecisionAskRequest,
    DecisionAskResponse,
    DecisionEntry,
    DecisionFeedbackRequest,
    DecisionInsightsResponse,
    DecisionRetainRequest,
)
from app.config import get_settings
from app.db.models import User
from app.memory.gateway import HindsightGateway, HindsightGatewayError

router = APIRouter(prefix="/decisions", tags=["decisions"])

# In-memory index of retained decisions for fast listing alongside Hindsight storage.
_DECISIONS_STORE: List[DecisionEntry] = []


def _error_response(status_code: int, error: str, detail: str) -> JSONResponse:
    """Return a clean JSON error payload."""
    return JSONResponse(
        status_code=status_code,
        content={"error": error, "detail": detail},
    )


def _format_decision_content(payload: DecisionRetainRequest, decision_id: str, date_str: str) -> str:
    """Format a decision into a clear narrative for Hindsight retain."""
    rejected = ", ".join(payload.options_rejected) if payload.options_rejected else "None specified"
    parts = [
        f"Decision {decision_id} ({date_str}): {payload.title}.",
        f"Context: {payload.context or 'N/A'}.",
        f"Options rejected: {rejected}.",
        f"Reason: {payload.reason}.",
        f"Outcome: {payload.outcome}.",
    ]
    if payload.note:
        parts.append(f"Note: {payload.note}.")
    if payload.service:
        parts.append(f"Service: {payload.service}.")
    if payload.source_incident_id:
        parts.append(f"Source incident: {payload.source_incident_id}.")
    return " ".join(parts)


@router.post("", response_model=DecisionEntry)
async def create_decision(
    payload: DecisionRetainRequest,
    _user: User = Depends(require_roles("admin", "SRE")),
) -> Any:
    """Retain a technical or incident-derived decision into Hindsight."""
    settings = get_settings()
    gateway = HindsightGateway()
    decision_id = f"DEC-{uuid4().hex[:6].upper()}"
    date_str = payload.date or datetime.now(timezone.utc).date().isoformat()

    tags = ["decision", f"outcome:{payload.outcome}"]
    if payload.service:
        tags.append(f"service:{payload.service}")
    if payload.source_incident_id:
        tags.append("incident")

    content = _format_decision_content(payload, decision_id, date_str)
    metadata: Dict[str, Any] = {
        "decision_id": decision_id,
        "title": payload.title,
        "outcome": payload.outcome,
        "date": date_str,
    }
    if payload.service:
        metadata["service"] = payload.service
    if payload.source_incident_id:
        metadata["source_incident_id"] = payload.source_incident_id

    try:
        await gateway.retain(
            bank=settings.hindsight_bank_id,
            text=content,
            tags=tags,
            context="decision_memory",
            metadata=metadata,
        )
    except HindsightGatewayError as exc:
        return _error_response(502, "hindsight_retain_failed", str(exc))
    except Exception as exc:
        return _error_response(500, "decision_retain_error", str(exc))

    entry = DecisionEntry(
        id=decision_id,
        title=payload.title,
        context=payload.context,
        options_rejected=payload.options_rejected,
        reason=payload.reason,
        outcome=payload.outcome,
        note=payload.note,
        date=date_str,
        tags=tags,
        service=payload.service,
        source_incident_id=payload.source_incident_id,
    )
    _DECISIONS_STORE.insert(0, entry)
    return entry


@router.get("", response_model=List[DecisionEntry])
async def list_decisions(
    outcome: Optional[str] = None,
    service: Optional[str] = None,
    _user: User = Depends(get_current_user),
) -> Any:
    """List recorded decisions, optionally filtered by outcome or service."""
    try:
        results = list(_DECISIONS_STORE)
        if outcome:
            results = [d for d in results if d.outcome == outcome]
        if service:
            results = [d for d in results if d.service == service]
        return results
    except Exception as exc:
        return _error_response(500, "decision_list_error", str(exc))


@router.delete("")
async def reset_decisions(
    _user: User = Depends(require_roles("admin")),
) -> Any:
    """Clear the in-memory decisions index (used by seed_decisions --reset)."""
    try:
        count = len(_DECISIONS_STORE)
        _DECISIONS_STORE.clear()
        return {"success": True, "cleared": count}
    except Exception as exc:
        return _error_response(500, "decision_reset_error", str(exc))


@router.post("/ask", response_model=DecisionAskResponse)
async def ask_decisions(
    payload: DecisionAskRequest,
    _user: User = Depends(get_current_user),
) -> Any:
    """
    Recall related decisions AND past incidents from Hindsight (when memory=True),
    then evaluate the proposal with the LLM and return {verdict, headline, why, cited[]}.
    """
    settings = get_settings()
    gateway = HindsightGateway()
    bank_id = settings.hindsight_bank_id

    decision_memories: List[Dict[str, Any]] = []
    incident_memories: List[Dict[str, Any]] = []

    if payload.memory:
        try:
            decision_memories = await gateway.recall(
                bank=bank_id,
                query=payload.question,
                tags=["decision"],
                tags_match="any",
            )
            incident_memories = await gateway.recall(
                bank=bank_id,
                query=payload.question,
                tags=["incident"],
                tags_match="any",
            )
        except HindsightGatewayError as exc:
            return _error_response(502, "hindsight_recall_failed", str(exc))
        except Exception as exc:
            return _error_response(500, "decision_recall_error", str(exc))

    cited_candidates: List[str] = []
    formatted_decisions: List[str] = []
    for item in decision_memories[:8]:
        meta = item.get("metadata") or {}
        ref = meta.get("decision_id") or item.get("id") or "decision"
        cited_candidates.append(str(ref))
        formatted_decisions.append(f"- [{ref}] {item.get('text', '')}")

    formatted_incidents: List[str] = []
    for item in incident_memories[:8]:
        meta = item.get("metadata") or {}
        ref = meta.get("incident_id") or item.get("id") or "incident"
        cited_candidates.append(str(ref))
        formatted_incidents.append(f"- [{ref}] {item.get('text', '')}")

    system_prompt = (
        "You are Precedent's Decision Memory advisor. "
        "Given a proposed technical change or fix, past team decisions, and past incidents, "
        "determine whether this idea was tried before and failed ('repeat'), "
        "touches risky precedent or mixed outcomes ('caution'), or is unconflicted ('clear'). "
        "Respond ONLY with valid JSON: "
        '{"verdict": "repeat" | "caution" | "clear", "headline": "short summary", '
        '"why": "explanation citing what happened", "cited": ["ID1", "ID2"]}.'
    )

    service_line = f"Target service: {payload.service}\n" if payload.service else ""
    user_prompt = (
        f"Proposal / Question: {payload.question}\n"
        f"{service_line}\n"
        "Recalled Past Decisions:\n"
        f"{chr(10).join(formatted_decisions) if formatted_decisions else '(none)'}\n\n"
        "Recalled Past Incidents:\n"
        f"{chr(10).join(formatted_incidents) if formatted_incidents else '(none)'}\n"
    )

    try:
        verdict_data = await generate_decision_verdict(
            prompt=user_prompt,
            system_prompt=system_prompt,
            fallback_cited=list(dict.fromkeys(cited_candidates))[:5],
        )
        return DecisionAskResponse(**verdict_data)
    except Exception as exc:
        return _error_response(500, "decision_verdict_error", str(exc))


@router.post("/feedback")
async def record_decision_feedback(
    payload: DecisionFeedbackRequest,
    _user: User = Depends(require_roles("admin", "SRE")),
) -> Any:
    """Retain 'useful' / 'not_relevant' feedback as a memory so future recalls improve."""
    settings = get_settings()
    gateway = HindsightGateway()

    target = payload.decision_id or "general"
    content = (
        f"Decision recall feedback for query '{payload.query}' "
        f"(decision={target}): marked as {payload.verdict}."
    )
    if payload.note:
        content += f" Note: {payload.note}"

    try:
        result = await gateway.retain(
            bank=settings.hindsight_bank_id,
            text=content,
            tags=["decision", "feedback", f"verdict:{payload.verdict}"],
            context="decision_feedback",
            metadata={
                "decision_id": target,
                "verdict": payload.verdict,
                "query": payload.query,
            },
        )
        return {"success": True, "verdict": payload.verdict, "retained": result}
    except HindsightGatewayError as exc:
        return _error_response(502, "hindsight_feedback_failed", str(exc))
    except Exception as exc:
        return _error_response(500, "decision_feedback_error", str(exc))


@router.get("/insights", response_model=DecisionInsightsResponse)
async def get_decision_insights(
    _user: User = Depends(get_current_user),
) -> Any:
    """Use Hindsight reflect to summarize patterns in why decisions worked or failed."""
    settings = get_settings()
    gateway = HindsightGateway()
    bank_id = settings.hindsight_bank_id

    try:
        result = await gateway.reflect(
            bank=bank_id,
            query=(
                "Analyze all recorded technical decisions and incident resolutions. "
                "What patterns explain why decisions worked versus why they failed?"
            ),
            tags=["decision"],
            tags_match="any",
        )
        return DecisionInsightsResponse(
            bank_id=bank_id,
            insights=str(result.get("reflection", "")),
        )
    except HindsightGatewayError as exc:
        return _error_response(502, "hindsight_reflect_failed", str(exc))
    except Exception as exc:
        return _error_response(500, "decision_insights_error", str(exc))
