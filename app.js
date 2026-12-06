(() => {
  const STORAGE_KEY = "no-touching-lips-state-v1";

  const DATASETS_META = {
    groupStage: {
      label: "Group Stage",
      file: "./group-stage.txt",
    },
    finals: {
      label: "Finals",
      file: "./finals.txt",
    },
  };

  // DOM elements
  const tabButtons = document.querySelectorAll(".tab-btn");
  const countGroupEl = document.getElementById("count-groupStage");
  const countFinalsEl = document.getElementById("count-finals");
  const stageBadgeEl = document.getElementById("stage-badge");
  const remainingTextEl = document.getElementById("remaining-text");
  const progressFillEl = document.getElementById("progress-fill");
  const wordDisplayEl = document.getElementById("word-display");
  const btnRoll = document.getElementById("btn-roll");
  const btnReset = document.getElementById("btn-reset");
  const btnHide = document.getElementById("btn-hide");
  const hideLabelEl = document.getElementById("hide-label");
  const btnHighlight = document.getElementById("btn-highlight");
  const btnHistory = document.getElementById("btn-history");
  const historyCountEl = document.getElementById("history-count");
  const historyEmptyEl = document.getElementById("history-empty");
  const historyListEl = document.getElementById("history-list");
  const sheetBackdrop = document.getElementById("sheet-backdrop");
  const historySheet = document.getElementById("history-sheet");
  const sheetTitleEl = document.getElementById("sheet-title");
  const btnCloseSheet = document.getElementById("btn-close-sheet");

  // App state
  const wordLists = {
    groupStage: [],
    finals: [],
  };

  let state = {
    activeDataset: "groupStage",
    highlightPBM: false,
    hidden: false,
    datasets: {
      groupStage: { rolled: [], currentWord: null },
      finals: { rolled: [], currentWord: null },
    },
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

  function parseWordText(text) {
    const seen = new Set();
    const words = [];
    for (const rawLine of text.split(/\r?\n/)) {
      const word = rawLine.trim();
      if (!word) continue;
      const key = word.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      words.push(word);
    }
    return words;
  }

  async function loadDatasetWords(key) {
    const meta = DATASETS_META[key];
    try {
      const response = await fetch(meta.file, { cache: "no-store" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const text = await response.text();
      const parsed = parseWordText(text);
      if (parsed.length > 0) return parsed;
    } catch {
      // Fallback for file:// or offline usage
    }
    const fallback = window.FALLBACK_DATASETS && window.FALLBACK_DATASETS[key];
    return Array.isArray(fallback) ? [...fallback] : [];
  }

  function loadSavedState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        if (parsed.activeDataset === "groupStage" || parsed.activeDataset === "finals") {
          state.activeDataset = parsed.activeDataset;
        }
        if (typeof parsed.highlightPBM === "boolean") {
          state.highlightPBM = parsed.highlightPBM;
        }
        for (const key of ["groupStage", "finals"]) {
          const saved = parsed.datasets && parsed.datasets[key];
          if (saved && Array.isArray(saved.rolled)) {
            state.datasets[key].rolled = saved.rolled.filter((w) => typeof w === "string");
            state.datasets[key].currentWord =
              typeof saved.currentWord === "string" ? saved.currentWord : null;
          }
        }
      }
    } catch {
      // Ignore corrupt storage
    }
  }

  function reconcileStateWithWordLists() {
    for (const key of ["groupStage", "finals"]) {
      const validSet = new Set(wordLists[key]);
      const ds = state.datasets[key];
      const uniqueRolled = [];
      const seen = new Set();
      for (const word of ds.rolled) {
        if (validSet.has(word) && !seen.has(word)) {
          seen.add(word);
          uniqueRolled.push(word);
        }
      }
      ds.rolled = uniqueRolled;
      if (ds.currentWord && !validSet.has(ds.currentWord)) {
        ds.currentWord = ds.rolled.length > 0 ? ds.rolled[ds.rolled.length - 1] : null;
      }
    }
  }

  function saveState() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          activeDataset: state.activeDataset,
          highlightPBM: state.highlightPBM,
          datasets: state.datasets,
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }

  function getRemainingWords(key) {
    const rolledSet = new Set(state.datasets[key].rolled);
    return wordLists[key].filter((word) => !rolledSet.has(word));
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

  function renderWordContent(word) {
    wordDisplayEl.innerHTML = "";
    if (!state.highlightPBM) {
      wordDisplayEl.textContent = word;
      return;
    }
    const fragment = document.createDocumentFragment();
    for (const ch of word) {
      if (/[pbmPBM]/.test(ch)) {
        const span = document.createElement("span");
        span.className = "pbm-char";
        span.textContent = ch;
        fragment.appendChild(span);
      } else {
        fragment.appendChild(document.createTextNode(ch));
      }
    }
    wordDisplayEl.appendChild(fragment);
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
    const key = state.activeDataset;
    const ds = state.datasets[key];
    const total = wordLists[key].length;
    const remaining = getRemainingWords(key);
    const rolledCount = ds.rolled.length;

    // Theme mode
    document.body.dataset.mode = key;

    // Tabs & counts
    for (const btn of tabButtons) {
      const isSelected = btn.dataset.dataset === key;
      btn.classList.toggle("active", isSelected);
      btn.setAttribute("aria-selected", String(isSelected));
    }

    const gRem = getRemainingWords("groupStage").length;
    const fRem = getRemainingWords("finals").length;
    countGroupEl.textContent = `${gRem} / ${wordLists.groupStage.length}`;
    countFinalsEl.textContent = `${fRem} / ${wordLists.finals.length}`;

    // Stage meta & progress
    stageBadgeEl.textContent = DATASETS_META[key].label;
    remainingTextEl.textContent = `${remaining.length} left`;
    const pct = total > 0 ? (rolledCount / total) * 100 : 0;
    progressFillEl.style.width = `${pct}%`;

    // Word display
    wordDisplayEl.classList.remove("is-idle", "is-done", "is-hidden", "is-medium", "is-long");

    if (ds.currentWord) {
      if (state.hidden) {
        wordDisplayEl.classList.add("is-hidden");
        wordDisplayEl.textContent = "\u2022\u2022\u2022\u2022\u2022\u2022";
      } else {
        if (ds.currentWord.length >= 10) {
          wordDisplayEl.classList.add("is-long");
        } else if (ds.currentWord.length >= 7) {
          wordDisplayEl.classList.add("is-medium");
        }
        renderWordContent(ds.currentWord);
      }
    } else if (remaining.length === 0 && total > 0) {
      wordDisplayEl.classList.add("is-done");
      wordDisplayEl.textContent = "All words rolled! Tap Reset to play again.";
    } else {
      wordDisplayEl.classList.add("is-idle");
      wordDisplayEl.textContent = "Tap Roll to start!";
    }

    // Tool buttons
    btnHide.setAttribute("aria-pressed", String(state.hidden));
    hideLabelEl.textContent = state.hidden ? "Show" : "Hide";
    btnHide.disabled = !ds.currentWord;

    btnHighlight.setAttribute("aria-pressed", String(state.highlightPBM));

    // Action buttons
    btnRoll.disabled = remaining.length === 0;
    btnRoll.textContent =
      remaining.length === 0
        ? "No Words Left"
        : rolledCount === 0
          ? "Roll First Word"
          : "Roll Next Word";

    btnReset.disabled = rolledCount === 0;

    // History sheet content
    historyCountEl.textContent = String(rolledCount);
    sheetTitleEl.textContent = `${DATASETS_META[key].label} — Rolled (${rolledCount})`;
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
        label.textContent = ds.rolled[i];
        li.append(num, label);
        frag.appendChild(li);
      }
      historyListEl.appendChild(frag);
    }
  }

  function rollWord() {
    const key = state.activeDataset;
    const remaining = getRemainingWords(key);
    if (remaining.length === 0) return;

    cancelResetConfirm();
    state.hidden = false;

    const chosen = remaining[secureRandomInt(remaining.length)];
    state.datasets[key].rolled.push(chosen);
    state.datasets[key].currentWord = chosen;
    vibrate(12);
    saveState();
    render();
  }

  function handleResetClick() {
    const key = state.activeDataset;
    if (state.datasets[key].rolled.length === 0) return;

    if (!btnReset.classList.contains("is-confirming")) {
      btnReset.classList.add("is-confirming");
      btnReset.textContent = "Confirm?";
      resetConfirmTimer = setTimeout(cancelResetConfirm, 3800);
      return;
    }

    cancelResetConfirm();
    state.datasets[key].rolled = [];
    state.datasets[key].currentWord = null;
    state.hidden = false;
    vibrate(25);
    saveState();
    render();
  }

  function switchDataset(nextKey) {
    if (nextKey === state.activeDataset) return;
    cancelResetConfirm();
    closeHistorySheet();
    state.activeDataset = nextKey;
    state.hidden = false;
    saveState();
    render();
  }

  function bindEvents() {
    for (const btn of tabButtons) {
      btn.addEventListener("click", () => switchDataset(btn.dataset.dataset));
    }

    btnRoll.addEventListener("click", rollWord);
    btnReset.addEventListener("click", handleResetClick);

    btnHide.addEventListener("click", () => {
      if (!state.datasets[state.activeDataset].currentWord) return;
      state.hidden = !state.hidden;
      render();
    });

    btnHighlight.addEventListener("click", () => {
      state.highlightPBM = !state.highlightPBM;
      saveState();
      render();
    });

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
      if (tag === "INPUT" || tag === "TEXTAREA") return;

      if (event.code === "Space" || event.code === "Enter") {
        if (tag === "BUTTON") return;
        event.preventDefault();
        rollWord();
      } else if (event.key === "h" || event.key === "H") {
        if (!state.datasets[state.activeDataset].currentWord) return;
        event.preventDefault();
        state.hidden = !state.hidden;
        render();
      }
    });
  }

  async function init() {
    const [groupWords, finalsWords] = await Promise.all([
      loadDatasetWords("groupStage"),
      loadDatasetWords("finals"),
    ]);

    wordLists.groupStage = groupWords;
    wordLists.finals = finalsWords;

    loadSavedState();
    reconcileStateWithWordLists();
    saveState();
    bindEvents();
    render();
  }

  init();
})();
