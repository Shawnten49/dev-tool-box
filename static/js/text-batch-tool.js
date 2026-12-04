(function () {
  "use strict";

  const Elements = {
    input: document.getElementById("text-batch-input"),
    output: document.getElementById("text-batch-output"),
    inputStats: document.getElementById("text-batch-input-stats"),
    outputStats: document.getElementById("text-batch-output-stats"),
    operationStatus: document.getElementById("text-batch-operation-status"),
    sourceButtons: document.querySelectorAll("[data-operation-source]"),
    actionButtons: document.querySelectorAll("[data-text-action]"),
    loadExample: document.getElementById("text-batch-load-example"),
    clear: document.getElementById("text-batch-clear"),
    copy: document.getElementById("text-batch-copy"),
    backfill: document.getElementById("text-batch-backfill"),
    prefix: document.getElementById("text-batch-prefix"),
    suffix: document.getElementById("text-batch-suffix"),
    delimiter: document.getElementById("text-batch-delimiter"),
    mergeLine: document.getElementById("text-batch-merge-line"),
    applyCustom: document.getElementById("text-batch-apply-custom"),
  };

  const State = {
    source: "original",
    statsFrame: null,
  };

  const SAMPLE_TEXT = `  ID_001  
ID_002

id_001
ID_003
ID_002
  ID_004

1001
10
2
1001`;

  function lineCount(value) {
    if (!value) return 0;
    return value.replace(/\r\n?/g, "\n").split("\n").length;
  }

  function toLines(value) {
    if (!value) return [];
    return value.replace(/\r\n?/g, "\n").split("\n");
  }

  function updateStats() {
    const input = Elements.input.value;
    const output = Elements.output.value;
    Elements.inputStats.textContent = `共 ${lineCount(input)} 行 | ${input.length} 个字符`;
    Elements.outputStats.textContent = `处理后共 ${lineCount(output)} 行`;
  }

  function setOutput(value, status) {
    Elements.output.value = value;
    Elements.operationStatus.textContent = status || "处理完成";
    updateStats();
  }

  function setSource(source) {
    State.source = source;
    Elements.sourceButtons.forEach((button) => {
      const active = button.dataset.operationSource === source;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
  }

  Elements.sourceButtons.forEach((button) => {
    button.addEventListener("click", () => setSource(button.dataset.operationSource));
  });

  Elements.input.addEventListener("input", () => {
    updateStats();
    if (State.statsFrame) window.cancelAnimationFrame(State.statsFrame);
    State.statsFrame = window.requestAnimationFrame(() => {
      setOutput(Elements.input.value, "原文预览");
    });
  });

  function getOperationSource() {
    return State.source === "result" ? Elements.output.value : Elements.input.value;
  }

  function dedupeLines(lines) {
    const seen = new Set();
    const result = [];
    let removed = 0;
    lines.forEach((line) => {
      if (seen.has(line)) {
        removed += 1;
      } else {
        seen.add(line);
        result.push(line);
      }
    });
    return { lines: result, removed };
  }

  function cleanCodeLines(lines, trimValues = true) {
    const normalized = lines
      .map((line) => trimValues ? line.trim() : line)
      .filter((line) => line.trim() !== "");
    const { lines: unique, removed } = dedupeLines(normalized);
    return { lines: unique, duplicateCount: removed, emptyCount: lines.length - normalized.length };
  }

  function isNumericLine(value) {
    return /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(value.trim());
  }

  function runLineOperation(action) {
    const source = getOperationSource();
    if (!source) {
      window.DevToolBox.showToast("当前操作来源没有内容", "info");
      return;
    }

    let lines = toLines(source);
    let status = "";

    if (action === "dedupe") {
      const result = dedupeLines(lines);
      lines = result.lines;
      status = `已移除 ${result.removed} 条重复项`;
    } else if (action === "remove-empty") {
      const before = lines.length;
      lines = lines.filter((line) => line.trim() !== "");
      status = `已移除 ${before - lines.length} 条空行`;
    } else if (action === "trim") {
      let changed = 0;
      lines = lines.map((line) => {
        const trimmed = line.trim();
        if (trimmed !== line) changed += 1;
        return trimmed;
      });
      status = `已清理 ${changed} 行首尾空格`;
    } else if (action === "sort-asc" || action === "sort-desc") {
      const nonEmpty = lines.filter((line) => line.trim() !== "");
      const numeric = nonEmpty.length > 0 && nonEmpty.every(isNumericLine);
      const compare = numeric
        ? (left, right) => Number(left) - Number(right)
        : (left, right) => left.localeCompare(right, "zh-CN", { numeric: true, sensitivity: "base" });
      lines.sort(compare);
      if (action === "sort-desc") lines.reverse();
      status = `${numeric ? "数值" : "文本"}${action === "sort-asc" ? "正序" : "倒序"}排列完成`;
    } else if (action === "uppercase") {
      lines = lines.map((line) => line.toLocaleUpperCase("zh-CN"));
      status = "已全部转换为大写";
    } else if (action === "lowercase") {
      lines = lines.map((line) => line.toLocaleLowerCase("zh-CN"));
      status = "已全部转换为小写";
    }

    setOutput(lines.join("\n"), status);
    window.DevToolBox.showToast(status);
  }

  function generateSqlString() {
    const source = getOperationSource();
    if (!source) {
      window.DevToolBox.showToast("当前操作来源没有内容", "info");
      return;
    }
    const cleaned = cleanCodeLines(toLines(source));
    const values = cleaned.lines.map((line) => `'${line.replace(/'/g, "''")}'`);
    setOutput(`(${values.join(", ")})`, "SQL IN 字符串已生成");
    window.DevToolBox.showToast(
      cleaned.duplicateCount
        ? `SQL IN 已生成，移除 ${cleaned.duplicateCount} 条重复项`
        : "SQL IN 字符串已生成"
    );
  }

  function generateSqlNumbers() {
    const source = getOperationSource();
    if (!source) {
      window.DevToolBox.showToast("当前操作来源没有内容", "info");
      return;
    }
    const cleaned = cleanCodeLines(toLines(source));
    const numericValues = cleaned.lines.filter(isNumericLine);
    const invalidCount = cleaned.lines.length - numericValues.length;
    const uniqueNumbers = dedupeLines(numericValues);
    setOutput(
      `(${uniqueNumbers.lines.join(", ")})`,
      invalidCount ? `已跳过 ${invalidCount} 个非数字项` : "SQL IN 数字已生成"
    );
    window.DevToolBox.showToast(
      invalidCount ? `已生成 SQL IN，跳过 ${invalidCount} 个非数字项` : "SQL IN 数字已生成",
      invalidCount ? "info" : "success"
    );
  }

  function generateArray() {
    const source = getOperationSource();
    if (!source) {
      window.DevToolBox.showToast("当前操作来源没有内容", "info");
      return;
    }
    const cleaned = cleanCodeLines(toLines(source));
    setOutput(
      `[${cleaned.lines.map((line) => JSON.stringify(line)).join(", ")}]`,
      "Python / JS 数组已生成"
    );
    window.DevToolBox.showToast("Python / JS 数组已生成");
  }

  function applyCustomFormat() {
    const source = getOperationSource();
    if (!source) {
      window.DevToolBox.showToast("当前操作来源没有内容", "info");
      return;
    }
    const lines = toLines(source).filter((line) => line.trim() !== "");
    const prefix = Elements.prefix.value;
    const suffix = Elements.suffix.value;
    const delimiter = Elements.delimiter.value;
    const formatted = lines.map((line) => `${prefix}${line}${suffix}`);
    let output;
    if (Elements.mergeLine.checked) {
      output = formatted.join(delimiter);
    } else {
      output = formatted.join(`${delimiter.trimEnd()}\n`);
    }
    setOutput(output, "自定义格式已应用");
    window.DevToolBox.showToast("自定义格式已应用");
  }

  Elements.actionButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const action = button.dataset.textAction;
      if (action === "sql-string") {
        generateSqlString();
      } else if (action === "sql-number") {
        generateSqlNumbers();
      } else if (action === "array") {
        generateArray();
      } else {
        runLineOperation(action);
      }
    });
  });

  Elements.applyCustom.addEventListener("click", applyCustomFormat);

  Elements.loadExample.addEventListener("click", () => {
    Elements.input.value = SAMPLE_TEXT;
    setSource("original");
    setOutput(SAMPLE_TEXT, "示例数据已加载");
    updateStats();
    window.DevToolBox.showToast("示例数据已加载");
  });

  Elements.clear.addEventListener("click", () => {
    Elements.input.value = "";
    setOutput("", "已清空");
    Elements.input.focus();
  });

  Elements.copy.addEventListener("click", async () => {
    if (!Elements.output.value) {
      window.DevToolBox.showToast("当前没有可复制的结果", "info");
      return;
    }
    const copied = await window.DevToolBox.copyText(Elements.output.value);
    if (!copied) {
      window.DevToolBox.showToast("复制失败，请手动选择结果", "error");
      return;
    }
    Elements.copy.classList.add("is-copied");
    window.DevToolBox.showToast("处理结果已复制");
    window.setTimeout(() => Elements.copy.classList.remove("is-copied"), 1300);
  });

  Elements.backfill.addEventListener("click", () => {
    if (!Elements.output.value) {
      window.DevToolBox.showToast("当前没有可回填的结果", "info");
      return;
    }
    Elements.input.value = Elements.output.value;
    updateStats();
    Elements.operationStatus.textContent = "结果已回填到左侧";
    Elements.input.focus();
    window.DevToolBox.showToast("结果已回填到左侧");
  });

  updateStats();
})();

