// 出題：把道具隨機擺進場景，再挑幾件改掉，得到兩張只差幾處的圖。
// 純 JavaScript，沒有畫面相依，座標都是 480 x 224 圖上的像素（左上角為原點）。
import { PROPS } from './data/props.js'
import { SCENES } from './data/scenes.js'

export const PW = 480
export const PH = 224
export const SCENE_KEYS = Object.keys(SCENES)
const ORDER = ['wall', 'hang', 'shelf', 'floor'] // 先畫的在後面
const FILL = ['floor', 'shelf', 'wall', 'hang'] // 先擺大件，吊飾最後找空位

// 每一級可以出現的改法，以及至少要變動多少像素才算公平
const LEVELS = [
  { gone: 3, swap: 3, color: 3, shape: 2, min: 150 },
  { gone: 2, swap: 1, color: 3, shape: 3, flip: 1, min: 110 },
  { gone: 2, color: 2, shape: 3, flip: 2, move: 1, min: 90 },
  { gone: 1, color: 2, shape: 4, flip: 3, move: 2, min: 70 },
  { gone: 1, color: 2, shape: 4, flip: 3, move: 3, min: 60 }
]
const APART = 58 // 兩處不同之間的最短距離，圈起來才不會混在一起

const pick = (rnd, list) => list[Math.floor(rnd() * list.length)]
function shuffle(rnd, list) {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i -= 1) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
  return a
}

// 道具在圖上佔的範圍 [x, y, 寬, 高]
export function boxOf(slot, s) {
  const f = PROPS[s.p].f[s.c][s.v]
  return [slot.x + s.dx + (s.flip ? 1 - f[4] - f[2] : f[4]), slot.y + f[5], f[2], f[3]]
}
const hits = (a, b, m = 1) => a[0] < b[0] + b[2] + m && b[0] < a[0] + a[2] + m && a[1] < b[1] + b[3] + m && b[1] < a[1] + a[3] + m
const inside = (b) => b[0] >= 2 && b[1] >= 0 && b[0] + b[2] <= PW - 2 && b[1] + b[3] <= PH
const union = (a, b) => { const x = Math.min(a[0], b[0]); const y = Math.min(a[1], b[1]); return [x, y, Math.max(a[0] + a[2], b[0] + b[2]) - x, Math.max(a[1] + a[3], b[1] + b[3]) - y] }
const mid = (b) => [b[0] + b[2] / 2, b[1] + b[3] / 2]
export const inBox = (b, x, y, pad = 0) => x >= b[0] - pad && y >= b[1] - pad && x <= b[0] + b[2] + pad && y <= b[1] + b[3] + pad

function furnish(rnd, scene) {
  const items = []
  const slots = scene.slots.map(([kind, x, y]) => ({ kind, x, y }))
  for (const kind of FILL) {
    const used = new Set()
    for (const slot of shuffle(rnd, slots.filter((s) => s.kind === kind))) {
      for (const p of shuffle(rnd, scene.pool[kind])) {
        if (used.has(p)) continue
        const s = { p, c: Math.floor(rnd() * 3), v: Math.floor(rnd() * PROPS[p].n), flip: PROPS[p].flip > 120 && rnd() < 0.35, dx: 0 }
        const box = boxOf(slot, s)
        if (!inside(box) || items.some((o) => hits(o.box, box))) continue
        used.add(p)
        items.push({ slot, s, box })
        break
      }
    }
  }
  return items.sort((a, b) => ORDER.indexOf(a.slot.kind) - ORDER.indexOf(b.slot.kind) || a.slot.y - b.slot.y || a.slot.x - b.slot.x)
}

// 一件道具所有可行的改法；改完也不能碰到旁邊的東西
function changes(rnd, items, i, level, pool) {
  const { slot, s } = items[i]
  const d = PROPS[s.p]
  const out = []
  const free = (t) => { const b = boxOf(slot, t); return inside(b) && !items.some((o, k) => k !== i && hits(o.box, b)) }
  const add = (kind, n, t) => { if (level[kind] && n >= level.min && (!t || free(t))) out.push({ kind, t }) }
  add('gone', d.area, null)
  add('color', d.color, { ...s, c: (s.c + 1 + Math.floor(rnd() * 2)) % 3 })
  for (let v = 0; v < d.n; v += 1) if (v !== s.v) add('shape', d.shape[s.v][v], { ...s, v })
  if (s.v === 0) add('flip', d.flip, { ...s, flip: !s.flip })
  const side = rnd() < 0.5 ? -1 : 1
  for (const k of [side, -side]) { const t = { ...s, dx: k * (9 + Math.floor(rnd() * 4)) }; if (free(t)) { add('move', d.area, t); break } }
  const other = pick(rnd, pool[slot.kind])
  if (other !== s.p && !items.some((o) => o.s.p === other)) add('swap', 999, { p: other, c: Math.floor(rnd() * 3), v: 0, flip: false, dx: 0 })
  return out
}

function weigh(rnd, list, level, count) {
  const w = list.map((o) => level[o.kind] / (1 + (count[o.kind] ?? 0) * 2.5) / list.filter((q) => q.kind === o.kind).length)
  let r = rnd() * w.reduce((a, b) => a + b, 0)
  for (let k = 0; k < list.length; k += 1) { r -= w[k]; if (r <= 0) return list[k] }
  return list[list.length - 1]
}

// 回傳 { key, title, items, diffs }；diffs 每一項的 side 是哪一張圖（0 上／左、1 下／右）被改過
export function createPuzzle(rnd, key, round = 0, count = 9) {
  const scene = SCENES[key]
  const level = LEVELS[Math.min(round, LEVELS.length - 1)]
  for (;;) {
    const items = furnish(rnd, scene)
    const diffs = []
    const used = {}
    for (const i of shuffle(rnd, items.map((_, k) => k))) {
      if (diffs.length === count) break
      const list = changes(rnd, items, i, level, scene.pool)
      if (!list.length) continue
      const { kind, t } = weigh(rnd, list, level, used)
      const box = t ? union(items[i].box, boxOf(items[i].slot, t)) : items[i].box
      const [x, y] = mid(box)
      if (diffs.some((d) => Math.hypot(d.x - x, d.y - y) < APART)) continue
      // 改大的那一件也不能碰到另一處不同改過之後的樣子
      if (diffs.some((d) => hits(d.box, box, 3))) continue
      used[kind] = (used[kind] ?? 0) + 1
      diffs.push({ i, kind, t, side: rnd() < 0.5 ? 0 : 1, box, x, y, by: -1 })
    }
    if (diffs.length === count && items.length >= 16) return { key, title: scene.title, items, diffs, level, version: 0 }
  }
}

// 在原本相同的道具裡挑一件來改，避開 others（其他不同與假的不同）。near 有給就先試離那裡最近的
function alter(rnd, puzzle, level, others, apart, near) {
  const { items } = puzzle
  const far = (i) => { const [x, y] = mid(items[i].box); return Math.hypot(x - near.x, y - near.y) }
  let order = shuffle(rnd, items.map((_, k) => k))
  if (near) order = order.sort((a, b) => far(a) - far(b))
  for (const i of order) {
    const [ax, ay] = mid(items[i].box)
    if (others.some((d) => d.i === i || Math.hypot(d.x - ax, d.y - ay) < apart)) continue
    // 旁邊那一處不同改過之後會變大，也要避開
    const list = changes(rnd, items, i, level, SCENES[puzzle.key].pool).filter(({ t }) => !t || !others.some((d) => hits(d.box, boxOf(items[i].slot, t), 2)))
    if (!list.length) continue
    const { kind, t } = pick(rnd, list)
    const box = t ? union(items[i].box, boxOf(items[i].slot, t)) : items[i].box
    const [x, y] = mid(box)
    return { i, kind, t, side: 1, box, x, y }
  }
  return null
}

// 假的不同：只有被干擾的人看得到；near 是出招的人放大鏡的位置
export const createDecoy = (rnd, puzzle, near = null) => alter(rnd, puzzle, { color: 1, shape: 1, gone: 1, min: 110 }, puzzle.diffs, 44, near)

// 讓第 k 處不同跑到別的道具上；extra 是目前場上假的不同。成功回傳 true
export function moveDiff(rnd, puzzle, k, extra = []) {
  // 自己原本那一件也不能再選，不然等於沒有動
  const d = alter(rnd, puzzle, puzzle.level, [...puzzle.diffs, ...extra], 50, null)
  if (!d) return false
  puzzle.diffs[k] = { ...d, side: rnd() < 0.5 ? 0 : 1, by: -1, gold: puzzle.diffs[k].gold }
  puzzle.version += 1
  return true
}

// 某一張圖實際要畫的東西：[{ slot, s }]，s 為 null 代表不見了
export function pictureOf(puzzle, side, decoy = null) {
  return puzzle.items.map(({ slot, s }, i) => {
    const d = decoy?.i === i ? decoy : puzzle.diffs.find((q) => q.i === i)
    return { slot, s: d && d.side === side ? d.t : s }
  })
}
