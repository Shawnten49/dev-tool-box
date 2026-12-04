(function () {
  "use strict";

  const Elements = {
    picker: document.getElementById("color-picker"),
    pickerSwatch: document.querySelector("#color-picker + span"),
    alpha: document.getElementById("color-alpha"),
    alphaValue: document.getElementById("color-alpha-value"),
    preview: document.getElementById("color-preview"),
    previewValue: document.getElementById("color-preview-value"),
    previewText: document.getElementById("color-preview-text"),
    contrastNote: document.getElementById("color-contrast-note"),
    status: document.getElementById("color-status"),
    hex: document.getElementById("color-hex"),
    rgb: document.getElementById("color-rgb"),
    hsl: document.getElementById("color-hsl"),
    error: document.getElementById("color-error"),
    tailwind: document.getElementById("color-tailwind"),
    tailwindSwatch: document.getElementById("tailwind-swatch"),
    gradientTypeButtons: document.querySelectorAll("[data-gradient-type]"),
    gradientPreview: document.getElementById("gradient-preview"),
    gradientCss: document.getElementById("gradient-css"),
    gradientCopyCss: document.getElementById("gradient-copy-css"),
    gradientStartText: document.getElementById("gradient-start-text"),
    gradientStartColor: document.getElementById("gradient-start-color"),
    gradientEndText: document.getElementById("gradient-end-text"),
    gradientEndColor: document.getElementById("gradient-end-color"),
    gradientMidEnabled: document.getElementById("gradient-mid-enabled"),
    gradientMidControls: document.getElementById("gradient-mid-controls"),
    gradientMidText: document.getElementById("gradient-mid-text"),
    gradientMidColor: document.getElementById("gradient-mid-color"),
    gradientAngle: document.getElementById("gradient-angle"),
    gradientAngleValue: document.getElementById("gradient-angle-value"),
    gradientAngleNote: document.getElementById("gradient-angle-note"),
    gradientError: document.getElementById("gradient-error"),
    gradientPresets: document.getElementById("gradient-presets"),
  };

  const ColorState = {
    r: 102,
    g: 126,
    b: 234,
    a: 1,
  };

  const GradientState = {
    type: "linear",
    angle: 135,
    start: "#667EEA",
    end: "#764BA2",
    mid: "#F472B6",
    midEnabled: false,
  };

  const SHADES = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
  const TAILWIND_PALETTE = {
    slate: ["f8fafc", "f1f5f9", "e2e8f0", "cbd5e1", "94a3b8", "64748b", "475569", "334155", "1e293b", "0f172a", "020617"],
    gray: ["f9fafb", "f3f4f6", "e5e7eb", "d1d5db", "9ca3af", "6b7280", "4b5563", "374151", "1f2937", "111827", "030712"],
    zinc: ["fafafa", "f4f4f5", "e4e4e7", "d4d4d8", "a1a1aa", "71717a", "52525b", "3f3f46", "27272a", "18181b", "09090b"],
    neutral: ["fafafa", "f5f5f5", "e5e5e5", "d4d4d4", "a3a3a3", "737373", "525252", "404040", "262626", "171717", "0a0a0a"],
    stone: ["fafaf9", "f5f5f4", "e7e5e4", "d6d3d1", "a8a29e", "78716c", "57534e", "44403c", "292524", "1c1917", "0c0a09"],
    red: ["fef2f2", "fee2e2", "fecaca", "fca5a5", "f87171", "ef4444", "dc2626", "b91c1c", "991b1b", "7f1d1d", "450a0a"],
    orange: ["fff7ed", "ffedd5", "fed7aa", "fdba74", "fb923c", "f97316", "ea580c", "c2410c", "9a3412", "7c2d12", "431407"],
    amber: ["fffbeb", "fef3c7", "fde68a", "fcd34d", "fbbf24", "f59e0b", "d97706", "b45309", "92400e", "78350f", "451a03"],
    yellow: ["fefce8", "fef9c3", "fef08a", "fde047", "facc15", "eab308", "ca8a04", "a16207", "854d0e", "713f12", "422006"],
    lime: ["f7fee7", "ecfccb", "d9f99d", "bef264", "a3e635", "84cc16", "65a30d", "4d7c0f", "3f6212", "365314", "1a2e05"],
    green: ["f0fdf4", "dcfce7", "bbf7d0", "86efac", "4ade80", "22c55e", "16a34a", "15803d", "166534", "14532d", "052e16"],
    emerald: ["ecfdf5", "d1fae5", "a7f3d0", "6ee7b7", "34d399", "10b981", "059669", "047857", "065f46", "064e3b", "022c22"],
    teal: ["f0fdfa", "ccfbf1", "99f6e4", "5eead4", "2dd4bf", "14b8a6", "0d9488", "0f766e", "115e59", "134e4a", "042f2e"],
    cyan: ["ecfeff", "cffafe", "a5f3fc", "67e8f9", "22d3ee", "06b6d4", "0891b2", "0e7490", "155e75", "164e63", "083344"],
    sky: ["f0f9ff", "e0f2fe", "bae6fd", "7dd3fc", "38bdf8", "0ea5e9", "0284c7", "0369a1", "075985", "0c4a6e", "082f49"],
    blue: ["eff6ff", "dbeafe", "bfdbfe", "93c5fd", "60a5fa", "3b82f6", "2563eb", "1d4ed8", "1e40af", "1e3a8a", "172554"],
    indigo: ["eef2ff", "e0e7ff", "c7d2fe", "a5b4fc", "818cf8", "6366f1", "4f46e5", "4338ca", "3730a3", "312e81", "1e1b4b"],
    violet: ["f5f3ff", "ede9fe", "ddd6fe", "c4b5fd", "a78bfa", "8b5cf6", "7c3aed", "6d28d9", "5b21b6", "4c1d95", "2e1065"],
    purple: ["faf5ff", "f3e8ff", "e9d5ff", "d8b4fe", "c084fc", "a855f7", "9333ea", "7e22ce", "6b21a8", "581c87", "3b0764"],
    fuchsia: ["fdf4ff", "fae8ff", "f5d0fe", "f0abfc", "e879f9", "d946ef", "c026d3", "a21caf", "86198f", "701a75", "4a044e"],
    pink: ["fdf2f8", "fce7f3", "fbcfe8", "f9a8d4", "f472b6", "ec4899", "db2777", "be185d", "9d174d", "831843", "500724"],
    rose: ["fff1f2", "ffe4e6", "fecdd3", "fda4af", "fb7185", "f43f5e", "e11d48", "be123c", "9f1239", "881337", "4c0519"],
  };

  const TAILWIND_ENTRIES = Object.entries(TAILWIND_PALETTE).flatMap(([name, values]) =>
    values.map((hex, index) => ({
      name,
      shade: SHADES[index],
      hex: `#${hex.toUpperCase()}`,
      rgb: hexToRgb(`#${hex}`),
    }))
  );

  const GRADIENT_PRESETS = [
    { name: "Twilight", start: "#667EEA", end: "#764BA2", angle: 135 },
    { name: "Sunset", start: "#FF9966", end: "#FF5E62", angle: 120 },
    { name: "Ocean", start: "#2193B0", end: "#6DD5ED", angle: 135 },
    { name: "Aurora", start: "#00C9FF", end: "#92FE9D", angle: 120 },
    { name: "Candy", start: "#FC466B", end: "#3F5EFB", angle: 135 },
    { name: "Peach", start: "#FFECD2", end: "#FCB69F", angle: 120 },
  ];

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function round(value) {
    return Math.round(value * 10) / 10;
  }

  function hexToRgb(hex) {
    const normalized = hex.replace("#", "");
    const full = normalized.length === 3
      ? normalized.split("").map((character) => character + character).join("")
      : normalized;
    return {
      r: parseInt(full.slice(0, 2), 16),
      g: parseInt(full.slice(2, 4), 16),
      b: parseInt(full.slice(4, 6), 16),
    };
  }

  function parseHexColor(value) {
    let hex = value.trim().replace(/^#/, "");
    if (![3, 4, 6, 8].includes(hex.length) || !/^[0-9a-f]+$/i.test(hex)) {
      throw new Error("HEX 必须是 3、4、6 或 8 位十六进制字符");
    }
    if (hex.length === 3 || hex.length === 4) {
      hex = hex.split("").map((character) => character + character).join("");
    }
    return {
      r: parseInt(hex.slice(0, 2), 16),
      g: parseInt(hex.slice(2, 4), 16),
      b: parseInt(hex.slice(4, 6), 16),
      a: hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1,
    };
  }

  function parseAlpha(value) {
    const token = String(value).trim();
    const numeric = token.endsWith("%")
      ? Number(token.slice(0, -1)) / 100
      : Number(token);
    if (!Number.isFinite(numeric) || numeric < 0 || numeric > 1) {
      throw new Error("Alpha 必须在 0 到 1 或 0% 到 100% 之间");
    }
    return numeric;
  }

  function splitFunctionArguments(body) {
    const value = body.trim();
    if (value.includes(",")) {
      return value.split(",").map((part) => part.trim()).filter(Boolean);
    }
    const slash = value.indexOf("/");
    const main = slash === -1 ? value : value.slice(0, slash);
    const tokens = main.trim().split(/\s+/);
    if (slash !== -1) tokens.push(value.slice(slash + 1).trim());
    return tokens.filter(Boolean);
  }

  function parseRgbChannel(token) {
    const value = token.trim();
    const numeric = value.endsWith("%")
      ? Number(value.slice(0, -1)) * 2.55
      : Number(value);
    if (!Number.isFinite(numeric) || numeric < 0 || numeric > 255) {
      throw new Error("RGB 通道必须在 0 到 255 或 0% 到 100% 之间");
    }
    return Math.round(numeric);
  }

  function parseRgbColor(value) {
    const match = value.trim().match(/^rgba?\s*\(([^)]+)\)$/i);
    if (!match) throw new Error("请输入 rgb(...) 或 rgba(...) 格式");
    const parts = splitFunctionArguments(match[1]);
    if (parts.length !== 3 && parts.length !== 4) {
      throw new Error("RGB 需要 3 个颜色通道，RGBA 还需要 Alpha");
    }
    return {
      r: parseRgbChannel(parts[0]),
      g: parseRgbChannel(parts[1]),
      b: parseRgbChannel(parts[2]),
      a: parts.length === 4 ? parseAlpha(parts[3]) : 1,
    };
  }

  function hslToRgb(hue, saturation, lightness) {
    const h = ((hue % 360) + 360) % 360 / 360;
    const s = clamp(saturation, 0, 1);
    const l = clamp(lightness, 0, 1);
    if (s === 0) {
      const gray = Math.round(l * 255);
      return { r: gray, g: gray, b: gray };
    }
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    const hueToChannel = (t) => {
      let channel = t;
      if (channel < 0) channel += 1;
      if (channel > 1) channel -= 1;
      if (channel < 1 / 6) return p + (q - p) * 6 * channel;
      if (channel < 1 / 2) return q;
      if (channel < 2 / 3) return p + (q - p) * (2 / 3 - channel) * 6;
      return p;
    };
    return {
      r: Math.round(hueToChannel(h + 1 / 3) * 255),
      g: Math.round(hueToChannel(h) * 255),
      b: Math.round(hueToChannel(h - 1 / 3) * 255),
    };
  }

  function parseHslColor(value) {
    const match = value.trim().match(/^hsla?\s*\(([^)]+)\)$/i);
    if (!match) throw new Error("请输入 hsl(...) 或 hsla(...) 格式");
    const parts = splitFunctionArguments(match[1]);
    if (parts.length !== 3 && parts.length !== 4) {
      throw new Error("HSL 需要色相、饱和度和亮度，HSLA 还需要 Alpha");
    }
    const hueToken = parts[0].replace(/deg$/i, "");
    const saturationToken = parts[1];
    const lightnessToken = parts[2];
    if (!saturationToken.endsWith("%") || !lightnessToken.endsWith("%")) {
      throw new Error("HSL 的饱和度和亮度必须使用百分比");
    }
    const hue = Number(hueToken);
    const saturation = Number(saturationToken.slice(0, -1));
    const lightness = Number(lightnessToken.slice(0, -1));
    if (![hue, saturation, lightness].every(Number.isFinite)) {
      throw new Error("HSL 中包含无效数字");
    }
    if (saturation < 0 || saturation > 100 || lightness < 0 || lightness > 100) {
      throw new Error("饱和度和亮度必须在 0% 到 100% 之间");
    }
    return {
      ...hslToRgb(hue, saturation / 100, lightness / 100),
      a: parts.length === 4 ? parseAlpha(parts[3]) : 1,
    };
  }

  function parseColor(format, value) {
    if (format === "hex") return parseHexColor(value);
    if (format === "rgb") return parseRgbColor(value);
    if (format === "hsl") return parseHslColor(value);
    throw new Error("未知颜色格式");
  }

  function rgbToHsl(r, g, b) {
    const red = r / 255;
    const green = g / 255;
    const blue = b / 255;
    const max = Math.max(red, green, blue);
    const min = Math.min(red, green, blue);
    const delta = max - min;
    const lightness = (max + min) / 2;
    let hue = 0;
    let saturation = 0;

    if (delta !== 0) {
      saturation = delta / (1 - Math.abs(2 * lightness - 1));
      if (max === red) hue = ((green - blue) / delta) % 6;
      else if (max === green) hue = (blue - red) / delta + 2;
      else hue = (red - green) / delta + 4;
      hue *= 60;
      if (hue < 0) hue += 360;
    }
    return { h: hue, s: saturation * 100, l: lightness * 100 };
  }

  function alphaText(alpha) {
    return Number(alpha.toFixed(3)).toString();
  }

  function formatHex(color) {
    const hex = [color.r, color.g, color.b]
      .map((channel) => channel.toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase();
    if (color.a < 1) {
      return `#${hex}${Math.round(color.a * 255).toString(16).padStart(2, "0").toUpperCase()}`;
    }
    return `#${hex}`;
  }

  function formatRgb(color) {
    if (color.a < 1) {
      return `rgba(${color.r}, ${color.g}, ${color.b}, ${alphaText(color.a)})`;
    }
    return `rgb(${color.r}, ${color.g}, ${color.b})`;
  }

  function formatHsl(color) {
    const hsl = rgbToHsl(color.r, color.g, color.b);
    const h = round(hsl.h);
    const s = round(hsl.s);
    const l = round(hsl.l);
    if (color.a < 1) {
      return `hsla(${h}, ${s}%, ${l}%, ${alphaText(color.a)})`;
    }
    return `hsl(${h}, ${s}%, ${l}%)`;
  }

  function currentFormats() {
    return {
      hex: formatHex(ColorState),
      rgb: formatRgb(ColorState),
      hsl: formatHsl(ColorState),
    };
  }

  function relativeLuminance(r, g, b) {
    const convert = (channel) => {
      const value = channel / 255;
      return value <= 0.04045
        ? value / 12.92
        : Math.pow((value + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * convert(r) + 0.7152 * convert(g) + 0.0722 * convert(b);
  }

  function whiteComposite(color) {
    return {
      r: Math.round(color.r * color.a + 255 * (1 - color.a)),
      g: Math.round(color.g * color.a + 255 * (1 - color.a)),
      b: Math.round(color.b * color.a + 255 * (1 - color.a)),
    };
  }

  function nearestTailwindColor(color) {
    let nearest = TAILWIND_ENTRIES[0];
    let bestDistance = Infinity;
    TAILWIND_ENTRIES.forEach((entry) => {
      const dr = color.r - entry.rgb.r;
      const dg = color.g - entry.rgb.g;
      const db = color.b - entry.rgb.b;
      const distance = 2 * dr * dr + 4 * dg * dg + 3 * db * db;
      if (distance < bestDistance) {
        bestDistance = distance;
        nearest = entry;
      }
    });
    return nearest;
  }

  function syncColorUi({ except = null, normalizeAll = false } = {}) {
    const formats = currentFormats();
    if (normalizeAll || except !== "hex") Elements.hex.value = formats.hex;
    if (normalizeAll || except !== "rgb") Elements.rgb.value = formats.rgb;
    if (normalizeAll || except !== "hsl") Elements.hsl.value = formats.hsl;

    const opaqueHex = `#${[ColorState.r, ColorState.g, ColorState.b]
      .map((channel) => channel.toString(16).padStart(2, "0"))
      .join("")}`;
    Elements.picker.value = opaqueHex;
    Elements.pickerSwatch.style.background = opaqueHex;
    Elements.alpha.value = String(Math.round(ColorState.a * 100));
    Elements.alphaValue.textContent = `${Math.round(ColorState.a * 100)}%`;
    Elements.alpha.style.background =
      `linear-gradient(to right, ${opaqueHex} 0%, ${opaqueHex} ${ColorState.a * 100}%, #e7e7e9 ${ColorState.a * 100}%, #e7e7e9 100%)`;

    const composite = whiteComposite(ColorState);
    const luminance = relativeLuminance(composite.r, composite.g, composite.b);
    const contrastWhite = 1.05 / (luminance + 0.05);
    const contrastBlack = (luminance + 0.05) / 0.05;
    const useWhite = contrastWhite >= contrastBlack;
    const contrastRatio = useWhite ? contrastWhite : contrastBlack;

    Elements.preview.style.backgroundColor = `rgba(${ColorState.r}, ${ColorState.g}, ${ColorState.b}, ${ColorState.a})`;
    Elements.preview.style.color = useWhite ? "#ffffff" : "#111827";
    Elements.previewValue.textContent = formats.hex;
    Elements.previewText.textContent = useWhite
      ? "在深色背景上使用白色文字"
      : "在浅色背景上使用黑色文字";
    Elements.contrastNote.textContent =
      `${useWhite ? "推荐白色" : "推荐黑色"} · ${contrastRatio.toFixed(1)}:1`;

    const nearest = nearestTailwindColor(ColorState);
    Elements.tailwind.textContent = `bg-${nearest.name}-${nearest.shade}`;
    Elements.tailwindSwatch.style.background = nearest.hex;
    Elements.tailwind.dataset.value = `bg-${nearest.name}-${nearest.shade}`;
  }

  function setColorStatus(valid, message = "") {
    Elements.status.classList.toggle("is-valid", valid);
    Elements.status.classList.toggle("is-invalid", !valid);
    Elements.status.lastChild.textContent = valid ? "颜色有效" : "颜色格式错误";
    Elements.error.classList.toggle("hidden", valid);
    Elements.error.textContent = message;
  }

  function clearFieldErrors() {
    document.querySelectorAll(".color-field-group").forEach((group) => {
      group.classList.remove("is-invalid");
    });
  }

  document.querySelectorAll("[data-color-field]").forEach((input) => {
    input.addEventListener("input", () => {
      const format = input.dataset.colorField;
      try {
        const parsed = parseColor(format, input.value);
        Object.assign(ColorState, parsed);
        clearFieldErrors();
        input.closest(".color-field-group").classList.remove("is-invalid");
        setColorStatus(true);
        syncColorUi({ except: format });
      } catch (error) {
        clearFieldErrors();
        input.closest(".color-field-group").classList.add("is-invalid");
        setColorStatus(false, error instanceof Error ? error.message : "无法识别颜色格式");
      }
    });

    input.addEventListener("blur", () => {
      try {
        parseColor(input.dataset.colorField, input.value);
        clearFieldErrors();
        setColorStatus(true);
        syncColorUi({ normalizeAll: true });
      } catch (_error) {
        // Keep the invalid input visible so the user can correct it.
      }
    });
  });

  Elements.picker.addEventListener("input", () => {
    const parsed = parseHexColor(Elements.picker.value);
    ColorState.r = parsed.r;
    ColorState.g = parsed.g;
    ColorState.b = parsed.b;
    clearFieldErrors();
    setColorStatus(true);
    syncColorUi({ normalizeAll: true });
  });

  Elements.alpha.addEventListener("input", () => {
    ColorState.a = Number(Elements.alpha.value) / 100;
    clearFieldErrors();
    setColorStatus(true);
    syncColorUi({ normalizeAll: true });
  });

  document.querySelectorAll("[data-color-copy]").forEach((button) => {
    button.addEventListener("click", async () => {
      const type = button.dataset.colorCopy;
      const value = type === "tailwind"
        ? Elements.tailwind.dataset.value
        : currentFormats()[type];
      const copied = await window.DevToolBox.copyText(value);
      if (!copied) {
        window.DevToolBox.showToast("复制失败，请手动选择内容", "error");
        return;
      }
      const original = button.textContent;
      button.textContent = "已复制";
      button.classList.add("is-copied");
      window.DevToolBox.showToast(`${type === "tailwind" ? "Tailwind 类名" : type.toUpperCase()} 已复制`);
      window.setTimeout(() => {
        button.textContent = original;
        button.classList.remove("is-copied");
      }, 1400);
    });
  });

  function normalizeGradientHex(value) {
    const parsed = parseHexColor(value);
    return formatHex({ ...parsed, a: 1 });
  }

  function setGradientError(message = "") {
    Elements.gradientError.textContent = message;
    Elements.gradientError.classList.toggle("hidden", !message);
  }

  function syncGradientText(kind) {
    Elements[`gradient${kind}Text`].value = GradientState[kind.toLowerCase()];
    Elements[`gradient${kind}Color`].value = GradientState[kind.toLowerCase()];
  }

  function bindGradientColor(kind) {
    const key = kind.toLowerCase();
    const textInput = Elements[`gradient${kind}Text`];
    const colorInput = Elements[`gradient${kind}Color`];

    colorInput.addEventListener("input", () => {
      GradientState[key] = colorInput.value.toUpperCase();
      textInput.value = GradientState[key];
      textInput.classList.remove("is-invalid");
      setGradientError("");
      renderGradient();
    });

    textInput.addEventListener("input", () => {
      try {
        const normalized = normalizeGradientHex(textInput.value);
        GradientState[key] = normalized;
        colorInput.value = normalized.toLowerCase();
        textInput.classList.remove("is-invalid");
        setGradientError("");
        renderGradient();
      } catch (error) {
        textInput.classList.add("is-invalid");
        setGradientError(error instanceof Error ? error.message : "请输入有效的 HEX 颜色");
      }
    });

    textInput.addEventListener("blur", () => {
      try {
        textInput.value = normalizeGradientHex(textInput.value);
        textInput.classList.remove("is-invalid");
        setGradientError("");
      } catch (_error) {
        // Keep invalid text visible for correction.
      }
    });
  }

  function gradientTextColor() {
    const colors = [GradientState.start, GradientState.end];
    if (GradientState.midEnabled) colors.push(GradientState.mid);
    const sum = colors.reduce(
      (total, hex) => {
        const rgb = hexToRgb(hex);
        total.r += rgb.r;
        total.g += rgb.g;
        total.b += rgb.b;
        return total;
      },
      { r: 0, g: 0, b: 0 }
    );
    const average = {
      r: sum.r / colors.length,
      g: sum.g / colors.length,
      b: sum.b / colors.length,
    };
    const luminance = relativeLuminance(average.r, average.g, average.b);
    return luminance > 0.48 ? "#111827" : "#FFFFFF";
  }

  function renderGradient() {
    const stops = [
      `${GradientState.start} 0%`,
      ...(GradientState.midEnabled ? [`${GradientState.mid} 50%`] : []),
      `${GradientState.end} 100%`,
    ];
    const value = GradientState.type === "linear"
      ? `linear-gradient(${GradientState.angle}deg, ${stops.join(", ")})`
      : `radial-gradient(circle at center, ${stops.join(", ")})`;
    const css = `background: ${value};`;

    Elements.gradientPreview.style.background = value;
    Elements.gradientPreview.style.color = gradientTextColor();
    Elements.gradientCss.textContent = css;
    Elements.gradientCss.dataset.value = css;
    Elements.gradientAngleValue.textContent = `${GradientState.angle}°`;
    Elements.gradientAngleNote.textContent = GradientState.type === "linear"
      ? "线性渐变方向"
      : "径向渐变不使用角度";
    Elements.gradientAngle.disabled = GradientState.type === "radial";
    const percentage = (GradientState.angle / 360) * 100;
    Elements.gradientAngle.style.background =
      `linear-gradient(to right, #667eea 0%, #667eea ${percentage}%, #e9e9e9 ${percentage}%, #e9e9e9 100%)`;
  }

  ["Start", "End", "Mid"].forEach(bindGradientColor);

  Elements.gradientTypeButtons.forEach((button) => {
    button.addEventListener("click", () => {
      GradientState.type = button.dataset.gradientType;
      Elements.gradientTypeButtons.forEach((item) => {
        item.classList.toggle("is-active", item === button);
      });
      renderGradient();
    });
  });

  Elements.gradientAngle.addEventListener("input", () => {
    GradientState.angle = Number(Elements.gradientAngle.value);
    renderGradient();
  });

  Elements.gradientMidEnabled.addEventListener("change", () => {
    GradientState.midEnabled = Elements.gradientMidEnabled.checked;
    Elements.gradientMidControls.classList.toggle("hidden", !GradientState.midEnabled);
    renderGradient();
  });

  Elements.gradientCopyCss.addEventListener("click", async () => {
    const copied = await window.DevToolBox.copyText(Elements.gradientCss.dataset.value);
    if (!copied) {
      window.DevToolBox.showToast("复制失败", "error");
      return;
    }
    Elements.gradientCopyCss.classList.add("is-copied");
    window.DevToolBox.showToast("CSS 渐变代码已复制");
    window.setTimeout(() => Elements.gradientCopyCss.classList.remove("is-copied"), 1400);
  });

  function renderGradientPresets() {
    const fragment = document.createDocumentFragment();
    GRADIENT_PRESETS.forEach((preset) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "gradient-preset";
      button.style.background = `linear-gradient(${preset.angle}deg, ${preset.start}, ${preset.end})`;
      const name = document.createElement("span");
      name.textContent = preset.name;
      button.appendChild(name);
      button.addEventListener("click", () => {
        GradientState.type = "linear";
        GradientState.angle = preset.angle;
        GradientState.start = preset.start;
        GradientState.end = preset.end;
        GradientState.midEnabled = false;
        Elements.gradientMidEnabled.checked = false;
        Elements.gradientMidControls.classList.add("hidden");
        Elements.gradientAngle.value = String(preset.angle);
        Elements.gradientTypeButtons.forEach((item) => {
          item.classList.toggle("is-active", item.dataset.gradientType === "linear");
        });
        syncGradientText("Start");
        syncGradientText("End");
        renderGradient();
        window.DevToolBox.showToast(`已应用「${preset.name}」渐变`);
      });
      fragment.appendChild(button);
    });
    Elements.gradientPresets.replaceChildren(fragment);
  }

  syncColorUi({ normalizeAll: true });
  renderGradientPresets();
  renderGradient();
})();

