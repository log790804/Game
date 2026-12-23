// 賽道：控制點連成封閉曲線，再等距取樣。座標為公尺，x、z 是地面，h 是高度。
// 沿賽道的位置用 (s, d) 表示：s 是從起跑線算起的距離，d 是離中線的距離（右側為正）。
export const SHOULDER = 4 // 路面外的草地寬度，再過去是樹籬

// pts：[x, z, 高度, 半寬]。其餘設施的 at 為整圈的比例（0～1），d 為半寬的比例（-1～1）
export const COURSES = [
  {
    name: '月光蘑菇林', theme: 'forest',
    pts: [[-20, 70, 0, 8], [40, 70, 0, 8], [92, 62, 1, 8], [118, 28, 3, 7.5], [100, -8, 5, 7], [60, -14, 5, 7], [42, -44, 4, 7], [70, -80, 2, 7.5], [40, -112, 1, 7.5], [-14, -104, 0, 8], [-34, -62, 0, 7.5], [-22, -18, 2, 7], [-52, 12, 3, 7], [-88, -14, 2, 7.5], [-124, 6, 1, 8], [-118, 52, 0, 8], [-80, 72, 0, 8]],
    boxes: [0.1, 0.3, 0.52, 0.72, 0.9], leaves: [[0.045, -0.5], [0.17, 0.5], [0.25, -0.4], [0.41, 0.4], [0.48, 0], [0.62, -0.5], [0.79, 0.5], [0.95, 0]],
    pads: [[0.03, 0.5], [0.36, -0.45], [0.67, 0.5], [0.965, -0.5]], ramps: [[0.205, 0], [0.46, 0], [0.845, 0]],
    mud: [[0.125, 0.55], [0.57, -0.5]], stumps: [[0.33, 0], [0.7, -0.1]], snails: [[0.27, 0.6], [0.815, 0.6]]
  },
  {
    name: '水晶遺跡', theme: 'swamp',
    pts: [[0, 84, 0, 8], [54, 84, 0, 8], [98, 66, 1, 7.5], [92, 28, 2, 7], [50, 20, 3, 7], [34, -14, 3, 7], [66, -40, 2, 7], [112, -44, 1, 7.5], [128, -84, 0, 8], [92, -118, 0, 8], [30, -112, 1, 7.5], [-14, -84, 2, 7], [-12, -36, 3, 7], [-22, 14, 4, 7], [-60, 26, 3, 7], [-84, -8, 2, 7], [-118, -10, 1, 7.5], [-134, 34, 0, 8], [-104, 74, 0, 8], [-54, 84, 0, 8]],
    boxes: [0.08, 0.27, 0.45, 0.64, 0.86], leaves: [[0.04, 0.5], [0.15, -0.4], [0.24, 0.3], [0.38, -0.5], [0.5, 0.4], [0.58, 0], [0.74, 0.5], [0.94, -0.4]],
    pads: [[0.06, -0.5], [0.33, 0.45], [0.56, -0.5], [0.92, 0.5]], ramps: [[0.12, 0], [0.42, 0], [0.67, 0]],
    mud: [[0.2, -0.5], [0.4, 0.5], [0.6, 0.5], [0.88, -0.5]], stumps: [[0.48, 0.05], [0.96, 0]], snails: [[0.3, 0.6], [0.7, 0.6]]
  },
  {
    name: '熔岩丘陵', theme: 'sunset',
    pts: [[-10, 60, 0, 8.5], [50, 60, 1, 8.5], [104, 70, 4, 8], [140, 40, 7, 7.5], [128, -4, 8, 7.5], [84, -18, 6, 7.5], [76, -58, 4, 7.5], [108, -90, 2, 8], [84, -124, 1, 8], [28, -120, 0, 8], [2, -84, 2, 7.5], [22, -44, 5, 7], [6, -8, 7, 7], [-36, -10, 7, 7], [-52, -48, 5, 7.5], [-92, -60, 3, 7.5], [-120, -28, 1, 8], [-108, 20, 0, 8], [-72, 54, 0, 8.5]],
    boxes: [0.07, 0.25, 0.44, 0.63, 0.84], leaves: [[0.04, 0], [0.14, 0.5], [0.22, -0.4], [0.37, 0.4], [0.47, -0.5], [0.55, 0.4], [0.7, -0.4], [0.9, 0.4]],
    pads: [[0.02, -0.5], [0.3, 0.5], [0.53, -0.4], [0.76, 0.5]], ramps: [[0.105, 0], [0.4, 0], [0.735, 0], [0.93, 0]],
    mud: [[0.17, 0.5], [0.58, -0.5]], stumps: [[0.2, 0], [0.8, 0]], snails: [[0.27, 0.6], [0.5, 0.6], [0.87, 0.6]]
  }
]

const wrapI = (i, n) => ((i % n) + n) % n

function spline(p0, p1, p2, p3, t) {
  return p0.map((_, k) => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t ** 3))
}

const built = new Map()
export function buildTrack(index) {
  if (!built.has(index)) built.set(index, make(COURSES[index], index))
  return built.get(index)
}

function make(def, index) {
  const m = def.pts.length
  const fine = []
  for (let i = 0; i < m; i += 1) {
    const q = [-1, 0, 1, 2].map((o) => def.pts[wrapI(i + o, m)])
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
    t.x.push(p[0]); t.z.push(p[1]); t.h.push(p[2]); t.w.push(p[3])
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
  const spot = ([at, d]) => { const s = at * len; return { s, d: d * t.w[Math.floor(s / step) % n] } }
  t.boxes = def.boxes.flatMap((at) => [-0.72, -0.24, 0.24, 0.72].map((d) => place(t, ...Object.values(spot([at, d])))))
  t.leaves = def.leaves.flatMap((l) => { const o = spot(l); return [0, 3, 6, 9].map((ds) => place(t, o.s + ds, o.d)) })
  for (const key of ['pads', 'ramps', 'mud', 'stumps', 'snails']) t[key] = def[key].map((l) => { const o = spot(l); return place(t, o.s, o.d) })
  return t
}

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
