<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, useId, watch } from 'vue'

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

const titleId = useId()
const dialogRef = ref<HTMLDialogElement | null>(null)
let previousActiveElement: HTMLElement | null = null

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
  if (isOpen) {
    previousActiveElement =
      document.activeElement instanceof HTMLElement ? document.activeElement : null
    await nextTick()
    const dialog = dialogRef.value
    if (dialog && !dialog.open) {
      dialog.showModal()
    }
  } else {
    const dialog = dialogRef.value
    if (dialog?.open) {
      dialog.close()
    }
    previousActiveElement?.focus()
    previousActiveElement = null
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
  if (dialogRef.value?.open) {
    dialogRef.value.close()
  }
})
</script>

<template>
  <dialog
    ref="dialogRef"
    class="history-sheet"
    :aria-labelledby="titleId"
    @cancel.prevent="emit('close')"
    @click="handleBackdropClick"
  >
    <div v-if="open" class="sheet-inner">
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
            v-for="entry in reversedItems"
            :key="entry.num"
            class="history-item"
            :class="{
              'is-latest': entry.isLatest,
              'item-list': layout === 'list',
            }"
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
}

.history-sheet[open] {
  display: flex;
  flex-direction: column;
}

.history-sheet::backdrop {
  background: rgba(8, 7, 6, 0.72);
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
</style>
