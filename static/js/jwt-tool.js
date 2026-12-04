(function () {
  "use strict";

  const Elements = {
    input: document.getElementById("jwt-input"),
    editorShell: document.getElementById("jwt-editor-shell"),
    inputMeta: document.getElementById("jwt-input-meta"),
    parseStatus: document.getElementById("jwt-parse-status"),
    statusLabel: document.getElementById("jwt-status-label"),
    loadExample: document.getElementById("load-jwt-example"),
    paste: document.getElementById("paste-jwt"),
    clear: document.getElementById("clear-jwt"),
    errorBox: document.getElementById("jwt-error"),
    errorTitle: document.getElementById("jwt-error-title"),
    errorDetail: document.getElementById("jwt-error-detail"),
    emptyState: document.getElementById("jwt-empty-state"),
    results: document.getElementById("jwt-results"),
    summaryBadge: document.getElementById("jwt-summary-badge"),
    signatureMeta: document.getElementById("jwt-signature-meta"),
    headerJson: document.getElementById("jwt-header-json"),
    payloadJson: document.getElementById("jwt-payload-json"),
    headerSummary: document.getElementById("jwt-header-summary"),
    payloadSummary: document.getElementById("jwt-payload-summary"),
    copyHeader: document.getElementById("jwt-copy-header"),
    copyPayload: document.getElementById("jwt-copy-payload"),
    timeClaims: document.getElementById("jwt-time-claims"),
    timeEmpty: document.getElementById("jwt-time-empty"),
    timezoneLabel: document.getElementById("jwt-timezone-label"),
  };

  const State = {
    timer: null,
    payload: null,
    headerText: "",
    payloadText: "",
  };

  const textEncoder = new TextEncoder();
  const textDecoder = new TextDecoder("utf-8", { fatal: true });
  const TIME_FIELDS = {
    exp: {
      label: "过期时间",
    },
    iat: {
      label: "签发时间",
    },
    nbf: {
      label: "生效时间",
    },
  };

  class JwtFormatError extends Error {
    constructor(title, detail) {
      super(detail);
      this.name = "JwtFormatError";
      this.title = title;
    }
  }

  function setStatus(type, label) {
    Elements.parseStatus.classList.remove("is-empty", "is-valid", "is-error");
    Elements.parseStatus.classList.add(`is-${type}`);
    Elements.statusLabel.textContent = label;
  }

  function updateInputMeta() {
    const normalized = normalizeToken(Elements.input.value);
    Elements.inputMeta.textContent = `${Array.from(normalized).length} 字符`;
  }

  function normalizeToken(value) {
    return value
      .trim()
      .replace(/^Bearer\b\s*/i, "")
      .replace(/\s+/g, "");
  }

  function hideError() {
    Elements.errorBox.classList.add("hidden");
    Elements.editorShell.classList.remove("is-invalid");
    Elements.input.removeAttribute("aria-invalid");
  }

  function showError(title, detail) {
    setStatus("error", "格式错误");
    Elements.editorShell.classList.add("is-invalid");
    Elements.input.setAttribute("aria-invalid", "true");
    Elements.errorBox.classList.remove("hidden");
    Elements.errorTitle.textContent = title;
    Elements.errorDetail.textContent = detail;
    Elements.emptyState.classList.remove("hidden");
    Elements.results.classList.add("hidden");
    Elements.summaryBadge.textContent = "解析失败";
    Elements.summaryBadge.classList.remove("is-valid");
    Elements.signatureMeta.textContent = "签名未验证";
    Elements.copyHeader.disabled = true;
    Elements.copyPayload.disabled = true;
    State.payload = null;
  }

  function showEmptyState() {
    hideError();
    setStatus("empty", "等待输入");
    Elements.emptyState.classList.remove("hidden");
    Elements.results.classList.add("hidden");
    Elements.summaryBadge.textContent = "尚未解析";
    Elements.summaryBadge.classList.remove("is-valid");
    Elements.signatureMeta.textContent = "签名未验证";
    Elements.copyHeader.disabled = true;
    Elements.copyPayload.disabled = true;
    State.payload = null;
    State.headerText = "";
    State.payloadText = "";
  }

  function decodeBase64UrlSegment(segment, name) {
    const normalized = segment.replace(/=+$/g, "").replace(/-/g, "+").replace(/_/g, "/");
    if (!normalized || !/^[A-Za-z0-9+/]+$/.test(normalized) || normalized.length % 4 === 1) {
      throw new JwtFormatError(
        `${name} 解码失败`,
        `${name} 段不是有效的 Base64Url 数据，请检查 Token 是否被截断或修改。`
      );
    }

    try {
      const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
      const binary = atob(padded);
      const bytes = new Uint8Array(binary.length);
      for (let index = 0; index < binary.length; index += 1) {
        bytes[index] = binary.charCodeAt(index);
      }
      return textDecoder.decode(bytes);
    } catch (_error) {
      throw new JwtFormatError(
        `${name} 解码失败`,
        `${name} 段包含损坏的 Base64Url 数据，或解码结果不是合法的 UTF-8 文本。`
      );
    }
  }

  function parseJsonSegment(segment, name) {
    const text = decodeBase64UrlSegment(segment, name);
    let value;
    try {
      value = JSON.parse(text);
    } catch (error) {
      throw new JwtFormatError(
        `${name} 内容不是有效 JSON`,
        `${name} 段可以解码，但 JSON 语法有误：${error instanceof Error ? error.message : "未知错误"}`
      );
    }

    if (value === null || Array.isArray(value) || typeof value !== "object") {
      throw new JwtFormatError(
        `${name} 结构不合法`,
        `${name} 解码后必须是 JSON 对象，当前内容类型为 ${Array.isArray(value) ? "Array" : value === null ? "null" : typeof value}。`
      );
    }
    return value;
  }

  function createHighlightedSpan(className, text) {
    const span = document.createElement("span");
    span.className = className;
    span.textContent = text;
    return span;
  }

  function renderHighlightedJson(text, target) {
    target.replaceChildren();
    const pattern = /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g;
    let lastIndex = 0;
    let match;

    while ((match = pattern.exec(text)) !== null) {
      if (match.index > lastIndex) {
        target.appendChild(
          createHighlightedSpan(
            "jwt-json-punctuation",
            text.slice(lastIndex, match.index)
          )
        );
      }

      if (match[1]) {
        target.appendChild(createHighlightedSpan("jwt-json-key", match[1]));
        if (match[2]) {
          target.appendChild(
            createHighlightedSpan("jwt-json-punctuation", match[2])
          );
        }
      } else if (match[3] === "true" || match[3] === "false") {
        target.appendChild(createHighlightedSpan("jwt-json-boolean", match[3]));
      } else if (match[3] === "null") {
        target.appendChild(createHighlightedSpan("jwt-json-null", match[3]));
      } else {
        target.appendChild(createHighlightedSpan("jwt-json-number", match[0]));
      }

      lastIndex = pattern.lastIndex;
    }

    if (lastIndex < text.length) {
      target.appendChild(
        createHighlightedSpan(
          "jwt-json-punctuation",
          text.slice(lastIndex)
        )
      );
    }
  }

  function formatLocalDateTime(seconds) {
    const date = new Date(seconds * 1000);
    const pad = (number) => String(number).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
  }

  function formatDuration(milliseconds) {
    const totalSeconds = Math.max(0, Math.floor(milliseconds / 1000));
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    if (days > 0) return `${days} 天${hours > 0 ? ` ${hours} 小时` : ""}`;
    if (hours > 0) return `${hours} 小时${minutes > 0 ? ` ${minutes} 分钟` : ""}`;
    if (minutes > 0) return `${minutes} 分钟${seconds > 0 ? ` ${seconds} 秒` : ""}`;
    return `${seconds} 秒`;
  }

  function getNumericDate(value) {
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string" && /^\d+(?:\.\d+)?$/.test(value.trim())) {
      return Number(value);
    }
    return null;
  }

  function createTimeCard(field, value, nowSeconds) {
    const card = document.createElement("div");
    card.className = "jwt-time-card";

    const top = document.createElement("div");
    top.className = "jwt-time-card-top";
    const name = document.createElement("span");
    name.className = "jwt-time-name";
    name.textContent = `${field} · ${TIME_FIELDS[field].label}`;
    const badge = document.createElement("span");
    badge.className = "jwt-time-badge";
    top.append(name, badge);

    const dateText = document.createElement("p");
    dateText.className = "jwt-time-date";
    const relative = document.createElement("p");
    relative.className = "jwt-time-relative";

    const numericValue = getNumericDate(value);
    if (numericValue === null || !Number.isFinite(numericValue * 1000)) {
      badge.classList.add("is-danger");
      badge.textContent = "格式无效";
      dateText.textContent = "无法解析为 NumericDate";
      relative.textContent = `当前值：${JSON.stringify(value)}`;
      card.append(top, dateText, relative);
      return card;
    }

    const timestampMs = numericValue * 1000;
    dateText.textContent = formatLocalDateTime(numericValue);
    relative.textContent = `Unix 秒级时间戳 · ${numericValue}`;

    if (field === "exp") {
      if (timestampMs > nowSeconds * 1000) {
        badge.classList.add("is-good");
        badge.textContent = "有效期内";
        relative.textContent = `剩余 ${formatDuration(timestampMs - nowSeconds * 1000)} · 时间戳 ${numericValue}`;
      } else {
        badge.classList.add("is-danger");
        badge.textContent = "已过期";
        relative.textContent = `已过期 ${formatDuration(nowSeconds * 1000 - timestampMs)} · 时间戳 ${numericValue}`;
      }
    } else if (field === "nbf") {
      if (timestampMs > nowSeconds * 1000) {
        badge.classList.add("is-warning");
        badge.textContent = "尚未生效";
        relative.textContent = `还需 ${formatDuration(timestampMs - nowSeconds * 1000)} · 时间戳 ${numericValue}`;
      } else {
        badge.classList.add("is-good");
        badge.textContent = "已生效";
        relative.textContent = `${formatDuration(nowSeconds * 1000 - timestampMs)}前生效 · 时间戳 ${numericValue}`;
      }
    } else if (timestampMs <= nowSeconds * 1000) {
      badge.classList.add("is-good");
      badge.textContent = "已签发";
      relative.textContent = `${formatDuration(nowSeconds * 1000 - timestampMs)}前签发 · 时间戳 ${numericValue}`;
    } else {
      badge.classList.add("is-warning");
      badge.textContent = "未来时间";
      relative.textContent = `距离签发还有 ${formatDuration(timestampMs - nowSeconds * 1000)} · 时间戳 ${numericValue}`;
    }

    card.append(top, dateText, relative);
    return card;
  }

  function renderTimeClaims(payload) {
    const fields = Object.keys(TIME_FIELDS).filter((field) =>
      Object.prototype.hasOwnProperty.call(payload, field)
    );
    Elements.timeClaims.replaceChildren();
    Elements.timeEmpty.classList.toggle("hidden", fields.length > 0);

    if (fields.length === 0) return;
    const nowSeconds = Math.floor(Date.now() / 1000);
    fields.forEach((field) => {
      Elements.timeClaims.appendChild(
        createTimeCard(field, payload[field], nowSeconds)
      );
    });
  }

  function parseToken() {
    window.clearTimeout(State.timer);
    updateInputMeta();
    const token = normalizeToken(Elements.input.value);

    if (!token) {
      showEmptyState();
      return;
    }

    try {
      const segments = token.split(".");
      if (segments.length !== 3) {
        throw new JwtFormatError(
          "JWT 段数不正确",
          `标准 JWT 必须由 Header.Payload.Signature 三段组成，当前检测到 ${segments.length} 段。`
        );
      }
      if (!segments[0] || !segments[1]) {
        throw new JwtFormatError(
          "JWT 缺少必要内容",
          "Header 段或 Payload 段为空，无法执行解析。"
        );
      }

      const header = parseJsonSegment(segments[0], "Header");
      const payload = parseJsonSegment(segments[1], "Payload");
      const headerText = JSON.stringify(header, null, 2);
      const payloadText = JSON.stringify(payload, null, 2);

      State.payload = payload;
      State.headerText = headerText;
      State.payloadText = payloadText;

      hideError();
      setStatus("valid", "解析成功");
      Elements.emptyState.classList.add("hidden");
      Elements.results.classList.remove("hidden");
      Elements.summaryBadge.textContent = "已解析 · 3 段";
      Elements.summaryBadge.classList.add("is-valid");
      Elements.signatureMeta.textContent = segments[2]
        ? `签名段 ${segments[2].length} 字符 · 未验证`
        : "签名段为空 · 未验证";
      Elements.headerSummary.textContent = `${Object.keys(header).length} 个字段`;
      Elements.payloadSummary.textContent = `${Object.keys(payload).length} 个字段`;
      Elements.copyHeader.disabled = false;
      Elements.copyPayload.disabled = false;

      renderHighlightedJson(headerText, Elements.headerJson);
      renderHighlightedJson(payloadText, Elements.payloadJson);
      renderTimeClaims(payload);
    } catch (error) {
      const title = error instanceof JwtFormatError
        ? error.title
        : "Token 解析失败";
      const detail = error instanceof Error
        ? error.message
        : "无法解析当前 Token。";
      showError(title, detail);
    }
  }

  function scheduleParse() {
    window.clearTimeout(State.timer);
    updateInputMeta();
    State.timer = window.setTimeout(parseToken, 160);
  }

  function bytesToBase64Url(text) {
    const bytes = textEncoder.encode(text);
    let binary = "";
    bytes.forEach((byte) => {
      binary += String.fromCharCode(byte);
    });
    return btoa(binary)
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/g, "");
  }

  function createSampleToken() {
    const now = Math.floor(Date.now() / 1000);
    const header = {
      alg: "HS256",
      typ: "JWT",
    };
    const payload = {
      sub: "user_10086",
      name: "示例用户",
      roles: ["developer", "admin"],
      iss: "devtoolbox.local",
      iat: now - 300,
      nbf: now - 60,
      exp: now + 7 * 86400,
    };
    const signature = "ZGVtby1zaWduYXR1cmUtbm90LXZlcmlmaWVk";
    return `${bytesToBase64Url(JSON.stringify(header))}.${bytesToBase64Url(JSON.stringify(payload))}.${signature}`;
  }

  function setCopyState(button) {
    button.classList.add("is-copied");
    window.setTimeout(() => button.classList.remove("is-copied"), 1400);
  }

  async function copyJson(text, label, button) {
    if (!text) {
      window.DevToolBox.showToast("当前没有可复制的内容", "info");
      return;
    }
    const copied = await window.DevToolBox.copyText(text);
    if (!copied) {
      window.DevToolBox.showToast("复制失败，请手动选择内容", "error");
      return;
    }
    setCopyState(button);
    window.DevToolBox.showToast(`${label}已复制`);
  }

  Elements.input.addEventListener("input", scheduleParse);

  Elements.loadExample.addEventListener("click", () => {
    Elements.input.value = createSampleToken();
    parseToken();
    Elements.input.focus();
    window.DevToolBox.showToast("示例 JWT 已加载");
  });

  Elements.paste.addEventListener("click", async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        window.DevToolBox.showToast("剪贴板中没有文本", "info");
        return;
      }
      Elements.input.value = text;
      parseToken();
      Elements.input.focus();
      window.DevToolBox.showToast("已从剪贴板粘贴");
    } catch (_error) {
      window.DevToolBox.showToast("无法读取剪贴板，请手动粘贴", "error");
      Elements.input.focus();
    }
  });

  Elements.clear.addEventListener("click", () => {
    Elements.input.value = "";
    updateInputMeta();
    showEmptyState();
    Elements.input.focus();
  });

  Elements.copyHeader.addEventListener("click", () => {
    copyJson(State.headerText, "Header JSON", Elements.copyHeader);
  });

  Elements.copyPayload.addEventListener("click", () => {
    copyJson(State.payloadText, "Payload JSON", Elements.copyPayload);
  });

  Elements.timezoneLabel.textContent = `本地时区 · ${Intl.DateTimeFormat().resolvedOptions().timeZone || "系统时区"}`;

  window.setInterval(() => {
    if (State.payload) renderTimeClaims(State.payload);
  }, 1000);

  updateInputMeta();
  showEmptyState();
})();

