<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive, ref } from 'vue'
import { RouterLink } from 'vue-router'
import HistorySheet from './HistorySheet.vue'
import GameStamp from './GameStamp.vue'
import { CARD_ART, type GameArtId } from '../data/cardArt'
import { parseLineList, reconcileRolledItems, secureRandomInt, vibrate } from '../utils/game'

interface PromptState {
  rolled: string[]
  currentPrompt: string | null
}

const props = defineProps<{
  game: GameArtId
  subtitle: string
  promptsRaw: string
  noun: string
  plural: string
}>()

const STORAGE_KEY = `${props.game}-state-v1`
const prompts: readonly string[] = parseLineList(props.promptsRaw)

function loadInitialState(): PromptState {
  let rolled: string[] = []
  let currentPrompt: string | null = null

  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed: unknown = JSON.parse(raw)
      if (parsed && typeof parsed === 'object') {
        const data = parsed as Record<string, unknown>
        if (Array.isArray(data.rolled)) {
          rolled = data.rolled.filter((item): item is string => typeof item === 'string')
          currentPrompt = typeof data.currentPrompt === 'string' ? data.currentPrompt : null
        }
      }
    }
  } catch {
    // Ignore corrupt storage
  }

  const reconciled = reconcileRolledItems(prompts, rolled, currentPrompt)
  return {
    rolled: reconciled.rolled,
    currentPrompt: reconciled.current,
  }
}

const state = reactive<PromptState>(loadInitialState())
const isHistoryOpen = ref(false)
const isResetConfirming = ref(false)
const isResetting = ref(false)
const dealSeq = ref(0)
const badgeAnim = ref<'none' | 'bump' | 'reset'>('none')

let resetConfirmTimer: ReturnType<typeof setTimeout> | null = null
let resetAnimTimer: ReturnType<typeof setTimeout> | null = null

function saveState(): void {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        rolled: state.rolled,
        currentPrompt: state.currentPrompt,
      }),
    )
  } catch {
    // Ignore storage quota errors
  }
}

const remaining = computed(() => {
  const rolledSet = new Set(state.rolled)
  return prompts.filter((item) => !rolledSet.has(item))
})

const rolledCount = computed(() => state.rolled.length)

const progressPercent = computed(() =>
  prompts.length > 0 ? (rolledCount.value / prompts.length) * 100 : 0,
)

const isAllDone = computed(
  () => !state.currentPrompt && remaining.value.length === 0 && prompts.length > 0,
)

const rollButtonLabel = computed(() => {
  if (remaining.value.length === 0) return `No ${props.plural} Left`
  return rolledCount.value === 0 ? `Roll First ${props.noun}` : `Roll Next ${props.noun}`
})

const historySheetTitle = computed(() => `Already Rolled (${rolledCount.value})`)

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

function rollPrompt(): void {
  const pool = remaining.value
  if (pool.length === 0) return

  cancelResetConfirm()
  clearResetAnim()
  const chosen = pool[secureRandomInt(pool.length)]
  if (!chosen) return

  state.rolled.push(chosen)
  state.currentPrompt = chosen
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
  state.rolled = []
  state.currentPrompt = null
  badgeAnim.value = 'reset'
  triggerResetSweep()
  vibrate(25)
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
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON' || tag === 'A') return

  if (event.code === 'Space' || event.code === 'Enter') {
    event.preventDefault()
    rollPrompt()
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
  <div class="game-shell">
    <main class="app">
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
            :aria-label="isResetConfirming ? `Confirm reset ${plural}` : `Reset ${plural}`"
            @click="handleResetClick"
          >
            {{ isResetConfirming ? 'Confirm?' : 'Reset' }}
          </button>
        </div>
        <div class="brand">
          <GameStamp :game="game" />
          <div class="brand-text">
            <h1 class="title">{{ CARD_ART[game].label }}</h1>
            <p class="subtitle">{{ subtitle }}</p>
          </div>
        </div>
      </header>

      <section class="stage-card" :class="{ 'is-resetting': isResetting }">
        <div class="progress-track" aria-hidden="true">
          <div class="progress-fill" :style="{ transform: `scaleX(${progressPercent / 100})` }" />
        </div>

        <div class="stage-meta">
          <span class="remaining-text">{{ remaining.length }} / {{ prompts.length }} left</span>
        </div>

        <div class="prompt-viewport" aria-live="polite">
          <div
            v-if="state.currentPrompt"
            :key="`prompt-${dealSeq}`"
            class="prompt-display"
            :class="{
              'is-long': state.currentPrompt.length >= 18,
              'is-dealing': dealSeq > 0,
            }"
          >
            {{ state.currentPrompt }}
          </div>
          <div v-else-if="isAllDone" key="done" class="prompt-display is-done">
            All {{ plural.toLowerCase() }} rolled! Tap Reset to play again.
          </div>
          <div v-else key="idle" class="prompt-display is-idle">
            Tap Roll to start
          </div>
        </div>
      </section>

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
          @click="rollPrompt"
        >
          {{ rollButtonLabel }}
        </button>
      </footer>
    </main>

    <HistorySheet
      :open="isHistoryOpen"
      :title="historySheetTitle"
      :empty-text="`No ${plural.toLowerCase()} rolled yet.`"
      :items="state.rolled"
      layout="list"
      @close="isHistoryOpen = false"
    />
  </div>
</template>

<style scoped>
.game-shell {
  --accent-ink: #121110;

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
  font-size: 1.55rem;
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

/* Main Prompt Card */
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
  padding: 10px 18px 0;
}

.remaining-text {
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--ink-muted);
}

.prompt-viewport {
  flex: 1;
  min-height: 140px;
  display: flex;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 18px 22px 28px;
}

.prompt-display {
  font-size: clamp(2.1rem, 9.2vw, 3.1rem);
  font-weight: 800;
  line-height: 1.15;
  letter-spacing: -0.025em;
  color: var(--ink);
  text-wrap: balance;
  user-select: none;
}

.prompt-display.is-long {
  font-size: clamp(1.65rem, 7vw, 2.35rem);
}

.prompt-display.is-idle {
  font-size: 1.2rem;
  font-weight: 600;
  letter-spacing: -0.01em;
  color: var(--ink-muted);
}

.prompt-display.is-done {
  font-size: 1.15rem;
  font-weight: 700;
  letter-spacing: -0.01em;
  color: var(--accent);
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
