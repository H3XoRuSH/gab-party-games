<script setup lang="ts">
import PromptGame from '../components/PromptGame.vue'
import promptsRaw from '../data/starts-with/words.txt?raw'
</script>

<template>
  <PromptGame
    game="starts-with"
    subtitle="Say a word or phrase that starts with the word shown."
    :prompts-raw="promptsRaw"
    noun="Word"
    plural="Words"
    style="--accent: var(--starts-with)"
  />
</template>
