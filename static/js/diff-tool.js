(function () {
  "use strict";

  const Elements = {
    oldText: document.getElementById("old-text"),
    newText: document.getElementById("new-text"),
    oldGutter: document.getElementById("old-gutter"),
    newGutter: document.getElementById("new-gutter"),
    oldLineNumbers: document.getElementById("old-line-numbers"),
    newLineNumbers: document.getElementById("new-line-numbers"),
    oldLineCount: document.getElementById("old-line-count"),
    newLineCount: document.getElementById("new-line-count"),
    swap: document.getElementById("diff-swap"),
    ignore: document.getElementById("diff-ignore"),
    loadExample: document.getElementById("diff-load-example"),
    clear: document.getElementById("diff-clear"),
    addedCount: document.getElementById("diff-added-count"),
    removedCount: document.getElementById("diff-removed-count"),
    unchangedCount: document.getElementById("diff-unchanged-count"),
    wordWrap: document.getElementById("diff-word-wrap"),
    resultLabel: document.getElementById("diff-result-label"),
    emptyState: document.getElementById("diff-empty-state"),
    output: document.getElementById("diff-output"),
    error: document.getElementById("diff-error"),
    sideView: document.getElementById("diff-side-view"),
    unifiedView: document.getElementById("diff-unified-view"),
    viewTabs: document.querySelectorAll("[data-diff-view]"),
  };

  const State = {
    timer: null,
    view: "side",
    wordWrap: false,
    rows: [],
    stats: {
      added: 0,
      removed: 0,
      unchanged: 0,
    },
  };

  const SAMPLE_OLD = `function greet(name) {
  const message = "Hello, " + name;
  console.log(message);
  return true;
}`;

  const SAMPLE_NEW = `function greet(name, title = "Mr.") {
  const message = \`Hello, \${title} \${name}!\`;
  console.log(message);
  return { success: true };
}`;

  function countCharacters(value) {
    return Array.from(value).length;
  }

  function updateLineNumbers(textarea, gutter, lineNumbers) {
    const lineCount = Math.max(1, textarea.value.split("\n").length);
    const fragment = document.createDocumentFragment();
    for (let line = 1; line <= lineCount; line += 1) {
      const number = document.createElement("span");
      number.textContent = String(line);
      fragment.appendChild(number);
    }
    lineNumbers.replaceChildren(fragment);
    gutter.scrollTop = textarea.scrollTop;
  }

  function updateEditorMeta() {
    const oldLineCount = Math.max(1, Elements.oldText.value.split("\n").length);
    const newLineCount = Math.max(1, Elements.newText.value.split("\n").length);
    Elements.oldLineCount.textContent = `${oldLineCount} 行`;
    Elements.newLineCount.textContent = `${newLineCount} 行`;
    updateLineNumbers(Elements.oldText, Elements.oldGutter, Elements.oldLineNumbers);
    updateLineNumbers(Elements.newText, Elements.newGutter, Elements.newLineNumbers);
  }

  function setError(message = "") {
    if (!message) {
      Elements.error.textContent = "";
      Elements.error.classList.add("hidden");
      return;
    }
    Elements.error.textContent = message;
    Elements.error.classList.remove("hidden");
  }

  function createLineRecords(text, ignoreBlankLines) {
    if (!text) return [];
    const normalized = text.replace(/\r\n?/g, "\n");
    return normalized
      .split("\n")
      .map((lineText, index) => ({
        text: lineText,
        number: index + 1,
      }))
      .filter((line) => !ignoreBlankLines || line.text.trim() !== "");
  }

  function partCount(part) {
    return Number.isFinite(part.count) ? part.count : part.value.length;
  }

  function createCharSegments(oldText, newText) {
    const parts = window.Diff.diffChars(oldText, newText);
    return {
      old: parts.filter((part) => !part.added),
      new: parts.filter((part) => !part.removed),
    };
  }

  function makeRow(type, oldLine, newLine, charSegments = null) {
    return {
      type,
      oldNumber: oldLine?.number ?? null,
      newNumber: newLine?.number ?? null,
      oldText: oldLine?.text ?? null,
      newText: newLine?.text ?? null,
      charSegments,
    };
  }

  function buildComparisonRows(oldLines, newLines) {
    const shouldIgnoreWhitespace = Elements.ignore.checked;
    const parts = window.Diff.diffArrays(oldLines, newLines, {
      comparator: shouldIgnoreWhitespace
        ? (left, right) => left.text.trim() === right.text.trim()
        : (left, right) => left.text === right.text,
    });

    const rows = [];
    let oldPosition = 0;
    let newPosition = 0;

    for (let index = 0; index < parts.length; index += 1) {
      const part = parts[index];
      const count = partCount(part);

      if (!part.added && !part.removed) {
        const oldSlice = oldLines.slice(oldPosition, oldPosition + count);
        const newSlice = newLines.slice(newPosition, newPosition + count);
        for (let offset = 0; offset < count; offset += 1) {
          rows.push(makeRow("equal", oldSlice[offset], newSlice[offset]));
        }
        oldPosition += count;
        newPosition += count;
        continue;
      }

      if (part.removed) {
        const oldSlice = oldLines.slice(oldPosition, oldPosition + count);
        const nextPart = parts[index + 1];
        let pairedCount = 0;

        if (nextPart?.added) {
          const addedCount = partCount(nextPart);
          const newSlice = newLines.slice(newPosition, newPosition + addedCount);
          pairedCount = Math.min(count, addedCount);

          for (let offset = 0; offset < pairedCount; offset += 1) {
            const oldLine = oldSlice[offset];
            const newLine = newSlice[offset];
            rows.push(
              makeRow(
                "modified",
                oldLine,
                newLine,
                createCharSegments(oldLine.text, newLine.text)
              )
            );
          }

          const extraAdded = newSlice.slice(pairedCount);
          extraAdded.forEach((line) => {
            rows.push(makeRow("added", null, line));
          });

          oldPosition += count;
          newPosition += addedCount;
          index += 1;
        } else {
          oldPosition += count;
        }

        oldSlice.slice(pairedCount).forEach((line) => {
          rows.push(makeRow("removed", line, null));
        });
        continue;
      }

      if (part.added) {
        const newSlice = newLines.slice(newPosition, newPosition + count);
        newSlice.forEach((line) => {
          rows.push(makeRow("added", null, line));
        });
        newPosition += count;
      }
    }

    const stats = {
      added: rows.filter((row) => row.type === "added" || row.type === "modified").length,
      removed: rows.filter((row) => row.type === "removed" || row.type === "modified").length,
      unchanged: rows.filter((row) => row.type === "equal").length,
    };
    return { rows, stats };
  }

  function appendHighlightedText(container, segments, side) {
    if (!segments) return false;
    segments.forEach((part) => {
      const canShow = side === "old"
        ? !part.added
        : !part.removed;
      if (!canShow) return;

      const span = document.createElement("span");
      if (part.added) span.className = "diff-char-added";
      if (part.removed) span.className = "diff-char-removed";
      span.textContent = part.value;
      container.appendChild(span);
    });
    return true;
  }

  function createSideCell(row, side) {
    const cell = document.createElement("div");
    cell.className = "diff-side-cell";
    const text = side === "old" ? row.oldText : row.newText;

    if (text === null) {
      cell.classList.add("is-filler");
      return cell;
    }

    const lineNumber = document.createElement("span");
    lineNumber.className = "diff-line-number";
    lineNumber.textContent = String(
      (side === "old" ? row.oldNumber : row.newNumber) ?? ""
    );

    const marker = document.createElement("span");
    marker.className = "diff-marker";
    if (row.type === "modified" || row.type === "removed" || row.type === "added") {
      marker.textContent = side === "old"
        ? (row.type === "added" ? "" : "-")
        : (row.type === "removed" ? "" : "+");
    } else {
      marker.textContent = " ";
    }

    const content = document.createElement("span");
    content.className = "diff-code-content";
    if (row.type === "modified" && row.charSegments) {
      appendHighlightedText(content, row.charSegments[side], side);
    } else {
      content.textContent = text;
    }

    cell.append(lineNumber, marker, content);
    return cell;
  }

  function renderSideBySide() {
    Elements.sideView.replaceChildren();
    const table = document.createElement("div");
    table.className = "diff-side-table";

    const header = document.createElement("div");
    header.className = "diff-side-header";
    const oldHeader = document.createElement("span");
    const newHeader = document.createElement("span");
    oldHeader.textContent = "OLD / BASE";
    newHeader.textContent = "NEW / MODIFIED";
    header.append(oldHeader, newHeader);
    table.appendChild(header);

    State.rows.forEach((row) => {
      const line = document.createElement("div");
      line.className = `diff-side-row is-${row.type}`;
      line.append(createSideCell(row, "old"), createSideCell(row, "new"));
      table.appendChild(line);
    });

    Elements.sideView.appendChild(table);
  }

  function createUnifiedRow(type, oldNumber, newNumber, markerText, contentNode) {
    const row = document.createElement("div");
    row.className = `diff-unified-row is-${type}`;

    const oldLine = document.createElement("span");
    oldLine.className = "diff-unified-line-number";
    oldLine.textContent = oldNumber === null ? "" : String(oldNumber);

    const newLine = document.createElement("span");
    newLine.className = "diff-unified-line-number";
    newLine.textContent = newNumber === null ? "" : String(newNumber);

    const marker = document.createElement("span");
    marker.className = "diff-unified-marker";
    marker.textContent = markerText;

    const content = document.createElement("span");
    content.className = "diff-code-content";
    if (contentNode) {
      content.appendChild(contentNode);
    }

    row.append(oldLine, newLine, marker, content);
    return row;
  }

  function renderUnified() {
    Elements.unifiedView.replaceChildren();
    const table = document.createElement("div");
    table.className = "diff-unified-table";

    State.rows.forEach((row) => {
      if (row.type === "equal") {
        const content = document.createTextNode(row.oldText);
        table.appendChild(
          createUnifiedRow("equal", row.oldNumber, row.newNumber, " ", content)
        );
        return;
      }

      if (row.type === "modified") {
        const oldContent = document.createElement("span");
        appendHighlightedText(oldContent, row.charSegments.old, "old");
        table.appendChild(
          createUnifiedRow("removed", row.oldNumber, null, "-", oldContent)
        );

        const newContent = document.createElement("span");
        appendHighlightedText(newContent, row.charSegments.new, "new");
        table.appendChild(
          createUnifiedRow("added", null, row.newNumber, "+", newContent)
        );
        return;
      }

      if (row.type === "removed") {
        table.appendChild(
          createUnifiedRow(
            "removed",
            row.oldNumber,
            null,
            "-",
            document.createTextNode(row.oldText)
          )
        );
      } else {
        table.appendChild(
          createUnifiedRow(
            "added",
            null,
            row.newNumber,
            "+",
            document.createTextNode(row.newText)
          )
        );
      }
    });

    Elements.unifiedView.appendChild(table);
  }

  function renderCurrentView() {
    Elements.sideView.classList.toggle("hidden", State.view !== "side");
    Elements.unifiedView.classList.toggle("hidden", State.view !== "unified");
    if (State.view === "side") {
      renderSideBySide();
    } else {
      renderUnified();
    }
  }

  function updateWordWrap(enabled) {
    State.wordWrap = enabled;
    Elements.output.classList.toggle("is-word-wrap", enabled);
    Elements.wordWrap.setAttribute("aria-pressed", String(enabled));
    Elements.wordWrap.title = enabled
      ? "关闭自动换行，使用横向滚动"
      : "开启自动换行";
  }

  function updateStats() {
    Elements.addedCount.textContent = String(State.stats.added);
    Elements.removedCount.textContent = String(State.stats.removed);
    Elements.unchangedCount.textContent = `${State.stats.unchanged} 行未变`;
  }

  function showEmpty() {
    State.rows = [];
    State.stats = { added: 0, removed: 0, unchanged: 0 };
    updateStats();
    Elements.emptyState.classList.remove("hidden");
    Elements.output.classList.add("hidden");
    Elements.resultLabel.textContent = "等待输入";
    setError("");
  }

  function compareTexts() {
    window.clearTimeout(State.timer);
    updateEditorMeta();
    setError("");

    if (!Elements.oldText.value && !Elements.newText.value) {
      showEmpty();
      return;
    }

    if (!window.Diff) {
      Elements.emptyState.classList.remove("hidden");
      Elements.output.classList.add("hidden");
      setError("差异对比库加载失败，请检查网络连接后刷新页面。");
      return;
    }

    try {
      const oldLines = createLineRecords(
        Elements.oldText.value,
        Elements.ignore.checked
      );
      const newLines = createLineRecords(
        Elements.newText.value,
        Elements.ignore.checked
      );
      const comparison = buildComparisonRows(oldLines, newLines);
      State.rows = comparison.rows;
      State.stats = comparison.stats;

      updateStats();
      Elements.emptyState.classList.add("hidden");
      Elements.output.classList.remove("hidden");
      Elements.resultLabel.textContent =
        State.stats.added === 0 && State.stats.removed === 0
          ? "内容一致"
          : `共 ${State.rows.length} 行对比结果`;
      renderCurrentView();
    } catch (error) {
      State.rows = [];
      State.stats = { added: 0, removed: 0, unchanged: 0 };
      updateStats();
      Elements.emptyState.classList.add("hidden");
      Elements.output.classList.remove("hidden");
      Elements.resultLabel.textContent = "对比失败";
      setError(
        `差异计算失败：${error instanceof Error ? error.message : "未知错误"}`
      );
      Elements.sideView.replaceChildren();
      Elements.unifiedView.replaceChildren();
    }
  }

  function scheduleCompare() {
    window.clearTimeout(State.timer);
    updateEditorMeta();
    State.timer = window.setTimeout(compareTexts, 150);
  }

  function switchView(view) {
    State.view = view;
    Elements.viewTabs.forEach((button) => {
      const active = button.dataset.diffView === view;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-selected", String(active));
    });
    if (!Elements.output.classList.contains("hidden") && !Elements.error.textContent) {
      renderCurrentView();
    }
  }

  function insertIndent(textarea) {
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    textarea.setRangeText("  ", start, end, "end");
    textarea.dispatchEvent(new Event("input", { bubbles: true }));
  }

  Elements.oldText.addEventListener("input", scheduleCompare);
  Elements.newText.addEventListener("input", scheduleCompare);
  Elements.oldText.addEventListener("scroll", () => {
    Elements.oldGutter.scrollTop = Elements.oldText.scrollTop;
  });
  Elements.newText.addEventListener("scroll", () => {
    Elements.newGutter.scrollTop = Elements.newText.scrollTop;
  });

  [Elements.oldText, Elements.newText].forEach((textarea) => {
    textarea.addEventListener("keydown", (event) => {
      if (event.key === "Tab") {
        event.preventDefault();
        insertIndent(textarea);
      }
    });
  });

  Elements.swap.addEventListener("click", () => {
    [Elements.oldText.value, Elements.newText.value] = [
      Elements.newText.value,
      Elements.oldText.value,
    ];
    updateEditorMeta();
    compareTexts();
    window.DevToolBox.showToast("左右内容已交换");
  });

  Elements.ignore.addEventListener("change", compareTexts);

  Elements.loadExample.addEventListener("click", () => {
    Elements.oldText.value = SAMPLE_OLD;
    Elements.newText.value = SAMPLE_NEW;
    updateEditorMeta();
    compareTexts();
    window.DevToolBox.showToast("示例对比已加载");
  });

  Elements.clear.addEventListener("click", () => {
    Elements.oldText.value = "";
    Elements.newText.value = "";
    updateEditorMeta();
    showEmpty();
    Elements.oldText.focus();
  });

  Elements.viewTabs.forEach((button) => {
    button.addEventListener("click", () => switchView(button.dataset.diffView));
  });

  Elements.wordWrap.addEventListener("click", () => {
    updateWordWrap(!State.wordWrap);
    window.DevToolBox.showToast(
      State.wordWrap ? "已开启自动换行" : "已关闭自动换行"
    );
  });

  updateWordWrap(false);
  updateEditorMeta();
  showEmpty();
})();

