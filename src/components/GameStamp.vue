<script setup lang="ts">
import { computed } from 'vue'
import { CARD_ART, type GameArtId } from '../data/cardArt'

interface Props {
  game: GameArtId
}

const props = defineProps<Props>()

const art = computed(() => CARD_ART[props.game])
</script>

<template>
  <span class="game-stamp" aria-hidden="true">
    <img
      class="game-stamp-img"
      :src="art.src"
      alt=""
      width="512"
      height="512"
      decoding="async"
      draggable="false"
    />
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
}

.game-stamp-img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  mix-blend-mode: lighten;
  pointer-events: none;
}
</style>
