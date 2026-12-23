// 電腦駕駛：看前方彎道選路線，會甩尾、閃障礙、撿道具。電腦車與單人練習對手共用。
import { place, gapS, curveAt, isleAt } from './track.js'

const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a))
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

function bend(t, s, from, to) {
  let sum = 0
  for (let i = 0; i < 6; i += 1) sum += curveAt(t, s + from + ((to - from) * i) / 5)
  return sum / 6
}

// st 保存這位駕駛的狀態；level 0～1 越高越會甩尾、反應越快
export function think(sim, k, level, st) {
  const t = sim.track
  const inp = { x: 0, brake: false, drift: false, driftPress: false, itemPress: false, dashPress: false }
  const v = Math.max(8, k.v)
  const near = bend(t, k.s, 2, 8 + v * 0.45)
  const far = bend(t, k.s, 10, 14 + v * 0.9)
  const w = k.w
  let d = clamp((near + far) * 14 * w, -0.55 * w, 0.55 * w)

  // 順路撿東西
  let bestGap = 30
  for (const list of [sim.boxes, sim.leaves, sim.drops]) {
    if (list === sim.boxes && (k.item || k.roll > 0)) continue
    for (const b of list) {
      if (b.off > 0 || b.s === undefined) continue
      const g = gapS(t, k.s, b.s)
      if (g > 6 && g < bestGap && Math.abs(b.d - k.d) < 1.5 + g * 0.22) { bestGap = g; d = b.d }
    }
  }
  // 閃避障礙：往路寬較多的一側繞
  for (const [list, size] of [[sim.track.stumps, 3.6], [sim.peels, 2.3], [sim.snails, 3], [sim.track.mud, 3.4]]) {
    for (const o of list) {
      const g = gapS(t, k.s, o.s)
      if (g < 0.5 || g > 24 || Math.abs(d - o.d) > size) continue
      const side = o.d > w * 0.25 ? -1 : o.d < -w * 0.25 ? 1 : Math.sign(k.d - o.d) || 1
      d = clamp(o.d + side * size, -w + 1, w - 1)
    }
  }
  // 分隔島：提早選一邊走
  const isle = Math.max(isleAt(t, k.s + 6), isleAt(t, k.s + 22), isleAt(t, k.s + 38))
  if (isle > 0.1 && Math.abs(d) < isle + 2.6) d = (Math.sign(Math.abs(k.d) > 0.5 ? k.d : d) || 1) * (isle + 2.8)
  const wobble = Math.sin(sim.time * 1.3 + k.id * 2) * (1 - level) * 1.6
  const p = place(t, k.s + 6 + v * 0.42, clamp(d + wobble, -w + 1, w - 1))
  const diff = wrapA(Math.atan2(p.z - k.z, p.x - k.x) - k.a)
  inp.x = clamp(diff * 3.6, -1, 1)

  if (k.drift) {
    // 甩過頭或彎道結束就放開
    const done = Math.abs(near) < 0.012 || diff * k.drift < -0.3
    inp.drift = !done
    inp.x = clamp(diff * 3.2 - k.drift * 0.35, -1, 1)
  } else if (!k.air && k.v > 16 && Math.abs(near) > 0.028 && diff * near > 0.002 && level > 0.3) {
    inp.x = Math.sign(near)
    inp.drift = true
  }
  if (k.ramped && k.trickCd <= 0 && k.trick < (level > 0.75 ? 2 : 1) && k.airT > 0.2 && level > 0.5) inp.driftPress = true

  // 道具：拿到後等一小段時間再用
  if (k.item) {
    st.wait = (st.wait ?? 0.4 + (1 - level) * 1.6) - 1 / 120
    const straight = Math.abs(far) < 0.02
    const keep = (k.item === 'mushroom' && !straight) || (k.item === 'bubble' && !sim.beetles.some((b) => b.target === k.id) && st.wait > -4)
    if (st.wait <= 0 && !keep) { inp.itemPress = true; st.wait = undefined }
  }
  // 甲蟲貼上來時小跳閃避；打滑時抓時機回正。等級越高越常成功
  const bug = sim.beetles.find((b) => b.target === k.id && gapS(t, b.s, k.s) > 0 && gapS(t, b.s, k.s) < 4.2)
  if (bug && st.bug !== bug) { st.bug = bug; if (!k.air && !k.drift && sim.rnd() < level * 0.5) inp.driftPress = true }
  if (k.spin > 0.9) st.fix = undefined
  else if (k.spin > 0 && k.spin < 0.3 && st.fix === undefined) { st.fix = sim.rnd() < level * 0.7; if (st.fix) inp.driftPress = true }
  if (k.gauge >= 100 && Math.abs(far) < 0.022) inp.dashPress = true
  return inp
}

export function createBot(id, { level = 0.6 } = {}) {
  const st = {}
  return (sim) => think(sim, sim.karts[id], level, st)
}
