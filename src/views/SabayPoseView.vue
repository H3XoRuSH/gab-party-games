<script setup lang="ts">
import PromptGame from '../components/PromptGame.vue'
import promptsRaw from '../data/sabay-pose/prompts.txt?raw'
</script>

<template>
  <PromptGame
    game="sabay-pose"
    subtitle="Sabay mag-pose, dapat pareho"
    :prompts-raw="promptsRaw"
    noun="Pose"
    plural="Poses"
    style="--accent: var(--sabay-pose)"
  />
</template>
