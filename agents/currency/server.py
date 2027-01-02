"""The currency agent's composition root: build_app wires the pieces; create_app picks the real ones.

The one place that picks the rate provider (Frankfurter v2 live by default, or MockRateProvider when FX_PROVIDER=mock)
and the clock. __main__.py serves create_app(settings); a check calls build_app with its own provider and a fixed
clock. The web app itself is the agent kit's (agent_kit/server.py, D202).
"""

from starlette.applications import Starlette

from agent_kit.http import request_limit
from agent_kit.server import build_agent_app, start_logging
from app.core.clock import Clock, SystemClock
from currency.card import build_card
from currency.executor import CurrencyExecutor
from currency.frankfurter import FrankfurterRateProvider
from currency.rates import MockRateProvider, RateProvider
from currency.settings import AgentSettings

# The agent's own loggers ("currency.*").
AGENT_LOGGER = "currency"


def build_rate_provider(settings: AgentSettings, clock: Clock) -> RateProvider:
    """Select the RateProvider adapter configured by `settings.fx_provider`."""
    if settings.fx_provider == "mock":
        return MockRateProvider()
    return FrankfurterRateProvider(
        settings.fx_api_base_url,
        timeout_seconds=settings.fx_timeout_seconds,
        clock=clock,
    )


def build_app(settings: AgentSettings, rates: RateProvider, clock: Clock) -> Starlette:
    """The agent's web app: its card, the JSON-RPC route and the gate in front of them, converting with `rates`. A
    request carries no file, so the smallest request limit applies."""
    executor = CurrencyExecutor(rates, clock)
    app = build_agent_app(build_card(settings.url), executor, settings.currency_agent_key, request_limit())
    app.state.rate_provider = rates
    return app


def create_app(settings: AgentSettings) -> Starlette:
    """The agent as it runs: logging on, the configured rate provider, the system clock."""
    start_logging(AGENT_LOGGER)
    clock = SystemClock()
    return build_app(settings, build_rate_provider(settings, clock), clock)
