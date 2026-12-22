<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import LiquidSilkCanvas from '../components/LiquidSilkCanvas.vue'
import { transitionState } from '../utils/transition'
import { CARD_ART, type GameArtId } from '../data/cardArt'

interface GameEntry {
  readonly number: string
  readonly title: string
  readonly to: string
  readonly shortcut: string
  readonly rowClass: string
  readonly artId: GameArtId
}

const GAMES: readonly GameEntry[] = [
  {
    number: '01',
    title: 'No Touching Lips',
    to: '/no-touching-lips',
    shortcut: '1',
    rowClass: 'row-lips',
    artId: 'no-touching-lips',
  },
  {
    number: '02',
    title: 'Tumpakners',
    to: '/tumpakners',
    shortcut: '2',
    rowClass: 'row-tumpakners',
    artId: 'tumpakners',
  },
  {
    number: '03',
    title: 'Pinoy Henyo',
    to: '/pinoy-henyo',
    shortcut: '3',
    rowClass: 'row-henyo',
    artId: 'pinoy-henyo',
  },
  {
    number: '04',
    title: 'Sabay Pose',
    to: '/sabay-pose',
    shortcut: '4',
    rowClass: 'row-sabay-pose',
    artId: 'sabay-pose',
  },
  {
    number: '05',
    title: 'Bawal Sabihin',
    to: '/bawal-sabihin',
    shortcut: '5',
    rowClass: 'row-bawal-sabihin',
    artId: 'bawal-sabihin',
  },
  {
    number: '06',
    title: 'Blind Karaoke',
    to: '/blind-karaoke',
    shortcut: '6',
    rowClass: 'row-blind-karaoke',
    artId: 'blind-karaoke',
  },
]

const router = useRouter()
const backdropFallback = ref(false)

function stampMaskStyle(artId: GameArtId) {
  const url = `url("${CARD_ART[artId].src}")`
  return {
    maskImage: url,
    WebkitMaskImage: url,
  }
}

function handleKeydown(event: KeyboardEvent): void {
  if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
  const target = event.target as HTMLElement | null
  if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return

  const match = GAMES.find((game) => game.shortcut === event.key)
  if (match) {
    void router.push(match.to)
  }
}

onMounted(() => {
  document.addEventListener('keydown', handleKeydown)
})

onUnmounted(() => {
  document.removeEventListener('keydown', handleKeydown)
})
</script>

<template>
  <div class="home-stage">
    <div class="ambient-backdrop" aria-hidden="true">
      <LiquidSilkCanvas v-if="!backdropFallback" @fallback="backdropFallback = true" />
      <div v-else class="ambient-grain" />
    </div>

    <div class="sheet">
    <header class="masthead">
      <h1 class="title">Gab Party Games</h1>
    </header>

    <main class="catalog" aria-label="Games">
      <div class="catalog-head" aria-hidden="true">
        <span>NO.</span>
        <span></span>
        <span>GAME</span>
        <span></span>
      </div>

      <nav
        class="game-list"
        :class="{ 'is-returning': transitionState.returnedFromGame }"
        aria-label="Game list"
      >
        <RouterLink
          v-for="(game, index) in GAMES"
          :key="game.to"
          class="game-row"
          :class="[
            game.rowClass,
            {
              'is-last-played':
                transitionState.returnedFromGame && transitionState.lastGamePath === game.to,
            },
          ]"
          :style="{ '--row-index': index }"
          :to="game.to"
        >
          <span class="row-aurora" aria-hidden="true" />
          <span class="row-num">
            <span class="swatch" aria-hidden="true" />
            <span>{{ game.number }}</span>
          </span>
          <span class="row-stamp" aria-hidden="true">
            <span class="row-stamp-img" :style="stampMaskStyle(game.artId)" />
          </span>
          <span class="row-title">{{ game.title }}</span>
          <span class="row-arrow" aria-hidden="true">&rarr;</span>
        </RouterLink>
      </nav>
    </main>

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
  position: relative;
  min-height: 100svh;
  min-height: 100dvh;
  isolation: isolate;
}

/* Always-On Neutral WebGL Liquid Silk Main Background */
.ambient-backdrop {
  position: fixed;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  overflow: hidden;
  background: var(--bg);
}

.ambient-grain {
  position: absolute;
  inset: 0;
  opacity: 0.05;
  mix-blend-mode: overlay;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160' viewBox='0 0 160 160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.82' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
  background-size: 160px 160px;
}

.sheet {
  position: relative;
  z-index: 1;
  width: 100%;
  max-width: 980px;
  min-height: 100svh;
  min-height: 100dvh;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  padding-top: env(safe-area-inset-top);
  padding-bottom: env(safe-area-inset-bottom);
}

/* Masthead */
.masthead {
  padding: 36px 20px 28px;
  border-bottom: 1px solid var(--rule);
}

.title {
  margin: 0;
  font-size: clamp(2.4rem, 9.5vw, 5.4rem);
  font-weight: 800;
  line-height: 0.94;
  letter-spacing: -0.04em;
  color: var(--ink);
}

/* Catalog */
.catalog {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.catalog-head {
  display: none;
}

.game-list {
  display: flex;
  flex-direction: column;
}

.game-list.is-returning .game-row {
  animation: row-index-fan 230ms var(--ease-deal) calc(var(--row-index, 0) * 32ms) both;
}

.game-row.is-last-played .swatch {
  animation: swatch-return-pulse 460ms var(--ease-deal) 120ms both;
}

@keyframes row-index-fan {
  from {
    opacity: 0;
    transform: translateX(-14px);
  }
  to {
    opacity: 1;
    transform: translateX(0);
  }
}

@keyframes swatch-return-pulse {
  0% {
    transform: scale(1);
  }
  38% {
    transform: scale(1.75);
  }
  100% {
    transform: scale(1);
  }
}

.game-row {
  --accent: var(--ink);

  position: relative;
  z-index: 1;
  isolation: isolate;
  display: grid;
  grid-template-columns: 52px 1fr auto;
  grid-template-areas:
    "stamp num arrow"
    "stamp title arrow";
  align-items: center;
  row-gap: 6px;
  column-gap: 14px;
  padding: 20px;
  border-bottom: 1px solid var(--rule);
  text-decoration: none;
  color: var(--ink);
  background: transparent;
  user-select: none;
  transition: color 160ms ease, border-color 180ms ease;
}

/* Row-level Aurora Fill & Luminous Rim */
.row-aurora {
  position: absolute;
  inset: 0;
  z-index: 0;
  overflow: hidden;
  pointer-events: none;
  opacity: 0;
  background:
    linear-gradient(
      102deg,
      color-mix(in srgb, var(--accent) 20%, transparent) 0%,
      color-mix(in srgb, var(--accent) 8%, transparent) 48%,
      color-mix(in srgb, var(--accent) 18%, transparent) 100%
    );
  box-shadow:
    inset 0 0 0 1px color-mix(in srgb, var(--accent) 58%, transparent),
    inset 0 1px 22px color-mix(in srgb, var(--accent) 22%, transparent);
  transition: opacity 180ms ease-out;
}

.row-aurora::before,
.row-aurora::after {
  content: "";
  position: absolute;
  pointer-events: none;
  border-radius: 50%;
}

.row-aurora::before {
  top: -75%;
  left: -12%;
  width: 62%;
  height: 250%;
  background: radial-gradient(
    ellipse at center,
    color-mix(in srgb, var(--accent) 52%, transparent) 0%,
    color-mix(in srgb, var(--accent) 18%, transparent) 44%,
    transparent 72%
  );
  filter: blur(28px);
}

.row-aurora::after {
  top: -65%;
  right: -10%;
  width: 56%;
  height: 230%;
  background: radial-gradient(
    ellipse at center,
    color-mix(in srgb, var(--accent) 38%, var(--ink) 16%) 0%,
    color-mix(in srgb, var(--accent) 15%, transparent) 45%,
    transparent 70%
  );
  filter: blur(32px);
}

@keyframes row-aurora-drift-a {
  0% {
    transform: translate3d(-6%, -4%, 0) scale(0.95);
    opacity: 0.72;
  }
  50% {
    transform: translate3d(28%, 6%, 0) scale(1.1);
    opacity: 0.98;
  }
  100% {
    transform: translate3d(52%, -6%, 0) scale(0.98);
    opacity: 0.76;
  }
}

@keyframes row-aurora-drift-b {
  0% {
    transform: translate3d(6%, 5%, 0) scale(1.04);
    opacity: 0.65;
  }
  50% {
    transform: translate3d(-30%, -6%, 0) scale(0.94);
    opacity: 0.92;
  }
  100% {
    transform: translate3d(-52%, 4%, 0) scale(1.08);
    opacity: 0.7;
  }
}

.row-lips {
  --accent: var(--lips);
}

.row-tumpakners {
  --accent: var(--tumpakners);
}

.row-henyo {
  --accent: var(--henyo);
}

.row-sabay-pose {
  --accent: var(--sabay-pose);
}

.row-blind-karaoke {
  --accent: var(--blind-karaoke);
}

.row-bawal-sabihin {
  --accent: var(--bawal-sabihin);
}

.row-num {
  position: relative;
  z-index: 1;
  grid-area: num;
  display: inline-flex;
  align-items: center;
  gap: 9px;
  font-family: var(--font-mono);
  font-size: 0.78rem;
  font-weight: 600;
  letter-spacing: 0.08em;
  color: var(--ink-muted);
  font-variant-numeric: tabular-nums;
  transition: color 160ms ease;
}

.swatch {
  width: 8px;
  height: 8px;
  background: var(--accent);
  flex-shrink: 0;
  transition: background-color 160ms ease, box-shadow 200ms ease, transform 160ms var(--ease-snap);
}

.row-stamp {
  position: relative;
  z-index: 1;
  grid-area: stamp;
  width: 52px;
  height: 52px;
  padding: 5px;
  border-radius: 9px;
  background: var(--card);
  border: 1.5px solid color-mix(in srgb, var(--accent) 32%, var(--border));
  display: flex;
  align-items: center;
  justify-content: center;
  isolation: isolate;
  flex-shrink: 0;
  transition:
    transform 160ms var(--ease-snap),
    border-color 160ms ease,
    background-color 180ms ease,
    box-shadow 180ms var(--ease-snap);
}

.row-stamp-img {
  width: 100%;
  height: 100%;
  background-color: color-mix(in srgb, var(--accent) 84%, var(--ink));
  mask-position: center;
  mask-repeat: no-repeat;
  mask-size: contain;
  -webkit-mask-position: center;
  -webkit-mask-repeat: no-repeat;
  -webkit-mask-size: contain;
  transition: background-color 160ms ease;
  pointer-events: none;
}

.row-title {
  position: relative;
  z-index: 1;
  grid-area: title;
  font-size: clamp(1.65rem, 6.4vw, 2.6rem);
  font-weight: 800;
  line-height: 1.04;
  letter-spacing: -0.03em;
  min-width: 0;
  overflow-wrap: anywhere;
}

.row-arrow {
  position: relative;
  z-index: 1;
  grid-area: arrow;
  justify-self: end;
  font-family: var(--font-mono);
  font-size: 1.35rem;
  line-height: 1;
  color: var(--ink-muted);
  transition: transform 160ms var(--ease-snap), color 160ms ease;
}

/* Luminous Aurora Glow on Interaction */
.game-row:active,
.game-row:focus-visible {
  color: var(--ink);
  border-bottom-color: color-mix(in srgb, var(--accent) 45%, var(--rule));
}

.game-row:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--accent) 68%, var(--ink));
  outline-offset: -2px;
}

.game-row:active .row-aurora,
.game-row:focus-visible .row-aurora {
  opacity: 1;
  transition: opacity 220ms var(--ease-deal);
}

.game-row:focus-visible .row-aurora::before {
  will-change: transform, opacity;
  animation: row-aurora-drift-a 6.8s ease-in-out infinite alternate;
}

.game-row:focus-visible .row-aurora::after {
  will-change: transform, opacity;
  animation: row-aurora-drift-b 8.6s ease-in-out infinite alternate;
}

.game-row:active .row-num,
.game-row:focus-visible .row-num {
  color: color-mix(in srgb, var(--accent) 30%, var(--ink));
}

.game-row:active .row-arrow,
.game-row:focus-visible .row-arrow {
  color: color-mix(in srgb, var(--accent) 45%, var(--ink));
}

.game-row:active .swatch,
.game-row:focus-visible .swatch {
  background: color-mix(in srgb, var(--accent) 65%, var(--ink));
  box-shadow: 0 0 10px color-mix(in srgb, var(--accent) 80%, transparent);
}

.game-row:active .row-stamp,
.game-row:focus-visible .row-stamp {
  border-color: color-mix(in srgb, var(--accent) 72%, var(--ink));
  background: color-mix(in srgb, var(--accent) 14%, var(--card));
  box-shadow: 0 6px 18px -4px color-mix(in srgb, var(--shadow-ink) 82%, transparent);
  transform: rotate(-3deg) scale(1.05);
}

.game-row:focus-visible .row-arrow {
  transform: translateX(4px);
}

/* Support Footer */
.sheet-footer {
  border-top: 1px solid var(--rule);
  padding: 14px 20px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 16px;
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

.bygab-link:active,
.bygab-link:focus-visible {
  color: var(--ink);
}

.bygab-link:focus-visible {
  outline: 2px solid var(--coffee);
  outline-offset: 4px;
}

.bygab-link:active .bygab-period,
.bygab-link:focus-visible .bygab-period {
  opacity: 1;
}

/* Desktop Grid & Structural Rules */
@media (min-width: 720px) {
  .sheet {
    border-left: 1px solid var(--rule);
    border-right: 1px solid var(--rule);
  }

  .masthead {
    padding: 44px 36px 34px;
  }

  .catalog-head {
    display: grid;
    grid-template-columns: 80px 58px 1fr 44px;
    align-items: center;
    column-gap: 20px;
    padding: 12px 36px;
    border-bottom: 1px solid var(--rule);
    font-family: var(--font-mono);
    font-size: 0.68rem;
    font-weight: 500;
    letter-spacing: 0.1em;
    color: var(--ink-muted);
  }

  .game-row {
    grid-template-columns: 80px 58px 1fr 44px;
    grid-template-areas: "num stamp title arrow";
    align-items: center;
    column-gap: 20px;
    row-gap: 0;
    padding: 23px 36px;
  }

  .row-stamp {
    width: 58px;
    height: 58px;
    padding: 6px;
    border-radius: 10px;
  }

  .row-arrow {
    font-size: 1.5rem;
  }

  .sheet-footer {
    padding: 16px 36px;
  }
}

@media (hover: hover) and (pointer: fine) {
  .game-row:hover {
    color: var(--ink);
    border-bottom-color: color-mix(in srgb, var(--accent) 45%, var(--rule));
  }

  .game-row:hover .row-aurora {
    opacity: 1;
    transition: opacity 220ms var(--ease-deal);
  }

  .game-row:hover .row-aurora::before {
    will-change: transform, opacity;
    animation: row-aurora-drift-a 6.8s ease-in-out infinite alternate;
  }

  .game-row:hover .row-aurora::after {
    will-change: transform, opacity;
    animation: row-aurora-drift-b 8.6s ease-in-out infinite alternate;
  }

  .game-row:hover .row-num {
    color: color-mix(in srgb, var(--accent) 30%, var(--ink));
  }

  .game-row:hover .row-arrow {
    color: color-mix(in srgb, var(--accent) 45%, var(--ink));
    transform: translateX(5px);
  }

  .game-row:hover .swatch {
    background: color-mix(in srgb, var(--accent) 65%, var(--ink));
    box-shadow: 0 0 10px color-mix(in srgb, var(--accent) 80%, transparent);
  }

  .game-row:hover .row-stamp {
    border-color: color-mix(in srgb, var(--accent) 72%, var(--ink));
    background: color-mix(in srgb, var(--accent) 14%, var(--card));
    box-shadow: 0 6px 18px -4px color-mix(in srgb, var(--shadow-ink) 82%, transparent);
    transform: rotate(-3deg) scale(1.06);
  }

  .bygab-link:hover {
    color: var(--ink);
  }

  .bygab-link:hover .bygab-period {
    opacity: 1;
  }
}

@media (hover: none) and (pointer: coarse) {
  .row-aurora::before,
  .row-aurora::after {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .game-list.is-returning .game-row,
  .game-row.is-last-played .swatch,
  .game-row:hover .row-aurora::before,
  .game-row:hover .row-aurora::after,
  .game-row:focus-visible .row-aurora::before,
  .game-row:focus-visible .row-aurora::after {
    animation: none;
    will-change: auto;
  }

  .row-aurora {
    transition: opacity 120ms linear;
  }

  .game-row,
  .row-num,
  .row-arrow,
  .row-stamp,
  .swatch,
  .bygab-link,
  .bygab-period {
    transition: color 120ms linear, border-color 120ms linear, background-color 120ms linear, opacity 120ms linear;
  }

  .game-row:hover .row-arrow,
  .game-row:focus-visible .row-arrow,
  .game-row:hover .row-stamp,
  .game-row:active .row-stamp,
  .game-row:focus-visible .row-stamp {
    transform: none;
  }
}
</style>
