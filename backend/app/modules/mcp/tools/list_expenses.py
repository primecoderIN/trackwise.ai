"""The list_expenses MCP tool: matching expenses (paged with limit and offset), and how many match in all."""

from typing import Annotated

from mcp.server.mcpserver import MCPServer
from pydantic import Field

from app.modules import expenses
from app.modules.mcp.caller import current_caller
from app.modules.mcp.contracts import ExpenseSearch, ToolName
from app.modules.mcp.tools.context import ToolContext
from app.modules.mcp.tools.support import READS_ONLY, given, tool_errors
from app.modules.mcp.views import to_view

MAX_ROWS = 50


def register_list_expenses(server: MCPServer, context: ToolContext) -> None:
    """Add `list_expenses` with optional `limit` (1..50) and `offset` pagination."""
    bus, views = context.bus, context.views

    # Filters combine with AND; "" leaves a filter out; offset pages past older items.
    @server.tool(
        name=ToolName.LIST_EXPENSES,
        annotations=READS_ONLY,
        description="List expenses, newest first, optionally filtered and paged with limit/offset. Use it to find "
        "expense ids before updating or deleting, or to page through older transactions.",
    )
    def list_expenses(
        start_date: Annotated[str, Field(description="Only expenses on or after this date (YYYY-MM-DD).")] = "",
        end_date: Annotated[str, Field(description="Only expenses on or before this date (YYYY-MM-DD).")] = "",
        category: Annotated[str, Field(description="Only this category (by name).")] = "",
        merchant: Annotated[str, Field(description="Only this exact merchant (any letter case).")] = "",
        search: Annotated[str, Field(description="Only expenses whose merchant or note contains this text.")] = "",
        limit: Annotated[
            int, Field(description=f"Max rows to return (1-{MAX_ROWS}, default {MAX_ROWS}).", ge=1, le=MAX_ROWS)
        ] = MAX_ROWS,
        offset: Annotated[int, Field(description="Skip this many newest matching expenses (default 0).", ge=0)] = 0,
    ) -> ExpenseSearch:
        with tool_errors():
            category_name = given(category)
            filters = expenses.ExpenseFilters.model_validate(
                {
                    "start_date": given(start_date),
                    "end_date": given(end_date),
                    "category_id": views.category_id(category_name) if category_name else None,
                    "merchant": given(merchant),
                    "search": given(search),
                    "limit": limit,
                    "offset": offset,
                }
            )
            found = bus.ask(expenses.ListExpenses(owner_id=current_caller(), filters=filters))
            names = views.category_names()
            return ExpenseSearch(
                count=found.total,
                expenses=[to_view(e, names) for e in found.items],
                truncated=found.total > offset + len(found.items),
            )
