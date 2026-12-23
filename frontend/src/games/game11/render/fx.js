// 坦克大戰的特效：煙塵、火球、碎片、光環、擬聲字與傷害數字。全部畫在同一張 canvas 上。

export function makeCanvas(w, h) {
  const c = document.createElement('canvas')
  c.width = Math.ceil(w)
  c.height = Math.ceil(h)
  return c
}
export function starPath(g, x, y, r, inner = 0.45, n = 5) {
  g.beginPath()
  for (let i = 0; i < n * 2; i += 1) {
    const a = (i * Math.PI) / n - Math.PI / 2
    const k = i % 2 ? r * inner : r
    g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k)
  }
  g.closePath()
}

const FONT = "'Noto Sans TC', 'Microsoft JhengHei', 'PingFang TC', system-ui, sans-serif"
const NUM = [['#ffb0cc', '#ff2f78', '#7a1240'], ['#a6e4ff', '#1f6ff5', '#12306f'], ['#fff', '#ffb43a', '#6b3410']]
const CRIT = ['#fff36a', '#ff3a1e', '#6b1210']
const R = (a, b) => a + Math.random() * (b - a)
const TAU = Math.PI * 2
const out = (u) => 1 - (1 - u) ** 3
const MAX = 700

// 光暈先畫成貼圖再疊加，比每次建立漸層快很多
const glows = {}
export function glowSprite(color) {
  if (glows[color]) return glows[color]
  const cv = makeCanvas(128, 128)
  const g = cv.getContext('2d')
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  gr.addColorStop(0, '#ffffff')
  gr.addColorStop(0.22, `${color}dd`)
  gr.addColorStop(0.55, `${color}55`)
  gr.addColorStop(1, `${color}00`)
  g.fillStyle = gr
  g.fillRect(0, 0, 128, 128)
  glows[color] = cv
  return cv
}

export function letter(g, text, size, [top, low, line]) {
  g.font = `900 ${size}px ${FONT}`
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.lineJoin = 'round'
  g.strokeStyle = '#fff'
  g.lineWidth = size * 0.36
  g.strokeText(text, 0, 0)
  g.strokeStyle = line
  g.lineWidth = size * 0.22
  g.strokeText(text, 0, 0)
  const gr = g.createLinearGradient(0, -size * 0.45, 0, size * 0.45)
  gr.addColorStop(0.1, top)
  gr.addColorStop(0.85, low)
  g.fillStyle = gr
  g.fillText(text, 0, 0)
}

export function createFx() {
  let list = []
  const add = (o) => {
    if (list.length >= MAX) list.shift()
    list.push({ age: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 0, drag: 0, rot: 0, spin: 0, size: 10, layer: 1, ...o })
  }

  const DRAW = {
    // 卡通煙：深色邊、主色、左上亮面
    puff(g, p, u) {
      const r = p.size * (0.45 + 0.75 * out(Math.min(1, u * 1.6))) * (u > 0.55 ? 1 - ((u - 0.55) / 0.45) ** 1.6 : 1)
      if (r < 0.5) return
      g.globalAlpha = p.alpha ?? 1
      g.fillStyle = p.line
      g.beginPath(); g.arc(0, 0, r + 1.8, 0, TAU); g.fill()
      g.fillStyle = p.color
      g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill()
      g.fillStyle = p.light
      g.beginPath(); g.arc(-r * 0.24, -r * 0.28, r * 0.58, 0, TAU); g.fill()
    },
    // 火球：白 → 黃 → 橘 → 煙，像手繪爆炸一格一格換色
    fire(g, p, u) {
      const r = p.size * (u < 0.18 ? 0.5 + u * 3.6 : 1.15 - (u - 0.18) * 1.25)
      if (r < 0.5) return
      const [a, b, c] = u < 0.14 ? ['#ff9a3c', '#fff6c0', '#ffffff'] : u < 0.4 ? ['#d9402a', '#ffa22e', '#fff08a'] : u < 0.62 ? ['#7a2f3e', '#d9543a', '#ffa858'] : ['#40304e', '#6b5a78', '#9c8aa8']
      g.fillStyle = a
      g.beginPath(); g.arc(0, 0, r + 2.4, 0, TAU); g.fill()
      g.fillStyle = b
      g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill()
      g.fillStyle = c
      g.beginPath(); g.arc(-r * 0.2, -r * 0.24, r * 0.56, 0, TAU); g.fill()
    },
    spark(g, p, u) {
      const v = Math.hypot(p.vx, p.vy) * 0.045 + 3
      g.rotate(Math.atan2(p.vy, p.vx))
      g.globalAlpha = 1 - u * u
      g.strokeStyle = p.color
      g.lineWidth = p.size * (1 - u)
      g.lineCap = 'round'
      g.beginPath(); g.moveTo(-v, 0); g.lineTo(v * 0.4, 0); g.stroke()
    },
    chunk(g, p, u) {
      g.rotate(p.rot)
      g.globalAlpha = u > 0.8 ? (1 - u) * 5 : 1
      const s = p.size
      g.fillStyle = p.line
      g.fillRect(-s / 2 - 1.6, -s * 0.36 - 1.6, s + 3.2, s * 0.72 + 3.2)
      g.fillStyle = p.color
      g.fillRect(-s / 2, -s * 0.36, s, s * 0.72)
      g.fillStyle = p.light
      g.fillRect(-s / 2, -s * 0.36, s, s * 0.24)
    },
    star(g, p, u) {
      g.rotate(p.rot)
      g.fillStyle = p.color
      starPath(g, 0, 0, p.size * (u < 0.2 ? u * 5 : 1.1 - u), p.inner ?? 0.45, p.points ?? 5)
      g.fill()
      if (p.line) { g.strokeStyle = p.line; g.lineWidth = 1.6; g.stroke() }
    },
    ring(g, p, u) {
      g.globalAlpha = (1 - u) ** 1.3
      g.strokeStyle = p.color
      g.lineWidth = Math.max(0.5, p.width * (1 - u))
      const r = p.size * out(u)
      g.beginPath(); g.ellipse(0, 0, r, r * (p.flat ?? 1), 0, 0, TAU); g.stroke()
    },
    glow(g, p, u) {
      g.globalCompositeOperation = 'lighter'
      g.globalAlpha = (1 - u) ** 1.5
      const r = p.size * (0.65 + 0.45 * out(u))
      g.drawImage(glowSprite(p.color), -r, -r, r * 2, r * 2)
    },
    // 命中的尖刺閃光
    burst(g, p, u) {
      g.rotate(p.rot)
      const s = p.size * (u < 0.25 ? 0.5 + u * 2.6 : 1.15 - (u - 0.25) * 0.5)
      g.globalAlpha = u > 0.5 ? 1 - (u - 0.5) * 2 : 1
      for (const [k, c] of [[1.16, p.line], [1, p.color], [0.62, '#ffffff']]) { g.fillStyle = c; starPath(g, 0, 0, s * k, 0.5, p.points ?? 9); g.fill() }
    },
    // 砲口火焰
    flame(g, p, u) {
      g.rotate(p.rot)
      const s = p.size * (1 - u * 0.6)
      for (const [k, c] of [[1.12, '#d9542a'], [0.92, '#ffb43a'], [0.58, '#fffbe0']]) {
        g.fillStyle = c
        g.beginPath()
        g.moveTo(-s * 0.1, -s * 0.24 * k)
        g.quadraticCurveTo(s * 0.5 * k, -s * 0.52 * k, s * 1.25 * k, 0)
        g.quadraticCurveTo(s * 0.5 * k, s * 0.52 * k, -s * 0.1, s * 0.24 * k)
        g.fill()
        for (const q of [-1, 1]) { g.beginPath(); g.moveTo(0, q * s * 0.1); g.lineTo(s * 0.5 * k, q * s * 0.72 * k); g.lineTo(s * 0.42 * k, q * s * 0.1); g.fill() }
      }
    },
    word(g, p, u) {
      const s = u < 0.14 ? 0.4 + u * 7 : 1.38 - Math.min(0.38, (u - 0.14) * 2.4)
      g.rotate(p.rot)
      g.scale(s, s)
      g.globalAlpha = u > 0.72 ? (1 - u) / 0.28 : 1
      letter(g, p.text, p.size, p.colors)
    },
    number(g, p, u) {
      const s = u < 0.1 ? 0.5 + u * 9 : 1.4 - Math.min(0.4, (u - 0.1) * 3.5)
      g.translate(0, -26 * out(u))
      g.scale(s, s)
      g.globalAlpha = u > 0.7 ? (1 - u) / 0.3 : 1
      letter(g, p.text, p.size, p.colors)
    },
    bolt(g, p, u) {
      g.globalAlpha = 1 - u
      g.lineJoin = 'round'
      for (const [w, c] of [[p.size, p.color], [p.size * 0.4, '#fff']]) {
        g.strokeStyle = c
        g.lineWidth = w * (1 - u * 0.5)
        g.beginPath()
        p.pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
        g.stroke()
      }
    }
  }

  const fx = {
    get count() { return list.length },
    add,
    clear() { list = [] },
    glow: (x, y, size, color, life = 0.25) => add({ kind: 'glow', x, y, size, color, life, layer: 2 }),
    ring: (x, y, size, color, { life = 0.35, width = 9, flat = 1, layer = 1 } = {}) => add({ kind: 'ring', x, y, size, color, life, width, flat, layer }),
    burst: (x, y, size, color, line, life = 0.2) => add({ kind: 'burst', x, y, size, color, line, life, rot: R(0, TAU), layer: 2 }),
    word: (text, x, y, size, id = 2) => add({ kind: 'word', text, x, y, size, colors: id === 3 ? CRIT : NUM[id], life: 0.75, rot: R(-0.16, 0.16), layer: 3 }),
    number: (x, y, text, id, crit) => add({ kind: 'number', text: String(text), x: x + R(-8, 8), y, size: crit ? 36 : 27, colors: crit ? CRIT : NUM[id] ?? NUM[2], life: crit ? 1.05 : 0.85, layer: 3 }),
    sparks(x, y, n, color, { ang = 0, spread = Math.PI, v = 320, size = 4, life = 0.35 } = {}) {
      for (let i = 0; i < n; i += 1) {
        const a = ang + R(-spread, spread)
        const s = v * R(0.35, 1)
        add({ kind: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, drag: 4, size: size * R(0.6, 1.2), color, life: life * R(0.6, 1.2), layer: 2 })
      }
    },
    dust(x, y, n, color, { ang = 0, spread = Math.PI, v = 60, size = 8, life = 0.5, line = 'rgba(90,60,70,.35)', alpha = 0.85 } = {}) {
      for (let i = 0; i < n; i += 1) {
        const a = ang + R(-spread, spread)
        const s = v * R(0.4, 1)
        add({ kind: 'puff', x: x + R(-4, 4), y: y + R(-4, 4), vx: Math.cos(a) * s, vy: Math.sin(a) * s, drag: 3, size: size * R(0.6, 1.2), color, light: '#ffffff', line, alpha, life: life * R(0.7, 1.2), layer: 0 })
      }
    },
    chunks(x, y, n, [color, light, line], { ang = 0, spread = Math.PI, v = 170, size = 11 } = {}) {
      for (let i = 0; i < n; i += 1) {
        const a = ang + R(-spread, spread)
        const s = v * R(0.3, 1)
        add({ kind: 'chunk', x: x + R(-10, 10), y: y + R(-8, 8), z: R(4, 14), vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.8, vz: R(110, 280), g: 760, drag: 1.2, rot: R(0, 6), spin: R(-14, 14), size: size * R(0.55, 1.15), color, light, line, life: R(0.55, 0.95) })
      }
    },
    stars(x, y, n, color, line, { v = 210, size = 9, life = 0.6 } = {}) {
      for (let i = 0; i < n; i += 1) {
        const a = (i / n) * TAU + R(-0.2, 0.2)
        add({ kind: 'star', x, y, vx: Math.cos(a) * v * R(0.6, 1), vy: Math.sin(a) * v * R(0.6, 1), drag: 3.4, spin: R(-7, 7), size: size * R(0.7, 1.2), color, line, life: life * R(0.8, 1.2), layer: 2 })
      }
    },
    muzzle(x, y, ang, size, color) {
      add({ kind: 'flame', x, y, rot: ang, size, life: 0.09, layer: 2 })
      fx.glow(x, y, size * 2.4, color, 0.14)
      fx.dust(x, y - 10, 4, '#e9dfee', { ang, spread: 0.7, v: 130, size: size * 0.34, life: 0.4 })
      fx.sparks(x, y, 5, '#ffe08a', { ang, spread: 0.5, v: 430, size: 3.4, life: 0.2 })
    },
    boom(x, y, r, { smoke = true, color = '#ffb040' } = {}) {
      fx.glow(x, y, r * 3, color, 0.35)
      fx.ring(x, y, r * 1.55, '#fff3c4', { life: 0.32, width: 13, flat: 0.86 })
      fx.burst(x, y - 6, r * 0.95, '#ffd24a', '#e2502e', 0.16)
      const n = Math.round(r / 6)
      for (let i = 0; i < n; i += 1) {
        const a = (i / n) * TAU + R(-0.3, 0.3)
        const s = r * R(0.6, 2.4)
        add({ kind: 'fire', x: x + Math.cos(a) * r * 0.2, y: y + Math.sin(a) * r * 0.16, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.85 - 16, drag: 4.5, size: r * R(0.24, 0.44), life: R(0.38, 0.72), layer: 1 })
      }
      fx.sparks(x, y, Math.round(r / 5), '#ffe08a', { v: r * 8, size: 4.5, life: 0.4 })
      if (smoke) for (let i = 0; i < 4; i += 1) add({ kind: 'puff', x: x + R(-r, r) * 0.4, y: y + R(-r, r) * 0.25, vx: R(-12, 12), vy: R(-55, -25), drag: 0.8, size: r * R(0.16, 0.28), color: '#7a6a88', light: '#a598b2', line: '#4a3a58', alpha: 0.75, life: R(0.8, 1.3), layer: 1 })
    },
    update(dt) {
      for (const p of list) {
        p.age += dt
        const k = Math.exp(-p.drag * dt)
        p.vx *= k
        p.vy *= k
        p.x += p.vx * dt
        p.y += p.vy * dt
        p.rot += p.spin * dt
        if (p.g) {
          p.vz -= p.g * dt
          p.z += p.vz * dt
          if (p.z < 0) { p.z = 0; p.vz *= -0.42; p.vx *= 0.6; p.vy *= 0.6; p.spin *= 0.5 }
        }
      }
      list = list.filter((p) => p.age < p.life)
    },
    // layer：0 坦克下方、1 場上、2 發光、3 文字
    draw(g, layer) {
      for (const p of list) {
        if (p.layer !== layer) continue
        g.save()
        g.translate(p.x, p.y - p.z)
        DRAW[p.kind](g, p, p.age / p.life)
        g.restore()
      }
    }
  }
  return fx
}
