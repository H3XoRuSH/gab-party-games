<script setup lang="ts">
import { computed } from 'vue'
import { CARD_ART, type GameArtId } from '../data/cardArt'

interface Props {
  game: GameArtId
}

const props = defineProps<Props>()

const art = computed(() => CARD_ART[props.game])
const maskStyle = computed(() => {
  const url = `url("${art.value.src}")`
  return {
    maskImage: url,
    WebkitMaskImage: url,
  }
})
</script>

<template>
  <span class="game-stamp" aria-hidden="true">
    <span class="game-stamp-img" :style="maskStyle" />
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
  background-color: color-mix(in srgb, var(--accent, var(--ink)) 84%, var(--ink));
  mask-position: center;
  mask-repeat: no-repeat;
  mask-size: contain;
  -webkit-mask-position: center;
  -webkit-mask-repeat: no-repeat;
  -webkit-mask-size: contain;
  pointer-events: none;
}
</style>
