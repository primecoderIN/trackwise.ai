"""Production container entrypoint: apply Alembic migrations, then exec Uvicorn on `$PORT` (D231).

Used by the root `Dockerfile` on Railway (and any container host). Runs `alembic upgrade head` before replacing this
process with `uvicorn` (`os.execv`), so Uvicorn becomes PID 1 and handles `SIGTERM` gracefully during deploys and sleep.
"""

import os
import subprocess
import sys
from pathlib import Path

PROJECT_DIR = Path(__file__).resolve().parents[1]
ALEMBIC_INI = PROJECT_DIR / "backend" / "alembic.ini"
DEFAULT_HOST = "0.0.0.0"
DEFAULT_PORT = 8000
MIN_PORT = 1
MAX_PORT = 65535


def _parse_port(raw: str | None) -> int:
    """Parse `$PORT` from the hosting platform, defaulting to 8000."""
    if raw is None or not raw.strip():
        return DEFAULT_PORT
    try:
        port = int(raw.strip())
    except ValueError as error:
        raise ValueError(f"PORT must be an integer, got {raw!r}") from error
    if not (MIN_PORT <= port <= MAX_PORT):
        raise ValueError(f"PORT must be between {MIN_PORT} and {MAX_PORT}, got {port}")
    return port


def main() -> None:
    """Apply pending database migrations, then start Uvicorn with trusted proxy headers."""
    port = _parse_port(os.environ.get("PORT"))
    host = os.environ.get("HOST", DEFAULT_HOST).strip() or DEFAULT_HOST
    subprocess.run(
        [sys.executable, "-m", "alembic", "-c", str(ALEMBIC_INI), "upgrade", "head"],
        cwd=PROJECT_DIR,
        check=True,
    )
    uvicorn_args = [
        sys.executable,
        "-m",
        "uvicorn",
        "app.main:create_app",
        "--factory",
        "--app-dir",
        str(PROJECT_DIR / "backend"),
        "--host",
        host,
        "--port",
        str(port),
        "--proxy-headers",
        "--forwarded-allow-ips",
        "*",
    ]
    os.execv(sys.executable, uvicorn_args)


if __name__ == "__main__":
    main()
