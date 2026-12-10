<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, useId, watch } from 'vue'
import { prefersReducedMotion } from '../utils/transition'

interface Props {
  open: boolean
  title: string
  emptyText: string
  items: readonly string[]
  layout?: 'wrap' | 'list'
}

const props = withDefaults(defineProps<Props>(), {
  layout: 'wrap',
})

const emit = defineEmits<{
  close: []
}>()

const CLOSE_FALLBACK_MS = 380

const titleId = useId()
const dialogRef = ref<HTMLDialogElement | null>(null)
const isRendered = ref(props.open)
const sheetPhase = ref<'closed' | 'opening' | 'open' | 'closing'>(props.open ? 'open' : 'closed')
let previousActiveElement: HTMLElement | null = null
let closeTimer: ReturnType<typeof setTimeout> | null = null
let openRafA: number | null = null
let openRafB: number | null = null

function clearPendingAnimation(): void {
  if (closeTimer !== null) {
    clearTimeout(closeTimer)
    closeTimer = null
  }
  if (openRafA !== null) {
    cancelAnimationFrame(openRafA)
    openRafA = null
  }
  if (openRafB !== null) {
    cancelAnimationFrame(openRafB)
    openRafB = null
  }
}

function finalizeClose(): void {
  const dialog = dialogRef.value
  if (dialog?.open) {
    dialog.close()
  }
  isRendered.value = false
  sheetPhase.value = 'closed'
  previousActiveElement?.focus()
  previousActiveElement = null
}

const reversedItems = computed(() => {
  const total = props.items.length
  return Array.from({ length: total }, (_, idx) => {
    const originalIndex = total - 1 - idx
    return {
      num: originalIndex + 1,
      label: props.items[originalIndex] ?? '',
      isLatest: originalIndex === total - 1,
    }
  })
})

async function syncDialog(isOpen: boolean): Promise<void> {
  clearPendingAnimation()

  if (isOpen) {
    if (!isRendered.value) {
      previousActiveElement =
        document.activeElement instanceof HTMLElement ? document.activeElement : null
    }
    isRendered.value = true
    const reduced = prefersReducedMotion()
    sheetPhase.value = reduced ? 'open' : 'opening'
    await nextTick()
    const dialog = dialogRef.value
    if (dialog && !dialog.open) {
      dialog.showModal()
    }
    if (!reduced) {
      openRafA = requestAnimationFrame(() => {
        openRafA = null
        openRafB = requestAnimationFrame(() => {
          openRafB = null
          if (props.open) {
            sheetPhase.value = 'open'
          }
        })
      })
    }
  } else {
    if (!isRendered.value) {
      finalizeClose()
      return
    }
    if (prefersReducedMotion()) {
      finalizeClose()
      return
    }
    sheetPhase.value = 'closing'
    closeTimer = setTimeout(() => {
      closeTimer = null
      if (!props.open && sheetPhase.value === 'closing') {
        finalizeClose()
      }
    }, CLOSE_FALLBACK_MS)
  }
}

function handleDialogTransitionEnd(event: TransitionEvent): void {
  if (
    sheetPhase.value === 'closing' &&
    !props.open &&
    event.target === dialogRef.value &&
    event.propertyName === 'transform'
  ) {
    clearPendingAnimation()
    openRafA = requestAnimationFrame(() => {
      openRafA = null
      if (!props.open && sheetPhase.value === 'closing') {
        finalizeClose()
      }
    })
  }
}

function handleBackdropClick(event: MouseEvent): void {
  if (event.target === dialogRef.value) {
    emit('close')
  }
}

watch(
  () => props.open,
  (isOpen) => {
    void syncDialog(isOpen)
  },
)

onMounted(() => {
  if (props.open) {
    void syncDialog(true)
  }
})

onUnmounted(() => {
  clearPendingAnimation()
  if (dialogRef.value?.open) {
    dialogRef.value.close()
  }
})
</script>

<template>
  <dialog
    ref="dialogRef"
    class="history-sheet"
    :class="{
      'is-opening': sheetPhase === 'opening',
      'is-open': sheetPhase === 'open',
      'is-closing': sheetPhase === 'closing',
    }"
    :aria-labelledby="titleId"
    @cancel.prevent="emit('close')"
    @click="handleBackdropClick"
    @transitionend="handleDialogTransitionEnd"
  >
    <div v-if="isRendered" class="sheet-inner">
      <div class="sheet-handle" aria-hidden="true" />
      <div class="sheet-header">
        <h2 :id="titleId" class="sheet-title">{{ title }}</h2>
        <button
          type="button"
          class="sheet-close"
          aria-label="Close history"
          @click="emit('close')"
        >
          Done
        </button>
      </div>
      <div class="sheet-body" :class="{ 'is-list-body': layout === 'list' }">
        <p v-if="reversedItems.length === 0" class="history-empty">
          {{ emptyText }}
        </p>
        <ol
          v-else
          class="history-list"
          :class="layout === 'list' ? 'layout-list' : 'layout-wrap'"
        >
          <li
            v-for="(entry, idx) in reversedItems"
            :key="entry.num"
            class="history-item"
            :class="{
              'is-latest': entry.isLatest,
              'item-list': layout === 'list',
            }"
            :style="{ '--item-idx': Math.min(idx, 9) }"
          >
            <span class="history-num">#{{ entry.num }}</span>
            <span>{{ entry.label }}</span>
          </li>
        </ol>
      </div>
    </div>
  </dialog>
</template>

<style scoped>
.history-sheet {
  position: fixed;
  inset: auto 0 0 0;
  margin: 0 auto;
  width: 100%;
  max-width: 460px;
  max-height: 75dvh;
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

.history-sheet[open] {
  display: flex;
  flex-direction: column;
}

.history-sheet.is-open {
  transform: translateY(0);
  opacity: 1;
  transition:
    transform 280ms var(--ease-deal),
    opacity 180ms ease;
}

.history-sheet.is-closing {
  transform: translateY(100%);
  opacity: 0.92;
  transition:
    transform 190ms var(--ease-tuck),
    opacity 160ms ease;
}

.history-sheet::backdrop {
  background: rgba(8, 7, 6, 0);
  transition: background-color 220ms ease;
}

.history-sheet.is-open::backdrop {
  background: rgba(8, 7, 6, 0.72);
}

.history-sheet.is-closing::backdrop {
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
  transition: background-color 140ms ease, transform 120ms var(--ease-snap);
}

.sheet-close:active {
  background: var(--surface-hover);
  transform: scale(0.96);
}

.sheet-body {
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  padding-top: 14px;
}

.sheet-body.is-list-body {
  padding-top: 12px;
}

.history-empty {
  margin: 18px 0 24px;
  font-size: 0.88rem;
  color: var(--ink-muted);
  text-align: center;
}

.history-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  gap: 8px;
}

.history-list.layout-wrap {
  flex-wrap: wrap;
}

.history-list.layout-list {
  flex-direction: column;
}

.history-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  border-radius: 8px;
  background: var(--surface);
  border: 1px solid var(--border);
  font-size: 0.88rem;
  font-weight: 600;
  color: var(--ink);
}

.history-item.item-list {
  display: flex;
  align-items: baseline;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 10px;
  font-size: 0.92rem;
}

.history-item.is-latest {
  border-color: var(--accent);
  background: var(--accent-tint);
}

.history-num {
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
  font-size: 0.72rem;
  font-weight: 600;
  color: var(--ink-muted);
  flex-shrink: 0;
}

.history-item.item-list .history-num {
  font-size: 0.74rem;
}

.history-sheet.is-open .history-item {
  animation: discard-chip-fan 240ms var(--ease-deal) calc(50ms + var(--item-idx, 0) * 22ms) both;
}

@keyframes discard-chip-fan {
  from {
    opacity: 0;
    transform: translateY(10px) scale(0.97);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

@media (prefers-reduced-motion: reduce) {
  .history-sheet {
    transform: none;
    opacity: 0;
  }

  .history-sheet.is-open {
    transform: none;
    opacity: 1;
    transition: opacity 120ms linear;
  }

  .history-sheet.is-closing {
    transform: none;
    opacity: 0;
    transition: opacity 100ms linear;
  }

  .history-sheet.is-open .history-item {
    animation: none;
  }

  .sheet-close {
    transition: background-color 120ms linear;
  }

  .sheet-close:active {
    transform: none;
  }
}
</style>
