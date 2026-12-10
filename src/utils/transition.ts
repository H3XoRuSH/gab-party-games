import { reactive } from 'vue'

export type RouteDirection = 'none' | 'to-game' | 'to-home'

export const transitionState = reactive({
  direction: 'none' as RouteDirection,
  lastGamePath: null as string | null,
  returnedFromGame: false,
})

let returnPulseTimer: ReturnType<typeof setTimeout> | null = null

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function beginToGameTransition(): void {
  transitionState.direction = 'to-game'
  transitionState.returnedFromGame = false
}

export function beginToHomeTransition(fromPath: string): void {
  transitionState.direction = 'to-home'
  transitionState.lastGamePath = fromPath
  transitionState.returnedFromGame = true

  if (returnPulseTimer !== null) {
    clearTimeout(returnPulseTimer)
  }
  returnPulseTimer = setTimeout(() => {
    returnPulseTimer = null
    transitionState.returnedFromGame = false
  }, 650)
}

export function resetNavigationDirection(): void {
  transitionState.direction = 'none'
  transitionState.returnedFromGame = false
}
