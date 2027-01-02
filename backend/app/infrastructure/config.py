"""Settings and fixed values the whole backend reads (infrastructure).

Values that differ between machines (the Gemini key and model, the database URL, object storage settings, and the
configured identity provider settings) come from the environment or .env, into one Settings object that get_settings()
reads on first use and keeps: importing this file reads nothing. Values that are part of the design (the API prefix
and version, the MCP path) are constants instead: they change in code, together with the contract, never per machine.
docs/configuration.md lists every setting.
"""

import re
from functools import cache
from pathlib import Path
from typing import Self
from urllib.parse import urlsplit

from pydantic import Field, SecretStr, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy import make_url
from sqlalchemy.exc import ArgumentError

from app.infrastructure.files import normalize_storage_prefix

# This file is backend/app/infrastructure/config.py, so parents[2] is backend/ and its parent is the project folder.
# Absolute paths mean it works no matter which folder the app is started from.
BACKEND_DIR = Path(__file__).resolve().parents[2]
PROJECT_DIR = BACKEND_DIR.parent

# Every REST route lives under this prefix. A breaking change to the API gets /api/v2, so existing
# clients keep working while they move over.
API_PREFIX = "/api/v1"
# The version shown in the OpenAPI document. It describes the API contract, so it changes with it.
API_VERSION = "1.0.0"
# Where MCP clients reach the MCP server over HTTP (each request with a personal access token, D191).
MCP_PATH = "/mcp"
# SQLAlchemy's backend name for PostgreSQL, including driver-qualified connection URLs.
POSTGRESQL_BACKEND = "postgresql"
# The PostgreSQL driver pinned for the app's Neon connections.
POSTGRESQL_DRIVER = "psycopg"
# Supported file-storage backends; adding another provider means registering a builder in bootstrap._FILE_STORES.
STORAGE_PROVIDERS = ("b2",)
DEFAULT_STORAGE_PROVIDER = "b2"
# Supported identity providers; adding another provider means registering a builder in bootstrap._IDENTITY_PROVIDERS.
AUTH_PROVIDERS = ("firebase",)
DEFAULT_AUTH_PROVIDER = "firebase"
# Supported exchange-rate providers for the hosted currency agent (D235).
FX_PROVIDERS = ("frankfurter", "mock")
DEFAULT_FX_PROVIDER = "frankfurter"
DEFAULT_FX_API_BASE_URL = "https://api.frankfurter.dev/v2"
DEFAULT_FX_TIMEOUT_SECONDS = 5.0
MAX_ISSUER_LENGTH = 255
FIREBASE_PROJECT_ID_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9-]{0,127}$")


def _validate_origin(value: str, setting_name: str) -> str:
    """Validate `value` as an http(s) origin (scheme + host[:port], no path, query, fragment, or credentials)."""
    parts = urlsplit(value.rstrip("/"))
    bad_parts = parts.path or parts.query or parts.fragment or parts.username or parts.password
    if parts.scheme not in ("http", "https") or not parts.hostname or bad_parts:
        raise ValueError(f"{setting_name} must be an origin such as https://trackwise.ai (no path)")
    return f"{parts.scheme}://{parts.netloc}"


def _validate_http_url(value: str | None, setting_name: str, *, max_length: int = 2048) -> str | None:
    """Validate an optional http(s) URL without query, fragment, or embedded credentials."""
    if value is None:
        return None
    cleaned = value.strip()
    parts = urlsplit(cleaned)
    bad_parts = parts.query or parts.fragment or parts.username or parts.password
    if len(cleaned) > max_length or parts.scheme not in ("http", "https") or not parts.hostname or bad_parts:
        raise ValueError(
            f"{setting_name} must be an http(s) URL (at most {max_length} characters, no query or fragment)"
        )
    return cleaned


class Settings(BaseSettings):
    """Machine-specific runtime settings loaded lazily from environment variables and `.env`."""

    model_config = SettingsConfigDict(
        env_file=PROJECT_DIR / ".env",
        env_ignore_empty=True,
        extra="ignore",
    )

    # SecretStr keeps keys out of logs and error messages if settings get printed.
    gemini_api_key: SecretStr | None = None
    gemini_model: str | None = None
    # Optional comma-separated ordered fallback models tried when GEMINI_MODEL returns 503/429/etc.
    gemini_fallback_models: str | None = None
    # Per-person rate limits for model-backed routes (POST /agent, /chat, /parse, D194).
    model_requests_per_minute: int = Field(default=10, ge=1)
    model_requests_per_day: int = Field(default=300, ge=1)
    # Neon/PostgreSQL connection string (required at runtime).
    database_url: SecretStr | None = None
    # Object storage provider for uploaded receipts (default: Backblaze B2, D221).
    storage_provider: str = DEFAULT_STORAGE_PROVIDER
    b2_key_id: str | None = None
    b2_application_key: SecretStr | None = None
    b2_bucket_name: str | None = None
    b2_bucket_id: str | None = None
    b2_prefix: str = "receipts/"
    # Agent Skills directory (D208).
    skills_dir: Path = PROJECT_DIR / "skills"

    # Identity provider selection & generic auth controls (D229). Another provider registers in bootstrap.py.
    auth_provider: str = DEFAULT_AUTH_PROVIDER
    # Optional JWT claim path and required role name to restrict access to a subset of users.
    auth_role_claim: str | None = None
    auth_required_role: str | None = None
    # Firebase Auth adapter settings (when AUTH_PROVIDER=firebase). Issuer & JWKS URL derive from project id.
    firebase_project_id: str | None = None
    firebase_issuer: str | None = None
    firebase_jwks_url: str | None = None
    # Exchange-rate provider passed to the hosted currency A2A agent (D235).
    fx_provider: str = DEFAULT_FX_PROVIDER
    fx_api_base_url: str = DEFAULT_FX_API_BASE_URL
    fx_timeout_seconds: float = Field(default=DEFAULT_FX_TIMEOUT_SECONDS, ge=1.0, le=30.0)
    # The origin people open the web app at (scheme, host and port: no path). Used for HTTPS/HSTS and MCP Origin checks.
    public_url: str = "http://localhost:5173"

    @field_validator("fx_provider")
    @classmethod
    def _valid_fx_provider(cls, value: str) -> str:
        cleaned = value.strip().lower()
        if cleaned not in FX_PROVIDERS:
            raise ValueError(f"FX_PROVIDER must be one of {', '.join(FX_PROVIDERS)}")
        return cleaned

    @field_validator("fx_api_base_url")
    @classmethod
    def _valid_fx_api_base_url(cls, value: str) -> str:
        validated = _validate_http_url(value, "FX_API_BASE_URL")
        assert validated is not None
        return validated.rstrip("/")

    @field_validator("public_url")
    @classmethod
    def _origin_only(cls, value: str) -> str:
        return _validate_origin(value, "PUBLIC_URL")

    @field_validator("auth_provider")
    @classmethod
    def _valid_auth_provider(cls, value: str) -> str:
        cleaned = value.strip().lower()
        if cleaned not in AUTH_PROVIDERS:
            raise ValueError(f"AUTH_PROVIDER must be one of {', '.join(AUTH_PROVIDERS)}")
        return cleaned

    @field_validator("firebase_project_id")
    @classmethod
    def _valid_firebase_project_id(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        if not FIREBASE_PROJECT_ID_RE.match(cleaned):
            raise ValueError("FIREBASE_PROJECT_ID must contain only letters, digits, and hyphens")
        return cleaned

    @field_validator("firebase_issuer")
    @classmethod
    def _valid_firebase_issuer(cls, value: str | None) -> str | None:
        return _validate_http_url(value, "FIREBASE_ISSUER", max_length=MAX_ISSUER_LENGTH)

    @field_validator("firebase_jwks_url")
    @classmethod
    def _valid_firebase_jwks_url(cls, value: str | None) -> str | None:
        return _validate_http_url(value, "FIREBASE_JWKS_URL")

    @field_validator("storage_provider")
    @classmethod
    def _valid_storage_provider(cls, value: str) -> str:
        cleaned = value.strip().lower()
        if cleaned not in STORAGE_PROVIDERS:
            raise ValueError(f"STORAGE_PROVIDER must be one of {', '.join(STORAGE_PROVIDERS)}")
        return cleaned

    @field_validator("b2_key_id", "b2_bucket_name", "b2_bucket_id")
    @classmethod
    def _valid_b2_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned or "/" in cleaned or "\\" in cleaned or any(ch.isspace() for ch in cleaned):
            raise ValueError("Storage identifiers and bucket names must be non-empty without slashes or spaces")
        return cleaned

    @field_validator("b2_prefix")
    @classmethod
    def _valid_b2_prefix(cls, value: str) -> str:
        return normalize_storage_prefix(value, setting_name="B2_PREFIX")

    @model_validator(mode="after")
    def _complete_b2_group(self) -> Self:
        any_set = any(
            value is not None
            for value in (self.b2_key_id, self.b2_application_key, self.b2_bucket_name, self.b2_bucket_id)
        )
        if not any_set:
            return self
        missing = self.missing_for_b2()
        if missing:
            raise ValueError(
                f"Incomplete Backblaze B2 configuration: set {', '.join(missing)} "
                "(or leave all B2_* settings unset when B2 isn't configured yet)."
            )
        return self

    def missing_for_b2(self) -> list[str]:
        """The names of the Backblaze B2 settings still needed; empty when receipt storage can run."""
        needed = {
            "B2_KEY_ID": self.b2_key_id,
            "B2_APPLICATION_KEY": self.b2_application_key,
            "B2_BUCKET_NAME": self.b2_bucket_name,
        }
        return [name for name, value in needed.items() if value is None]

    def b2_configured(self) -> bool:
        """Whether Backblaze B2 settings are complete."""
        return not self.missing_for_b2()

    def missing_for_firebase(self) -> list[str]:
        """The names of the Firebase Auth settings still needed; empty when Firebase sign-in can work."""
        return ["FIREBASE_PROJECT_ID"] if self.firebase_project_id is None else []

    def require_database_url(self) -> str:
        """Return a PostgreSQL connection URL, or fail without exposing its credentials."""
        if self.database_url is None:
            raise RuntimeError("Set DATABASE_URL to your Neon PostgreSQL connection string.")
        url = self.database_url.get_secret_value()
        try:
            parsed = make_url(url)
        except ArgumentError:
            raise RuntimeError("DATABASE_URL must be a valid PostgreSQL connection URL.") from None
        if parsed.get_backend_name() != POSTGRESQL_BACKEND or parsed.get_driver_name() != POSTGRESQL_DRIVER:
            raise RuntimeError(
                "DATABASE_URL must use PostgreSQL with Psycopg (postgresql+psycopg://); SQLite is not supported."
            )
        return url


@cache
def get_settings() -> Settings:
    """The settings, read from the environment and .env on first call, then kept for the process."""
    return Settings()
