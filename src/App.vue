<script setup lang="ts">
import { computed } from 'vue'
import { RouterView } from 'vue-router'
import { transitionState } from './utils/transition'

const routeTransitionName = computed(() => {
  if (transitionState.direction === 'to-game') return 'route-to-game'
  if (transitionState.direction === 'to-home') return 'route-to-home'
  return ''
})
</script>

<template>
  <div class="app-root">
    <RouterView v-slot="{ Component, route }">
      <Transition :name="routeTransitionName" mode="out-in">
        <component :is="Component" :key="route.path" />
      </Transition>
    </RouterView>
  </div>
</template>

<style scoped>
.app-root {
  min-height: 100svh;
  min-height: 100dvh;
  overflow-x: clip;
}
</style>
