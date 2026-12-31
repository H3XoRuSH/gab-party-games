<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { CARD_ART, type GameArtId } from '../data/cardArt'
import { guides } from '../data/guides'
import GameStamp from './GameStamp.vue'
import GameDialog from './GameDialog.vue'

defineProps<{ game: GameArtId; subtitle: string }>()
const heading = ref<HTMLHeadingElement>()
const help = ref<InstanceType<typeof GameDialog>>()
onMounted(() => heading.value?.focus({ preventScroll: true }))
</script>

<template>
  <div class="brand">
    <GameStamp :game="game" />
    <div>
      <h1 ref="heading" tabindex="-1">{{ CARD_ART[game].label }}</h1>
      <p :lang="game === 'starts-with' ? 'en' : 'fil'">{{ subtitle }}</p>
    </div>
    <button type="button" aria-haspopup="dialog" @click="help?.open()">How to play</button>
    <GameDialog ref="help" :title="CARD_ART[game].label">
      <strong>{{ guides[game].players }}</strong>
      <p>{{ guides[game].goal }}</p>
      <ol>
        <li v-for="step in guides[game].steps" :key="step">{{ step }}</li>
      </ol>
      <p class="example">{{ guides[game].example }}</p>
    </GameDialog>
  </div>
</template>

<style scoped>
.brand { display: flex; align-items: center; gap: 10px; }
h1 { margin: 0; font-size: 1.4rem; line-height: 1.08; letter-spacing: -0.03em; font-weight: 800; }
.brand > div p { margin: 4px 0 0; font-size: .9rem; color: var(--ink-muted); }
button {
  margin-left: auto;
  flex: none;
  color: var(--ink);
  background: transparent;
  border: 0;
  font-size: .85rem;
  font-weight: 700;
  text-decoration: underline;
  text-underline-offset: 4px;
  padding: 0 4px;
  min-height: 44px;
  cursor: pointer;
}
strong, li::marker { color: var(--accent, var(--ink)); font-weight: 750; }
ol { padding-left: 1.4em; }
li { margin-block: 12px; padding-left: 4px; }
.example { border-top: 1px solid var(--border-strong); padding-top: 14px; margin-bottom: 0; color: var(--ink-muted); }
@media (max-width: 360px), (max-height: 520px) {
  .brand .game-stamp { display: none; }
  h1 { font-size: 1.22rem; }
}
@media (orientation: landscape) and (max-height: 540px) {
  .brand { display: grid; grid-template-columns: 1fr auto; gap: 0 6px; }
  .brand > div { display: contents; }
  .brand > div p { grid-column: 1 / -1; margin: 0; }
  button { grid-area: 1 / 2; }
}
</style>
