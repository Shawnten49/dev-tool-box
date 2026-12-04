(function () {
  "use strict";

  const year = document.getElementById("current-year");
  if (year) year.textContent = new Date().getFullYear();

  const toastRegion = document.getElementById("toast-region");

  function showToast(message, type = "success") {
    if (!toastRegion) return;

    const toast = document.createElement("div");
    toast.className = "toast";
    toast.setAttribute("role", "status");

    const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    icon.setAttribute("viewBox", "0 0 24 24");
    icon.setAttribute("fill", "none");
    icon.setAttribute("class", "h-4 w-4");

    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("stroke", "currentColor");
    path.setAttribute("stroke-width", "1.9");
    path.setAttribute("stroke-linecap", "round");
    path.setAttribute("stroke-linejoin", "round");

    if (type === "error") {
      path.setAttribute("d", "M12 8v5m0 3h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z");
      icon.classList.add("text-rose-400");
    } else if (type === "info") {
      path.setAttribute("d", "M12 11v5m0-8h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z");
      icon.classList.add("text-amber-300");
    } else {
      path.setAttribute("d", "m5 12 4 4L19 6");
      icon.classList.add("text-emerald-400");
    }

    icon.appendChild(path);
    const text = document.createElement("span");
    text.textContent = message;
    toast.append(icon, text);
    toastRegion.appendChild(toast);

    window.setTimeout(() => {
      toast.classList.add("is-leaving");
      window.setTimeout(() => toast.remove(), 220);
    }, 1800);
  }

  async function copyText(text) {
    if (!text || text === "—") return false;

    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        const input = document.createElement("textarea");
        input.value = text;
        input.style.position = "fixed";
        input.style.opacity = "0";
        document.body.appendChild(input);
        input.select();
        document.execCommand("copy");
        input.remove();
      }
      return true;
    } catch (error) {
      console.error("Copy failed:", error);
      return false;
    }
  }

  document.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-copy-target]");
    if (!button) return;

    const target = document.getElementById(button.dataset.copyTarget);
    if (!target) return;

    const copied = await copyText(target.textContent.trim());
    if (!copied) {
      showToast("复制失败，请手动选择文本", "error");
      return;
    }

    const originalLabel = button.dataset.originalLabel || button.textContent.trim();
    button.dataset.originalLabel = originalLabel;
    button.textContent = "已复制";
    button.classList.add("is-copied");
    showToast(`${button.dataset.copyLabel || "内容"}已复制`);

    window.clearTimeout(button.copyTimeout);
    button.copyTimeout = window.setTimeout(() => {
      button.textContent = originalLabel;
      button.classList.remove("is-copied");
    }, 1500);
  });

  window.DevToolBox = {
    copyText,
    showToast,
  };
})();

