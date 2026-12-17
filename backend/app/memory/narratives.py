"""Builds retain text for alert, resolution, feedback, deploy, and decision memories."""

from typing import Any, Dict, List


def build_alert_narrative(alert_data: Dict[str, Any]) -> str:
    """Build narrative text for an alert."""
    pass


def build_resolution_narrative(incident_data: Dict[str, Any], resolution_data: Dict[str, Any]) -> str:
    """Build narrative text for incident resolution."""
    pass


def build_feedback_narrative(suggestion_id: str, feedback: Dict[str, Any]) -> str:
    """Build narrative text for feedback."""
    pass


def build_deploy_narrative(deploy_data: Dict[str, Any]) -> str:
    """Build narrative text for a deployment."""
    pass


def build_decision_narrative(decision_data: Dict[str, Any]) -> str:
    """Build narrative text for a technical decision, its reason, and its outcome."""
    service = decision_data.get("service", "unknown")
    title = decision_data.get("title", "")
    decision = decision_data.get("decision", "")
    reason = decision_data.get("reason", "")
    outcome = decision_data.get("outcome", "pending")
    outcome_summary = decision_data.get("outcome_summary", "")
    source_incident = decision_data.get("source_incident_id")
    source_ref = f" (derived from incident {source_incident})" if source_incident else ""
    return (
        f"Decision for service {service}{source_ref}: {title}. "
        f"Action/Choice: {decision}. Reason: {reason}. "
        f"Outcome ({outcome}): {outcome_summary}."
    )


def build_decision_tags(service: str, source: str = "manual", extra_tags: List[str] | None = None) -> List[str]:
    """Build shared Hindsight bank tags so decisions and incidents are recalled together."""
    tags = ["decision", f"service:{service}", f"source:{source}"]
    if extra_tags:
        tags.extend(extra_tags)
    return list(dict.fromkeys(tags))
