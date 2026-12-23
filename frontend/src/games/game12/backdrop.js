// 背景與可破壞地形。背景與植物每回合只畫一次，地形只在被炸開時重畫。
import { createNature } from '@/shared/arcade2d/nature'
import { mixHex, rgba } from '@/shared/arcade2d/paint'
import { W, H, COL, CENTER } from './sim'
import { ink } from './art'

const TAU = Math.PI * 2
// 三個場景的色調：晴天、黃昏、星夜
const MOODS = [
  {
    sky: ['#3f9bf0', '#8fd6ff', '#fdf6d8'], sun: '#fffce6', mist: '#cfeeff', cloud: ['#a9d3f5', '#d3ebff', '#ffffff'], sea: ['#5fd3ea', '#1d78bd', '#0f4f8f'],
    grass: ['#1d5a40', '#2f9150', '#59c056', '#9be25c', '#e6ff9e'], soil: ['#d39a5c', '#a8683a', '#7a4632', '#543040'], line: '#3e2130',
    tree: undefined, treeLine: undefined, flowers: ['#ffffff', '#ff9dbd', '#ffd25a', '#b9a0ff'], cap: '#ff7a5c'
  },
  {
    sky: ['#f0708a', '#ffb183', '#fff0bd'], sun: '#fffbe0', mist: '#ffd9b8', cloud: ['#f0a0a8', '#ffcfb8', '#fff3e0'], sea: ['#ffb08a', '#b8588f', '#6a3478'],
    grass: ['#7a3a2c', '#c2643a', '#ee9a44', '#ffc95c', '#fff0a0'], soil: ['#c98a78', '#9a5a5c', '#6e3c4c', '#46263e'], line: '#401c30',
    tree: ['#8a2f3c', '#c9493f', '#ee7a3e', '#ffab4c', '#ffe08a'], treeLine: '#5a1c34', flowers: ['#ffffff', '#ff8f9d', '#ffe27a'], cap: '#e86a9a'
  },
  {
    sky: ['#2b2468', '#6a51b8', '#f0a8d4'], sun: '#fff6ff', mist: '#a992e0', cloud: ['#6f5fb8', '#a48fe0', '#e6d6ff'], sea: ['#8a9cf0', '#3a3f9c', '#211f5c'],
    grass: ['#1c4a5c', '#2a8480', '#45bd9c', '#86eabc', '#dcffe0'], soil: ['#a48ac8', '#71599c', '#4d3c78', '#32264f'], line: '#241a40',
    tree: ['#6a2f7c', '#a0479c', '#d96cb4', '#ff9fce', '#ffd9ee'], treeLine: '#3c1850', flowers: ['#ffffff', '#9fe8ff', '#ffd25a'], cap: '#7f8cff'
  }
]

function layer(w, h, k) {
  const el = document.createElement('canvas')
  el.width = Math.ceil(w * k)
  el.height = Math.ceil(h * k)
  const c = el.getContext('2d')
  c.scale(k, k)
  c.lineJoin = 'round'
  c.lineCap = 'round'
  return [el, c]
}

export function createBackdrop() {
  let k = 1
  let stage = 0
  let round = 1
  let bg = null
  let cloudArt = []
  let soil = null
  let ground = null
  let gctx = null
  let version = -1
  let orig = null
  let plants = []
  let blades = []
  const drift = Array.from({ length: 6 }, (_, i) => ({ x: i * 330, y: 70 + ((i * 97) % 230), s: 0.6 + ((i * 37) % 10) / 16, v: 6 + ((i * 53) % 9), art: i % 3 }))

  function paintSky(m) {
    const [el, c] = layer(W, H, k)
    const n = createNature(stage * 77 + 11)
    let g = c.createLinearGradient(0, 0, 0, H * 0.9)
    m.sky.forEach((s, i) => g.addColorStop(i / 2, s))
    c.fillStyle = g
    c.fillRect(0, 0, W, H)
    if (stage === 2) for (let i = 0; i < 120; i += 1) { c.fillStyle = rgba('#ffffff', n.R(0.3, 1)); c.beginPath(); c.arc(n.R(0, W), n.R(0, 460), n.R(0.8, 2.8), 0, TAU); c.fill() }
    // 陽光與光束
    const [sx, sy] = [CENTER, 230]
    c.save()
    c.translate(sx, sy)
    c.fillStyle = rgba(m.sun, 0.13)
    for (let i = 0; i < 13; i += 1) { c.rotate(TAU / 13); c.beginPath(); c.moveTo(0, 0); c.lineTo(1100, -64); c.lineTo(1100, 64); c.fill() }
    c.restore()
    g = c.createRadialGradient(sx, sy, 10, sx, sy, 460)
    g.addColorStop(0, m.sun); g.addColorStop(0.13, m.sun); g.addColorStop(0.17, rgba(m.sun, 0.55)); g.addColorStop(1, rgba(m.sun, 0))
    c.fillStyle = g
    c.fillRect(0, 0, W, H)

    // 遠方浮島：越遠越淡
    const isle = (x, y, s, fade, deco) => {
      const [art, q] = layer(900, 700, 1)
      q.translate(450, 360)
      deco(q)
      n.island(q, 250, 190, { flowers: 5 })
      q.setTransform(1, 0, 0, 1, 0, 0)
      q.globalCompositeOperation = 'source-atop'
      q.fillStyle = rgba(m.mist, fade)
      q.fillRect(0, 0, 900, 700)
      c.drawImage(art, x - 450 * s, y - 360 * s, 900 * s, 700 * s)
    }
    const tree = { tones: m.tree, line: m.treeLine }
    isle(610, 250, 0.2, 0.72, (q) => n.tree(q, 0, 0, 220, tree))
    isle(1050, 190, 0.17, 0.75, (q) => n.tree(q, -60, 0, 200, tree))
    isle(1530, 170, 0.24, 0.66, (q) => { n.tree(q, 90, 0, 230, tree); n.mushroomHouse(q, -90, 0, 0.8, m.cap) })
    isle(230, 385, 0.52, 0.5, (q) => { n.tree(q, -150, 0, 300, tree); n.tree(q, 170, 0, 230, tree); n.mushroomHouse(q, 20, 0, 1, m.cap); n.fence(q, 70, 190, 0) })
    isle(1370, 400, 0.56, 0.5, (q) => { n.tree(q, 160, 0, 310, tree); n.mushroomHouse(q, -40, 0, 1.05, m.cap); n.tree(q, -190, 0, 210, tree) })
    // 海平面上的雲海
    for (let i = 0; i < 13; i += 1) { c.save(); c.translate(i * 135 - 20, 730 + n.R(-30, 60)); n.cloud(c, n.R(300, 430), n.R(120, 180), m.cloud); c.restore() }
    g = c.createLinearGradient(0, 440, 0, H)
    g.addColorStop(0, rgba(m.mist, 0)); g.addColorStop(1, rgba(m.mist, 0.75))
    c.fillStyle = g
    c.fillRect(0, 440, W, H)
    return el
  }

  function cloudSprites(m) {
    return [0, 1, 2].map((i) => {
      const [el, c] = layer(420, 260, 1)
      c.translate(210, 150)
      createNature(i * 19 + 5).cloud(c, 330, 150, m.cloud)
      return el
    })
  }

  // 整片土層的紋理，挖開後會露出更深的岩石與寶石
  function paintSoil(m) {
    const [el, c] = layer(W, H, k)
    const n = createNature(stage * 31 + 5)
    const g = c.createLinearGradient(0, 440, 0, H)
    m.soil.forEach((s, i) => g.addColorStop(i / 3, s))
    c.fillStyle = g
    c.fillRect(0, 0, W, H)
    for (let i = 0; i < 520; i += 1) {
      c.fillStyle = n.pick([rgba('#ffd9a0', 0.14), rgba(m.line, 0.16), rgba('#ffb070', 0.1)])
      c.beginPath(); c.ellipse(n.R(0, W), n.R(440, H), n.R(12, 46), n.R(4, 11), n.R(-0.3, 0.3), 0, TAU); c.fill()
    }
    for (let i = 0; i < 130; i += 1) {
      const x = n.R(0, W); const y = n.R(470, H); const r = n.R(7, 22); const gem = n.rnd() < 0.1
      const base = gem ? n.pick(['#7be0ff', '#ff9ed0', '#ffe27a']) : mixHex(n.pick(m.soil.slice(0, 3)), '#fff0d0', 0.22)
      c.save(); c.translate(x, y); c.rotate(n.R(-0.5, 0.5))
      c.beginPath()
      if (gem) { c.moveTo(0, -r); c.lineTo(r * 0.7, -r * 0.2); c.lineTo(0, r); c.lineTo(-r * 0.7, -r * 0.2); c.closePath() } else c.ellipse(0, 0, r * 1.2, r * 0.8, 0, 0, TAU)
      ink(c, 5, rgba(m.line, 0.6))
      const s = c.createLinearGradient(0, -r, 0, r)
      s.addColorStop(0, mixHex(base, '#ffffff', 0.45)); s.addColorStop(0.5, base); s.addColorStop(1, mixHex(base, m.line, 0.5))
      c.fillStyle = s; c.fill()
      c.restore()
    }
    return el
  }

  function sow(sim, m) {
    const n = createNature(round * 91 + stage * 17 + 3)
    plants = []
    const add = (x, w, h, draw) => {
      const [el, c] = layer(w, h, 1.4)
      c.translate(w / 2, h - 24)
      draw(c)
      plants.push({ x, w, h, el })
    }
    for (let x = 60; x < W - 40; x += n.R(34, 74)) {
      const r = n.rnd()
      const near = Math.abs(x - CENTER) < 100
      if (r < 0.13 && !near) add(x, 260, 260, (c) => n.tree(c, 0, 0, n.R(130, 175), { tones: m.tree, line: m.treeLine }))
      else if (r < 0.28) add(x, 130, 100, (c) => n.foliage(c, [[-20, -8, 17], [2, -16, 22], [24, -8, 16]], { tones: m.tree, line: m.treeLine, leaf: 7 }))
      else if (r < 0.42) add(x, 90, 90, (c) => { n.mushroom(c, -8, 0, n.R(0.4, 0.6), n.pick([m.cap, '#ffb03c'])); n.mushroom(c, 15, 1, 0.3, m.cap) })
      else add(x, 90, 80, (c) => { n.tuft(c, 0, 2, n.R(20, 32), m.grass.slice(1, 4), 7); n.flower(c, n.R(-14, 14), n.R(-26, -18), n.R(5, 8), n.pick(m.flowers), 20) })
    }
    // 垂在土壁上的草葉：位置固定，被炸掉的部分不再畫
    blades = []
    ;[[0, 46, 12], [1, 38, 11], [2, 28, 10], [3, 17, 9]].forEach(([tone, len, step]) => {
      for (let x = -6; x < W + 6; x += step) blades.push({ tone, x, l: len * n.R(0.55, 1.2), w: step * n.R(1, 1.7), j: n.R(-6, 6) })
    })
  }

  const at = (x) => Math.max(0, Math.min(W / COL, Math.round(x / COL)))

  function paintGround(sim, m) {
    const c = gctx
    const top = sim.top
    const n = top.length
    c.clearRect(0, 0, W, H)
    const intact = (x) => { const i = at(x); return top[i] - orig[i] < 5 && top[i] < 850 }
    for (const p of plants) {
      if (!intact(p.x) || !intact(p.x - 14) || !intact(p.x + 14)) continue
      const slope = (top[at(p.x + 12)] - top[at(p.x - 12)]) / 24
      if (Math.abs(slope) > 1.5) continue
      c.save(); c.translate(p.x, top[at(p.x)] + 4); c.rotate(Math.atan(slope) * 0.35); c.drawImage(p.el, -p.w / 2, -p.h + 24, p.w, p.h); c.restore()
    }

    c.beginPath(); c.moveTo(-10, H + 20)
    for (let i = 0; i < n; i += 1) c.lineTo(i * COL, top[i])
    c.lineTo(W + 10, H + 20); c.closePath()
    ink(c, 10, m.line)
    c.save()
    c.clip()
    c.drawImage(soil, 0, 0, W, H)
    // 草皮投影與彈坑焦痕
    c.beginPath(); for (let i = 0; i < n; i += 1) c.lineTo(i * COL, top[i])
    for (const [w, a] of [[110, 0.14], [70, 0.18], [36, 0.24]]) ink(c, w, rgba(m.line, a))
    let on = false
    c.beginPath()
    for (let i = 0; i < n; i += 1) { const dug = top[i] - orig[i] >= 5; if (dug) c[on ? 'lineTo' : 'moveTo'](i * COL, top[i]); on = dug }
    ink(c, 15, mixHex(m.soil[0], '#ffe6b0', 0.45)); ink(c, 5, rgba('#fff6d8', 0.7))
    c.restore()

    for (const b of blades) {
      if (!intact(b.x)) continue
      const y = top[at(b.x)]
      c.fillStyle = m.grass[b.tone]
      c.beginPath(); c.moveTo(b.x - b.w, y); c.quadraticCurveTo(b.x - b.w * 0.7, y + b.l * 0.75, b.x + b.j, y + b.l); c.quadraticCurveTo(b.x + b.w * 0.9, y + b.l * 0.6, b.x + b.w, y); c.fill()
    }
    on = false
    c.beginPath()
    for (let i = 0; i < n; i += 1) { const ok = intact(i * COL); if (ok) c[on ? 'lineTo' : 'moveTo'](i * COL, top[i] - 1); on = ok }
    ink(c, 13, m.grass[3])
    c.save(); c.translate(0, -3); ink(c, 6, m.grass[4]); c.restore()
  }

  function wave(c, y, t, amp, speed, len) {
    c.beginPath(); c.moveTo(-40, H + 40)
    for (let x = -40; x <= W + 40; x += 20) c.lineTo(x, y + Math.sin(x / len + t * speed) * amp + Math.sin(x / (len * 0.43) - t * speed * 0.7) * amp * 0.4)
    c.lineTo(W + 40, H + 40); c.closePath()
  }

  const mood = () => MOODS[stage]
  return {
    leafColors: () => mood().tree?.slice(2) ?? ['#4fb354', '#86d05a', '#c9ee7a'],
    soilColors: () => mood().soil.slice(0, 3),
    grassColors: () => mood().grass,
    setScale(v) { const q = Math.min(1.5, Math.max(0.6, v)); if (Math.abs(q - k) > 0.05) { k = q; bg = null } },
    round(sim) {
      stage = sim.stage
      round = sim.round
      orig = Float32Array.from(sim.top)
      bg = null
      plants = []
    },
    back(c, sim, time, dt) {
      if (!orig) this.round(sim)
      const m = mood()
      if (!bg) {
        bg = paintSky(m)
        soil = paintSoil(m)
        cloudArt = cloudSprites(m)
        ;[ground, gctx] = layer(W, H, k)
        version = -1
      }
      if (!plants.length) sow(sim, m)
      if (version !== sim.terrainV) { paintGround(sim, m); version = sim.terrainV }
      c.drawImage(bg, 0, 0, W, H)
      for (const q of drift) {
        q.x += (q.v + sim.wind * 0.35) * dt
        if (q.x > W + 220) q.x = -220
        if (q.x < -220) q.x = W + 220
        c.drawImage(cloudArt[q.art], q.x - 210 * q.s, q.y - 150 * q.s + Math.sin(time * 0.4 + q.s * 9) * 6, 420 * q.s, 260 * q.s)
      }
      wave(c, sim.water - 12, time, 6, 1.1, 90)
      c.fillStyle = rgba(m.sea[0], 0.75)
      c.fill()
      c.drawImage(ground, 0, 0, W, H)
    },
    front(c, sim, time) {
      const m = mood()
      wave(c, sim.water + 6, time, 5, -1.5, 70)
      const g = c.createLinearGradient(0, sim.water, 0, sim.water + 260)
      g.addColorStop(0, rgba(m.sea[0], 0.88)); g.addColorStop(0.35, rgba(m.sea[1], 0.9)); g.addColorStop(1, rgba(m.sea[2], 0.95))
      c.fillStyle = g
      c.fill()
      ink(c, 5, 'rgba(255,255,255,.85)')
      c.beginPath()
      for (let i = 0; i < 26; i += 1) { const x = ((i * 137 + time * 24) % (W + 100)) - 50; const y = sim.water + 24 + ((i * 53) % 90); c.moveTo(x, y); c.quadraticCurveTo(x + 14, y - 5, x + 30, y) }
      ink(c, 3, 'rgba(255,255,255,.35)')
    }
  }
}
