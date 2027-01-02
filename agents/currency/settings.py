"""The currency agent's settings, from the environment or the project's .env (infrastructure of the agent).

Read once by __main__.py. Built on the agent kit's shared configuration (agent_kit/settings.py: the .env, the host,
the key rule); only the currency agent's key and port are here. It needs no Gemini settings: no model is involved.
docs/configuration.md lists every setting.
"""

from urllib.parse import urlsplit

from pydantic import Field, SecretStr, field_validator
from pydantic_settings import BaseSettings

from agent_kit.settings import AGENT_SETTINGS_CONFIG, agent_url, long_enough
from currency.frankfurter import DEFAULT_FRANKFURTER_URL, DEFAULT_FX_TIMEOUT_SECONDS

DEFAULT_PORT = 9003
KEY_SETTING = "CURRENCY_AGENT_KEY"
FX_PROVIDERS = ("frankfurter", "mock")
DEFAULT_FX_PROVIDER = "frankfurter"


# Each field is filled from the environment variable of the same name (any letter case), or else from .env.
class AgentSettings(BaseSettings):
    model_config = AGENT_SETTINGS_CONFIG

    # The key a client must send as "Authorization: Bearer <key>" (D197). Required: without it the agent won't
    # start. Make one with: python -c "import secrets; print(secrets.token_urlsafe(32))"
    currency_agent_key: SecretStr
    currency_agent_port: int = Field(default=DEFAULT_PORT, ge=1024, le=65535)
    # Rate provider selection ("frankfurter" live or "mock" offline/checks).
    fx_provider: str = DEFAULT_FX_PROVIDER
    fx_api_base_url: str = DEFAULT_FRANKFURTER_URL
    fx_timeout_seconds: float = Field(default=DEFAULT_FX_TIMEOUT_SECONDS, ge=1.0, le=30.0)

    @field_validator("fx_provider")
    @classmethod
    def _valid_provider(cls, value: str) -> str:
        """Accept only registered FX providers."""
        cleaned = value.strip().lower()
        if cleaned not in FX_PROVIDERS:
            raise ValueError(f"FX_PROVIDER must be one of: {', '.join(FX_PROVIDERS)}")
        return cleaned

    @field_validator("fx_api_base_url")
    @classmethod
    def _valid_base_url(cls, value: str) -> str:
        """Require an http(s) base URL with no query, fragment, or credentials."""
        cleaned = value.strip().rstrip("/")
        parts = urlsplit(cleaned)
        bad = parts.query or parts.fragment or parts.username or parts.password
        if parts.scheme not in ("http", "https") or not parts.hostname or bad:
            raise ValueError("FX_API_BASE_URL must be an http(s) URL without query, fragment, or credentials")
        return cleaned

    # A pydantic validator: it runs as the settings are read.
    @field_validator("currency_agent_key")
    @classmethod
    def _long_enough(cls, value: SecretStr) -> SecretStr:
        """The key, if it's long enough. Raises ValueError (naming the setting, never the key) otherwise."""
        return long_enough(value, KEY_SETTING)

    @property
    def url(self) -> str:
        """Where clients reach the agent: its Agent Card names this address."""
        return agent_url(self.currency_agent_port)
