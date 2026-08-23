"""
memory.py — Two kinds of memory for the Subscription Manager Agent.

1. Subscription Store: a dictionary of {name: cost} that tools read and write.
   This is the source of truth for all cost calculations.

2. Conversation Buffer: a list of {role, content} messages that gives the
   LLM context about earlier turns (budget stated, recommendations made, etc.).
"""


class SubscriptionMemory:
    def __init__(self):
        # Structured store — tools read/write this
        self.subscriptions: dict[str, float] = {}

        # User's stated monthly budget (None until they tell us)
        self.user_budget: float | None = None

        # Full conversation history for LLM context
        self.conversation_history: list[dict] = []

    # ── Subscription Store ──────────────────────────────

    def add_subscription(self, name: str, cost: float) -> None:
        """Add or update a subscription."""
        self.subscriptions[name] = cost

    def get_all_subscriptions(self) -> dict[str, float]:
        """Return a copy of all subscriptions."""
        return dict(self.subscriptions)

    def get_total(self) -> float:
        """Sum of all monthly subscription costs."""
        return sum(self.subscriptions.values())

    def get_count(self) -> int:
        return len(self.subscriptions)

    # ── Budget ──────────────────────────────────────────

    def set_budget(self, budget: float) -> None:
        """Remember the user's monthly budget."""
        self.user_budget = budget

    def get_budget(self) -> float | None:
        return self.user_budget

    # ── Conversation Buffer ─────────────────────────────

    def add_message(self, role: str, content: str) -> None:
        """Append a message to the conversation history."""
        self.conversation_history.append({"role": role, "content": content})

    def get_messages(self) -> list[dict]:
        """Return the full conversation history for the LLM."""
        return list(self.conversation_history)

    def clear(self) -> None:
        """Reset everything (useful between demo scenarios)."""
        self.subscriptions.clear()
        self.user_budget = None
        self.conversation_history.clear()
