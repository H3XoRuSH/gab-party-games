<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import LiquidSilkCanvas from '../components/LiquidSilkCanvas.vue'
import GameDialog from '../components/GameDialog.vue'
import { guides } from '../data/guides'
import GameIcon from '../components/GameIcon.vue'
import { prefersReducedMotion, transitionState } from '../utils/transition'
import { CARD_ART, type GameArtId } from '../data/cardArt'

const colors: Record<GameArtId, string> = {
  'no-touching-lips': 'var(--lips)',
  tumpakners: 'var(--tumpakners)',
  'pinoy-henyo': 'var(--henyo)',
  'sabay-pose': 'var(--sabay-pose)',
  'bawal-sabihin': 'var(--bawal-sabihin)',
  'blind-karaoke': 'var(--blind-karaoke)',
  'starts-with': 'var(--starts-with)',
}
const games = Object.values(CARD_ART)
const count = games.length
const router = useRouter()
const backdropFallback = ref(false)
const library = ref<InstanceType<typeof GameDialog>>()
const deck = ref<HTMLElement>()
const selected = ref(Math.max(0, games.findIndex(game => '/' + game.id === transitionState.lastGamePath)))
const current = computed(() => games[selected.value]!)
const position = ref(selected.value)
let frame = 0

// Measure the shortest distance around the loop, including across the last card.
function distance(index: number, from: number) {
  const delta = index - from
  return delta - count * Math.round(delta / count)
}

function cardStyle(index: number) {
  const offset = distance(index, position.value)
  const depth = Math.abs(offset)
  const side = Math.sign(offset)
  const x = Math.min(depth, 1) * 102 + Math.max(0, depth - 1) * 53
  const tilt = side * Math.min(depth, 1) * 32
  return {
    '--color': colors[games[index]!.id],
    transform: `translate3d(${side * x}%, ${depth * 2}%, ${-depth * 160}px)
      rotateY(${-tilt}deg) rotateZ(${side * depth * 3}deg) scale(${1 - depth * 0.07})`,
    zIndex: Math.round(100 - depth * 20),
    opacity: Math.min(1, Math.max(0, 3 - depth)),
    filter: `brightness(${1 - depth * 0.22})`,
    pointerEvents: depth > 2.5 ? 'none' as const : 'auto' as const,
  }
}

function settle() {
  cancelAnimationFrame(frame)
  const start = performance.now()
  const from = position.value
  const delta = distance(selected.value, from)
  function animate(now: number) {
    const t = Math.min(1, Math.max(0, (now - start) / 420))
    position.value = from + delta * (1 - (1 - t) ** 4)
    if (t < 1) frame = requestAnimationFrame(animate)
    else position.value = selected.value
  }
  if (!delta || prefersReducedMotion()) position.value = selected.value
  else frame = requestAnimationFrame(animate)
}

function select(index: number) {
  const focused = deck.value?.contains(document.activeElement)
  selected.value = ((index % count) + count) % count
  settle()
  if (focused) void nextTick(focusCard)
}

function focusCard() {
  deck.value?.querySelector<HTMLElement>('.active')?.focus({ preventScroll: true })
}

function play(index: number) {
  void router.push('/' + games[index]!.id)
}

function handleKeydown(event: KeyboardEvent) {
  if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
  const key = event.key
  if (key === 'ArrowRight' || key === 'ArrowDown') select(selected.value + 1)
  else if (key === 'ArrowLeft' || key === 'ArrowUp') select(selected.value - 1)
  else if (key === 'Home') select(0)
  else if (key === 'End') select(count - 1)
  else return
  event.preventDefault()
}

let lastWheel = -Infinity
let wheelTotal = 0
function wheel(event: WheelEvent) {
  if (event.ctrlKey || (event.target instanceof Element && event.target.closest('dialog'))) return
  const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY
  if (event.timeStamp - lastWheel < 300 || drag) return
  wheelTotal += delta * (event.deltaMode ? 32 : 1)
  if (Math.abs(wheelTotal) < 32) return
  select(selected.value + Math.sign(wheelTotal))
  wheelTotal = 0
  lastWheel = event.timeStamp
}

let drag: { id: number; x: number; y: number; start: number; width: number } | null = null
let moved = false
function begin(event: PointerEvent) {
  if (!event.isPrimary || event.button !== 0) return
  event.preventDefault()
  moved = false
  const target = event.target as HTMLElement
  target.setPointerCapture(event.pointerId)
  drag = {
    id: event.pointerId, x: event.clientX, y: event.clientY, start: position.value,
    width: deck.value!.querySelector<HTMLElement>('.active')!.offsetWidth,
  }
}

function displacement(event: PointerEvent, origin: { x: number; y: number }) {
  const dx = origin.x - event.clientX
  const dy = origin.y - event.clientY
  return Math.abs(dx) > Math.abs(dy) ? dx : dy
}

function move(event: PointerEvent) {
  if (drag?.id !== event.pointerId) return
  const travel = displacement(event, drag)
  if (!moved && Math.abs(travel) < 8) return
  moved = true
  cancelAnimationFrame(frame)
  if (!prefersReducedMotion()) position.value = drag.start + travel / drag.width
}

function end(event: PointerEvent) {
  if (drag?.id !== event.pointerId) return
  if (moved) {
    const travel = displacement(event, drag)
    const steps = Math.abs(travel) < 30 || event.type === 'pointercancel'
      ? 0 : Math.sign(travel) * Math.max(1, Math.round(Math.abs(travel) / drag.width))
    select(selected.value + steps)
  }
  drag = null
}

function activate(event: MouseEvent, index: number) {
  if (event.detail && moved) return
  if (index === selected.value) play(index)
  else select(index)
}

onMounted(() => {
  if (transitionState.returnedFromGame) focusCard()
})
onUnmounted(() => {
  cancelAnimationFrame(frame)
})
</script>

<template>
  <div class="home-stage" @wheel.passive="wheel">
    <div class="ambient-backdrop" aria-hidden="true">
      <LiquidSilkCanvas v-if="!backdropFallback" @fallback="backdropFallback = true" />
    </div>
    <div class="sheet">
      <h1>Gab Party Games</h1>
      <main @keydown="handleKeydown" aria-label="Choose a game" aria-roledescription="carousel">
        <div ref="deck" class="deck" @pointerdown="begin" @pointermove="move"
          @pointerup="end" @pointercancel="end">
          <button v-for="(game, i) in games" :key="game.id" class="card"
            :class="{ active: i === selected }" :style="cardStyle(i)"
            :tabindex="i === selected ? 0 : -1" :aria-hidden="i !== selected"
            :aria-label="game.label + ', Play'" :aria-describedby="i === selected ? 'game-preview' : undefined"
            @click="activate($event, i)">
            <span class="rank">{{ game.number }}</span>
            <GameIcon class="icon" :game="game.id" :animated="i === selected" />
            <span class="name">{{ game.label }}</span>
            <span class="play">Play</span>
            <span class="rank opposite">{{ game.number }}</span>
          </button>
        </div>
        <p id="game-preview" class="preview">{{ guides[current.id].goal }}</p>
        <nav aria-label="Browse games">
          <button class="arrow" aria-label="Previous game" @click="select(selected - 1)">
            <svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>
          </button>
          <div class="dots">
            <button v-for="(game, i) in games" :key="game.id" :aria-label="game.label"
              :aria-current="i === selected" :title="game.label" :style="{ '--color': colors[game.id] }"
              @click="select(i)" />
          </div>
          <button class="arrow" aria-label="Next game" @click="select(selected + 1)">
            <svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>
          </button>
        </nav>
        <span class="sr" aria-live="polite">{{ current.label }}, {{ selected + 1 }} of {{ count }}</span>
        <button type="button" class="browse" aria-haspopup="dialog" @click="library?.open($event)">
          <span data-genie-origin>All games</span>
        </button>
      </main>
      <GameDialog ref="library" title="All games">
        <div class="library">
          <button v-for="(game, index) in games" :key="game.id" type="button"
            @click="library?.close(() => play(index))">
            <GameIcon :animated="false" :game="game.id" :style="{ color: colors[game.id] }" />
            <span>{{ game.label }}<small>{{ guides[game.id].goal }}</small></span>
          </button>
        </div>
      </GameDialog>
      <footer class="sheet-footer">
        <a
          class="bygab-link"
          href="https://bygab.dev"
          aria-label="More projects on bygab.dev"
          title="bygab.dev"
        >
          <svg class="bygab-mark" viewBox="0 0 310 96" aria-hidden="true">
            <path fill-rule="evenodd" d="M0 0h16v27q6-8 17-8c15 0 25 12 25 29S48 77 33 77q-12 0-17-9v7H0zm29 33c-8 0-13 6-13 15s5 15 13 15 13-6 13-15-5-15-13-15Z"/>
            <path d="M55 21h17l12 34 11-34h17L90 78Q84 96 66 96h-7V83h6q8 0 10-8Z"/>
            <path fill-rule="evenodd" d="M151 21h16v48q0 27-30 27-23 0-27-18h17q2 6 11 6 13 0 13-14v-5q-6 8-17 8c-15 0-25-11-25-27 0-15 10-27 25-27q11 0 17 8zm-13 12c-8 0-13 5-13 13s5 14 13 14 13-6 13-14-5-13-13-13Z"/>
            <path fill-rule="evenodd" d="M211 75v-6q-6 8-19 8c-12 0-20-7-20-17 0-13 9-17 23-19l15-2v-1q0-7-10-7-9 0-10 7h-16q2-19 27-19 25 0 25 22v34zm-1-26-11 2q-11 1-11 8 0 6 9 6 13 0 13-13Z"/>
            <path transform="translate(232 0)" fill-rule="evenodd" d="M0 0h16v27q6-8 17-8c15 0 25 12 25 29S48 77 33 77q-12 0-17-9v7H0zm29 33c-8 0-13 6-13 15s5 15 13 15 13-6 13-15-5-15-13-15Z"/>
            <path class="bygab-period" d="M295 60h15v15h-15z"/>
          </svg>
        </a>
      </footer>
    </div>
  </div>
</template>

<style scoped>
.home-stage {
  isolation: isolate;
  height: 100vh;
  height: 100dvh;
  overflow: clip;
}

.ambient-backdrop {
  position: fixed;
  inset: 0;
  z-index: -1;
  pointer-events: none;
}

.sheet {
  height: 100%;
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto;
  padding: max(4dvh, env(safe-area-inset-top)) 0 max(1dvh, env(safe-area-inset-bottom));
  text-align: center;
}

h1 {
  font-size: min(10vw, 7dvh, 68px);
  line-height: 1;
  letter-spacing: -0.045em;
  font-weight: 800;
  margin: 0;
}

main {
  display: grid;
  grid-template-rows: minmax(0, 1fr) auto auto auto;
}

.deck {
  display: grid;
  place-items: center;
  perspective: 1000px;
  container-type: size;
  touch-action: pinch-zoom;
  user-select: none;
  cursor: grab;
}

button {
  border: none;
  padding: 0;
  background: none;
  color: inherit;
  cursor: pointer;
}

.card {
  grid-area: 1 / 1;
  width: min(74cqw, 62cqh, 410px);
  aspect-ratio: 5 / 7;
  container-type: inline-size;
  border-radius: 7% / 5%;
  --halo: color-mix(in srgb, var(--color) 24%, transparent);
  background: var(--bg);
  box-shadow: inset 0 0 0 1.5px var(--color), inset 0 0 18px var(--halo),
    0 0 10px var(--halo), 0 0 30px var(--halo);
  position: relative;
  touch-action: pinch-zoom;
  will-change: transform;
}

.card.active {
  background: rgb(18 17 16 / 60%);
  --halo: color-mix(in srgb, var(--color) 38%, transparent);
}

.card > * {
  position: absolute;
  pointer-events: none;
}

.rank {
  color: var(--color);
  top: 5%;
  left: 7%;
  font: 600 6cqw var(--font-mono);
  letter-spacing: -0.08em;
}

.opposite {
  inset: auto 7% 5% auto;
  transform: rotate(180deg);
}

.icon {
  width: 44%;
  height: 34%;
  left: 28%;
  top: 13%;
  color: var(--color);
}

.name {
  display: grid;
  place-items: center;
  inset: 48% 6% 28%;
  font-size: 14cqw;
  font-weight: 800;
  letter-spacing: -0.05em;
  line-height: 0.94;
  text-wrap: balance;
}

.play {
  inset: 78% 28% auto;
  height: 12%;
  border-radius: 99px;
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 3cqw;
  background: var(--ink);
  color: var(--accent-ink);
  font-size: 6.5cqw;
  font-weight: 750;
  opacity: 0;
  transition: opacity 160ms, transform 160ms;
}

.play::before {
  content: '';
  border: 2.2cqw solid transparent;
  border-left: 3.5cqw solid currentColor;
  border-right: 0;
}

.active .play { opacity: 1; }
.active:hover .play { transform: scale(1.06); }
.deck:active, .card:active { cursor: grabbing; }

nav, .dots, .arrow {
  display: flex;
  align-items: center;
  justify-content: center;
}

nav {
  gap: min(4vw, 26px);
  margin-bottom: 4px;
}

.arrow {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  border: 1px solid #fff4;
  background: #ffffff0d;
}

.arrow svg {
  width: 22px;
  fill: none;
  stroke: currentColor;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-width: 2;
}

.arrow:hover { background: #fff2; }

.dots button {
  width: min(7vw, 30px);
  height: 44px;
}

.dots button::before {
  content: '';
  display: block;
  margin: auto;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--color);
  opacity: 0.6;
  transition: transform 180ms, opacity 180ms;
}

.dots button:hover::before { opacity: 1; }

.dots [aria-current=true]::before {
  transform: scale(1.35);
  opacity: 1;
  outline: 1px solid var(--ink);
  outline-offset: 3px;
}

.preview {
  display: grid;
  place-items: center;
  margin: 0 auto 8px;
  min-height: 2.6em;
  max-width: min(90vw, 36ch);
  font-size: 1rem;
  line-height: 1.3;
  text-wrap: balance;
}
@media (max-height: 650px) {
  .preview { display: none; }
}
.browse {
  justify-self: center;
  min-height: 44px;
  padding-inline: 18px;
  font-size: .95rem;
  font-weight: 700;
  text-decoration: underline;
  text-underline-offset: 4px;
}
.library button {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 14px;
  padding: 12px 4px;
  border-top: 1px solid var(--border-strong);
  text-align: left;
  font-size: 1rem;
  font-weight: 750;
}
.library button:hover { background: var(--surface-hover); }

.library button > :first-child { flex: none; width: 38px; height: 38px; }
.library small { display: block; margin-top: 3px; color: var(--ink-muted); font-weight: 500; }
@media (min-width: 560px) and (max-height: 520px) {
  .browse { position: absolute; left: 2vw; bottom: env(safe-area-inset-bottom); }
}
.sr {
  position: absolute;
  clip-path: inset(50%);
  width: 1px;
  height: 1px;
  overflow: hidden;
}

@media (max-height: 520px) {
  .sheet { padding-top: max(2dvh, env(safe-area-inset-top)); }
  .sheet-footer { position: absolute; right: 3vw; bottom: env(safe-area-inset-bottom); }
  nav { margin-bottom: 0; }
}

@media (prefers-reduced-motion: reduce) {
  .play, .dots button::before { transition: none; }
}

.bygab-link {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  padding: 6px 0;
  color: var(--ink-muted);
  text-decoration: none;
  user-select: none;
  transition: color 120ms linear;
}

.bygab-mark {
  display: block;
  height: 16px;
  width: auto;
  fill: currentColor;
  transform: translateY(1px);
}

.bygab-period {
  fill: var(--coffee);
  opacity: 0.85;
  transition: opacity 120ms linear;
}

</style>
