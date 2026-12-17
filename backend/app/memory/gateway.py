# Only module allowed to import the Hindsight client.
"""The ONLY module that talks to Hindsight: retain, recall, reflect."""

from typing import Any, Dict, List, Optional

from app.config import get_settings


class HindsightGatewayError(Exception):
    """Raised when a Hindsight client operation fails or is misconfigured."""


class HindsightGateway:
    """Gateway for Hindsight memory operations."""

    def __init__(self) -> None:
        self._settings = get_settings()
        self._client: Any = None

    def _get_client(self) -> Any:
        if self._client is not None:
            return self._client
        try:
            from hindsight_client import Hindsight
        except ImportError as exc:
            raise HindsightGatewayError(
                "hindsight-client package is not installed."
            ) from exc

        kwargs: Dict[str, Any] = {"base_url": self._settings.hindsight_base_url}
        if self._settings.hindsight_api_key:
            kwargs["api_key"] = self._settings.hindsight_api_key
        self._client = Hindsight(**kwargs)
        return self._client

    async def retain(
        self,
        bank: str,
        text: str,
        tags: Optional[List[str]] = None,
        context: Optional[str] = None,
        metadata: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        """Retain narrative in Hindsight."""
        client = self._get_client()
        try:
            kwargs: Dict[str, Any] = {
                "bank_id": bank,
                "content": text,
            }
            if tags:
                kwargs["tags"] = tags
            if context:
                kwargs["context"] = context
            if metadata:
                kwargs["metadata"] = {str(k): str(v) for k, v in metadata.items()}

            result = await client.aretain(**kwargs)
            return {
                "success": True,
                "bank_id": bank,
                "tags": tags or [],
                "raw": getattr(result, "model_dump", lambda: str(result))(),
            }
        except Exception as exc:
            raise HindsightGatewayError(f"Hindsight retain failed: {exc}") from exc

    async def recall(
        self,
        bank: str,
        query: str,
        tags: Optional[List[str]] = None,
        tags_match: str = "any",
    ) -> List[Dict[str, Any]]:
        """Recall memories from Hindsight."""
        client = self._get_client()
        try:
            kwargs: Dict[str, Any] = {
                "bank_id": bank,
                "query": query,
            }
            if tags:
                kwargs["tags"] = tags
                kwargs["tags_match"] = tags_match

            response = await client.arecall(**kwargs)
            results = getattr(response, "results", None) or []
            normalized: List[Dict[str, Any]] = []
            for item in results:
                normalized.append(
                    {
                        "id": getattr(item, "id", None),
                        "text": getattr(item, "text", str(item)),
                        "type": getattr(item, "type", None),
                        "tags": getattr(item, "tags", None) or [],
                        "metadata": getattr(item, "metadata", None) or {},
                    }
                )
            return normalized
        except Exception as exc:
            raise HindsightGatewayError(f"Hindsight recall failed: {exc}") from exc

    async def reflect(
        self,
        bank: str,
        query: str = "Summarize key patterns and lessons.",
        tags: Optional[List[str]] = None,
        tags_match: str = "any",
    ) -> Dict[str, Any]:
        """Trigger memory reflection in Hindsight."""
        client = self._get_client()
        try:
            kwargs: Dict[str, Any] = {
                "bank_id": bank,
                "query": query,
            }
            if tags:
                kwargs["tags"] = tags
                kwargs["tags_match"] = tags_match

            response = await client.areflect(**kwargs)
            text = getattr(response, "text", None)
            if text is None:
                text = str(response)
            return {
                "bank_id": bank,
                "query": query,
                "reflection": text,
            }
        except Exception as exc:
            raise HindsightGatewayError(f"Hindsight reflect failed: {exc}") from exc
