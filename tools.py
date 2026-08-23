"""
tools.py — The two real tools the agent calls.

These are plain Python functions that read/write the SubscriptionMemory.
They return JSON strings so the LLM can parse the results and decide
what to do next.
"""

import json
from memory import SubscriptionMemory


def add_subscription(name: str, cost: float, memory: SubscriptionMemory) -> str:
    """
    Add a subscription to the store.

    Args:
        name: Subscription name (e.g. "Netflix")
        cost: Monthly cost in INR (e.g. 649)
        memory: The agent's memory object

    Returns:
        JSON string confirming the addition and current total.
    """
    memory.add_subscription(name, cost)
    return json.dumps({
        "status": "added",
        "name": name,
        "cost": cost,
        "running_total": memory.get_total(),
        "total_subscriptions": memory.get_count()
    })


def get_monthly_total(memory: SubscriptionMemory) -> str:
    """
    Get the total monthly cost with a full breakdown.

    Args:
        memory: The agent's memory object

    Returns:
        JSON string with per-item breakdown, total, count, and budget status.
    """
    subs = memory.get_all_subscriptions()
    total = memory.get_total()
    budget = memory.get_budget()

    result = {
        "subscriptions": subs,
        "total_monthly_cost": total,
        "count": len(subs)
    }

    # If we know the budget, include the comparison
    if budget is not None:
        result["budget"] = budget
        result["over_by"] = max(0, total - budget)
        result["under_by"] = max(0, budget - total)
        result["within_budget"] = total <= budget

    return json.dumps(result)


# ── OpenAI Function Calling Schema ──────────────────────
# This tells the LLM what tools are available and how to call them.

TOOLS_SCHEMA = [
    {
        "type": "function",
        "function": {
            "name": "add_subscription",
            "description": (
                "Add a subscription with its monthly cost in INR. "
                "Call this EVERY TIME the user mentions a subscription and its price."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "name": {
                        "type": "string",
                        "description": "Name of the subscription (e.g. Netflix, Spotify)"
                    },
                    "cost": {
                        "type": "number",
                        "description": "Monthly cost in INR (e.g. 649)"
                    }
                },
                "required": ["name", "cost"]
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "get_monthly_total",
            "description": (
                "Get the total monthly cost of all tracked subscriptions "
                "with a per-item breakdown. Call this BEFORE answering any "
                "question about totals, budgets, or affordability."
            ),
            "parameters": {
                "type": "object",
                "properties": {},
                "required": []
            }
        }
    }
]
