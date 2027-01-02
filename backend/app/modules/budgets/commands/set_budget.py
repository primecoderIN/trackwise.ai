"""SetBudget: set one of a person's monthly budgets (overall, or for a category). The command, its body and handler.

A slice of the budgets module's write side. module.py registers the handler with the bus; callers send the command:
PUT /budgets/overall and PUT /budgets/categories/{id} (api.py), and in Phase 27 part 2 the assistant's tool. Setting a
budget that exists changes its limit; otherwise one is created. The bus commits; the handler never does.
"""

from pydantic import BaseModel, ConfigDict

from app.core.cqrs import Command, Context
from app.core.errors import BusinessRuleError
from app.core.i18n import translatable
from app.core.ids import UserId
from app.core.money import DEFAULT_CURRENCY, CurrencyCode, major_to_minor
from app.modules import categories
from app.modules.budgets.i18n import BudgetText
from app.modules.budgets.persistence import repository
from app.modules.budgets.persistence.tables import Budget
from app.modules.budgets.values import BudgetLimit


# The body of the PUT routes: the new monthly limit, in the user's display currency major units.
class BudgetChange(BaseModel):
    """A monthly limit, in major units of the owner's display currency."""

    model_config = ConfigDict(frozen=True, extra="forbid")

    limit: BudgetLimit


# Sent by the PUT routes (and MCP's set_budget). category_id None means the overall budget.
class SetBudget(Command[int]):
    """Set `owner_id`'s monthly budget for a category, or the overall one. Returns the budget's id."""

    owner_id: UserId
    category_id: categories.CategoryId | None = None
    limit: BudgetLimit
    display_currency: CurrencyCode = DEFAULT_CURRENCY


def set_budget(ctx: Context, command: SetBudget) -> int:
    """Create or change the owner's budget for the command's scope, and return its id. The limit is stored in minor
    units of `display_currency`; updated_at comes from the clock. Raises BusinessRuleError for a missing category."""
    category_id = command.category_id
    # budget.category_id has no foreign key (each module owns its tables): this check keeps it pointing at a category.
    if category_id is not None and ctx.bus.ask(categories.GetCategory(category_id=category_id)) is None:
        raise BusinessRuleError(translatable(BudgetText.CATEGORY_MISSING, category_id=category_id))
    limit_minor = major_to_minor(command.limit, command.display_currency)
    budget = repository.find(ctx.session, command.owner_id, category_id)
    if budget is None:
        budget = Budget(
            owner_id=command.owner_id,
            category_id=category_id,
            limit_minor=limit_minor,
            currency=command.display_currency,
            updated_at=ctx.clock.now(),
        )
    else:
        budget.limit_minor = limit_minor
        budget.currency = command.display_currency
        budget.updated_at = ctx.clock.now()
    return repository.save(ctx.session, budget)
