<script setup lang="ts">
import type { GameArtId } from '../data/cardArt'
import GameIcon from './GameIcon.vue'

interface Props {
  game: GameArtId
}

defineProps<Props>()
</script>

<template>
  <span class="game-stamp" aria-hidden="true">
    <GameIcon :game="game" animated />
  </span>
</template>

<style scoped>
.game-stamp {
  width: 46px;
  height: 46px;
  padding: 5px;
  border-radius: 10px;
  background: var(--card);
  border: 1.5px solid color-mix(in srgb, var(--accent, var(--ink)) 34%, var(--border-strong));
  display: inline-flex;
  align-items: center;
  justify-content: center;
  isolation: isolate;
  flex-shrink: 0;
  user-select: none;
  color: color-mix(in srgb, var(--accent, var(--ink)) 84%, var(--ink));
}
</style>
