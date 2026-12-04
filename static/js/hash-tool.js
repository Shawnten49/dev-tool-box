(function () {
  "use strict";

  const Elements = {
    hashSourceTabs: document.querySelectorAll("[data-hash-source]"),
    hashTextSource: document.getElementById("hash-text-source"),
    hashFileSource: document.getElementById("hash-file-source"),
    hashText: document.getElementById("hash-text"),
    hashSecret: document.getElementById("hash-secret"),
    hashSecretToggle: document.getElementById("hash-secret-toggle"),
    hashTextMeta: document.getElementById("hash-text-meta"),
    hashModeBadge: document.getElementById("hash-mode-badge"),
    hashCaseButtons: document.querySelectorAll("[data-hash-case]"),
    hashResultCase: document.getElementById("hash-result-case"),
    hashSourceLabel: document.getElementById("hash-source-label"),
    hashError: document.getElementById("hash-error"),
    hashFileInput: document.getElementById("hash-file-input"),
    hashFileDropzone: document.getElementById("hash-file-dropzone"),
    hashFileInfo: document.getElementById("hash-file-info"),
    hashFileName: document.getElementById("hash-file-name"),
    hashFileMeta: document.getElementById("hash-file-meta"),
    hashFileRemove: document.getElementById("hash-file-remove"),
    hashProgressWrap: document.getElementById("hash-progress-wrap"),
    hashProgressBar: document.getElementById("hash-progress-bar"),
    hashProgressLabel: document.getElementById("hash-progress-label"),
    hashResults: {
      md5: document.getElementById("hash-md5"),
      md5_16: document.getElementById("hash-md5-16"),
      sha1: document.getElementById("hash-sha1"),
      sha256: document.getElementById("hash-sha256"),
      sha512: document.getElementById("hash-sha512"),
    },
    hashLabels: {
      md5: document.getElementById("hash-label-md5"),
      md5_16: document.getElementById("hash-label-md5-16"),
      sha1: document.getElementById("hash-label-sha1"),
      sha256: document.getElementById("hash-label-sha256"),
      sha512: document.getElementById("hash-label-sha512"),
    },
    hashCopyButtons: document.querySelectorAll("[data-hash-copy]"),
    uuidCount: document.getElementById("uuid-count"),
    uuidUppercase: document.getElementById("uuid-uppercase"),
    uuidHyphen: document.getElementById("uuid-hyphen"),
    uuidBraces: document.getElementById("uuid-braces"),
    uuidGenerate: document.getElementById("uuid-generate"),
    uuidCopyAll: document.getElementById("uuid-copy-all"),
    uuidList: document.getElementById("uuid-list"),
    passwordLength: document.getElementById("password-length"),
    passwordLengthInput: document.getElementById("password-length-input"),
    passwordLengthDisplay: document.getElementById("password-length-display"),
    passwordUppercase: document.getElementById("password-uppercase"),
    passwordLowercase: document.getElementById("password-lowercase"),
    passwordNumbers: document.getElementById("password-numbers"),
    passwordSymbols: document.getElementById("password-symbols"),
    passwordExclude: document.getElementById("password-exclude-ambiguous"),
    passwordCount: document.getElementById("password-count"),
    passwordStrengthLabel: document.getElementById("password-strength-label"),
    passwordStrengthBars: document.querySelectorAll(".password-strength-bar"),
    passwordGenerate: document.getElementById("password-generate"),
    passwordCopyAll: document.getElementById("password-copy-all"),
    passwordList: document.getElementById("password-list"),
  };

  const State = {
    hashSource: "text",
    hashCase: "lower",
    hashTextTimer: null,
    hashResults: null,
    hashJobId: 0,
    activeFile: null,
    uuidValues: [],
    passwordValues: [],
  };

  const PASSWORD_GROUPS = {
    uppercase: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
    lowercase: "abcdefghijklmnopqrstuvwxyz",
    numbers: "0123456789",
    symbols: "!@#$%^&*_+-=",
  };

  const AMBIGUOUS_CHARACTERS = /[0O1lI]/g;

  function formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes < 0) return "—";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  }

  function setHashError(message = "") {
    Elements.hashError.textContent = message;
    Elements.hashError.classList.toggle("hidden", !message);
  }

  function setHashCase(format) {
    State.hashCase = format;
    Elements.hashCaseButtons.forEach((button) => {
      button.classList.toggle("is-active", button.dataset.hashCase === format);
    });
    Elements.hashResultCase.textContent = format === "upper" ? "大写" : "小写";
    renderHashResults();
  }

  function setHashLabels(hmac) {
    Elements.hashLabels.md5.textContent = hmac ? "HMAC-MD5" : "MD5";
    Elements.hashLabels.md5_16.textContent = hmac ? "HMAC-MD5-16" : "MD5-16";
    Elements.hashLabels.sha1.textContent = hmac ? "HMAC-SHA-1" : "SHA-1";
    Elements.hashLabels.sha256.textContent = hmac ? "HMAC-SHA-256" : "SHA-256";
    Elements.hashLabels.sha512.textContent = hmac ? "HMAC-SHA-512" : "SHA-512";
  }

  function displayValue(value) {
    if (!value) return "—";
    return State.hashCase === "upper" ? value.toUpperCase() : value.toLowerCase();
  }

  function renderHashResults() {
    Object.entries(Elements.hashResults).forEach(([key, element]) => {
      element.textContent = displayValue(State.hashResults?.[key]);
    });
    Elements.hashCopyButtons.forEach((button) => {
      button.disabled = !State.hashResults?.[button.dataset.hashCopy];
    });
  }

  function setHashResults(results, label) {
    State.hashResults = results;
    Elements.hashSourceLabel.textContent = label;
    renderHashResults();
  }

  function clearHashResults(label = "等待输入文本") {
    State.hashResults = null;
    Elements.hashSourceLabel.textContent = label;
    renderHashResults();
  }

  function updateHashTextMeta() {
    Elements.hashTextMeta.textContent = `${Array.from(Elements.hashText.value).length} 字符`;
  }

  function calculateTextHashes() {
    window.clearTimeout(State.hashTextTimer);
    State.hashJobId += 1;
    updateHashTextMeta();
    setHashError("");

    const text = Elements.hashText.value;
    const secret = Elements.hashSecret.value;
    const useHmac = secret.length > 0;
    Elements.hashModeBadge.textContent = useHmac ? "HMAC 模式" : "普通哈希";
    setHashLabels(useHmac);

    if (!text) {
      clearHashResults("等待输入文本");
      return;
    }
    if (!window.CryptoJS) {
      clearHashResults("哈希组件未加载");
      setHashError("CryptoJS 加载失败，请检查网络连接后刷新页面。");
      return;
    }

    try {
      const crypto = window.CryptoJS;
      const md5 = useHmac
        ? crypto.HmacMD5(text, secret).toString()
        : crypto.MD5(text).toString();
      const sha1 = useHmac
        ? crypto.HmacSHA1(text, secret).toString()
        : crypto.SHA1(text).toString();
      const sha256 = useHmac
        ? crypto.HmacSHA256(text, secret).toString()
        : crypto.SHA256(text).toString();
      const sha512 = useHmac
        ? crypto.HmacSHA512(text, secret).toString()
        : crypto.SHA512(text).toString();
      setHashResults(
        {
          md5,
          md5_16: md5.slice(8, 24),
          sha1,
          sha256,
          sha512,
        },
        `${useHmac ? "HMAC" : "文本"} · ${Array.from(text).length} 字符`
      );
    } catch (_error) {
      clearHashResults("文本哈希计算失败");
      setHashError("文本哈希计算失败，请检查输入内容。");
    }
  }

  function scheduleTextHash() {
    window.clearTimeout(State.hashTextTimer);
    updateHashTextMeta();
    State.hashTextTimer = window.setTimeout(calculateTextHashes, 90);
  }

  Elements.hashText.addEventListener("input", scheduleTextHash);
  Elements.hashSecret.addEventListener("input", scheduleTextHash);
  Elements.hashSecretToggle.addEventListener("click", () => {
    const visible = Elements.hashSecret.type === "text";
    Elements.hashSecret.type = visible ? "password" : "text";
    Elements.hashSecretToggle.setAttribute("aria-label", visible ? "显示 HMAC 密钥" : "隐藏 HMAC 密钥");
  });

  Elements.hashCaseButtons.forEach((button) => {
    button.addEventListener("click", () => setHashCase(button.dataset.hashCase));
  });

  Elements.hashCopyButtons.forEach((button) => {
    button.addEventListener("click", async () => {
      const value = Elements.hashResults[button.dataset.hashCopy].textContent;
      if (!value || value === "—") return;
      const copied = await window.DevToolBox.copyText(value);
      if (!copied) {
        window.DevToolBox.showToast("复制失败，请手动选择内容", "error");
        return;
      }
      button.classList.add("is-copied");
      window.DevToolBox.showToast("哈希结果已复制");
      window.setTimeout(() => button.classList.remove("is-copied"), 1300);
    });
  });

  function setHashSource(source) {
    State.hashSource = source;
    const isText = source === "text";
    Elements.hashSourceTabs.forEach((button) => {
      const active = button.dataset.hashSource === source;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-selected", String(active));
    });
    Elements.hashTextSource.classList.toggle("hidden", !isText);
    Elements.hashFileSource.classList.toggle("hidden", isText);
    setHashError("");

    if (isText) {
      calculateTextHashes();
    } else if (State.activeFile) {
      hashFile(State.activeFile);
    } else {
      Elements.hashModeBadge.textContent = "文件标准哈希";
      setHashLabels(false);
      clearHashResults("等待选择文件");
    }
  }

  Elements.hashSourceTabs.forEach((button) => {
    button.addEventListener("click", () => setHashSource(button.dataset.hashSource));
  });

  function updateFileProgress(percent) {
    const value = Math.max(0, Math.min(100, Math.round(percent)));
    Elements.hashProgressBar.style.width = `${value}%`;
    Elements.hashProgressLabel.textContent = `${value}%`;
  }

  async function hashFile(file) {
    if (!file) return;
    if (!window.CryptoJS || !window.SparkMD5) {
      setHashError("哈希组件加载失败，请检查网络连接后刷新页面。");
      return;
    }

    State.activeFile = file;
    const jobId = ++State.hashJobId;
    Elements.hashModeBadge.textContent = "文件标准哈希";
    setHashLabels(false);
    setHashError("");
    clearHashResults(`文件 · ${file.name}`);
    Elements.hashFileInfo.classList.remove("hidden");
    Elements.hashProgressWrap.classList.remove("hidden");
    Elements.hashFileInput.value = "";
    Elements.hashFileName.textContent = file.name;
    Elements.hashFileMeta.textContent = `${formatBytes(file.size)} · ${file.type || "未知类型"}`;
    updateFileProgress(0);

    const spark = new window.SparkMD5.ArrayBuffer();
    const hashers = {
      sha1: window.CryptoJS.algo.SHA1.create(),
      sha256: window.CryptoJS.algo.SHA256.create(),
      sha512: window.CryptoJS.algo.SHA512.create(),
    };
    const chunkSize = 2 * 1024 * 1024;

    try {
      for (let offset = 0; offset < file.size; offset += chunkSize) {
        if (jobId !== State.hashJobId) return;
        const buffer = await file.slice(offset, offset + chunkSize).arrayBuffer();
        spark.append(buffer);
        const wordArray = window.CryptoJS.lib.WordArray.create(new Uint8Array(buffer));
        hashers.sha1.update(wordArray);
        hashers.sha256.update(wordArray);
        hashers.sha512.update(wordArray);
        updateFileProgress(file.size === 0 ? 100 : ((offset + buffer.byteLength) / file.size) * 100);
        await new Promise((resolve) => window.setTimeout(resolve, 0));
      }
      if (jobId !== State.hashJobId) return;

      const md5 = spark.end();
      setHashResults(
        {
          md5,
          md5_16: md5.slice(8, 24),
          sha1: hashers.sha1.finalize().toString(),
          sha256: hashers.sha256.finalize().toString(),
          sha512: hashers.sha512.finalize().toString(),
        },
        `文件 · ${file.name}`
      );
      updateFileProgress(100);
    } catch (_error) {
      if (jobId !== State.hashJobId) return;
      clearHashResults("文件读取失败");
      setHashError("文件读取或哈希计算失败，请确认文件仍可访问。");
    }
  }

  Elements.hashFileInput.addEventListener("change", (event) => {
    const file = event.target.files?.[0];
    if (file) hashFile(file);
  });

  ["dragenter", "dragover"].forEach((type) => {
    Elements.hashFileDropzone.addEventListener(type, (event) => {
      event.preventDefault();
      Elements.hashFileDropzone.classList.add("is-dragging");
    });
  });

  ["dragleave", "drop"].forEach((type) => {
    Elements.hashFileDropzone.addEventListener(type, (event) => {
      event.preventDefault();
      Elements.hashFileDropzone.classList.remove("is-dragging");
    });
  });

  Elements.hashFileDropzone.addEventListener("drop", (event) => {
    const file = event.dataTransfer.files?.[0];
    if (file) {
      setHashSource("file");
      hashFile(file);
    }
  });

  Elements.hashFileRemove.addEventListener("click", () => {
    State.activeFile = null;
    State.hashJobId += 1;
    Elements.hashFileInfo.classList.add("hidden");
    Elements.hashProgressWrap.classList.add("hidden");
    clearHashResults("等待选择文件");
    updateFileProgress(0);
  });

  function secureRandomByte() {
    if (!window.crypto?.getRandomValues) {
      throw new Error("当前浏览器不支持安全随机数生成");
    }
    const values = new Uint8Array(1);
    window.crypto.getRandomValues(values);
    return values[0];
  }

  function secureRandomIndex(max) {
    if (max <= 0) throw new Error("随机字符集不能为空");
    const cutoff = 256 - (256 % max);
    let value = secureRandomByte();
    while (value >= cutoff) value = secureRandomByte();
    return value % max;
  }

  function createUuid() {
    if (window.crypto?.randomUUID) {
      return window.crypto.randomUUID();
    }
    const bytes = new Uint8Array(16);
    if (!window.crypto?.getRandomValues) {
      throw new Error("当前浏览器不支持安全随机数生成");
    }
    window.crypto.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, "0"));
    return `${hex.slice(0, 4).join("")}-${hex.slice(4, 6).join("")}-${hex.slice(6, 8).join("")}-${hex.slice(8, 10).join("")}-${hex.slice(10).join("")}`;
  }

  function renderValueList(container, values, type) {
    container.replaceChildren();
    const fragment = document.createDocumentFragment();
    values.forEach((value) => {
      const row = document.createElement("div");
      row.className = "hash-generated-item";
      const code = document.createElement("code");
      code.className = "hash-generated-value";
      code.textContent = value;
      const copy = document.createElement("button");
      copy.type = "button";
      copy.className = "hash-generated-copy";
      copy.textContent = "复制";
      copy.addEventListener("click", async () => {
        const copied = await window.DevToolBox.copyText(value);
        if (!copied) {
          window.DevToolBox.showToast("复制失败", "error");
          return;
        }
        copy.textContent = "已复制";
        window.DevToolBox.showToast(`${type}已复制`);
        window.setTimeout(() => {
          copy.textContent = "复制";
        }, 1300);
      });
      row.append(code, copy);
      fragment.appendChild(row);
    });
    container.appendChild(fragment);
  }

  function generateUuids() {
    const count = Number(Elements.uuidCount.value);
    try {
      State.uuidValues = Array.from({ length: count }, () => {
        let value = createUuid();
        if (!Elements.uuidHyphen.checked) value = value.replaceAll("-", "");
        if (Elements.uuidUppercase.checked) value = value.toUpperCase();
        if (Elements.uuidBraces.checked) value = `{${value}}`;
        return value;
      });
      renderValueList(Elements.uuidList, State.uuidValues, "UUID");
      Elements.uuidCopyAll.disabled = false;
    } catch (_error) {
      State.uuidValues = [];
      Elements.uuidList.textContent = "当前浏览器不支持安全 UUID 生成。";
      Elements.uuidCopyAll.disabled = true;
      window.DevToolBox.showToast("UUID 生成失败", "error");
    }
  }

  [Elements.uuidCount, Elements.uuidUppercase, Elements.uuidHyphen, Elements.uuidBraces].forEach((control) => {
    control.addEventListener("change", generateUuids);
  });
  Elements.uuidGenerate.addEventListener("click", generateUuids);
  Elements.uuidCopyAll.addEventListener("click", async () => {
    const copied = await window.DevToolBox.copyText(State.uuidValues.join("\n"));
    if (!copied) {
      window.DevToolBox.showToast("复制失败", "error");
      return;
    }
    window.DevToolBox.showToast("UUID 列表已复制");
  });

  function getPasswordLength() {
    return Math.max(6, Math.min(128, Number(Elements.passwordLengthInput.value) || 16));
  }

  function getPasswordGroups() {
    const groups = [];
    if (Elements.passwordUppercase.checked) groups.push(PASSWORD_GROUPS.uppercase);
    if (Elements.passwordLowercase.checked) groups.push(PASSWORD_GROUPS.lowercase);
    if (Elements.passwordNumbers.checked) groups.push(PASSWORD_GROUPS.numbers);
    if (Elements.passwordSymbols.checked) groups.push(PASSWORD_GROUPS.symbols);
    return Elements.passwordExclude.checked
      ? groups.map((group) => group.replace(AMBIGUOUS_CHARACTERS, "")).filter(Boolean)
      : groups;
  }

  function updatePasswordStrength() {
    const groups = getPasswordGroups();
    const length = getPasswordLength();
    const entropy = groups.length
      ? length * Math.log2(groups.join("").length)
      : 0;
    let level = 0;
    let label = "不可用";
    if (groups.length) {
      if (entropy < 35) {
        level = 1;
        label = "弱";
      } else if (entropy < 60) {
        level = 2;
        label = "中";
      } else if (entropy < 80) {
        level = 3;
        label = "强";
      } else {
        level = 4;
        label = "极强";
      }
    }
    Elements.passwordStrengthLabel.textContent = groups.length
      ? `${label} · 约 ${Math.round(entropy)} bit`
      : "不可用 · 请选择字符集";
    Elements.passwordStrengthBars.forEach((bar) => {
      bar.classList.toggle("is-active", Number(bar.dataset.strengthLevel) <= level);
    });
  }

  function syncPasswordLength(value) {
    const length = Math.max(6, Math.min(128, Number(value) || 16));
    Elements.passwordLength.value = String(length);
    Elements.passwordLengthInput.value = String(length);
    Elements.passwordLengthDisplay.textContent = `${length} 位`;
    const percentage = ((length - 6) / (128 - 6)) * 100;
    Elements.passwordLength.style.background =
      `linear-gradient(to right, #475569 0%, #475569 ${percentage}%, #e7e7e9 ${percentage}%, #e7e7e9 100%)`;
    updatePasswordStrength();
  }

  function generatePasswords() {
    const groups = getPasswordGroups();
    const length = getPasswordLength();
    const count = Number(Elements.passwordCount.value);

    if (!groups.length) {
      State.passwordValues = [];
      Elements.passwordList.textContent = "请至少选择一种字符集";
      Elements.passwordCopyAll.disabled = true;
      window.DevToolBox.showToast("请至少选择一种密码字符集", "error");
      return;
    }

    try {
      State.passwordValues = Array.from({ length: count }, () => {
        const pool = groups.join("");
        const characters = groups.map((group) => group[secureRandomIndex(group.length)]);
        while (characters.length < length) {
          characters.push(pool[secureRandomIndex(pool.length)]);
        }
        for (let index = characters.length - 1; index > 0; index -= 1) {
          const swapIndex = secureRandomIndex(index + 1);
          [characters[index], characters[swapIndex]] = [characters[swapIndex], characters[index]];
        }
        return characters.join("");
      });
      renderValueList(Elements.passwordList, State.passwordValues, "密码");
      Elements.passwordCopyAll.disabled = false;
    } catch (_error) {
      State.passwordValues = [];
      Elements.passwordList.textContent = "当前浏览器不支持安全随机数生成。";
      Elements.passwordCopyAll.disabled = true;
      window.DevToolBox.showToast("密码生成失败", "error");
    }
  }

  Elements.passwordLength.addEventListener("input", () => {
    syncPasswordLength(Elements.passwordLength.value);
  });
  Elements.passwordLengthInput.addEventListener("input", () => {
    syncPasswordLength(Elements.passwordLengthInput.value);
  });
  [
    Elements.passwordUppercase,
    Elements.passwordLowercase,
    Elements.passwordNumbers,
    Elements.passwordSymbols,
    Elements.passwordExclude,
  ].forEach((control) => {
    control.addEventListener("change", updatePasswordStrength);
  });
  Elements.passwordGenerate.addEventListener("click", generatePasswords);
  Elements.passwordCopyAll.addEventListener("click", async () => {
    const copied = await window.DevToolBox.copyText(State.passwordValues.join("\n"));
    if (!copied) {
      window.DevToolBox.showToast("复制失败", "error");
      return;
    }
    window.DevToolBox.showToast("密码列表已复制");
  });

  updateHashTextMeta();
  setHashCase("lower");
  syncPasswordLength(16);
  generateUuids();
  generatePasswords();
})();

