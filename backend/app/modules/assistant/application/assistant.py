"""The assistant's use cases: answer a message, and carry out an Approve or Cancel.

Application layer. They load a thread's history from the conversations module, run the agent
(agent/agent.py) on the right surface (agent/surfaces.py), record approvals (approvals/), and save the turn
once it has finished. Both routes (/chat and /agent) use them; neither knows about the database or the tools.
Each is given the request's language: the agent replies in it, and everything the server writes is in it.

Everything goes through the bus in short, separate steps (read the history, record a card, save the
turn), never one transaction around the whole run: a model call can take a minute or two, and no
database session stays open while it does.
"""

import logging
from collections.abc import Iterator
from dataclasses import dataclass
from datetime import date
from uuid import uuid4

from app.core.agents import RemoteAgents
from app.core.clock import DEFAULT_TIMEZONE
from app.core.cqrs import MessageBus
from app.core.errors import NotFoundError
from app.core.i18n import Language, translatable
from app.core.llm import ToolCallingModel
from app.core.money import DEFAULT_USER_CURRENCY
from app.core.skills import SkillLibrary
from app.modules import conversations, receipts
from app.modules.assistant.agent.agent import Agent
from app.modules.assistant.agent.events import AgentEvent, TurnFinished
from app.modules.assistant.agent.surfaces import Surface, TextChat, WebPanel
from app.modules.assistant.agent.ui_models import UiContextSnapshot
from app.modules.assistant.application.decisions import approval_turn
from app.modules.assistant.application.receipt_turn import receipt_turn
from app.modules.assistant.approvals import (
    ApprovalPayload,
    DeleteConversationSnapshot,
    RequestApproval,
    RestoreApproval,
    TakeApproval,
)
from app.modules.assistant.delegation import AgentDirectory, Delegator
from app.modules.assistant.receipt_agent.port import ReceiptReader
from app.modules.assistant.skills import SkillTool
from app.modules.assistant.tools.port import ExpenseTools

logger = logging.getLogger(__name__)

# How many earlier turns (user message + everything up to the reply) are sent with each new
# message. Every one is paid for again on every step of the agent loop, so the cap trades memory
# for cost: enough for follow-ups like "make that 300", without resending a whole day's chat.
MAX_HISTORY_TURNS = 10
# Starts every approval id (and so every approval card's surface id), e.g. "approval_3f2a...".
APPROVAL_PREFIX = "approval"
# Said by POST /chat if the agent ever ended without a TurnFinished (it always ends with one).
NO_RESULT = "The agent ended without a result."


def new_thread_id() -> str:
    """A fresh, random thread id, for POST /chat when the client doesn't send one."""
    return uuid4().hex  # 32 characters: exactly the longest thread id allowed


@dataclass(frozen=True)
class Assistant:
    """The use cases, with what they need. Built once by the composition root.

    module.create_router builds it from the bus, the tools adapter, the language model, the receipts module's
    ReceiptFiles, the receipt reader (the receipt agent, over A2A), and the agents the model may delegate to (their
    directory and the remote agents, D206) and the skills (D208), and the routes (api/routes.py) call it:
    run_turn, read_receipt and decide through api/agui_stream.py for POST /agent, chat for POST /chat.
    """

    bus: MessageBus
    tools: ExpenseTools
    llm: ToolCallingModel
    receipt_files: receipts.ReceiptFiles
    receipt_reader: ReceiptReader
    directory: AgentDirectory
    agents: RemoteAgents
    skills: SkillLibrary

    def _next_turn(self, owner_id: int, thread_id: str) -> int:
        """The number the owner's thread's next turn gets: 1 for a new thread."""
        return (self.bus.ask(conversations.GetLastTurn(owner_id=owner_id, thread_id=thread_id)) or 0) + 1

    def _save(self, owner_id: int, thread_id: str, turn: int, finished: TurnFinished) -> None:
        """Store a finished turn's messages as turn number `turn` of the owner's thread, in one transaction."""
        # Saved only when the turn completed, so a failed run leaves no half-turn behind.
        save = conversations.AppendTurn(owner_id=owner_id, thread_id=thread_id, turn=turn, messages=finished.messages)
        self.bus.execute(save)

    def _request_approval(self, owner_id: int, thread_id: str, payload: ApprovalPayload) -> str:
        """Record a new confirmation card for `owner_id`'s thread and return its `approval_id`."""
        approval_id = f"{APPROVAL_PREFIX}_{uuid4().hex}"
        self.bus.execute(
            RequestApproval(owner_id=owner_id, thread_id=thread_id, approval_id=approval_id, payload=payload)
        )
        return approval_id

    def _answer(
        self,
        owner_id: int,
        thread_id: str,
        text: str,
        today: date,
        surface: Surface,
        language: Language,
        *,
        is_user_text: bool = True,
        timezone: str = DEFAULT_TIMEZONE,
        default_currency: str = DEFAULT_USER_CURRENCY,
        display_currency: str = DEFAULT_USER_CURRENCY,
        ui_context: UiContextSnapshot | None = None,
    ) -> Iterator[AgentEvent]:
        """Answer one message in the owner's thread on `surface`, saving the turn when it finishes. Yields its
        events.

        The agent's tools act for the owner: whatever the model asks (even an id that's another person's, say
        from text injected into a message), it reads and changes only their expenses (D191). `language` is the
        request's: the model is asked to reply in it, and the server writes its own texts in it.
        """
        turn = self._next_turn(owner_id, thread_id)
        # Only the last few turns are sent. Older ones stay stored, but the model no longer sees them.
        # Whole turns, so a tool call is never cut off from its result.
        since = turn - MAX_HISTORY_TURNS
        history = self.bus.ask(conversations.GetHistory(owner_id=owner_id, thread_id=thread_id, from_turn=since))
        delegator = Delegator(
            self.directory,
            self.agents,
            self.bus,
            owner_id,
            thread_id,
            today,
            display_currency=display_currency,
        )
        # An agent waiting for this person's answer here gets this message first, on its own task (D206); the
        # model then reads the message with what came of it. Only plain user text answers a waiting question
        # (a form submission does not consume the pending delegation).
        text = yield from delegator.resume(text, can_resume=is_user_text)
        # Beside the expense tools: other agents to delegate to, and the skills to read (each offers nothing if empty).
        extensions = (delegator, SkillTool(self.skills))
        tools = self.tools.acting_for(
            owner_id, timezone=timezone, default_currency=default_currency, display_currency=display_currency
        )
        agent = Agent(llm=self.llm, tools=tools, extensions=extensions)
        for event in agent.run(
            text,
            today,
            history,
            surface,
            language,
            default_currency=default_currency,
            display_currency=display_currency,
            ui_context=ui_context,
        ):
            if isinstance(event, TurnFinished):
                self._save(owner_id, thread_id, turn, event)
            yield event

    def run_turn(
        self,
        owner_id: int,
        thread_id: str,
        text: str,
        today: date,
        language: Language,
        *,
        is_user_text: bool = True,
        timezone: str = DEFAULT_TIMEZONE,
        default_currency: str = DEFAULT_USER_CURRENCY,
        display_currency: str = DEFAULT_USER_CURRENCY,
        ui_context: UiContextSnapshot | None = None,
    ) -> Iterator[AgentEvent]:
        """Answer one of the owner's messages in the web panel, in `language`."""
        panel = WebPanel(
            request_approval=lambda payload: self._request_approval(owner_id, thread_id, payload),
            bus=self.bus,
            owner_id=owner_id,
            thread_id=thread_id,
            ui_context=ui_context,
        )
        return self._answer(
            owner_id,
            thread_id,
            text,
            today,
            panel,
            language,
            is_user_text=is_user_text,
            timezone=timezone,
            default_currency=default_currency,
            display_currency=display_currency,
            ui_context=ui_context,
        )

    def read_receipt(
        self,
        owner_id: int,
        thread_id: str,
        receipt_id: int,
        message: str,
        today: date,
        language: Language,
        *,
        timezone: str = DEFAULT_TIMEZONE,
        default_currency: str = DEFAULT_USER_CURRENCY,
        display_currency: str = DEFAULT_USER_CURRENCY,
    ) -> Iterator[AgentEvent]:
        """A receipt attached in the web panel (with `message`, possibly empty): read it and offer it as the expense
        form, pre-filled, saving the turn when it finishes. No agent loop: a person confirms the form first.

        Raises NotFoundError for a receipt the owner doesn't have and ExternalServiceError if the receipt agent can't
        be reached or can't read it (receipt_turn.py).
        """
        turn = self._next_turn(owner_id, thread_id)
        tools = self.tools.acting_for(
            owner_id, timezone=timezone, default_currency=default_currency, display_currency=display_currency
        )
        files, reader = self.receipt_files, self.receipt_reader
        for event in receipt_turn(
            files, reader, tools, owner_id, receipt_id, message, today, language, default_currency=default_currency
        ):
            if isinstance(event, TurnFinished):
                self._save(owner_id, thread_id, turn, event)
            yield event

    def decide(
        self,
        owner_id: int,
        thread_id: str,
        approval_id: str,
        approved: bool,
        language: Language,
        *,
        timezone: str = DEFAULT_TIMEZONE,
        default_currency: str = DEFAULT_USER_CURRENCY,
        display_currency: str = DEFAULT_USER_CURRENCY,
    ) -> Iterator[AgentEvent]:
        """Approve or Cancel on a delete card. WHAT gets deleted is the server's snapshot of that card.

        The whole decision (take the card, check, delete, save the turn) is carried out before the first
        event goes out. Nothing is left half done if the browser disconnects while reading, and on an error
        the card is put back at once, in this same thread. Only the owner's own card is found (another person's is
        unknown, D190), and the delete runs with tools acting for them. The reply is written in `language`.
        """
        card = self.bus.execute(TakeApproval(owner_id=owner_id, thread_id=thread_id, approval_id=approval_id))
        try:
            turn = self._next_turn(owner_id, thread_id)
            tools = self.tools.acting_for(
                owner_id, timezone=timezone, default_currency=default_currency, display_currency=display_currency
            )
            events = list(
                approval_turn(
                    card.payload if card else None,
                    approved,
                    tools,
                    language,
                    direct_executor=lambda p: self._execute_direct_approval(owner_id, p),
                )
            )
            finished = events[-1]
            assert isinstance(finished, TurnFinished)
            self._save(owner_id, thread_id, turn, finished)
        except Exception:
            if card is not None:
                # The decision failed midway: put the card back as it was, so pressing Approve again works.
                # If the expense was deleted after all, Approve's check will find it gone.
                logger.warning("approval %s not completed; putting the card back", approval_id)
                restore = RestoreApproval(owner_id=owner_id, thread_id=thread_id, approval_id=approval_id, card=card)
                self.bus.execute(restore)
            raise
        yield from events

    def _execute_direct_approval(self, owner_id: int, payload: ApprovalPayload) -> bool:
        """Execute an assistant-owned approval action (such as deleting stored conversation threads)."""
        if isinstance(payload, DeleteConversationSnapshot):
            delete_cls = getattr(conversations, "DeleteConversation", None)
            if delete_cls is not None:
                self.bus.execute(
                    delete_cls(
                        owner_id=owner_id,
                        thread_id=None if payload.delete_all else payload.target_thread_id,
                        delete_all=payload.delete_all,
                    )
                )
                return True
        return False

    def chat(
        self,
        owner_id: int,
        message: str,
        thread_id: str | None,
        today: date,
        language: Language,
        *,
        timezone: str = DEFAULT_TIMEZONE,
        default_currency: str = DEFAULT_USER_CURRENCY,
        display_currency: str = DEFAULT_USER_CURRENCY,
    ) -> tuple[str, TurnFinished]:
        """POST /chat: the whole reply at once, in text only. Unlike AG-UI, the server names threads here.

        The model is asked to reply in `language`, and the server writes its own texts in it. Returns the thread id
        and the finished turn. Raises NotFoundError for a thread id the owner doesn't have (another person's
        included: it isn't revealed, D190).
        """
        if thread_id is None:
            thread_id = new_thread_id()
        elif self.bus.ask(conversations.GetLastTurn(owner_id=owner_id, thread_id=thread_id)) is None:
            # A typo'd id should be an error, not a silent new conversation.
            raise NotFoundError(translatable(conversations.ConversationText.THREAD_NOT_FOUND, thread_id=thread_id))
        finished = None
        for event in self._answer(
            owner_id,
            thread_id,
            message,
            today,
            TextChat(),
            language,
            timezone=timezone,
            default_currency=default_currency,
            display_currency=display_currency,
        ):
            if isinstance(event, TurnFinished):
                finished = event
        if finished is None:  # can't happen: the agent always ends with one
            raise RuntimeError(NO_RESULT)
        return thread_id, finished
