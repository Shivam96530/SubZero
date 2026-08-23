"""
server.py — Flask backend bridging the SubZero landing page to the AI agent.
"""

import os
from flask import Flask, request, jsonify, send_from_directory

# ── Load variables from .env if present ──────────────────────────
try:
    from dotenv import load_dotenv  # type: ignore[import-untyped]
    load_dotenv()
    print("✅ Local environment variables loaded successfully from .env")
except ImportError:
    print("⚠️ python-dotenv not installed. Falling back to system environment variables.")
# ─────────────────────────────────────────────────────────────────

from agent import SubscriptionAgent

app = Flask(__name__, static_folder=".")

# Singleton agent (preserves memory across web chat turns)
_agent = None

def get_agent():
    global _agent
    if _agent is None:
        _agent = SubscriptionAgent()
    return _agent


@app.route("/")
def index():
    return send_from_directory(".", "index.html")


@app.route("/<path:path>")
def static_files(path):
    return send_from_directory(".", path)


@app.route("/api/chat", methods=["POST"])
def chat():
    data    = request.json or {}
    message = data.get("message", "").strip()
    if not message:
        return jsonify({"error": "Empty message"}), 400

    try:
        agent    = get_agent()
        response = agent.chat(message, verbose=True)
        return jsonify({
            "response": response,
            "steps":    list(agent.step_log),
            "provider": agent.provider,
            "model":    agent.model,
        })
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route("/api/reset", methods=["POST"])
def reset():
    global _agent
    if _agent is not None:
        _agent.reset()
    return jsonify({"status": "ok"})


if __name__ == "__main__":
    if not os.environ.get("GROQ_API_KEY"):
        print("⚠️  GROQ_API_KEY not set. Run:")
        print('   Windows PowerShell: $env:GROQ_API_KEY="gsk_..."')
        print('   macOS/Linux:        export GROQ_API_KEY="gsk_..."')

    print("\n🚀 SubZero running at http://127.0.0.1:5000\n")
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port, debug=False)
