<template>
  <div class="victory-overlay">
    <canvas
      ref="canvasRef"
      class="fx-canvas"
    />

    <div class="victory-content" role="dialog" aria-modal="true" aria-label="總結算">
      <h2 :class="winner">{{ winner === 'draw' ? '兩邊平手' : `${names[winner === 'p1' ? 0 : 1]} 獲勝` }}</h2>
      <p class="final-score"><b class="p1">{{ names[0] }} {{ scores[0] }}</b><b class="p2">{{ scores[1] }} {{ names[1] }}</b></p>
      <div class="actions">
        <button ref="actionRef" type="button" class="px-btn primary big" @click="$emit('action')">{{ action }}</button>
        <button v-if="closable" type="button" class="px-btn" @click="$emit('close')">先看看結果</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'

const props = defineProps({
  winner: { type: String, default: 'draw' },
  names: { type: Array, required: true },
  scores: { type: Array, required: true },
  action: { type: String, required: true },
  closable: { type: Boolean, default: true }
})
const emit = defineEmits(['action', 'close'])

const canvasRef = ref(null)
const actionRef = ref(null)
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
const onKey = (e) => { if (e.key === 'Escape') emit('close') }

const TEAM_COLORS = {
  p1: ['#ff5a5a', '#ff9a7a', '#ffc83a', '#ffffff'],
  p2: ['#4aa8ff', '#8ad0ff', '#ffc83a', '#ffffff'],
  draw: ['#ffc83a', '#4aa8ff', '#ff5a5a', '#ffffff']
}

let ctx = null
let rafId = 0
let lastTime = 0
let width = 0
let height = 0
let fireworks = []
let sparks = []
let confetti = []
let launchTimer = 0

function resize() {
  const canvas = canvasRef.value
  if (!canvas) return
  width = canvas.clientWidth
  height = canvas.clientHeight
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  canvas.width = width * dpr
  canvas.height = height * dpr
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
}

function palette() {
  return TEAM_COLORS[props.winner] || TEAM_COLORS.draw
}

// 粒子對齊 4 像素格子，維持像素風
function block(x, y, w, h = w) {
  ctx.fillRect(Math.round(x / 4) * 4, Math.round(y / 4) * 4, w, h)
}

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)]
}

function spawnConfetti() {
  const colors = palette()
  for (let i = 0; i < 3; i += 1) {
    confetti.push({
      x: Math.random() * width,
      y: -20,
      vx: (Math.random() - 0.5) * 60,
      vy: 60 + Math.random() * 120,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 8,
      color: pick(colors),
      sway: Math.random() * Math.PI * 2
    })
  }
}

function launchFirework() {
  fireworks.push({
    x: width * (0.2 + Math.random() * 0.6),
    y: height,
    vy: -(height * 0.012 + Math.random() * height * 0.004),
    targetY: height * (0.15 + Math.random() * 0.3),
    color: pick(palette())
  })
}

function explode(fw) {
  const count = 46 + Math.floor(Math.random() * 26)
  const colors = palette()
  for (let i = 0; i < count; i += 1) {
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.15
    const speed = 80 + Math.random() * 160
    sparks.push({
      x: fw.x,
      y: fw.y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 1,
      color: Math.random() < 0.3 ? pick(colors) : fw.color
    })
  }
}

function frame(now) {
  const dt = Math.min(48, now - lastTime) / 1000
  lastTime = now

  ctx.clearRect(0, 0, width, height)

  launchTimer -= dt
  if (launchTimer <= 0) {
    launchTimer = 0.45 + Math.random() * 0.5
    launchFirework()
  }
  if (Math.random() < 0.9) spawnConfetti()

  // fireworks rising
  for (let i = fireworks.length - 1; i >= 0; i -= 1) {
    const fw = fireworks[i]
    fw.y += fw.vy
    ctx.globalAlpha = 1
    ctx.fillStyle = fw.color
    block(fw.x, fw.y, 8)
    if (fw.y <= fw.targetY) {
      explode(fw)
      fireworks.splice(i, 1)
    }
  }

  // sparks
  for (let i = sparks.length - 1; i >= 0; i -= 1) {
    const s = sparks[i]
    s.x += s.vx * dt
    s.y += s.vy * dt
    s.vy += 120 * dt
    s.vx *= 0.98
    s.life -= dt * 0.7
    if (s.life <= 0) {
      sparks.splice(i, 1)
      continue
    }
    ctx.fillStyle = s.color
    block(s.x, s.y, s.life > 0.5 ? 8 : 4)
  }

  // confetti
  for (let i = confetti.length - 1; i >= 0; i -= 1) {
    const c = confetti[i]
    c.sway += dt * 4
    c.x += (c.vx + Math.sin(c.sway) * 30) * dt
    c.y += c.vy * dt
    c.rot += c.vr * dt
    if (c.y > height + 30) {
      confetti.splice(i, 1)
      continue
    }
    ctx.globalAlpha = 1
    ctx.fillStyle = c.color
    block(c.x, c.y, 8, Math.sin(c.rot) > 0 ? 8 : 4)
  }
  ctx.globalAlpha = 1

  rafId = requestAnimationFrame(frame)
}

onMounted(() => {
  ctx = canvasRef.value.getContext('2d')
  actionRef.value.focus({ preventScroll: true })
  window.addEventListener('keydown', onKey)
  resize()
  window.addEventListener('resize', resize)
  if (calm) return
  // initial burst
  for (let i = 0; i < 4; i += 1) launchFirework()
  lastTime = performance.now()
  rafId = requestAnimationFrame(frame)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', resize)
  window.removeEventListener('keydown', onKey)
  if (rafId) cancelAnimationFrame(rafId)
})
</script>

<style scoped>
.victory-overlay { position: fixed; inset: 0; z-index: 1000; display: grid; place-items: center; background: rgb(18 10 36 / 0.92); }
.fx-canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
.victory-content { position: relative; display: grid; gap: 26px; padding: 2rem; text-align: center; animation: slam 0.35s steps(6); }
h2 { font: 900 clamp(44px, 8vw, 96px)/1.15 var(--display); color: var(--gold); -webkit-text-stroke: 14px var(--ink); paint-order: stroke fill; }
.p1 { color: var(--red); }
.p2 { color: var(--blue); }
.final-score { display: flex; justify-content: center; gap: 48px; font: 900 32px/1.2 var(--display); }
.actions { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 16px; }
@keyframes slam { from { transform: scale(2); opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .victory-content { animation: none; } }
</style>
