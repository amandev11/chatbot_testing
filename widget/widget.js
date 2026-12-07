(() => {
  "use strict";

  if (typeof window === "undefined" || typeof document === "undefined") {
    return;
  }

  // Prevent duplicate mounting if the embed script is included more than once.
  if (document.querySelector("[data-gemini-chat-widget]")) {
    return;
  }

  // Capture currentScript synchronously before any async/DOMContentLoaded callback.
  const currentScript = document.currentScript;
  const dataset = currentScript ? currentScript.dataset : {};
  const globalConfig =
    window.GeminiChatWidgetConfig && typeof window.GeminiChatWidgetConfig === "object"
      ? window.GeminiChatWidgetConfig
      : {};

  function sanitizeHexColor(value, fallback) {
    if (typeof value === "string" && /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(value.trim())) {
      return value.trim();
    }
    return fallback;
  }

  function sanitizeApiUrl(value, fallback) {
    if (typeof value !== "string" || !value.trim()) {
      return fallback;
    }
    try {
      const parsed = new URL(value.trim(), window.location.href);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        return parsed.href;
      }
    } catch {
      // Ignore invalid URL and fall back safely.
    }
    return fallback;
  }

  function sanitizeText(value, fallback, maxLen = 160) {
    if (typeof value !== "string") return fallback;
    const trimmed = value.trim();
    return trimmed ? trimmed.slice(0, maxLen) : fallback;
  }

  function parsePrompts(rawPrompts, fallback) {
    if (Array.isArray(rawPrompts)) {
      const cleaned = rawPrompts.map((p) => sanitizeText(p, "", 120)).filter(Boolean).slice(0, 4);
      return cleaned.length ? cleaned : fallback;
    }
    if (typeof rawPrompts === "string" && rawPrompts.trim()) {
      const cleaned = rawPrompts
        .split("|")
        .map((p) => sanitizeText(p, "", 120))
        .filter(Boolean)
        .slice(0, 4);
      return cleaned.length ? cleaned : fallback;
    }
    return fallback;
  }

  const config = {
    apiUrl: sanitizeApiUrl(
      dataset.apiUrl || globalConfig.apiUrl,
      "http://localhost:3000/api/chat"
    ),
    title: sanitizeText(dataset.title || globalConfig.title, "NovaDesk Assistant", 60),
    subtitle: sanitizeText(
      dataset.subtitle || globalConfig.subtitle,
      "Ask about pricing, features, or security",
      80
    ),
    welcome: sanitizeText(
      dataset.welcome || globalConfig.welcome,
      "Hi! I'm the NovaDesk assistant. Ask me anything about plans, security, SLAs, or onboarding.",
      300
    ),
    placeholder: sanitizeText(
      dataset.placeholder || globalConfig.placeholder,
      "Ask a plain-text question...",
      80
    ),
    accent: sanitizeHexColor(dataset.accent || globalConfig.accent, "#2563eb"),
    theme: (dataset.theme || globalConfig.theme) === "dark" ? "dark" : "light",
    position: (dataset.position || globalConfig.position) === "left" ? "left" : "right",
    prompts: parsePrompts(dataset.prompts || globalConfig.prompts, [
      "What are your pricing plans?",
      "Is NovaDesk SOC 2 compliant?",
      "How does the 14-day trial work?",
    ]),
    maxLength: 1000,
  };

  const SVG_NS = "http://www.w3.org/2000/svg";

  function createSvgIcon(paths, size = 20) {
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("width", String(size));
    svg.setAttribute("height", String(size));
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    for (const d of paths) {
      const pathEl = document.createElementNS(SVG_NS, "path");
      pathEl.setAttribute("d", d);
      svg.appendChild(pathEl);
    }
    return svg;
  }

  const isDark = config.theme === "dark";
  const CSS_TEXT = `
    :host {
      --gcw-accent: ${config.accent};
      --gcw-accent-dark: ${isDark ? "color-mix(in srgb, var(--gcw-accent) 85%, #ffffff)" : "color-mix(in srgb, var(--gcw-accent) 85%, #000000)"};
      --gcw-bg: ${isDark ? "#0d0d0c" : "#ffffff"};
      --gcw-surface: ${isDark ? "#151514" : "#f8fafc"};
      --gcw-border: ${isDark ? "#2a2a28" : "#e2e8f0"};
      --gcw-text: ${isDark ? "#ecebe6" : "#0f172a"};
      --gcw-muted: ${isDark ? "#8a8984" : "#64748b"};
      --gcw-user-text: #ffffff;
      --gcw-tag-bg: ${isDark ? "#232321" : "#e2e8f0"};
      --gcw-chip-hover: ${isDark ? "#1f1f1d" : "#eff6ff"};
      --gcw-error-bg: ${isDark ? "#2c1215" : "#fef2f2"};
      --gcw-error-border: ${isDark ? "#7f1d1d" : "#fecaca"};
      --gcw-error-text: ${isDark ? "#fca5a5" : "#991b1b"};
      --gcw-radius: 16px;
      --gcw-shadow: 0 20px 45px -12px rgba(0, 0, 0, 0.45), 0 4px 12px rgba(0, 0, 0, 0.2);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, Helvetica, Arial, sans-serif;
      color: var(--gcw-text);
      line-height: 1.5;
    }

    *, *::before, *::after {
      box-sizing: border-box;
    }

    .gcw-sr-only {
      position: absolute;
      width: 1px;
      height: 1px;
      padding: 0;
      margin: -1px;
      overflow: hidden;
      clip: rect(0, 0, 0, 0);
      white-space: nowrap;
      border: 0;
    }

    .gcw-launcher {
      position: fixed;
      bottom: 20px;
      ${config.position === "left" ? "left: 20px;" : "right: 20px;"}
      z-index: 2147483000;
      width: 56px;
      height: 56px;
      border-radius: 9999px;
      border: 1px solid ${isDark ? "rgba(236, 235, 230, 0.22)" : "transparent"};
      background: var(--gcw-accent);
      color: #ffffff;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      box-shadow: 0 10px 25px -5px rgba(15, 23, 42, 0.3);
      transition: transform 0.18s ease, background-color 0.18s ease;
    }

    .gcw-launcher:hover {
      background: var(--gcw-accent-dark);
      transform: translateY(-2px);
    }

    .gcw-launcher:focus-visible,
    .gcw-icon-btn:focus-visible,
    .gcw-send-btn:focus-visible,
    .gcw-chip:focus-visible,
    .gcw-input:focus-visible {
      outline: 2px solid var(--gcw-accent);
      outline-offset: 2px;
    }

    .gcw-panel {
      position: fixed;
      inset: auto;
      bottom: 88px;
      ${config.position === "left" ? "left: 20px;" : "right: 20px;"}
      z-index: 2147483001;
      width: min(390px, calc(100vw - 24px));
      max-width: calc(100vw - 24px);
      height: min(560px, calc(100dvh - 112px));
      max-height: calc(100dvh - 112px);
      margin: 0;
      padding: 0;
      border: 1px solid var(--gcw-border);
      border-radius: var(--gcw-radius);
      background: var(--gcw-bg);
      color: var(--gcw-text);
      box-shadow: var(--gcw-shadow);
      overflow: hidden;
    }

    .gcw-panel:not(:popover-open):not(.gcw-open) {
      display: none;
    }

    .gcw-panel:is(:popover-open, .gcw-open) {
      display: flex;
      flex-direction: column;
    }

    .gcw-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 14px 16px;
      background: var(--gcw-accent);
      color: #ffffff;
      flex-shrink: 0;
    }

    .gcw-header-info {
      min-width: 0;
    }

    .gcw-title-row {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .gcw-status-dot {
      width: 8px;
      height: 8px;
      border-radius: 9999px;
      background: #4ade80;
      flex-shrink: 0;
    }

    .gcw-title {
      margin: 0;
      font-size: 15px;
      font-weight: 600;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .gcw-subtitle {
      margin: 2px 0 0;
      font-size: 12px;
      opacity: 0.9;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .gcw-header-actions {
      display: flex;
      align-items: center;
      gap: 4px;
      flex-shrink: 0;
    }

    .gcw-icon-btn {
      width: 32px;
      height: 32px;
      border-radius: 8px;
      border: none;
      background: rgba(255, 255, 255, 0.14);
      color: #ffffff;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      transition: background-color 0.15s ease;
    }

    .gcw-icon-btn:hover {
      background: rgba(255, 255, 255, 0.25);
    }

    .gcw-messages {
      flex: 1 1 auto;
      overflow-y: auto;
      overscroll-behavior: contain;
      padding: 16px;
      background: var(--gcw-surface);
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .gcw-msg-row {
      display: flex;
      flex-direction: column;
      max-width: 86%;
    }

    .gcw-msg-row[data-role="user"] {
      align-self: flex-end;
      align-items: flex-end;
    }

    .gcw-msg-row[data-role="assistant"],
    .gcw-msg-row[data-role="error"] {
      align-self: flex-start;
      align-items: flex-start;
    }

    .gcw-bubble {
      padding: 10px 13px;
      border-radius: 14px;
      font-size: 14px;
      line-height: 1.45;
      white-space: pre-wrap;
      overflow-wrap: anywhere;
      word-break: break-word;
    }

    .gcw-msg-row[data-role="user"] .gcw-bubble {
      background: var(--gcw-accent);
      color: var(--gcw-user-text);
      border-bottom-right-radius: 4px;
    }

    .gcw-msg-row[data-role="assistant"] .gcw-bubble {
      background: var(--gcw-bg);
      color: var(--gcw-text);
      border: 1px solid var(--gcw-border);
      border-bottom-left-radius: 4px;
    }

    .gcw-msg-row[data-role="error"] .gcw-bubble {
      background: var(--gcw-error-bg);
      color: var(--gcw-error-text);
      border: 1px solid var(--gcw-error-border);
      border-bottom-left-radius: 4px;
    }

    .gcw-sources {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
      margin-top: 6px;
    }

    .gcw-source-tag {
      font-size: 11px;
      color: var(--gcw-muted);
      background: var(--gcw-tag-bg);
      padding: 2px 7px;
      border-radius: 9999px;
    }

    .gcw-chips {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 4px;
    }

    .gcw-chip {
      font-size: 12px;
      font-family: inherit;
      padding: 6px 10px;
      border-radius: 9999px;
      border: 1px solid var(--gcw-border);
      background: var(--gcw-bg);
      color: var(--gcw-text);
      cursor: pointer;
      transition: border-color 0.15s ease, background-color 0.15s ease;
    }

    .gcw-chip:hover {
      border-color: var(--gcw-accent);
      background: var(--gcw-chip-hover);
    }

    .gcw-typing {
      font-size: 13px;
      color: var(--gcw-muted);
      font-style: italic;
    }

    .gcw-footer {
      padding: 12px;
      background: var(--gcw-bg);
      border-top: 1px solid var(--gcw-border);
      flex-shrink: 0;
    }

    .gcw-form {
      display: flex;
      align-items: flex-end;
      gap: 8px;
    }

    .gcw-input {
      flex: 1 1 auto;
      min-height: 40px;
      max-height: 104px;
      resize: none;
      padding: 9px 12px;
      font-family: inherit;
      font-size: 14px;
      line-height: 1.4;
      color: var(--gcw-text);
      background: var(--gcw-surface);
      border: 1px solid var(--gcw-border);
      border-radius: 10px;
    }

    .gcw-send-btn {
      width: 40px;
      height: 40px;
      flex-shrink: 0;
      border: none;
      border-radius: 10px;
      background: var(--gcw-accent);
      color: #ffffff;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      transition: background-color 0.15s ease, opacity 0.15s ease;
    }

    .gcw-send-btn:hover:not(:disabled) {
      background: var(--gcw-accent-dark);
    }

    .gcw-send-btn:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    .gcw-hint {
      margin: 6px 2px 0;
      font-size: 11px;
      color: var(--gcw-muted);
      display: flex;
      justify-content: space-between;
    }

    @media (prefers-reduced-motion: reduce) {
      .gcw-launcher,
      .gcw-icon-btn,
      .gcw-send-btn,
      .gcw-chip {
        transition: none;
      }
    }
  `;

  function mountWidget() {
    if (!document.body || document.querySelector("[data-gemini-chat-widget]")) {
      return;
    }

    const host = document.createElement("div");
    host.setAttribute("data-gemini-chat-widget", "true");
    const shadow = host.attachShadow({ mode: "open" });

    const styleEl = document.createElement("style");
    styleEl.textContent = CSS_TEXT;
    shadow.appendChild(styleEl);

    // Launcher button
    const launcherBtn = document.createElement("button");
    launcherBtn.type = "button";
    launcherBtn.className = "gcw-launcher";
    launcherBtn.setAttribute("aria-label", `Open ${config.title}`);
    launcherBtn.setAttribute("aria-expanded", "false");
    launcherBtn.setAttribute("aria-controls", "gcw-panel");
    const chatIcon = createSvgIcon(
      ["M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"],
      24
    );
    const closeLauncherIcon = createSvgIcon(["M18 6 6 18", "m6 6 12 12"], 24);
    launcherBtn.appendChild(chatIcon);

    // Non-modal top-layer dialog panel
    const panel = document.createElement("dialog");
    panel.id = "gcw-panel";
    panel.className = "gcw-panel";
    const supportsPopover = Object.hasOwn(HTMLElement.prototype, "popover");
    if (supportsPopover) {
      panel.setAttribute("popover", "manual");
    }
    panel.setAttribute("aria-labelledby", "gcw-title");

    // Header
    const header = document.createElement("header");
    header.className = "gcw-header";

    const headerInfo = document.createElement("div");
    headerInfo.className = "gcw-header-info";

    const titleRow = document.createElement("div");
    titleRow.className = "gcw-title-row";

    const dot = document.createElement("span");
    dot.className = "gcw-status-dot";
    dot.setAttribute("aria-hidden", "true");

    const titleEl = document.createElement("h2");
    titleEl.id = "gcw-title";
    titleEl.className = "gcw-title";
    titleEl.textContent = config.title;

    titleRow.appendChild(dot);
    titleRow.appendChild(titleEl);

    const subtitleEl = document.createElement("p");
    subtitleEl.className = "gcw-subtitle";
    subtitleEl.textContent = config.subtitle;

    headerInfo.appendChild(titleRow);
    headerInfo.appendChild(subtitleEl);

    const headerActions = document.createElement("div");
    headerActions.className = "gcw-header-actions";

    const resetBtn = document.createElement("button");
    resetBtn.type = "button";
    resetBtn.className = "gcw-icon-btn";
    resetBtn.setAttribute("aria-label", "Start a new conversation");
    resetBtn.setAttribute("title", "New chat");
    resetBtn.appendChild(
      createSvgIcon(["M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8", "M3 3v5h5"], 16)
    );

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "gcw-icon-btn";
    closeBtn.setAttribute("aria-label", "Close chat");
    closeBtn.setAttribute("title", "Close");
    closeBtn.appendChild(createSvgIcon(["M18 6 6 18", "m6 6 12 12"], 16));

    headerActions.appendChild(resetBtn);
    headerActions.appendChild(closeBtn);
    header.appendChild(headerInfo);
    header.appendChild(headerActions);

    // Messages log
    const messagesEl = document.createElement("div");
    messagesEl.className = "gcw-messages";
    messagesEl.setAttribute("role", "log");
    messagesEl.setAttribute("aria-live", "polite");
    messagesEl.setAttribute("aria-relevant", "additions");

    // Footer form
    const footer = document.createElement("footer");
    footer.className = "gcw-footer";

    const form = document.createElement("form");
    form.className = "gcw-form";

    const inputLabel = document.createElement("label");
    inputLabel.className = "gcw-sr-only";
    inputLabel.setAttribute("for", "gcw-input");
    inputLabel.textContent = "Message";

    const inputEl = document.createElement("textarea");
    inputEl.id = "gcw-input";
    inputEl.className = "gcw-input";
    inputEl.rows = 1;
    inputEl.maxLength = config.maxLength;
    inputEl.placeholder = config.placeholder;
    inputEl.required = true;

    const sendBtn = document.createElement("button");
    sendBtn.type = "submit";
    sendBtn.className = "gcw-send-btn";
    sendBtn.setAttribute("aria-label", "Send message");
    sendBtn.appendChild(createSvgIcon(["m22 2-7 20-4-9-9-4Z", "M22 2 11 13"], 18));

    form.appendChild(inputLabel);
    form.appendChild(inputEl);
    form.appendChild(sendBtn);

    const hintEl = document.createElement("div");
    hintEl.className = "gcw-hint";

    const hintLeft = document.createElement("span");
    hintLeft.textContent = "Plain text only";

    const charCount = document.createElement("span");
    charCount.textContent = `0/${config.maxLength}`;

    hintEl.appendChild(hintLeft);
    hintEl.appendChild(charCount);

    footer.appendChild(form);
    footer.appendChild(hintEl);

    panel.appendChild(header);
    panel.appendChild(messagesEl);
    panel.appendChild(footer);

    shadow.appendChild(launcherBtn);
    shadow.appendChild(panel);
    document.body.appendChild(host);

    // State
    let isOpen = false;
    let isSending = false;
    let previousInteractionId = null;

    function scrollToBottom() {
      messagesEl.scrollTop = messagesEl.scrollHeight;
    }

    /**
     * Strictly uses textContent and createElement — zero innerHTML/HTML parsing —
     * guaranteeing XSS-safe rendering for all user and AI responses.
     */
    function appendMessage(role, text, sources = []) {
      const row = document.createElement("div");
      row.className = "gcw-msg-row";
      row.setAttribute("data-role", role);

      const bubble = document.createElement("div");
      bubble.className = "gcw-bubble";
      bubble.textContent = String(text ?? "");
      row.appendChild(bubble);

      if (role === "assistant" && Array.isArray(sources) && sources.length > 0) {
        const sourcesEl = document.createElement("div");
        sourcesEl.className = "gcw-sources";
        for (const src of sources) {
          if (!src || typeof src.title !== "string") continue;
          const tag = document.createElement("span");
          tag.className = "gcw-source-tag";
          tag.textContent = src.title;
          sourcesEl.appendChild(tag);
        }
        if (sourcesEl.childElementCount > 0) {
          row.appendChild(sourcesEl);
        }
      }

      messagesEl.appendChild(row);
      scrollToBottom();
      return row;
    }

    function appendQuickChips() {
      const chipWrap = document.createElement("div");
      chipWrap.className = "gcw-chips";
      for (const promptText of config.prompts) {
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "gcw-chip";
        chip.textContent = promptText;
        chip.addEventListener("click", () => {
          chipWrap.remove();
          sendMessage(promptText);
        });
        chipWrap.appendChild(chip);
      }
      messagesEl.appendChild(chipWrap);
      scrollToBottom();
    }

    function resetConversation() {
      previousInteractionId = null;
      messagesEl.replaceChildren();
      appendMessage("assistant", config.welcome);
      appendQuickChips();
    }

    function setOpenState(nextOpen) {
      isOpen = nextOpen;
      launcherBtn.setAttribute("aria-expanded", String(isOpen));
      launcherBtn.setAttribute(
        "aria-label",
        isOpen ? `Close ${config.title}` : `Open ${config.title}`
      );
      launcherBtn.replaceChildren(isOpen ? closeLauncherIcon : chatIcon);

      if (isOpen) {
        if (supportsPopover && typeof panel.showPopover === "function") {
          if (!panel.matches(":popover-open")) {
            panel.showPopover();
          }
        } else {
          panel.classList.add("gcw-open");
        }
        inputEl.focus();
      } else {
        if (supportsPopover && typeof panel.hidePopover === "function") {
          if (panel.matches(":popover-open")) {
            panel.hidePopover();
          }
        } else {
          panel.classList.remove("gcw-open");
        }
        launcherBtn.focus();
      }
    }

    function resizeInput() {
      inputEl.style.height = "auto";
      inputEl.style.height = `${Math.min(inputEl.scrollHeight, 104)}px`;
      charCount.textContent = `${inputEl.value.length}/${config.maxLength}`;
    }

    async function sendMessage(rawText) {
      const text = typeof rawText === "string" ? rawText.trim() : "";
      if (!text || isSending) return;
      if (text.length > config.maxLength) {
        appendMessage(
          "error",
          `Message must be ${config.maxLength} characters or fewer.`
        );
        return;
      }

      isSending = true;
      sendBtn.disabled = true;
      inputEl.value = "";
      resizeInput();

      appendMessage("user", text);

      const typingRow = document.createElement("div");
      typingRow.className = "gcw-msg-row";
      typingRow.setAttribute("data-role", "assistant");
      const typingBubble = document.createElement("div");
      typingBubble.className = "gcw-bubble gcw-typing";
      typingBubble.textContent = "Thinking...";
      typingRow.appendChild(typingBubble);
      messagesEl.appendChild(typingRow);
      scrollToBottom();

      try {
        const payload = { message: text };
        if (previousInteractionId) {
          payload.previousInteractionId = previousInteractionId;
        }

        const response = await fetch(config.apiUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        let data = null;
        try {
          data = await response.json();
        } catch {
          data = null;
        }

        typingRow.remove();

        if (!response.ok) {
          const errMsg =
            data && typeof data.error === "string"
              ? data.error
              : `Request failed (HTTP ${response.status}).`;
          appendMessage("error", errMsg);
          return;
        }

        if (data && typeof data.interactionId === "string") {
          previousInteractionId = data.interactionId;
        }

        const replyText =
          data && typeof data.reply === "string"
            ? data.reply
            : "No response received from the assistant.";
        appendMessage("assistant", replyText, data?.sources || []);
      } catch {
        typingRow.remove();
        appendMessage(
          "error",
          "Could not reach the chat server. Verify the backend is running and CORS allows this origin."
        );
      } finally {
        isSending = false;
        sendBtn.disabled = false;
        if (isOpen) {
          inputEl.focus();
        }
      }
    }

    // Event wiring
    launcherBtn.addEventListener("click", () => setOpenState(!isOpen));
    closeBtn.addEventListener("click", () => setOpenState(false));
    resetBtn.addEventListener("click", () => {
      resetConversation();
      inputEl.focus();
    });

    panel.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && isOpen) {
        event.preventDefault();
        setOpenState(false);
      }
    });

    inputEl.addEventListener("input", resizeInput);

    inputEl.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
        event.preventDefault();
        form.requestSubmit();
      }
    });

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      sendMessage(inputEl.value);
    });

    // Initialize welcome message & chips
    resetConversation();

    // Expose controlled widget API
    window.GeminiChatWidget = {
      open: () => setOpenState(true),
      close: () => setOpenState(false),
      toggle: () => setOpenState(!isOpen),
      reset: () => resetConversation(),
    };
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountWidget, { once: true });
  } else {
    mountWidget();
  }
})();
