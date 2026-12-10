<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, reactive, ref, useId, watch } from 'vue'
import { RouterLink } from 'vue-router'
import HistorySheet from '../components/HistorySheet.vue'
import GameStamp from '../components/GameStamp.vue'
import balitaSpicyRaw from '../data/bawal-sabihin/balita-spicy.txt?raw'
import classicPinoyRaw from '../data/bawal-sabihin/classic-pinoy.txt?raw'
import modernPhRaw from '../data/bawal-sabihin/modern-ph.txt?raw'
import paskuhanReunionRaw from '../data/bawal-sabihin/paskuhan-reunion.txt?raw'
import showbizMemesRaw from '../data/bawal-sabihin/showbiz-memes.txt?raw'
import { secureRandomInt, vibrate } from '../utils/game'
import { prefersReducedMotion } from '../utils/transition'

type DeckId =
  | 'classicPinoy'
  | 'modernPh'
  | 'showbizMemes'
  | 'balitaSpicy'
  | 'paskuhanReunion'

interface TabooCard {
  readonly id: string
  readonly deckId: DeckId
  readonly deckLabel: string
  readonly word: string
  readonly forbidden: readonly string[]
}

interface DeckDefinition {
  readonly id: DeckId
  readonly label: string
  readonly description: string
  readonly defaultEnabled: boolean
  readonly cards: readonly TabooCard[]
}

interface PersistedState {
  enabledDecks: DeckId[]
  rolledIds: string[]
  currentCardId: string | null
}

const STORAGE_KEY = 'bawal-sabihin-state-v1'
const SHEET_CLOSE_FALLBACK_MS = 380

function parseTabooDeck(raw: string, deckId: DeckId, deckLabel: string): TabooCard[] {
  const seen = new Set<string>()
  const cards: TabooCard[] = []

  for (const rawLine of raw.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line) continue
    const sepIndex = line.indexOf('|')
    if (sepIndex === -1) continue

    const word = line.slice(0, sepIndex).trim()
    const forbiddenRaw = line.slice(sepIndex + 1).trim()
    if (!word || !forbiddenRaw) continue

    const key = word.toLowerCase()
    if (seen.has(key)) continue

    const forbidden = forbiddenRaw
      .split(',')
      .map((item) => item.trim())
      .filter((item) => item.length > 0)

    if (forbidden.length === 0) continue

    seen.add(key)
    cards.push({
      id: `${deckId}:${word}`,
      deckId,
      deckLabel,
      word,
      forbidden,
    })
  }

  return cards
}

const DECKS: readonly DeckDefinition[] = [
  {
    id: 'classicPinoy',
    label: 'Classic Pinoy',
    description: 'Timeless food, places, traditions, and everyday Pinoy staples.',
    defaultEnabled: true,
    cards: parseTabooDeck(classicPinoyRaw, 'classicPinoy', 'Classic Pinoy'),
  },
  {
    id: 'modernPh',
    label: 'Modern PH',
    description: '2024–2026 trends, P-Pop, lifestyle hobbies, PH apps, and slang.',
    defaultEnabled: true,
    cards: parseTabooDeck(modernPhRaw, 'modernPh', 'Modern PH'),
  },
  {
    id: 'showbizMemes',
    label: 'Showbiz & Memes',
    description: 'Pinoy TV, teleserye tropes, viral TikTok clips, and pop-culture lore.',
    defaultEnabled: false,
    cards: parseTabooDeck(showbizMemesRaw, 'showbizMemes', 'Showbiz & Memes'),
  },
  {
    id: 'balitaSpicy',
    label: 'Balita & Spicy PH',
    description: 'Opt-in barkada pack: light PH news satire, civic memes, and office chaos.',
    defaultEnabled: false,
    cards: parseTabooDeck(balitaSpicyRaw, 'balitaSpicy', 'Balita & Spicy PH'),
  },
  {
    id: 'paskuhanReunion',
    label: 'Paskuhan & Reunion',
    description: 'Noche Buena, Simbang Gabi, exchange gifts, and classic Tita questions.',
    defaultEnabled: false,
    cards: parseTabooDeck(paskuhanReunionRaw, 'paskuhanReunion', 'Paskuhan & Reunion'),
  },
]

const VALID_DECK_IDS = new Set<DeckId>(DECKS.map((deck) => deck.id))
const DEFAULT_ENABLED_DECKS: readonly DeckId[] = DECKS.filter((deck) => deck.defaultEnabled).map(
  (deck) => deck.id,
)

const ALL_CARDS: readonly TabooCard[] = DECKS.flatMap((deck) => deck.cards)
const CARD_BY_ID = new Map<string, TabooCard>(ALL_CARDS.map((card) => [card.id, card]))

function isDeckId(value: unknown): value is DeckId {
  return typeof value === 'string' && VALID_DECK_IDS.has(value as DeckId)
}

function loadInitialState(): PersistedState {
  let enabledDecks: DeckId[] = [...DEFAULT_ENABLED_DECKS]
  let rolledIds: string[] = []
  let currentCardId: string | null = null

  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed: unknown = JSON.parse(raw)
      if (parsed && typeof parsed === 'object') {
        const data = parsed as Record<string, unknown>

        if (Array.isArray(data.enabledDecks)) {
          const validDecks = Array.from(new Set(data.enabledDecks.filter(isDeckId)))
          if (validDecks.length > 0) {
            enabledDecks = validDecks
          }
        }

        if (Array.isArray(data.rolledIds)) {
          const seen = new Set<string>()
          for (const item of data.rolledIds) {
            if (typeof item === 'string' && CARD_BY_ID.has(item) && !seen.has(item)) {
              seen.add(item)
              rolledIds.push(item)
            }
          }
        }

        if (typeof data.currentCardId === 'string' && CARD_BY_ID.has(data.currentCardId)) {
          currentCardId = data.currentCardId
        } else if (rolledIds.length > 0) {
          currentCardId = rolledIds[rolledIds.length - 1] ?? null
        }
      }
    }
  } catch {
    // Ignore corrupt storage
  }

  return {
    enabledDecks,
    rolledIds,
    currentCardId,
  }
}

const state = reactive<PersistedState>(loadInitialState())

const isHidden = ref(false)
const isHistoryOpen = ref(false)
const isDecksOpen = ref(false)
const isDecksRendered = ref(false)
const decksSheetPhase = ref<'closed' | 'opening' | 'open' | 'closing'>('closed')
const isResetConfirming = ref(false)
const isResetting = ref(false)
const dealSeq = ref(0)
const hideSeq = ref(0)
const badgeAnim = ref<'none' | 'bump' | 'reset'>('none')

const decksTitleId = useId()
const decksDialogRef = ref<HTMLDialogElement | null>(null)
let previousDecksFocus: HTMLElement | null = null
let decksCloseTimer: ReturnType<typeof setTimeout> | null = null
let decksRafA: number | null = null
let decksRafB: number | null = null

let resetConfirmTimer: ReturnType<typeof setTimeout> | null = null
let resetAnimTimer: ReturnType<typeof setTimeout> | null = null

function saveState(): void {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        enabledDecks: state.enabledDecks,
        rolledIds: state.rolledIds,
        currentCardId: state.currentCardId,
      }),
    )
  } catch {
    // Ignore storage quota errors
  }
}

const enabledDeckSet = computed(() => new Set<DeckId>(state.enabledDecks))
const rolledIdSet = computed(() => new Set<string>(state.rolledIds))

const activePool = computed<TabooCard[]>(() =>
  DECKS.filter((deck) => enabledDeckSet.value.has(deck.id)).flatMap((deck) => deck.cards),
)

const remaining = computed<TabooCard[]>(() =>
  activePool.value.filter((card) => !rolledIdSet.value.has(card.id)),
)

const activeRolledCount = computed(() => activePool.value.length - remaining.value.length)
const totalRolledCount = computed(() => state.rolledIds.length)

const progressPercent = computed(() =>
  activePool.value.length > 0 ? (activeRolledCount.value / activePool.value.length) * 100 : 0,
)

const currentCard = computed<TabooCard | null>(() =>
  state.currentCardId ? (CARD_BY_ID.get(state.currentCardId) ?? null) : null,
)

const isCurrentDeckDisabled = computed(
  () => currentCard.value !== null && !enabledDeckSet.value.has(currentCard.value.deckId),
)

const wordSizeClass = computed(() => {
  const word = currentCard.value?.word
  if (!word || isHidden.value) return ''
  if (word.length >= 18) return 'is-xl-long'
  if (word.length >= 13) return 'is-long'
  if (word.length >= 9) return 'is-medium'
  return ''
})

const isAllDone = computed(
  () => !currentCard.value && remaining.value.length === 0 && activePool.value.length > 0,
)

const rollButtonLabel = computed(() => {
  if (remaining.value.length === 0) return 'No Cards Left'
  return totalRolledCount.value === 0 ? 'Roll First Card' : 'Roll Next Card'
})

const decksButtonLabel = computed(() => `Decks (${state.enabledDecks.length}/${DECKS.length})`)

const activeDeckSummary = computed(() => {
  const count = state.enabledDecks.length
  return count === 1 ? '1 deck active' : `${count} decks active`
})

const isAllDecksSelected = computed(() => state.enabledDecks.length === DECKS.length)

const isDefaultDecksSelected = computed(
  () =>
    state.enabledDecks.length === DEFAULT_ENABLED_DECKS.length &&
    DEFAULT_ENABLED_DECKS.every((id) => enabledDeckSet.value.has(id)),
)

const deckStats = computed(() =>
  DECKS.map((deck) => {
    const enabled = enabledDeckSet.value.has(deck.id)
    const remainingInDeck = deck.cards.filter((card) => !rolledIdSet.value.has(card.id)).length
    const isLocked = enabled && state.enabledDecks.length === 1
    return {
      ...deck,
      enabled,
      isLocked,
      totalCount: deck.cards.length,
      remainingCount: remainingInDeck,
    }
  }),
)

const historyItems = computed<string[]>(() =>
  state.rolledIds
    .map((id) => CARD_BY_ID.get(id))
    .filter((card): card is TabooCard => card !== undefined)
    .map((card) => `${card.word} \u2014 ${card.deckLabel}`),
)

const historySheetTitle = computed(() => `Already Rolled (${totalRolledCount.value})`)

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

function rollCard(): void {
  const pool = remaining.value
  if (pool.length === 0) return

  cancelResetConfirm()
  clearResetAnim()

  const chosen = pool[secureRandomInt(pool.length)]
  if (!chosen) return

  state.rolledIds.push(chosen.id)
  state.currentCardId = chosen.id
  isHidden.value = false
  dealSeq.value += 1
  badgeAnim.value = 'bump'
  vibrate(14)
  saveState()
}

function toggleHide(): void {
  if (!currentCard.value) return
  isHidden.value = !isHidden.value
  hideSeq.value += 1
  dealSeq.value = 0
  vibrate(8)
}

function handleResetClick(): void {
  if (totalRolledCount.value === 0) return

  if (!isResetConfirming.value) {
    isResetConfirming.value = true
    vibrate(10)
    resetConfirmTimer = setTimeout(() => {
      cancelResetConfirm()
    }, 3000)
    return
  }

  cancelResetConfirm()
  state.rolledIds = []
  state.currentCardId = null
  isHidden.value = false
  dealSeq.value = 0
  hideSeq.value = 0
  badgeAnim.value = 'reset'
  triggerResetSweep()
  vibrate([15, 40, 15])
  saveState()
}

function toggleDeck(deckId: DeckId): void {
  const isCurrentlyEnabled = enabledDeckSet.value.has(deckId)
  if (isCurrentlyEnabled) {
    if (state.enabledDecks.length <= 1) return
    state.enabledDecks = state.enabledDecks.filter((id) => id !== deckId)
  } else {
    state.enabledDecks = DECKS.map((deck) => deck.id).filter(
      (id) => id === deckId || enabledDeckSet.value.has(id),
    )
  }
  vibrate(8)
  saveState()
}

function selectAllDecks(): void {
  if (isAllDecksSelected.value) return
  state.enabledDecks = DECKS.map((deck) => deck.id)
  vibrate(10)
  saveState()
}

function resetDefaultDecks(): void {
  if (isDefaultDecksSelected.value) return
  state.enabledDecks = [...DEFAULT_ENABLED_DECKS]
  vibrate(10)
  saveState()
}

// Decks bottom-sheet lifecycle (mirrors HistorySheet.vue)
function clearDecksAnim(): void {
  if (decksCloseTimer !== null) {
    clearTimeout(decksCloseTimer)
    decksCloseTimer = null
  }
  if (decksRafA !== null) {
    cancelAnimationFrame(decksRafA)
    decksRafA = null
  }
  if (decksRafB !== null) {
    cancelAnimationFrame(decksRafB)
    decksRafB = null
  }
}

function finalizeDecksClose(): void {
  const dialog = decksDialogRef.value
  if (dialog?.open) {
    dialog.close()
  }
  isDecksRendered.value = false
  decksSheetPhase.value = 'closed'
  previousDecksFocus?.focus()
  previousDecksFocus = null
}

async function syncDecksDialog(open: boolean): Promise<void> {
  clearDecksAnim()

  if (open) {
    if (!isDecksRendered.value) {
      previousDecksFocus =
        document.activeElement instanceof HTMLElement ? document.activeElement : null
    }
    isDecksRendered.value = true
    const reduced = prefersReducedMotion()
    decksSheetPhase.value = reduced ? 'open' : 'opening'
    await nextTick()
    const dialog = decksDialogRef.value
    if (dialog && !dialog.open) {
      dialog.showModal()
    }
    if (!reduced) {
      decksRafA = requestAnimationFrame(() => {
        decksRafA = null
        decksRafB = requestAnimationFrame(() => {
          decksRafB = null
          if (isDecksOpen.value) {
            decksSheetPhase.value = 'open'
          }
        })
      })
    }
  } else {
    if (!isDecksRendered.value || prefersReducedMotion()) {
      finalizeDecksClose()
      return
    }
    decksSheetPhase.value = 'closing'
    decksCloseTimer = setTimeout(() => {
      decksCloseTimer = null
      if (!isDecksOpen.value && decksSheetPhase.value === 'closing') {
        finalizeDecksClose()
      }
    }, SHEET_CLOSE_FALLBACK_MS)
  }
}

function handleDecksTransitionEnd(event: TransitionEvent): void {
  if (
    decksSheetPhase.value === 'closing' &&
    !isDecksOpen.value &&
    event.target === decksDialogRef.value &&
    event.propertyName === 'transform'
  ) {
    clearDecksAnim()
    decksRafA = requestAnimationFrame(() => {
      decksRafA = null
      if (!isDecksOpen.value && decksSheetPhase.value === 'closing') {
        finalizeDecksClose()
      }
    })
  }
}

function handleDecksBackdropClick(event: MouseEvent): void {
  if (event.target === decksDialogRef.value) {
    isDecksOpen.value = false
  }
}

watch(isDecksOpen, (open) => {
  void syncDecksDialog(open)
})

function handleKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    if (isDecksOpen.value) {
      isDecksOpen.value = false
      return
    }
    if (isHistoryOpen.value) {
      isHistoryOpen.value = false
      return
    }
  }

  if (isHistoryOpen.value || isDecksOpen.value) return
  if (event.metaKey || event.ctrlKey || event.altKey) return

  const tag = (event.target as HTMLElement | null)?.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA') return

  if (event.code === 'Space' || event.code === 'Enter') {
    if (tag === 'BUTTON' || tag === 'A') return
    event.preventDefault()
    rollCard()
  } else if (event.key === 'h' || event.key === 'H') {
    if (!currentCard.value) return
    event.preventDefault()
    toggleHide()
  } else if (event.key === 'd' || event.key === 'D') {
    event.preventDefault()
    isDecksOpen.value = true
  }
}

onMounted(() => {
  saveState()
  document.addEventListener('keydown', handleKeydown)
})

onUnmounted(() => {
  cancelResetConfirm()
  clearResetAnim()
  clearDecksAnim()
  if (decksDialogRef.value?.open) {
    decksDialogRef.value.close()
  }
  document.removeEventListener('keydown', handleKeydown)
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
          <div class="topbar-actions">
            <button
              type="button"
              class="btn-decks"
              aria-haspopup="dialog"
              :aria-expanded="isDecksOpen"
              @click="isDecksOpen = true"
            >
              <span>{{ decksButtonLabel }}</span>
            </button>
            <button
              type="button"
              class="btn-reset"
              :class="{ 'is-confirming': isResetConfirming }"
              :disabled="totalRolledCount === 0"
              :aria-label="isResetConfirming ? 'Confirm reset cards' : 'Reset cards'"
              @click="handleResetClick"
            >
              {{ isResetConfirming ? 'Confirm?' : 'Reset' }}
            </button>
          </div>
        </div>
        <div class="brand">
          <GameStamp game="bawal-sabihin" />
          <div class="brand-text">
            <h1 class="title">Bawal Sabihin</h1>
            <p class="subtitle">I-describe, bawal ang 5 words</p>
          </div>
        </div>
      </header>

      <!-- Main Taboo Card -->
      <section class="stage-card" :class="{ 'is-resetting': isResetting }">
        <div class="progress-track" aria-hidden="true">
          <div class="progress-fill" :style="{ transform: `scaleX(${progressPercent / 100})` }" />
        </div>

        <div class="stage-meta">
          <span
            v-if="currentCard && !isHidden"
            class="deck-tag"
            :class="{ 'is-muted': isCurrentDeckDisabled }"
          >
            {{ currentCard.deckLabel }}<template v-if="isCurrentDeckDisabled"> (off)</template>
          </span>
          <span v-else class="deck-summary">
            {{ activeDeckSummary }}
          </span>
          <span class="remaining-text">{{ remaining.length }} / {{ activePool.length }} left</span>
        </div>

        <div class="card-viewport" aria-live="polite">
          <div
            v-if="currentCard && isHidden"
            :key="`hidden-${hideSeq}`"
            class="word-display is-hidden is-hide-flip"
          >
            <span class="sr-only">Card hidden. </span>
            <span aria-hidden="true">&bull;&bull;&bull;&bull;&bull;&bull;</span>
            <span class="hidden-hint">Tap Show Card when ready</span>
          </div>

          <div
            v-else-if="currentCard"
            :key="`card-${dealSeq}-${hideSeq}`"
            class="taboo-body"
            :class="{
              'is-dealing': dealSeq > 0,
              'is-hide-flip': dealSeq === 0 && hideSeq > 0,
            }"
          >
            <div class="word-display" :class="wordSizeClass">
              {{ currentCard.word }}
            </div>

            <ul class="forbidden-list" aria-label="Forbidden words">
              <li
                v-for="(item, index) in currentCard.forbidden"
                :key="`${currentCard.id}-${index}`"
                class="forbidden-item"
              >
                <span class="forbidden-mark" aria-hidden="true">&times;</span>
                <span class="forbidden-word">{{ item }}</span>
              </li>
            </ul>
          </div>

          <div v-else-if="isAllDone" key="done" class="word-display is-done">
            All cards in active decks rolled! Enable more decks or tap Reset.
          </div>

          <div v-else key="idle" class="word-display is-idle">
            Tap Roll to start!
          </div>
        </div>

        <p v-if="currentCard && remaining.length === 0" class="deck-exhausted-note" role="status">
          Last card in active decks — enable more decks or tap Reset.
        </p>

        <!-- Stage Tool -->
        <div class="stage-tools">
          <button
            type="button"
            class="chip-btn"
            :aria-pressed="isHidden"
            :disabled="!currentCard"
            @click="toggleHide"
          >
            {{ isHidden ? 'Show Card' : 'Hide Card' }}
          </button>
        </div>
      </section>

      <!-- Bottom Thumb-Zone Dock -->
      <footer class="bottom-dock">
        <button type="button" class="btn-history" @click="isHistoryOpen = true">
          <span>Already Rolled</span>
          <span
            :key="`${totalRolledCount}-${badgeAnim}`"
            class="history-badge"
            :class="{
              'is-bumped': badgeAnim === 'bump',
              'is-reset-drop': badgeAnim === 'reset',
            }"
          >
            {{ totalRolledCount }}
          </span>
        </button>

        <button
          type="button"
          class="btn-roll"
          :disabled="remaining.length === 0"
          @click="rollCard"
        >
          {{ rollButtonLabel }}
        </button>
      </footer>
    </main>

    <!-- Toggleable Decks Bottom Sheet -->
    <dialog
      ref="decksDialogRef"
      class="decks-sheet"
      :class="{
        'is-opening': decksSheetPhase === 'opening',
        'is-open': decksSheetPhase === 'open',
        'is-closing': decksSheetPhase === 'closing',
      }"
      :aria-labelledby="decksTitleId"
      @cancel.prevent="isDecksOpen = false"
      @click="handleDecksBackdropClick"
      @transitionend="handleDecksTransitionEnd"
    >
      <div v-if="isDecksRendered" class="sheet-inner">
        <div class="sheet-handle" aria-hidden="true" />
        <div class="sheet-header">
          <div>
            <h2 :id="decksTitleId" class="sheet-title">{{ decksButtonLabel }}</h2>
            <p class="sheet-subtitle">
              {{ activePool.length }} cards active, {{ remaining.length }} left
            </p>
          </div>
          <button
            type="button"
            class="sheet-close"
            aria-label="Close decks selector"
            @click="isDecksOpen = false"
          >
            Done
          </button>
        </div>

        <div class="deck-quick-actions">
          <button
            type="button"
            class="deck-quick-btn"
            :disabled="isAllDecksSelected"
            @click="selectAllDecks"
          >
            Select All
          </button>
          <button
            type="button"
            class="deck-quick-btn"
            :disabled="isDefaultDecksSelected"
            @click="resetDefaultDecks"
          >
            Defaults
          </button>
        </div>

        <div class="sheet-body">
          <ul class="deck-list">
            <li v-for="deck in deckStats" :key="deck.id">
              <button
                type="button"
                role="checkbox"
                class="deck-row"
                :class="{
                  'is-enabled': deck.enabled,
                  'is-locked': deck.isLocked,
                }"
                :aria-checked="deck.enabled"
                :aria-disabled="deck.isLocked"
                @click="toggleDeck(deck.id)"
              >
                <span class="deck-check" aria-hidden="true">
                  <span v-if="deck.enabled" class="deck-check-mark">&#10003;</span>
                </span>
                <span class="deck-info">
                  <span class="deck-row-top">
                    <span class="deck-name">{{ deck.label }}</span>
                    <span class="deck-count">
                      <template v-if="deck.remainingCount < deck.totalCount">
                        {{ deck.remainingCount }}/{{ deck.totalCount }} left
                      </template>
                      <template v-else>{{ deck.totalCount }} cards</template>
                    </span>
                  </span>
                  <span class="deck-desc">{{ deck.description }}</span>
                  <span v-if="deck.isLocked" class="deck-lock-note">
                    Keep at least 1 deck active
                  </span>
                </span>
              </button>
            </li>
          </ul>
        </div>
      </div>
    </dialog>

    <HistorySheet
      :open="isHistoryOpen"
      :title="historySheetTitle"
      empty-text="No cards rolled yet."
      :items="historyItems"
      layout="list"
      @close="isHistoryOpen = false"
    />
  </div>
</template>

<style scoped>
.game-shell {
  --accent: #f59e0b;
  --accent-ink: #121110;
  --accent-tint: #2d2312;
  --accent-mark: #fbbf24;
  --danger-mark: #f87171;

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
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.topbar-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-left: auto;
}

.btn-back {
  display: inline-flex;
  align-items: center;
  text-decoration: none;
  border: 1.5px solid var(--border);
  border-radius: 10px;
  padding: 8px 12px;
  min-height: 44px;
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--ink-muted);
  background: var(--surface);
  white-space: nowrap;
  flex-shrink: 0;
  user-select: none;
}

.btn-back:active {
  color: var(--ink);
  background: var(--surface-hover);
}

.btn-decks {
  appearance: none;
  display: inline-flex;
  align-items: center;
  border: 1.5px solid var(--border-strong);
  border-radius: 10px;
  padding: 8px 12px;
  min-height: 44px;
  font-variant-numeric: tabular-nums;
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--ink);
  background: var(--surface);
  cursor: pointer;
  white-space: nowrap;
  transition:
    background-color 140ms ease,
    border-color 140ms ease,
    transform 120ms var(--ease-snap);
}

.btn-decks:active {
  background: var(--surface-hover);
  transform: scale(0.97);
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

/* Main Card */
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
  justify-content: space-between;
  gap: 10px;
  padding: 10px 18px 0;
  min-height: 28px;
}

.deck-tag {
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--accent-mark);
}

.deck-tag.is-muted {
  color: var(--ink-muted);
}

.deck-summary {
  font-family: var(--font-mono);
  font-size: 0.76rem;
  font-weight: 600;
  color: var(--ink-muted);
}

.remaining-text {
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--ink-muted);
  white-space: nowrap;
}

.card-viewport {
  flex: 1;
  min-height: 220px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 12px 18px 14px;
}

.taboo-body {
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20px;
}

.word-display {
  text-align: center;
  font-size: clamp(2rem, 8.8vw, 2.95rem);
  font-weight: 800;
  line-height: 1.06;
  letter-spacing: -0.03em;
  color: var(--ink);
  text-wrap: balance;
  word-break: break-word;
  user-select: none;
}

.word-display.is-medium {
  font-size: clamp(1.75rem, 7.6vw, 2.55rem);
}

.word-display.is-long {
  font-size: clamp(1.5rem, 6.6vw, 2.2rem);
}

.word-display.is-xl-long {
  font-size: clamp(1.3rem, 5.8vw, 1.9rem);
}

.word-display.is-idle {
  font-size: 1.2rem;
  font-weight: 600;
  letter-spacing: -0.01em;
  color: var(--ink-muted);
}

.word-display.is-done {
  font-size: 1.05rem;
  font-weight: 700;
  letter-spacing: -0.01em;
  line-height: 1.35;
  color: var(--accent-mark);
  max-width: 28ch;
}

.word-display.is-hidden {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  font-family: var(--font-mono);
  letter-spacing: 0.2em;
  color: var(--ink-muted);
}

.hidden-hint {
  font-family: var(--font-sans);
  font-size: 0.8rem;
  font-weight: 600;
  letter-spacing: 0;
  color: var(--ink-muted);
}

/* Forbidden Words List */
.forbidden-list {
  width: 100%;
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  border-top: 1.5px solid var(--border);
}

.forbidden-item {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 12px;
  padding: 10px 8px;
  font-size: clamp(0.95rem, 4vw, 1.08rem);
  font-weight: 700;
  line-height: 1.25;
  color: var(--ink);
  user-select: none;
}

.forbidden-item + .forbidden-item {
  border-top: 1px solid var(--rule);
}

.forbidden-mark {
  width: 14px;
  text-align: center;
  flex-shrink: 0;
  font-family: var(--font-mono);
  font-size: 0.92rem;
  font-weight: 700;
  color: var(--danger-mark);
  line-height: 1;
}

.forbidden-word {
  text-align: left;
}

.deck-exhausted-note {
  margin: 0 18px 12px;
  font-size: 0.78rem;
  font-weight: 600;
  line-height: 1.35;
  text-align: center;
  color: var(--accent-mark);
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
  border: 0;
}

/* Stage Tool */
.stage-tools {
  display: grid;
  grid-template-columns: 1fr;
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
  border-bottom-left-radius: 14px;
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

/* Toggleable Decks Sheet */
.decks-sheet {
  position: fixed;
  inset: auto 0 0 0;
  margin: 0 auto;
  width: 100%;
  max-width: 460px;
  max-height: 82dvh;
  background: var(--card);
  color: var(--ink);
  border: 1.5px solid var(--border-strong);
  border-bottom: 0;
  border-radius: 20px 20px 0 0;
  padding: 0;
  transform: translateY(100%);
  opacity: 0.96;
  will-change: transform, opacity;
}

.decks-sheet[open] {
  display: flex;
  flex-direction: column;
}

.decks-sheet.is-open {
  transform: translateY(0);
  opacity: 1;
  transition:
    transform 280ms var(--ease-deal),
    opacity 180ms ease;
}

.decks-sheet.is-closing {
  transform: translateY(100%);
  opacity: 0.92;
  transition:
    transform 190ms var(--ease-tuck),
    opacity 160ms ease;
}

.decks-sheet::backdrop {
  background: rgba(8, 7, 6, 0);
  transition: background-color 220ms ease;
}

.decks-sheet.is-open::backdrop {
  background: rgba(8, 7, 6, 0.72);
}

.decks-sheet.is-closing::backdrop {
  background: rgba(8, 7, 6, 0);
  transition: background-color 180ms ease;
}

.sheet-inner {
  display: flex;
  flex-direction: column;
  min-height: 0;
  max-height: inherit;
  padding: 10px 16px max(20px, env(safe-area-inset-bottom));
}

.sheet-handle {
  width: 38px;
  height: 4px;
  border-radius: 999px;
  background: var(--border-strong);
  margin: 0 auto 12px;
}

.sheet-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 12px;
  border-bottom: 1.5px solid var(--border);
}

.sheet-title {
  margin: 0;
  font-size: 1rem;
  font-weight: 800;
  color: var(--ink);
}

.sheet-subtitle {
  margin: 2px 0 0;
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
  font-size: 0.76rem;
  font-weight: 500;
  color: var(--ink-muted);
}

.sheet-close {
  appearance: none;
  border: 1.5px solid var(--border-strong);
  border-radius: 8px;
  padding: 8px 14px;
  min-height: 44px;
  background: var(--surface);
  color: var(--ink);
  font-size: 0.82rem;
  font-weight: 700;
  cursor: pointer;
  transition:
    background-color 140ms ease,
    transform 120ms var(--ease-snap);
}

.sheet-close:active {
  background: var(--surface-hover);
  transform: scale(0.96);
}

.deck-quick-actions {
  display: flex;
  gap: 8px;
  padding: 10px 0 4px;
}

.deck-quick-btn {
  appearance: none;
  border: 1.5px solid var(--border);
  border-radius: 8px;
  padding: 8px 14px;
  min-height: 44px;
  background: var(--surface);
  color: var(--ink);
  font-size: 0.78rem;
  font-weight: 700;
  cursor: pointer;
  transition:
    background-color 140ms ease,
    border-color 140ms ease;
}

.deck-quick-btn:active:not(:disabled) {
  background: var(--surface-hover);
}

.deck-quick-btn:disabled {
  opacity: 0.38;
  cursor: not-allowed;
}

.sheet-body {
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  padding-top: 8px;
  scrollbar-width: thin;
  scrollbar-color: var(--border-strong) transparent;
}

.deck-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.deck-row {
  appearance: none;
  width: 100%;
  text-align: left;
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 12px;
  border-radius: 12px;
  border: 1.5px solid var(--border);
  background: var(--surface);
  color: var(--ink);
  cursor: pointer;
  transition:
    background-color 140ms ease,
    border-color 140ms ease;
}

.deck-row.is-enabled {
  border-color: var(--accent);
  background: var(--accent-tint);
}

.deck-row.is-locked {
  cursor: default;
}

.deck-row:active:not(.is-locked) {
  filter: brightness(1.06);
}

.deck-check {
  width: 22px;
  height: 22px;
  margin-top: 1px;
  border-radius: 6px;
  border: 1.5px solid var(--border-strong);
  background: var(--card);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.deck-row.is-enabled .deck-check {
  background: var(--accent);
  border-color: var(--accent);
  color: var(--accent-ink);
}

.deck-check-mark {
  font-size: 0.85rem;
  font-weight: 800;
  line-height: 1;
}

.deck-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.deck-row-top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}

.deck-name {
  font-size: 0.94rem;
  font-weight: 800;
  color: var(--ink);
}

.deck-count {
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
  font-size: 0.76rem;
  font-weight: 600;
  color: var(--ink-muted);
  white-space: nowrap;
}

.deck-row.is-enabled .deck-count {
  color: var(--accent-mark);
}

.deck-desc {
  font-size: 0.8rem;
  font-weight: 500;
  line-height: 1.35;
  color: var(--ink-muted);
}

.deck-lock-note {
  margin-top: 2px;
  font-family: var(--font-mono);
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--accent-mark);
}

@media (max-width: 359px) {
  .topbar-nav,
  .topbar-actions {
    gap: 6px;
  }

  .btn-back,
  .btn-decks,
  .topbar-actions .btn-reset {
    padding: 8px 10px;
  }

  .topbar-actions .btn-reset {
    min-width: 84px;
  }
}

@media (hover: hover) and (pointer: fine) {
  .btn-back:hover {
    color: var(--ink);
    background: var(--surface-hover);
  }

  .btn-decks:hover,
  .btn-reset:hover:not(:disabled),
  .btn-history:hover,
  .chip-btn:hover:not(:disabled),
  .deck-quick-btn:hover:not(:disabled),
  .sheet-close:hover {
    background: var(--surface-hover);
  }

  .btn-reset.is-confirming:hover {
    background: var(--danger);
  }

  .btn-roll:hover:not(:disabled) {
    filter: brightness(1.05);
  }

  .deck-row:hover:not(.is-enabled) {
    background: var(--surface-hover);
  }
}

@media (prefers-reduced-motion: reduce) {
  .decks-sheet {
    transform: none;
    opacity: 0;
  }

  .decks-sheet.is-open {
    transform: none;
    opacity: 1;
    transition: opacity 120ms linear;
  }

  .decks-sheet.is-closing {
    transform: none;
    opacity: 0;
    transition: opacity 100ms linear;
  }

  .decks-sheet::backdrop,
  .decks-sheet.is-closing::backdrop {
    transition: none;
  }

  .btn-decks,
  .sheet-close,
  .deck-row,
  .deck-quick-btn,
  .progress-fill {
    transition: none;
  }

  .btn-decks:active,
  .sheet-close:active,
  .btn-roll:active:not(:disabled) {
    transform: none;
  }
}
</style>
