// 暫代角色：單色練習假人，只用來看清楚動作與判定。新畫風定案後整個檔案換掉即可，
// 對外只需要 lookOf / drawCharacter / drawPortrait / anchorOf 四個函式。
import { FIGHTERS } from '../moves.js'

const TAU = Math.PI * 2
const LINE = '#171422'
export const lookOf = (kind, alt) => ({ kind, color: FIGHTERS[kind].color, trim: FIGHTERS[kind].glow, dark: alt ? '#e8ecff' : '#2b2838', wide: kind === 'rock' ? 1.25 : kind === 'wind' ? 0.9 : 1, initial: FIGHTERS[kind].name.slice(-1) })

// 動作資料是以矮個子比例寫的，這裡換算成一般人體比例
const HIP = 1.72
const HAND = 1.32
const spine = (p) => {
  const hip = [p.hip[0], p.hip[1] * HIP]
  const up = [Math.sin(p.lean), -Math.cos(p.lean)]
  return { hip, up, neck: [hip[0] + up[0] * 38, hip[1] + up[1] * 38] }
}

function limb(c, a, b, bone, bend, w, color) {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const d = Math.hypot(dx, dy) || 1
  const h = Math.sqrt(Math.max(0, bone * bone - (d / 2) ** 2)) * bend
  const mx = (a[0] + b[0]) / 2 - (dy / d) * h
  const my = (a[1] + b[1]) / 2 + (dx / d) * h
  for (const [width, style] of [[w + 5, LINE], [w, color]]) {
    c.lineWidth = width
    c.strokeStyle = style
    c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(mx, my); c.lineTo(b[0], b[1]); c.stroke()
  }
}
function ball(c, x, y, r, color) {
  c.beginPath(); c.arc(x, y, r, 0, TAU)
  c.fillStyle = color; c.fill()
  c.lineWidth = 2.5; c.strokeStyle = LINE; c.stroke()
}

export function drawCharacter(c, L, p, { chain = [] } = {}) {
  const { hip, up, neck } = spine(p)
  const w = L.wide
  c.save()
  c.lineCap = c.lineJoin = 'round'
  if (chain.length) for (const [width, style] of [[8, LINE], [4.5, L.trim]]) {
    c.lineWidth = width; c.strokeStyle = style
    c.beginPath(); chain.forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]))); c.stroke()
  }
  if (p.rot) { c.translate(p.hip[0], p.hip[1]); c.rotate(p.rot); c.translate(-p.hip[0], -p.hip[1]) }
  c.scale(p.sx, p.sy)
  const sh = [neck[0] - up[0] * 5, neck[1] - up[1] * 5]
  const arm = (h, far) => {
    const lead = far ? p.hF[0] > p.hN[0] : p.hN[0] >= p.hF[0]
    const q = [h[0], h[1] * HAND]
    limb(c, sh, q, 24, 1, 9 * w, far ? L.dark : L.color)
    ball(c, q[0], q[1], (6.5 + (lead ? p.big : 0) * 3.5) * w, L.trim)
  }
  const leg = (f, far) => {
    const lead = far ? p.fF[0] > p.fN[0] : p.fN[0] >= p.fF[0]
    const q = [f[0], f[1] < -20 ? f[1] * 1.25 : f[1] - 5]
    limb(c, hip, q, 30, -1, 12 * w, far ? L.dark : L.color)
    ball(c, q[0] + 3, q[1], (6.5 + (lead ? p.bigFoot : 0) * 4) * w, L.trim)
  }
  arm(p.hF, true)
  leg(p.fF, true)
  leg(p.fN, false)
  limb(c, hip, neck, 0, 1, 22 * w, L.color)
  c.lineWidth = 6; c.strokeStyle = L.trim
  c.beginPath(); c.moveTo(hip[0] - 11 * w, hip[1] - 4); c.lineTo(hip[0] + 11 * w, hip[1] - 4); c.stroke()
  const hx = neck[0] + up[0] * 15 + p.head[0] * 0.5
  const hy = neck[1] + up[1] * 15 + p.head[1] * 0.5
  ball(c, hx, hy, 14, L.color)
  // 面罩：看得出面向與受傷
  c.save()
  c.translate(hx, hy); c.rotate(p.head[2] + p.lean * 0.35)
  c.fillStyle = ['hurt', 'ko', 'dizzy'].includes(p.face) ? '#ff4a4a' : '#fff'
  c.fillRect(1, -5, 12, 6)
  c.restore()
  arm(p.hN, false)
  c.restore()
}

// 腰帶尾端（本地座標），飄動方向能看出速度
export function anchorOf(L, p) {
  const { hip } = spine(p)
  const x = (hip[0] - 10) * p.sx - p.hip[0]
  const y = (hip[1] - 4) * p.sy - p.hip[1]
  return [p.hip[0] + x * Math.cos(p.rot) - y * Math.sin(p.rot), p.hip[1] + x * Math.sin(p.rot) + y * Math.cos(p.rot)]
}

export function drawPortrait(c, L) {
  c.beginPath(); c.arc(0, -6, 30, 0, TAU)
  c.fillStyle = L.color; c.fill()
  c.lineWidth = 4; c.strokeStyle = LINE; c.stroke()
  c.font = '900 34px "Noto Sans TC","Microsoft JhengHei","PingFang TC",sans-serif'
  c.textAlign = 'center'; c.textBaseline = 'middle'
  c.fillStyle = '#fff'; c.fillText(L.initial, 0, -4)
}
