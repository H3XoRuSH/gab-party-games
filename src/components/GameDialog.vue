<script setup lang="ts">
import { ref, useId } from 'vue'
import { prefersReducedMotion } from '../utils/transition'
import { genieFrames } from '../utils/genie'

defineProps<{ title: string }>()
const titleId = useId()
const dialog = ref<HTMLDialogElement>()
let trigger: HTMLElement | null = null

const OPEN_MS = 240
const CLOSE_MS = 180

let motion: Animation | undefined
let openRaf: number | null = null

function cancelOpenRaf() {
  if (openRaf !== null) {
    cancelAnimationFrame(openRaf)
    openRaf = null
  }
}

function open(event?: MouseEvent) {
  const el = dialog.value
  if (!el || el.open) return
  const button = event?.currentTarget
  trigger = button instanceof HTMLElement
    ? button.querySelector<HTMLElement>('[data-genie-origin]') ?? button
    : null
  const animate = trigger && !prefersReducedMotion()
  if (animate) el.dataset.genie = 'opening'
  el.showModal()
  if (animate && trigger) {
    const frames = genieFrames(el.getBoundingClientRect(), trigger.getBoundingClientRect())
    motion?.cancel()
    motion = el.animate(frames, { duration: OPEN_MS, fill: 'backwards' })
    cancelOpenRaf()
    openRaf = requestAnimationFrame(() => {
      openRaf = null
      if (el.open && el.dataset.genie === 'opening') {
        el.dataset.genie = 'open'
      }
    })
  }
}

async function close(afterClose?: () => void) {
  const el = dialog.value
  if (!el?.open || el.dataset.genie === 'closing') return
  cancelOpenRaf()
  if (trigger && !prefersReducedMotion()) {
    el.dataset.genie = 'closing'
    if (motion?.playState === 'running') {
      // Retrace a partially opened funnel without jumping to full size.
      motion.updatePlaybackRate(-(OPEN_MS / CLOSE_MS))
    } else {
      const frames = genieFrames(el.getBoundingClientRect(), trigger.getBoundingClientRect())
      motion = el.animate(frames, { duration: CLOSE_MS, direction: 'reverse', fill: 'forwards' })
    }
    await motion.finished.catch(() => {})
    if (!el.isConnected) return
  }
  el.close()
  motion?.cancel()
  motion = undefined
  delete el.dataset.genie
  trigger = null
  afterClose?.()
}

defineExpose({ open, close })
</script>

<template>
  <dialog ref="dialog" :aria-labelledby="titleId" @click.self="close()" @cancel.prevent="close()">
    <div class="panel">
      <header>
        <h2 :id="titleId">{{ title }}</h2>
        <button type="button" autofocus @click="close()">Done</button>
      </header>
      <slot />
    </div>
  </dialog>
</template>

<style scoped>
dialog {
  color: var(--ink);
  background: var(--card);
  border: 1px solid var(--border-strong);
  border-radius: 20px;
  width: min(430px, 94vw);
  max-height: 88dvh;
  padding: 0;
  text-align: left;
  line-height: 1.45;
  overscroll-behavior: contain;
}
dialog::backdrop { background: rgb(0 0 0 / 75%); }
@media (prefers-reduced-motion: no-preference) {
  dialog[data-genie] { transform-origin: top left; }
  dialog[data-genie]::backdrop { transition: background-color 240ms ease; }
  dialog[data-genie="opening"]::backdrop,
  dialog[data-genie="closing"]::backdrop { background-color: transparent; }
  dialog[data-genie="closing"]::backdrop { transition-duration: 180ms; }
}
.panel { padding: 0 18px 20px; }
header {
  position: sticky;
  top: 0;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-block: 14px;
  background: var(--card);
}
h2 { font-size: 1.3rem; margin: 0; }
button {
  background: var(--surface);
  color: inherit;
  border: 1px solid var(--border-strong);
  border-radius: 10px;
  min-height: 44px;
  font-weight: 700;
  padding-inline: 14px;
  cursor: pointer;
}
</style>
