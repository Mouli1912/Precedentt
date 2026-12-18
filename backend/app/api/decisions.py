"""Decision Memory API endpoints: retain, list, ask, feedback, and insights."""

from datetime import datetime, timezone
import json
from typing import Any, Dict, List, Optional
from uuid import uuid4

from fastapi import APIRouter, Query
from fastapi.responses import JSONResponse

from app.agent.llm_client import generate_decision_verdict
from app.agent.schemas import (
    DecisionAskRequest,
    DecisionAskResponse,
    DecisionAskCitation,
    DecisionEntry,
    DecisionFeedbackRequest,
    DecisionInsightsResponse,
    DecisionRetainRequest,
)
from app.config import get_settings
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
        f"Decision made: {payload.decision or payload.title}.",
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
    if payload.source:
        parts.append(f"Source: {payload.source}.")
    return " ".join(parts)


def _entry_from_memory(item: Dict[str, Any]) -> DecisionEntry:
    """Convert a Hindsight memory into the Decision Memory API shape."""
    metadata = item.get("metadata") or {}
    tags = item.get("tags") or []
    outcome = str(metadata.get("outcome") or "unknown")
    if outcome not in {"worked", "failed", "mixed", "pending", "unknown"}:
        outcome = "unknown"
    source = str(metadata.get("source") or "manual")
    if source not in {"manual", "incident_resolution", "postmortem", "architecture"}:
        source = "manual"

    rejected_value = metadata.get("options_rejected") or "[]"
    if isinstance(rejected_value, list):
        options_rejected = rejected_value
    else:
        try:
            options_rejected = json.loads(rejected_value)
        except (TypeError, json.JSONDecodeError):
            options_rejected = []
    if not isinstance(options_rejected, list):
        options_rejected = []

    memory_id = str(metadata.get("decision_id") or item.get("id") or f"DEC-{uuid4().hex[:6].upper()}")
    return DecisionEntry(
        id=memory_id,
        title=str(metadata.get("title") or "Recorded team decision"),
        decision=str(metadata.get("decision") or metadata.get("title") or ""),
        context=str(metadata.get("context") or ""),
        options_rejected=[str(option) for option in options_rejected],
        reason=str(metadata.get("reason") or ""),
        outcome=outcome,
        note=str(metadata.get("note") or ""),
        date=str(metadata.get("date") or datetime.now(timezone.utc).date().isoformat()),
        tags=[str(tag) for tag in tags],
        service=metadata.get("service"),
        source=source,
        source_incident_id=metadata.get("source_incident_id"),
        decided_by=str(metadata.get("decided_by") or "sre-team"),
    )


@router.post("", response_model=DecisionEntry)
async def create_decision(payload: DecisionRetainRequest) -> Any:
    """Retain a technical or incident-derived decision into Hindsight."""
    settings = get_settings()
    gateway = HindsightGateway()
    decision_id = f"DEC-{uuid4().hex[:6].upper()}"
    date_str = payload.date or datetime.now(timezone.utc).date().isoformat()

    tags = ["decision", f"outcome:{payload.outcome}", f"source:{payload.source}"]
    if payload.service:
        tags.append(f"service:{payload.service}")
    if payload.source_incident_id:
        tags.append("incident")
        tags.append(f"incident:{payload.source_incident_id}")
    tags.extend(payload.tags)
    tags = list(dict.fromkeys(tags))

    content = _format_decision_content(payload, decision_id, date_str)
    metadata: Dict[str, Any] = {
        "decision_id": decision_id,
        "title": payload.title,
        "decision": payload.decision or payload.title,
        "outcome": payload.outcome,
        "date": date_str,
        "context": payload.context,
        "options_rejected": json.dumps(payload.options_rejected),
        "reason": payload.reason,
        "note": payload.note,
        "source": payload.source,
        "decided_by": payload.decided_by,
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
        decision=payload.decision or payload.title,
        context=payload.context,
        options_rejected=payload.options_rejected,
        reason=payload.reason,
        outcome=payload.outcome,
        note=payload.note,
        date=date_str,
        tags=tags,
        service=payload.service,
        source=payload.source,
        source_incident_id=payload.source_incident_id,
        decided_by=payload.decided_by,
    )
    _DECISIONS_STORE.insert(0, entry)
    return entry


@router.get("", response_model=List[DecisionEntry])
async def list_decisions(
    outcome: Optional[str] = None,
    service: Optional[str] = None,
) -> Any:
    """List retained decisions from the shared Hindsight bank."""
    settings = get_settings()
    gateway = HindsightGateway()
    try:
        memories = await gateway.recall(
            bank=settings.hindsight_bank_id,
            query="Team technical decisions, reasons, rejected options, and outcomes",
            tags=["decision"],
            tags_match="any",
        )
        by_id = {entry.id: entry for entry in (_entry_from_memory(item) for item in memories)}
        by_id.update({entry.id: entry for entry in _DECISIONS_STORE})
        results = list(by_id.values())
        if outcome:
            results = [d for d in results if d.outcome == outcome]
        if service:
            results = [d for d in results if d.service == service]
        return results
    except HindsightGatewayError as exc:
        return _error_response(502, "hindsight_recall_failed", str(exc))
    except Exception as exc:
        return _error_response(500, "decision_list_error", str(exc))


@router.get("/recall", response_model=List[DecisionEntry])
async def recall_decisions(
    query: str = Query(min_length=1),
    service: Optional[str] = None,
) -> Any:
    """Recall decisions relevant to an incident from the shared Hindsight bank."""
    settings = get_settings()
    gateway = HindsightGateway()
    try:
        memories = await gateway.recall(
            bank=settings.hindsight_bank_id,
            query=query,
            tags=["decision"],
            tags_match="any",
        )
        entries = [_entry_from_memory(item) for item in memories]
        if service:
            entries = [
                entry for entry in entries
                if entry.service and entry.service.casefold() == service.casefold()
            ]
        return entries
    except HindsightGatewayError as exc:
        return _error_response(502, "hindsight_recall_failed", str(exc))
    except Exception as exc:
        return _error_response(500, "decision_recall_error", str(exc))


@router.delete("")
async def reset_decisions() -> Any:
    """Clear the in-memory decisions index (used by seed_decisions --reset)."""
    try:
        count = len(_DECISIONS_STORE)
        _DECISIONS_STORE.clear()
        return {"success": True, "cleared": count}
    except Exception as exc:
        return _error_response(500, "decision_reset_error", str(exc))


@router.post("/ask", response_model=DecisionAskResponse)
async def ask_decisions(payload: DecisionAskRequest) -> Any:
    """
    Recall related decisions AND past incidents from Hindsight (when memory=True),
    then evaluate the proposal with the LLM and return {verdict, headline, why, cited[]}.
    """
    settings = get_settings()
    gateway = HindsightGateway()
    bank_id = settings.hindsight_bank_id

    decision_memories: List[Dict[str, Any]] = []
    incident_memories: List[Dict[str, Any]] = []
    cited_details: Dict[str, DecisionAskCitation] = {}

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
        cited_details[str(ref)] = DecisionAskCitation(
            id=str(ref),
            kind="decision",
            title=str(meta.get("title") or "Recorded team decision"),
            reason=str(meta.get("reason") or item.get("text") or ""),
            outcome=str(meta.get("outcome") or "") or None,
        )

    formatted_incidents: List[str] = []
    for item in incident_memories[:8]:
        meta = item.get("metadata") or {}
        if meta.get("decision_id"):
            continue
        ref = meta.get("incident_id") or item.get("id") or "incident"
        cited_candidates.append(str(ref))
        formatted_incidents.append(f"- [{ref}] {item.get('text', '')}")
        cited_details[str(ref)] = DecisionAskCitation(
            id=str(ref),
            kind="incident",
            title=str(meta.get("title") or meta.get("incident_id") or "Past incident"),
            reason=str(meta.get("root_cause") or meta.get("reason") or item.get("text") or ""),
            outcome=str(meta.get("outcome") or meta.get("status") or "") or None,
        )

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
        cited = [
            str(ref) for ref in verdict_data.get("cited", [])
            if str(ref) in cited_details
        ]
        verdict_data["cited"] = cited
        verdict_data["cited_details"] = [cited_details[ref] for ref in cited]
        return DecisionAskResponse(**verdict_data)
    except Exception as exc:
        return _error_response(500, "decision_verdict_error", str(exc))


@router.post("/feedback")
async def record_decision_feedback(payload: DecisionFeedbackRequest) -> Any:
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
async def get_decision_insights() -> Any:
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
