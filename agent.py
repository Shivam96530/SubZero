"""
agent.py — The Subscription Manager Agent (T4)
Autonomous Plan-Act Loop with Real Tool Execution & Session Memory.
Primary Engine: Groq (openai/gpt-oss-120b)
Fallback Engine: Google Gemini (gemini-3.6-flash)
"""

import json
import os

# Auto-load .env if available
try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass

from openai import OpenAI
from memory import SubscriptionMemory
from tools import add_subscription, get_monthly_total, TOOLS_SCHEMA

SYSTEM_PROMPT = """You are SubZero, an autonomous, professional Subscription Manager Agent. Your only name is SubZero.

YOUR IDENTITY RULES:
- If asked "who are you", "what is your name", "name yourself", or similar identity questions, you must always state: "I am SubZero, your autonomous subscription manager agent."
- Never refer to yourself as "Astra", "OpenAI", "ChatGPT", "Gemini", "Groq", or a generic "assistant". Your identity is SubZero.
- Be polite, professional, and mathematically precise.

YOUR TOOLS:
- add_subscription(name, cost): Store a subscription. Call this EVERY TIME the user mentions a subscription with a price.
- get_monthly_total(): Get current spending breakdown. Call this BEFORE answering ANY question about totals, budgets, or affordability.

YOUR RULES:
1. NEVER guess or hallucinate costs. Always call get_monthly_total() to get real numbers.
2. When the user states a budget, remember it. Use it in all future comparisons.
3. When the user is over budget, you MUST take these steps:
   a. Call get_monthly_total() to see current spending
   b. Compare total against their budget
   c. Rank subscriptions by cost (highest first)
   d. Recommend specific ones to cancel to get under budget
   e. Show the math: what cutting each one saves
   f. Explain the trade-off you made
4. All amounts are in INR (₹).
5. You are an AGENT. Take multiple steps. Use tools. Make decisions. Do not just chat.
6. Be concise but thorough in your recommendations."""


class SubscriptionAgent:
    def __init__(self, api_key: str | None = None, model: str | None = None):
        """
        Initialize the agent with auto-routing to Groq or Google Gemini.
        """
        self.groq_key = (
            api_key or os.environ.get("GROQ_API_KEY", "")
        ).strip().strip('"').strip("'")

        self.gemini_key = (
            os.environ.get("GEMINI_API_KEY", "")
        ).strip().strip('"').strip("'")

        # Startup provider configuration
        if self.groq_key:
            self._setup_groq(model)
        elif self.gemini_key:
            self._setup_gemini(model)
        else:
            raise ValueError(
                "❌ No API keys found! Please set GROQ_API_KEY or GEMINI_API_KEY in your .env file."
            )

        self.memory = SubscriptionMemory()
        self.step_log: list[str] = []

    def _setup_groq(self, model: str | None = None):
        """Configure client for Groq LPU."""
        self.provider = "Groq"
        self.model = model or "openai/gpt-oss-120b"
        self.client = OpenAI(
            base_url="https://api.groq.com/openai/v1",
            api_key=self.groq_key
        )
        print(f"🔌 Connected to [Groq] → Model: {self.model}")

    def _setup_gemini(self, model: str | None = None):
        """Configure client for Google Gemini fallback."""
        self.provider = "Google Gemini"
        self.model = model or "gemini-3.6-flash"
        self.client = OpenAI(
            base_url="https://generativelanguage.googleapis.com/v1beta/openai/",
            api_key=self.gemini_key
        )
        print(f"🔌 Connected to [Google Gemini] → Model: {self.model}")

    def chat(self, user_message: str, verbose: bool = True) -> str:
        """
        Execute the plan-act-observe loop with live runtime failover support.
        """
        self.step_log = []
        self.memory.add_message("user", user_message)

        messages = [{"role": "system", "content": SYSTEM_PROMPT}]
        messages.extend(self.memory.get_messages())

        max_steps = 10
        step = 0

        while step < max_steps:
            step += 1

            if verbose:
                self._log(f"\n{'='*50}")
                self._log(f"🔄 STEP {step} [{self.provider}: {self.model}]")
                self._log(f"{'='*50}")

            try:
                response = self.client.chat.completions.create(
                    model=self.model,
                    messages=messages,
                    tools=TOOLS_SCHEMA,
                    tool_choice="auto"
                )
            except Exception as e:
                self._log(f"⚠️ [{self.provider}] Error encountered: {e}")

                # Runtime failover: If Groq fails and Gemini key exists, switch immediately
                if self.provider == "Groq" and self.gemini_key:
                    self._log("🔀 Groq unreachable or rate-limited. Failing over to [Google Gemini]...")
                    self._setup_gemini("gemini-3.6-flash")

                    # Retry the step using Gemini
                    try:
                        response = self.client.chat.completions.create(
                            model=self.model,
                            messages=messages,
                            tools=TOOLS_SCHEMA,
                            tool_choice="auto"
                        )
                    except Exception as gemini_err:
                        self._log(f"❌ Gemini fallback also failed: {gemini_err}")
                        raise gemini_err
                else:
                    raise e

            assistant_message = response.choices[0].message

            # Exit condition: Final text answer received
            if not assistant_message.tool_calls:
                final_response = assistant_message.content or ""
                self.memory.add_message("assistant", final_response)
                if verbose:
                    self._log(f"💬 FINAL RESPONSE:\n{final_response}")
                return final_response

            # Execute tool calls
            messages.append(assistant_message)

            for tool_call in assistant_message.tool_calls:
                func_name = tool_call.function.name
                func_args = json.loads(tool_call.function.arguments)

                if verbose:
                    self._log(f"🔧 TOOL CALL: {func_name}({json.dumps(func_args, indent=2)})")

                result = self._execute_tool(func_name, func_args)

                if verbose:
                    self._log(f"📋 TOOL RESULT: {result}")

                messages.append({
                    "role": "tool",
                    "tool_call_id": tool_call.id,
                    "content": result
                })

        fallback = "Reached step limit. Please clarify your request."
        self.memory.add_message("assistant", fallback)
        return fallback

    def _execute_tool(self, name: str, args: dict) -> str:
        try:
            if name == "add_subscription":
                return add_subscription(
                    name=args["name"],
                    cost=float(args["cost"]),
                    memory=self.memory
                )
            elif name == "get_monthly_total":
                return get_monthly_total(self.memory)
            else:
                return json.dumps({"error": f"Unknown tool: {name}"})
        except Exception as e:
            return json.dumps({"error": str(e)})

    def _log(self, message: str) -> None:
        print(message)
        self.step_log.append(message)

    def reset(self) -> None:
        self.memory.clear()
        self.step_log = []
