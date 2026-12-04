(function () {
  "use strict";

  const Elements = {
    input: document.getElementById("sql-input"),
    inputMeta: document.getElementById("sql-input-meta"),
    gutter: document.getElementById("sql-gutter"),
    lineNumbers: document.getElementById("sql-line-numbers"),
    dialect: document.getElementById("sql-dialect"),
    keywordCase: document.getElementById("sql-keyword-case"),
    indent: document.getElementById("sql-indent"),
    format: document.getElementById("sql-format"),
    minify: document.getElementById("sql-minify"),
    loadExample: document.getElementById("sql-load-example"),
    clear: document.getElementById("sql-clear"),
    paste: document.getElementById("sql-paste"),
    copy: document.getElementById("sql-copy"),
    output: document.getElementById("sql-output"),
    outputState: document.getElementById("sql-output-state"),
    outputMeta: document.getElementById("sql-output-meta"),
    formatMode: document.getElementById("sql-format-mode"),
    emptyOutput: document.getElementById("sql-empty-output"),
    error: document.getElementById("sql-error"),
  };

  const State = {
    outputText: "",
    lastMode: null,
  };

  const SAMPLE_SQL = `-- Top customers by recent paid orders
WITH recent_orders AS (
  SELECT o.id, o.user_id, o.total, o.created_at,
    CASE WHEN o.total >= 1000 THEN 'high' ELSE 'normal' END AS order_tier
  FROM orders o
  WHERE o.created_at >= '2026-01-01'
    AND o.status IN ('paid', 'shipped')
), user_totals AS (
  SELECT user_id, COUNT(*) AS order_count, SUM(total) AS total_amount
  FROM recent_orders
  GROUP BY user_id
)
SELECT u.id, u.name, COALESCE(t.total_amount, 0) AS lifetime_value,
  t.order_count
FROM users u
LEFT JOIN user_totals t ON t.user_id = u.id
WHERE u.active = 1
ORDER BY lifetime_value DESC, u.name ASC;`;

  function updateInputMeta() {
    const value = Elements.input.value;
    const lines = value.split("\n").length;
    Elements.inputMeta.textContent = `${lines} 行 · ${Array.from(value).length} 字符`;
  }

  function updateLineNumbers() {
    const count = Math.max(1, Elements.input.value.split("\n").length);
    const fragment = document.createDocumentFragment();
    for (let line = 1; line <= count; line += 1) {
      const number = document.createElement("span");
      number.textContent = String(line);
      fragment.appendChild(number);
    }
    Elements.lineNumbers.replaceChildren(fragment);
    Elements.gutter.scrollTop = Elements.input.scrollTop;
  }

  function updateEditorMeta() {
    updateInputMeta();
    updateLineNumbers();
  }

  function setError(message = "") {
    if (!message) {
      Elements.error.textContent = "";
      Elements.error.removeAttribute("title");
      Elements.error.classList.add("hidden");
      return;
    }
    Elements.error.textContent = message;
    Elements.error.classList.remove("hidden");
  }

  function summarizeSqlError(error) {
    const message = error instanceof Error ? error.message : String(error);
    const firstLine = message.split("\n")[0].trim();
    Elements.error.title = message.slice(0, 2000);
    if (/^Parse error/i.test(firstLine)) {
      return `SQL 语法不完整或存在无法解析的标记。${firstLine}`;
    }
    return `SQL 处理失败：${firstLine || "无法解析当前 SQL"}`;
  }

  function clearOutput() {
    State.outputText = "";
    State.lastMode = null;
    Elements.output.textContent = "";
    Elements.emptyOutput.classList.remove("hidden");
    Elements.copy.disabled = true;
    Elements.outputState.textContent = "等待格式化";
    Elements.outputMeta.textContent = "输出 0 字符";
    Elements.formatMode.textContent = "尚未处理";
  }

  function getFormatterOptions() {
    return {
      language: Elements.dialect.value,
      keywordCase: Elements.keywordCase.value,
      tabWidth: Number(Elements.indent.value),
      useTabs: false,
      linesBetweenQueries: 1,
    };
  }

  function readQuotedToken(sql, startIndex, opening, closing, supportsBackslash) {
    let index = startIndex + 1;
    while (index < sql.length) {
      const character = sql[index];

      if (supportsBackslash && character === "\\" && index + 1 < sql.length) {
        index += 2;
        continue;
      }

      if (character === closing) {
        if (sql[index + 1] === closing) {
          index += 2;
          continue;
        }
        index += 1;
        break;
      }
      index += 1;
    }
    return {
      value: sql.slice(startIndex, index),
      nextIndex: index,
      delimiter: opening + closing,
    };
  }

  function minifySql(sql, dialect) {
    let output = "";
    let index = 0;
    let pendingSpace = false;

    const needsSpace = (previous, next) => {
      if (!output || !previous) return false;
      if ([")", "]", "}", ",", ";"].includes(next)) return false;
      if (["(", "[", "{", "."].includes(previous)) return false;
      return true;
    };

    while (index < sql.length) {
      const character = sql[index];

      if (/\s/.test(character)) {
        pendingSpace = true;
        index += 1;
        continue;
      }

      if (sql.startsWith("--", index) || (dialect === "mysql" && character === "#")) {
        index += dialect === "mysql" && character === "#" ? 1 : 2;
        while (index < sql.length && sql[index] !== "\n") index += 1;
        pendingSpace = true;
        continue;
      }

      if (sql.startsWith("/*", index)) {
        const endIndex = sql.indexOf("*/", index + 2);
        index = endIndex === -1 ? sql.length : endIndex + 2;
        pendingSpace = true;
        continue;
      }

      if (character === "'" || character === '"' || character === "`" || character === "[") {
        const closing = character === "[" ? "]" : character;
        const token = readQuotedToken(
          sql,
          index,
          character,
          closing,
          character !== "["
        );
        const previous = output.at(-1) || "";
        if (pendingSpace && needsSpace(previous, token.value[0])) output += " ";
        output += token.value;
        pendingSpace = false;
        index = token.nextIndex;
        continue;
      }

      if (character === "$") {
        const rest = sql.slice(index);
        const delimiterMatch = rest.match(/^\$[A-Za-z_][A-Za-z0-9_]*\$|^\$\$/);
        if (delimiterMatch) {
          const delimiter = delimiterMatch[0];
          const endIndex = sql.indexOf(delimiter, index + delimiter.length);
          const nextIndex = endIndex === -1 ? sql.length : endIndex + delimiter.length;
          const token = sql.slice(index, nextIndex);
          const previous = output.at(-1) || "";
          if (pendingSpace && needsSpace(previous, token[0])) output += " ";
          output += token;
          pendingSpace = false;
          index = nextIndex;
          continue;
        }
      }

      const previous = output.at(-1) || "";
      if (pendingSpace && needsSpace(previous, character)) {
        output += " ";
      }
      output += character;
      pendingSpace = false;
      index += 1;
    }

    return output.trim();
  }

  function renderOutput(text, mode) {
    State.outputText = text;
    State.lastMode = mode;
    Elements.output.textContent = text;
    if (window.Prism) {
      window.Prism.highlightElement(Elements.output);
    }
    Elements.emptyOutput.classList.add("hidden");
    Elements.copy.disabled = !text;
    Elements.outputState.textContent = mode === "minify" ? "单行压缩完成" : "格式化完成";
    Elements.outputMeta.textContent = `${text.split("\n").length} 行 · ${Array.from(text).length} 字符`;
    Elements.formatMode.textContent = mode === "minify"
      ? "Compact · 单行"
      : `Formatted · ${Elements.indent.value} 空格`;
  }

  function applyTransform(mode, { notify = true } = {}) {
    const sql = Elements.input.value.trim();
    setError("");
    if (!sql) {
      clearOutput();
      window.DevToolBox.showToast("请先输入 SQL", "info");
      Elements.input.focus();
      return;
    }
    if (!window.sqlFormatter) {
      clearOutput();
      setError("SQL Formatter 加载失败，请检查网络连接后刷新页面。");
      return;
    }

    try {
      const formatted = window.sqlFormatter.format(sql, getFormatterOptions());
      const output = mode === "minify"
        ? minifySql(formatted, Elements.dialect.value)
        : formatted;
      renderOutput(output, mode);
      if (notify) {
        window.DevToolBox.showToast(mode === "minify" ? "SQL 已压缩为单行" : "SQL 已格式化");
      }
    } catch (error) {
      clearOutput();
      setError(summarizeSqlError(error));
    }
  }

  Elements.format.addEventListener("click", () => applyTransform("format"));
  Elements.minify.addEventListener("click", () => applyTransform("minify"));

  Elements.input.addEventListener("input", () => {
    updateEditorMeta();
    clearOutput();
    setError("");
  });
  Elements.input.addEventListener("scroll", () => {
    Elements.gutter.scrollTop = Elements.input.scrollTop;
  });
  Elements.input.addEventListener("keydown", (event) => {
    if (event.key === "Tab") {
      event.preventDefault();
      const start = Elements.input.selectionStart;
      const end = Elements.input.selectionEnd;
      Elements.input.setRangeText("  ", start, end, "end");
      Elements.input.dispatchEvent(new Event("input", { bubbles: true }));
      return;
    }
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      applyTransform("format");
    }
  });

  [Elements.dialect, Elements.keywordCase, Elements.indent].forEach((control) => {
    control.addEventListener("change", () => {
      if (Elements.input.value.trim() && State.lastMode) {
        applyTransform(State.lastMode, { notify: false });
      }
    });
  });

  Elements.loadExample.addEventListener("click", () => {
    Elements.input.value = SAMPLE_SQL;
    updateEditorMeta();
    applyTransform("format");
    Elements.input.focus();
  });

  Elements.clear.addEventListener("click", () => {
    Elements.input.value = "";
    updateEditorMeta();
    clearOutput();
    setError("");
    Elements.input.focus();
  });

  Elements.paste.addEventListener("click", async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        window.DevToolBox.showToast("剪贴板中没有文本", "info");
        return;
      }
      Elements.input.value = text;
      updateEditorMeta();
      clearOutput();
      setError("");
      Elements.input.focus();
      window.DevToolBox.showToast("已从剪贴板粘贴");
    } catch (_error) {
      window.DevToolBox.showToast("无法读取剪贴板，请手动粘贴", "error");
      Elements.input.focus();
    }
  });

  Elements.copy.addEventListener("click", async () => {
    if (!State.outputText) return;
    const copied = await window.DevToolBox.copyText(State.outputText);
    if (!copied) {
      window.DevToolBox.showToast("复制失败，请手动选择结果", "error");
      return;
    }
    Elements.copy.classList.add("is-copied");
    window.DevToolBox.showToast("SQL 结果已复制");
    window.setTimeout(() => Elements.copy.classList.remove("is-copied"), 1400);
  });

  updateEditorMeta();
  clearOutput();
})();

