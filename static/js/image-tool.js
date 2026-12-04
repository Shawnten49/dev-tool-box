(function () {
  "use strict";

  if (typeof Cropper === "undefined") {
    window.DevToolBox.showToast("图片裁剪组件加载失败，请检查网络连接", "error");
    return;
  }

  const Elements = {
    input: document.getElementById("image-input"),
    uploadStage: document.getElementById("upload-stage"),
    editor: document.getElementById("editor"),
    dropZone: document.getElementById("drop-zone"),
    image: document.getElementById("source-image"),
    fileName: document.getElementById("file-name"),
    fileMeta: document.getElementById("file-meta"),
    changeImage: document.getElementById("change-image"),
    outputWidth: document.getElementById("output-width"),
    outputHeight: document.getElementById("output-height"),
    lockRatio: document.getElementById("lock-ratio"),
    format: document.getElementById("output-format"),
    quality: document.getElementById("quality"),
    qualityValue: document.getElementById("quality-value"),
    qualityStatus: document.getElementById("quality-status"),
    preview: document.getElementById("preview-image"),
    previewLoading: document.getElementById("preview-loading"),
    previewDimensions: document.getElementById("preview-dimensions"),
    estimatedSize: document.getElementById("estimated-size"),
    download: document.getElementById("download-image"),
  };

  const State = {
    cropper: null,
    objectUrl: null,
    previewUrl: null,
    file: null,
    imageWidth: 0,
    imageHeight: 0,
    aspectRatio: 1,
    scaleX: 1,
    scaleY: 1,
    previewBlob: null,
    renderTimer: null,
    renderId: 0,
    lastQualityRenderAt: 0,
    qualityNoticeMime: null,
  };

  const MAX_FILE_SIZE = 30 * 1024 * 1024;
  const SUPPORTED_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"]);
  const PNG_LOSSY_HINT = "PNG 为无损格式，需转为 JPG/WEBP 才能压缩体积";

  function formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes < 0) return "—";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  function loadImage(file) {
    const type = file.type || "";
    if (!SUPPORTED_TYPES.has(type) && !/\.(jpe?g|png|webp|gif|avif)$/i.test(file.name)) {
      window.DevToolBox.showToast("请选择 JPG、PNG、WEBP、GIF 或 AVIF 图片", "error");
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      window.DevToolBox.showToast("图片大小不能超过 30 MB", "error");
      return;
    }

    if (State.cropper) State.cropper.destroy();
    if (State.objectUrl) URL.revokeObjectURL(State.objectUrl);
    if (State.previewUrl) URL.revokeObjectURL(State.previewUrl);

    Object.assign(State, {
      file,
      objectUrl: URL.createObjectURL(file),
      previewUrl: null,
      previewBlob: null,
      aspectRatio: 1,
      scaleX: 1,
      scaleY: 1,
    });

    Elements.image.src = State.objectUrl;
    Elements.fileName.textContent = file.name;
    Elements.uploadStage.classList.add("hidden");
    Elements.editor.classList.remove("hidden");
    Elements.preview.removeAttribute("src");
    Elements.previewDimensions.textContent = "— × —";
    Elements.estimatedSize.textContent = "—";
    Elements.download.disabled = true;
    State.qualityNoticeMime = null;
    updateQualityState();
    document.querySelectorAll(".ratio-btn").forEach((button) => {
      button.classList.toggle("is-active", button.dataset.ratio === "NaN");
    });

    Elements.image.onload = () => {
      State.imageWidth = Elements.image.naturalWidth;
      State.imageHeight = Elements.image.naturalHeight;
      State.aspectRatio = State.imageWidth / State.imageHeight;

      Elements.fileMeta.textContent = `${State.imageWidth} × ${State.imageHeight} · ${formatBytes(file.size)}`;
      initializeCropper();
    };
  }

  function initializeCropper() {
    if (State.cropper) State.cropper.destroy();

    State.cropper = new Cropper(Elements.image, {
      viewMode: 1,
      dragMode: "move",
      autoCropArea: 0.86,
      responsive: true,
      restore: false,
      guides: true,
      center: true,
      highlight: false,
      background: false,
      modal: true,
      rotatable: true,
      scalable: true,
      ready() {
        syncOutputSizeFromCrop(true);
        scheduleRender(40);
      },
      crop() {
        syncOutputSizeFromCrop(false);
        scheduleRender(120);
      },
      zoom() {
        syncOutputSizeFromCrop(false);
        scheduleRender(120);
      },
    });
  }

  function getCropSize() {
    if (!State.cropper) return { width: State.imageWidth, height: State.imageHeight };
    const data = State.cropper.getData(true);
    return {
      width: Math.max(1, Math.round(data.width)),
      height: Math.max(1, Math.round(data.height)),
    };
  }

  function syncOutputSizeFromCrop(resetTo100) {
    if (!State.cropper) return;
    const size = getCropSize();
    if (resetTo100) {
      Elements.outputWidth.value = String(size.width);
      Elements.outputHeight.value = String(size.height);
      markScaleButton(1);
      return;
    }

    if (Elements.lockRatio.checked) {
      const currentWidth = Math.max(1, Number(Elements.outputWidth.value) || size.width);
      const ratio = size.width / size.height;
      Elements.outputHeight.value = String(Math.max(1, Math.round(currentWidth / ratio)));
    }
  }

  function scheduleRender(delay = 120) {
    window.clearTimeout(State.renderTimer);
    State.renderTimer = window.setTimeout(renderPreview, delay);
  }

  function resolveOutputMime() {
    if (Elements.format.value !== "original") return Elements.format.value;
    if (["image/jpeg", "image/png", "image/webp"].includes(State.file?.type)) {
      return State.file.type;
    }
    return "image/png";
  }

  function supportsQualityCompression(mime) {
    return mime === "image/jpeg" || mime === "image/webp";
  }

  function extensionForMime(mime) {
    if (mime === "image/jpeg") return "jpg";
    if (mime === "image/webp") return "webp";
    return "png";
  }

  function canvasToBlob(canvas, mime, quality) {
    return new Promise((resolve, reject) => {
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error("Canvas export failed"))),
        mime,
        quality
      );
    });
  }

  async function renderPreview() {
    if (!State.cropper || !State.file) return;

    const requestId = ++State.renderId;
    const width = Math.max(1, Math.min(12000, Math.round(Number(Elements.outputWidth.value) || 1)));
    const height = Math.max(1, Math.min(12000, Math.round(Number(Elements.outputHeight.value) || 1)));
    const mime = resolveOutputMime();
    const quality = supportsQualityCompression(mime)
      ? Number(Elements.quality.value) / 100
      : undefined;

    Elements.previewLoading.classList.remove("hidden");
    Elements.previewLoading.classList.add("flex");

    try {
      const cropData = State.cropper.getData(true);
      const transforms = State.cropper.getImageData();
      const croppedCanvas = State.cropper.getCroppedCanvas({
        width: Math.max(1, Math.round(cropData.width)),
        height: Math.max(1, Math.round(cropData.height)),
        fillColor: mime === "image/jpeg" ? "#ffffff" : "transparent",
        imageSmoothingEnabled: true,
        imageSmoothingQuality: "high",
      });

      if (!croppedCanvas) throw new Error("Unable to create crop canvas");

      const outputCanvas = document.createElement("canvas");
      outputCanvas.width = width;
      outputCanvas.height = height;
      const context = outputCanvas.getContext("2d", { alpha: mime !== "image/jpeg" });

      if (mime === "image/jpeg") {
        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, width, height);
      }

      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = "high";
      context.drawImage(croppedCanvas, 0, 0, width, height);

      const blob = await canvasToBlob(outputCanvas, mime, quality);
      if (requestId !== State.renderId) return;

      if (State.previewUrl) URL.revokeObjectURL(State.previewUrl);
      State.previewBlob = blob;
      State.previewUrl = URL.createObjectURL(blob);
      Elements.preview.src = State.previewUrl;
      Elements.previewDimensions.textContent = `${width} × ${height}`;
      Elements.estimatedSize.textContent = formatBytes(blob.size);
      Elements.download.disabled = false;

      // Keep these values available for browsers that optimize transparent formats differently.
      Elements.preview.dataset.imageWidth = String(transforms.naturalWidth);
    } catch (error) {
      console.error(error);
      if (requestId === State.renderId) {
        Elements.estimatedSize.textContent = "生成失败";
        Elements.download.disabled = true;
        window.DevToolBox.showToast("预览生成失败，请尝试较小尺寸", "error");
      }
    } finally {
      if (requestId === State.renderId) {
        Elements.previewLoading.classList.add("hidden");
        Elements.previewLoading.classList.remove("flex");
      }
    }
  }

  function updateQualityState({ notify = false } = {}) {
    const value = Number(Elements.quality.value);
    const percentage = ((value - 10) / 90) * 100;
    const mime = resolveOutputMime();
    const isCompressible = supportsQualityCompression(mime);

    Elements.quality.style.background = `linear-gradient(to right, #12151c 0%, #12151c ${percentage}%, #e7e7e9 ${percentage}%, #e7e7e9 100%)`;
    Elements.qualityValue.textContent = isCompressible ? `${value}%` : "不生效";
    Elements.quality.setAttribute(
      "aria-valuetext",
      isCompressible ? `${value}%` : "当前输出格式不支持画质压缩"
    );
    Elements.qualityStatus.classList.toggle("is-warning", !isCompressible);

    if (isCompressible) {
      Elements.qualityStatus.textContent = "当前为有损格式，调整画质会实时影响文件大小";
      State.qualityNoticeMime = null;
    } else {
      Elements.qualityStatus.textContent = PNG_LOSSY_HINT;
      if (notify && State.qualityNoticeMime !== mime) {
        window.DevToolBox.showToast(PNG_LOSSY_HINT, "info");
        State.qualityNoticeMime = mime;
      }
    }
  }

  function scheduleQualityRender() {
    const now = performance.now();
    const minimumInterval = 120;
    const elapsed = now - State.lastQualityRenderAt;
    window.clearTimeout(State.renderTimer);

    if (elapsed >= minimumInterval) {
      State.lastQualityRenderAt = now;
      renderPreview();
      return;
    }

    State.renderTimer = window.setTimeout(() => {
      State.lastQualityRenderAt = performance.now();
      renderPreview();
    }, minimumInterval - elapsed);
  }

  function markScaleButton(scale) {
    document.querySelectorAll("[data-scale]").forEach((button) => {
      button.classList.toggle("is-active", Number(button.dataset.scale) === scale);
    });
  }

  function applyScale(scale) {
    if (!State.cropper) return;
    const size = getCropSize();
    Elements.outputWidth.value = String(Math.max(1, Math.round(size.width * scale)));
    Elements.outputHeight.value = String(Math.max(1, Math.round(size.height * scale)));
    markScaleButton(scale);
    scheduleRender(20);
  }

  Elements.input.addEventListener("change", (event) => {
    const file = event.target.files?.[0];
    if (file) loadImage(file);
    event.target.value = "";
  });

  Elements.changeImage.addEventListener("click", () => Elements.input.click());

  ["dragenter", "dragover"].forEach((eventName) => {
    Elements.dropZone.addEventListener(eventName, (event) => {
      event.preventDefault();
      event.stopPropagation();
      Elements.dropZone.classList.add("is-dragging");
    });
  });

  ["dragleave", "drop"].forEach((eventName) => {
    Elements.dropZone.addEventListener(eventName, (event) => {
      event.preventDefault();
      event.stopPropagation();
      Elements.dropZone.classList.remove("is-dragging");
    });
  });

  Elements.dropZone.addEventListener("drop", (event) => {
    const file = event.dataTransfer.files?.[0];
    if (file) loadImage(file);
  });

  document.querySelectorAll("[data-ratio]").forEach((button) => {
    button.addEventListener("click", () => {
      if (!State.cropper) return;
      document.querySelectorAll("[data-ratio]").forEach((item) => item.classList.remove("is-active"));
      button.classList.add("is-active");
      const ratio = Number(button.dataset.ratio);
      State.cropper.setAspectRatio(Number.isNaN(ratio) ? NaN : ratio);
    });
  });

  document.getElementById("rotate-left").addEventListener("click", () => {
    State.cropper?.rotate(-90);
  });
  document.getElementById("rotate-right").addEventListener("click", () => {
    State.cropper?.rotate(90);
  });
  document.getElementById("flip-horizontal").addEventListener("click", () => {
    if (!State.cropper) return;
    State.scaleX *= -1;
    State.cropper.scaleX(State.scaleX);
  });
  document.getElementById("flip-vertical").addEventListener("click", () => {
    if (!State.cropper) return;
    State.scaleY *= -1;
    State.cropper.scaleY(State.scaleY);
  });

  document.getElementById("reset-crop").addEventListener("click", () => {
    if (!State.cropper) return;
    State.scaleX = 1;
    State.scaleY = 1;
    State.cropper.reset();
    State.cropper.setAspectRatio(1);
    document.querySelectorAll("[data-ratio]").forEach((item) => {
      item.classList.toggle("is-active", item.dataset.ratio === "NaN");
    });
    syncOutputSizeFromCrop(true);
    scheduleRender(30);
    window.DevToolBox.showToast("已重置所有编辑");
  });

  Elements.outputWidth.addEventListener("input", () => {
    if (!State.cropper) return;
    const width = Math.max(1, Number(Elements.outputWidth.value) || 1);
    if (Elements.lockRatio.checked) {
      const cropSize = getCropSize();
      Elements.outputHeight.value = String(Math.max(1, Math.round(width * (cropSize.height / cropSize.width))));
    }
    markScaleButton(null);
    scheduleRender(180);
  });

  Elements.outputHeight.addEventListener("input", () => {
    if (!State.cropper) return;
    const height = Math.max(1, Number(Elements.outputHeight.value) || 1);
    if (Elements.lockRatio.checked) {
      const cropSize = getCropSize();
      Elements.outputWidth.value = String(Math.max(1, Math.round(height * (cropSize.width / cropSize.height))));
    }
    markScaleButton(null);
    scheduleRender(180);
  });

  Elements.lockRatio.addEventListener("change", () => {
    if (Elements.lockRatio.checked && State.cropper) {
      const cropSize = getCropSize();
      Elements.outputHeight.value = String(
        Math.max(1, Math.round((Number(Elements.outputWidth.value) || cropSize.width) * (cropSize.height / cropSize.width)))
      );
      scheduleRender(30);
    }
  });

  document.querySelectorAll("[data-scale]").forEach((button) => {
    button.addEventListener("click", () => applyScale(Number(button.dataset.scale)));
  });

  Elements.format.addEventListener("change", () => {
    updateQualityState();
    scheduleRender(30);
  });

  Elements.quality.addEventListener("input", () => {
    updateQualityState({ notify: true });
    scheduleQualityRender();
  });

  Elements.download.addEventListener("click", () => {
    if (!State.previewBlob) return;
    const mime = resolveOutputMime();
    const baseName = (State.file?.name || "image").replace(/\.[^.]+$/, "");
    const link = document.createElement("a");
    link.href = State.previewUrl;
    link.download = `${baseName}-devtoolbox.${extensionForMime(mime)}`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.DevToolBox.showToast("图片已下载");
  });

  updateQualityState();
})();

