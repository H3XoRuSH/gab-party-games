<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { transitionState } from '../utils/transition'

interface GameEntry {
  readonly number: string
  readonly title: string
  readonly to: string
  readonly shortcut: string
  readonly rowClass: string
}

const GAMES: readonly GameEntry[] = [
  {
    number: '01',
    title: 'No Touching Lips',
    to: '/no-touching-lips',
    shortcut: '1',
    rowClass: 'row-lips',
  },
  {
    number: '02',
    title: 'Tumpakners',
    to: '/tumpakners',
    shortcut: '2',
    rowClass: 'row-tumpakners',
  },
  {
    number: '03',
    title: 'Pinoy Henyo',
    to: '/pinoy-henyo',
    shortcut: '3',
    rowClass: 'row-henyo',
  },
  {
    number: '04',
    title: 'Sabay Pose',
    to: '/sabay-pose',
    shortcut: '4',
    rowClass: 'row-sabay-pose',
  },
  {
    number: '05',
    title: 'Bawal Sabihin',
    to: '/bawal-sabihin',
    shortcut: '5',
    rowClass: 'row-bawal-sabihin',
  },
]

const router = useRouter()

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
  <div class="sheet">
    <header class="masthead">
      <h1 class="title">Gab Party Games</h1>
    </header>

    <main class="catalog" aria-label="Games">
      <div class="catalog-head" aria-hidden="true">
        <span>NO.</span>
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
          <span class="row-num">
            <span class="swatch" aria-hidden="true" />
            <span>{{ game.number }}</span>
          </span>
          <span class="row-title">{{ game.title }}</span>
          <span class="row-arrow" aria-hidden="true">&rarr;</span>
        </RouterLink>
      </nav>
    </main>

    <footer class="sheet-footer">
      <a
        class="kofi-link"
        href="https://ko-fi.com/gabsamonte"
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Buy me a coffee on Ko-fi (opens in new tab)"
      >
        <svg
          class="kofi-icon"
          viewBox="0 0 24 24"
          width="14"
          height="14"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="square"
          stroke-linejoin="miter"
          aria-hidden="true"
        >
          <path d="M4 5h12v7a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V5Z" />
          <path d="M16 7.5h1.75a2.5 2.5 0 0 1 0 5H16" />
          <path d="M3 20h14" />
        </svg>
        <span class="kofi-label">Buy me a coffee</span>
        <span class="kofi-arrow" aria-hidden="true">&#8599;</span>
      </a>
    </footer>
  </div>
</template>

<style scoped>
.sheet {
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

  display: grid;
  grid-template-columns: 1fr auto;
  grid-template-areas:
    "num num"
    "title arrow";
  align-items: center;
  row-gap: 10px;
  column-gap: 16px;
  padding: 24px 20px;
  border-bottom: 1px solid var(--rule);
  text-decoration: none;
  color: var(--ink);
  background: transparent;
  user-select: none;
  transition: background-color 100ms linear, color 100ms linear;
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

.row-bawal-sabihin {
  --accent: var(--bawal-sabihin);
}

.row-num {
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
}

.swatch {
  width: 8px;
  height: 8px;
  background: var(--accent);
  flex-shrink: 0;
}

.row-title {
  grid-area: title;
  font-size: clamp(1.65rem, 6.4vw, 2.6rem);
  font-weight: 800;
  line-height: 1.04;
  letter-spacing: -0.03em;
  min-width: 0;
  overflow-wrap: anywhere;
}

.row-arrow {
  grid-area: arrow;
  justify-self: end;
  font-family: var(--font-mono);
  font-size: 1.35rem;
  line-height: 1;
  color: var(--ink-muted);
  transition: transform 120ms ease;
}

/* Flat Color Inversion on Interaction */
.game-row:active,
.game-row:focus-visible {
  background: var(--accent);
  color: var(--accent-ink);
  outline: 2px solid transparent;
  outline-offset: -2px;
}

.game-row:active .row-num,
.game-row:active .row-arrow,
.game-row:focus-visible .row-num,
.game-row:focus-visible .row-arrow {
  color: var(--accent-ink);
}

.game-row:active .swatch,
.game-row:focus-visible .swatch {
  background: var(--accent-ink);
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
  justify-content: flex-start;
}

.kofi-link {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 0;
  color: var(--ink-muted);
  text-decoration: none;
  user-select: none;
  transition: color 120ms linear;
}

.kofi-icon {
  color: var(--coffee);
  opacity: 0.75;
  flex-shrink: 0;
  transition: color 120ms linear, opacity 120ms linear;
}

.kofi-label {
  font-size: 0.82rem;
  font-weight: 500;
  line-height: 1;
  letter-spacing: -0.01em;
}

.kofi-arrow {
  font-family: var(--font-mono);
  font-size: 0.85rem;
  line-height: 1;
  transition: transform 120ms ease, color 120ms linear;
}

.kofi-link:active,
.kofi-link:focus-visible {
  color: var(--ink);
}

.kofi-link:focus-visible {
  outline: 2px solid var(--coffee);
  outline-offset: 4px;
}

.kofi-link:active .kofi-icon,
.kofi-link:focus-visible .kofi-icon {
  opacity: 1;
}

.kofi-link:active .kofi-arrow,
.kofi-link:focus-visible .kofi-arrow {
  color: var(--coffee);
  opacity: 1;
}

.kofi-link:focus-visible .kofi-arrow {
  transform: translate(2px, -2px);
}

/* Desktop Grid & Structural Rules */
@media (min-width: 720px) {
  .sheet {
    border-left: 1px solid var(--rule);
    border-right: 1px solid var(--rule);
  }

  .masthead {
    padding: 56px 36px 42px;
  }

  .catalog-head {
    display: grid;
    grid-template-columns: 88px 1fr 44px;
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
    grid-template-columns: 88px 1fr 44px;
    grid-template-areas: "num title arrow";
    align-items: center;
    column-gap: 20px;
    row-gap: 0;
    padding: 34px 36px;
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
    background: var(--accent);
    color: var(--accent-ink);
  }

  .game-row:hover .row-num,
  .game-row:hover .row-arrow {
    color: var(--accent-ink);
  }

  .game-row:hover .swatch {
    background: var(--accent-ink);
  }

  .game-row:hover .row-arrow {
    transform: translateX(4px);
  }

  .kofi-link:hover {
    color: var(--ink);
  }

  .kofi-link:hover .kofi-icon {
    opacity: 1;
  }

  .kofi-link:hover .kofi-arrow {
    color: var(--coffee);
    opacity: 1;
    transform: translate(2px, -2px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .game-list.is-returning .game-row,
  .game-row.is-last-played .swatch {
    animation: none;
  }

  .game-row,
  .row-arrow,
  .kofi-link,
  .kofi-icon,
  .kofi-arrow {
    transition: none;
  }

  .game-row:hover .row-arrow,
  .game-row:focus-visible .row-arrow,
  .kofi-link:hover .kofi-arrow,
  .kofi-link:focus-visible .kofi-arrow {
    transform: none;
  }
}
</style>
