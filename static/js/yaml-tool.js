(function () {
  "use strict";

  const Elements = {
    yamlInput: document.getElementById("yaml-input"),
    jsonInput: document.getElementById("json-input"),
    yamlHighlight: document.getElementById("yaml-highlight"),
    jsonHighlight: document.getElementById("json-highlight"),
    yamlLineNumbers: document.getElementById("yaml-line-numbers"),
    jsonLineNumbers: document.getElementById("json-line-numbers"),
    yamlEditorMeta: document.getElementById("yaml-editor-meta"),
    jsonEditorMeta: document.getElementById("json-editor-meta"),
    yamlValidity: document.getElementById("yaml-validity"),
    jsonValidity: document.getElementById("json-validity"),
    yamlToJson: document.getElementById("yaml-to-json"),
    jsonToYaml: document.getElementById("json-to-yaml"),
    jsonIndent: document.getElementById("json-indent"),
    yamlIndent: document.getElementById("yaml-indent"),
    exampleSelect: document.getElementById("yaml-example-select"),
    loadExample: document.getElementById("yaml-load-example"),
    errorPanel: document.getElementById("yaml-error-panel"),
    errorTitle: document.getElementById("yaml-error-title"),
    errorLocation: document.getElementById("yaml-error-location"),
    errorDetail: document.getElementById("yaml-error-detail"),
    errorExcerpt: document.getElementById("yaml-error-excerpt"),
  };

  const State = {
    yamlTimer: null,
    jsonTimer: null,
    errorSource: null,
  };

  const EXAMPLES = {
    docker: `version: "3.9"
services:
  web:
    image: nginx:alpine
    ports:
      - "8080:80"
    environment:
      APP_ENV: production
    depends_on:
      - api
  api:
    build: .
    environment:
      DATABASE_URL: postgresql://app:secret@db:5432/app
  db:
    image: postgres:16
    volumes:
      - postgres-data:/var/lib/postgresql/data
volumes:
  postgres-data:`,
    github: `name: CI
on:
  push:
    branches:
      - main
  pull_request:
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout
        uses: actions/checkout@v4
      - name: Setup Python
        uses: actions/setup-python@v5
        with:
          python-version: "3.12"
      - name: Run tests
        run: pytest -q`,
    hexo: `title: DevToolBox Notes
subtitle: Build useful things
description: A developer notebook
author: Shawn
language: zh-CN
timezone: Asia/Shanghai
url: https://example.com
root: /
permalink: :year/:month/:day/:title/
theme: landscape
deploy:
  type: git
  repo: https://github.com/example/site.git
  branch: main`,
  };

  class YamlToolError extends Error {
    constructor(title, reason, line = null, column = null) {
      super(reason);
      this.name = "YamlToolError";
      this.title = title;
      this.reason = reason;
      this.line = line;
      this.column = column;
    }
  }

  function getYamlLibrary() {
    return window.jsyaml || window.jsYaml;
  }

  function setValidity(type, state, label) {
    const element = type === "yaml" ? Elements.yamlValidity : Elements.jsonValidity;
    element.className = `yaml-validity${state ? ` is-${state}` : ""}`;
    element.textContent = label;
  }

  function updateLineNumbers(textarea, target, errorLine = 0) {
    const count = Math.max(1, textarea.value.split("\n").length);
    const fragment = document.createDocumentFragment();
    for (let line = 1; line <= count; line += 1) {
      const span = document.createElement("span");
      span.textContent = String(line);
      if (line === errorLine) span.classList.add("is-error");
      fragment.appendChild(span);
    }
    target.replaceChildren(fragment);
  }

  function syncHighlightScroll(type) {
    const editor = type === "yaml"
      ? Elements.yamlInput.closest(".yaml-code-editor")
      : Elements.jsonInput.closest(".yaml-code-editor");
    const textarea = type === "yaml" ? Elements.yamlInput : Elements.jsonInput;
    const pre = editor.querySelector(".yaml-highlight-pre");
    const gutter = editor.querySelector(".yaml-gutter");
    pre.scrollTop = textarea.scrollTop;
    pre.scrollLeft = textarea.scrollLeft;
    gutter.scrollTop = textarea.scrollTop;
  }

  function refreshEditor(type, errorLine = 0) {
    const textarea = type === "yaml" ? Elements.yamlInput : Elements.jsonInput;
    const target = type === "yaml" ? Elements.yamlHighlight : Elements.jsonHighlight;
    const lineNumbers = type === "yaml" ? Elements.yamlLineNumbers : Elements.jsonLineNumbers;
    const meta = type === "yaml" ? Elements.yamlEditorMeta : Elements.jsonEditorMeta;
    const text = textarea.value;

    updateLineNumbers(textarea, lineNumbers, errorLine);
    target.textContent = `${text}${text.endsWith("\n") ? "\u200b" : ""}`;
    if (window.Prism) {
      textarea.classList.remove("is-plain");
      window.Prism.highlightElement(target);
    } else {
      textarea.classList.add("is-plain");
    }
    meta.textContent = `${Math.max(1, text.split("\n").length)} 行 · ${Array.from(text).length} 字符`;
    syncHighlightScroll(type);
  }

  function createExcerpt(text, line, column) {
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

  function showError(type, error, text) {
    const line = error.line || null;
    const column = error.column || null;
    State.errorSource = type;
    Elements.errorPanel.classList.remove("hidden");
    Elements.errorTitle.textContent = error.title || `${type.toUpperCase()} 语法错误`;
    Elements.errorDetail.textContent = error.reason || "无法解析当前内容。";
    Elements.errorLocation.textContent = line
      ? `第 ${line} 行${column ? `，第 ${column} 列` : ""}`
      : "无法定位具体位置";
    Elements.errorExcerpt.textContent = createExcerpt(text, line, column);
    setValidity(type, "error", "语法错误");
    refreshEditor(type, line || 0);
  }

  function clearError(source = null) {
    if (source && State.errorSource !== source) return;
    State.errorSource = null;
    Elements.errorPanel.classList.add("hidden");
    Elements.errorTitle.textContent = "语法错误";
    Elements.errorLocation.textContent = "";
    Elements.errorDetail.textContent = "";
    Elements.errorExcerpt.textContent = "";
  }

  function detectYamlPreError(text) {
    const lines = text.split("\n");
    for (let index = 0; index < lines.length; index += 1) {
      const line = lines[index];
      const indentation = line.match(/^[ \t]*/)?.[0] || "";
      const tabIndex = indentation.indexOf("\t");
      if (tabIndex !== -1) {
        throw new YamlToolError(
          "YAML 缩进错误",
          "检测到 Tab 缩进。YAML 缩进必须统一使用空格，请将 Tab 替换为 2 个空格。",
          index + 1,
          tabIndex + 1
        );
      }

      const trimmedStart = indentation.length;
      const content = line.slice(trimmedStart);
      if (!content || content.startsWith("#") || /^(---|\.\.\.)$/.test(content.trim())) continue;

      const mappingMatch = content.match(
        /^(?:- +)?(?:"(?:[^"\\]|\\.)*"|'(?:[^']|'')*'|[A-Za-z0-9_.-]+):(?!\s|$)/
      );
      if (mappingMatch) {
        const rawKey = mappingMatch[0].replace(/^- +/, "").replace(/:$/, "");
        const keyName = rawKey.replace(/^["']|["']$/g, "").toLowerCase();
        if (keyName !== "http" && keyName !== "https") {
          const colonIndex = line.indexOf(":", trimmedStart);
          throw new YamlToolError(
            "YAML 映射格式错误",
            "检测到冒号后缺少空格。键值映射应写成 key: value（冒号后至少保留一个空格）。",
            index + 1,
            colonIndex + 2
          );
        }
      }
    }
    return null;
  }

  function parseYamlText(text) {
    const yaml = getYamlLibrary();
    if (!yaml) {
      throw new YamlToolError("YAML 解析库加载失败", "js-yaml 未加载，请检查网络后刷新页面。");
    }
    detectYamlPreError(text);
    try {
      const value = yaml.load(text);
      if (typeof value === "undefined") {
        throw new YamlToolError("YAML 内容为空", "当前内容仅包含注释，或没有产生可转换的数据。");
      }
      return value;
    } catch (error) {
      if (error instanceof YamlToolError) throw error;
      const line = error.mark ? error.mark.line + 1 : null;
      const column = error.mark ? error.mark.column + 1 : null;
      throw new YamlToolError(
        "YAML 语法错误",
        error.reason || error.message || "无法解析当前 YAML。",
        line,
        column
      );
    }
  }

  function getJsonErrorLocation(message, text) {
    const lineColumnMatch = message.match(/line\s+(\d+)\s+column\s+(\d+)/i);
    if (lineColumnMatch) {
      return {
        line: Number(lineColumnMatch[1]),
        column: Number(lineColumnMatch[2]),
      };
    }
    const positionMatch = message.match(/position\s+(\d+)/i);
    if (!positionMatch) return { line: null, column: null };
    const position = Math.min(text.length, Number(positionMatch[1]));
    const before = text.slice(0, position);
    return {
      line: before.split("\n").length,
      column: position - before.lastIndexOf("\n"),
    };
  }

  function parseJsonText(text) {
    try {
      return JSON.parse(text);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const location = getJsonErrorLocation(message, text);
      throw new YamlToolError(
        "JSON 语法错误",
        message,
        location.line,
        location.column
      );
    }
  }

  function validateSource(type, { quiet = false } = {}) {
    const textarea = type === "yaml" ? Elements.yamlInput : Elements.jsonInput;
    const text = textarea.value;
    if (!text.trim()) {
      setValidity(type, "", "等待输入");
      if (State.errorSource === type) clearError(type);
      return null;
    }

    try {
      const value = type === "yaml" ? parseYamlText(text) : parseJsonText(text);
      setValidity(type, "valid", type === "yaml" ? "YAML 有效" : "JSON 有效");
      if (State.errorSource === type) clearError(type);
      refreshEditor(type);
      return value;
    } catch (error) {
      if (!quiet) showError(type, error, text);
      return null;
    }
  }

  function scheduleValidation(type) {
    const timerKey = type === "yaml" ? "yamlTimer" : "jsonTimer";
    window.clearTimeout(State[timerKey]);
    setValidity(type, "", "校验中…");
    refreshEditor(type);
    State[timerKey] = window.setTimeout(() => validateSource(type), 260);
  }

  function setEditorValue(type, value) {
    if (type === "yaml") {
      Elements.yamlInput.value = value;
      refreshEditor("yaml");
      setValidity("yaml", "valid", "YAML 有效");
    } else {
      Elements.jsonInput.value = value;
      refreshEditor("json");
      setValidity("json", "valid", "JSON 有效");
    }
  }

  function convertYamlToJson({ notify = true } = {}) {
    const text = Elements.yamlInput.value;
    setValidity("yaml", "", "校验中…");
    try {
      const value = parseYamlText(text);
      const indentValue = Elements.jsonIndent.value;
      const indentation = indentValue === "compact" ? undefined : Number(indentValue);
      const output = JSON.stringify(value, null, indentation);
      if (typeof output === "undefined") {
        throw new YamlToolError("YAML 内容为空", "当前 YAML 没有可输出的数据。");
      }
      setEditorValue("json", output);
      setValidity("yaml", "valid", "YAML 有效");
      clearError();
      if (notify) window.DevToolBox.showToast("YAML 已转换为 JSON");
    } catch (error) {
      showError("yaml", error, text);
    }
  }

  function convertJsonToYaml({ notify = true } = {}) {
    const text = Elements.jsonInput.value;
    setValidity("json", "", "校验中…");
    try {
      const value = parseJsonText(text);
      const yaml = getYamlLibrary();
      if (!yaml) {
        throw new YamlToolError("YAML 解析库加载失败", "js-yaml 未加载，请检查网络后刷新页面。");
      }
      const output = yaml.dump(value, {
        indent: Number(Elements.yamlIndent.value),
        lineWidth: -1,
        noRefs: true,
        sortKeys: false,
      });
      setEditorValue("yaml", output);
      setValidity("json", "valid", "JSON 有效");
      clearError();
      if (notify) window.DevToolBox.showToast("JSON 已转换为 YAML");
    } catch (error) {
      showError("json", error, text);
    }
  }

  Elements.yamlInput.addEventListener("input", () => scheduleValidation("yaml"));
  Elements.jsonInput.addEventListener("input", () => scheduleValidation("json"));

  [Elements.yamlInput, Elements.jsonInput].forEach((textarea) => {
    textarea.addEventListener("scroll", () => {
      syncHighlightScroll(textarea === Elements.yamlInput ? "yaml" : "json");
    });
    textarea.addEventListener("keydown", (event) => {
      if (event.key !== "Tab") return;
      event.preventDefault();
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const value = textarea.value;
      const unit = "  ";

      if (start === end) {
        const nextPosition = start + unit.length;
        textarea.value = value.slice(0, start) + unit + value.slice(end);
        textarea.setSelectionRange(nextPosition, nextPosition);
      } else if (event.shiftKey) {
        const lineStart = value.lastIndexOf("\n", start - 1) + 1;
        const nextLineBreak = value.indexOf("\n", end);
        const lineEnd = nextLineBreak === -1 ? value.length : nextLineBreak;
        let removedBeforeStart = 0;
        let removedTotal = 0;
        let offset = 0;
        const unindented = value
          .slice(lineStart, lineEnd)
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
        textarea.value = value.slice(0, lineStart) + unindented + value.slice(lineEnd);
        textarea.setSelectionRange(
          Math.max(lineStart, start - removedBeforeStart),
          Math.max(lineStart, end - removedTotal)
        );
      } else {
        const lineStart = value.lastIndexOf("\n", start - 1) + 1;
        const nextLineBreak = value.indexOf("\n", end);
        const lineEnd = nextLineBreak === -1 ? value.length : nextLineBreak;
        const selected = value.slice(lineStart, lineEnd);
        const indented = selected.split("\n").map((line) => unit + line).join("\n");
        textarea.value = value.slice(0, lineStart) + indented + value.slice(lineEnd);
        textarea.setSelectionRange(
          start + unit.length,
          end + unit.length * selected.split("\n").length
        );
      }
      textarea.dispatchEvent(new Event("input", { bubbles: true }));
    });
  });

  Elements.yamlToJson.addEventListener("click", () => convertYamlToJson());
  Elements.jsonToYaml.addEventListener("click", () => convertJsonToYaml());

  document.querySelectorAll("[data-yaml-action]").forEach((button) => {
    button.addEventListener("click", async () => {
      const action = button.dataset.yamlAction;
      const type = action.endsWith("yaml") ? "yaml" : "json";
      const textarea = type === "yaml" ? Elements.yamlInput : Elements.jsonInput;

      if (action.startsWith("copy-")) {
        if (!textarea.value) {
          window.DevToolBox.showToast("当前没有可复制的内容", "info");
          return;
        }
        const copied = await window.DevToolBox.copyText(textarea.value);
        if (!copied) {
          window.DevToolBox.showToast("复制失败，请手动选择内容", "error");
          return;
        }
        button.classList.add("is-copied");
        window.DevToolBox.showToast(`${type.toUpperCase()} 已复制`);
        window.setTimeout(() => button.classList.remove("is-copied"), 1400);
        return;
      }

      if (action.startsWith("download-")) {
        if (!textarea.value) {
          window.DevToolBox.showToast("当前没有可下载的内容", "info");
          return;
        }
        const mime = type === "yaml" ? "text/yaml;charset=utf-8" : "application/json;charset=utf-8";
        const blob = new Blob([textarea.value], { type: mime });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `devtoolbox-config.${type === "yaml" ? "yaml" : "json"}`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
        window.DevToolBox.showToast(`${type.toUpperCase()} 文件已下载`);
        return;
      }

      if (action.startsWith("clear-")) {
        textarea.value = "";
        refreshEditor(type);
        setValidity(type, "", "等待输入");
        if (State.errorSource === type) clearError(type);
        textarea.focus();
      }
    });
  });

  Elements.loadExample.addEventListener("click", () => {
    const example = EXAMPLES[Elements.exampleSelect.value];
    Elements.jsonInput.value = "";
    setEditorValue("yaml", example);
    convertYamlToJson({ notify: false });
    window.DevToolBox.showToast("示例配置已加载并转换");
  });

  Elements.jsonIndent.addEventListener("change", () => {
    if (Elements.yamlInput.value.trim()) convertYamlToJson({ notify: false });
  });

  Elements.yamlIndent.addEventListener("change", () => {
    if (Elements.jsonInput.value.trim()) convertJsonToYaml({ notify: false });
  });

  refreshEditor("yaml");
  refreshEditor("json");
  convertYamlToJson({ notify: false });
})();

