"""Make backend application imports available to the test suite."""

import sys
from pathlib import Path

backend_root = str(Path(__file__).resolve().parents[1])
if backend_root not in sys.path:
    sys.path.insert(0, backend_root)
