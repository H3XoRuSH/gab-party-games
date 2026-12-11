<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'

const emit = defineEmits<{
  fallback: []
}>()

const canvasRef = ref<HTMLCanvasElement | null>(null)

const VERT_SRC = `
attribute vec2 a_pos;
void main() {
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`

const FRAG_SRC = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform vec2 u_res;
uniform float u_time;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

void main() {
  vec2 uv = gl_FragCoord.xy / max(u_res, vec2(1.0));
  float aspect = u_res.x / max(u_res.y, 1.0);

  vec2 p = uv - 0.5;
  p.x *= mix(1.0, aspect, 0.72);

  float t = u_time * 0.34;
  vec2 q = p * 1.48;

  // Iterative domain-warped liquid silk folds
  vec2 w1 = q;
  w1.x += 0.42 * sin(q.y * 2.0 + t * 1.02) + 0.18 * cos(q.x * 1.35 - t * 0.68);
  w1.y += 0.38 * cos(q.x * 1.75 - t * 0.88) + 0.16 * sin(q.y * 1.85 + t * 0.62);

  vec2 w2 = w1;
  w2.x += 0.46 * sin(w1.y * 2.55 - t * 1.24 + cos(w1.x * 1.85 + t * 0.52));
  w2.y += 0.42 * cos(w1.x * 2.2 + t * 1.08 + sin(w1.y * 2.1 - t * 0.64));

  vec2 w3 = w2;
  w3.x += 0.25 * sin(w2.y * 3.6 + t * 1.45);
  w3.y += 0.24 * cos(w2.x * 3.25 - t * 1.32);

  float swell = 0.5 + 0.5 * sin(w3.x * 1.6 + w3.y * 1.3 - t * 0.78);
  float ribbon = 0.5 + 0.5 * cos(w2.x * 2.25 - w3.y * 2.4 + t * 1.04);
  float crest = pow(0.5 + 0.5 * sin(w3.x * 2.95 - w2.y * 2.3 + t * 1.25), 2.8);
  float fineSilk = pow(0.5 + 0.5 * cos(w3.x * 4.2 + w3.y * 3.4 - t * 1.6), 3.4);

  // Neutral warm obsidian-stone silk palette harmonized with --bg (#121110) and --ink (#f4efe6)
  vec3 obsidian = vec3(0.036, 0.034, 0.032);
  vec3 deepStone = vec3(0.068, 0.063, 0.058);
  vec3 warmCharcoal = vec3(0.112, 0.102, 0.092);
  vec3 silkSheen = vec3(0.205, 0.186, 0.166);

  vec3 col = mix(obsidian, deepStone, smoothstep(0.08, 0.9, swell));
  col = mix(col, warmCharcoal, smoothstep(0.28, 0.92, ribbon) * 0.68);
  col += silkSheen * crest * 0.22;
  col += warmCharcoal * fineSilk * 0.14;

  // Keep center slightly calmer for clear reading while silk flows edge-to-edge
  float edgeLift = mix(0.62, 0.92, smoothstep(0.12, 0.78, length(p * vec2(0.85, 1.1))));
  col = mix(obsidian, col, edgeLift);

  // Fine organic film grain to prevent 8-bit banding
  float grain = (hash12(gl_FragCoord.xy + fract(u_time) * 17.0) - 0.5) * 0.018;
  col = clamp(col + grain, 0.0, 1.0);

  gl_FragColor = vec4(col, 1.0);
}
`

let gl: WebGLRenderingContext | null = null
let program: WebGLProgram | null = null
let buffer: WebGLBuffer | null = null
let resizeObserver: ResizeObserver | null = null
let reducedMotionMq: MediaQueryList | null = null
let coarsePointerMq: MediaQueryList | null = null

let uResLoc: WebGLUniformLocation | null = null
let uTimeLoc: WebGLUniformLocation | null = null

const MAX_BUFFER_WIDTH = 640
const FRAME_INTERVAL_MS = 1000 / 25

let rafId = 0
let isRunning = false
let lastFrameMs = 0
let elapsedSec = 2.4

function compileShader(
  ctx: WebGLRenderingContext,
  type: number,
  source: string,
): WebGLShader | null {
  const shader = ctx.createShader(type)
  if (!shader) return null
  ctx.shaderSource(shader, source)
  ctx.compileShader(shader)
  if (!ctx.getShaderParameter(shader, ctx.COMPILE_STATUS)) {
    ctx.deleteShader(shader)
    return null
  }
  return shader
}

function syncSize(): void {
  const canvas = canvasRef.value
  if (!canvas || !gl) return
  const rect = canvas.getBoundingClientRect()
  const rawW = Math.max(2, Math.round(rect.width * 0.45))
  const capScale = rawW > MAX_BUFFER_WIDTH ? MAX_BUFFER_WIDTH / rawW : 1
  const w = Math.max(2, Math.round(rawW * capScale))
  const h = Math.max(2, Math.round(rect.height * 0.45 * capScale))
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w
    canvas.height = h
    gl.viewport(0, 0, w, h)
  }
}

function drawFrame(): void {
  if (!gl || !program || !canvasRef.value) return
  if (canvasRef.value.width < 2 || canvasRef.value.height < 2) {
    syncSize()
  }
  gl.useProgram(program)
  gl.uniform2f(uResLoc, canvasRef.value.width, canvasRef.value.height)
  gl.uniform1f(uTimeLoc, elapsedSec)
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
}

function shouldStayStatic(): boolean {
  return Boolean(reducedMotionMq?.matches || coarsePointerMq?.matches)
}

function tick(now: number): void {
  if (!isRunning) return
  rafId = window.requestAnimationFrame(tick)
  if (lastFrameMs > 0 && now - lastFrameMs < FRAME_INTERVAL_MS) return
  const dt = lastFrameMs > 0 ? Math.min(0.1, (now - lastFrameMs) / 1000) : 0.04
  lastFrameMs = now
  elapsedSec += dt
  drawFrame()
}

function startLoop(): void {
  if (!gl) return
  syncSize()

  if (shouldStayStatic()) {
    drawFrame()
    return
  }

  if (document.hidden || isRunning) return
  isRunning = true
  lastFrameMs = 0
  drawFrame()
  rafId = window.requestAnimationFrame(tick)
}

function stopLoop(): void {
  isRunning = false
  if (rafId) {
    window.cancelAnimationFrame(rafId)
    rafId = 0
  }
}

function handleVisibilityChange(): void {
  if (document.hidden) {
    stopLoop()
  } else {
    startLoop()
  }
}

function handleMotionPolicyChange(): void {
  if (shouldStayStatic()) {
    stopLoop()
    drawFrame()
  } else {
    startLoop()
  }
}

function handleContextLost(event: Event): void {
  event.preventDefault()
  stopLoop()
  gl = null
  emit('fallback')
}

onMounted(() => {
  const canvas = canvasRef.value
  if (!canvas) {
    emit('fallback')
    return
  }

  reducedMotionMq = window.matchMedia('(prefers-reduced-motion: reduce)')
  coarsePointerMq = window.matchMedia('(hover: none) and (pointer: coarse)')
  reducedMotionMq.addEventListener('change', handleMotionPolicyChange)
  coarsePointerMq.addEventListener('change', handleMotionPolicyChange)
  document.addEventListener('visibilitychange', handleVisibilityChange)
  canvas.addEventListener('webglcontextlost', handleContextLost)

  const ctx = canvas.getContext('webgl', {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    preserveDrawingBuffer: true,
    powerPreference: 'low-power',
  })

  if (!ctx) {
    emit('fallback')
    return
  }

  const vs = compileShader(ctx, ctx.VERTEX_SHADER, VERT_SRC)
  const fs = compileShader(ctx, ctx.FRAGMENT_SHADER, FRAG_SRC)
  if (!vs || !fs) {
    if (vs) ctx.deleteShader(vs)
    if (fs) ctx.deleteShader(fs)
    emit('fallback')
    return
  }

  const prog = ctx.createProgram()
  if (!prog) {
    ctx.deleteShader(vs)
    ctx.deleteShader(fs)
    emit('fallback')
    return
  }

  ctx.attachShader(prog, vs)
  ctx.attachShader(prog, fs)
  ctx.linkProgram(prog)
  ctx.deleteShader(vs)
  ctx.deleteShader(fs)

  if (!ctx.getProgramParameter(prog, ctx.LINK_STATUS)) {
    ctx.deleteProgram(prog)
    emit('fallback')
    return
  }

  const buf = ctx.createBuffer()
  if (!buf) {
    ctx.deleteProgram(prog)
    emit('fallback')
    return
  }

  ctx.bindBuffer(ctx.ARRAY_BUFFER, buf)
  ctx.bufferData(ctx.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), ctx.STATIC_DRAW)

  const posLoc = ctx.getAttribLocation(prog, 'a_pos')
  ctx.enableVertexAttribArray(posLoc)
  ctx.vertexAttribPointer(posLoc, 2, ctx.FLOAT, false, 0, 0)

  gl = ctx
  program = prog
  buffer = buf
  uResLoc = ctx.getUniformLocation(prog, 'u_res')
  uTimeLoc = ctx.getUniformLocation(prog, 'u_time')

  syncSize()
  drawFrame()

  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => {
      syncSize()
      drawFrame()
    })
    resizeObserver.observe(canvas)
  }

  startLoop()
})

onUnmounted(() => {
  stopLoop()
  resizeObserver?.disconnect()
  resizeObserver = null
  reducedMotionMq?.removeEventListener('change', handleMotionPolicyChange)
  coarsePointerMq?.removeEventListener('change', handleMotionPolicyChange)
  document.removeEventListener('visibilitychange', handleVisibilityChange)
  canvasRef.value?.removeEventListener('webglcontextlost', handleContextLost)

  if (gl) {
    if (buffer) gl.deleteBuffer(buffer)
    if (program) gl.deleteProgram(program)
    gl = null
    buffer = null
    program = null
  }
})
</script>

<template>
  <canvas ref="canvasRef" class="silk-canvas" aria-hidden="true" />
</template>

<style scoped>
.silk-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
  pointer-events: none;
}
</style>
