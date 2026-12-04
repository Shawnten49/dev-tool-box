(function () {
  "use strict";

  const Elements = {
    pattern: document.getElementById("regex-pattern"),
    inputShell: document.getElementById("regex-input-shell"),
    flagsDisplay: document.getElementById("regex-flags-display"),
    flagInputs: document.querySelectorAll("[data-regex-flag]"),
    testText: document.getElementById("regex-test-text"),
    highlightContent: document.getElementById("regex-highlight-content"),
    textMeta: document.getElementById("regex-text-meta"),
    clear: document.getElementById("regex-clear"),
    errorBox: document.getElementById("regex-error"),
    errorTitle: document.getElementById("regex-error-title"),
    errorDetail: document.getElementById("regex-error-detail"),
    workerStatus: document.getElementById("regex-worker-status"),
    workerLabel: document.getElementById("regex-worker-label"),
    matchCount: document.getElementById("regex-match-count"),
    limitNote: document.getElementById("regex-limit-note"),
    copyAll: document.getElementById("regex-copy-all"),
    emptyResults: document.getElementById("regex-empty-results"),
    matchList: document.getElementById("regex-match-list"),
    presetList: document.getElementById("regex-preset-list"),
  };

  const MAX_MATCHES = 1000;
  const MATCH_TIMEOUT_MS = 1000;

  const State = {
    timer: null,
    worker: null,
    workerUrl: null,
    requestId: 0,
    matches: [],
    fullMatches: [],
  };

  const WORKER_SOURCE = `
self.onmessage = function (event) {
  const { id, pattern, flags, text, maxMatches } = event.data;
  try {
    const regex = new RegExp(pattern, flags);
    const matches = [];
    let truncated = false;
    let match;

    if (!flags.includes("g")) {
      match = regex.exec(text);
      if (match) {
        matches.push({
          full: match[0],
          index: match.index,
          groups: match.slice(1).map((value) => value === undefined ? null : value),
          namedGroups: match.groups || null
        });
      }
    } else {
      while (true) {
        match = regex.exec(text);
        if (!match) break;
        if (matches.length >= maxMatches) {
          truncated = true;
          break;
        }
        matches.push({
          full: match[0],
          index: match.index,
          groups: match.slice(1).map((value) => value === undefined ? null : value),
          namedGroups: match.groups || null
        });
        if (match[0] === "") {
          if (match.index >= text.length) break;
          regex.lastIndex = match.index + 1;
        }
      }
    }

    self.postMessage({ id, ok: true, matches, truncated });
  } catch (error) {
    self.postMessage({
      id,
      ok: false,
      error: error instanceof Error ? error.message : String(error)
    });
  }
};
`;

  const COMMON_REGEXES = [
    {
      category: "联系方式",
      name: "中国大陆手机号",
      description: "11 位大陆手机号码",
      pattern: String.raw`\b1[3-9]\d{9}\b`,
      flags: "g",
      sample: "联系电话：13800138000\n备用号码：18612345678\n无效号码：12345678901",
    },
    {
      category: "联系方式",
      name: "电子邮箱",
      description: "常见邮箱格式",
      pattern: String.raw`[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}`,
      flags: "gi",
      sample: "Contact: dev@example.com\nSupport: Help.Team@company.cn",
    },
    {
      category: "网络",
      name: "URL 网址",
      description: "HTTP 与 HTTPS 地址",
      pattern: String.raw`https?:\/\/[^\s"'<>]+`,
      flags: "gi",
      sample: "官网 https://example.com/docs?page=1\n本地 http://127.0.0.1:8000/",
    },
    {
      category: "网络",
      name: "IPv4 地址",
      description: "0.0.0.0 - 255.255.255.255",
      pattern: String.raw`\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b`,
      flags: "g",
      sample: "内网：192.168.1.20\n公网示例：8.8.8.8\n无效：999.1.1.1",
    },
    {
      category: "网络",
      name: "HTML 标签",
      description: "匹配开始与结束标签",
      pattern: String.raw`<\/?[a-zA-Z][^>]*>`,
      flags: "g",
      sample: '<div class="card">\n  <h1>Hello</h1>\n</div>',
    },
    {
      category: "身份与日期",
      name: "中国大陆身份证号",
      description: "18 位身份证号码",
      pattern: String.raw`\b[1-9]\d{5}(?:18|19|20)\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])\d{3}[\dXx]\b`,
      flags: "gi",
      sample: "示例：11010119900101123X\n备用：440106198808081234",
    },
    {
      category: "身份与日期",
      name: "日期 YYYY-MM-DD",
      description: "四位年份、两位月和日",
      pattern: String.raw`\b\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])\b`,
      flags: "g",
      sample: "开始日期：2026-11-28\n结束日期：2026-12-31\n错误：2026-13-01",
    },
    {
      category: "文本校验",
      name: "中文字符",
      description: "连续的中文字符片段",
      pattern: String.raw`[\u4e00-\u9fff]+`,
      flags: "g",
      sample: "Hello DevToolBox，这是一个中文正则测试。",
    },
    {
      category: "文本校验",
      name: "强密码校验",
      description: "至少 8 位，包含大小写、数字和特殊字符",
      pattern: String.raw`^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*]).{8,}$`,
      flags: "gm",
      sample: "Dev@Toolbox2026\nweakpassword\nStrong#Pass9",
    },
  ];

  function setWorkerStatus(type, label) {
    Elements.workerStatus.classList.remove("is-empty", "is-valid", "is-error", "is-running");
    Elements.workerStatus.classList.add(`is-${type}`);
    Elements.workerLabel.textContent = label;
  }

  function getFlags() {
    const selected = [...Elements.flagInputs]
      .filter((input) => input.checked)
      .map((input) => input.dataset.regexFlag);
    return ["g", "i", "m", "s"].filter((flag) => selected.includes(flag)).join("");
  }

  function updateFlagsDisplay() {
    const flags = getFlags();
    Elements.flagsDisplay.textContent = flags || "—";
  }

  function updateTextMeta() {
    const text = Elements.testText.value;
    Elements.textMeta.textContent = `${text.split("\n").length} 行 · ${Array.from(text).length} 字符`;
  }

  function syncHighlightScroll() {
    Elements.highlightContent.style.transform =
      `translate(${-Elements.testText.scrollLeft}px, ${-Elements.testText.scrollTop}px)`;
  }

  function createHighlightSpan(text, className) {
    const span = document.createElement("span");
    span.className = className;
    span.textContent = text;
    return span;
  }

  function renderHighlightLayer(matches = []) {
    const text = Elements.testText.value;
    const fragment = document.createDocumentFragment();
    let cursor = 0;
    let matchIndex = 0;

    matches.forEach((match) => {
      if (match.index < cursor) return;
      if (match.index > cursor) {
        fragment.appendChild(document.createTextNode(text.slice(cursor, match.index)));
      }

      if (match.full === "") {
        const marker = document.createElement("span");
        marker.className = "regex-zero-match";
        marker.title = `空匹配，Index ${match.index}`;
        fragment.appendChild(marker);
      } else {
        fragment.appendChild(
          createHighlightSpan(
            match.full,
            `regex-highlight-match${matchIndex % 2 === 1 ? " is-alt" : ""}`
          )
        );
        cursor = match.index + match.full.length;
      }
      matchIndex += 1;
    });

    if (cursor < text.length) {
      fragment.appendChild(document.createTextNode(text.slice(cursor)));
    }
    fragment.appendChild(document.createTextNode("\u200b"));
    Elements.highlightContent.replaceChildren(fragment);
    syncHighlightScroll();
  }

  function hideError() {
    Elements.errorBox.classList.add("hidden");
    Elements.inputShell.classList.remove("is-invalid");
    Elements.pattern.removeAttribute("aria-invalid");
  }

  function showError(title, detail, statusLabel = "匹配错误") {
    Elements.errorBox.classList.remove("hidden");
    Elements.errorTitle.textContent = title;
    Elements.errorDetail.textContent = detail;
    Elements.inputShell.classList.add("is-invalid");
    Elements.pattern.setAttribute("aria-invalid", "true");
    setWorkerStatus("error", statusLabel);
  }

  function clearResults() {
    State.matches = [];
    State.fullMatches = [];
    Elements.matchCount.textContent = "共匹配到 0 处结果";
    Elements.limitNote.classList.add("hidden");
    Elements.copyAll.disabled = true;
    Elements.emptyResults.classList.remove("hidden");
    Elements.matchList.classList.add("hidden");
    Elements.matchList.replaceChildren();
    renderHighlightLayer([]);
  }

  function appendGroupRow(container, name, value) {
    const row = document.createElement("div");
    row.className = "regex-group-row";
    const label = document.createElement("span");
    label.className = "regex-group-name";
    label.textContent = name;

    const content = document.createElement("span");
    content.className = "regex-group-value";
    if (value === null) {
      content.textContent = "未参与匹配";
      content.classList.add("is-empty");
    } else if (value === "") {
      content.textContent = "(空字符串)";
      content.classList.add("is-empty");
    } else {
      content.textContent = value;
    }

    row.append(label, content);
    container.appendChild(row);
  }

  function renderMatchDetails(matches) {
    Elements.matchList.replaceChildren();
    if (matches.length === 0) {
      Elements.emptyResults.classList.remove("hidden");
      Elements.matchList.classList.add("hidden");
      return;
    }

    const fragment = document.createDocumentFragment();
    matches.forEach((match, index) => {
      const card = document.createElement("article");
      card.className = "regex-match-card";

      const header = document.createElement("div");
      header.className = "regex-match-card-header";
      const number = document.createElement("span");
      number.className = "regex-match-index";
      const numberLabel = document.createElement("strong");
      numberLabel.textContent = `#${index + 1}`;
      number.append(numberLabel, document.createTextNode(`Index ${match.index}`));

      const length = document.createElement("span");
      length.className = "regex-match-index";
      length.textContent = `长度 ${match.full.length}`;
      header.append(number, length);

      const value = document.createElement("pre");
      value.className = "regex-match-value";
      value.textContent = match.full === "" ? "(空字符串)" : match.full;
      card.append(header, value);

      if (match.groups.length > 0) {
        const groups = document.createElement("div");
        groups.className = "regex-groups";
        match.groups.forEach((group, groupIndex) => {
          appendGroupRow(groups, `Group ${groupIndex + 1}`, group);
        });
        if (match.namedGroups) {
          Object.entries(match.namedGroups).forEach(([name, group]) => {
            appendGroupRow(groups, name, group ?? null);
          });
        }
        card.appendChild(groups);
      } else {
        const noGroups = document.createElement("p");
        noGroups.className = "regex-no-groups";
        noGroups.textContent = "此匹配没有捕获组";
        card.appendChild(noGroups);
      }

      fragment.appendChild(card);
    });

    Elements.matchList.appendChild(fragment);
    Elements.emptyResults.classList.add("hidden");
    Elements.matchList.classList.remove("hidden");
  }

  function finishMatching(matches, truncated) {
    State.matches = matches;
    State.fullMatches = matches.map((match) => match.full);
    const countLabel = truncated ? `共匹配到 ${MAX_MATCHES}+ 处结果` : `共匹配到 ${matches.length} 处结果`;
    Elements.matchCount.textContent = countLabel;
    Elements.limitNote.classList.toggle("hidden", !truncated);
    Elements.copyAll.disabled = matches.length === 0;
    Elements.emptyResults.classList.toggle("hidden", matches.length > 0);
    Elements.matchList.classList.toggle("hidden", matches.length === 0);
    setWorkerStatus("valid", truncated ? "达到结果上限" : "匹配完成");
    renderHighlightLayer(matches);
    renderMatchDetails(matches);
  }

  function stopWorker() {
    window.clearTimeout(State.timer);
    if (State.worker) {
      State.worker.terminate();
      State.worker = null;
    }
  }

  function ensureWorkerUrl() {
    if (State.workerUrl) return State.workerUrl;
    if (!window.Worker || !window.Blob || !window.URL?.createObjectURL) {
      throw new Error("当前浏览器不支持 Web Worker，无法安全执行正则匹配。");
    }
    const blob = new Blob([WORKER_SOURCE], { type: "text/javascript" });
    State.workerUrl = URL.createObjectURL(blob);
    return State.workerUrl;
  }

  function runRegex() {
    stopWorker();
    updateFlagsDisplay();
    updateTextMeta();
    hideError();

    const pattern = Elements.pattern.value;
    const text = Elements.testText.value;
    const flags = getFlags();

    renderHighlightLayer([]);
    if (!pattern) {
      clearResults();
      setWorkerStatus("empty", "等待输入");
      return;
    }
    if (!text) {
      clearResults();
      setWorkerStatus("empty", "等待测试文本");
      return;
    }

    try {
      // Compile on the main thread only for immediate syntax feedback.
      new RegExp(pattern, flags);
    } catch (error) {
      clearResults();
      showError(
        "正则表达式语法错误",
        error instanceof Error ? error.message : "无法解析当前正则表达式。",
        "语法错误"
      );
      return;
    }

    const requestId = ++State.requestId;
    setWorkerStatus("running", "正在匹配");
    Elements.matchCount.textContent = "正在匹配…";

    try {
      State.worker = new Worker(ensureWorkerUrl());
      State.worker.onmessage = (event) => {
        if (event.data.id !== requestId) return;
        stopWorker();
        if (!event.data.ok) {
          clearResults();
          showError("正则匹配失败", event.data.error, "匹配失败");
          return;
        }
        finishMatching(event.data.matches, event.data.truncated);
      };
      State.worker.onerror = () => {
        if (requestId !== State.requestId) return;
        stopWorker();
        clearResults();
        showError("正则匹配失败", "匹配线程发生错误，请检查表达式后重试。", "匹配失败");
      };
      State.worker.postMessage({
        id: requestId,
        pattern,
        flags,
        text,
        maxMatches: MAX_MATCHES,
      });

      State.timer = window.setTimeout(() => {
        if (requestId !== State.requestId) return;
        stopWorker();
        clearResults();
        showError(
          "匹配超时",
          `表达式在 ${MATCH_TIMEOUT_MS / 1000} 秒内未完成，可能包含灾难性回溯。请简化正则或减少测试文本。`,
          "匹配超时"
        );
      }, MATCH_TIMEOUT_MS);
    } catch (error) {
      clearResults();
      showError(
        "无法执行匹配",
        error instanceof Error ? error.message : "Worker 启动失败。",
        "执行失败"
      );
    }
  }

  function scheduleRegex() {
    window.clearTimeout(State.timer);
    if (State.worker) {
      State.worker.terminate();
      State.worker = null;
    }
    State.requestId += 1;
    updateTextMeta();
    renderHighlightLayer([]);
    setWorkerStatus("running", "准备匹配");
    State.timer = window.setTimeout(runRegex, 130);
  }

  Elements.pattern.addEventListener("input", scheduleRegex);
  Elements.testText.addEventListener("input", scheduleRegex);
  Elements.testText.addEventListener("scroll", syncHighlightScroll);

  Elements.flagInputs.forEach((input) => {
    input.addEventListener("change", scheduleRegex);
  });

  Elements.clear.addEventListener("click", () => {
    stopWorker();
    Elements.pattern.value = "";
    Elements.testText.value = "";
    Elements.flagInputs.forEach((input) => {
      input.checked = input.dataset.regexFlag === "g";
    });
    updateFlagsDisplay();
    updateTextMeta();
    hideError();
    clearResults();
    setWorkerStatus("empty", "等待输入");
    Elements.pattern.focus();
  });

  Elements.copyAll.addEventListener("click", async () => {
    if (State.fullMatches.length === 0) return;
    const copied = await window.DevToolBox.copyText(State.fullMatches.join("\n"));
    if (!copied) {
      window.DevToolBox.showToast("复制失败，请手动选择匹配结果", "error");
      return;
    }
    Elements.copyAll.classList.add("is-copied");
    window.DevToolBox.showToast("所有匹配结果已复制");
    window.setTimeout(() => Elements.copyAll.classList.remove("is-copied"), 1400);
  });

  function renderPresets() {
    const fragment = document.createDocumentFragment();
    const categories = [...new Set(COMMON_REGEXES.map((item) => item.category))];

    categories.forEach((category) => {
      const heading = document.createElement("p");
      heading.className = "regex-preset-category";
      heading.textContent = category;
      fragment.appendChild(heading);

      COMMON_REGEXES
        .filter((item) => item.category === category)
        .forEach((item) => {
          const button = document.createElement("button");
          button.type = "button";
          button.className = "regex-preset-button";

          const top = document.createElement("span");
          top.className = "regex-preset-top";
          const name = document.createElement("span");
          name.className = "regex-preset-name";
          name.textContent = item.name;
          const flags = document.createElement("span");
          flags.className = "regex-preset-flags";
          flags.textContent = item.flags;
          top.append(name, flags);

          const pattern = document.createElement("code");
          pattern.className = "regex-preset-pattern";
          pattern.textContent = item.pattern;

          const description = document.createElement("span");
          description.className = "regex-preset-description";
          description.textContent = item.description;
          button.append(top, pattern, description);

          button.addEventListener("click", () => {
            Elements.pattern.value = item.pattern;
            Elements.testText.value = item.sample;
            Elements.flagInputs.forEach((input) => {
              input.checked = item.flags.includes(input.dataset.regexFlag);
            });
            updateFlagsDisplay();
            updateTextMeta();
            runRegex();
            Elements.pattern.focus();
            window.DevToolBox.showToast(`已填入「${item.name}」`);
          });

          fragment.appendChild(button);
        });
    });
    Elements.presetList.replaceChildren(fragment);
  }

  window.addEventListener("beforeunload", () => {
    stopWorker();
    if (State.workerUrl) URL.revokeObjectURL(State.workerUrl);
  });

  updateFlagsDisplay();
  updateTextMeta();
  renderHighlightLayer([]);
  renderPresets();
  setWorkerStatus("empty", "等待输入");
})();

