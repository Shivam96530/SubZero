# Product Requirements Document

## SubZero — AI-Powered Subscription Manager Agent

| Field | Detail |
|------------------|---------------------------------------------|
| **Version** | 1.0 |
| **Author** | Shivam |
| **Course** | CSE476 — Agentic AI & Intelligent Automation |
| **Assessment** | CA1 Project 1: Build a Real Agent |
| **Topic** | T4 — Subscription Manager |
| **Team Size** | Solo |
| **Date** | August 2025 |
| **Status** | Complete |

---

## 1. Executive Summary

SubZero is an autonomous AI agent that tracks, analyses, and optimises a user's monthly subscription spending through natural-language conversation. Unlike passive expense dashboards, SubZero actively reasons over live spending data, compares aggregate costs against a user-defined budget, and recommends specific cancellations ranked by cost-impact — all within a multi-step plan-act-observe loop. The agent is built on a provider-agnostic architecture with automatic failover from Groq's LPU inference engine to Google Gemini, ensuring uninterrupted operation even under rate limits or upstream outages. The entire system is configured through a single `.env` file and requires zero code changes to switch providers.

---

## 2. Problem Statement

### 2.1 The Pain
- The average consumer maintains **12–15 active subscriptions** across streaming, cloud storage, SaaS, fitness, and news platforms but lacks real-time visibility into aggregate monthly spend.
- Forgotten free trials silently convert to paid plans, draining an estimated **₹4,200 per user annually** in unused subscriptions (CRED Fintech Report, 2024).
- When budgets tighten, users face **decision paralysis** — they know they need to cut costs but cannot quickly identify which subscriptions to cancel first or how much each cancellation saves.

### 2.2 The Gap
Existing tools (Rocket Money, Cleo, CRED) are **full mobile applications** requiring bank linking, system permissions, and significant onboarding friction. There is no lightweight, conversational AI agent that can manage subscriptions through natural language in real time without any setup beyond a chat window.

---

## 3. Market Context

| Signal | Data Point |
|---------------------------------|-----------------------------------------------|
| Global subscription economy | $275 B+ (2024), growing ~18 % CAGR |
| Rocket Money acquisition | $810 M by Intuit (2022) |
| Cleo AI funding | $100 M+ Series C (2024) |
| Apple / Google OS integration | Both vendors now ship native subscription screens |
| B2B SaaS management | Zylo, Torii, Productiv — $1 B+ category |

**SubZero addresses the conversational-agent layer** that sits above these products — the intelligence that decides *what to cut and why*, delivered through a zero-setup chat interface.

---

## 4. Target User Persona

**Arjun, 21, CS undergraduate**
- Maintains Netflix, Spotify, Gym, Canva Pro, iCloud, YouTube Premium, Adobe CC, and a forgotten Duolingo trial.
- Actual monthly subscription spend: ~₹5,200. Perceived spend: ~₹3,000.
- Wants an AI that tells him exactly what to cancel when his budget is tight — not a dashboard he has to interpret himself.

---

## 5. Product Requirements

### 5.1 Core Agentic Capabilities (Rubric: Implementation — 10 marks)

| Requirement | Specification |
|--------------------------|-------------------------------------------------------|
| **Tool 1** | `add_subscription(name, cost)` — registers a subscription into a live in-memory dictionary and returns the updated running total as structured JSON |
| **Tool 2** | `get_monthly_total()` — reads the full subscription store, computes the aggregate cost, and calculates the over/under delta against a stated budget |
| **Plan-Act Loop** | Multi-step reasoning: gather data → compare → rank → decide → explain |
| **Memory** | Dual-layer: structured store (`dict[str, float]`) + conversational buffer (`list[dict]`) |
| **Agentic Decision** | Agent autonomously selects which subscriptions to cancel, shows arithmetic, and explains trade-offs |

### 5.2 Provider Architecture (Resilience)

| Priority | Provider | Model | Key Prefix |
|----------|----------------|----------------------------|----------------------|
| 1 | Groq | `openai/gpt-oss-120b` | `gsk_` |
| 2 | Google Gemini | `gemini-3.6-flash` | `AIza` |

- Auto-detection via key prefix at startup. The agent connects to whichever provider's key is present in the `.env` file.
- Runtime failover: if the primary provider returns an error mid-session, the agent automatically retries with the standby provider within the same turn.
- All providers accessed via the **standard OpenAI Python SDK** — no provider-specific libraries required.

### 5.3 Non-Functional Requirements

| Attribute | Target |
|-----------------|--------------------------------------------------|
| Latency | < 1.0 s for a complete multi-step agent trace |
| Accuracy | Cost totals are tool-computed in Python, never estimated by the LLM |
| Resilience | Graceful failover across two providers with zero user intervention |
| Accessibility | `prefers-reduced-motion` respected on landing page |
| Configuration | `.env` file — no hardcoded secrets in source code |
| Dependencies | `openai>=1.30.0`, `flask>=3.0.0`, `python-dotenv>=1.0.0` |

---

## 6. Technical Architecture

```text
┌─────────────────────────────────────────────────────────┐
│                    USER (Natural Language)              │
└────────────────────────┬────────────────────────────────┘
                         │
                         ▼
┌─────────────────────────────────────────────────────────┐
│               PLAN-ACT LOOP  (agent.py)                 │
│                                                         │
│  ┌──────────┐      ┌───────────┐      ┌───────────────┐ │
│  │  THINK   │───▶  │    ACT    │───▶  │   OBSERVE     │ │
│  │  (LLM    │      │ (execute  │      │  (read tool   │ │
│  │  decides)│      │   tool)   │      │   result)     │ │
│  └────▲─────┘      └───────────┘      └───────┬───────┘ │
│       │                                       │         │
│       └────── more steps needed? ◀────────────┘         │
│               │ no                                      │
│               ▼                                         │
│         FINAL RESPONSE                                  │
│                                                         │
│  ┌─────────────────────────────────────────────┐        │
│  │         PROVIDER ROUTING ENGINE             │        │
│  │  Groq (primary) → Gemini (standby)          │        │
│  │  Auto-loaded from .env at startup            │        │
│  └─────────────────────────────────────────────┘        │
└──────────┬───────────────────────────┬──────────────────┘
           │                           │
           ▼                           ▼
┌─────────────────────┐    ┌──────────────────────────┐
│  TOOLS (tools.py)   │    │   MEMORY (memory.py)     │
│                     │    │                          │
│ add_subscription()  │    │ sub_store: {name: cost}  │
│ get_monthly_total() │    │ chat_history: [msgs]     │
│                     │    │ user_budget: float       │
└─────────────────────┘    └──────────────────────────┘
```

---

## 7. Demo Scenarios (Rubric: Presentation — 10 marks)

| # | User Goal | Agent Steps | Proof of Agency |
|---|-----------|-------------|-----------------|
| 1 | "Add Netflix ₹649, Spotify ₹119, Gym ₹2499, Canva ₹599. What is my total?" | 4× `add_subscription` + 1× `get_monthly_total` = 5 steps | Multi-tool orchestration |
| 2 | "My budget is ₹3,000. What should I cancel?" | 1× `get_monthly_total` + ranked recommendations over memory | Agentic decision-making |
| 3 | "I cancelled Canva. Add iCloud ₹99. Am I under budget now?" | State mutation + cross-turn budget recall + recalculation | Memory persistence |

---

## 8. Landing Page (Presentation Layer)

A single-viewport, full-bleed video-background landing page built with static HTML, CSS, and vanilla JavaScript. Serves as the product's public-facing identity and viva presentation opener. Includes a live chat interface connected to the Python agent via a Flask backend.

| Component | Specification |
|-------------------|---------------------------------------------------|
| Background | Looping CloudFront MP4, `object-fit: cover`, 100% opacity |
| Typography | BubbledotICG-FinePos (display) + Inter (UI) |
| Hero | Headline + subhead + CTA with glow animation |
| Trust Row | 3 overlapping brand avatar rings (Spotify, Apple, Adobe) + enterprise pill |
| Stats Footer | 4 interactive hover cards with glassmorphic tooltip panels |
| Chat Interface | Full SaaS-style modal with suggestion chips, tool-trace display, and markdown rendering |
| Backend Bridge | `server.py` — Flask server routing `/api/chat` to the agent's plan-act loop |
| Mobile | Fully responsive with burger menu + blurred overlay |
| Accessibility | `prefers-reduced-motion` kills all animations |

---

## 9. One Honest Failure & Architectural Resilience

During development, the GitHub Models inference endpoint (`models.inference.ai.azure.com` and `models.github.ai`) entered a scheduled retirement brownout, returning HTTP 410 and 404 errors despite valid GitHub authentication. Rather than treating this as a blocker, I re-architected the provider layer to auto-detect API key prefixes and route to Groq's LPU inference engine (`openai/gpt-oss-120b`) as the primary backend with Google Gemini (`gemini-3.6-flash`) as a hot-standby fallback. This migration reduced average step latency from ~2.1 s to under 1.0 s, eliminated all dependency on the deprecated Azure endpoint, and introduced zero additional SDK dependencies — both providers are accessed through the standard OpenAI Python client. Provider selection is now controlled entirely through the `.env` configuration file without any code changes.

---

## 10. Risk Matrix

| Risk | Likelihood | Impact | Mitigation |
|-----------------------------------|------------|--------|-------------------------------------------------|
| LLM hallucinates costs | Medium | High | System prompt mandates tool calls before any cost answer; all figures are Python-computed |
| Provider rate limit during viva | Low | High | Dual-provider failover; both Groq and Gemini keys loaded from `.env` |
| Video fails to load | Low | Low | Black `#000` fallback background ensures legibility |
| Font CDN unavailable | Low | Low | Geist Pixel Circle local fallback in display font stack |
| Tool call parsing error | Low | Medium | `try/except` wrapper returns structured error JSON to the LLM |

---

## 11. Success Criteria

| Rubric | Marks | Evidence |
|-----------------|-------|--------------------------------------------------|
| Implementation | 10 | Working plan-act loop, 2 real tools, dual-layer memory, provider failover |
| Presentation | 10 | Runnable notebook (3 scenarios with traces), interactive landing page, polished README |
| Viva | 10 | Clean code, point-to-line explanations, live chat demo |

---

## 12. Deliverables

| File | Purpose |
|--------------------|--------------------------------------------|
| `agent.py` | Plan-act loop + provider routing engine |
| `tools.py` | `add_subscription`, `get_monthly_total` |
| `memory.py` | Subscription store + conversation buffer |
| `demo.ipynb` | 3 runnable scenarios with visible traces |
| `server.py` | Flask bridge between landing page and agent |
| `index.html` | Landing page + chat modal structure |
| `styles.css` | Landing page styling + hover cards + animations |
| `main.js` | Chat bridge, count-up stats, mobile navigation |
| `.env` | API key configuration (excluded from version control) |
| `README.md` | Tools, memory, honest failure |
| `PRD.md` | This document |
| `requirements.txt` | `openai`, `flask`, `python-dotenv` |

---

## 13. Timeline

| Day | Milestone |
|-----|------------------------------------------|
| 1 | Agent skeleton + tool implementation |
| 2 | Memory layer + plan-act loop |
| 3 | Provider routing engine (Groq + Gemini) |
| 4 | Landing page (HTML + CSS + JS + Flask bridge) |
| 5 | Notebook demo + README + PRD |
| 6 | Integration testing + edge cases |
| 7 | Viva preparation + dry run |
