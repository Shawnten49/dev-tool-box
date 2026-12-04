(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const textEncoder = new TextEncoder();
  const textDecoder = new TextDecoder("utf-8", { fatal: true });

  const Elements = {
    tabs: document.querySelectorAll("[data-encode-tab]"),
    panels: {
      base64: $("encode-panel-base64"),
      url: $("encode-panel-url"),
    },
    base64ModeTabs: document.querySelectorAll("[data-base64-mode]"),
    base64TextMode: $("base64-text-mode"),
    base64ImageMode: $("base64-image-mode"),
    base64Input: $("base64-text-input"),
    base64Output: $("base64-text-output"),
    base64DirectionLabel: $("base64-direction-label"),
    base64InputMeta: $("base64-input-meta"),
    base64OutputMeta: $("base64-output-meta"),
    base64TextError: $("base64-text-error"),
    base64Copy: $("base64-copy-text-result"),
    base64Swap: $("base64-swap"),
    base64Clear: $("base64-clear-text"),
    base64ImageInput: $("base64-image-input"),
    base64ImageDropzone: $("base64-image-dropzone"),
    base64ImageResult: $("base64-image-result"),
    base64ImagePreview: $("base64-image-preview"),
    base64ImageName: $("base64-image-name"),
    base64ImageMeta: $("base64-image-meta"),
    base64ImagePlain: $("base64-image-plain"),
    base64ImageUri: $("base64-image-uri"),
    base64ImageCopyPlain: $("base64-image-copy-plain"),
    base64ImageCopyUri: $("base64-image-copy-uri"),
    base64ImageChange: $("base64-image-change"),
    base64ImageClear: $("base64-image-clear"),
    base64ImageError: $("base64-image-error"),
    urlInput: $("url-input"),
    urlOutput: $("url-output"),
    urlMeta: $("url-input-meta"),
    urlError: $("url-error"),
    urlCopy: $("url-copy"),
    urlClear: $("url-clear"),
    urlQueryBody: $("url-query-body"),
    urlQueryEmpty: $("url-query-empty"),
    urlQueryCount: $("url-query-count"),
  };

  const State = {
    encodeTab: "base64",
    base64Mode: "text",
    base64Direction: "encode",
    base64Timer: null,
  };

  function formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes < 0) return "—";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  function setElementError(element, message) {
    if (!element) return;
    if (!message) {
      element.textContent = "";
      element.classList.add("hidden");
      return;
    }
    element.textContent = message;
    element.classList.remove("hidden");
  }

  async function copyValue(value, label, button = null) {
    if (!value) {
      window.DevToolBox.showToast("当前没有可复制的内容", "info");
      return false;
    }
    const copied = await window.DevToolBox.copyText(value);
    if (!copied) {
      window.DevToolBox.showToast("复制失败，请手动选择内容", "error");
      return false;
    }
    if (button) {
      button.classList.add("is-copied");
      window.setTimeout(() => button.classList.remove("is-copied"), 1300);
    }
    window.DevToolBox.showToast(`${label}已复制`);
    return true;
  }

  function switchEncodeTab(tabName) {
    State.encodeTab = tabName;
    Elements.tabs.forEach((button) => {
      const active = button.dataset.encodeTab === tabName;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-selected", String(active));
    });
    Object.entries(Elements.panels).forEach(([name, panel]) => {
      panel.classList.toggle("hidden", name !== tabName);
    });
  }

  Elements.tabs.forEach((button) => {
    button.addEventListener("click", () => switchEncodeTab(button.dataset.encodeTab));
  });

  function switchBase64Mode(mode) {
    State.base64Mode = mode;
    Elements.base64ModeTabs.forEach((button) => {
      const active = button.dataset.base64Mode === mode;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-selected", String(active));
    });
    Elements.base64TextMode.classList.toggle("hidden", mode !== "text");
    Elements.base64ImageMode.classList.toggle("hidden", mode !== "image");
  }

  Elements.base64ModeTabs.forEach((button) => {
    button.addEventListener("click", () => switchBase64Mode(button.dataset.base64Mode));
  });

  function bytesToBase64(bytes) {
    let binary = "";
    const chunkSize = 0x8000;
    for (let offset = 0; offset < bytes.length; offset += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
    }
    return btoa(binary);
  }

  function encodeBase64Utf8(text) {
    return bytesToBase64(textEncoder.encode(text));
  }

  function decodeBase64Utf8(value) {
    const normalized = value.replace(/\s+/g, "").replace(/-/g, "+").replace(/_/g, "/");
    if (!normalized || !/^[A-Za-z0-9+/]*={0,2}$/.test(normalized) || normalized.length % 4 === 1) {
      throw new Error("内容不是有效的 Base64 字符串");
    }
    const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index);
    }
    return textDecoder.decode(bytes);
  }

  function setBase64Direction(direction) {
    State.base64Direction = direction;
    Elements.base64DirectionLabel.textContent = direction === "encode"
      ? "文本 → Base64"
      : "Base64 → 文本";
    document.querySelectorAll("[data-base64-action]").forEach((button) => {
      button.classList.toggle("is-active", button.dataset.base64Action === direction);
    });
  }

  function clearBase64Result() {
    Elements.base64Output.value = "";
    Elements.base64OutputMeta.textContent = "0 字符";
    Elements.base64Copy.disabled = true;
    Elements.base64Swap.disabled = true;
  }

  function processBase64Text() {
    window.clearTimeout(State.base64Timer);
    const input = Elements.base64Input.value;
    Elements.base64InputMeta.textContent = `${Array.from(input).length} 字符`;
    setElementError(Elements.base64TextError, "");
    Elements.base64Input.removeAttribute("aria-invalid");

    if (!input.trim()) {
      clearBase64Result();
      return;
    }

    try {
      const output = State.base64Direction === "encode"
        ? encodeBase64Utf8(input)
        : decodeBase64Utf8(input);
      Elements.base64Output.value = output;
      Elements.base64OutputMeta.textContent = `${Array.from(output).length} 字符`;
      Elements.base64Copy.disabled = false;
      Elements.base64Swap.disabled = false;
    } catch (error) {
      clearBase64Result();
      Elements.base64Input.setAttribute("aria-invalid", "true");
      setElementError(
        Elements.base64TextError,
        `Base64 解码失败：${error instanceof Error ? error.message : "内容无效"}，或结果不是合法的 UTF-8 文本。`
      );
    }
  }

  function scheduleBase64Text() {
    window.clearTimeout(State.base64Timer);
    Elements.base64InputMeta.textContent = `${Array.from(Elements.base64Input.value).length} 字符`;
    State.base64Timer = window.setTimeout(processBase64Text, 110);
  }

  Elements.base64Input.addEventListener("input", scheduleBase64Text);
  document.querySelectorAll("[data-base64-action]").forEach((button) => {
    button.addEventListener("click", () => {
      setBase64Direction(button.dataset.base64Action);
      processBase64Text();
    });
  });

  Elements.base64Copy.addEventListener("click", () => {
    copyValue(Elements.base64Output.value, "Base64 结果", Elements.base64Copy);
  });

  Elements.base64Swap.addEventListener("click", () => {
    const output = Elements.base64Output.value;
    if (!output) return;
    Elements.base64Input.value = output;
    setBase64Direction(State.base64Direction === "encode" ? "decode" : "encode");
    processBase64Text();
    Elements.base64Input.focus();
  });

  Elements.base64Clear.addEventListener("click", () => {
    Elements.base64Input.value = "";
    clearBase64Result();
    setElementError(Elements.base64TextError, "");
    Elements.base64Input.removeAttribute("aria-invalid");
    Elements.base64InputMeta.textContent = "0 字符";
    Elements.base64Input.focus();
  });

  function clearBase64Image() {
    Elements.base64ImageInput.value = "";
    Elements.base64ImagePreview.removeAttribute("src");
    Elements.base64ImageResult.classList.add("hidden");
    Elements.base64ImageDropzone.classList.remove("hidden");
    Elements.base64ImagePlain.value = "";
    Elements.base64ImageUri.value = "";
    setElementError(Elements.base64ImageError, "");
  }

  function loadBase64Image(file) {
    setElementError(Elements.base64ImageError, "");
    if (!file || !file.type.startsWith("image/")) {
      setElementError(Elements.base64ImageError, "请选择有效的图片文件。");
      return;
    }
    if (file.size > 30 * 1024 * 1024) {
      setElementError(Elements.base64ImageError, "图片大小不能超过 30 MB。");
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => setElementError(Elements.base64ImageError, "图片读取失败，请重新选择。");
    reader.onload = () => {
      const dataUri = String(reader.result || "");
      const separator = dataUri.indexOf(",");
      if (separator === -1) {
        setElementError(Elements.base64ImageError, "无法生成图片 Data URI。");
        return;
      }
      Elements.base64ImagePreview.src = dataUri;
      Elements.base64ImageName.textContent = file.name;
      Elements.base64ImagePlain.value = dataUri.slice(separator + 1);
      Elements.base64ImageUri.value = dataUri;
      Elements.base64ImageMeta.textContent = `${formatBytes(file.size)} · ${file.type || "未知格式"}`;
      Elements.base64ImageDropzone.classList.add("hidden");
      Elements.base64ImageResult.classList.remove("hidden");

      const preview = new Image();
      preview.onload = () => {
        Elements.base64ImageMeta.textContent =
          `${preview.naturalWidth} × ${preview.naturalHeight} · ${formatBytes(file.size)} · ${file.type || "未知格式"}`;
      };
      preview.src = dataUri;
    };
    reader.readAsDataURL(file);
  }

  Elements.base64ImageInput.addEventListener("change", (event) => {
    const file = event.target.files?.[0];
    if (file) loadBase64Image(file);
  });

  ["dragenter", "dragover"].forEach((type) => {
    Elements.base64ImageDropzone.addEventListener(type, (event) => {
      event.preventDefault();
      Elements.base64ImageDropzone.classList.add("is-dragging");
    });
  });

  ["dragleave", "drop"].forEach((type) => {
    Elements.base64ImageDropzone.addEventListener(type, (event) => {
      event.preventDefault();
      Elements.base64ImageDropzone.classList.remove("is-dragging");
    });
  });

  Elements.base64ImageDropzone.addEventListener("drop", (event) => {
    const file = event.dataTransfer.files?.[0];
    if (file) loadBase64Image(file);
  });

  Elements.base64ImageChange.addEventListener("click", () => Elements.base64ImageInput.click());
  Elements.base64ImageClear.addEventListener("click", clearBase64Image);
  Elements.base64ImageCopyPlain.addEventListener("click", () => {
    copyValue(Elements.base64ImagePlain.value, "纯 Base64 字符串", Elements.base64ImageCopyPlain);
  });
  Elements.base64ImageCopyUri.addEventListener("click", () => {
    copyValue(Elements.base64ImageUri.value, "Data URI", Elements.base64ImageCopyUri);
  });

  function updateUrlMeta() {
    Elements.urlMeta.textContent = `${Array.from(Elements.urlInput.value).length} 字符`;
  }

  function processUrl(action) {
    const input = Elements.urlInput.value;
    setElementError(Elements.urlError, "");
    Elements.urlOutput.value = "";
    Elements.urlCopy.disabled = true;
    Elements.urlInput.removeAttribute("aria-invalid");
    if (!input.trim()) return;

    try {
      let output = "";
      if (action === "component") output = encodeURIComponent(input);
      if (action === "url") output = encodeURI(input);
      if (action === "decode") {
        try {
          output = decodeURIComponent(input);
        } catch (_error) {
          output = decodeURI(input);
        }
      }
      Elements.urlOutput.value = output;
      Elements.urlCopy.disabled = !output;
    } catch (_error) {
      Elements.urlInput.setAttribute("aria-invalid", "true");
      setElementError(
        Elements.urlError,
        "URL 解码失败：检测到不完整的百分号编码，请检查 % 后是否为两位十六进制字符。"
      );
    }
  }

  document.querySelectorAll("[data-url-action]").forEach((button) => {
    button.addEventListener("click", () => processUrl(button.dataset.urlAction));
  });

  Elements.urlInput.addEventListener("input", () => {
    updateUrlMeta();
    Elements.urlOutput.value = "";
    Elements.urlCopy.disabled = true;
    setElementError(Elements.urlError, "");
    updateQueryTable();
  });

  Elements.urlCopy.addEventListener("click", () => {
    copyValue(Elements.urlOutput.value, "URL 结果", Elements.urlCopy);
  });

  Elements.urlClear.addEventListener("click", () => {
    Elements.urlInput.value = "";
    Elements.urlOutput.value = "";
    Elements.urlCopy.disabled = true;
    setElementError(Elements.urlError, "");
    updateUrlMeta();
    updateQueryTable();
    Elements.urlInput.focus();
  });

  function getQueryString(value) {
    const questionMark = value.indexOf("?");
    if (questionMark === -1) return "";
    return value.slice(questionMark + 1).split("#")[0];
  }

  function updateQueryTable() {
    Elements.urlQueryBody.replaceChildren();
    const query = getQueryString(Elements.urlInput.value.trim());
    if (!query) {
      Elements.urlQueryEmpty.classList.remove("hidden");
      Elements.urlQueryCount.textContent = "0 个参数";
      return;
    }

    try {
      const entries = [...new URLSearchParams(query).entries()];
      Elements.urlQueryCount.textContent = `${entries.length} 个参数`;
      Elements.urlQueryEmpty.classList.toggle("hidden", entries.length > 0);
      entries.forEach(([key, value]) => {
        const row = document.createElement("tr");
        const keyCell = document.createElement("td");
        const valueCell = document.createElement("td");
        const actionCell = document.createElement("td");
        const keyCode = document.createElement("code");
        const valueCode = document.createElement("code");
        const copyButton = document.createElement("button");

        keyCode.textContent = key || "(空键名)";
        valueCode.textContent = value || "(空字符串)";
        keyCell.appendChild(keyCode);
        valueCell.appendChild(valueCode);
        actionCell.className = "text-right";
        copyButton.type = "button";
        copyButton.className = "encode-text-button";
        copyButton.textContent = "复制值";
        copyButton.addEventListener("click", () => copyValue(value, "参数值", copyButton));
        actionCell.appendChild(copyButton);
        row.append(keyCell, valueCell, actionCell);
        Elements.urlQueryBody.appendChild(row);
      });
    } catch (_error) {
      Elements.urlQueryEmpty.classList.remove("hidden");
      Elements.urlQueryCount.textContent = "解析失败";
    }
  }

  updateUrlMeta();
  updateQueryTable();
  setBase64Direction("encode");
})();

