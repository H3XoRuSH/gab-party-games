<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive, ref } from 'vue'
import { RouterLink } from 'vue-router'
import HistorySheet from '../components/HistorySheet.vue'
import GameStamp from '../components/GameStamp.vue'
import finalsRaw from '../data/no-touching-lips/finals.txt?raw'
import groupStageRaw from '../data/no-touching-lips/group-stage.txt?raw'
import { parseLineList, reconcileRolledItems, secureRandomInt, vibrate } from '../utils/game'

type DatasetKey = 'groupStage' | 'finals'

interface DatasetState {
  rolled: string[]
  currentWord: string | null
}

interface PersistedState {
  activeDataset: DatasetKey
  highlightPBM: boolean
  datasets: Record<DatasetKey, DatasetState>
}

interface WordCharToken {
  char: string
  isPbm: boolean
}

const STORAGE_KEY = 'no-touching-lips-state-v1'
const DATASET_KEYS: readonly DatasetKey[] = ['groupStage', 'finals']

const DATASET_LABELS: Record<DatasetKey, string> = {
  groupStage: 'Group Stage',
  finals: 'Finals',
}

const wordLists: Record<DatasetKey, readonly string[]> = {
  groupStage: parseLineList(groupStageRaw),
  finals: parseLineList(finalsRaw),
}

function loadInitialState(): PersistedState {
  const initial: PersistedState = {
    activeDataset: 'groupStage',
    highlightPBM: false,
    datasets: {
      groupStage: { rolled: [], currentWord: null },
      finals: { rolled: [], currentWord: null },
    },
  }

  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed: unknown = JSON.parse(raw)
      if (parsed && typeof parsed === 'object') {
        const data = parsed as Record<string, unknown>
        if (data.activeDataset === 'groupStage' || data.activeDataset === 'finals') {
          initial.activeDataset = data.activeDataset
        }
        if (typeof data.highlightPBM === 'boolean') {
          initial.highlightPBM = data.highlightPBM
        }
        const savedDatasets = data.datasets as Record<string, unknown> | undefined
        if (savedDatasets && typeof savedDatasets === 'object') {
          for (const key of DATASET_KEYS) {
            const ds = savedDatasets[key] as Record<string, unknown> | undefined
            if (ds && typeof ds === 'object' && Array.isArray(ds.rolled)) {
              const rolled = ds.rolled.filter((w): w is string => typeof w === 'string')
              const currentWord = typeof ds.currentWord === 'string' ? ds.currentWord : null
              const reconciled = reconcileRolledItems(wordLists[key], rolled, currentWord)
              initial.datasets[key] = {
                rolled: reconciled.rolled,
                currentWord: reconciled.current,
              }
            }
          }
        }
      }
    }
  } catch {
    // Ignore corrupt storage
  }

  return initial
}

const state = reactive<PersistedState>(loadInitialState())
const isHidden = ref(false)
const isHistoryOpen = ref(false)
const isResetConfirming = ref(false)
const isResetting = ref(false)
const dealSeq = ref(0)
const hideSeq = ref(0)
const badgeAnim = ref<'none' | 'bump' | 'reset'>('none')

let resetConfirmTimer: ReturnType<typeof setTimeout> | null = null
let resetAnimTimer: ReturnType<typeof setTimeout> | null = null

function saveState(): void {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        activeDataset: state.activeDataset,
        highlightPBM: state.highlightPBM,
        datasets: state.datasets,
      }),
    )
  } catch {
    // Ignore storage quota errors
  }
}

function getRemainingWords(key: DatasetKey): string[] {
  const rolledSet = new Set(state.datasets[key].rolled)
  return wordLists[key].filter((word) => !rolledSet.has(word))
}

const activeState = computed(() => state.datasets[state.activeDataset])
const activeTotal = computed(() => wordLists[state.activeDataset].length)
const activeRemaining = computed(() => getRemainingWords(state.activeDataset))
const activeRolledCount = computed(() => activeState.value.rolled.length)

const groupRemainingCount = computed(() => getRemainingWords('groupStage').length)
const finalsRemainingCount = computed(() => getRemainingWords('finals').length)

const progressPercent = computed(() =>
  activeTotal.value > 0 ? (activeRolledCount.value / activeTotal.value) * 100 : 0,
)

const activeStageLabel = computed(() => DATASET_LABELS[state.activeDataset])

const wordSizeClass = computed(() => {
  const word = activeState.value.currentWord
  if (!word || isHidden.value) return ''
  if (word.length >= 10) return 'is-long'
  if (word.length >= 7) return 'is-medium'
  return ''
})

const wordTokens = computed<WordCharToken[]>(() => {
  const word = activeState.value.currentWord
  if (!word) return []
  return Array.from(word, (char) => ({
    char,
    isPbm: /[pbmPBM]/.test(char),
  }))
})

const isAllDone = computed(
  () => !activeState.value.currentWord && activeRemaining.value.length === 0 && activeTotal.value > 0,
)

const rollButtonLabel = computed(() => {
  if (activeRemaining.value.length === 0) return 'No Words Left'
  return activeRolledCount.value === 0 ? 'Roll First Word' : 'Roll Next Word'
})

const historySheetTitle = computed(
  () => `${activeStageLabel.value} \u2014 Rolled (${activeRolledCount.value})`,
)

function cancelResetConfirm(): void {
  if (resetConfirmTimer !== null) {
    clearTimeout(resetConfirmTimer)
    resetConfirmTimer = null
  }
  isResetConfirming.value = false
}

function clearResetAnim(): void {
  if (resetAnimTimer !== null) {
    clearTimeout(resetAnimTimer)
    resetAnimTimer = null
  }
  isResetting.value = false
}

function triggerResetSweep(): void {
  clearResetAnim()
  isResetting.value = true
  resetAnimTimer = setTimeout(() => {
    resetAnimTimer = null
    isResetting.value = false
  }, 380)
}

function rollWord(): void {
  const remaining = activeRemaining.value
  if (remaining.length === 0) return

  cancelResetConfirm()
  clearResetAnim()
  isHidden.value = false

  const chosen = remaining[secureRandomInt(remaining.length)]
  if (!chosen) return

  state.datasets[state.activeDataset].rolled.push(chosen)
  state.datasets[state.activeDataset].currentWord = chosen
  dealSeq.value += 1
  badgeAnim.value = 'bump'
  vibrate(12)
  saveState()
}

function handleResetClick(): void {
  if (activeRolledCount.value === 0) return

  if (!isResetConfirming.value) {
    isResetConfirming.value = true
    resetConfirmTimer = setTimeout(cancelResetConfirm, 3800)
    return
  }

  cancelResetConfirm()
  state.datasets[state.activeDataset].rolled = []
  state.datasets[state.activeDataset].currentWord = null
  isHidden.value = false
  badgeAnim.value = 'reset'
  triggerResetSweep()
  vibrate(25)
  saveState()
}

function switchDataset(nextKey: DatasetKey): void {
  if (nextKey === state.activeDataset) return
  cancelResetConfirm()
  clearResetAnim()
  isHistoryOpen.value = false
  state.activeDataset = nextKey
  isHidden.value = false
  badgeAnim.value = 'none'
  hideSeq.value += 1
  saveState()
}

function toggleHide(): void {
  if (!activeState.value.currentWord) return
  isHidden.value = !isHidden.value
  hideSeq.value += 1
}

function toggleHighlight(): void {
  state.highlightPBM = !state.highlightPBM
  saveState()
}

function handleKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && isHistoryOpen.value) {
    isHistoryOpen.value = false
    return
  }
  if (isHistoryOpen.value) return
  if (event.metaKey || event.ctrlKey || event.altKey) return

  const tag = (event.target as HTMLElement | null)?.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA') return

  if (event.code === 'Space' || event.code === 'Enter') {
    if (tag === 'BUTTON' || tag === 'A') return
    event.preventDefault()
    rollWord()
  } else if (event.key === 'h' || event.key === 'H') {
    if (!activeState.value.currentWord) return
    event.preventDefault()
    toggleHide()
  }
}

onMounted(() => {
  saveState()
  document.addEventListener('keydown', handleKeydown)
})

onUnmounted(() => {
  cancelResetConfirm()
  clearResetAnim()
  document.removeEventListener('keydown', handleKeydown)
})
</script>

<template>
  <div class="game-shell" :data-mode="state.activeDataset">
    <main class="app">
      <!-- Top Bar -->
      <header class="topbar">
        <div class="topbar-nav">
          <RouterLink class="btn-back" to="/" aria-label="Back to Gab Party Games">
            &larr; Games
          </RouterLink>
          <button
            type="button"
            class="btn-reset"
            :class="{ 'is-confirming': isResetConfirming }"
            :disabled="activeRolledCount === 0"
            :aria-label="isResetConfirming ? 'Confirm reset current stage' : 'Reset current stage'"
            @click="handleResetClick"
          >
            {{ isResetConfirming ? 'Confirm?' : 'Reset' }}
          </button>
        </div>
        <div class="brand">
          <GameStamp game="no-touching-lips" />
          <div class="brand-text">
            <h1 class="title">No Touching Lips</h1>
            <p class="subtitle">Sabihin, bawal magdikit ang labi</p>
          </div>
        </div>
      </header>

      <!-- Dataset Switcher -->
      <div class="dataset-switcher" role="group" aria-label="Game stage">
        <button
          type="button"
          class="tab-btn"
          :class="{ active: state.activeDataset === 'groupStage' }"
          :aria-pressed="state.activeDataset === 'groupStage'"
          @click="switchDataset('groupStage')"
        >
          <span class="tab-label">Group Stage</span>
          <span class="tab-count">{{ groupRemainingCount }} / {{ wordLists.groupStage.length }}</span>
        </button>
        <button
          type="button"
          class="tab-btn"
          :class="{ active: state.activeDataset === 'finals' }"
          :aria-pressed="state.activeDataset === 'finals'"
          @click="switchDataset('finals')"
        >
          <span class="tab-label">Finals</span>
          <span class="tab-count">{{ finalsRemainingCount }} / {{ wordLists.finals.length }}</span>
        </button>
      </div>

      <!-- Main Card Deck -->
      <section class="stage-card" :class="{ 'is-resetting': isResetting }">
        <div class="progress-track" aria-hidden="true">
          <div class="progress-fill" :style="{ transform: `scaleX(${progressPercent / 100})` }" />
        </div>

        <div class="stage-meta">
          <span class="remaining-text">{{ activeRemaining.length }} left</span>
        </div>

        <div class="word-viewport" aria-live="polite">
          <div
            v-if="activeState.currentWord && isHidden"
            :key="`hidden-${hideSeq}`"
            class="word-display is-hidden is-hide-flip"
            aria-label="Word hidden"
          >
            <span aria-hidden="true">&bull;&bull;&bull;&bull;&bull;&bull;</span>
          </div>
          <div
            v-else-if="activeState.currentWord"
            :key="`${state.activeDataset}-${dealSeq}-${hideSeq}`"
            class="word-display"
            :class="[wordSizeClass, { 'is-dealing': dealSeq > 0, 'is-hide-flip': dealSeq === 0 && hideSeq > 0 }]"
            :aria-label="state.highlightPBM ? activeState.currentWord : undefined"
          >
            <template v-if="state.highlightPBM">
              <span aria-hidden="true">
                <template v-for="(token, idx) in wordTokens" :key="idx">
                  <span v-if="token.isPbm" class="pbm-char">{{ token.char }}</span>
                  <template v-else>{{ token.char }}</template>
                </template>
              </span>
            </template>
            <template v-else>{{ activeState.currentWord }}</template>
          </div>
          <div v-else-if="isAllDone" key="done" class="word-display is-done">
            All words rolled! Tap Reset to play again.
          </div>
          <div v-else key="idle" class="word-display is-idle">
            Tap Roll to start!
          </div>
        </div>

        <div class="stage-tools">
          <button
            type="button"
            class="chip-btn"
            :aria-pressed="isHidden"
            :disabled="!activeState.currentWord"
            @click="toggleHide"
          >
            <span>{{ isHidden ? 'Show' : 'Hide' }}</span>
          </button>
          <button
            type="button"
            class="chip-btn"
            :aria-pressed="state.highlightPBM"
            @click="toggleHighlight"
          >
            Mark P &middot; B &middot; M
          </button>
        </div>
      </section>

      <!-- Bottom Thumb-Zone Dock -->
      <footer class="bottom-dock">
        <button type="button" class="btn-history" @click="isHistoryOpen = true">
          <span>Already Rolled</span>
          <span
            :key="`${state.activeDataset}-${activeRolledCount}-${badgeAnim}`"
            class="history-badge"
            :class="{
              'is-bumped': badgeAnim === 'bump',
              'is-reset-drop': badgeAnim === 'reset',
            }"
          >
            {{ activeRolledCount }}
          </span>
        </button>

        <button
          type="button"
          class="btn-roll"
          :disabled="activeRemaining.length === 0"
          @click="rollWord"
        >
          {{ rollButtonLabel }}
        </button>
      </footer>
    </main>

    <HistorySheet
      :open="isHistoryOpen"
      :title="historySheetTitle"
      empty-text="No words rolled yet in this stage."
      :items="activeState.rolled"
      layout="wrap"
      @close="isHistoryOpen = false"
    />
  </div>
</template>

<style scoped>
.game-shell {
  /* Group Stage — flat vermilion */
  --accent: #e85d3f;
  --accent-ink: #121110;
  --accent-tint: #321f1a;
  --accent-mark: #ff7e61;

  width: 100%;
  min-height: 100svh;
  min-height: 100dvh;
  display: flex;
  justify-content: center;
}

.game-shell[data-mode="finals"] {
  /* Finals — flat gold */
  --accent: #f0b429;
  --accent-ink: #121110;
  --accent-tint: #312814;
  --accent-mark: #f6c445;
}

.app {
  width: 100%;
  max-width: 460px;
  min-height: 100svh;
  min-height: 100dvh;
  padding:
    max(14px, env(safe-area-inset-top))
    16px
    max(16px, env(safe-area-inset-bottom));
  display: flex;
  flex-direction: column;
  gap: 12px;
}

/* Top Bar */
.topbar {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-bottom: 2px;
}

.topbar-nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.btn-back {
  display: inline-flex;
  align-items: center;
  text-decoration: none;
  border: 1.5px solid var(--border);
  border-radius: 10px;
  padding: 8px 14px;
  min-height: 44px;
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--ink-muted);
  background: var(--surface);
  user-select: none;
}

.btn-back:active {
  color: var(--ink);
  background: var(--surface-hover);
}

.brand {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.brand-text {
  min-width: 0;
}

.title {
  margin: 0;
  font-size: 1.45rem;
  font-weight: 800;
  line-height: 1.05;
  letter-spacing: -0.03em;
  color: var(--ink);
}

.subtitle {
  margin: 3px 0 0;
  font-size: 0.8rem;
  font-weight: 500;
  color: var(--ink-muted);
}

.btn-reset {
  appearance: none;
  border: 1.5px solid var(--border-strong);
  border-radius: 10px;
  padding: 8px 14px;
  min-height: 44px;
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--ink);
  background: var(--surface);
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
}

.btn-reset:active:not(:disabled) {
  background: var(--surface-hover);
}

.btn-reset.is-confirming {
  background: var(--danger);
  border-color: var(--danger);
  color: #ffffff;
}

.btn-reset:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

/* Segmented Dataset Switcher */
.dataset-switcher {
  display: grid;
  grid-template-columns: 1fr 1fr;
  border: 1.5px solid var(--border-strong);
  border-radius: 12px;
  background: var(--surface);
  overflow: hidden;
}

.tab-btn {
  appearance: none;
  border: 0;
  padding: 10px 10px;
  min-height: 52px;
  background: transparent;
  color: var(--ink-muted);
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
}

.tab-btn + .tab-btn {
  border-left: 1.5px solid var(--border-strong);
}

.tab-btn.active {
  background: var(--accent);
  color: var(--accent-ink);
}

.tab-btn:focus-visible {
  outline-offset: -3px;
}

.tab-btn.active:focus-visible {
  outline-color: var(--accent-ink);
}

.tab-label {
  font-weight: 800;
  font-size: 0.94rem;
  line-height: 1.1;
  letter-spacing: -0.01em;
}

.tab-count {
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
  font-size: 0.72rem;
  font-weight: 600;
}

/* Main Word Card — Matte Dark Deck */
.stage-card {
  position: relative;
  flex: 1;
  min-height: 0;
  background: var(--card);
  color: var(--ink);
  border: 1.5px solid var(--border-strong);
  border-radius: 16px;
  box-shadow: 0 5px 0 var(--shadow-ink);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.progress-track {
  margin: 14px 18px 0;
  height: 4px;
  border-radius: 999px;
  background: var(--surface);
  overflow: hidden;
  flex-shrink: 0;
}

.progress-fill {
  height: 100%;
  width: 100%;
  background: var(--accent);
  transform-origin: left center;
  transition: transform 0.2s ease;
}

.stage-meta {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  padding: 10px 18px 0;
}

.remaining-text {
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--ink-muted);
}

.word-viewport {
  flex: 1;
  min-height: 120px;
  display: flex;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 12px 18px;
}

.word-display {
  font-size: clamp(2.8rem, 13vw, 4.4rem);
  font-weight: 800;
  line-height: 1.05;
  letter-spacing: -0.03em;
  color: var(--ink);
  word-break: break-word;
  user-select: none;
}

.word-display.is-medium {
  font-size: clamp(2.3rem, 10.2vw, 3.6rem);
}

.word-display.is-long {
  font-size: clamp(1.9rem, 8.2vw, 3rem);
}

.word-display.is-idle {
  font-size: 1.2rem;
  font-weight: 600;
  letter-spacing: -0.01em;
  color: var(--ink-muted);
}

.word-display.is-done {
  font-size: 1.15rem;
  font-weight: 700;
  letter-spacing: -0.01em;
  color: var(--accent-mark);
}

.word-display.is-hidden {
  font-family: var(--font-mono);
  letter-spacing: 0.2em;
  color: var(--ink-muted);
}

.pbm-char {
  color: var(--accent-mark);
  text-decoration: underline;
  text-decoration-thickness: 3px;
  text-underline-offset: 5px;
}

.stage-tools {
  display: grid;
  grid-template-columns: 1fr 1fr;
  border-top: 1.5px solid var(--border);
}

.chip-btn {
  appearance: none;
  border: 0;
  background: transparent;
  color: var(--ink-muted);
  padding: 12px 10px;
  min-height: 44px;
  font-size: 0.82rem;
  font-weight: 700;
  cursor: pointer;
}

.chip-btn + .chip-btn {
  border-left: 1.5px solid var(--border);
}

.chip-btn:first-child {
  border-bottom-left-radius: 14px;
}

.chip-btn:last-child {
  border-bottom-right-radius: 14px;
}

.chip-btn:focus-visible {
  outline-offset: -3px;
}

.chip-btn:active:not(:disabled) {
  background: var(--surface-hover);
}

.chip-btn:disabled {
  opacity: 0.38;
  cursor: not-allowed;
}

.chip-btn[aria-pressed="true"] {
  background: var(--accent-tint);
  color: var(--accent-mark);
}

/* Bottom Thumb-Zone Dock */
.bottom-dock {
  display: flex;
  flex-direction: column;
  gap: 10px;
  flex-shrink: 0;
  padding-top: 2px;
}

.btn-history {
  appearance: none;
  width: 100%;
  border: 1.5px solid var(--border);
  border-radius: 12px;
  padding: 10px 14px;
  min-height: 44px;
  background: var(--surface);
  color: var(--ink);
  font-size: 0.86rem;
  font-weight: 700;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.btn-history:active {
  background: var(--surface-hover);
}

.history-badge {
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
  padding: 2px 9px;
  border-radius: 6px;
  background: var(--card);
  border: 1px solid var(--border-strong);
  font-size: 0.76rem;
  font-weight: 600;
  color: var(--ink);
}

.btn-roll {
  appearance: none;
  width: 100%;
  border: 1.5px solid var(--shadow-ink);
  border-radius: 14px;
  padding: 17px 20px;
  min-height: 60px;
  font-size: 1.18rem;
  font-weight: 800;
  letter-spacing: -0.01em;
  color: var(--accent-ink);
  background: var(--accent);
  box-shadow: 0 4px 0 var(--shadow-ink);
  cursor: pointer;
  transform: translateY(0);
}

.btn-roll:active:not(:disabled) {
  transform: translateY(3px);
  box-shadow: 0 1px 0 var(--shadow-ink);
}

.btn-roll:disabled {
  opacity: 0.4;
  cursor: not-allowed;
  box-shadow: none;
  transform: translateY(2px);
}

/* Short viewport phones */
@media (max-height: 620px) {
  .app {
    gap: 8px;
  }

  .btn-roll {
    min-height: 52px;
    padding: 13px 18px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .progress-fill {
    transition: none;
  }
}
</style>
