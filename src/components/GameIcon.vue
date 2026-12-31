<script setup lang="ts">
import { CARD_ART, type GameArtId } from '../data/cardArt'

defineProps<{ game: GameArtId; animated: boolean }>()
</script>

<template>
  <span class="game-icon" aria-hidden="true">
    <span class="art" :class="[game, { animated }]"
      :style="{ '--icon': `url(&quot;${CARD_ART[game].src}&quot;)` }" />
  </span>
</template>

<style scoped>
.game-icon {
  display: grid;
  place-items: center;
  flex: 1;
  pointer-events: none;
}

.art {
  position: relative;
  width: 100%;
  aspect-ratio: 1;
}

.art::before,
.art::after {
  position: absolute;
  inset: 0;
  background: currentColor;
  -webkit-mask: var(--icon) center / contain no-repeat;
  mask: var(--icon) center / contain no-repeat;
}

.art::before { content: ''; }

@media (prefers-reduced-motion: no-preference) {
  .animated.no-touching-lips { animation: chatter 2.2s ease-in-out infinite; }
  .animated.tumpakners { animation: pulse 2.4s ease-in-out infinite; }
  .animated.pinoy-henyo { animation: idea 2.8s ease-in-out infinite; }
  .animated.sabay-pose {
    transform-origin: 50% 86%;
    animation: balance 2.6s ease-in-out infinite;
  }
  .animated.bawal-sabihin { animation: shake 2.5s ease-in-out infinite; }
  .animated.blind-karaoke {
    transform-origin: 26% 77%;
    animation: sing 1.8s ease-in-out infinite;
  }

  /* Split the mask along the gap between the A and its arrow. */
  .animated.starts-with::before {
    clip-path: polygon(0 0, 44% 0, 80% 100%, 0 100%);
  }
  .animated.starts-with::after {
    content: '';
    clip-path: polygon(44% 0, 100% 0, 100% 100%, 80% 100%);
    animation: point 1.9s ease-in-out infinite;
  }
}

@keyframes chatter {
  12%, 36% { transform: scale(1.06, .76); }
  24%, 48% { transform: scale(.96, 1.04); }
  60% { transform: none; }
}

@keyframes pulse {
  15%, 42% { transform: scale(1.06); }
  28% { transform: scale(.94); }
  60% { transform: none; }
}

@keyframes idea {
  14% { transform: translateY(3%) rotate(-8deg); }
  26% { transform: translateY(-7%) scale(1.05); filter: drop-shadow(0 0 .25em currentColor); }
  45% { transform: none; filter: none; }
}

@keyframes balance {
  25% { transform: rotate(-10deg); }
  75% { transform: rotate(10deg); }
}

@keyframes shake {
  8%, 24% { transform: translateX(-6%) rotate(-4deg); }
  16%, 32% { transform: translateX(6%) rotate(4deg); }
  42% { transform: none; }
}

@keyframes sing {
  25% { transform: rotate(-12deg); }
  50% { transform: rotate(5deg); }
  75% { transform: rotate(-6deg); }
}

@keyframes point {
  20%, 54% { transform: translateX(10%); }
  38%, 72% { transform: none; }
}
</style>
