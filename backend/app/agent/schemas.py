"""Pydantic models: Hypothesis, Evidence, TriageResult, and Decision Memory schemas."""

from typing import List, Dict, Any, Literal, Optional
from pydantic import BaseModel, Field


class Evidence(BaseModel):
    """Evidence supporting a hypothesis."""

    source: str
    content: str
    relevance_score: float


class Hypothesis(BaseModel):
    """Hypothesis model for incident root cause."""

    id: str
    title: str
    description: str
    confidence: float
    evidence: List[Evidence]
    recommended_actions: List[str]


class DecisionRecord(BaseModel):
    """Recorded technical or incident-derived decision with rationale and outcome."""

    id: str
    title: str
    service: str
    decision: str
    reason: str
    outcome: Literal["worked", "failed", "mixed", "pending"]
    outcome_summary: str
    source: Literal["manual", "incident_resolution", "postmortem", "architecture"]
    source_incident_id: Optional[str] = None
    tags: List[str] = Field(default_factory=list)
    decided_at: str
    decided_by: str


class DecisionCreate(BaseModel):
    """Request payload for creating a new decision memory."""

    title: str
    service: str
    decision: str
    reason: str
    outcome: Literal["worked", "failed", "mixed", "pending"] = "pending"
    outcome_summary: str = ""
    source: Literal["manual", "incident_resolution", "postmortem", "architecture"] = "manual"
    source_incident_id: Optional[str] = None
    tags: List[str] = Field(default_factory=list)
    decided_by: str = "sre-team"


class ProposalCheckRequest(BaseModel):
    """Request payload for evaluating a proposed fix or architectural change."""

    proposal: str
    service: str
    context: Optional[str] = None


class ProposalCitation(BaseModel):
    """Citation to either a past decision or a past incident."""

    id: str
    kind: Literal["decision", "incident"]
    title: str
    service: str
    outcome: str
    why: str


class ProposalEvaluation(BaseModel):
    """Result of evaluating a proposal against past decisions and incidents."""

    verdict: Literal["tried_before", "proceed_with_care", "new_ground"]
    summary: str
    warnings: List[str] = Field(default_factory=list)
    cited_decisions: List[DecisionRecord] = Field(default_factory=list)
    cited_incidents: List[ProposalCitation] = Field(default_factory=list)
    recommendation: str


class DecisionRetainRequest(BaseModel):
    """Request payload for POST /decisions."""

    title: str
    decision: str = ""
    context: str = ""
    options_rejected: List[str] = Field(default_factory=list)
    reason: str
    outcome: Literal["worked", "failed", "mixed", "pending", "unknown"] = "unknown"
    note: str = ""
    date: Optional[str] = None
    service: Optional[str] = None
    source_incident_id: Optional[str] = None
    source: Literal["manual", "incident_resolution", "postmortem", "architecture"] = "manual"
    tags: List[str] = Field(default_factory=list)
    decided_by: str = "sre-team"


class DecisionEntry(BaseModel):
    """Stored decision item returned by POST/GET /decisions."""

    id: str
    title: str
    decision: str = ""
    context: str = ""
    options_rejected: List[str] = Field(default_factory=list)
    reason: str
    outcome: Literal["worked", "failed", "mixed", "pending", "unknown"] = "unknown"
    note: str = ""
    date: str
    tags: List[str] = Field(default_factory=list)
    service: Optional[str] = None
    source: Literal["manual", "incident_resolution", "postmortem", "architecture"] = "manual"
    source_incident_id: Optional[str] = None
    decided_by: str = "sre-team"


class DecisionAskRequest(BaseModel):
    """Request payload for POST /decisions/ask."""

    question: str
    service: Optional[str] = None
    memory: bool = True


class DecisionAskCitation(BaseModel):
    """A recalled decision or incident with evidence for a proposal verdict."""

    id: str
    kind: Literal["decision", "incident"]
    title: str
    reason: str
    outcome: Optional[str] = None


class DecisionAskResponse(BaseModel):
    """Structured LLM verdict returned by POST /decisions/ask."""

    verdict: Literal["repeat", "caution", "clear"]
    headline: str
    why: str
    cited: List[str] = Field(default_factory=list)
    cited_details: List[DecisionAskCitation] = Field(default_factory=list)


class DecisionFeedbackRequest(BaseModel):
    """Request payload for POST /decisions/feedback."""

    decision_id: Optional[str] = None
    query: str
    verdict: Literal["useful", "not_relevant"]
    note: str = ""


class DecisionInsightsResponse(BaseModel):
    """Response payload for GET /decisions/insights."""

    bank_id: str
    insights: str


class ReflectRequest(BaseModel):
    """Grounded assistant question, optionally scoped to a current incident."""

    question: str
    incident_id: Optional[str] = None


class ReflectResponse(BaseModel):
    """Answer grounded in recalled incident memories."""

    question: str
    answer: str
    citations: List[str] = Field(default_factory=list)
    confidence: Literal["high", "medium", "low"]
    grounded: bool


class TriageResult(BaseModel):
    """Complete triage result model."""

    incident_id: str
    hypotheses: List[Hypothesis]
    avoid_list: List[str]
    memories_used: List[Dict[str, Any]]
    related_decisions: List[DecisionRecord] = Field(default_factory=list)
