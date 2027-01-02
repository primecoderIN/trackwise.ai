"""What every MCP tool registrar is given: ToolContext (bus, expense views, split views, recorders, reports, clock)."""

from dataclasses import dataclass

from app.core.clock import Clock
from app.core.cqrs import MessageBus
from app.modules import budgets, expenses, reports, splits
from app.modules.mcp.split_views import SplitViews
from app.modules.mcp.views import ExpenseViews


@dataclass(frozen=True)
class ToolContext:
    """Shared collaborators injected into every MCP tool registrar."""

    bus: MessageBus
    views: ExpenseViews
    split_views: SplitViews
    recorder: expenses.ExpenseRecorder
    split_recorder: splits.SplitRecorder
    monthly_reports: reports.MonthlyReports
    clock: Clock
    budget_watch: budgets.BudgetWatch
