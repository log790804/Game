// 砲車、砲彈與圖示的造型。角色沿用共用底層的主角。
import { cel, rgba, stroke } from '@/shared/arcade2d/paint'
import { drawBackHair, drawCollar, drawFrontHair, drawHead, drawScarf, drawTorso, FACES, LOOKS } from '@/shared/arcade2d/looks'

export const INK = '#3a2440'
export const TEAM = [
  { main: '#ff6f9c', light: '#ffb3cb', dark: '#d23a72', line: '#7d1f4b', glow: '#ffd9a0', trail: '255,140,90' },
  { main: '#4aa8ff', light: '#aadcff', dark: '#2a62cf', line: '#17306f', glow: '#c4f3ff', trail: '110,205,255' }
]
const TAU = Math.PI * 2

export function ink(c, w = 4, color = INK) {
  c.lineWidth = w
  c.strokeStyle = color
  c.lineJoin = 'round'
  c.lineCap = 'round'
  c.stroke()
}
const ball = (c, x, y, rx, ry = rx, rot = 0) => { c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, TAU) }

// 駕駛用共用的兩位主角。頭與上半身先畫成圖，之後共用底層換美術時會自動跟著換
const FACE_OF = { idle: 'idle', blink: 'blink', aim: 'charge', hurt: 'hurt', happy: 'happy', ko: 'dizzy' }
const sprites = new Map()
function sprite(key, w, h, ox, oy, draw) {
  let s = sprites.get(key)
  if (!s) {
    const el = document.createElement('canvas')
    el.width = w
    el.height = h
    const x = el.getContext('2d')
    x.lineJoin = 'round'
    x.lineCap = 'round'
    x.translate(ox, oy)
    draw(x)
    sprites.set(key, (s = { el, ox, oy }))
  }
  return s
}
const put = (c, s, k = 1) => c.drawImage(s.el, -s.ox * k, -s.oy * k, s.el.width * k, s.el.height * k)

const HEAD = 0.52
function drawPilot(c, id, { mood, blink, sway, time, move, bob }) {
  c.save()
  c.translate(-19, -46 + bob * 0.4)
  // 圍巾隨移動方向飄
  for (let i = 0; i < 3; i += 1) {
    const s = sprite(`scarf${id}${i}`, 140, 80, 110, 40, (x) => drawScarf(x, id, i))
    c.save()
    c.translate(-10 - i * 21, -14 + i * 2 + Math.sin(time * 7 - i * 1.1) * (2 + i * 2.4))
    c.rotate(0.12 + Math.sin(time * 7 - i) * 0.16 - move * 0.12)
    put(c, s, 0.5)
    c.restore()
  }
  put(c, sprite(`torso${id}`, 160, 160, 80, 80, (x) => { drawTorso(x, id); x.translate(0, -42); drawCollar(x, id) }), 0.55)
  c.translate(2, -56 + bob)
  c.rotate(sway)
  put(c, sprite(`back${id}`, 320, 340, 180, 180, (x) => drawBackHair(x, id)), HEAD)
  put(c, sprite(`head${id}`, 200, 200, 100, 100, (x) => drawHead(x, id)), HEAD)
  const face = FACE_OF[blink && mood === 'idle' ? 'blink' : mood]
  put(c, sprite(`${face}${id}`, 200, 200, 100, 100, (x) => FACES[face](x, LOOKS[id])), HEAD)
  put(c, sprite(`front${id}`, 260, 280, 130, 160, (x) => drawFrontHair(x, id)), HEAD)
  c.restore()
}

const circle = (x, y, r) => `M ${x - r} ${y} a ${r} ${r} 0 1 0 ${r * 2} 0 a ${r} ${r} 0 1 0 ${-r * 2} 0 Z`
const WOOD = '#5a2f2c'
function wheel(c, key, x, y, rot) {
  c.save()
  c.translate(x, y)
  c.rotate(rot)
  put(c, sprite(key, 80, 80, 40, 40, (q) => {
    q.scale(2, 2)
    cel(q, circle(0, 0, 14), { fill: ['#a9683f', '#6f3d2e'], y: [-14, 14], line: WOOD, lw: 2.4 })
    cel(q, circle(0, 0, 9.4), { fill: ['#ffd9a0', '#d08d52'], y: [-10, 10], line: WOOD, lw: 1.6 })
    stroke(q, 'M -9 0 L 9 0 M -4.5 -7.8 L 4.5 7.8 M 4.5 -7.8 L -4.5 7.8', '#8a5238', 2.6)
    cel(q, circle(0, 0, 3.6), { fill: ['#fff0a0', '#ffb52e'], y: [-4, 4], line: '#8a4a12', lw: 1.4 })
  }), 0.5)
  c.restore()
}

// 原點是車輪接地處、面向右方。angle 為弧度
export function drawCart(c, id, a) {
  const T = TEAM[id]
  drawPilot(c, id, a)

  // 砲管
  c.save()
  c.translate(0, -40)
  c.rotate(-a.angle)
  c.translate(-a.recoil * 17, 0)
  c.scale(1 - a.recoil * 0.18 + a.swell * 0.04, 1 + a.recoil * 0.2 + a.swell * 0.18)
  put(c, sprite(`barrel${id}`, 230, 110, 80, 55, (q) => {
    q.scale(2, 2)
    cel(q, 'M -16 -15 Q -30 -12 -30 0 Q -30 12 -16 15 L 36 12 Q 40 19 48 19 Q 58 18 58 14 L 58 -14 Q 58 -18 48 -19 Q 40 -19 36 -12 Z', { fill: [T.light, T.main, T.dark], y: [-18, 18], line: T.line, lw: 2.6, dark: [['M -40 5 Q 20 3 70 7 L 70 30 L -40 30 Z', rgba(T.line, 0.32)]], light: [['M -22 -9 Q 10 -11 34 -9 L 34 -5 Q 8 -7 -22 -4 Z', 'rgba(255,255,255,.75)']] })
    for (const x of [-6, 20]) cel(q, `M ${x} -15 Q ${x + 4} -17 ${x + 8} -15 L ${x + 8} 15 Q ${x + 4} 17 ${x} 15 Z`, { fill: ['#fff0a0', '#ffc23c', '#d9811c'], y: [-16, 16], line: '#8a4a12', lw: 1.8 })
    cel(q, 'M 54 -13 Q 60 0 54 13 Q 49 0 54 -13 Z', { fill: '#3a1a35' })
  }), 0.5)
  if (a.heat > 0) {
    ball(c, 56, 0, 5, 12)
    c.fillStyle = `rgba(255,${(230 - a.heat * 110) | 0},120,${a.heat})`
    c.fill()
  }
  c.restore()

  // 車身
  put(c, sprite(`cart${id}`, 220, 130, 110, 100, (q) => {
    q.scale(2, 2)
    cel(q, 'M -46 -42 Q -4 -35 37 -42 Q 42 -16 26 -7 L -34 -7 Q -51 -15 -46 -42 Z', { fill: ['#f7c380', '#c98149', '#94543a'], y: [-42, -6], line: WOOD, lw: 2.8,
      dark: [['M -60 -20 Q -10 -10 50 -22 L 50 0 L -60 0 Z', 'rgba(90,40,40,.28)']],
      light: [['M -44 -39 Q -4 -32 35 -39 L 35 -35 Q -4 -28 -45 -35 Z', 'rgba(255,240,200,.7)']],
      inner: () => {
        stroke(q, 'M -26 -44 Q -28 -24 -23 -6 M -5 -40 L -5 -6 M 17 -42 Q 19 -24 14 -6', 'rgba(90,40,40,.4)', 1.5)
        cel(q, 'M -52 -31 Q -4 -23 44 -31 L 42 -19 Q -4 -12 -50 -19 Z', { fill: [T.light, T.main, T.dark], y: [-31, -14], line: T.line, lw: 1.2 })
      } })
    star(q, -4, -22, 9.5, 4.6)
    ink(q, 5, '#8a4a12')
    const g = q.createLinearGradient(0, -31, 0, -13)
    g.addColorStop(0, '#fff6c4')
    g.addColorStop(1, '#ffb52e')
    q.fillStyle = g
    q.fill()
  }), 0.5)
  wheel(c, 'wheel', -26, -11, a.roll)
  wheel(c, 'wheel', 20, -11, a.roll)
}

export function star(c, x, y, R, r, n = 5, rot = -Math.PI / 2) {
  c.beginPath()
  for (let i = 0; i < n * 2; i += 1) {
    const a = rot + (i * Math.PI) / n
    const d = i % 2 ? r : R
    c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d)
  }
  c.closePath()
}

const SHELL_FILL = { normal: null, triple: null, mega: '#4a3a5c', ice: '#8fe9ff', drill: '#c9ced9', meteor: null }

// 有表情的砲彈，永遠朝飛行方向瞪眼
export function drawShell(c, s, time) {
  const T = TEAM[s.owner]
  const r = s.r
  c.save()
  c.rotate(Math.atan2(s.vy, s.vx))
  if (s.kind === 'drill') {
    c.beginPath(); c.moveTo(r * 1.9, 0); c.lineTo(0, -r); c.lineTo(-r, -r * 0.8); c.lineTo(-r, r * 0.8); c.lineTo(0, r); c.closePath()
    c.fillStyle = SHELL_FILL.drill; c.fill(); ink(c, 4)
    c.beginPath(); const o = (time * 60) % 9; for (let i = 0; i < 3; i += 1) { const x = i * 9 - o + 6; const h = r * (1 - x / (r * 1.9)); if (x > 0 && h > 0) { c.moveTo(x, -h); c.lineTo(x - 6, h) } } ink(c, 3, '#7b8296')
    c.fillStyle = T.main; c.fillRect(-r, -r * 0.8, 7, r * 1.6)
  } else {
    ball(c, 0, 0, r)
    const g = c.createRadialGradient(-r * 0.2, -r * 0.45, 1, 0, 0, r * 1.1)
    const base = SHELL_FILL[s.kind] ?? (s.kind === 'meteor' ? (s.owner ? '#7ad2ff' : '#ff9a3c') : T.main)
    g.addColorStop(0, '#fff'); g.addColorStop(0.35, base); g.addColorStop(1, s.kind === 'mega' ? '#2a1e38' : T.dark)
    c.fillStyle = g; c.fill(); ink(c, Math.max(3, r * 0.22), s.kind === 'ice' ? '#2f78b8' : s.kind === 'mega' ? '#241530' : T.line)
    if (s.kind === 'ice') { c.beginPath(); for (let i = 0; i < 3; i += 1) { const a = i * Math.PI / 3 + time * 5; c.moveTo(Math.cos(a) * r * 0.6, Math.sin(a) * r * 0.6); c.lineTo(-Math.cos(a) * r * 0.6, -Math.sin(a) * r * 0.6) } ink(c, 2.6, '#fff') } else {
      const e = r / 14
      c.scale(e, e * (s.vx < 0 ? -1 : 1))
      c.fillStyle = '#fff'; ball(c, 5, -4, 3.6, 4.2); c.fill(); ball(c, 5, 5, 3.6, 4.2); c.fill()
      c.fillStyle = INK; ball(c, 6.4, -3.6, 1.8, 2.2); c.fill(); ball(c, 6.4, 5, 1.8, 2.2); c.fill()
      c.beginPath(); c.moveTo(0, -9); c.lineTo(8, -7); c.moveTo(1, 0.4); c.lineTo(8, 0.4); ink(c, 2.2)
    }
  }
  c.restore()
}

// 空投內容的圖示，HUD 與氣球共用
export function drawIcon(c, kind, r) {
  c.save()
  if (kind === 'heal') {
    c.beginPath(); c.moveTo(0, r * 0.8); c.bezierCurveTo(-r * 1.3, -r * 0.1, -r * 0.7, -r, 0, -r * 0.35); c.bezierCurveTo(r * 0.7, -r, r * 1.3, -r * 0.1, 0, r * 0.8); c.closePath(); c.fillStyle = '#ff5b7c'; c.fill(); ink(c, 3)
  } else if (kind === 'triple') {
    for (const [x, y] of [[-r * 0.45, r * 0.35], [r * 0.45, r * 0.35], [0, -r * 0.4]]) { ball(c, x, y, r * 0.42); c.fillStyle = '#ffb52e'; c.fill(); ink(c, 3) }
  } else if (kind === 'mega') {
    ball(c, 0, 1, r * 0.85); c.fillStyle = '#5a486e'; c.fill(); ink(c, 3)
    ball(c, -r * 0.3, -r * 0.25, r * 0.2); c.fillStyle = '#fff'; c.fill()
    c.beginPath(); c.moveTo(r * 0.5, -r * 0.6); c.lineTo(r * 0.85, -r); ink(c, 4); ball(c, r * 0.9, -r, 3); c.fillStyle = '#ff8a3c'; c.fill()
  } else if (kind === 'ice') {
    c.beginPath(); for (let i = 0; i < 3; i += 1) { const a = i * Math.PI / 3 + Math.PI / 6; c.moveTo(Math.cos(a) * r, Math.sin(a) * r); c.lineTo(-Math.cos(a) * r, -Math.sin(a) * r) } ink(c, 7); ink(c, 3.4, '#8fe9ff')
  } else {
    c.rotate(Math.PI / 4)
    c.beginPath(); c.moveTo(r, 0); c.lineTo(-r * 0.2, -r * 0.6); c.lineTo(-r * 0.9, -r * 0.45); c.lineTo(-r * 0.9, r * 0.45); c.lineTo(-r * 0.2, r * 0.6); c.closePath(); c.fillStyle = '#c9ced9'; c.fill(); ink(c, 3)
    c.beginPath(); c.moveTo(r * 0.1, -r * 0.4); c.lineTo(-r * 0.1, r * 0.5); c.moveTo(r * 0.5, -r * 0.2); c.lineTo(r * 0.35, r * 0.28); ink(c, 2.4)
  }
  c.restore()
}
