import { W, H, STEP, RULES, muzzle, speedOf } from './sim'
import { TEAM, INK, ink, star, drawCart, drawShell, drawIcon } from './art'
import { createBackdrop } from './backdrop'
import { mixHex } from '@/shared/arcade2d/paint'

const TAU = Math.PI * 2
const MAX_FX = 700
const rnd = (a, b) => a + Math.random() * (b - a)
const pick = (l) => l[Math.floor(Math.random() * l.length)]
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const easeOut = (t) => 1 - (1 - t) ** 3
const FONT = "900 {}px 'Noto Sans TC','Microsoft JhengHei','PingFang TC',system-ui,sans-serif"

// THREE 參數不使用，這款直接畫在 Canvas 2D 上
export function createView(_three, canvas, { calm = false } = {}) {
  const c = canvas.getContext('2d')
  const back = createBackdrop()
  let scale = 1
  let ox = 0
  let oy = 0
  let time = 0
  let fx = []
  let trauma = 0
  let flash = 0
  let flashColor = '#fff'
  const cam = { x: W / 2, y: H / 2, z: 1.02, focus: null, hold: 0 }
  const trails = new Map()
  const anim = [0, 1].map(() => ({ recoil: 0, sq: 0, sqv: 0, tilt: 0, roll: 0, hurt: 0, happy: 0, blink: 2, swell: 0, heat: 0, power: 0, white: 0, spin: 0, hp: 100 }))

  const add = (p) => { if (fx.length < MAX_FX) fx.push({ t: 0, vx: 0, vy: 0, g: 0, drag: 0, rot: 0, vr: 0, delay: 0, ...p }) }
  const shake = (v) => { trauma = Math.min(1, trauma + v * (calm ? 0.25 : 1)) }
  const whiten = (v, col = '#fff') => { flash = Math.max(flash, v * (calm ? 0.4 : 1)); flashColor = col }

  function burst(x, y, r, tint, n) {
    // 手繪風爆炸：白閃 → 火球 → 煙，加上衝擊環、放射線與火花
    add({ k: 'flash', x, y, r: r * 1.25, life: 0.13 })
    add({ k: 'ring', x, y, r: r * 1.5, life: 0.38, col: '#fff', w: 14 })
    add({ k: 'ring', x, y, r: r * 1.15, life: 0.5, col: tint[0], w: 9, delay: 0.05 })
    add({ k: 'rays', x, y, r: r * 1.9, life: 0.22, col: '#fff7d6', rot: rnd(0, 3) })
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * TAU + rnd(-0.3, 0.3)
      const d = rnd(0.15, 0.62) * r
      add({ k: 'fire', x: x + Math.cos(a) * d * 0.4, y: y + Math.sin(a) * d * 0.4, vx: Math.cos(a) * d * 5, vy: Math.sin(a) * d * 5 - 40, drag: 5, r: rnd(0.26, 0.46) * r, life: rnd(0.32, 0.55), col: tint })
    }
    for (let i = 0; i < n; i += 1) add({ k: 'smoke', x: x + rnd(-0.4, 0.4) * r, y: y + rnd(-0.4, 0.2) * r, vx: rnd(-60, 60), vy: rnd(-130, -40), drag: 1.5, r: rnd(0.18, 0.34) * r, life: rnd(0.6, 1.1), delay: rnd(0.14, 0.3) })
    for (let i = 0; i < n * 2; i += 1) { const a = rnd(0, TAU); const v = rnd(300, 900); add({ k: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 3, g: 500, r: rnd(3, 6), life: rnd(0.25, 0.6), col: pick(tint) }) }
  }
  const tintOf = (e) => (e.kind === 'ice' ? ['#ffffff', '#b8f4ff', '#5cc8f5'] : e.by === 1 ? ['#fff6c9', '#7fe0ff', '#3f8cf0'] : ['#fff3b0', '#ffb52e', '#ff5f3a'])
  function chunks(x, y, r, n) {
    const cols = [...back.soilColors(), back.grassColors()[1]]
    for (let i = 0; i < n; i += 1) { const a = rnd(-Math.PI * 0.93, -Math.PI * 0.07); const v = rnd(200, 760); add({ k: 'chunk', x: x + rnd(-0.4, 0.4) * r, y: y - 4, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 1500, r: rnd(4, 13), vr: rnd(-12, 12), rot: rnd(0, 6), life: rnd(0.7, 1.2), col: pick(cols) }) }
  }
  function drops(x, y, n, v = 620) { for (let i = 0; i < n; i += 1) { const a = rnd(-2.6, -0.54); const s = rnd(0.3, 1) * v; add({ k: 'drop', x: x + rnd(-24, 24), y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 1500, r: rnd(4, 10), life: rnd(0.5, 1) }) } }
  function stars(x, y, n, cols) { for (let i = 0; i < n; i += 1) { const a = rnd(0, TAU); const v = rnd(120, 460); add({ k: 'star', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, drag: 2.5, g: 260, r: rnd(7, 15), vr: rnd(-8, 8), life: rnd(0.45, 0.9), col: pick(cols) }) } }
  const label = (x, y, text, col, size = 34, life = 0.95) => add({ k: 'text', x, y, vy: -70, drag: 2, text, col, r: size, life })

  function event(e, sim) {
    const A = anim[e.id]
    switch (e.type) {
      case 'round': back.round(sim); fx = []; trails.clear(); anim.forEach((a) => Object.assign(a, { hurt: 0, happy: 0, spin: 0, sq: 0, sqv: 0, hp: 100 })); cam.focus = null; break
      case 'fire': {
        const big = e.kind === 'mega'
        A.recoil = 1; A.sqv = -7; A.heat = 1
        shake(big ? 0.35 : 0.13 + e.power * 0.0008)
        const tint = tintOf({ kind: e.kind, by: e.id })
        const ang = Math.atan2(e.dy, e.dx)
        add({ k: 'muzzle', x: e.x, y: e.y, rot: ang, r: (big ? 120 : 62) + e.power * 0.35, life: 0.14, col: tint })
        for (let i = 0; i < 9; i += 1) { const a = ang + rnd(-0.55, 0.55); const v = rnd(100, 420); add({ k: 'smoke', x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 5, r: rnd(9, 22) * (big ? 1.7 : 1), life: rnd(0.35, 0.7) }) }
        for (let i = 0; i < 8; i += 1) { const a = ang + rnd(-0.35, 0.35); const v = rnd(400, 900); add({ k: 'spark', x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 4, r: 4, life: rnd(0.15, 0.32), col: pick(tint) }) }
        const t = sim.tanks[e.id]
        for (let i = 0; i < 5; i += 1) add({ k: 'smoke', x: t.x - t.face * 30, y: t.y - 6, vx: -t.face * rnd(60, 220), vy: rnd(-60, 0), drag: 4, r: rnd(8, 14), life: rnd(0.3, 0.5) })
        break
      }
      case 'boom': {
        const mega = e.kind === 'mega'
        burst(e.x, e.y, e.r, tintOf(e), mega ? 18 : 10)
        shake(mega ? 0.8 : e.kind === 'triple' ? 0.2 : 0.32)
        if (mega) whiten(0.5, '#fff3c4')
        if (e.soil) chunks(e.x, e.y, e.r, mega ? 40 : 18)
        if (e.water) drops(e.x, e.y, 26, 800)
        if (e.kind === 'ice') for (let i = 0; i < 16; i += 1) { const a = rnd(0, TAU); add({ k: 'shard', x: e.x, y: e.y, vx: Math.cos(a) * rnd(200, 600), vy: Math.sin(a) * rnd(200, 600), g: 900, r: rnd(8, 18), rot: a, vr: rnd(-6, 6), life: rnd(0.5, 0.9) }) }
        break
      }
      case 'hurt': {
        A.hurt = 0.45 + e.k * 0.5; A.white = 1; A.sqv = -14 * e.k - 4
        const foe = anim[e.by]
        if (foe && e.by !== e.id) foe.happy = 0.8
        digits(e.x, e.y, e.dmg, e.direct)
        if (e.direct) { add({ k: 'impact', x: e.x, y: e.y + 30, r: 90 + e.k * 90, life: 0.2, rot: rnd(0, 3) }); stars(e.x, e.y + 20, 9, ['#fff', '#ffe27a', TEAM[e.id].light]); shake(0.18 + e.k * 0.3) }
        if (e.air) label(e.x, e.y - 74, '空中追擊！', '#8ff0ff')
        else if (e.rally > 1) label(e.x, e.y - 74, `${e.rally} 次反彈！`, '#ffe27a')
        break
      }
      case 'parry':
        add({ k: 'hex', x: e.x, y: e.y + 20, r: 130, life: 0.4, col: TEAM[e.id].light })
        add({ k: 'ring', x: e.x, y: e.y + 20, r: 190, life: 0.35, col: '#fff', w: 16 })
        add({ k: 'rays', x: e.x, y: e.y + 20, r: 260, life: 0.25, col: TEAM[e.id].light, rot: rnd(0, 3) })
        stars(e.x, e.y + 20, 14, ['#fff', '#ffe27a', TEAM[e.id].light])
        label(e.x, e.y - 60, e.n > 1 ? `反彈 ×${e.n}` : '反彈！', '#ffe27a', 40 + Math.min(4, e.n) * 6)
        A.happy = 0.6; A.sqv = 9; shake(0.3); whiten(0.22, TEAM[e.id].light); trails.clear()
        break
      case 'clash':
        add({ k: 'flash', x: e.x, y: e.y, r: 130, life: 0.14 })
        add({ k: 'impact', x: e.x, y: e.y, r: 190, life: 0.24, rot: rnd(0, 3) })
        for (const id of [0, 1]) add({ k: 'ring', x: e.x + (id ? 14 : -14), y: e.y, r: 150, life: 0.45, col: TEAM[id].main, w: 12, delay: id * 0.05 })
        stars(e.x, e.y, 18, ['#fff', '#ffe27a', TEAM[0].main, TEAM[1].main])
        label(e.x, e.y - 50, e.crush ? '輾過去！' : '對撞！', '#fff', 42); shake(0.34); break
      case 'shield': A.sqv = 5; break
      case 'block': { const t = sim.tanks[e.id]; label(t.x, t.y - 120, '擋下！', '#c4f3ff'); break }
      case 'land': A.sqv = -13 * e.k; for (let i = 0; i < 4 + e.k * 9; i += 1) add({ k: 'smoke', x: e.x + rnd(-24, 24), y: e.y - 3, vx: rnd(-160, 160), vy: rnd(-70, 0), drag: 4, r: rnd(6, 13), life: rnd(0.25, 0.5) }); break
      case 'splash': drops(e.x, e.y, 34, 900); add({ k: 'ring', x: e.x, y: e.y, r: 110, life: 0.5, col: '#fff', w: 8, flat: 0.3 }); shake(0.2); break
      case 'crate':
        burst(e.x, e.y, 60, ['#fff', '#ffe27a', '#ffb52e'], 5); stars(e.x, e.y, 16, ['#fff', '#ffe27a', '#ff86b3', '#8fe9ff'])
        for (let i = 0; i < 9; i += 1) add({ k: 'chunk', x: e.x, y: e.y, vx: rnd(-360, 360), vy: rnd(-460, 60), g: 1100, r: rnd(7, 13), vr: rnd(-9, 9), life: 0.9, col: pick(['#d99a5b', '#a9673f', '#ff6f9c']) })
        add({ k: 'orb', x: e.x, y: e.y, to: e.id, kind: e.kind, life: 0.55 }); A.happy = 1.1; break
      case 'peak': A.heat = 1; break
      case 'frozen': { const t = sim.tanks[e.id]; label(t.x, t.y - 130, '結冰！', '#8fe9ff', 38); break }
      case 'thaw': { const t = sim.tanks[e.id]; for (let i = 0; i < 12; i += 1) add({ k: 'shard', x: t.x + rnd(-30, 30), y: t.y - rnd(10, 90), vx: rnd(-260, 260), vy: rnd(-360, -60), g: 1100, r: rnd(8, 16), rot: rnd(0, 6), vr: rnd(-8, 8), life: 0.7 }); break }
      case 'gaugeFull': { const t = sim.tanks[e.id]; add({ k: 'ring', x: t.x, y: t.y - 40, r: 130, life: 0.5, col: '#ffe27a', w: 12 }); label(t.x, t.y - 130, '必殺就緒！', '#ffe27a', 38, 1.2); break }
      case 'super': {
        const t = sim.tanks[e.id]
        A.happy = 1.6; cam.focus = { x: t.x, y: t.y - 60, z: 1.45 }; cam.hold = 0.62; whiten(0.45, TEAM[e.id].light)
        for (let i = 0; i < 3; i += 1) add({ k: 'ring', x: t.x, y: t.y - 50, r: 260, life: 0.5, col: TEAM[e.id].light, w: 14, delay: i * 0.13 })
        stars(t.x, t.y - 60, 26, ['#fff', '#ffe27a', TEAM[e.id].light]); break
      }
      case 'ko':
        burst(e.x, e.y, 170, ['#fff', '#ffe27a', TEAM[e.id].main], 18); stars(e.x, e.y, 30, ['#fff', '#ffe27a', TEAM[e.id].light])
        shake(1); whiten(0.7); cam.focus = { x: e.x, y: e.y - 40, z: 1.4 }; cam.hold = 0.9; break
      case 'roundEnd': if (e.winner >= 0) anim[e.winner].happy = 9; break
      default:
    }
  }

  function digits(x, y, n, crit) {
    const text = String(n)
    const size = crit ? 58 : 42
    // 逐位彈出，直擊用暖色、爆風用白藍
    ;[...text].forEach((ch, i) => add({ k: 'digit', x: x + (i - (text.length - 1) / 2) * size * 0.62 + rnd(-10, 10), y: y - 36 + (i % 2 ? 4 : -3), vy: -52, text: ch, crit, r: size, life: crit ? 1.05 : 0.8, delay: i * 0.045 }))
  }

  function drawFx(p, sim) {
    const u = p.t / p.life
    c.save()
    if (p.k === 'orb') {
      const t = sim.tanks[p.to]
      const e = u * u
      c.translate(p.x + (t.x - p.x) * e, p.y + (t.y - 60 - p.y) * e - Math.sin(u * Math.PI) * 90)
      drawIcon(c, p.kind, 22 + Math.sin(u * Math.PI) * 14); c.restore(); return
    }
    c.translate(p.x, p.y)
    switch (p.k) {
      case 'flash': c.beginPath(); c.arc(0, 0, p.r * (0.6 + u * 0.4), 0, TAU); c.fillStyle = '#fff'; c.globalAlpha = 1 - u * u; c.fill(); break
      case 'ring': if (p.flat) c.scale(1, p.flat); c.beginPath(); c.arc(0, 0, p.r * easeOut(u), 0, TAU); c.lineWidth = p.w * (1 - u) + 0.5; c.strokeStyle = p.col; c.globalAlpha = 1 - u * 0.4; c.stroke(); break
      case 'rays': c.rotate(p.rot); c.fillStyle = p.col; c.globalAlpha = 1 - u; c.beginPath(); for (let i = 0; i < 12; i += 1) { const a = (i / 12) * TAU; const len = p.r * (i % 2 ? 0.65 : 1) * (0.5 + 0.5 * easeOut(u)); const w = 0.07 * (1 - u); c.moveTo(Math.cos(a - w) * p.r * 0.3 * u, Math.sin(a - w) * p.r * 0.3 * u); c.lineTo(Math.cos(a) * len, Math.sin(a) * len); c.lineTo(Math.cos(a + w) * p.r * 0.5, Math.sin(a + w) * p.r * 0.5) } c.fill(); break
      case 'impact': c.rotate(p.rot); star(c, 0, 0, p.r * (0.55 + easeOut(u) * 0.45), p.r * 0.3 * (1 - u * 0.5), 8); c.globalAlpha = 1 - u * u; ink(c, 9); c.fillStyle = '#fff6c9'; c.fill(); break
      case 'fire': {
        const s = p.r * (u < 0.25 ? 0.6 + u * 1.6 : 1.33 * (1 - (u - 0.25) / 0.75))
        if (s <= 0.5) break
        c.beginPath(); c.arc(0, 0, s, 0, TAU); c.lineWidth = 3.5; c.strokeStyle = mixHex(p.col[2], '#3a1040', 0.6); c.globalAlpha = 0.95; c.stroke(); c.fillStyle = p.col[2]; c.fill()
        c.beginPath(); c.arc(-s * 0.12, -s * 0.16, s * 0.72, 0, TAU); c.fillStyle = p.col[1]; c.fill()
        c.beginPath(); c.arc(-s * 0.2, -s * 0.28, s * 0.4, 0, TAU); c.fillStyle = p.col[0]; c.fill(); break
      }
      case 'smoke': { const s = p.r * (0.6 + easeOut(u) * 0.7); c.globalAlpha = 0.85 * (1 - u); c.beginPath(); c.arc(0, 0, s, 0, TAU); c.fillStyle = '#cdbfd0'; c.fill(); c.beginPath(); c.arc(-s * 0.15, -s * 0.2, s * 0.75, 0, TAU); c.fillStyle = '#fff8f2'; c.fill(); break }
      case 'spark': c.rotate(Math.atan2(p.vy, p.vx)); c.beginPath(); c.moveTo(-p.r * 5 * (1 - u), 0); c.lineTo(0, -p.r * 0.5); c.lineTo(p.r, 0); c.lineTo(0, p.r * 0.5); c.fillStyle = p.col; c.globalAlpha = 1 - u * u; c.fill(); break
      case 'chunk': c.rotate(p.rot); c.globalAlpha = Math.min(1, (1 - u) * 4); c.beginPath(); c.moveTo(-p.r, -p.r * 0.6); c.lineTo(p.r * 0.5, -p.r); c.lineTo(p.r, p.r * 0.5); c.lineTo(-p.r * 0.4, p.r); c.closePath(); c.fillStyle = p.col; c.fill(); ink(c, 3); break
      case 'shard': c.rotate(p.rot); c.globalAlpha = Math.min(1, (1 - u) * 3); c.beginPath(); c.moveTo(p.r, 0); c.lineTo(0, p.r * 0.4); c.lineTo(-p.r * 0.6, 0); c.lineTo(0, -p.r * 0.4); c.closePath(); c.fillStyle = '#d6f8ff'; c.fill(); ink(c, 2.6, '#3f8cc9'); break
      case 'drop': c.rotate(Math.atan2(p.vy, p.vx)); c.globalAlpha = Math.min(1, (1 - u) * 3); c.beginPath(); c.moveTo(-p.r * 2, 0); c.quadraticCurveTo(p.r, -p.r * 1.3, p.r, 0); c.quadraticCurveTo(p.r, p.r * 1.3, -p.r * 2, 0); c.fillStyle = '#bff0ff'; c.fill(); break
      case 'star': c.rotate(p.rot); { const s = p.r * Math.min(1, (1 - u) * 2.2); star(c, 0, 0, s, s * 0.45); ink(c, 4); c.fillStyle = p.col; c.fill() } break
      case 'hex': c.rotate(u * 0.8); c.globalAlpha = 1 - u; c.beginPath(); for (let i = 0; i < 6; i += 1) c.lineTo(Math.cos(i * TAU / 6) * p.r * easeOut(u), Math.sin(i * TAU / 6) * p.r * easeOut(u)); c.closePath(); c.fillStyle = p.col; c.fill(); ink(c, 10, '#fff'); break
      case 'muzzle': c.rotate(p.rot); c.globalAlpha = 1 - u * u; for (const [s, col] of [[1, p.col[2]], [0.74, p.col[1]], [0.48, p.col[0]]]) { const r = p.r * s * (0.7 + u * 0.4); c.beginPath(); c.moveTo(-6, 0); c.lineTo(r * 0.3, -r * 0.42); c.lineTo(r * 0.42, -r * 0.16); c.lineTo(r * 0.8, -r * 0.3); c.lineTo(r * 0.75, -r * 0.08); c.lineTo(r * 1.25, 0); c.lineTo(r * 0.75, r * 0.08); c.lineTo(r * 0.8, r * 0.3); c.lineTo(r * 0.42, r * 0.16); c.lineTo(r * 0.3, r * 0.42); c.closePath(); if (s === 1) ink(c, 6); c.fillStyle = col; c.fill() } break
      case 'leaf': c.rotate(p.rot + Math.sin(time * 3 + p.r) * 0.7); c.globalAlpha = Math.min(1, u * 6, (1 - u) * 4); c.beginPath(); c.moveTo(-p.r, 0); c.quadraticCurveTo(0, -p.r * 0.8, p.r, 0); c.quadraticCurveTo(0, p.r * 0.8, -p.r, 0); c.fillStyle = p.col; c.fill(); break
      case 'text': case 'digit': {
        const pop = u < 0.12 ? 0.4 + (u / 0.12) * 0.95 : u < 0.22 ? 1.35 - ((u - 0.12) / 0.1) * 0.35 : 1
        c.scale(pop, pop); c.globalAlpha = Math.min(1, (1 - u) * 3.5)
        c.font = FONT.replace('{}', p.r); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'
        c.lineWidth = p.r * 0.3; c.strokeStyle = INK; c.strokeText(p.text, 0, 0)
        if (p.k === 'digit') { c.lineWidth = p.r * 0.13; c.strokeStyle = '#fff'; c.strokeText(p.text, 0, 0); const g = c.createLinearGradient(0, -p.r / 2, 0, p.r / 2); g.addColorStop(0, p.crit ? '#ffe75c' : '#e3fbff'); g.addColorStop(1, p.crit ? '#ff4a2e' : '#5aa8ff'); c.fillStyle = g } else c.fillStyle = p.col
        c.fillText(p.text, 0, 0); break
      }
      default:
    }
    c.restore()
  }

  function reticle(x, y, id, u, big) {
    const col = TEAM[id].main
    const r = (big ? 62 : 40) * (0.85 + 0.15 * Math.sin(time * 14))
    c.save(); c.translate(x, y - 3); c.scale(1, 0.34)
    c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fillStyle = `rgba(255,70,70,${0.14 + u * 0.3})`; c.fill(); ink(c, 9, INK); ink(c, 5, col)
    c.beginPath(); c.arc(0, 0, r * (1.7 - u * 0.75), 0, TAU); ink(c, 4, '#fff'); c.restore()
  }

  function tank(t, sim, dt, a, alpha) {
    const x = t.px + (t.x - t.px) * alpha
    const y = t.py + (t.y - t.py) * alpha
    const slope = t.ground ? Math.atan((sim.topAt(t.x + 22) - sim.topAt(t.x - 22)) / 44) : clamp(t.vx * 0.0006, -0.4, 0.4)
    a.tilt += (clamp(slope, -0.75, 0.75) - a.tilt) * (1 - Math.exp(-14 * dt))
    a.sqv += (-a.sq * 260 - a.sqv * 15) * dt
    a.sq = clamp(a.sq + a.sqv * dt, -0.3, 0.3)
    a.recoil *= Math.exp(-11 * dt)
    a.heat = Math.max(0, a.heat - dt * 2.4)
    a.white = Math.max(0, a.white - dt * 9)
    a.hurt = Math.max(0, a.hurt - dt)
    a.happy = Math.max(0, a.happy - dt)
    a.blink -= dt
    if (a.blink < -0.12) a.blink = rnd(1.4, 4)
    a.roll += ((t.x - t.px) / 12) * t.face * (dt / STEP) * 0.5
    a.swell = t.charging ? t.power / 100 : a.swell * Math.exp(-14 * dt)
    if (t.ko) a.spin += dt * 9 * -t.face
    const jitter = t.charging && t.power > 60 ? rnd(-1, 1) * (t.power - 60) * 0.05 : 0
    const mood = t.ko ? 'ko' : a.hurt > 0 || t.frozen ? 'hurt' : t.charging ? 'aim' : a.happy > 0 ? 'happy' : 'idle'

    if (t.ground) { c.beginPath(); c.ellipse(x, y + 2, 46, 8, a.tilt, 0, TAU); c.fillStyle = 'rgba(40,20,50,.28)'; c.fill() }
    if (t.gauge >= 100 && !t.ko) {
      c.save(); c.translate(x, y - 46); c.rotate(time * 0.9); c.globalAlpha = 0.5 + Math.sin(time * 9) * 0.15; star(c, 0, 0, 100, 62, 9, 0); c.fillStyle = '#ffe27a'; c.fill(); c.restore()
      if (Math.random() < dt * 20) add({ k: 'star', x: x + rnd(-46, 46), y: y - rnd(0, 30), vy: rnd(-160, -80), r: rnd(5, 10), vr: 4, life: 0.6, col: '#ffe27a' })
    }
    c.save()
    c.translate(x + jitter, y - (t.ko ? 34 : 0)); c.rotate(t.ko ? a.spin : a.tilt); c.translate(0, t.ko ? 34 : 0)
    c.scale(t.face * (1 - a.sq * 0.9), 1 + a.sq)
    const art = { time, mood, blink: a.blink < 0, move: t.moving * t.face, bob: Math.sin(time * (t.moving ? 17 : 3.4)) * (t.moving ? 2.4 : 1.8), sway: Math.sin(time * 2.2) * 0.04 + (t.moving ? t.moving * t.face * 0.09 : 0) + (mood === 'happy' ? Math.sin(time * 15) * 0.13 : 0), angle: (t.angle * Math.PI) / 180, recoil: a.recoil, swell: a.swell, roll: a.roll, heat: Math.max(a.heat, a.swell * 0.8) }
    drawCart(c, t.id, art)
    c.restore()
    if (a.white > 0.35 || t.frozen > 0) {
      // 受擊閃白、結冰：蓋一塊圓形色塊
      c.save(); c.translate(x, y - 46)
      if (t.frozen > 0) { c.beginPath(); for (let i = 0; i < 9; i += 1) { const an = (i / 9) * TAU; const r = i % 2 ? 56 : 68; c.lineTo(Math.cos(an) * r, Math.sin(an) * r) } c.closePath(); c.fillStyle = 'rgba(170,238,255,.55)'; c.fill(); ink(c, 4, 'rgba(255,255,255,.95)'); c.beginPath(); c.moveTo(-34, -26); c.lineTo(-14, -44); c.moveTo(-34, -10); c.lineTo(-4, -38); ink(c, 5, 'rgba(255,255,255,.8)') } else { c.globalAlpha = 0.65; c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(0, 0, 8, 0, 0, 74); g.addColorStop(0, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 74, 0, TAU); c.fill() }
      c.restore()
    }
    if (!t.ko) {
      // 頭上的血條，白色殘影會慢慢追上
      a.hp += (t.hp - a.hp) * (t.hp > a.hp ? 1 : 1 - Math.exp(-(a.hurt > 0.15 ? 0 : 7) * dt))
      const w = 92
      c.save(); c.translate(x - w / 2, y - 158)
      c.beginPath(); c.roundRect(-4, -4, w + 8, 20, 10); c.fillStyle = TEAM[t.id].line; c.fill()
      c.beginPath(); c.roundRect(0, 0, w, 12, 6); c.clip()
      c.fillStyle = 'rgba(20,8,30,.5)'; c.fillRect(0, 0, w, 12)
      c.fillStyle = '#fff'; c.fillRect(0, 0, (w * a.hp) / RULES.hp, 12)
      const g = c.createLinearGradient(0, 0, 0, 12); const low = t.hp <= 30
      g.addColorStop(0, low ? '#ff9a7a' : TEAM[t.id].light); g.addColorStop(1, low ? '#ff3a3a' : TEAM[t.id].main)
      c.fillStyle = g; c.fillRect(0, 0, (w * t.hp) / RULES.hp, 12)
      c.restore()
    }
    if (t.shieldT > 0) {
      const u = 1 - t.shieldT / RULES.shield
      c.save(); c.translate(x, y - RULES.tankH); const r = RULES.shieldR * (0.8 + 0.2 * easeOut(Math.min(1, u * 4)))
      c.beginPath(); c.arc(0, 0, r + 8, 0, TAU); const g = c.createRadialGradient(0, 0, r * 0.4, 0, 0, r + 8); g.addColorStop(0, 'rgba(255,255,255,.05)'); g.addColorStop(1, t.id ? 'rgba(120,215,255,.75)' : 'rgba(255,170,205,.75)'); c.fillStyle = g; c.globalAlpha = 1 - u * 0.5; c.fill(); ink(c, 7, '#fff')
      c.beginPath(); c.arc(0, 0, r - 8, time * 9, time * 9 + 1.5); ink(c, 6, '#fff'); c.restore()
    }
  }

  function aimGuide(t, sim) {
    if (t.ko || sim.phase !== 'fight') return
    const p = t.charging ? t.power : 45
    const m = muzzle(t)
    const v = speedOf(p) * (t.ammo?.kind === 'mega' ? 0.95 : 1)
    let x = m.x; let y = m.y; let vx = m.dx * v; let vy = m.dy * v
    // 只畫出前段彈道，後半段要靠經驗
    const n = t.charging ? 11 : 5
    for (let i = 0; i < n; i += 1) {
      for (let j = 0; j < 7; j += 1) { vy += RULES.gravity * STEP; vx += sim.wind * STEP; x += vx * STEP; y += vy * STEP }
      const r = 6.5 * (1 - i / (n + 3))
      c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = t.charging ? '#fff' : 'rgba(255,255,255,.75)'; ink(c, 4, t.charging ? INK : 'rgba(58,36,64,.5)'); c.fill()
    }
    if (!t.charging) return
    // 蓄力條：貼在砲車下方
    const bw = 104
    c.save(); c.translate(t.x - bw / 2, t.y + 18)
    c.beginPath(); c.roundRect(-4, -4, bw + 8, 20, 10); c.fillStyle = INK; c.fill()
    c.beginPath(); c.roundRect(0, 0, Math.max(10, (bw * t.power) / 100), 12, 6)
    const g = c.createLinearGradient(0, 0, bw, 0); g.addColorStop(0, '#8ff07a'); g.addColorStop(0.55, '#ffe04a'); g.addColorStop(1, '#ff4a3a'); c.fillStyle = g; c.fill()
    for (const q of [25, 50, 75]) { c.fillStyle = 'rgba(58,36,64,.55)'; c.fillRect((bw * q) / 100 - 1, 0, 2, 12) }
    c.restore()
  }

  function crate(k, sim) {
    const sw = Math.sin(k.t * 1.9) * 0.1
    c.save(); c.translate(k.x, k.y); c.rotate(sw + sim.wind * 0.0012)
    c.save(); c.globalAlpha = 0.35 + Math.sin(time * 5) * 0.1; c.rotate(time * 0.5); star(c, 0, 0, 86, 46, 10); c.fillStyle = '#fff3b0'; c.fill(); c.restore()
    c.beginPath(); c.moveTo(-22, -20); c.lineTo(-30, -62); c.moveTo(22, -20); c.lineTo(30, -62); c.moveTo(0, -24); c.lineTo(0, -62); ink(c, 3)
    c.beginPath(); c.moveTo(-54, -62); c.quadraticCurveTo(-50, -132, 0, -134); c.quadraticCurveTo(50, -132, 54, -62); c.quadraticCurveTo(36, -76, 18, -62); c.quadraticCurveTo(0, -76, -18, -62); c.quadraticCurveTo(-36, -76, -54, -62); c.closePath(); c.fillStyle = '#ff6f7f'; c.fill()
    c.save(); c.clip(); c.fillStyle = '#fff6ea'; c.beginPath(); c.moveTo(0, -136); c.quadraticCurveTo(-26, -110, -18, -56); c.lineTo(18, -56); c.quadraticCurveTo(26, -110, 0, -136); c.fill(); c.restore()
    c.beginPath(); c.moveTo(-54, -62); c.quadraticCurveTo(-50, -132, 0, -134); c.quadraticCurveTo(50, -132, 54, -62); c.quadraticCurveTo(36, -76, 18, -62); c.quadraticCurveTo(0, -76, -18, -62); c.quadraticCurveTo(-36, -76, -54, -62); c.closePath(); ink(c, 5)
    c.beginPath(); c.roundRect(-32, -28, 64, 58, 9); c.fillStyle = '#e8a862'; c.fill(); ink(c, 5)
    c.fillStyle = '#a9673f'; c.fillRect(-29, -25, 58, 9); c.fillRect(-29, 18, 58, 9)
    c.beginPath(); c.arc(0, 1, 21, 0, TAU); c.fillStyle = '#fff8ee'; c.fill(); ink(c, 3.4); c.translate(0, 1); drawIcon(c, k.kind, 13)
    c.restore()
  }

  function frame(sim, dt, alpha, real) {
    time += dt
    // 鏡頭
    if (cam.hold > 0) { cam.hold -= real; if (cam.hold <= 0) cam.focus = null }
    const f = calm ? null : cam.focus
    const k = 1 - Math.exp(-(f ? 11 : 6) * real)
    cam.z += ((f ? f.z : 1.02) - cam.z) * k
    const mx = W / 2 / cam.z
    const my = H / 2 / cam.z
    cam.x += (clamp(f ? f.x : W / 2, mx, W - mx) - cam.x) * k
    cam.y += (clamp(f ? f.y : H / 2, my, H - my) - cam.y) * k
    trauma = Math.max(0, trauma - real * 1.7)
    const amp = trauma * trauma * 15
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.fillStyle = INK; c.fillRect(0, 0, canvas.width, canvas.height)
    const z = scale * cam.z
    c.setTransform(z, 0, 0, z, ox + (W / 2) * scale - cam.x * z + Math.sin(time * 91) * amp * scale, oy + (H / 2) * scale - cam.y * z + Math.cos(time * 77) * amp * scale)

    back.back(c, sim, time, dt)
    // 風中的落葉，方向與速度就是風向
    if (Math.random() < dt * (3 + Math.abs(sim.wind) * 0.09)) add({ k: 'leaf', x: sim.wind < 0 ? rnd(W * 0.2, W + 40) : rnd(-40, W * 0.8), y: rnd(0, 560), vx: sim.wind * 2.6 + rnd(-20, 20), vy: rnd(20, 60), r: rnd(6, 11), vr: rnd(-2, 2), life: 3.2, col: pick(back.leafColors()) })
    if (sim.crate) crate(sim.crate, sim)

    for (const m of sim.marks) reticle(m.x, Math.min(sim.topAt(m.x), sim.water), m.by, 1 - m.wait / m.total, true)
    for (const s of sim.shells) if (s.land && s.kind !== 'meteor') reticle(s.land.x, Math.min(sim.topAt(s.land.x), sim.water), s.owner, clamp(1 - s.land.t / 1.6, 0, 1), s.kind === 'mega')

    sim.tanks.forEach((t) => aimGuide(t, sim))
    sim.tanks.forEach((t, i) => tank(t, sim, dt, anim[i], alpha))

    const alive = new Set()
    for (const s of sim.shells) {
      const x = s.px + (s.x - s.px) * alpha
      const y = s.py + (s.y - s.py) * alpha
      alive.add(s.id)
      let tr = trails.get(s.id)
      if (!tr) trails.set(s.id, (tr = []))
      if (dt > 0) tr.push({ x, y, t: time })
      while (tr.length && time - tr[0].t > 0.24) tr.shift()
      const col = s.kind === 'ice' ? '190,245,255' : TEAM[s.owner].trail
      if (tr.length > 2) {
        for (const [w, tone, al] of [[1.7, col, 0.5], [0.95, '255,244,200', 0.85]]) {
          c.beginPath()
          const L = []; const R = []
          tr.forEach((p, i) => { const q = tr[Math.min(tr.length - 1, i + 1)]; const o = tr[Math.max(0, i - 1)]; const a = Math.atan2(q.y - o.y, q.x - o.x) + Math.PI / 2; const h = (i / tr.length) * s.r * w * 0.6; L.push([p.x + Math.cos(a) * h, p.y + Math.sin(a) * h]); R.push([p.x - Math.cos(a) * h, p.y - Math.sin(a) * h]) })
          ;[...L, ...R.reverse()].forEach(([px, py]) => c.lineTo(px, py)); c.closePath(); c.fillStyle = `rgba(${tone},${al})`; c.fill()
        }
      }
      if (Math.random() < dt * (s.kind === 'normal' ? 34 : 60)) add({ k: s.kind === 'meteor' || s.rally ? 'star' : 'smoke', x: x + rnd(-6, 6), y: y + rnd(-6, 6), vx: rnd(-30, 30), vy: rnd(-30, 30), vr: 5, r: s.r * rnd(0.4, 0.75), life: rnd(0.25, 0.5), col: pick(['#fff', '#ffe27a', TEAM[s.owner].light]) })
      c.save(); c.translate(x, y)
      if (s.rally > 0) { c.globalAlpha = 0.6; star(c, 0, 0, s.r * (1.9 + s.rally * 0.2), s.r * 1.2, 9, time * 10); c.fillStyle = '#ffe27a'; c.fill(); c.globalAlpha = 1 }
      drawShell(c, s, time); c.restore()
      // 飛出畫面上方時，用箭頭標示位置
      if (y < 6) { c.save(); c.translate(x, 30 + Math.sin(time * 12) * 4); c.beginPath(); c.moveTo(0, -15); c.lineTo(15, 11); c.lineTo(-15, 11); c.closePath(); c.fillStyle = TEAM[s.owner].main; c.fill(); ink(c, 4); c.restore() }
    }
    for (const id of trails.keys()) if (!alive.has(id)) trails.delete(id)

    back.front(c, sim, time)
    for (const p of fx) {
      if (p.delay > 0) { p.delay -= dt; continue }
      const drag = Math.exp(-p.drag * dt)
      p.vx *= drag; p.vy = p.vy * drag + p.g * dt
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.t += dt
      if (p.t < p.life) drawFx(p, sim)
    }
    fx = fx.filter((p) => p.t < p.life)

    if (sim.tide && sim.phase === 'fight') { c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 0.16 + Math.sin(time * 5) * 0.08; c.strokeStyle = '#ff4a5e'; c.lineWidth = 26 * scale; c.strokeRect(0, 0, canvas.width, canvas.height); c.globalAlpha = 1 }
    if (flash > 0.01) { c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = Math.min(0.8, flash); c.fillStyle = flashColor; c.fillRect(0, 0, canvas.width, canvas.height); c.globalAlpha = 1; flash *= Math.exp(-12 * real) }
  }

  return {
    event, frame,
    dispose() {},
    reset(sim) { event({ type: 'round' }, sim) },
    resize(w, h, dpr) {
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr)
      scale = Math.min(canvas.width / W, canvas.height / H)
      ox = (canvas.width - W * scale) / 2; oy = (canvas.height - H * scale) / 2
      back.setScale(scale)
    },
    get fxCount() { return fx.length }
  }
}
