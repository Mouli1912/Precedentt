"""Tests for decision-memory retention and recall."""

import asyncio
import sys
from types import ModuleType, SimpleNamespace
from typing import Any, Dict, List

from app.agent import llm_client
from app.agent.schemas import DecisionAskRequest, DecisionRetainRequest
from app.agent.schemas import ReflectRequest
from app.api import decisions, reflect


class FakeGateway:
    def __init__(self) -> None:
        self.retained: List[Dict[str, Any]] = []
        self.memories: Dict[str, List[Dict[str, Any]]] = {}

    async def retain(self, **kwargs: Any) -> Dict[str, Any]:
        self.retained.append(kwargs)
        return {"success": True}

    async def recall(self, **kwargs: Any) -> List[Dict[str, Any]]:
        return self.memories.get(kwargs["tags"][0], [])


def test_create_incident_decision_retains_tagged_record(monkeypatch: Any) -> None:
    gateway = FakeGateway()
    monkeypatch.setattr(decisions, "HindsightGateway", lambda: gateway)
    monkeypatch.setattr(
        decisions,
        "get_settings",
        lambda: SimpleNamespace(hindsight_bank_id="shared-bank"),
    )
    decisions._DECISIONS_STORE.clear()

    entry = asyncio.run(
        decisions.create_decision(
            DecisionRetainRequest(
                title="Move reporting data to MongoDB",
                decision="Move reporting data to MongoDB",
                context="Reporting queries are saturating the warehouse.",
                options_rejected=["Scale the existing warehouse"],
                reason="The reporting workload is document-oriented.",
                outcome="pending",
                service="reporting",
                source="postmortem",
                source_incident_id="INC-042",
            )
        )
    )

    retained = gateway.retained[0]
    assert retained["bank"] == "shared-bank"
    assert {"decision", "incident", "incident:INC-042"} <= set(retained["tags"])
    assert retained["metadata"]["options_rejected"] == '["Scale the existing warehouse"]'
    assert entry.source_incident_id == "INC-042"
    assert entry.options_rejected == ["Scale the existing warehouse"]
    decisions._DECISIONS_STORE.clear()


def test_ask_returns_cited_decisions_and_incidents(monkeypatch: Any) -> None:
    gateway = FakeGateway()
    gateway.memories = {
        "decision": [
            {
                "id": "memory-decision",
                "text": "Decision: keep the current store.",
                "tags": ["decision"],
                "metadata": {
                    "decision_id": "DEC-001",
                    "title": "Keep current reporting store",
                    "reason": "Mongo migration was deferred due to query compatibility.",
                    "outcome": "pending",
                },
            }
        ],
        "incident": [
            {
                "id": "memory-incident",
                "text": "Warehouse query saturation during reporting peak.",
                "tags": ["incident"],
                "metadata": {
                    "incident_id": "INC-009",
                    "title": "Reporting query saturation",
                    "root_cause": "Unbounded analytical scans",
                    "status": "resolved",
                },
            }
        ],
    }
    monkeypatch.setattr(decisions, "HindsightGateway", lambda: gateway)
    monkeypatch.setattr(
        decisions,
        "get_settings",
        lambda: SimpleNamespace(hindsight_bank_id="shared-bank"),
    )

    async def verdict(**_: Any) -> Dict[str, Any]:
        return {
            "verdict": "caution",
            "headline": "Review the previous migration decision",
            "why": "The cited decision and incident show relevant trade-offs.",
            "cited": ["DEC-001", "INC-009"],
        }

    monkeypatch.setattr(decisions, "generate_decision_verdict", verdict)
    result = asyncio.run(
        decisions.ask_decisions(
            DecisionAskRequest(question="Move reporting data to MongoDB")
        )
    )

    assert result.cited == ["DEC-001", "INC-009"]
    assert [citation.kind for citation in result.cited_details] == [
        "decision",
        "incident",
    ]


def test_incident_recall_filters_decisions_by_service(monkeypatch: Any) -> None:
    gateway = FakeGateway()
    gateway.memories["decision"] = [
        {
            "id": "memory-reporting",
            "text": "Decision: keep reporting workloads on the current store.",
            "tags": ["decision", "service:reporting"],
            "metadata": {
                "decision_id": "DEC-REPORTING",
                "title": "Keep reporting on the current store",
                "decision": "Keep reporting on the current store",
                "service": "reporting",
                "reason": "A prior migration was deferred.",
            },
        },
        {
            "id": "memory-checkout",
            "text": "Decision: route checkout through PgBouncer.",
            "tags": ["decision", "service:checkout"],
            "metadata": {
                "decision_id": "DEC-CHECKOUT",
                "title": "Route checkout through PgBouncer",
                "decision": "Use PgBouncer",
                "service": "checkout",
                "reason": "Direct connections saturated.",
            },
        },
    ]
    monkeypatch.setattr(decisions, "HindsightGateway", lambda: gateway)
    monkeypatch.setattr(
        decisions,
        "get_settings",
        lambda: SimpleNamespace(hindsight_bank_id="shared-bank"),
    )

    recalled = asyncio.run(
        decisions.recall_decisions(
            query="reporting data migration",
            service="reporting",
        )
    )

    assert [entry.id for entry in recalled] == ["DEC-REPORTING"]


def test_assistant_says_when_hindsight_has_no_relevant_memory(
    monkeypatch: Any,
) -> None:
    gateway = FakeGateway()
    monkeypatch.setattr(reflect, "HindsightGateway", lambda: gateway)
    monkeypatch.setattr(
        reflect,
        "get_settings",
        lambda: SimpleNamespace(hindsight_bank_id="shared-bank"),
    )

    class UnexpectedLLM:
        async def generate(self, *_: Any, **__: Any) -> str:
            raise AssertionError("LLM must not run without recalled memories")

    monkeypatch.setattr(reflect, "LLMClient", UnexpectedLLM)
    result = asyncio.run(
        reflect.trigger_reflection(
            ReflectRequest(question="Move reporting data to MongoDB")
        )
    )

    assert result.grounded is False
    assert result.citations == []
    assert "couldn't find a relevant incident" in result.answer


def test_assistant_does_not_answer_from_memories_without_incident_ids(
    monkeypatch: Any,
) -> None:
    gateway = FakeGateway()
    gateway.memories["incident"] = [
        {
            "id": "memory-without-reference",
            "text": "A vaguely related service issue was discussed.",
            "tags": ["incident"],
            "metadata": {},
        }
    ]
    monkeypatch.setattr(reflect, "HindsightGateway", lambda: gateway)
    monkeypatch.setattr(
        reflect,
        "get_settings",
        lambda: SimpleNamespace(hindsight_bank_id="shared-bank"),
    )

    class UnexpectedLLM:
        async def generate(self, *_: Any, **__: Any) -> str:
            raise AssertionError("LLM must not run without a linkable incident")

    monkeypatch.setattr(reflect, "LLMClient", UnexpectedLLM)
    result = asyncio.run(
        reflect.trigger_reflection(
            ReflectRequest(question="What happened before?")
        )
    )

    assert result.grounded is False
    assert result.citations == []
    assert "doesn't include a linkable incident ID" in result.answer


def test_assistant_cites_only_recalled_incident_ids(monkeypatch: Any) -> None:
    gateway = FakeGateway()
    gateway.memories["incident"] = [
        {
            "id": "memory-1",
            "text": "INC-014: connection exhaustion resolved by routing through PgBouncer.",
            "tags": ["incident"],
            "metadata": {"incident_id": "INC-014"},
        }
    ]
    monkeypatch.setattr(reflect, "HindsightGateway", lambda: gateway)
    monkeypatch.setattr(
        reflect,
        "get_settings",
        lambda: SimpleNamespace(hindsight_bank_id="shared-bank"),
    )

    class FakeLLM:
        async def generate(self, *_: Any, **__: Any) -> str:
            return "INC-014 was fixed with PgBouncer. INC-999 used a cache rewrite."

    monkeypatch.setattr(reflect, "LLMClient", FakeLLM)
    result = asyncio.run(
        reflect.trigger_reflection(
            ReflectRequest(question="What resolved the connection exhaustion?")
        )
    )

    assert result.citations == ["INC-014"]
    assert "INC-999" not in result.answer
    assert result.grounded is True


def test_groq_client_retries_with_configured_fallback_model(
    monkeypatch: Any,
) -> None:
    called_models: List[str] = []

    class FakeCompletions:
        async def create(self, **kwargs: Any) -> Any:
            model = kwargs["model"]
            called_models.append(model)
            if model == "primary-model":
                raise RuntimeError("primary unavailable")
            return SimpleNamespace(
                choices=[
                    SimpleNamespace(message=SimpleNamespace(content="Grounded answer"))
                ]
            )

    class FakeGroq:
        def __init__(self, **_: Any) -> None:
            self.chat = SimpleNamespace(completions=FakeCompletions())

    fake_module = ModuleType("groq")
    setattr(fake_module, "AsyncGroq", FakeGroq)
    monkeypatch.setitem(sys.modules, "groq", fake_module)
    monkeypatch.setattr(
        llm_client,
        "get_settings",
        lambda: SimpleNamespace(
            groq_api_key="test-key",
            llm_primary="primary-model",
            llm_fallback="fallback-model",
        ),
    )

    answer = asyncio.run(llm_client.LLMClient().generate("Question"))

    assert answer == "Grounded answer"
    assert called_models == ["primary-model", "fallback-model"]
