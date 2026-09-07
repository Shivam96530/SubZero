/* ═══════════════════════════════════════════════════
   SUBZERO — LANDING PAGE + PROFESSIONAL CHAT
   ═══════════════════════════════════════════════════ */

(function () {
  "use strict";

  /* ─── Count-Up ─── */
  function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
  }

  function animateValue(el, target, decimals, prefix, suffix, duration) {
    const start = performance.now();
    function update(now) {
      const progress = Math.min((now - start) / duration, 1);
      const current = easeOutCubic(progress) * target;
      el.textContent = prefix + current.toFixed(decimals) + suffix;
      if (progress < 1) requestAnimationFrame(update);
    }
    requestAnimationFrame(update);
  }

  function initCounters() {
    const stats = document.querySelectorAll(".stat");
    let triggered = false;
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting && !triggered) {
          triggered = true;
          stats.forEach((stat, i) => {
            const el      = stat.querySelector(".stat-value");
            const target  = parseFloat(stat.dataset.target);
            const prefix  = stat.dataset.prefix || "";
            const suffix  = stat.dataset.suffix || "";
            const decimals = parseInt(stat.dataset.decimals, 10) || 0;
            setTimeout(
              () => animateValue(el, target, decimals, prefix, suffix, 1500 + i * 80),
              480 + i * 90
            );
          });
          observer.disconnect();
        }
      });
    }, { threshold: 0.25 });
    stats.forEach((stat) => observer.observe(stat));
  }

  /* ─── Mobile Menu ─── */
  function initMobileMenu() {
    const burger  = document.querySelector(".burger");
    const overlay = document.querySelector(".mobile-overlay");
    const menu    = document.querySelector(".mobile-menu");
    const links   = document.querySelectorAll(".mobile-link");
    if (!burger) return;

    function openMenu() {
      burger.setAttribute("aria-expanded", "true");
      overlay.removeAttribute("hidden");
      menu.removeAttribute("hidden");
      document.body.classList.add("menu-open");
    }

    function closeMenu() {
      burger.setAttribute("aria-expanded", "false");
      overlay.setAttribute("hidden", "");
      menu.setAttribute("hidden", "");
      document.body.classList.remove("menu-open");
    }

    burger.addEventListener("click", () => {
      burger.getAttribute("aria-expanded") === "true" ? closeMenu() : openMenu();
    });
    overlay.addEventListener("click", closeMenu);
    links.forEach((link) => link.addEventListener("click", closeMenu));
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeMenu(); });
    window.addEventListener("resize", () => { if (window.innerWidth > 720) closeMenu(); });
  }

  /* ─── Chat Interface ─── */
  function initChat() {
    const modal      = document.getElementById("chat-modal");
    const messagesEl = document.getElementById("chat-messages");
    const input      = document.getElementById("chat-input");
    const sendBtn    = document.getElementById("chat-send");
    const closeBtn   = document.getElementById("close-chat");
    const resetBtn   = document.getElementById("reset-chat");
    const statusText = document.getElementById("chat-status-text");

    const triggers = [
      document.getElementById("launch-chat-hero"),
      document.getElementById("launch-chat-header"),
      document.getElementById("launch-chat-mobile")
    ].filter(Boolean);

    function openChat()  { modal.removeAttribute("hidden"); setTimeout(() => input.focus(), 100); }
    function closeChat() { modal.setAttribute("hidden", ""); }

    triggers.forEach((t) => t.addEventListener("click", openChat));
    if (closeBtn) closeBtn.addEventListener("click", closeChat);
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !modal.hasAttribute("hidden")) closeChat();
    });

    /* Suggestion chips */
    document.querySelectorAll(".suggestion-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        input.value = chip.dataset.prompt;
        sendMessage();
      });
    });

    /* Reset */
    if (resetBtn) {
      resetBtn.addEventListener("click", async () => {
        try {
          await fetch("/api/reset", { method: "POST" });
          messagesEl.innerHTML = `
            <div class="chat-welcome">
              <div class="chat-welcome-icon"><img src="assets/logo.svg" alt="SubZero Logo" width="32" height="32" /></div>
              <h2 class="chat-welcome-title">Conversation cleared</h2>
              <p class="chat-welcome-desc">Fresh session started. Your subscription list has been reset.</p>
            </div>`;
        } catch (err) {
          console.error(err);
        }
      });
    }

    /* Send message */
    async function sendMessage() {
      const text = input.value.trim();
      if (!text) return;

      // Remove welcome screen on first message
      const welcome = messagesEl.querySelector(".chat-welcome");
      if (welcome) welcome.remove();

      // User message
      appendMessage("user", text);
      input.value = "";
      sendBtn.disabled = true;
      statusText.textContent = "Thinking...";

      // Thinking indicator (with tool traces)
      const thinkingEl = appendThinking();

      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: text })
        });
        if (!res.ok) throw new Error(`Server error ${res.status}`);
        const data = await res.json();

        // Update thinking with real trace
        if (data.steps && data.steps.length > 0) {
          renderToolTrace(thinkingEl, data.steps);
        } else {
          thinkingEl.remove();
        }

        // Final response
        setTimeout(() => {
          appendMessage("agent", data.response || "No response received.");
          statusText.textContent = "Online";
        }, 300);

      } catch (err) {
        thinkingEl.remove();
        appendMessage("agent", `⚠️ Error: ${err.message}. Please make sure the server is running.`);
        statusText.textContent = "Online";
      } finally {
        sendBtn.disabled = false;
        input.focus();
      }
    }

    function appendMessage(role, text) {
      const wrap = document.createElement("div");
      wrap.className = `message ${role}`;
      const avatar = role === "user" ? "You" : "S₀";
      wrap.innerHTML = `
        <div class="message-avatar">${avatar}</div>
        <div class="message-content">
          <div class="message-bubble">${formatMarkdown(text)}</div>
        </div>`;
      messagesEl.appendChild(wrap);
      scrollToBottom();
    }

    function appendThinking() {
      const wrap = document.createElement("div");
      wrap.className = "agent-thinking";
      wrap.innerHTML = `
        <div class="message-avatar">S₀</div>
        <div class="thinking-container">
          <div class="thinking-header">
            <span class="thinking-dot"></span>
            <span>SubZero is reasoning</span>
          </div>
          <div class="typing-indicator">
            <span class="typing-dot"></span>
            <span class="typing-dot"></span>
            <span class="typing-dot"></span>
          </div>
        </div>`;
      messagesEl.appendChild(wrap);
      scrollToBottom();
      return wrap;
    }

    function renderToolTrace(thinkingEl, steps) {
      const container = thinkingEl.querySelector(".thinking-container");
      let traceHtml = `
        <div class="thinking-header thinking-toggle" onclick="this.nextElementSibling.classList.toggle('collapsed')">
          <span class="thinking-dot" style="background:#22c55e"></span>
          <span>▶ Thought for ${countToolCalls(steps) > 0 ? countToolCalls(steps) + ' tool call' + (countToolCalls(steps) > 1 ? 's' : '') : 'a moment'} · click to expand</span>
        </div>
        <div class="tool-trace collapsed">`;

      steps.forEach((step) => {
        const clean = escapeHtml(step.trim());
        if (step.includes("🔄 STEP")) {
          traceHtml += `<span class="tool-step">▸ ${clean.replace(/={3,}/g, "").trim()}</span>\n`;
        } else if (step.includes("🔧 TOOL CALL")) {
          traceHtml += `<span class="tool-name"> ↳ ${clean.replace("🔧 TOOL CALL:", "call").trim()}</span>\n`;
        } else if (step.includes("📋 TOOL RESULT")) {
          const short = clean.replace("📋 TOOL RESULT:", "").trim().substring(0, 140);
          traceHtml += `<span class="tool-result"> ↳ ${short}${short.length >= 140 ? "..." : ""}</span>\n`;
        }
      });

      traceHtml += `</div>`;
      container.innerHTML = traceHtml;
    }

    function countToolCalls(steps) {
      return steps.filter((s) => s.includes("🔧 TOOL CALL")).length;
    }

    function scrollToBottom() {
      messagesEl.scrollTop = messagesEl.scrollHeight;
    }

    function escapeHtml(str) {
      return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
    }

    function formatMarkdown(text) {
      let html = escapeHtml(text);
      // Bold
      html = html.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
      // Tables
      html = renderTables(html);
      // Line breaks
      html = html.replace(/\n/g, "<br />");
      return html;
    }

    function renderTables(text) {
      // Detect and convert markdown tables
      const lines = text.split("\n");
      let output = [];
      let inTable = false;
      let tableRows = [];

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (line.trim().startsWith("|") && line.trim().endsWith("|")) {
          if (!inTable) inTable = true;
          if (/^\|[\s\-|]+\|$/.test(line.trim())) continue; // separator
          tableRows.push(line.trim());
        } else {
          if (inTable && tableRows.length > 0) {
            output.push(buildTable(tableRows));
            tableRows = [];
            inTable = false;
          }
          output.push(line);
        }
      }
      if (inTable && tableRows.length > 0) output.push(buildTable(tableRows));
      return output.join("\n");
    }

    function buildTable(rows) {
      if (rows.length === 0) return "";
      const parseRow = (r) => r.split("|").slice(1, -1).map((c) => c.trim());
      const header = parseRow(rows[0]);
      const body   = rows.slice(1).map(parseRow);

      let html = "<table><thead><tr>";
      header.forEach((h) => html += `<th>${h}</th>`);
      html += "</tr></thead><tbody>";
      body.forEach((r) => {
        html += "<tr>";
        r.forEach((c) => html += `<td>${c}</td>`);
        html += "</tr>";
      });
      html += "</tbody></table>";
      return html;
    }

    sendBtn.addEventListener("click", sendMessage);
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
      }
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    initCounters();
    initMobileMenu();
    initChat();
  });

})();
