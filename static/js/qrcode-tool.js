(function () {
  "use strict";

  const Elements = {
    generateTab: document.getElementById("qr-generate-tab"),
    scanTab: document.getElementById("qr-scan-tab"),
    generatePanel: document.getElementById("qr-generate-panel"),
    scanPanel: document.getElementById("qr-scan-panel"),
    content: document.getElementById("qr-content"),
    contentMeta: document.getElementById("qr-content-meta"),
    contentError: document.getElementById("qr-content-error"),
    loadExample: document.getElementById("qr-load-example"),
    clearContent: document.getElementById("qr-clear-content"),
    sizeButtons: document.querySelectorAll("[data-qr-size]"),
    foreground: document.getElementById("qr-foreground"),
    background: document.getElementById("qr-background"),
    foregroundValue: document.getElementById("qr-foreground-value"),
    backgroundValue: document.getElementById("qr-background-value"),
    levelButtons: document.querySelectorAll("[data-qr-level]"),
    generateStatus: document.getElementById("qr-generate-status"),
    generateStatusLabel: document.getElementById("qr-generate-status-label"),
    codeContainer: document.getElementById("qr-code-container"),
    previewEmpty: document.getElementById("qr-preview-empty"),
    previewSize: document.getElementById("qr-preview-size"),
    download: document.getElementById("qr-download"),
    scanStatus: document.getElementById("qr-scan-status"),
    scanDot: document.getElementById("qr-scan-dot"),
    scanLabel: document.getElementById("qr-scan-label"),
    imageDropzone: document.getElementById("qr-image-dropzone"),
    imageInput: document.getElementById("qr-image-input"),
    uploadState: document.getElementById("qr-upload-state"),
    imagePreviewWrap: document.getElementById("qr-image-preview-wrap"),
    imagePreview: document.getElementById("qr-image-preview"),
    imageMeta: document.getElementById("qr-image-meta"),
    imageChange: document.getElementById("qr-image-change"),
    imageClear: document.getElementById("qr-image-clear"),
    pasteImage: document.getElementById("qr-paste-image"),
    scanError: document.getElementById("qr-scan-error"),
    resultBadge: document.getElementById("qr-result-badge"),
    resultEmpty: document.getElementById("qr-result-empty"),
    resultContent: document.getElementById("qr-result-content"),
    decodedText: document.getElementById("qr-decoded-text"),
    copyResult: document.getElementById("qr-copy-result"),
    openLink: document.getElementById("qr-open-link"),
  };

  const State = {
    activeTab: "generate",
    size: 300,
    foreground: "#111827",
    background: "#FFFFFF",
    correctLevel: "Q",
    renderTimer: null,
    imageUrl: null,
    decodedValue: "",
    decodeJobId: 0,
  };

  function setTab(tab) {
    State.activeTab = tab;
    const generate = tab === "generate";
    Elements.generateTab.classList.toggle("is-active", generate);
    Elements.scanTab.classList.toggle("is-active", !generate);
    Elements.generateTab.setAttribute("aria-selected", String(generate));
    Elements.scanTab.setAttribute("aria-selected", String(!generate));
    Elements.generatePanel.classList.toggle("hidden", !generate);
    Elements.scanPanel.classList.toggle("hidden", generate);
  }

  Elements.generateTab.addEventListener("click", () => setTab("generate"));
  Elements.scanTab.addEventListener("click", () => setTab("scan"));

  function setGenerateStatus(type, label) {
    Elements.generateStatus.classList.remove("is-empty", "is-valid", "is-error");
    Elements.generateStatus.classList.add(`is-${type}`);
    Elements.generateStatusLabel.textContent = label;
  }

  function setGenerateError(message = "") {
    Elements.contentError.textContent = message;
  }

  function updateContentMeta() {
    const value = Elements.content.value;
    Elements.contentMeta.textContent = `${Array.from(value).length} 字符`;
  }

  function clearQrPreview() {
    Elements.codeContainer.replaceChildren();
    Elements.codeContainer.classList.remove("is-ready");
    Elements.previewEmpty.classList.remove("hidden");
    Elements.download.disabled = true;
  }

  function relativeLuminance(hex) {
    const raw = hex.replace("#", "");
    const channels = [0, 2, 4].map((index) => parseInt(raw.slice(index, index + 2), 16) / 255);
    const [r, g, b] = channels.map((value) =>
      value <= 0.04045 ? value / 12.92 : Math.pow((value + 0.055) / 1.055, 2.4)
    );
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  function colorContrast(first, second) {
    const l1 = relativeLuminance(first);
    const l2 = relativeLuminance(second);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  }

  function renderQrCode() {
    window.clearTimeout(State.renderTimer);
    updateContentMeta();
    setGenerateError("");
    const content = Elements.content.value;

    if (!content) {
      clearQrPreview();
      setGenerateStatus("empty", "等待输入");
      return;
    }
    if (!window.QRCode) {
      clearQrPreview();
      setGenerateStatus("error", "生成库加载失败");
      setGenerateError("QRCode.js 加载失败，请检查网络连接后刷新页面。");
      return;
    }
    if (Elements.foreground.value.toLowerCase() === Elements.background.value.toLowerCase()) {
      clearQrPreview();
      setGenerateStatus("error", "颜色对比不足");
      setGenerateError("前景色与背景色不能相同，否则二维码无法识别。");
      return;
    }
    if (colorContrast(Elements.foreground.value, Elements.background.value) < 1.5) {
      clearQrPreview();
      setGenerateStatus("error", "颜色对比不足");
      setGenerateError("前景色与背景色对比度过低，请选择差异更明显的颜色。");
      return;
    }

    try {
      Elements.codeContainer.replaceChildren();
      new window.QRCode(Elements.codeContainer, {
        text: content,
        width: State.size,
        height: State.size,
        colorDark: Elements.foreground.value,
        colorLight: Elements.background.value,
        correctLevel: window.QRCode.CorrectLevel[State.correctLevel],
      });
      Elements.codeContainer.classList.add("is-ready");
      Elements.previewEmpty.classList.add("hidden");
      Elements.previewSize.textContent = `${State.size} × ${State.size}`;
      Elements.download.disabled = false;
      setGenerateStatus("valid", /^https?:\/\//i.test(content.trim()) ? "网址已生成" : "文本已生成");
    } catch (error) {
      clearQrPreview();
      setGenerateStatus("error", "生成失败");
      setGenerateError(
        `二维码生成失败：${error instanceof Error ? error.message : "内容可能过长或参数无效"}`
      );
    }
  }

  function scheduleQrRender() {
    updateContentMeta();
    setGenerateStatus("empty", "正在生成");
    window.clearTimeout(State.renderTimer);
    State.renderTimer = window.setTimeout(renderQrCode, 120);
  }

  Elements.content.addEventListener("input", scheduleQrRender);

  Elements.loadExample.addEventListener("click", () => {
    const sample = `${window.location.origin}/`;
    Elements.content.value = sample;
    renderQrCode();
    window.DevToolBox.showToast("已填入当前站点地址");
  });

  Elements.clearContent.addEventListener("click", () => {
    Elements.content.value = "";
    updateContentMeta();
    clearQrPreview();
    setGenerateError("");
    setGenerateStatus("empty", "等待输入");
    Elements.content.focus();
  });

  Elements.sizeButtons.forEach((button) => {
    button.addEventListener("click", () => {
      State.size = Number(button.dataset.qrSize);
      Elements.sizeButtons.forEach((item) => {
        item.classList.toggle("is-active", item === button);
      });
      renderQrCode();
    });
  });

  Elements.levelButtons.forEach((button) => {
    button.addEventListener("click", () => {
      State.correctLevel = button.dataset.qrLevel;
      Elements.levelButtons.forEach((item) => {
        item.classList.toggle("is-active", item === button);
      });
      renderQrCode();
    });
  });

  Elements.foreground.addEventListener("input", () => {
    State.foreground = Elements.foreground.value;
    Elements.foregroundValue.textContent = State.foreground.toUpperCase();
    renderQrCode();
  });

  Elements.background.addEventListener("input", () => {
    State.background = Elements.background.value;
    Elements.backgroundValue.textContent = State.background.toUpperCase();
    renderQrCode();
  });

  Elements.download.addEventListener("click", () => {
    const sourceCanvas = Elements.codeContainer.querySelector("canvas");
    if (!sourceCanvas) {
      window.DevToolBox.showToast("当前没有可下载的二维码", "error");
      return;
    }

    const output = document.createElement("canvas");
    output.width = State.size;
    output.height = State.size;
    const context = output.getContext("2d");
    context.fillStyle = Elements.background.value;
    context.fillRect(0, 0, output.width, output.height);
    const margin = Math.round(State.size * 0.075);
    context.imageSmoothingEnabled = false;
    context.drawImage(
      sourceCanvas,
      margin,
      margin,
      State.size - margin * 2,
      State.size - margin * 2
    );

    output.toBlob((blob) => {
      if (!blob) {
        window.DevToolBox.showToast("二维码图片导出失败", "error");
        return;
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
      link.href = url;
      link.download = `devtoolbox-qrcode-${stamp}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.DevToolBox.showToast("二维码 PNG 已下载");
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, "image/png");
  });

  function setScanStatus(type, label) {
    Elements.scanDot.className = "h-1.5 w-1.5 rounded-full";
    Elements.scanDot.classList.add(
      type === "success" ? "bg-emerald-500" :
      type === "error" ? "bg-rose-500" :
      type === "loading" ? "bg-cyan-500" :
      "bg-ink-300"
    );
    Elements.scanLabel.textContent = label;
  }

  function setScanError(message = "") {
    Elements.scanError.textContent = message;
    Elements.scanError.classList.toggle("hidden", !message);
  }

  function resetResult() {
    State.decodedValue = "";
    Elements.decodedText.textContent = "";
    Elements.resultContent.classList.add("hidden");
    Elements.resultEmpty.classList.remove("hidden");
    Elements.resultBadge.className = "qr-result-badge";
    Elements.resultBadge.textContent = "尚未识别";
    Elements.openLink.classList.add("hidden");
    Elements.openLink.removeAttribute("href");
    Elements.copyResult.classList.remove("is-copied");
  }

  function showScanError(message) {
    setScanError(message);
    setScanStatus("error", "识别失败");
    Elements.resultBadge.className = "qr-result-badge is-error";
    Elements.resultBadge.textContent = "识别失败";
  }

  function updateOpenLink(value) {
    const cleanValue = value.replace(/^\uFEFF/, "").trim();
    const isHttpUrl = /^https?:\/\/\S+/i.test(cleanValue);
    if (isHttpUrl) {
      Elements.openLink.href = cleanValue;
      Elements.openLink.classList.remove("hidden");
    } else {
      Elements.openLink.removeAttribute("href");
      Elements.openLink.classList.add("hidden");
    }
  }

  function showDecodedResult(value) {
    const cleanValue = value.replace(/^\uFEFF/, "");
    State.decodedValue = cleanValue;
    setScanError("");
    Elements.decodedText.textContent = cleanValue || "(空内容)";
    Elements.resultEmpty.classList.add("hidden");
    Elements.resultContent.classList.remove("hidden");
    Elements.resultBadge.className = "qr-result-badge is-success";
    Elements.resultBadge.textContent = "识别成功";
    Elements.copyResult.classList.remove("is-copied");
    updateOpenLink(cleanValue);
    setScanStatus("success", "已成功识别二维码");
  }

  function loadPreviewImage(file) {
    if (State.imageUrl) URL.revokeObjectURL(State.imageUrl);
    State.imageUrl = URL.createObjectURL(file);
    Elements.imagePreview.src = State.imageUrl;
  }

  async function decodeImage(file) {
    if (!file || !file.type.startsWith("image/")) {
      showScanError("请选择有效的图片文件。");
      return;
    }
    if (file.size > 30 * 1024 * 1024) {
      showScanError("图片大小不能超过 30 MB。");
      return;
    }
    if (!window.jsQR) {
      showScanError("jsQR 识别库加载失败，请检查网络连接后刷新页面。");
      return;
    }

    setTab("scan");
    const jobId = ++State.decodeJobId;
    resetResult();
    setScanError("");
    setScanStatus("loading", "正在读取并识别图片…");
    loadPreviewImage(file);
    Elements.imageDropzone.classList.add("hidden");
    Elements.imagePreviewWrap.classList.remove("hidden");
    Elements.imageMeta.textContent = `${file.name || "剪贴板图片"} · ${(file.size / 1024).toFixed(1)} KB`;

    try {
      await Elements.imagePreview.decode();
      if (jobId !== State.decodeJobId) return;

      const naturalWidth = Elements.imagePreview.naturalWidth;
      const naturalHeight = Elements.imagePreview.naturalHeight;
      Elements.imageMeta.textContent =
        `${naturalWidth} × ${naturalHeight} · ${(file.size / 1024).toFixed(1)} KB`;

      const maxSide = 4096;
      const scale = Math.min(1, maxSide / Math.max(naturalWidth, naturalHeight));
      const width = Math.max(1, Math.round(naturalWidth * scale));
      const height = Math.max(1, Math.round(naturalHeight * scale));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      context.drawImage(Elements.imagePreview, 0, 0, width, height);
      const imageData = context.getImageData(0, 0, width, height);
      const result = window.jsQR(imageData.data, width, height, {
        inversionAttempts: "attemptBoth",
      });
      if (jobId !== State.decodeJobId) return;

      if (!result || !result.data) {
        showScanError("未在图片中检测到可识别的二维码，请放大二维码区域后重试。");
        return;
      }
      showDecodedResult(result.data);
    } catch (_error) {
      if (jobId !== State.decodeJobId) return;
      showScanError("图片读取失败，文件可能已损坏或格式不受支持。");
    }
  }

  Elements.imageInput.addEventListener("change", (event) => {
    const file = event.target.files?.[0];
    if (file) decodeImage(file);
    event.target.value = "";
  });

  ["dragenter", "dragover"].forEach((type) => {
    Elements.imageDropzone.addEventListener(type, (event) => {
      event.preventDefault();
      Elements.imageDropzone.classList.add("is-dragging");
    });
  });

  ["dragleave", "drop"].forEach((type) => {
    Elements.imageDropzone.addEventListener(type, (event) => {
      event.preventDefault();
      Elements.imageDropzone.classList.remove("is-dragging");
    });
  });

  Elements.imageDropzone.addEventListener("drop", (event) => {
    const file = event.dataTransfer.files?.[0];
    if (file) decodeImage(file);
  });

  Elements.imageChange.addEventListener("click", () => Elements.imageInput.click());

  Elements.imageClear.addEventListener("click", () => {
    State.decodeJobId += 1;
    if (State.imageUrl) {
      URL.revokeObjectURL(State.imageUrl);
      State.imageUrl = null;
    }
    Elements.imagePreview.removeAttribute("src");
    Elements.imagePreviewWrap.classList.add("hidden");
    Elements.imageDropzone.classList.remove("hidden");
    Elements.imageInput.value = "";
    resetResult();
    setScanError("");
    setScanStatus("idle", "等待导入图片");
  });

  Elements.copyResult.addEventListener("click", async () => {
    if (!State.decodedValue) return;
    const copied = await window.DevToolBox.copyText(State.decodedValue);
    if (!copied) {
      window.DevToolBox.showToast("复制失败，请手动选择内容", "error");
      return;
    }
    Elements.copyResult.classList.add("is-copied");
    window.DevToolBox.showToast("二维码内容已复制");
    window.setTimeout(() => Elements.copyResult.classList.remove("is-copied"), 1400);
  });

  Elements.pasteImage.addEventListener("click", async () => {
    if (!navigator.clipboard?.read) {
      window.DevToolBox.showToast("请直接在页面按 Ctrl+V / Cmd+V 粘贴截图", "info");
      return;
    }
    try {
      const items = await navigator.clipboard.read();
      for (const item of items) {
        const imageType = item.types.find((type) => type.startsWith("image/"));
        if (!imageType) continue;
        const blob = await item.getType(imageType);
        const extension = imageType.split("/")[1] || "png";
        await decodeImage(
          new File([blob], `clipboard-image.${extension}`, { type: imageType })
        );
        return;
      }
      window.DevToolBox.showToast("剪贴板中没有图片", "info");
    } catch (_error) {
      window.DevToolBox.showToast("请直接在页面按 Ctrl+V / Cmd+V 粘贴截图", "info");
    }
  });

  document.addEventListener("paste", (event) => {
    const imageItem = [...(event.clipboardData?.items || [])].find((item) =>
      item.type.startsWith("image/")
    );
    if (!imageItem) return;
    const file = imageItem.getAsFile();
    if (!file) return;
    event.preventDefault();
    setTab("scan");
    decodeImage(file);
  });

  Elements.foregroundValue.textContent = Elements.foreground.value.toUpperCase();
  Elements.backgroundValue.textContent = Elements.background.value.toUpperCase();
  Elements.content.value = `${window.location.origin}/`;
  renderQrCode();
})();

