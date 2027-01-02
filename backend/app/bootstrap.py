"""The composition root: the one place that knows every module and every adapter, and wires them together.

main.py (the web app), seed.py, mcp_stdio.py and the migrations (for the tables) all build the app from here,
so there's exactly one list of modules, and nothing registers itself as a side effect of being imported.

build() is also the one seam for replacing the outside world: pass it a clock, a language model, expense tools, a
database engine, a file store, an identity provider, or the remote agents, and everything built from the result
uses those instead of the real ones.
"""

from collections.abc import Callable
from dataclasses import dataclass

from fastapi import APIRouter
from mcp.server.mcpserver import MCPServer
from sqlalchemy import Engine, MetaData
from sqlmodel import SQLModel

from app import agents_host
from app.core.agents import RemoteAgents
from app.core.clock import Clock, SystemClock
from app.core.cqrs import MessageBus
from app.core.files import FileStore
from app.core.identity import IdentityProvider
from app.core.llm import LanguageModel
from app.core.rate_limit import RateLimiter
from app.core.skills import SkillLibrary
from app.infrastructure import db
from app.infrastructure.config import Settings, get_settings
from app.infrastructure.files import UnconfiguredFileStore
from app.infrastructure.identity import FirebaseIdentityProvider, UnconfiguredIdentityProvider
from app.infrastructure.llm.gemini import GeminiModel
from app.infrastructure.skills import FolderSkillLibrary
from app.infrastructure.storage.b2 import B2FileStore
from app.infrastructure.storage.b2_wire import B2Config
from app.modules import budgets, expenses, reports
from app.modules.accounts import module as accounts_module
from app.modules.assistant import module as assistant_module
from app.modules.budgets import module as budgets_module
from app.modules.categories import module as categories_module
from app.modules.conversations import module as conversations_module
from app.modules.expenses import module as expenses_module
from app.modules.mcp import module as mcp_module
from app.modules.receipts import module as receipts_module
from app.modules.reports import module as reports_module
from app.modules.splits import module as splits_module

HTTPS_SCHEME = "https://"
# Rate limits for non-model routes (per person for reports/receipts/MCP, plus invite protection).
REPORT_REQUESTS_PER_MINUTE = 20
REPORT_REQUESTS_PER_DAY = 200
RECEIPT_REQUESTS_PER_MINUTE = 15
RECEIPT_REQUESTS_PER_DAY = 150
MCP_REQUESTS_PER_MINUTE = 60
MCP_REQUESTS_PER_DAY = 2000
# Shared-group invite preview & accept limits: per user, per IP, and stricter failed-token limits (D226).
INVITE_REQUESTS_PER_MINUTE = 20
INVITE_REQUESTS_PER_DAY = 100
INVITE_IP_REQUESTS_PER_MINUTE = 30
INVITE_IP_REQUESTS_PER_DAY = 200
INVITE_FAIL_PER_MINUTE = 5
INVITE_FAIL_PER_DAY = 25

# Every module with handlers or tables. (mcp and reports read through other modules' queries.)
MODULES = (
    accounts_module,
    categories_module,
    expenses_module,
    budgets_module,
    splits_module,
    conversations_module,
    receipts_module,
    assistant_module,
)


@dataclass(frozen=True)
class Services:
    """Everything the app is made of, built once by build() and shared by every entry point."""

    clock: Clock
    engine: Engine
    bus: MessageBus
    llm: LanguageModel
    tools: assistant_module.ExpenseTools
    files: FileStore
    agents: RemoteAgents
    recorder: expenses.ExpenseRecorder
    reports: reports.MonthlyReports
    budget_watch: budgets.BudgetWatch
    skills: SkillLibrary
    mcp_server: MCPServer
    access_tokens: accounts_module.AccessTokens
    model_quota: RateLimiter
    report_quota: RateLimiter
    receipt_quota: RateLimiter
    mcp_quota: RateLimiter
    invite_quota: RateLimiter
    invite_ip_quota: RateLimiter
    invite_fail_quota: RateLimiter
    invite_fail_ip_quota: RateLimiter
    public_url: str
    https: bool
    identity: IdentityProvider
    sessions: accounts_module.SessionGate

    def close(self) -> None:
        """Close any background loops, HTTP clients and database pools owned by these services."""
        for resource in (self.agents, self.tools, self.llm, self.files, self.identity):
            closer = getattr(resource, "close", None)
            if callable(closer):
                closer()
        self.engine.dispose()


def build_bus(clock: Clock, engine: Engine) -> MessageBus:
    """The one MessageBus, opening its sessions on `engine`, with every module's handlers registered."""
    bus = MessageBus(db.session_factory(engine), clock)
    for module in MODULES:
        module.register_handlers(bus)
    return bus


def build(
    clock: Clock | None = None,
    llm: LanguageModel | None = None,
    tools: assistant_module.ExpenseTools | None = None,
    engine: Engine | None = None,
    files: FileStore | None = None,
    identity: IdentityProvider | None = None,
    agents: RemoteAgents | None = None,
    skills: SkillLibrary | None = None,
    settings: Settings | None = None,
) -> Services:
    """Build the whole app from injected adapters or configured defaults (fail-closed when external creds are unset)."""
    clock = SystemClock() if clock is None else clock
    settings = get_settings() if settings is None else settings
    engine = db.default_engine() if engine is None else engine
    skills = FolderSkillLibrary(settings.skills_dir) if skills is None else skills
    bus = build_bus(clock, engine)
    if llm is None:
        llm = GeminiModel(
            settings.gemini_api_key, settings.gemini_model, fallback_models=settings.gemini_fallback_models
        )
    agents = (
        agents_host.hosted_agents(
            llm,
            clock,
            fx_provider=settings.fx_provider,
            fx_api_base_url=settings.fx_api_base_url,
            fx_timeout_seconds=settings.fx_timeout_seconds,
        )
        if agents is None
        else agents
    )
    recorder = expenses_module.create_recorder(bus, agents, clock)
    monthly_reports = reports_module.create_reports(bus, skills, clock)
    budget_watch = budgets_module.create_watch(bus)
    mcp_server = mcp_module.create_server(bus, recorder, monthly_reports, clock, budget_watch)
    if tools is None:
        tools = assistant_module.McpExpenseTools(mcp_server)
    files = _file_store(settings) if files is None else files
    identity = _identity_provider(settings, clock) if identity is None else identity
    return Services(
        clock=clock,
        engine=engine,
        bus=bus,
        llm=llm,
        tools=tools,
        files=files,
        agents=agents,
        recorder=recorder,
        reports=monthly_reports,
        budget_watch=budget_watch,
        skills=skills,
        mcp_server=mcp_server,
        access_tokens=accounts_module.create_access_tokens(bus, clock, identity=identity),
        model_quota=RateLimiter(clock, settings.model_requests_per_minute, settings.model_requests_per_day),
        report_quota=RateLimiter(clock, REPORT_REQUESTS_PER_MINUTE, REPORT_REQUESTS_PER_DAY),
        receipt_quota=RateLimiter(clock, RECEIPT_REQUESTS_PER_MINUTE, RECEIPT_REQUESTS_PER_DAY),
        mcp_quota=RateLimiter(clock, MCP_REQUESTS_PER_MINUTE, MCP_REQUESTS_PER_DAY),
        invite_quota=RateLimiter(clock, INVITE_REQUESTS_PER_MINUTE, INVITE_REQUESTS_PER_DAY),
        invite_ip_quota=RateLimiter(clock, INVITE_IP_REQUESTS_PER_MINUTE, INVITE_IP_REQUESTS_PER_DAY),
        invite_fail_quota=RateLimiter(clock, INVITE_FAIL_PER_MINUTE, INVITE_FAIL_PER_DAY),
        invite_fail_ip_quota=RateLimiter(clock, INVITE_FAIL_PER_MINUTE * 2, INVITE_FAIL_PER_DAY * 2),
        public_url=settings.public_url,
        https=settings.public_url.startswith(HTTPS_SCHEME),
        identity=identity,
        sessions=accounts_module.create_session_gate(bus, identity, clock, required_role=settings.auth_required_role),
    )


def _b2_file_store(settings: Settings) -> FileStore:
    """Build B2FileStore from validated Backblaze B2 settings, or UnconfiguredFileStore if unset."""
    missing = settings.missing_for_b2()
    if missing or settings.b2_key_id is None or settings.b2_application_key is None or settings.b2_bucket_name is None:
        return UnconfiguredFileStore(missing)
    return B2FileStore(
        B2Config(
            key_id=settings.b2_key_id,
            application_key=settings.b2_application_key.get_secret_value(),
            bucket_name=settings.b2_bucket_name,
            bucket_id=settings.b2_bucket_id,
            prefix=settings.b2_prefix,
        )
    )


def _firebase_identity_provider(settings: Settings, clock: Clock) -> IdentityProvider:
    """Build FirebaseIdentityProvider from FIREBASE_* settings, or fail closed via UnconfiguredIdentityProvider."""
    missing = settings.missing_for_firebase()
    project_id = settings.firebase_project_id
    if missing or project_id is None:
        return UnconfiguredIdentityProvider(missing)
    return FirebaseIdentityProvider(
        project_id=project_id,
        clock=clock,
        issuer=settings.firebase_issuer,
        jwks_url=settings.firebase_jwks_url,
        role_claim=settings.auth_role_claim,
    )


# Registries for swappable vendor adapters (D221, D229): adding another vendor adds one entry here.
_FILE_STORES: dict[str, Callable[[Settings], FileStore]] = {"b2": _b2_file_store}
_IDENTITY_PROVIDERS: dict[str, Callable[[Settings, Clock], IdentityProvider]] = {
    "firebase": _firebase_identity_provider
}


def _file_store(settings: Settings) -> FileStore:
    """The one place that picks the receipt FileStore adapter for `settings.storage_provider`."""
    builder = _FILE_STORES.get(settings.storage_provider)
    if builder is None:
        raise ValueError(f"Unsupported STORAGE_PROVIDER: {settings.storage_provider!r}")
    return builder(settings)


def _identity_provider(settings: Settings, clock: Clock) -> IdentityProvider:
    """The one place that picks the IdentityProvider adapter for `settings.auth_provider`."""
    builder = _IDENTITY_PROVIDERS.get(settings.auth_provider)
    if builder is None:
        raise ValueError(f"Unsupported AUTH_PROVIDER: {settings.auth_provider!r}")
    return builder(settings, clock)


def api_routers(services: Services) -> list[APIRouter]:
    """Every module's REST routes; main.py puts the X-CSRF and session checks in front of all of them."""
    receipt_files = receipts_module.create_files(services.bus, services.files)
    return [
        accounts_module.create_router(services.sessions),
        categories_module.router,
        expenses_module.create_router(services.recorder, services.budget_watch),
        budgets_module.router,
        splits_module.create_router(services.bus, services.recorder, services.budget_watch),
        conversations_module.router,
        receipts_module.create_router(services.bus, services.files),
        reports_module.create_router(services.reports),
        assistant_module.create_router(
            services.bus, services.tools, services.llm, receipt_files, services.agents, services.clock, services.skills
        ),
        accounts_module.create_account_router(services.bus, services.identity, services.access_tokens),
    ]


def metadata() -> MetaData:
    """Every module's tables, for the migrations (backend/migrations/env.py)."""
    tables = [table for module in MODULES for table in module.TABLES]
    if not all(table.__table__.metadata is SQLModel.metadata for table in tables):
        raise RuntimeError("Every module table must share SQLModel.metadata")
    return SQLModel.metadata
