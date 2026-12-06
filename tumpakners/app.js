(() => {
  const STORAGE_KEY = "tumpakners-state-v2";
  const CATEGORIES_FILE = "./categories.txt";

  const remainingTextEl = document.getElementById("remaining-text");
  const progressFillEl = document.getElementById("progress-fill");
  const promptDisplayEl = document.getElementById("prompt-display");
  const btnRoll = document.getElementById("btn-roll");
  const btnReset = document.getElementById("btn-reset");
  const btnHistory = document.getElementById("btn-history");
  const historyCountEl = document.getElementById("history-count");
  const historyEmptyEl = document.getElementById("history-empty");
  const historyListEl = document.getElementById("history-list");
  const sheetBackdrop = document.getElementById("sheet-backdrop");
  const historySheet = document.getElementById("history-sheet");
  const sheetTitleEl = document.getElementById("sheet-title");
  const btnCloseSheet = document.getElementById("btn-close-sheet");

  let categories = [];
  let state = {
    rolled: [],
    currentPrompt: null,
  };

  let resetConfirmTimer = null;

  function vibrate(ms) {
    if (navigator.vibrate) {
      try {
        navigator.vibrate(ms);
      } catch {
        // Ignore on unsupported browsers
      }
    }
  }

  function parsePromptText(text) {
    const seen = new Set();
    const list = [];
    for (const rawLine of text.split(/\r?\n/)) {
      const item = rawLine.trim();
      if (!item) continue;
      const key = item.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      list.push(item);
    }
    return list;
  }

  async function loadCategories() {
    try {
      const response = await fetch(CATEGORIES_FILE, { cache: "no-store" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const text = await response.text();
      const parsed = parsePromptText(text);
      if (parsed.length > 0) return parsed;
    } catch {
      // Fallback for file:// or offline usage
    }
    return Array.isArray(window.FALLBACK_PROMPTS) ? [...window.FALLBACK_PROMPTS] : [];
  }

  function loadSavedState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object" && Array.isArray(parsed.rolled)) {
        state.rolled = parsed.rolled.filter((p) => typeof p === "string");
        state.currentPrompt =
          typeof parsed.currentPrompt === "string" ? parsed.currentPrompt : null;
      }
    } catch {
      // Ignore corrupt storage
    }
  }

  function reconcileState() {
    const validSet = new Set(categories);
    const seen = new Set();
    state.rolled = state.rolled.filter((item) => {
      if (!validSet.has(item) || seen.has(item)) return false;
      seen.add(item);
      return true;
    });
    if (state.currentPrompt && !validSet.has(state.currentPrompt)) {
      state.currentPrompt = state.rolled.length > 0 ? state.rolled[state.rolled.length - 1] : null;
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }

  function getRemaining() {
    const rolledSet = new Set(state.rolled);
    return categories.filter((item) => !rolledSet.has(item));
  }

  function secureRandomInt(max) {
    if (window.crypto && window.crypto.getRandomValues) {
      const arr = new Uint32Array(1);
      const limit = Math.floor(0x100000000 / max) * max;
      let val;
      do {
        window.crypto.getRandomValues(arr);
        val = arr[0];
      } while (val >= limit);
      return val % max;
    }
    return Math.floor(Math.random() * max);
  }

  function cancelResetConfirm() {
    if (resetConfirmTimer) {
      clearTimeout(resetConfirmTimer);
      resetConfirmTimer = null;
    }
    btnReset.classList.remove("is-confirming");
    btnReset.textContent = "Reset";
  }

  function openHistorySheet() {
    sheetBackdrop.hidden = false;
    historySheet.hidden = false;
  }

  function closeHistorySheet() {
    sheetBackdrop.hidden = true;
    historySheet.hidden = true;
  }

  function render() {
    const total = categories.length;
    const remaining = getRemaining();
    const rolledCount = state.rolled.length;

    remainingTextEl.textContent = `${remaining.length} / ${total} left`;
    const pct = total > 0 ? (rolledCount / total) * 100 : 0;
    progressFillEl.style.width = `${pct}%`;

    promptDisplayEl.classList.remove("is-idle", "is-done", "is-long");

    if (state.currentPrompt) {
      if (state.currentPrompt.length >= 28) {
        promptDisplayEl.classList.add("is-long");
      }
      promptDisplayEl.textContent = state.currentPrompt;
    } else if (remaining.length === 0 && total > 0) {
      promptDisplayEl.classList.add("is-done");
      promptDisplayEl.textContent = "All categories rolled! Tap Reset to play again.";
    } else {
      promptDisplayEl.classList.add("is-idle");
      promptDisplayEl.textContent = "Tap Roll to start";
    }

    btnRoll.disabled = remaining.length === 0;
    btnRoll.textContent =
      remaining.length === 0
        ? "No Categories Left"
        : rolledCount === 0
          ? "Roll First Category"
          : "Roll Next Category";

    btnReset.disabled = rolledCount === 0;

    historyCountEl.textContent = String(rolledCount);
    sheetTitleEl.textContent = `Already Rolled (${rolledCount})`;
    historyEmptyEl.hidden = rolledCount > 0;
    historyListEl.innerHTML = "";
    if (rolledCount > 0) {
      const frag = document.createDocumentFragment();
      for (let i = rolledCount - 1; i >= 0; i--) {
        const li = document.createElement("li");
        li.className = "history-item" + (i === rolledCount - 1 ? " is-latest" : "");
        const num = document.createElement("span");
        num.className = "history-num";
        num.textContent = `#${i + 1}`;
        const label = document.createElement("span");
        label.textContent = state.rolled[i];
        li.append(num, label);
        frag.appendChild(li);
      }
      historyListEl.appendChild(frag);
    }
  }

  function rollPrompt() {
    const remaining = getRemaining();
    if (remaining.length === 0) return;

    cancelResetConfirm();
    const chosen = remaining[secureRandomInt(remaining.length)];
    state.rolled.push(chosen);
    state.currentPrompt = chosen;
    vibrate(12);
    saveState();
    render();
  }

  function handleResetClick() {
    if (state.rolled.length === 0) return;

    if (!btnReset.classList.contains("is-confirming")) {
      btnReset.classList.add("is-confirming");
      btnReset.textContent = "Confirm?";
      resetConfirmTimer = setTimeout(cancelResetConfirm, 3800);
      return;
    }

    cancelResetConfirm();
    state.rolled = [];
    state.currentPrompt = null;
    vibrate(25);
    saveState();
    render();
  }

  function bindEvents() {
    btnRoll.addEventListener("click", rollPrompt);
    btnReset.addEventListener("click", handleResetClick);
    btnHistory.addEventListener("click", openHistorySheet);
    btnCloseSheet.addEventListener("click", closeHistorySheet);
    sheetBackdrop.addEventListener("click", closeHistorySheet);

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !historySheet.hidden) {
        closeHistorySheet();
        return;
      }
      if (!historySheet.hidden) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const tag = event.target && event.target.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "BUTTON") return;

      if (event.code === "Space" || event.code === "Enter") {
        event.preventDefault();
        rollPrompt();
      }
    });
  }

  async function init() {
    categories = await loadCategories();
    loadSavedState();
    reconcileState();
    saveState();
    bindEvents();
    render();
  }

  init();
})();
