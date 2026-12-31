"""Model-chain parsing and failover classification for the Gemini adapter (infrastructure).

Pure helpers with zero SDK imports so `GeminiModel` stays small and testable: parses an ordered, deduplicated chain of
model IDs from `GEMINI_MODEL` (single or comma-separated) and `GEMINI_FALLBACK_MODELS`, and decides whether a model
failure warrants trying the next fallback model.
"""

from collections.abc import Sequence

MAX_MODELS = 10
MAX_MODEL_NAME_LENGTH = 128
# 401 means the API key itself was rejected, so every model using that key will fail identically.
NON_FALLBACK_STATUS_CODES = frozenset({401})


def _split_models(raw: str | Sequence[str] | None) -> list[str]:
    """Split a comma-separated string or sequence of model strings into stripped, non-empty items."""
    if raw is None:
        return []
    chunks = [raw] if isinstance(raw, str) else list(raw)
    return [part.strip() for chunk in chunks for part in chunk.split(",") if part.strip()]


def parse_model_chain(primary: str | None, fallbacks: str | Sequence[str] | None = None) -> tuple[str, ...]:
    """Return an ordered, deduplicated tuple of Gemini model IDs from `primary` followed by `fallbacks`.

    Accepts single names or comma-separated lists in either argument. Raises ValueError for whitespace/control
    characters inside a model ID or when more than MAX_MODELS distinct models are configured.
    """
    ordered: list[str] = []
    seen: set[str] = set()
    for candidate in (*_split_models(primary), *_split_models(fallbacks)):
        if len(candidate) > MAX_MODEL_NAME_LENGTH or any(ch.isspace() or ord(ch) < 32 for ch in candidate):
            raise ValueError(f"Invalid Gemini model name: {candidate!r}")
        if candidate not in seen:
            seen.add(candidate)
            ordered.append(candidate)
    if len(ordered) > MAX_MODELS:
        raise ValueError(f"At most {MAX_MODELS} Gemini models may be configured (got {len(ordered)})")
    return tuple(ordered)


def error_status_code(exc: BaseException) -> int | None:
    """Best-effort HTTP status code extracted from a Google SDK or HTTP exception, or None if unavailable."""
    for candidate in (
        getattr(exc, "status_code", None),
        getattr(exc, "code", None),
        getattr(getattr(exc, "response", None), "status_code", None),
    ):
        if isinstance(candidate, int) and not isinstance(candidate, bool):
            return candidate
    cause = exc.__cause__
    if cause is not None and cause is not exc:
        return error_status_code(cause)
    return None


def should_try_next_model(exc: BaseException) -> bool:
    """Whether `exc` should trigger failover to the next configured Gemini model."""
    status = error_status_code(exc)
    return status not in NON_FALLBACK_STATUS_CODES
