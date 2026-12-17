"""Seed script to load synthetic technical decisions into Precedent / Hindsight."""

import argparse
import json
import sys
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any, Dict, List


SEED_FILE = Path(__file__).resolve().parent / "decisions.json"


def _request_json(url: str, method: str, payload: Dict[str, Any] | None = None) -> Dict[str, Any]:
    """Send an HTTP JSON request using standard library urllib."""
    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    headers = {"Content-Type": "application/json"} if payload is not None else {}
    req = urllib.request.Request(url=url, data=data, headers=headers, method=method)
    with urllib.request.urlopen(req, timeout=15) as resp:
        body = resp.read().decode("utf-8")
        return json.loads(body) if body else {}


def load_seed_decisions(path: Path = SEED_FILE) -> List[Dict[str, Any]]:
    """Load synthetic decisions from JSON."""
    with path.open("r", encoding="utf-8") as f:
        data = json.load(f)
    if not isinstance(data, list):
        raise ValueError("seed/decisions.json must contain a JSON array.")
    return data


def seed_decisions(api_url: str, reset: bool = False, dry_run: bool = False) -> None:
    """Seed decisions via POST /decisions (with optional --reset and --dry-run)."""
    decisions = load_seed_decisions()
    base = api_url.rstrip("/")

    if reset:
        if dry_run:
            print(f"[dry-run] Would DELETE {base}/decisions")
        else:
            try:
                res = _request_json(f"{base}/decisions", method="DELETE")
                print(f"Reset existing decisions: {res}")
            except urllib.error.URLError as exc:
                print(f"Warning: could not reset {base}/decisions ({exc})")

    created = 0
    failed = 0

    for idx, item in enumerate(decisions, start=1):
        payload: Dict[str, Any] = {
            "title": item["title"],
            "context": item.get("context", ""),
            "options_rejected": item.get("options_rejected", []),
            "reason": item["reason"],
            "outcome": item.get("outcome", "unknown"),
            "note": item.get("note", ""),
            "date": item.get("date"),
            "service": item.get("service"),
            "source_incident_id": item.get("source_incident_id"),
        }
        if dry_run:
            print(f"[dry-run] ({idx}/{len(decisions)}) {payload['date']} [{payload['outcome']}] {payload['title']}")
            created += 1
            continue

        try:
            res = _request_json(f"{base}/decisions", method="POST", payload=payload)
            print(f"Retained {res.get('id', idx)}: {payload['title']}")
            created += 1
        except urllib.error.HTTPError as exc:
            err_body = exc.read().decode("utf-8", errors="replace")
            print(f"Failed ({idx}/{len(decisions)}) {payload['title']}: HTTP {exc.code} {err_body}", file=sys.stderr)
            failed += 1
        except urllib.error.URLError as exc:
            print(f"Failed ({idx}/{len(decisions)}) {payload['title']}: {exc}", file=sys.stderr)
            failed += 1

    print(f"Done. Seeded={created}, Failed={failed}, Total={len(decisions)}")
    if failed > 0:
        sys.exit(1)


def main() -> None:
    parser = argparse.ArgumentParser(description="Seed synthetic decisions into Precedent.")
    parser.add_argument(
        "--api-url",
        default="http://localhost:8000",
        help="Base URL of the Precedent FastAPI backend (default: http://localhost:8000)",
    )
    parser.add_argument(
        "--reset",
        action="store_true",
        help="Clear existing in-memory decisions before seeding.",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Print decisions without calling the backend API.",
    )
    args = parser.parse_args()
    seed_decisions(api_url=args.api_url, reset=args.reset, dry_run=args.dry_run)


if __name__ == "__main__":
    main()
