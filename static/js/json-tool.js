(function () {
  "use strict";

  const Elements = {
    input: document.getElementById("json-input"),
    editorShell: document.getElementById("json-editor-shell"),
    gutter: document.getElementById("json-gutter"),
    lineNumbers: document.getElementById("json-line-numbers"),
    indent: document.getElementById("json-indent"),
    validationStatus: document.getElementById("json-validation-status"),
    validationLabel: document.getElementById("json-validation-label"),
    inputMeta: document.getElementById("json-input-meta"),
    errorBox: document.getElementById("json-error-message"),
    errorTitle: document.getElementById("json-error-title"),
    errorLocation: document.getElementById("json-error-location"),
    errorDetail: document.getElementById("json-error-detail"),
    errorExcerpt: document.getElementById("json-error-excerpt"),
    jumpToError: document.getElementById("jump-to-error"),
    format: document.getElementById("format-json"),
    minify: document.getElementById("minify-json"),
    escape: document.getElementById("escape-json"),
    unescape: document.getElementById("unescape-json"),
    loadExample: document.getElementById("load-json-example"),
    clear: document.getElementById("clear-json"),
    copy: document.getElementById("copy-json-result"),
    download: document.getElementById("download-json-result"),
    treeTab: document.getElementById("tree-view-tab"),
    codeTab: document.getElementById("code-view-tab"),
    treeView: document.getElementById("json-tree-view"),
    codeView: document.getElementById("json-code-view"),
    tree: document.getElementById("json-tree"),
    code: document.getElementById("json-code"),
    emptyOutput: document.getElementById("json-empty-output"),
    rootType: document.getElementById("json-root-type"),
    resultMeta: document.getElementById("json-result-meta"),
    resultSize: document.getElementById("json-result-size"),
  };

  const State = {
    parsedValue: null,
    outputText: "",
    valid: false,
    lastErrorPosition: null,
    validationTimer: null,
  };

  const SAMPLE_JSON = JSON.stringify(
    {
      project: "DevToolBox",
      version: "1.0.0",
      enabled: true,
      maintainers: [
        {
          name: "Shawn",
          roles: ["developer", "designer"],
          active: true,
        },
      ],
      settings: {
        theme: "auto",
        locale: "zh-CN",
        shortcuts: {
          format: "Ctrl/Cmd + Enter",
          indent: 2,
        },
      },
      description: null,
    },
    null,
    2
  );

  function getIndentSize() {
    return Number(Elements.indent.value);
  }

  function setValidationState(state, label) {
    Elements.validationStatus.classList.remove(
      "is-empty",
      "is-valid",
      "is-invalid",
      "is-checking"
    );
    Elements.validationStatus.classList.add(`is-${state}`);
    Elements.validationLabel.textContent = label;
  }

  function countCharacters(value) {
    return Array.from(value).length;
  }

  function updateInputMeta() {
    const lineCount = Elements.input.value.split("\n").length;
    const characterCount = countCharacters(Elements.input.value);
    Elements.inputMeta.textContent = `${lineCount} 行 · ${characterCount} 字符`;
  }

  function updateLineNumbers(errorLine = 0) {
    const lineCount = Math.max(1, Elements.input.value.split("\n").length);
    const fragment = document.createDocumentFragment();

    for (let line = 1; line <= lineCount; line += 1) {
      const number = document.createElement("span");
      number.textContent = String(line);
      if (line === errorLine) number.classList.add("is-error");
      fragment.appendChild(number);
    }

    Elements.lineNumbers.replaceChildren(fragment);
    Elements.gutter.scrollTop = Elements.input.scrollTop;
  }

  function updateAllLineNumbers() {
    updateInputMeta();
    updateLineNumbers(0);
  }

  function clearOutput() {
    State.parsedValue = null;
    State.outputText = "";
    State.valid = false;

    Elements.tree.replaceChildren();
    Elements.code.textContent = "";
    Elements.emptyOutput.classList.remove("hidden");
    Elements.copy.disabled = true;
    Elements.download.disabled = true;
    Elements.rootType.textContent = "尚未解析";
    Elements.resultMeta.textContent = "0 个节点";
    Elements.resultSize.textContent = "0 字符";
  }

  function hideError() {
    Elements.errorBox.classList.add("hidden");
    Elements.editorShell.classList.remove("is-invalid");
    Elements.input.setAttribute("aria-invalid", "false");
    State.lastErrorPosition = null;
  }

  function extractErrorLocation(message, text) {
    const lineColumnMatch = message.match(/line\s+(\d+)\s+column\s+(\d+)/i);
    const positionMatch = message.match(/position\s+(\d+)/i);

    if (lineColumnMatch) {
      const line = Number(lineColumnMatch[1]);
      const column = Number(lineColumnMatch[2]);
      const lines = text.split("\n");
      const lineStart = lines
        .slice(0, Math.max(0, line - 1))
        .reduce((total, current) => total + current.length + 1, 0);
      return {
        line,
        column,
        position: Math.min(text.length, lineStart + Math.max(0, column - 1)),
      };
    }

    if (positionMatch) {
      const position = Math.min(text.length, Number(positionMatch[1]));
      const before = text.slice(0, position);
      const lastLineBreak = before.lastIndexOf("\n");
      return {
        line: before.split("\n").length,
        column: position - lastLineBreak,
        position,
      };
    }

    return {
      line: null,
      column: null,
      position: null,
    };
  }

  function localizeParseError(message) {
    if (/Expected double-quoted property name/i.test(message)) {
      return "对象属性名必须使用双引号；如果此处是右括号，则可能存在末尾多余逗号。";
    }
    if (/Unterminated string/i.test(message)) {
      return "字符串缺少闭合双引号，或字符串内部包含未转义的换行。";
    }
    if (/Expected ',' or '}'/i.test(message)) {
      return "属性值后缺少逗号，或对象缺少右花括号。";
    }
    if (/Expected ',' or ']'/i.test(message)) {
      return "数组元素后缺少逗号，或数组缺少右方括号。";
    }
    if (/Unexpected end of JSON input/i.test(message)) {
      return "JSON 内容不完整，可能缺少右花括号、右方括号或闭合引号。";
    }
    if (/Unexpected non-whitespace character after JSON/i.test(message)) {
      return "JSON 已经结束，但后面仍有多余字符。";
    }
    if (/Bad escaped character/i.test(message)) {
      return "字符串中包含无效的转义字符。";
    }
    if (/Unexpected token/i.test(message)) {
      return "遇到了意外字符，常见原因是缺少逗号、引号错误或括号不匹配。";
    }
    return message.replace(/^JSON\.parse:\s*/i, "");
  }

  function createErrorExcerpt(text, line, column) {
    if (!line) return "";
    const sourceLine = text.split("\n")[line - 1] || "";
    const safeColumn = Math.max(1, column || 1);
    const lineStart = Math.max(0, safeColumn - 46);
    const lineEnd = Math.min(sourceLine.length, lineStart + 92);
    const prefix = lineStart > 0 ? "…" : "";
    const suffix = lineEnd < sourceLine.length ? "…" : "";
    const visibleLine = sourceLine.slice(lineStart, lineEnd);
    const caretOffset = prefix.length + (safeColumn - 1 - lineStart);

    return `${prefix}${visibleLine}${suffix}\n${" ".repeat(Math.max(0, caretOffset))}^`;
  }

  function showParseError(error, text) {
    const nativeMessage = error instanceof Error ? error.message : String(error);
    const location = extractErrorLocation(nativeMessage, text);
    const friendlyMessage = localizeParseError(nativeMessage);

    State.valid = false;
    State.lastErrorPosition = location.position;
    setValidationState("invalid", "语法错误");
    clearOutput();
    updateLineNumbers(location.line || 0);

    Elements.editorShell.classList.add("is-invalid");
    Elements.input.setAttribute("aria-invalid", "true");
    Elements.errorBox.classList.remove("hidden");
    Elements.errorTitle.textContent = "JSON 语法错误";
    Elements.errorDetail.textContent = friendlyMessage;
    Elements.errorDetail.title = nativeMessage;

    if (location.line && location.column) {
      Elements.errorLocation.textContent = `约第 ${location.line} 行，第 ${location.column} 列 · 字符位置 ${location.position}`;
    } else if (location.position !== null) {
      Elements.errorLocation.textContent = `约在字符位置 ${location.position}`;
    } else {
      Elements.errorLocation.textContent = "浏览器未能提供精确位置，请检查引号、逗号和括号";
    }

    Elements.errorExcerpt.textContent = createErrorExcerpt(
      text,
      location.line,
      location.column
    );
  }

  function appendComma(container, isLast) {
    if (isLast) return;
    const comma = document.createElement("span");
    comma.className = "json-comma";
    comma.textContent = ",";
    container.appendChild(comma);
  }

  function appendPrimitiveValue(container, value, isLast) {
    const span = document.createElement("span");

    if (value === null) {
      span.className = "json-null";
      span.textContent = "null";
    } else if (typeof value === "string") {
      span.className = "json-string";
      span.textContent = JSON.stringify(value);
    } else if (typeof value === "number") {
      span.className = "json-number";
      span.textContent = String(value);
    } else if (typeof value === "boolean") {
      span.className = "json-boolean";
      span.textContent = String(value);
    } else {
      span.className = "json-string";
      span.textContent = JSON.stringify(value);
    }

    container.appendChild(span);
    appendComma(container, isLast);
  }

  function createTreeNode(value, key, isArrayItem, isLast, depth) {
    const node = document.createElement("div");
    const row = document.createElement("div");
    const isContainer = value !== null && typeof value === "object";
    const isArray = Array.isArray(value);
    const isCollapsedByDefault = isContainer && depth >= 4;

    node.className = "json-tree-node";
    row.className = "json-tree-row";

    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "json-toggle";

    if (isContainer) {
      toggle.setAttribute("aria-expanded", isCollapsedByDefault ? "false" : "true");
      toggle.setAttribute("aria-label", isCollapsedByDefault ? "展开节点" : "折叠节点");
      const arrow = document.createElement("span");
      arrow.textContent = "▾";
      arrow.setAttribute("aria-hidden", "true");
      toggle.appendChild(arrow);
    } else {
      toggle.classList.add("is-spacer");
      toggle.setAttribute("aria-hidden", "true");
    }

    row.appendChild(toggle);

    if (key !== null) {
      const keySpan = document.createElement("span");
      if (isArrayItem) {
        keySpan.className = "json-index";
        keySpan.textContent = `[${key}]`;
      } else {
        keySpan.className = "json-key";
        keySpan.textContent = JSON.stringify(String(key));
      }
      row.appendChild(keySpan);

      const colon = document.createElement("span");
      colon.className = "json-colon";
      colon.textContent = ": ";
      row.appendChild(colon);
    }

    if (!isContainer) {
      appendPrimitiveValue(row, value, isLast);
      node.appendChild(row);
      return node;
    }

    const opening = document.createElement("span");
    opening.className = "json-punctuation";
    opening.textContent = isArray ? "[" : "{";
    row.appendChild(opening);

    const collapsedPreview = document.createElement("span");
    collapsedPreview.className = "json-collapsed-preview";
    collapsedPreview.textContent = ` … ${isArray ? "]" : "}"}${isLast ? "" : ","}`;
    collapsedPreview.hidden = !isCollapsedByDefault;
    row.appendChild(collapsedPreview);
    node.appendChild(row);

    const children = document.createElement("div");
    children.className = "json-children";
    children.hidden = isCollapsedByDefault;

    const entries = isArray ? value.map((item, index) => [index, item]) : Object.entries(value);
    entries.forEach(([childKey, childValue], index) => {
      children.appendChild(
        createTreeNode(
          childValue,
          childKey,
          isArray,
          index === entries.length - 1,
          depth + 1
        )
      );
    });
    node.appendChild(children);

    const closing = document.createElement("div");
    closing.className = "json-tree-row";
    closing.hidden = isCollapsedByDefault;
    closing.style.paddingLeft = "1.25rem";
    const closingPunctuation = document.createElement("span");
    closingPunctuation.className = "json-punctuation";
    closingPunctuation.textContent = isArray ? "]" : "}";
    closing.appendChild(closingPunctuation);
    appendComma(closing, isLast);
    node.appendChild(closing);

    toggle.addEventListener("click", () => {
      const willCollapse = toggle.getAttribute("aria-expanded") === "true";
      toggle.setAttribute("aria-expanded", willCollapse ? "false" : "true");
      toggle.setAttribute("aria-label", willCollapse ? "展开节点" : "折叠节点");
      children.hidden = willCollapse;
      closing.hidden = willCollapse;
      collapsedPreview.hidden = !willCollapse;
    });

    return node;
  }

  function countJsonNodes(value) {
    if (value === null || typeof value !== "object") return 1;
    const childValues = Array.isArray(value) ? value : Object.values(value);
    return 1 + childValues.reduce((total, child) => total + countJsonNodes(child), 0);
  }

  function getRootType(value) {
    if (value === null) return "根节点 · null";
    if (Array.isArray(value)) return `根节点 · Array(${value.length})`;
    if (typeof value === "object") {
      return `根节点 · Object(${Object.keys(value).length})`;
    }
    return `根节点 · ${typeof value}`;
  }

  function renderOutput(value, outputText) {
    State.valid = true;
    State.parsedValue = value;
    State.outputText = outputText;

    Elements.tree.replaceChildren(createTreeNode(value, null, false, true, 0));
    Elements.code.textContent = outputText;
    if (window.Prism) {
      window.Prism.highlightElement(Elements.code);
    }

    Elements.emptyOutput.classList.add("hidden");
    Elements.copy.disabled = false;
    Elements.download.disabled = false;
    Elements.rootType.textContent = getRootType(value);

    const nodeCount = countJsonNodes(value);
    Elements.resultMeta.textContent = `${nodeCount} 个节点`;
    Elements.resultSize.textContent = `${countCharacters(outputText)} 字符`;
  }

  function validateNow({ outputMode = "pretty" } = {}) {
    window.clearTimeout(State.validationTimer);
    const text = Elements.input.value;

    updateInputMeta();
    updateLineNumbers(0);

    if (!text.trim()) {
      setValidationState("empty", "等待输入");
      hideError();
      clearOutput();
      return;
    }

    let parsedValue;
    try {
      parsedValue = JSON.parse(text);
    } catch (error) {
      showParseError(error, text);
      return;
    }

    hideError();
    setValidationState("valid", "JSON 有效");
    const outputText = outputMode === "compact"
      ? JSON.stringify(parsedValue)
      : JSON.stringify(parsedValue, null, getIndentSize());
    renderOutput(parsedValue, outputText);
  }

  function scheduleValidation() {
    window.clearTimeout(State.validationTimer);
    setValidationState("checking", "校验中");
    updateAllLineNumbers();
    State.validationTimer = window.setTimeout(() => validateNow(), 160);
  }

  function parseCurrentOrWarn() {
    if (!Elements.input.value.trim()) {
      window.DevToolBox.showToast("请先输入 JSON 内容", "info");
      Elements.input.focus();
      return { ok: false, value: null };
    }

    try {
      return { ok: true, value: JSON.parse(Elements.input.value) };
    } catch (_error) {
      validateNow();
      window.DevToolBox.showToast("请先修正 JSON 语法错误", "error");
      return { ok: false, value: null };
    }
  }

  function setInputValue(value, { focus = true } = {}) {
    Elements.input.value = value;
    Elements.input.scrollTop = 0;
    Elements.input.scrollLeft = 0;
    validateNow();
    if (focus) Elements.input.focus();
  }

  function unescapeText(text) {
    const trimmed = text.trim();
    if (!trimmed) return text;

    if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (typeof parsed === "string") return parsed;
      } catch (_error) {
        // Fall through and treat the content as an escaped string body.
      }
    }

    let escapedBody = "";
    let backslashRun = 0;
    for (const character of trimmed) {
      if (character === '"' && backslashRun % 2 === 0) {
        escapedBody += '\\"';
      } else if (character === "\n") {
        escapedBody += "\\n";
      } else if (character === "\r") {
        escapedBody += "\\r";
      } else {
        escapedBody += character;
      }

      if (character === "\\") {
        backslashRun += 1;
      } else {
        backslashRun = 0;
      }
    }

    return JSON.parse(`"${escapedBody}"`);
  }

  function applySelectionEdit(transform) {
    const start = Elements.input.selectionStart;
    const end = Elements.input.selectionEnd;
    const result = transform(Elements.input.value, start, end);
    Elements.input.value = result.value;
    Elements.input.setSelectionRange(result.start, result.end);
    Elements.input.dispatchEvent(new Event("input", { bubbles: true }));
  }

  function indentSelection() {
    const unit = " ".repeat(getIndentSize());
    applySelectionEdit((value, start, end) => {
      if (start === end) {
        return {
          value: value.slice(0, start) + unit + value.slice(end),
          start: start + unit.length,
          end: start + unit.length,
        };
      }

      const lineStart = value.lastIndexOf("\n", start - 1) + 1;
      const lineEnd = value.indexOf("\n", end);
      const selectionEnd = lineEnd === -1 ? value.length : lineEnd;
      const selected = value.slice(lineStart, selectionEnd);
      const indented = selected
        .split("\n")
        .map((line) => unit + line)
        .join("\n");
      return {
        value: value.slice(0, lineStart) + indented + value.slice(selectionEnd),
        start: start + unit.length,
        end: end + unit.length * selected.split("\n").length,
      };
    });
  }

  function unindentSelection() {
    const unit = " ".repeat(getIndentSize());
    applySelectionEdit((value, start, end) => {
      const lineStart = value.lastIndexOf("\n", start - 1) + 1;
      const lineEnd = value.indexOf("\n", end);
      const selectionEnd = lineEnd === -1 ? value.length : lineEnd;
      const selected = value.slice(lineStart, selectionEnd);
      let removedBeforeStart = 0;
      let removedTotal = 0;
      let offset = 0;

      const unindented = selected
        .split("\n")
        .map((line) => {
          let removeCount = 0;
          while (removeCount < unit.length && line[removeCount] === " ") {
            removeCount += 1;
          }
          if (offset <= start - lineStart) removedBeforeStart += removeCount;
          removedTotal += removeCount;
          offset += line.length + 1;
          return line.slice(removeCount);
        })
        .join("\n");

      return {
        value: value.slice(0, lineStart) + unindented + value.slice(selectionEnd),
        start: Math.max(lineStart, start - removedBeforeStart),
        end: Math.max(lineStart, end - removedTotal),
      };
    });
  }

  function setView(view) {
    const showTree = view === "tree";
    Elements.treeTab.classList.toggle("is-active", showTree);
    Elements.codeTab.classList.toggle("is-active", !showTree);
    Elements.treeTab.setAttribute("aria-selected", String(showTree));
    Elements.codeTab.setAttribute("aria-selected", String(!showTree));
    Elements.treeView.classList.toggle("hidden", !showTree);
    Elements.codeView.classList.toggle("hidden", showTree);
  }

  Elements.input.addEventListener("input", scheduleValidation);
  Elements.input.addEventListener("scroll", () => {
    Elements.gutter.scrollTop = Elements.input.scrollTop;
  });
  Elements.input.addEventListener("keydown", (event) => {
    if (event.key === "Tab" && !event.metaKey && !event.ctrlKey && !event.altKey) {
      event.preventDefault();
      if (event.shiftKey) {
        unindentSelection();
      } else {
        indentSelection();
      }
      return;
    }

    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      Elements.format.click();
    }
  });

  Elements.format.addEventListener("click", () => {
    const result = parseCurrentOrWarn();
    if (!result.ok) return;
    const formatted = JSON.stringify(result.value, null, getIndentSize());
    setInputValue(formatted);
    window.DevToolBox.showToast("JSON 已格式化");
  });

  Elements.minify.addEventListener("click", () => {
    const result = parseCurrentOrWarn();
    if (!result.ok) return;
    const compact = JSON.stringify(result.value);
    Elements.input.value = compact;
    validateNow({ outputMode: "compact" });
    Elements.input.focus();
    window.DevToolBox.showToast("JSON 已压缩");
  });

  Elements.escape.addEventListener("click", () => {
    const result = parseCurrentOrWarn();
    if (!result.ok) return;
    const compact = JSON.stringify(result.value);
    setInputValue(JSON.stringify(compact));
    window.DevToolBox.showToast("JSON 已转义");
  });

  Elements.unescape.addEventListener("click", () => {
    const text = Elements.input.value;
    if (!text.trim()) {
      window.DevToolBox.showToast("请先输入需要去转义的内容", "info");
      return;
    }

    try {
      const unescaped = unescapeText(text);
      setInputValue(unescaped);
      window.DevToolBox.showToast("已移除转义");
    } catch (_error) {
      validateNow();
      window.DevToolBox.showToast("无法识别当前转义内容", "error");
    }
  });

  Elements.loadExample.addEventListener("click", () => {
    setInputValue(SAMPLE_JSON);
    window.DevToolBox.showToast("示例 JSON 已加载");
  });

  Elements.clear.addEventListener("click", () => {
    Elements.input.value = "";
    validateNow();
    Elements.input.focus();
  });

  Elements.indent.addEventListener("change", () => {
    if (State.valid) validateNow();
  });

  Elements.copy.addEventListener("click", async () => {
    if (!State.outputText) return;
    const copied = await window.DevToolBox.copyText(State.outputText);
    if (!copied) {
      window.DevToolBox.showToast("复制失败，请手动选择结果", "error");
      return;
    }

    Elements.copy.classList.add("is-copied");
    window.DevToolBox.showToast("JSON 结果已复制");
    window.setTimeout(() => Elements.copy.classList.remove("is-copied"), 1400);
  });

  Elements.download.addEventListener("click", () => {
    if (!State.outputText) return;
    const now = new Date();
    const pad = (number) => String(number).padStart(2, "0");
    const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
    const blob = new Blob([State.outputText], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `devtoolbox-${stamp}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    window.DevToolBox.showToast("JSON 文件已下载");
  });

  Elements.treeTab.addEventListener("click", () => setView("tree"));
  Elements.codeTab.addEventListener("click", () => setView("code"));

  Elements.jumpToError.addEventListener("click", () => {
    const position = State.lastErrorPosition;
    if (position === null) {
      Elements.input.focus();
      return;
    }

    const start = Math.max(0, Math.min(position, Elements.input.value.length));
    const end = Math.min(Elements.input.value.length, start + 1);
    Elements.input.focus();
    Elements.input.setSelectionRange(start, end);
  });

  updateAllLineNumbers();
  validateNow();
})();

