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
    const modal = document.getElementById("chat-modal");
    const messagesEl = document.getElementById("chat-messages");
    const input = document.getElementById("chat-input");
    const sendBtn = document.getElementById("chat-send");
    const closeBtn = document.getElementById("close-chat");
    const resetBtn = document.getElementById("reset-chat");
    const statusText = document.getElementById("chat-status-text");

    if (!messagesEl || !input) return;

    // Preserve the EXACT original welcome state HTML including suggestion chips
    const originalWelcomeHTML = messagesEl.innerHTML;

    const triggers = [
      document.getElementById("launch-chat-hero"),
      document.getElementById("launch-chat-header"),
      document.getElementById("launch-chat-mobile")
    ].filter(Boolean);

    function openChat() {
      modal.removeAttribute("hidden");
      setTimeout(() => input.focus(), 100);
    }

    function closeChat() {
      modal.setAttribute("hidden", "");
    }

    triggers.forEach((t) => t.addEventListener("click", openChat));
    if (closeBtn) closeBtn.addEventListener("click", closeChat);

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !modal.hasAttribute("hidden")) closeChat();
    });

    /* 
       Event Delegation: Allows suggestion chips to function seamlessly
       even after the welcome screen is destroyed and dynamically rebuilt.
    */
    messagesEl.addEventListener("click", function(e) {
      const chip = e.target.closest(".suggestion-chip");
      if (chip) {
        input.value = chip.dataset.prompt;
        sendMessage();
      }
    });

    /* Professional Toast Alert Handler */
    function showResetToast() {
      // Check if toast element already exists to avoid duplication
      let toast = document.getElementById("reset-toast");
      if (!toast) {
        toast = document.createElement("div");
        toast.id = "reset-toast";
        toast.className = "toast-notification";
        toast.innerHTML = `
          <span class="toast-check-icon"><i class="fa-solid fa-circle-check"></i></span>
          <span>Conversation and state memory cleared</span>
        `;
        document.body.appendChild(toast);
      }

      // Smooth slide and fade in
      setTimeout(() => toast.classList.add("show"), 50);

      // Smooth slide and fade out after 2 seconds
      setTimeout(() => {
        toast.classList.remove("show");
      }, 2000);
    }

    /* Reset Action */
    if (resetBtn) {
      resetBtn.addEventListener("click", async () => {
        try {
          await fetch("/api/reset", { method: "POST" });
          
          // Rebuild the exact starting welcome screen instantly
          messagesEl.innerHTML = originalWelcomeHTML;
          
          // Trigger the linear-style popup notification
          showResetToast();
          
        } catch (err) { 
          console.error("Session reset failed:", err); 
        }
      });
    }

    /* Send message */
    async function sendMessage() {
      const text = input.value.trim();
      if (!text) return;

      // Remove welcome screen cleanly on first message submission
      const welcome = messagesEl.querySelector(".chat-welcome");
      if (welcome) welcome.remove();

      // Append User Bubble
      appendMessage("user", text);
      input.value = "";
      sendBtn.disabled = true;
      statusText.textContent = "Thinking...";

      // Append Unified Agent Bubble with Typing Indicator
      const agentMessageWrap = document.createElement("div");
      agentMessageWrap.className = "message agent";
      agentMessageWrap.innerHTML = `
        <div class="message-avatar">S₀</div>
        <div class="message-content">
          <div class="message-bubble">
            <div class="typing-indicator">
              <span class="typing-dot"></span>
              <span class="typing-dot"></span>
              <span class="typing-dot"></span>
            </div>
          </div>
        </div>`;
      messagesEl.appendChild(agentMessageWrap);
      scrollToBottom();

      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: text })
        });

        if (!res.ok) throw new Error(`Server error ${res.status}`);
        const data = await res.json();

        // Get reference to the message bubble we just created
        const bubble = agentMessageWrap.querySelector(".message-bubble");
        
        let accordionHtml = "";
        
        // Build inline thoughts accordion if steps exist
        if (data.steps && data.steps.length > 0) {
          const toolCallsCount = data.steps.filter(s => s.includes("🔧 TOOL CALL")).length;
          
          accordionHtml = `
            <div class="thought-accordion">
              <div class="thought-header">
                <span class="thought-dot"></span>
                <span>Thought Process (${toolCallsCount} tools used)</span>
                <span class="thought-chevron">▶</span>
              </div>
              <div class="thought-details">`;
              
          data.steps.forEach(step => {
            const clean = escapeHtml(step.trim());
            if (step.includes("🔄 STEP")) {
              accordionHtml += `<span class="thought-step">▸ ${clean.replace(/={3,}/g, "").trim()}</span>\n`;
            } else if (step.includes("🔧 TOOL CALL")) {
              accordionHtml += `<span class="thought-call">  ↳ ${clean.replace("🔧 TOOL CALL:", "call").trim()}</span>\n`;
            } else if (step.includes("📋 TOOL RESULT")) {
              const short = clean.replace("📋 TOOL RESULT:", "").trim().substring(0, 140);
              accordionHtml += `<span class="thought-res">    ↳ ${short}${short.length >= 140 ? "..." : ""}</span>\n`;
            }
          });
          
          accordionHtml += `</div></div>`;
        }

        // Render final answers directly inside the same bubble below the accordion
        bubble.innerHTML = accordionHtml + `<div>${formatMarkdown(data.response || "")}</div>`;
        
        // Toggle thought block — no auto scroll
        const header = bubble.querySelector(".thought-header");
        if (header) {
          header.addEventListener("click", () => {
            const details = bubble.querySelector(".thought-details");
            const chevron = bubble.querySelector(".thought-chevron");
            if (details && chevron) {
              details.classList.toggle("show");
              chevron.classList.toggle("open");
            }
          });
        }

        statusText.textContent = "Online";

      } catch (err) {
        const bubble = agentMessageWrap.querySelector(".message-bubble");
        bubble.innerHTML = `⚠️ System Error: Unable to reach your local agent backend. Ensure server.py is running.`;
        statusText.textContent = "Online";
      } finally {
        sendBtn.disabled = false;
        input.focus();
        scrollToBottom();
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
        <div class="thinking-header" onclick="this.nextElementSibling.classList.toggle('hidden-trace'); this.querySelector('.trace-chevron').classList.toggle('open');">
          <span class="thinking-dot" style="background:#22c55e"></span>
          <span>Reasoning (${countToolCalls(steps)} tools used)</span>
          <span class="trace-chevron">▶</span>
        </div>
        <div class="tool-trace hidden-trace">`;

      steps.forEach((step) => {
        const clean = escapeHtml(step.trim());
        if (step.includes("🔄 STEP")) {
          traceHtml += `<span class="tool-step">▸ ${clean.replace(/={3,}/g, "").trim()}</span>\n`;
        } else if (step.includes("🔧 TOOL CALL")) {
          traceHtml += `<span class="tool-name">  ↳ ${clean.replace("🔧 TOOL CALL:", "call").trim()}</span>\n`;
        } else if (step.includes("📋 TOOL RESULT")) {
          const short = clean.replace("📋 TOOL RESULT:", "").trim().substring(0, 140);
          traceHtml += `<span class="tool-result">    ↳ ${short}${short.length >= 140 ? "..." : ""}</span>\n`;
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
      return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    }

    function formatMarkdown(text) {
      let html = escapeHtml(text);
      html = html.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
      html = renderTables(html);
      html = html.replace(/\n/g, "<br />");
      return html;
    }

    function renderTables(text) {
      const lines = text.split("\n");
      let output = [];
      let inTable = false;
      let tableRows = [];

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (line.trim().startsWith("|") && line.trim().endsWith("|")) {
          if (!inTable) inTable = true;
          if (/^\|[\s\-|]+\|$/.test(line.trim())) continue;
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
      const body = rows.slice(1).map(parseRow);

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
