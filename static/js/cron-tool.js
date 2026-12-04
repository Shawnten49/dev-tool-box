(function () {
  "use strict";

  const Elements = {
    expression: document.getElementById("cron-expression"),
    inputShell: document.getElementById("cron-input-shell"),
    copyExpression: document.getElementById("cron-copy-expression"),
    parseStatus: document.getElementById("cron-parse-status"),
    statusLabel: document.getElementById("cron-status-label"),
    fieldSummary: document.getElementById("cron-field-summary"),
    formatButtons: document.querySelectorAll("[data-cron-format]"),
    presets: document.querySelectorAll("[data-cron-preset]"),
    error: document.getElementById("cron-error"),
    description: document.getElementById("cron-description"),
    runCount: document.getElementById("cron-run-count"),
    runList: document.getElementById("cron-run-list"),
    runsEmpty: document.getElementById("cron-runs-empty"),
    timezone: document.getElementById("cron-timezone"),
    fieldTabs: document.querySelectorAll("[data-cron-field]"),
    activeFieldTitle: document.getElementById("cron-active-field-title"),
    activeFieldDescription: document.getElementById("cron-active-field-description"),
    activeFieldValue: document.getElementById("cron-active-field-value"),
    modeButtons: document.querySelectorAll("[data-cron-mode]"),
    modeEvery: document.getElementById("cron-mode-every"),
    modeRange: document.getElementById("cron-mode-range"),
    modeStep: document.getElementById("cron-mode-step"),
    modeSpecific: document.getElementById("cron-mode-specific"),
    customNotice: document.getElementById("cron-custom-notice"),
    rangeStart: document.getElementById("cron-range-start"),
    rangeEnd: document.getElementById("cron-range-end"),
    rangePreview: document.getElementById("cron-range-preview"),
    stepValue: document.getElementById("cron-step-value"),
    stepPreview: document.getElementById("cron-step-preview"),
    specificValues: document.getElementById("cron-specific-values"),
  };

  const FIELD_ORDER = ["second", "minute", "hour", "day", "month", "weekday"];
  const FIELD_SPECS = {
    second: {
      label: "秒",
      description: "设置每分钟内的第几秒执行",
      min: 0,
      max: 59,
      defaultValue: 0,
      pad: 2,
    },
    minute: {
      label: "分",
      description: "设置每小时内的第几分钟执行",
      min: 0,
      max: 59,
      defaultValue: 0,
      pad: 2,
    },
    hour: {
      label: "时",
      description: "设置每天内的第几小时执行",
      min: 0,
      max: 23,
      defaultValue: 0,
      pad: 2,
    },
    day: {
      label: "日",
      description: "设置每月内的第几日执行",
      min: 1,
      max: 31,
      defaultValue: 1,
      pad: 2,
    },
    month: {
      label: "月",
      description: "设置一年内的第几月执行",
      min: 1,
      max: 12,
      defaultValue: 1,
      pad: 1,
    },
    weekday: {
      label: "周",
      description: "0-6 分别表示周日到周六",
      min: 0,
      max: 6,
      defaultValue: 1,
      labels: ["周日", "周一", "周二", "周三", "周四", "周五", "周六"],
    },
  };

  const PRESETS = {
    "every-minute": {
      "5": "* * * * *",
      "6": "0 * * * * *",
    },
    "every-five-minutes": {
      "5": "*/5 * * * *",
      "6": "0 */5 * * * *",
    },
    "daily-midnight": {
      "5": "0 0 * * *",
      "6": "0 0 0 * * *",
    },
    "monday-nine": {
      "5": "0 9 * * 1",
      "6": "0 0 9 * * 1",
    },
    "monthly-first": {
      "5": "0 0 1 * *",
      "6": "0 0 0 1 * *",
    },
  };

  function createFieldState() {
    return {
      mode: "every",
      start: 0,
      end: 0,
      step: 1,
      selected: new Set(),
      raw: "",
    };
  }

  const State = {
    format: 5,
    activeField: "minute",
    fields: Object.fromEntries(FIELD_ORDER.map((field) => [field, createFieldState()])),
    validationTimer: null,
    validationId: 0,
    parserPromise: null,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
  };

  State.fields.second = {
    mode: "specific",
    start: 0,
    end: 59,
    step: 1,
    selected: new Set([0]),
    raw: "",
  };
  State.fields.minute = {
    mode: "step",
    start: 0,
    end: 59,
    step: 5,
    selected: new Set(),
    raw: "",
  };
  Object.keys(FIELD_SPECS).forEach((field) => {
    const spec = FIELD_SPECS[field];
    State.fields[field].start = spec.min;
    State.fields[field].end = Math.min(spec.max, spec.min + Math.max(4, Math.floor((spec.max - spec.min) / 4)));
  });
  State.fields.minute.start = 0;
  State.fields.minute.end = 59;

  function setStatus(type, label) {
    Elements.parseStatus.classList.remove("is-idle", "is-valid", "is-invalid", "is-loading");
    Elements.parseStatus.classList.add(`is-${type}`);
    Elements.statusLabel.textContent = label;
  }

  function setError(message = "") {
    if (!message) {
      Elements.error.textContent = "";
      Elements.error.classList.add("hidden");
      Elements.inputShell.classList.remove("is-invalid");
      Elements.expression.removeAttribute("aria-invalid");
      return;
    }
    Elements.error.textContent = message;
    Elements.error.classList.remove("hidden");
    Elements.inputShell.classList.add("is-invalid");
    Elements.expression.setAttribute("aria-invalid", "true");
  }

  function valueLabel(field, value) {
    const spec = FIELD_SPECS[field];
    if (spec.labels) return spec.labels[value] || String(value);
    if (field === "month") return `${value}月`;
    return spec.pad ? String(value).padStart(spec.pad, "0") : String(value);
  }

  function fieldExpression(field) {
    const fieldState = State.fields[field];
    if (fieldState.mode === "every") return "*";
    if (fieldState.mode === "step") return `*/${fieldState.step}`;
    if (fieldState.mode === "range") return `${fieldState.start}-${fieldState.end}`;
    if (fieldState.mode === "specific") {
      const values = [...fieldState.selected].sort((left, right) => left - right);
      return values.length ? values.join(",") : "*";
    }
    return fieldState.raw || "*";
  }

  function generatedExpression(format = State.format) {
    const fields = format === 6
      ? ["second", "minute", "hour", "day", "month", "weekday"]
      : ["minute", "hour", "day", "month", "weekday"];
    return fields.map(fieldExpression).join(" ");
  }

  function parseFieldSegment(field, segment) {
    const spec = FIELD_SPECS[field];
    const fieldState = createFieldState();
    fieldState.start = spec.min;
    fieldState.end = Math.min(spec.max, spec.min + 4);
    fieldState.step = 1;

    if (segment === "*") {
      fieldState.mode = "every";
      return fieldState;
    }

    const stepMatch = segment.match(/^\*\/(\d+)$/);
    if (stepMatch) {
      const step = Number(stepMatch[1]);
      if (step >= 1 && step <= spec.max - spec.min + 1) {
        fieldState.mode = "step";
        fieldState.step = step;
        return fieldState;
      }
    }

    const rangeMatch = segment.match(/^(\d+)-(\d+)$/);
    if (rangeMatch) {
      const start = Number(rangeMatch[1]);
      const end = Number(rangeMatch[2]);
      if (start >= spec.min && end <= spec.max && start <= end) {
        fieldState.mode = "range";
        fieldState.start = start;
        fieldState.end = end;
        return fieldState;
      }
    }

    if (/^\d+(?:,\d+)*$/.test(segment)) {
      const values = segment.split(",").map(Number);
      if (values.every((value) => value >= spec.min && value <= spec.max)) {
        fieldState.mode = "specific";
        fieldState.selected = new Set(values);
        return fieldState;
      }
    }

    fieldState.mode = "custom";
    fieldState.raw = segment;
    return fieldState;
  }

  function applyExpressionToFields(expression) {
    const parts = expression.trim().split(/\s+/).filter(Boolean);
    if (parts.length !== 5 && parts.length !== 6) return false;
    State.format = parts.length;

    if (parts.length === 5) {
      const fields = ["minute", "hour", "day", "month", "weekday"];
      fields.forEach((field, index) => {
        State.fields[field] = parseFieldSegment(field, parts[index]);
      });
      State.fields.second = {
        mode: "specific",
        start: 0,
        end: 59,
        step: 1,
        selected: new Set([0]),
        raw: "",
      };
    } else {
      FIELD_ORDER.forEach((field, index) => {
        State.fields[field] = parseFieldSegment(field, parts[index]);
      });
    }

    if (State.format === 5 && State.activeField === "second") {
      State.activeField = "minute";
    }
    return true;
  }

  function syncFormatUi() {
    Elements.formatButtons.forEach((button) => {
      button.classList.toggle("is-active", Number(button.dataset.cronFormat) === State.format);
    });
    document.querySelectorAll('[data-cron-field="second"]').forEach((element) => {
      element.classList.toggle("hidden", State.format === 5);
    });
    Elements.fieldSummary.textContent = State.format === 6
      ? "秒 分 时 日 月 周"
      : "分 时 日 月 周";
  }

  function renderModePanels() {
    const fieldState = State.fields[State.activeField];
    Elements.modeButtons.forEach((button) => {
      button.classList.toggle("is-active", button.dataset.cronMode === fieldState.mode);
    });
    Elements.modeEvery.classList.toggle("hidden", fieldState.mode !== "every");
    Elements.modeRange.classList.toggle("hidden", fieldState.mode !== "range");
    Elements.modeStep.classList.toggle("hidden", fieldState.mode !== "step");
    Elements.modeSpecific.classList.toggle("hidden", fieldState.mode !== "specific");
    Elements.customNotice.classList.toggle("hidden", fieldState.mode !== "custom");
  }

  function populateRangeOptions() {
    const field = State.activeField;
    const spec = FIELD_SPECS[field];
    const fieldState = State.fields[field];
    const startFragment = document.createDocumentFragment();
    const endFragment = document.createDocumentFragment();

    for (let value = spec.min; value <= spec.max; value += 1) {
      const startOption = document.createElement("option");
      startOption.value = String(value);
      startOption.textContent = valueLabel(field, value);
      startFragment.appendChild(startOption);

      const endOption = document.createElement("option");
      endOption.value = String(value);
      endOption.textContent = valueLabel(field, value);
      endFragment.appendChild(endOption);
    }

    Elements.rangeStart.replaceChildren(startFragment);
    Elements.rangeEnd.replaceChildren(endFragment);
    Elements.rangeStart.value = String(fieldState.start);
    Elements.rangeEnd.value = String(fieldState.end);
    Elements.rangePreview.textContent = `${fieldState.start}-${fieldState.end}`;
  }

  function renderSpecificValues() {
    const field = State.activeField;
    const spec = FIELD_SPECS[field];
    const fieldState = State.fields[field];
    const fragment = document.createDocumentFragment();

    for (let value = spec.min; value <= spec.max; value += 1) {
      const label = document.createElement("label");
      label.className = "cron-value-check";
      label.title = valueLabel(field, value);

      const input = document.createElement("input");
      input.type = "checkbox";
      input.value = String(value);
      input.checked = fieldState.selected.has(value);
      input.addEventListener("change", () => {
        if (input.checked) {
          fieldState.selected.add(value);
        } else {
          fieldState.selected.delete(value);
        }
        commitGeneratedExpression();
      });

      const display = document.createElement("span");
      display.textContent = valueLabel(field, value);
      label.append(input, display);
      fragment.appendChild(label);
    }
    Elements.specificValues.replaceChildren(fragment);
  }

  function renderActiveField() {
    const field = State.activeField;
    const spec = FIELD_SPECS[field];
    const fieldState = State.fields[field];

    Elements.fieldTabs.forEach((button) => {
      const active = button.dataset.cronField === field;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-selected", String(active));
    });
    Elements.activeFieldTitle.textContent = spec.label === "周" ? "星期" : `${spec.label}`;
    Elements.activeFieldDescription.textContent = spec.description;
    Elements.activeFieldValue.textContent = fieldExpression(field);

    renderModePanels();
    populateRangeOptions();
    Elements.stepValue.value = String(fieldState.step);
    Elements.stepValue.max = String(spec.max - spec.min + 1);
    Elements.stepPreview.textContent = `*/${fieldState.step}`;
    renderSpecificValues();
  }

  function renderFieldChips() {
    FIELD_ORDER.forEach((field) => {
      const chip = document.getElementById(`cron-field-chip-${field}`);
      if (chip) chip.textContent = fieldExpression(field);
    });
  }

  function renderGenerator() {
    syncFormatUi();
    renderFieldChips();
    renderActiveField();
  }

  function updateFieldMetaAndControls() {
    Elements.activeFieldValue.textContent = fieldExpression(State.activeField);
    Elements.rangePreview.textContent = `${State.fields[State.activeField].start}-${State.fields[State.activeField].end}`;
    Elements.stepPreview.textContent = `*/${State.fields[State.activeField].step}`;
    Elements.stepValue.value = String(State.fields[State.activeField].step);
  }

  function commitGeneratedExpression() {
    const expression = generatedExpression();
    Elements.expression.value = expression;
    applyExpressionToFields(expression);
    renderGenerator();
    validateExpression();
  }

  Elements.fieldTabs.forEach((button) => {
    button.addEventListener("click", () => {
      State.activeField = button.dataset.cronField;
      renderActiveField();
    });
  });

  Elements.modeButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const field = State.activeField;
      const spec = FIELD_SPECS[field];
      const fieldState = State.fields[field];
      const mode = button.dataset.cronMode;
      fieldState.mode = mode;
      fieldState.raw = "";

      if (mode === "range" && fieldState.start >= fieldState.end) {
        fieldState.start = spec.min;
        fieldState.end = Math.min(spec.max, spec.min + 4);
      }
      if (mode === "step") {
        fieldState.step = Math.max(
          1,
          Math.min(fieldState.step || 1, spec.max - spec.min + 1)
        );
      }
      if (mode === "specific" && fieldState.selected.size === 0) {
        fieldState.selected.add(spec.defaultValue);
      }
      commitGeneratedExpression();
    });
  });

  Elements.rangeStart.addEventListener("change", () => {
    const field = State.activeField;
    const fieldState = State.fields[field];
    fieldState.start = Number(Elements.rangeStart.value);
    if (fieldState.start > fieldState.end) {
      fieldState.end = fieldState.start;
      Elements.rangeEnd.value = String(fieldState.end);
    }
    updateFieldMetaAndControls();
    commitGeneratedExpression();
  });

  Elements.rangeEnd.addEventListener("change", () => {
    const field = State.activeField;
    const fieldState = State.fields[field];
    fieldState.end = Number(Elements.rangeEnd.value);
    if (fieldState.end < fieldState.start) {
      fieldState.start = fieldState.end;
      Elements.rangeStart.value = String(fieldState.start);
    }
    updateFieldMetaAndControls();
    commitGeneratedExpression();
  });

  Elements.stepValue.addEventListener("change", () => {
    const field = State.activeField;
    const spec = FIELD_SPECS[field];
    const fieldState = State.fields[field];
    const maxStep = spec.max - spec.min + 1;
    fieldState.step = Math.max(1, Math.min(maxStep, Number(Elements.stepValue.value) || 1));
    updateFieldMetaAndControls();
    commitGeneratedExpression();
  });

  Elements.formatButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const nextFormat = Number(button.dataset.cronFormat);
      const parts = Elements.expression.value.trim().split(/\s+/).filter(Boolean);
      let expression;

      if (nextFormat === 6 && parts.length === 5) {
        expression = `0 ${parts.join(" ")}`;
      } else if (nextFormat === 5 && parts.length === 6) {
        expression = parts.slice(1).join(" ");
      } else {
        State.format = nextFormat;
        if (nextFormat === 6 && State.fields.second.mode === "every") {
          State.fields.second.mode = "specific";
          State.fields.second.selected = new Set([0]);
        }
        expression = generatedExpression(nextFormat);
      }

      State.format = nextFormat;
      Elements.expression.value = expression;
      applyExpressionToFields(expression);
      renderGenerator();
      validateExpression();
    });
  });

  Elements.presets.forEach((button) => {
    button.addEventListener("click", () => {
      const expression = PRESETS[button.dataset.cronPreset][String(State.format)];
      Elements.expression.value = expression;
      applyExpressionToFields(expression);
      renderGenerator();
      validateExpression();
      window.DevToolBox.showToast(`已填入「${button.textContent.trim()}」`);
    });
  });

  let expressionTimer = null;
  Elements.expression.addEventListener("input", () => {
    window.clearTimeout(expressionTimer);
    expressionTimer = window.setTimeout(() => {
      const expression = Elements.expression.value;
      if (applyExpressionToFields(expression)) {
        renderGenerator();
      }
      validateExpression();
    }, 180);
  });

  Elements.copyExpression.addEventListener("click", async () => {
    const value = Elements.expression.value.trim();
    if (!value) return;
    const copied = await window.DevToolBox.copyText(value);
    if (!copied) {
      window.DevToolBox.showToast("复制失败，请手动选择表达式", "error");
      return;
    }
    Elements.copyExpression.classList.add("is-copied");
    window.DevToolBox.showToast("Cron 表达式已复制");
    window.setTimeout(() => Elements.copyExpression.classList.remove("is-copied"), 1400);
  });

  Elements.runCount.addEventListener("change", validateExpression);

  function formatDateTime(date) {
    const pad = (number) => String(number).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
  }

  function relativeTime(date) {
    const difference = date.getTime() - Date.now();
    if (difference < 60_000) return "不到 1 分钟后";
    const minutes = Math.floor(difference / 60_000);
    if (minutes < 60) return `${minutes} 分钟后`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} 小时后`;
    const days = Math.floor(hours / 24);
    return `${days} 天后`;
  }

  function renderRuns(dates) {
    Elements.runList.replaceChildren();
    const fragment = document.createDocumentFragment();
    dates.forEach((date, index) => {
      const row = document.createElement("div");
      row.className = `cron-run-item${index === 0 ? " is-next" : ""}`;
      const number = document.createElement("span");
      number.className = "cron-run-number";
      number.textContent = String(index + 1).padStart(2, "0");
      const value = document.createElement("span");
      value.className = "cron-run-date";
      value.textContent = formatDateTime(date);
      const relative = document.createElement("span");
      relative.className = "cron-run-relative";
      relative.textContent = relativeTime(date);
      row.append(number, value, relative);
      fragment.appendChild(row);
    });
    Elements.runList.appendChild(fragment);
    Elements.runList.classList.remove("hidden");
    Elements.runsEmpty.classList.add("hidden");
  }

  function clearRuns() {
    Elements.runList.replaceChildren();
    Elements.runList.classList.add("hidden");
    Elements.runsEmpty.classList.remove("hidden");
  }

  function getCronParser() {
    if (!State.parserPromise) {
      State.parserPromise = import("https://esm.sh/cron-parser@5.10.7?target=es2022")
        .catch((error) => {
          State.parserPromise = null;
          throw error;
        });
    }
    return State.parserPromise;
  }

  function cronErrorMessage(error) {
    const message = error instanceof Error ? error.message : String(error);
    return message.split("\n")[0].replace(/^Error:\s*/i, "");
  }

  async function validateExpression() {
    window.clearTimeout(State.validationTimer);
    const requestId = ++State.validationId;
    const expression = Elements.expression.value.trim();
    setError("");

    if (!expression) {
      setStatus("idle", "等待输入");
      Elements.description.textContent = "输入或生成 Cron 表达式后显示语义";
      clearRuns();
      return;
    }

    setStatus("loading", "正在解析");
    Elements.description.textContent = "正在计算执行语义与未来时间…";

    try {
      const parserModule = await getCronParser();
      if (requestId !== State.validationId) return;
      const interval = parserModule.CronExpressionParser.parse(expression, {
        currentDate: new Date(),
        tz: State.timezone,
      });
      const dates = interval.take(Number(Elements.runCount.value)).map((item) => item.toDate());
      if (requestId !== State.validationId) return;

      let description = "表达式有效";
      if (window.cronstrue) {
        try {
          description = window.cronstrue.toString(expression, {
            locale: "zh_CN",
            use24HourTimeFormat: true,
            throwExceptionOnParseError: true,
            dayOfWeekStartIndexZero: true,
          });
        } catch (_error) {
          description = "表达式有效，当前语法超出自然语言翻译范围";
        }
      } else {
        description = "中文语义翻译组件加载失败";
      }

      Elements.description.textContent = description;
      setStatus("valid", "表达式有效");
      renderRuns(dates);
    } catch (error) {
      if (requestId !== State.validationId) return;
      setStatus("invalid", "表达式错误");
      Elements.description.textContent = "无法解析当前表达式";
      setError(`Cron 表达式错误：${cronErrorMessage(error)}`);
      clearRuns();
    }
  }

  Elements.timezone.textContent = State.timezone;
  Elements.expression.value = "*/5 * * * *";
  applyExpressionToFields(Elements.expression.value);
  renderGenerator();
  validateExpression();
})();

