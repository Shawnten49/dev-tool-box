(function () {
  "use strict";

  const liveClock = document.getElementById("live-clock");
  const liveSeconds = document.getElementById("live-seconds");
  const liveMilliseconds = document.getElementById("live-milliseconds");
  const pauseButton = document.getElementById("pause-clock");
  const pauseIcon = document.getElementById("pause-icon");
  const playIcon = document.getElementById("play-icon");
  const pauseLabel = document.getElementById("pause-label");
  const clockStatus = document.getElementById("clock-status");
  const clockStatusDot = document.getElementById("clock-status-dot");

  let clockPaused = false;
  let pausedAt = null;
  let clockTimer = null;

  const partFormatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });

  function formatShanghaiParts(date) {
    const parts = Object.fromEntries(
      partFormatter.formatToParts(date).map((part) => [part.type, part.value])
    );
    return {
      date: `${parts.year}-${parts.month}-${parts.day}`,
      time: `${parts.hour}:${parts.minute}:${parts.second}`,
    };
  }

  function updateClock() {
    const now = clockPaused && pausedAt ? pausedAt : new Date();
    const parts = formatShanghaiParts(now);
    liveClock.innerHTML = `${parts.date}&nbsp;&nbsp;${parts.time}`;
    liveSeconds.textContent = String(Math.floor(now.getTime() / 1000));
    liveMilliseconds.textContent = String(now.getTime());
  }

  function startClock() {
    window.clearInterval(clockTimer);
    updateClock();
    clockTimer = window.setInterval(updateClock, 1000);
  }

  pauseButton.addEventListener("click", () => {
    clockPaused = !clockPaused;
    pausedAt = clockPaused ? new Date() : null;
    updateClock();

    pauseIcon.classList.toggle("hidden", clockPaused);
    playIcon.classList.toggle("hidden", !clockPaused);
    pauseLabel.textContent = clockPaused ? "继续" : "暂停";
    clockStatus.textContent = clockPaused ? "时钟已暂停" : "北京标准时间 · LIVE";
    clockStatusDot.classList.toggle("bg-white/40", clockPaused);
    clockStatusDot.classList.toggle("bg-emerald-400", !clockPaused);
    clockStatusDot.classList.toggle("shadow-[0_0_10px_rgba(52,211,153,.7)]", !clockPaused);
  });

  // Timestamp to date
  const timestampInput = document.getElementById("timestamp-input");
  const timestampUnit = document.getElementById("timestamp-unit");
  const timestampTimezone = document.getElementById("timestamp-timezone");
  const timestampError = document.getElementById("timestamp-error");
  const detectedUnit = document.getElementById("detected-unit");
  const resultDatetime = document.getElementById("result-datetime");
  const resultDate = document.getElementById("result-date");
  const resultIso = document.getElementById("result-iso");
  const resultRfc = document.getElementById("result-rfc");

  function resolveTimeZone(zoneValue) {
    return zoneValue === "local" ? undefined : zoneValue;
  }

  function dateInZone(date, zoneValue) {
    if (zoneValue === "local") {
      const offsetDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
      return {
        date: offsetDate.toISOString().slice(0, 10),
        time: offsetDate.toISOString().slice(11, 19),
        iso: offsetDate.toISOString().slice(0, 19),
      };
    }

    const parts = Object.fromEntries(
      new Intl.DateTimeFormat("en-CA", {
        timeZone: zoneValue,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hourCycle: "h23",
      })
        .formatToParts(date)
        .map((part) => [part.type, part.value])
    );

    const dateText = `${parts.year}-${parts.month}-${parts.day}`;
    const timeText = `${parts.hour}:${parts.minute}:${parts.second}`;
    let offset = "Z";

    if (zoneValue === "Asia/Shanghai") {
      offset = "+08:00";
    } else if (zoneValue === "UTC") {
      offset = "Z";
    }

    return {
      date: dateText,
      time: timeText,
      iso: `${dateText}T${timeText}${offset}`,
    };
  }

  function setTimestampResultsEmpty(message = "") {
    resultDatetime.textContent = "—";
    resultDate.textContent = "—";
    resultIso.textContent = "—";
    resultRfc.textContent = "—";
    timestampError.textContent = message;
    detectedUnit.textContent = "";
  }

  function convertTimestamp() {
    const raw = timestampInput.value.trim();
    if (!raw) {
      setTimestampResultsEmpty();
      return;
    }

    if (!/^\d+(\.\d{1,3})?$/.test(raw)) {
      setTimestampResultsEmpty("请输入有效的数字时间戳");
      return;
    }

    const numericValue = Number(raw);
    let unit = timestampUnit.value;

    if (unit === "auto") {
      const digitCount = raw.split(".")[0].length;
      unit = digitCount >= 12 ? "milliseconds" : "seconds";
    }

    let milliseconds;
    if (unit === "seconds" || Number.isInteger(numericValue) === false) {
      milliseconds = Math.round(numericValue * 1000);
    } else {
      milliseconds = Math.round(numericValue);
    }

    const date = new Date(milliseconds);
    if (Number.isNaN(date.getTime())) {
      setTimestampResultsEmpty("时间戳超出可支持的时间范围");
      return;
    }

    const zoneValue = timestampTimezone.value;
    const formatted = dateInZone(date, zoneValue);
    const zoneLabel = zoneValue === "local"
      ? (Intl.DateTimeFormat().resolvedOptions().timeZone || "本地时区")
      : zoneValue;

    timestampError.textContent = "";
    detectedUnit.textContent = `${unit === "seconds" ? "秒级" : "毫秒级"} · ${zoneLabel}`;
    resultDatetime.textContent = `${formatted.date} ${formatted.time}`;
    resultDate.textContent = formatted.date.replaceAll("-", "/");
    resultIso.textContent = formatted.iso;
    resultRfc.textContent = date.toUTCString();
  }

  timestampInput.addEventListener("input", (event) => {
    event.target.value = event.target.value.replace(/[^\d.]/g, "");
    convertTimestamp();
  });
  timestampUnit.addEventListener("change", convertTimestamp);
  timestampTimezone.addEventListener("change", convertTimestamp);
  document.getElementById("use-now").addEventListener("click", () => {
    timestampInput.value = String(Math.floor(Date.now() / 1000));
    timestampUnit.value = "seconds";
    convertTimestamp();
  });

  // Date to timestamp
  const datetimePicker = document.getElementById("datetime-picker");
  const dateStringInput = document.getElementById("date-string-input");
  const dateTimezone = document.getElementById("date-timezone");
  const dateStringError = document.getElementById("date-string-error");
  const dateResultSeconds = document.getElementById("date-result-seconds");
  const dateResultMilliseconds = document.getElementById("date-result-milliseconds");

  function getTimeZoneOffsetMs(date, timeZone) {
    if (!timeZone) return -date.getTimezoneOffset() * 60_000;

    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    }).formatToParts(date);

    const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
    const asUtc = Date.UTC(
      Number(values.year),
      Number(values.month) - 1,
      Number(values.day),
      Number(values.hour),
      Number(values.minute),
      Number(values.second)
    );

    return asUtc - Math.floor(date.getTime() / 1000) * 1000;
  }

  function zonedPartsToDate(parts, zoneValue) {
    const zone = resolveTimeZone(zoneValue);
    const utcGuess = Date.UTC(
      parts.year,
      parts.month - 1,
      parts.day,
      parts.hour,
      parts.minute,
      parts.second,
      parts.millisecond || 0
    );

    if (!zone) return new Date(utcGuess);

    let dateMs = utcGuess;
    for (let iteration = 0; iteration < 3; iteration += 1) {
      const offset = getTimeZoneOffsetMs(new Date(dateMs), zone);
      dateMs = utcGuess - offset;
    }
    return new Date(dateMs);
  }

  function parseDateParts(value) {
    const normalized = value
      .trim()
      .replace(/[年/]/g, "-")
      .replace(/[月]/g, "-")
      .replace(/[日T]/g, " ")
      .replace(/\s+/g, " ")
      .replace(/\s?(Z|[+-]\d{2}:?\d{2})$/i, "")
      .replace("Z", "");

    const match = normalized.match(
      /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ ](\d{1,2}):(\d{1,2})(?::(\d{1,2})(?:\.(\d{1,3}))?)?)?$/
    );
    if (!match) return null;

    const parts = {
      year: Number(match[1]),
      month: Number(match[2]),
      day: Number(match[3]),
      hour: Number(match[4] || 0),
      minute: Number(match[5] || 0),
      second: Number(match[6] || 0),
      millisecond: Number((match[7] || "0").padEnd(3, "0")),
    };

    if (
      parts.year < 1000 ||
      parts.month < 1 ||
      parts.month > 12 ||
      parts.day < 1 ||
      parts.day > 31 ||
      parts.hour > 23 ||
      parts.minute > 59 ||
      parts.second > 59
    ) {
      return null;
    }

    const testDate = new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
    if (testDate.getUTCMonth() !== parts.month - 1) return null;
    return parts;
  }

  function setDateTimestampResults(seconds, milliseconds) {
    dateResultSeconds.textContent = String(seconds);
    dateResultMilliseconds.textContent = String(milliseconds);
  }

  function updateDateTimestampFromString() {
    const raw = dateStringInput.value.trim();
    if (!raw) {
      dateStringError.textContent = "";
      setDateTimestampResults("—", "—");
      return;
    }

    const parts = parseDateParts(raw);
    if (!parts) {
      dateStringError.textContent = "格式无法识别，请使用 YYYY-MM-DD HH:mm:ss";
      setDateTimestampResults("—", "—");
      return;
    }

    const date = zonedPartsToDate(parts, dateTimezone.value);
    if (Number.isNaN(date.getTime())) {
      dateStringError.textContent = "日期超出可支持范围";
      setDateTimestampResults("—", "—");
      return;
    }

    dateStringError.textContent = "";
    setDateTimestampResults(Math.floor(date.getTime() / 1000), date.getTime());
  }

  function updateDateTimestampFromPicker() {
    if (!datetimePicker.value) {
      if (!dateStringInput.value.trim()) setDateTimestampResults("—", "—");
      return;
    }

    const parts = parseDateParts(datetimePicker.value);
    if (!parts) {
      setDateTimestampResults("—", "—");
      return;
    }

    const date = zonedPartsToDate(parts, dateTimezone.value);
    const seconds = Math.floor(date.getTime() / 1000);
    const milliseconds = date.getTime();
    setDateTimestampResults(seconds, milliseconds);

    if (!dateStringInput.value.trim()) {
      dateStringError.textContent = "";
    }
  }

  function formatPickerValue(date) {
    const pad = (number) => String(number).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
  }

  datetimePicker.addEventListener("input", updateDateTimestampFromPicker);
  dateTimezone.addEventListener("change", () => {
    if (dateStringInput.value.trim()) updateDateTimestampFromString();
    else updateDateTimestampFromPicker();
  });
  dateStringInput.addEventListener("input", updateDateTimestampFromString);
  document.getElementById("use-current-date").addEventListener("click", () => {
    const now = new Date();
    datetimePicker.value = formatPickerValue(now);
    dateStringInput.value = formatPickerValue(now).replace("T", " ");
    updateDateTimestampFromString();
  });

  // Initialize all tool panels with useful demo values.
  const now = new Date();
  timestampInput.value = String(Math.floor(now.getTime() / 1000));
  datetimePicker.value = formatPickerValue(now);
  dateStringInput.value = formatPickerValue(now).replace("T", " ");

  startClock();
  convertTimestamp();
  updateDateTimestampFromString();
})();

