import { createRandom } from '../../shared/arcade/core.js'

// 賽道：控制點連成封閉曲線，再等距取樣。座標為公尺，x、z 是地面，h 是高度。
// 沿賽道的位置用 (s, d) 表示：s 是從起跑線算起的距離，d 是離中線的距離（右側為正）。
export const SHOULDER = 4 // 路面外的草地寬度，再過去是樹籬

// pts：[x, z, 高度]。jumps 為飛越斷崖的起跳點、isles 為中央分隔島的中心，都用整圈的比例（0～1）表示。
// 其他設施由 layout() 依彎道自動排列；兩段路交叉時，較高的一段會變成橋。
export const COURSES = [
  {
    name: '月光蘑菇林', theme: 'forest',
    pts: [[-60, 190, 0], [40, 190, 0], [150, 186, 1], [232, 160, 3], [262, 96, 5], [226, 44, 6], [160, 44, 5], [112, 88, 3], [58, 122, 2], [0, 104, 2], [-8, 48, 4], [44, 10, 6], [116, -6, 6], [196, -26, 4], [252, -76, 2], [240, -148, 0], [172, -182, 0], [112, -146, 2], [78, -88, 4], [18, -62, 5], [-32, -104, 3], [-66, -168, 1], [-138, -188, 0], [-192, -142, 1], [-160, -82, 3], [-98, -44, 5], [-72, 16, 5], [-104, 72, 3], [-164, 58, 2], [-194, -6, 3], [-244, -48, 4], [-290, -8, 3], [-290, 66, 1], [-250, 128, 0], [-186, 168, 0]],
    jumps: [0.338, 0.947], isles: [0.05, 0.57]
  },
  {
    name: '水晶遺跡', theme: 'swamp',
    pts: [[-40, 170, 0], [50, 172, 0], [140, 166, 1], [200, 132, 2], [196, 78, 3], [138, 58, 3], [84, 92, 3], [20, 108, 2], [-36, 76, 1], [-46, 14, 0], [-14, -44, 0], [50, -66, 1], [120, -52, 2], [186, -70, 3], [218, -126, 2], [180, -180, 1], [108, -184, 0], [54, -138, 0], [-6, -128, 1], [-54, -176, 2], [-124, -188, 3], [-182, -150, 5], [-184, -84, 7], [-138, -34, 9], [-76, 8, 10], [-10, 16, 10], [60, 6, 9], [130, 6, 7], [206, -4, 5], [268, 26, 3], [286, 94, 2], [270, 166, 1], [212, 214, 0], [130, 226, 0], [20, 230, 0], [-90, 232, 0], [-160, 226, 0], [-176, 194, 0], [-134, 172, 0]],
    jumps: [0.64, 0.843], isles: [0.036, 0.918]
  },
  {
    name: '熔岩丘陵', theme: 'sunset',
    pts: [[-20, 180, 0], [70, 180, 1], [160, 184, 4], [238, 158, 7], [258, 92, 9], [206, 50, 10], [140, 72, 10], [76, 96, 10], [22, 60, 11], [10, 0, 12], [30, -62, 11], [92, -92, 9], [160, -76, 7], [226, -92, 5], [250, -152, 2], [196, -196, 0], [118, -186, 0], [50, -160, 0], [-20, -178, 0], [-94, -190, 1], [-150, -152, 2], [-190, -98, 2], [-152, -50, 2], [-80, -42, 2], [-10, -44, 2], [60, -42, 2], [130, -40, 3], [184, -37, 3], [214, -9, 3], [184, 19, 3], [130, 18, 3], [70, 14, 2], [10, 20, 2], [-50, 26, 2], [-110, 12, 1], [-172, 22, 0], [-222, 66, 0], [-222, 130, 0], [-172, 172, 0], [-100, 180, 0]],
    jumps: [0.235, 0.83], isles: [0.03, 0.62]
  }
]

const wrapI = (i, n) => ((i % n) + n) % n

function spline(p0, p1, p2, p3, t) {
  return p0.map((_, k) => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t ** 3))
}

const WIDTH = 8.5
const SCALE = 1.06
const built = new Map()
export function buildTrack(index) {
  if (!built.has(index)) built.set(index, make(COURSES[index], index))
  return built.get(index)
}

function make(def, index) {
  const m = def.pts.length
  const fine = []
  for (let i = 0; i < m; i += 1) {
    const q = [-1, 0, 1, 2].map((o) => def.pts[wrapI(i + o, m)].map((v, c) => (c < 2 ? v * SCALE : v)))
    for (let j = 0; j < 200; j += 1) fine.push(spline(...q, j / 200))
  }
  fine.push(fine[0])
  const acc = [0]
  for (let i = 1; i < fine.length; i += 1) acc.push(acc[i - 1] + Math.hypot(fine[i][0] - fine[i - 1][0], fine[i][1] - fine[i - 1][1]))
  const len = acc.at(-1)
  const n = Math.round(len)
  const step = len / n
  const t = { index, name: def.name, theme: def.theme, len, n, step, x: [], z: [], h: [], w: [], tx: [], tz: [], k: [] }
  for (let i = 0, j = 0; i < n; i += 1) {
    while (acc[j + 1] < i * step) j += 1
    const f = (i * step - acc[j]) / (acc[j + 1] - acc[j])
    const p = fine[j].map((v, c) => v + (fine[j + 1][c] - v) * f)
    t.x.push(p[0]); t.z.push(p[1]); t.h.push(p[2]); t.w.push(WIDTH)
  }
  for (let i = 0; i < n; i += 1) {
    const dx = t.x[(i + 1) % n] - t.x[wrapI(i - 1, n)]
    const dz = t.z[(i + 1) % n] - t.z[wrapI(i - 1, n)]
    const l = Math.hypot(dx, dz)
    t.tx.push(dx / l); t.tz.push(dz / l)
  }
  // 曲率：正值為右彎。取前後 3 公尺平均
  for (let i = 0; i < n; i += 1) {
    const a = wrapI(i - 3, n)
    const b = (i + 3) % n
    t.k.push(Math.asin(Math.max(-1, Math.min(1, t.tx[a] * t.tz[b] - t.tz[a] * t.tx[b]))) / (6 * step))
  }
  shape(t, def)
  layout(t)
  return t
}

const GAP = 26 // 斷崖寬度
const smooth = (v) => { const q = Math.max(0, Math.min(1, v)); return q * q * (3 - 2 * q) }

// 斷崖前把路面往上翹、分隔島附近把路加寬，並找出要架橋的路段
function shape(t, def) {
  const { n, step } = t
  t.gap = new Array(n).fill(0)
  t.isle = new Array(n).fill(0)
  t.bridge = new Array(n).fill(0)
  t.jumps = def.jumps.map((at) => {
    const i0 = Math.round(at * n)
    for (let q = -22; q <= 0; q += 1) t.h[wrapI(i0 + q, n)] += 2.4 * smooth((q + 22) / 22)
    const len = Math.round(GAP / step)
    const from = t.h[i0 % n]
    const to = t.h[(i0 + len) % n]
    for (let q = 1; q < len; q += 1) { t.gap[(i0 + q) % n] = 1; t.h[(i0 + q) % n] = from + (to - from) * (q / len) }
    return { ...place(t, i0 * step), end: (i0 + len) * step }
  })
  t.isles = def.isles.map((at, id) => {
    const mid = Math.round(at * n)
    for (let q = -62; q <= 62; q += 1) {
      const i = wrapI(mid + q, n)
      t.w[i] += 5.5 * smooth((62 - Math.abs(q)) / 26)
      t.isle[i] = 2.4 * Math.sqrt(Math.max(0, Math.min(1, (34 - Math.abs(q)) / 9)))
    }
    return { id, s: mid * step, len: 68 }
  })
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 3) {
      if (Math.min(Math.abs(i - j), n - Math.abs(i - j)) < 60 || t.h[i] < t.h[j] + 4) continue
      if (Math.hypot(t.x[i] - t.x[j], t.z[i] - t.z[j]) > t.w[i] + t.w[j] + 14) continue
      for (let q = -6; q <= 6; q += 1) t.bridge[wrapI(i + q, n)] = 1
      break
    }
  }
}

export const inGap = (t, s) => t.gap[Math.floor(wrapI(s, t.len) / t.step) % t.n] === 1
export const isleAt = (t, s) => t.isle[Math.floor(wrapI(s, t.len) / t.step) % t.n]
// 掉在斷崖中的東西改放到起跳點前
export function solid(t, s) {
  let q = s
  while (inGap(t, q)) q -= 2
  return q === s ? s : q - 2
}

// 依固定節奏排設施：彎道內側放葉子，直線放加速板與跳台
const ORDER = ['boxes', 'leaves', 'pads', 'snails', 'leaves', 'ramps', 'leaves', 'boxes', 'stumps', 'leaves', 'pads', 'mud', 'leaves', 'ramps']
function layout(t) {
  const rnd = createRandom(31 + t.index)
  for (const key of ['boxes', 'leaves', 'pads', 'ramps', 'mud', 'stumps', 'snails']) t[key] = []
  const near = (list, s, a, b) => list.some((o) => { const g = gapS(t, o.s, s); return g > -a && g < b })
  const bend = (s, from, to) => { let m = 0; for (let q = from; q <= to; q += 4) m = Math.max(m, Math.abs(curveAt(t, s + q))); return m }
  const row = (s, ds) => ds.forEach((d) => t.boxes.push(place(t, s, d)))
  let s = 40
  for (let q = 0; s < t.len - 34; q += 1) {
    const key = ORDER[q % ORDER.length]
    const ok = (at) => !near(t.jumps, at, 40, 78) && !near(t.isles, at, 58, 58)
      && (key !== 'ramps' || bend(at, -8, 44) < 1 / 70) && (key !== 'pads' || bend(at, -4, 24) < 1 / 60) && (key !== 'stumps' || bend(at, -20, 12) < 1 / 40)
    let at = s
    while (at < s + 90 && !ok(at)) at += 3
    if (at > t.len - 34) break
    if (!ok(at)) { s += 24; continue }
    const w = t.w[Math.floor(at / t.step)]
    const side = Math.abs(curveAt(t, at)) > 0.008 ? Math.sign(curveAt(t, at)) : rnd() < 0.5 ? -1 : 1
    if (key === 'boxes') row(at, [-0.72, -0.24, 0.24, 0.72].map((d) => d * w))
    else if (key === 'leaves') for (let j = 0; j < 5; j += 1) t.leaves.push(place(t, at + j * 3.4, side * 0.5 * w))
    else t[key].push(place(t, at, { pads: side * 0.5, ramps: 0, mud: -side * 0.5, stumps: side * 0.08, snails: 0.6 }[key] * w))
    s = at + (key === 'ramps' ? 58 : 36)
  }
  // 分隔島：左線是加速板，右線是道具箱
  for (const o of t.isles) {
    const lane = (d) => { const w = t.w[Math.floor(o.s / t.step)]; return Math.sign(d) * (2.4 + (w - 2.4) * Math.abs(d)) }
    const flip = o.id % 2 ? -1 : 1
    for (const ds of [-18, 14]) t.pads.push(place(t, o.s + ds, lane(-0.5 * flip)))
    row(o.s - 4, [0.28, 0.72].map((d) => lane(d * flip)))
    for (let j = 0; j < 4; j += 1) t.leaves.push(place(t, o.s + 8 + j * 3.4, lane(0.5 * flip)))
  }
  // 斷崖上空的一串葉子，沿著飛行弧線排列
  for (const o of t.jumps) {
    for (const f of [0.26, 0.38, 0.5, 0.62, 0.74]) {
      const at = place(t, o.s + 33 * FLY * f)
      const end = place(t, o.s + 33 * FLY).y
      t.leaves.push({ ...at, y: o.y + (end - o.y) * f + (AIR_G * FLY * FLY * f * (1 - f)) / 2, sky: true })
    }
  }
}
// 大跳躍的滯空秒數與飛行時的重力
export const FLY = 1.75
export const AIR_G = 19

// (s, d) → 世界座標
export function place(t, s, d = 0) {
  const u = wrapI(s / t.step, t.n)
  const i = Math.floor(u)
  const j = (i + 1) % t.n
  const f = u - i
  const mix = (a) => a[i] + (a[j] - a[i]) * f
  const tx = mix(t.tx)
  const tz = mix(t.tz)
  return { s: u * t.step, d, x: mix(t.x) - tz * d, z: mix(t.z) + tx * d, y: mix(t.h), a: Math.atan2(tz, tx) }
}

// 世界座標 → (s, d)。只在上一個位置附近找，所以不能抄近路跳過賽道
export function locate(t, x, z, near, out = {}) {
  let best = Infinity
  let bi = near
  for (let o = -5; o <= 5; o += 1) {
    const i = wrapI(near + o, t.n)
    const q = (x - t.x[i]) ** 2 + (z - t.z[i]) ** 2
    if (q < best) { best = q; bi = i }
  }
  const dx = x - t.x[bi]
  const dz = z - t.z[bi]
  const along = Math.max(-t.step, Math.min(t.step, dx * t.tx[bi] + dz * t.tz[bi]))
  const j = wrapI(bi + Math.sign(along), t.n)
  const f = Math.abs(along) / t.step
  out.i = bi
  out.s = wrapI(bi * t.step + along, t.len)
  out.d = -dx * t.tz[bi] + dz * t.tx[bi]
  out.y = t.h[bi] + (t.h[j] - t.h[bi]) * f
  out.w = t.w[bi]
  return out
}

// 兩點沿賽道的距離差（最短方向，正值代表 b 在前方）
export function gapS(t, a, b) {
  const g = wrapI(b - a, t.len)
  return g > t.len / 2 ? g - t.len : g
}
export const curveAt = (t, s) => t.k[Math.floor(wrapI(s, t.len) / t.step) % t.n]
