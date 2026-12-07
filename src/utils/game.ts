export function parseLineList(text: string): string[] {
  const seen = new Set<string>()
  const items: string[] = []

  for (const rawLine of text.split(/\r?\n/)) {
    const item = rawLine.trim()
    if (!item) continue
    const key = item.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    items.push(item)
  }

  return items
}

export function secureRandomInt(max: number): number {
  if (max <= 1) return 0

  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    const arr = new Uint32Array(1)
    const limit = Math.floor(0x100000000 / max) * max
    let val = 0
    do {
      window.crypto.getRandomValues(arr)
      val = arr[0] ?? 0
    } while (val >= limit)
    return val % max
  }

  return Math.floor(Math.random() * max)
}

export function vibrate(pattern: number | number[]): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(pattern)
    } catch {
      // Ignore on unsupported browsers
    }
  }
}

export function reconcileRolledItems(
  validItems: readonly string[],
  rolled: readonly string[],
  current: string | null,
): { rolled: string[]; current: string | null } {
  const validSet = new Set(validItems)
  const seen = new Set<string>()
  const uniqueRolled: string[] = []

  for (const item of rolled) {
    if (validSet.has(item) && !seen.has(item)) {
      seen.add(item)
      uniqueRolled.push(item)
    }
  }

  const nextCurrent =
    current && validSet.has(current)
      ? current
      : uniqueRolled.length > 0
        ? (uniqueRolled[uniqueRolled.length - 1] ?? null)
        : null

  return { rolled: uniqueRolled, current: nextCurrent }
}
