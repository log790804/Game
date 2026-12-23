// 投籃對決的角色動作：依模擬狀態擺出共用紙娃娃的姿勢與表情。
import { createAvatar } from '@/shared/arcade2d/avatar'
import { cel } from '@/shared/arcade2d/paint'

const HIP = 0.62 // 紙娃娃腰部高度，手腳位置都相對於這裡
const REST = { hf: [0.24, -0.04], hb: [0.2, 0.02], ff: [0.13, -0.52, 0], fb: [-0.12, -0.52, 0], w: 0, rot: 0, sq: 1, hr: 0 }
const clamp01 = (v) => Math.max(0, Math.min(1, v))

export function createPlayer(paint, id) {
  const { THREE } = paint
  const base = 100 + id * 45
  const av = createAvatar(paint, id, { order: base, weapon: false })
  const { root, flip, pivot, body, head, tails, backHair, frontHair, flash } = av
  const stars = Array.from({ length: 4 }, () => {
    const m = paint.layer(60, 60, (x) => {
      let d = ''
      for (let i = 0; i < 10; i += 1) { const a = (i * Math.PI) / 5 - 1.571; const r = i % 2 ? 11 : 24; d += `${i ? 'L' : 'M'} ${Math.cos(a) * r} ${Math.sin(a) * r} ` }
      cel(x, `${d}Z`, { fill: ['#fff6a8', '#ffc02e'], y: [-20, 20], line: '#a8621a', lw: 3 })
    }, { order: 200 })
    root.add(m)
    return m
  })

  const cur = JSON.parse(JSON.stringify(REST))
  let squash = 0
  let squashV = 0
  let run = 0
  let trail = 0
  let turn = id ? -1 : 1
  let flashA = 0
  let joy = 0
  let gloom = 0
  let dribble = 0
  const hand = new THREE.Vector3()

  return {
    root,
    front: base + 47, // 拿在手上的球畫在這一層
    impulse(v) { squashV += v },
    flash() { flashA = 1 },
    cheer(s) { joy = s },
    sulk(s) { gloom = s },
    // 運球：0 在手上、1 在地板
    get bounce() { return Math.abs(Math.sin(dribble)) },
    hand() { return av.handF.getWorldPosition(hand) },
    update(p, sim, dt, time, alpha) {
      const x = p.px + (p.x - p.px) * alpha
      const y = p.py + (p.y - p.py) * alpha
      root.position.set(x, y, 0)
      const held = sim.ball.holder === id
      const T = { ...REST }
      const speed = Math.abs(p.vx)
      const breathe = Math.sin(time * 3.6 + id * 2) * 0.018
      let snap = 20
      let roll = 0
      let mood = 'idle'
      dribble += dt * (6.6 + speed * 0.55)

      if (p.ground && speed > 0.7) {
        run += speed * dt * 1.8
        const back = p.vx * p.face < 0 ? -1 : 1
        const s = Math.sin(run) * back
        const c = Math.cos(run)
        T.ff = [s * 0.32, -0.52 + Math.max(0, c) * 0.21, s < 0 ? s * 0.9 : s * 0.3]
        T.fb = [-s * 0.32, -0.52 + Math.max(0, -c) * 0.21, s > 0 ? -s * 0.9 : -s * 0.3]
        T.hf = [0.18 - s * 0.24, 0.02 + Math.abs(s) * 0.06]
        T.hb = [0.08 + s * 0.28, 0.02]
        T.rot = -0.17 * back
        T.sq = 1 + Math.abs(c) * 0.05 - 0.02
        snap = 30
      } else if (p.ground) {
        T.hf = [0.24, -0.04 + breathe * 1.5]
        T.hb = [0.2, 0.02 + breathe * 1.5]
        T.sq = 1 + breathe
        // 防守者張開雙手
        if (sim.ball.holder === 1 - id && sim.phase === 'play') Object.assign(T, { hf: [0.38, 0.28 + breathe * 3], hb: [-0.26, 0.24 - breathe * 3], ff: [0.24, -0.52], fb: [-0.24, -0.52], sq: 0.92 + breathe })
      } else {
        const up = p.vy > 0
        T.ff = up ? [0.2, -0.36, 0.25] : [0.16, -0.54, -0.2]
        T.fb = up ? [-0.18, -0.55, -0.55] : [-0.14, -0.46, -0.5]
        T.hf = up ? [0.28, 0.3] : [0.34, 0.4]
        T.hb = up ? [-0.16, 0.1] : [-0.24, 0.42]
        T.sq = 1 + Math.min(0.12, Math.abs(p.vy) * 0.012)
        T.rot = -0.08
      }
      if (held && p.state === 'free' && p.ground) {
        T.hf = [0.42, 0.06 - this.bounce * 0.2]
        snap = 34
      } else if (held && p.state === 'free') Object.assign(T, { hf: [0.32, 0.42], hb: [0.3, 0.34] })

      if (p.state === 'charge') {
        const k = clamp01(p.charge / 0.45)
        Object.assign(T, { hf: [0.34 - k * 0.12, 0.3 + k * 0.92], hb: [0.3 - k * 0.2, 0.24 + k * 0.84], rot: 0.08 * k, hr: 0.16 * k })
        if (p.ground) Object.assign(T, { ff: [0.2, -0.52, 0], fb: [-0.2, -0.52, 0], sq: 0.86 + k * 0.12 })
        mood = 'charge'
        snap = 30
      } else if (p.state === 'dash') {
        Object.assign(T, held
          ? { hf: [0.5, -0.2], hb: [-0.36, 0.1], ff: [0.42, -0.5, 0.2], fb: [-0.5, -0.42, -0.9], rot: -0.5, sq: 0.9 }
          : { hf: [0.52, 0.2], hb: [-0.4, 0.06], ff: [0.4, -0.46, 0.3], fb: [-0.52, -0.42, -0.9], rot: -0.46, sq: 0.94 })
        mood = 'fight'
        snap = 48
      } else if (p.state === 'steal') {
        const go = p.t > 0.05 && p.t < 0.24
        Object.assign(T, go ? { hf: [0.72, -0.02], hb: [-0.34, 0.16], ff: [0.42, -0.52, 0.1], fb: [-0.42, -0.48, -0.5], rot: -0.32, sq: 0.94 } : { hf: [0.2, 0.06], hb: [-0.2, 0.02], ff: [0.28, -0.52], fb: [-0.28, -0.52], rot: -0.12, sq: 0.88 })
        mood = 'fight'
        snap = go ? 60 : 16
      } else if (p.state === 'block') {
        const go = p.t < 0.3
        Object.assign(T, go ? { hf: [0.3, 1.24], hb: [-0.3, 0.44], ff: [0.16, -0.42, 0.2], fb: [-0.26, -0.5, -0.6], rot: 0.02, sq: 1.12, hr: 0.2 } : { hf: [0.62, 0.36], hb: [-0.3, 0.2], rot: -0.18 })
        mood = 'fight'
        snap = 52
      } else if (p.state === 'dunk') {
        const k = clamp01(p.t / p.dunkTime)
        Object.assign(T, k < 0.86
          ? { hf: [0.02, 1.26], hb: [-0.36, 0.5], ff: [0.3, -0.3, 0.6], fb: [-0.3, -0.36, -1], rot: 0.16, sq: 1.1, hr: 0.12 }
          : { hf: [0.62, 0.9], hb: [-0.36, 0.3], ff: [0.24, -0.4], fb: [-0.24, -0.44, -0.5], rot: -0.2, sq: 1.06 })
        mood = 'fight'
        snap = 46
        if (p.big2 && !sim.clash) roll = -Math.PI * 2 * clamp01((k - 0.05) * 1.3)
      } else if (p.state === 'super') {
        Object.assign(T, p.t < 0.2 ? { hf: [0.3, 1], hb: [-0.24, 0.9], sq: 1.16 } : { hf: [0.4, -0.3], hb: [0.3, -0.26], ff: [0.3, -0.5], fb: [-0.3, -0.5], sq: 0.72, rot: -0.2 })
        mood = 'fight'
        snap = 50
      } else if (p.state === 'stun') {
        const s = Math.sin(time * 9)
        Object.assign(T, p.ground
          ? { rot: 0.24 + s * 0.12, hr: s * 0.2, hf: [0.26 + s * 0.06, 0.18], hb: [-0.26, 0.2 - s * 0.06], ff: [0.28, -0.5, 0.3], fb: [-0.16, -0.52], sq: 0.92 }
          : { rot: 0.62, hf: [0.4, 0.42], hb: [0.26, 0.5], ff: [0.36, -0.36, 0.6], fb: [0.12, -0.5, 0.3] })
        mood = p.stunFor > 0.6 ? 'dizzy' : 'hurt'
        snap = 34
      } else if (p.t < 0) {
        // 出手後手腕下壓的收尾
        Object.assign(T, { hf: [0.44, 1], hb: [0.16, 0.6], rot: -0.06, hr: 0.1 })
      }
      if (sim.clash && (p.state === 'dunk' || p.state === 'block')) {
        const s = Math.sin(time * 70) * 0.03
        Object.assign(T, { hf: [0.34 + s, 1.12 + s], hb: [-0.3, 0.36 + s] })
        root.position.x += s * 0.8
        mood = 'charge'
      }

      joy = Math.max(0, joy - dt)
      gloom = Math.max(0, gloom - dt)
      const won = sim.phase === 'over' && sim.winner === id
      const lost = sim.phase === 'over' && sim.winner === 1 - id
      if (won || (joy > 0 && p.ground && p.state === 'free')) {
        const s = Math.abs(Math.sin(time * 7))
        Object.assign(T, { hf: [0.26, 0.78 + s * 0.1], hb: [-0.22, 0.7 + s * 0.1], sq: 0.95 + s * 0.12, rot: 0, hr: 0.08 })
        if (s > 0.4) { T.ff = [0.16, -0.4, 0.2]; T.fb = [-0.2, -0.44, -0.5] }
        root.position.y += s * 0.3
        mood = 'happy'
      } else if (lost || (gloom > 0 && p.ground && p.state === 'free')) {
        Object.assign(T, { hf: [0.12, -0.2], hb: [-0.02, -0.2], rot: -0.16, hr: -0.24, sq: 0.94 })
        mood = 'hurt'
      }

      const k = 1 - Math.exp(-snap * dt)
      for (const key of ['hf', 'hb', 'ff', 'fb']) for (let i = 0; i < 3; i += 1) cur[key][i] = (cur[key][i] ?? 0) + ((T[key][i] ?? 0) - (cur[key][i] ?? 0)) * k
      for (const key of ['rot', 'sq', 'hr']) cur[key] += (T[key] - cur[key]) * k
      for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 1 / 120) {
        const h = Math.min(left, 1 / 120)
        squashV += (-squash * 420 - squashV * 20) * h
        squash += squashV * h
      }
      const sq = Math.max(0.62, Math.min(1.4, cur.sq + squash))
      turn += (p.face - turn) * (1 - Math.exp(-34 * dt))
      flip.scale.set((Math.abs(turn) < 0.22 ? 0.22 * (Math.sign(turn) || 1) : turn) / Math.sqrt(sq), sq, 1)
      pivot.position.y = HIP
      pivot.rotation.z = cur.rot + roll
      head.rotation.z = -cur.rot * 0.45 + cur.hr + breathe * 0.5
      body.position.y = p.ground ? (Math.abs(cur.ff[0]) + Math.abs(cur.fb[0])) * -0.05 : 0

      const wind = clamp01((speed + Math.abs(p.vy) * 0.5) / 8)
      trail += dt * (4 + wind * 14)
      tails.forEach((j, i) => { j.rotation.z = (1 - wind) * (i ? 0.08 : 1.05) + (i ? 0 : -p.vy * 0.03 * wind) + Math.sin(trail - i * 1.1) * (0.07 + wind * 0.13) })
      backHair.rotation.z = -wind * 0.28 + Math.sin(trail * 0.6) * (0.03 + wind * 0.05) + Math.max(-0.3, Math.min(0.3, p.vy * 0.016))
      frontHair.rotation.z = Math.sin(trail * 0.6 + 1) * 0.012
      av.pose(cur, 0)
      if (mood === 'idle' && Math.sin(time * 1.3 + id * 2) > 0.985) mood = 'blink'
      av.face(mood)

      stars.forEach((s, i) => {
        s.visible = p.state === 'stun' && p.stunFor > 0.6
        const a = time * 5 + i * 1.571
        s.position.set(Math.cos(a) * 0.55, 1.95 + Math.sin(a) * 0.13, 0)
        s.renderOrder = Math.sin(a) > 0 ? base - 1 : 200
      })
      flashA = Math.max(0, flashA - dt * 6)
      const v = flash.value
      if (flashA > 0) v.set(1, 1, 1, flashA * 0.9)
      else if (p.gauge >= 100) v.set(1, 0.9, 0.5, 0.12 + 0.12 * Math.sin(time * 9))
      else v.w = 0
    }
  }
}
