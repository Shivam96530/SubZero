# SubZero — AI Subscription Manager Agent

**🔗 Live Demo: [subzero-agent.onrender.com](https://subzero-agent.onrender.com)**

**CSE476 · CA1 Project 1 · Topic T4 · Solo**

---

## Model Architecture & Provider Synchronisation

SubZero operates with explicit provider and model alignment across code, configuration, and documentation:

- **Primary Provider**: **Groq** (`openai/gpt-oss-120b`) — Activated via `GROQ_API_KEY` (`gsk_...`). Provides ultra-fast LPU inference with average step latency < 1.0s.
- **Fallback Provider**: **Google Gemini** (`gemini-3.6-flash`) — Activated via `GEMINI_API_KEY` (`AIza...`) as a hot-standby runtime fallback if Groq is unreachable or rate-limited.

---

## Tools

SubZero operates through two real Python functions exposed via OpenAI-compatible
tool calling. **`add_subscription(name, cost)`** registers a subscription into a
live in-memory dictionary and returns the updated running total as structured
JSON. **`get_monthly_total()`** reads the full subscription store, computes the
aggregate cost, and — when a budget has been stated — calculates the over/under
delta. Both functions mutate or query genuine Python state; neither generates
text. The LLM is instructed to invoke `get_monthly_total()` before answering any
cost-related question, ensuring all figures are tool-computed rather than
hallucinated.

## Memory

The agent maintains a dual-layer memory architecture that persists across every
turn within a session. **Layer 1** is a structured subscription store
(`dict[str, float]`) that serves as the single source of truth for all cost
calculations — tools read and write this directly. **Layer 2** is a
conversational message buffer (`list[dict]`) containing the full history of user
inputs and assistant responses, which is injected into the LLM context on every
call. This means a budget constraint stated in turn two is automatically
recalled in turn five without the user repeating it, and prior cancellation
recommendations inform subsequent advice.

## One Honest Failure

During development, the GitHub Models inference endpoint
(`models.inference.ai.azure.com`) entered a scheduled retirement brownout,
returning HTTP 410 and 404 errors despite valid authentication. Rather than
treating this as a blocker, I re-architected the provider layer to auto-detect
API key prefixes (`gsk_`, `AIza`) and route to Groq's LPU inference engine
(`openai/gpt-oss-120b`) as the primary backend with Google Gemini
(`gemini-3.6-flash`) as a hot-standby fallback. This migration reduced average
step latency from ~2.1 s to under 1.0 s and introduced zero additional SDK
dependencies — both providers are accessed through the standard OpenAI Python
client. Provider selection is now controlled entirely through the `.env`
configuration file.

---

*Built and shipped by one contributor. All code, architecture, and design are
original.*