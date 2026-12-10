<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import HistorySheet from '../components/HistorySheet.vue'
import GameStamp from '../components/GameStamp.vue'
import wordsRaw from '../data/pinoy-henyo/words.txt?raw'
import { parseLineList, secureRandomInt, vibrate } from '../utils/game'
import { prefersReducedMotion } from '../utils/transition'

interface RolledEntry {
  word: string
  solved: boolean
  solvedMs: number | null
}

interface PersistedState {
  currentWord: string | null
  rolled: RolledEntry[]
}

const STORAGE_KEY = 'pinoy-henyo-state-v2'
const TWO_MINUTE_MS = 120_000

const wordList: readonly string[] = parseLineList(wordsRaw)
const validWordSet = new Set(wordList)

function loadInitialState(): PersistedState {
  const initial: PersistedState = {
    currentWord: null,
    rolled: [],
  }

  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed: unknown = JSON.parse(raw)
      if (parsed && typeof parsed === 'object') {
        const data = parsed as Record<string, unknown>

        if (Array.isArray(data.rolled)) {
          const seen = new Set<string>()
          const validRolled: RolledEntry[] = []

          for (const item of data.rolled) {
            if (!item || typeof item !== 'object') continue
            const rec = item as Record<string, unknown>
            if (typeof rec.word !== 'string' || !validWordSet.has(rec.word) || seen.has(rec.word)) {
              continue
            }

            seen.add(rec.word)
            const solved = rec.solved === true
            const solvedMs =
              solved &&
              typeof rec.solvedMs === 'number' &&
              Number.isFinite(rec.solvedMs) &&
              rec.solvedMs >= 0
                ? rec.solvedMs
                : null

            validRolled.push({
              word: rec.word,
              solved,
              solvedMs,
            })
          }

          initial.rolled = validRolled
        }

        if (
          typeof data.currentWord === 'string' &&
          initial.rolled.some((entry) => entry.word === data.currentWord)
        ) {
          initial.currentWord = data.currentWord
        } else if (initial.rolled.length > 0) {
          initial.currentWord = initial.rolled[initial.rolled.length - 1]?.word ?? null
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
const isForeheadOpen = ref(false)
const isForeheadRendered = ref(false)
const foreheadPhase = ref<'closed' | 'opening' | 'open' | 'closing'>('closed')
const isForeheadRotated = ref(false)
const isResetConfirming = ref(false)
const isResetting = ref(false)
const dealSeq = ref(0)
const hideSeq = ref(0)
const badgeAnim = ref<'none' | 'bump' | 'reset'>('none')
const isPortrait = ref(
  typeof window !== 'undefined' ? window.innerHeight >= window.innerWidth : true,
)
const foreheadDialogRef = ref<HTMLDialogElement | null>(null)
let previousForeheadFocus: HTMLElement | null = null
let resetAnimTimer: ReturnType<typeof setTimeout> | null = null
let foreheadCloseTimer: ReturnType<typeof setTimeout> | null = null
let foreheadRafA: number | null = null
let foreheadRafB: number | null = null

// Round stopwatch state
const elapsedMs = ref(0)
const isTimerRunning = ref(false)
let timerStartedAt = 0
let timerAccumulatedMs = 0
let lastTimerPaint = -Infinity
let timerRafId: number | null = null
let alertedTwoMinutes = false
let resetConfirmTimer: ReturnType<typeof setTimeout> | null = null
let wakeLock: { release: () => Promise<void> } | null = null

function saveState(): void {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        currentWord: state.currentWord,
        rolled: state.rolled,
      }),
    )
  } catch {
    // Ignore storage quota errors
  }
}

function formatDuration(ms: number): string {
  const safeMs = Math.max(0, Math.floor(ms))
  const minutes = Math.floor(safeMs / 60_000)
  const seconds = Math.floor((safeMs % 60_000) / 1000)
  const millis = safeMs % 1000
  return `${minutes}:${seconds.toString().padStart(2, '0')}.${millis.toString().padStart(3, '0')}`
}

const remaining = computed(() => {
  const rolledSet = new Set(state.rolled.map((entry) => entry.word))
  return wordList.filter((word) => !rolledSet.has(word))
})

const rolledCount = computed(() => state.rolled.length)

const solvedCount = computed(() => state.rolled.filter((entry) => entry.solved).length)

const currentEntry = computed<RolledEntry | null>(() => {
  if (!state.currentWord) return null
  return state.rolled.find((entry) => entry.word === state.currentWord) ?? null
})

const progressPercent = computed(() =>
  wordList.length > 0 ? (rolledCount.value / wordList.length) * 100 : 0,
)

const wordSizeClass = computed(() => {
  const word = currentEntry.value?.word
  if (!word || isHidden.value) return ''
  if (word.length >= 15) return 'is-xl-long'
  if (word.length >= 11) return 'is-long'
  if (word.length >= 8) return 'is-medium'
  return ''
})

const foreheadWordSizeClass = computed(() => {
  const word = currentEntry.value?.word
  if (!word) return ''
  if (word.length >= 15) return 'is-xl-long'
  if (word.length >= 10) return 'is-long'
  return ''
})

const isAllDone = computed(
  () => !currentEntry.value && remaining.value.length === 0 && wordList.length > 0,
)

const rollButtonLabel = computed(() => {
  if (remaining.value.length === 0) return 'No Words Left'
  return rolledCount.value === 0 ? 'Roll First Word' : 'Roll Next Word'
})

const displayElapsedMs = computed(() => {
  const entry = currentEntry.value
  if (entry?.solved && entry.solvedMs !== null) {
    return entry.solvedMs
  }
  return elapsedMs.value
})

const formattedTimer = computed(() => formatDuration(displayElapsedMs.value))

const isOverTwoMinutes = computed(
  () => !currentEntry.value?.solved && displayElapsedMs.value >= TWO_MINUTE_MS,
)

const timerButtonLabel = computed(() => {
  if (isTimerRunning.value) return 'Pause'
  return elapsedMs.value > 0 ? 'Resume' : 'Start'
})

const historyItems = computed<string[]>(() =>
  state.rolled.map((entry) => {
    if (entry.solved) {
      const timeTag = entry.solvedMs !== null ? formatDuration(entry.solvedMs) : 'Tama!'
      return `${entry.word} \u2014 ${timeTag}`
    }
    return entry.word
  }),
)

const historySheetTitle = computed(() => {
  const solvedPart = solvedCount.value > 0 ? ` \u00b7 ${solvedCount.value} solved` : ''
  return `Already Rolled (${rolledCount.value}${solvedPart})`
})

const shouldRotateForehead = computed(() => isForeheadRotated.value && isPortrait.value)

function stopTimerLoop(): void {
  if (timerRafId !== null) {
    cancelAnimationFrame(timerRafId)
    timerRafId = null
  }
}

function resetRoundTimer(): void {
  stopTimerLoop()
  isTimerRunning.value = false
  elapsedMs.value = 0
  timerAccumulatedMs = 0
  timerStartedAt = 0
  lastTimerPaint = -Infinity
  alertedTwoMinutes = false
}

function tickTimer(): void {
  if (!isTimerRunning.value) return
  const now = performance.now()
  const next = timerAccumulatedMs + (now - timerStartedAt)
  if (now - lastTimerPaint >= 47) {
    elapsedMs.value = next
    lastTimerPaint = now
  }
  if (!alertedTwoMinutes && next >= TWO_MINUTE_MS) {
    alertedTwoMinutes = true
    elapsedMs.value = next
    lastTimerPaint = now
    vibrate([30, 60, 30])
  }
  timerRafId = requestAnimationFrame(tickTimer)
}

function startTimer(): void {
  if (!currentEntry.value || currentEntry.value.solved || isTimerRunning.value) return
  timerStartedAt = performance.now()
  lastTimerPaint = -Infinity
  isTimerRunning.value = true
  vibrate(10)
  timerRafId = requestAnimationFrame(tickTimer)
}

function pauseTimer(): void {
  if (!isTimerRunning.value) return
  timerAccumulatedMs += performance.now() - timerStartedAt
  elapsedMs.value = timerAccumulatedMs
  isTimerRunning.value = false
  stopTimerLoop()
}

function toggleTimer(): void {
  if (!currentEntry.value || currentEntry.value.solved) return
  if (isTimerRunning.value) {
    pauseTimer()
  } else {
    startTimer()
  }
}

function markGotIt(): void {
  const entry = currentEntry.value
  if (!entry || entry.solved) return

  let finalMs: number | null = null
  if (isTimerRunning.value) {
    finalMs = Math.round(timerAccumulatedMs + (performance.now() - timerStartedAt))
    pauseTimer()
    elapsedMs.value = finalMs
    timerAccumulatedMs = finalMs
  } else if (elapsedMs.value > 0) {
    finalMs = Math.round(elapsedMs.value)
  }

  entry.solved = true
  entry.solvedMs = finalMs
  vibrate([18, 45, 26])
  saveState()
}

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

function clearForeheadAnim(): void {
  if (foreheadCloseTimer !== null) {
    clearTimeout(foreheadCloseTimer)
    foreheadCloseTimer = null
  }
  if (foreheadRafA !== null) {
    cancelAnimationFrame(foreheadRafA)
    foreheadRafA = null
  }
  if (foreheadRafB !== null) {
    cancelAnimationFrame(foreheadRafB)
    foreheadRafB = null
  }
}

function finalizeForeheadClose(): void {
  const dialog = foreheadDialogRef.value
  if (dialog?.open) {
    dialog.close()
  }
  isForeheadRendered.value = false
  foreheadPhase.value = 'closed'
  previousForeheadFocus?.focus()
  previousForeheadFocus = null
  void releaseWakeLock()
}

function rollWord(): void {
  const pool = remaining.value
  if (pool.length === 0) return

  cancelResetConfirm()
  clearResetAnim()
  resetRoundTimer()
  isHidden.value = false

  const chosen = pool[secureRandomInt(pool.length)]
  if (!chosen) return

  state.rolled.push({
    word: chosen,
    solved: false,
    solvedMs: null,
  })
  state.currentWord = chosen
  dealSeq.value += 1
  badgeAnim.value = 'bump'
  vibrate(12)
  saveState()
}

function handleResetClick(): void {
  if (rolledCount.value === 0) return

  if (!isResetConfirming.value) {
    isResetConfirming.value = true
    resetConfirmTimer = setTimeout(cancelResetConfirm, 3800)
    return
  }

  cancelResetConfirm()
  resetRoundTimer()
  isHidden.value = false
  isForeheadOpen.value = false
  state.rolled = []
  state.currentWord = null
  badgeAnim.value = 'reset'
  triggerResetSweep()
  vibrate(25)
  saveState()
}

function toggleHide(): void {
  if (!currentEntry.value) return
  isHidden.value = !isHidden.value
  hideSeq.value += 1
}

function openForehead(): void {
  if (!currentEntry.value) return
  isHidden.value = false
  isForeheadOpen.value = true
  vibrate(10)
}

function closeForehead(): void {
  isForeheadOpen.value = false
}

function toggleForeheadRotate(): void {
  isForeheadRotated.value = !isForeheadRotated.value
}

async function acquireWakeLock(): Promise<void> {
  if (typeof navigator === 'undefined') return
  const nav = navigator as Navigator & {
    wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> }
  }
  if (!nav.wakeLock) return
  try {
    wakeLock = await nav.wakeLock.request('screen')
  } catch {
    // Ignore unsupported or denied wake lock
  }
}

async function releaseWakeLock(): Promise<void> {
  if (!wakeLock) return
  try {
    await wakeLock.release()
  } catch {
    // Ignore release error
  } finally {
    wakeLock = null
  }
}

function updateOrientation(): void {
  if (typeof window === 'undefined') return
  isPortrait.value = window.innerHeight >= window.innerWidth
}

function handleVisibilityChange(): void {
  if (document.visibilityState === 'visible' && isForeheadOpen.value) {
    void acquireWakeLock()
  }
}

function handleKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    if (isForeheadOpen.value) {
      closeForehead()
      return
    }
    if (isHistoryOpen.value) {
      isHistoryOpen.value = false
      return
    }
  }

  if (isHistoryOpen.value) return
  if (event.metaKey || event.ctrlKey || event.altKey) return

  const tag = (event.target as HTMLElement | null)?.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA') return

  if (isForeheadOpen.value) {
    if (event.code === 'Space') {
      if (tag === 'BUTTON' || tag === 'A') return
      event.preventDefault()
      toggleTimer()
    } else if (event.key === 'g' || event.key === 'G') {
      event.preventDefault()
      markGotIt()
    } else if (event.key === 'n' || event.key === 'N') {
      event.preventDefault()
      rollWord()
    }
    return
  }

  if (event.code === 'Space' || event.code === 'Enter') {
    if (tag === 'BUTTON' || tag === 'A') return
    event.preventDefault()
    rollWord()
  } else if (event.key === 'h' || event.key === 'H') {
    if (!currentEntry.value) return
    event.preventDefault()
    toggleHide()
  } else if (event.key === 't' || event.key === 'T') {
    if (!currentEntry.value) return
    event.preventDefault()
    toggleTimer()
  } else if (event.key === 'f' || event.key === 'F') {
    if (!currentEntry.value) return
    event.preventDefault()
    openForehead()
  }
}

watch(isForeheadOpen, async (open) => {
  clearForeheadAnim()

  if (open) {
    if (!isForeheadRendered.value) {
      previousForeheadFocus =
        document.activeElement instanceof HTMLElement ? document.activeElement : null
    }
    isForeheadRendered.value = true
    const reduced = prefersReducedMotion()
    foreheadPhase.value = reduced ? 'open' : 'opening'
    await nextTick()
    const dialog = foreheadDialogRef.value
    if (dialog && !dialog.open) {
      dialog.showModal()
    }
    void acquireWakeLock()
    if (!reduced) {
      foreheadRafA = requestAnimationFrame(() => {
        foreheadRafA = null
        foreheadRafB = requestAnimationFrame(() => {
          foreheadRafB = null
          if (isForeheadOpen.value) {
            foreheadPhase.value = 'open'
          }
        })
      })
    }
  } else {
    if (!isForeheadRendered.value || prefersReducedMotion()) {
      finalizeForeheadClose()
      return
    }
    foreheadPhase.value = 'closing'
    foreheadCloseTimer = setTimeout(() => {
      foreheadCloseTimer = null
      if (!isForeheadOpen.value && foreheadPhase.value === 'closing') {
        finalizeForeheadClose()
      }
    }, 340)
  }
})

function handleForeheadTransitionEnd(event: TransitionEvent): void {
  if (
    foreheadPhase.value === 'closing' &&
    !isForeheadOpen.value &&
    event.target === foreheadDialogRef.value &&
    event.propertyName === 'transform'
  ) {
    clearForeheadAnim()
    foreheadRafA = requestAnimationFrame(() => {
      foreheadRafA = null
      if (!isForeheadOpen.value && foreheadPhase.value === 'closing') {
        finalizeForeheadClose()
      }
    })
  }
}

onMounted(() => {
  saveState()
  updateOrientation()
  document.addEventListener('keydown', handleKeydown)
  document.addEventListener('visibilitychange', handleVisibilityChange)
  window.addEventListener('resize', updateOrientation)
})

onUnmounted(() => {
  cancelResetConfirm()
  clearResetAnim()
  clearForeheadAnim()
  stopTimerLoop()
  if (foreheadDialogRef.value?.open) {
    foreheadDialogRef.value.close()
  }
  void releaseWakeLock()
  document.removeEventListener('keydown', handleKeydown)
  document.removeEventListener('visibilitychange', handleVisibilityChange)
  window.removeEventListener('resize', updateOrientation)
})
</script>

<template>
  <div class="game-shell">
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
            :disabled="rolledCount === 0"
            :aria-label="isResetConfirming ? 'Confirm reset words' : 'Reset words'"
            @click="handleResetClick"
          >
            {{ isResetConfirming ? 'Confirm?' : 'Reset' }}
          </button>
        </div>
        <div class="brand">
          <GameStamp game="pinoy-henyo" />
          <div class="brand-text">
            <h1 class="title">Pinoy Henyo</h1>
            <p class="subtitle">Oo, Hindi, o Pwede lang</p>
          </div>
        </div>
      </header>

      <!-- Main Word Card -->
      <section
        class="stage-card"
        :class="{ 'is-solved': currentEntry?.solved, 'is-resetting': isResetting }"
      >
        <div class="progress-track" aria-hidden="true">
          <div class="progress-fill" :style="{ transform: `scaleX(${progressPercent / 100})` }" />
        </div>

        <div class="stage-meta">
          <span class="remaining-text">{{ remaining.length }} / {{ wordList.length }} left</span>
        </div>

        <div class="word-viewport" aria-live="polite">
          <div
            v-if="currentEntry && isHidden"
            :key="`hidden-${hideSeq}`"
            class="word-display is-hidden is-hide-flip"
            aria-label="Word hidden"
          >
            <span aria-hidden="true">&bull;&bull;&bull;&bull;&bull;&bull;</span>
          </div>
          <div v-else-if="currentEntry" key="word-stack" class="word-stack">
            <div
              :key="`word-${dealSeq}-${hideSeq}`"
              class="word-display"
              :class="[wordSizeClass, { 'is-dealing': dealSeq > 0, 'is-hide-flip': dealSeq === 0 && hideSeq > 0 }]"
            >
              {{ currentEntry.word }}
            </div>
            <div v-if="currentEntry.solved" class="solved-pill">
              Tama!<template v-if="currentEntry.solvedMs !== null"> &middot; {{ formattedTimer }}</template>
            </div>
          </div>
          <div v-else-if="isAllDone" key="done" class="word-display is-done">
            All words rolled! Tap Reset to play again.
          </div>
          <div v-else key="idle" class="word-display is-idle">
            Tap Roll to start!
          </div>
        </div>

        <!-- Round Stopwatch & Got It Strip -->
        <div class="round-bar" :class="{ 'is-disabled': !currentEntry }">
          <div
            class="timer-readout"
            :class="{
              'is-running': isTimerRunning,
              'is-over': isOverTwoMinutes,
              'is-solved': currentEntry?.solved,
            }"
          >
            {{ formattedTimer }}
          </div>
          <div class="round-actions">
            <button
              v-if="currentEntry && !currentEntry.solved && !isTimerRunning && elapsedMs > 0"
              type="button"
              class="round-btn round-btn-ghost"
              aria-label="Reset round timer"
              @click="resetRoundTimer"
            >
              0:00
            </button>
            <button
              type="button"
              class="round-btn"
              :disabled="!currentEntry || currentEntry.solved"
              @click="toggleTimer"
            >
              {{ timerButtonLabel }}
            </button>
            <button
              type="button"
              class="round-btn round-btn-gotit"
              :class="{ 'is-done': currentEntry?.solved }"
              :disabled="!currentEntry || currentEntry.solved"
              @click="markGotIt"
            >
              {{ currentEntry?.solved ? 'Tama!' : 'Got It!' }}
            </button>
          </div>
        </div>

        <!-- Stage Tools -->
        <div class="stage-tools">
          <button
            type="button"
            class="chip-btn"
            :aria-pressed="isHidden"
            :disabled="!currentEntry"
            @click="toggleHide"
          >
            {{ isHidden ? 'Show' : 'Hide' }}
          </button>
          <button
            type="button"
            class="chip-btn"
            :disabled="!currentEntry"
            @click="openForehead"
          >
            Forehead Mode
          </button>
        </div>
      </section>

      <!-- Bottom Thumb-Zone Dock -->
      <footer class="bottom-dock">
        <button type="button" class="btn-history" @click="isHistoryOpen = true">
          <span>Already Rolled</span>
          <span
            :key="`${rolledCount}-${badgeAnim}`"
            class="history-badge"
            :class="{
              'is-bumped': badgeAnim === 'bump',
              'is-reset-drop': badgeAnim === 'reset',
            }"
          >
            {{ rolledCount }}
          </span>
        </button>

        <button
          type="button"
          class="btn-roll"
          :disabled="remaining.length === 0"
          @click="rollWord"
        >
          {{ rollButtonLabel }}
        </button>
      </footer>
    </main>

    <!-- Forehead Full-Screen Overlay -->
    <dialog
      ref="foreheadDialogRef"
      class="forehead-backdrop"
      :class="{
        'is-opening': foreheadPhase === 'opening',
        'is-open': foreheadPhase === 'open',
        'is-closing': foreheadPhase === 'closing',
      }"
      aria-label="Pinoy Henyo Forehead Mode"
      @cancel.prevent="closeForehead"
      @transitionend="handleForeheadTransitionEnd"
    >
      <div
        v-if="isForeheadRendered && currentEntry"
        class="forehead-stage"
        :class="{
          'is-rotated': shouldRotateForehead,
          'is-solved': currentEntry.solved,
        }"
      >
        <header class="forehead-top">
          <span class="stage-badge">Pinoy Henyo</span>
          <div class="forehead-top-actions">
            <button
              v-if="isPortrait"
              type="button"
              class="fh-mini-btn"
              :aria-pressed="isForeheadRotated"
              @click="toggleForeheadRotate"
            >
              {{ isForeheadRotated ? 'Upright' : 'Rotate 90\u00b0' }}
            </button>
            <button type="button" class="fh-mini-btn" @click="closeForehead">
              Done
            </button>
          </div>
        </header>

        <div class="forehead-center">
          <div
            :key="dealSeq"
            class="forehead-word"
            :class="[foreheadWordSizeClass, { 'is-dealing': dealSeq > 0 }]"
          >
            {{ currentEntry.word }}
          </div>
          <div
            class="forehead-timer"
            :class="{
              'is-running': isTimerRunning,
              'is-over': isOverTwoMinutes,
              'is-solved': currentEntry.solved,
            }"
          >
            <template v-if="currentEntry.solved">
              TAMA!<template v-if="currentEntry.solvedMs !== null"> &middot; {{ formattedTimer }}</template>
            </template>
            <template v-else>
              {{ formattedTimer }}
            </template>
          </div>
        </div>

        <footer class="forehead-controls">
          <button
            type="button"
            class="fh-btn"
            :disabled="currentEntry.solved"
            @click="toggleTimer"
          >
            {{ timerButtonLabel }}
          </button>
          <button
            type="button"
            class="fh-btn fh-btn-gotit"
            :disabled="currentEntry.solved"
            @click="markGotIt"
          >
            {{ currentEntry.solved ? 'Tama!' : 'Got It!' }}
          </button>
          <button
            type="button"
            class="fh-btn fh-btn-next"
            :disabled="remaining.length === 0"
            @click="rollWord"
          >
            Next Word
          </button>
        </footer>
      </div>
    </dialog>

    <HistorySheet
      :open="isHistoryOpen"
      :title="historySheetTitle"
      empty-text="No words rolled yet."
      :items="historyItems"
      layout="list"
      @close="isHistoryOpen = false"
    />
  </div>
</template>

<style scoped>
.game-shell {
  --accent: #4ea1ff;
  --accent-ink: #121110;
  --accent-tint: #172536;
  --accent-mark: #7ab8ff;
  --solved: #36b37e;
  --solved-tint: #172b22;
  --warn: #f0b429;

  width: 100%;
  min-height: 100svh;
  min-height: 100dvh;
  display: flex;
  justify-content: center;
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
  gap: 14px;
}

/* Top Bar */
.topbar {
  display: flex;
  flex-direction: column;
  gap: 8px;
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
  font-size: 1.5rem;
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

/* Main Word Card */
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
  transition: border-color 150ms ease;
}

.stage-card.is-solved {
  border-color: var(--solved);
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
  padding: 10px 18px 0;
}

.stage-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-family: var(--font-mono);
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--ink);
}

.stage-badge::before {
  content: "";
  width: 8px;
  height: 8px;
  border-radius: 2px;
  background: var(--accent);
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

.word-stack {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.word-display {
  font-size: clamp(2.6rem, 12vw, 4.2rem);
  font-weight: 800;
  line-height: 1.05;
  letter-spacing: -0.03em;
  color: var(--ink);
  text-wrap: balance;
  word-break: break-word;
  user-select: none;
}

.word-display.is-medium {
  font-size: clamp(2.2rem, 10vw, 3.5rem);
}

.word-display.is-long {
  font-size: clamp(1.85rem, 8vw, 2.9rem);
}

.word-display.is-xl-long {
  font-size: clamp(1.55rem, 6.8vw, 2.45rem);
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

.solved-pill {
  display: inline-flex;
  align-items: center;
  padding: 4px 12px;
  border-radius: 999px;
  background: var(--solved-tint);
  border: 1px solid var(--solved);
  color: var(--solved);
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
  font-size: 0.78rem;
  font-weight: 600;
  letter-spacing: 0.04em;
}

/* Round Stopwatch & Got It Strip */
.round-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 10px;
  padding: 10px 14px;
  border-top: 1.5px solid var(--border);
  background: var(--surface);
}

.round-bar.is-disabled {
  opacity: 0.45;
}

.timer-readout {
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
  font-size: clamp(1.05rem, 4.2vw, 1.3rem);
  font-weight: 600;
  letter-spacing: 0.01em;
  color: var(--ink-muted);
  white-space: nowrap;
}

.timer-readout.is-running {
  color: var(--ink);
}

.timer-readout.is-over {
  color: var(--warn);
}

.timer-readout.is-solved {
  color: var(--solved);
}

.round-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.round-btn {
  appearance: none;
  border: 1.5px solid var(--border-strong);
  border-radius: 9px;
  padding: 8px 12px;
  min-height: 44px;
  background: var(--card);
  color: var(--ink);
  font-size: 0.8rem;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
}

.round-btn:active:not(:disabled) {
  background: var(--surface-hover);
}

.round-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.round-btn-ghost {
  font-family: var(--font-mono);
  font-size: 0.74rem;
  padding: 7px 9px;
  color: var(--ink-muted);
  border-color: var(--border);
}

.round-btn-gotit {
  background: var(--solved);
  border-color: var(--solved);
  color: var(--accent-ink);
  font-weight: 800;
}

.round-btn-gotit:active:not(:disabled) {
  filter: brightness(0.92);
}

.round-btn-gotit.is-done {
  background: var(--solved-tint);
  color: var(--solved);
  opacity: 1;
}

/* Stage Tools */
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

/* Forehead Full-Screen Overlay */
.forehead-backdrop {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  max-width: none;
  max-height: none;
  margin: 0;
  padding: 0;
  border: 0;
  background: var(--bg);
  color: var(--ink);
  opacity: 0;
  transform: scale(0.95);
  will-change: opacity, transform;
}

.forehead-backdrop.is-open {
  opacity: 1;
  transform: scale(1);
  transition:
    opacity 200ms ease,
    transform 240ms var(--ease-deal);
}

.forehead-backdrop.is-closing {
  opacity: 0;
  transform: scale(0.96);
  transition:
    opacity 150ms ease,
    transform 160ms var(--ease-tuck);
}

.forehead-backdrop::backdrop {
  background: var(--bg);
  opacity: 0;
  transition: opacity 180ms ease;
}

.forehead-backdrop.is-open::backdrop {
  opacity: 1;
}

.forehead-backdrop.is-closing::backdrop {
  opacity: 0;
}

.forehead-stage {
  position: fixed;
  inset: 0;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding:
    max(16px, env(safe-area-inset-top))
    max(18px, env(safe-area-inset-right))
    max(18px, env(safe-area-inset-bottom))
    max(18px, env(safe-area-inset-left));
  background: var(--bg);
  border: 3px solid transparent;
  transition: border-color 150ms ease;
}

.forehead-stage.is-solved {
  border-color: var(--solved);
}

.forehead-stage.is-rotated {
  inset: auto;
  top: 50%;
  left: 50%;
  width: 100dvh;
  height: 100vw;
  transform: translate(-50%, -50%) rotate(90deg);
  padding:
    max(16px, env(safe-area-inset-right))
    max(24px, env(safe-area-inset-bottom))
    max(16px, env(safe-area-inset-left))
    max(24px, env(safe-area-inset-top));
}

.forehead-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.forehead-top-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.fh-mini-btn {
  appearance: none;
  border: 1.5px solid var(--border-strong);
  border-radius: 10px;
  padding: 8px 14px;
  min-height: 44px;
  background: var(--surface);
  color: var(--ink);
  font-size: 0.82rem;
  font-weight: 700;
  cursor: pointer;
}

.fh-mini-btn[aria-pressed="true"] {
  background: var(--accent-tint);
  border-color: var(--accent);
  color: var(--accent-mark);
}

.forehead-center {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  gap: 14px;
  padding: 8px 10px;
}

.forehead-word {
  font-size: clamp(3.2rem, 15vw, 7.2rem);
  font-weight: 800;
  line-height: 1;
  letter-spacing: -0.035em;
  color: var(--ink);
  text-wrap: balance;
  word-break: break-word;
  user-select: none;
}

.forehead-word.is-long {
  font-size: clamp(2.5rem, 11vw, 5.6rem);
}

.forehead-word.is-xl-long {
  font-size: clamp(2rem, 8.8vw, 4.4rem);
}

.forehead-stage.is-rotated .forehead-word {
  font-size: clamp(3.4rem, 14vh, 6.8rem);
}

.forehead-stage.is-rotated .forehead-word.is-long {
  font-size: clamp(2.6rem, 10.5vh, 5.2rem);
}

.forehead-stage.is-rotated .forehead-word.is-xl-long {
  font-size: clamp(2.1rem, 8.2vh, 4rem);
}

.forehead-timer {
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
  font-size: clamp(1.5rem, 5.5vw, 2.6rem);
  font-weight: 600;
  letter-spacing: 0.04em;
  color: var(--ink-muted);
}

.forehead-timer.is-running {
  color: var(--accent-mark);
}

.forehead-timer.is-over {
  color: var(--warn);
}

.forehead-timer.is-solved {
  color: var(--solved);
}

.forehead-controls {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
  width: 100%;
  max-width: 560px;
  margin: 0 auto;
}

.fh-btn {
  appearance: none;
  border: 1.5px solid var(--border-strong);
  border-radius: 12px;
  padding: 13px 10px;
  min-height: 48px;
  background: var(--surface);
  color: var(--ink);
  font-size: 0.92rem;
  font-weight: 800;
  cursor: pointer;
}

.fh-btn:active:not(:disabled) {
  background: var(--surface-hover);
}

.fh-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.fh-btn-gotit {
  background: var(--solved);
  border-color: var(--solved);
  color: var(--accent-ink);
}

.fh-btn-next {
  background: var(--accent);
  border-color: var(--accent);
  color: var(--accent-ink);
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
  .stage-card,
  .progress-fill,
  .forehead-stage,
  .forehead-backdrop {
    transition: none;
  }

  .forehead-backdrop {
    transform: none;
  }

  .forehead-backdrop.is-open {
    transform: none;
    transition: opacity 120ms linear;
  }

  .forehead-backdrop.is-closing {
    transform: none;
    transition: opacity 100ms linear;
  }
}
</style>
