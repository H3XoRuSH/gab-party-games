function smooth(t: number) {
  const x = Math.min(1, Math.max(0, t))
  return x * x * (3 - 2 * x)
}

// Project the live dialog onto a trapezoid. The upper edge lifts and spreads
// first, leaving the lower edge attached to the button until the final pull.
export function genieFrames(panel: DOMRect, button: DOMRect): Keyframe[] {
  const { width, height } = panel
  const x = button.left + button.width / 2 - panel.left
  const y = button.top - panel.top
  const neck = Math.min(button.width, width * .32)

  return Array.from({ length: 31 }, (_, i) => {
    const t = i / 30
    // Move immediately, but keep the mouth on the visible label through the lift.
    const lift = 1 - (1 - t) ** 2 * (1 + 1.25 * t)
    const spread = smooth(t / .68)
    const release = smooth((t - .36) / .64)
    const topWidth = neck + (width - neck) * spread
    const baseWidth = neck + (width - neck) * release
    const left = (x - neck / 2) * (1 - spread)
    const top = (y - 6) * (1 - lift)
    const baseLeft = (x - neck / 2) * (1 - release)
    const bottom = y + (height - y) * release

    // After perspective division, each horizontal edge has its own width.
    const w = topWidth / baseWidth
    const matrix = [
      topWidth / width, 0, 0, 0,
      (baseLeft * w - left) / height, (bottom * w - top) / height, 0, (w - 1) / height,
      0, 0, 1, 0,
      left, top, 0, 1,
    ]
    return { transform: 'matrix3d(' + matrix.join(',') + ')', opacity: smooth(t / .09) }
  })
}
