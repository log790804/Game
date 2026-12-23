// 槍手的動作：依規則狀態擺出共用紙娃娃的姿勢、表情，並處理飛走的帽子。
import { createAvatar } from '@/shared/arcade2d/avatar'
import { drawGun, drawHat, drawHolster } from './art'

export const SIZE = 1.45
export const STAND_X = 4.3

const REST = { hf: [0.2, -0.08], hb: [-0.16, -0.04], ff: [0.13, -0.52, 0], fb: [-0.12, -0.52, 0], w: 0, rot: 0, sq: 1, hr: 0 }
const POSES = {
  calm: {},
  tip: { hf: [0.3, 0.62], hr: -0.12 },
  tense: { hf: [0.25, -0.17], hb: [-0.26, 0.06], ff: [0.24, -0.52], fb: [-0.24, -0.52], rot: -0.1, sq: 0.93 },
  feint: { hf: [0.12, -0.14], hb: [-0.32, 0.2], ff: [0.32, -0.52], fb: [-0.3, -0.52], rot: -0.3, sq: 0.8 },
  aim: { hf: [0.4, 0.04], hb: [-0.2, 0.0], ff: [0.26, -0.52], fb: [-0.26, -0.52], w: 0.06, rot: -0.08, sq: 0.95 },
  shoot: { hf: [0.52, 0.14], hb: [-0.28, 0.12], ff: [0.34, -0.52], fb: [-0.32, -0.5, -0.3], w: 0.02, rot: -0.06, sq: 1.02 },
  dodge: { hf: [0.36, 0.3], hb: [-0.3, 0.36], ff: [0.24, -0.34, 0.5], fb: [0.02, -0.36, 0.3], w: 0.9, sq: 0.9 },
  recover: { hf: [0.34, -0.2], hb: [-0.34, 0.3], ff: [0.4, -0.52], fb: [-0.3, -0.5, -0.4], w: -0.9, rot: -0.36, sq: 0.78 },
  jam: { hf: [0.34, 0.14], hb: [0.38, 0.02], w: 0.7, hr: -0.14, rot: -0.04 },
  reload: { hf: [0.3, 0.02], hb: [0.34, -0.08], w: 1.1, hr: -0.2, sq: 0.94, ff: [0.24, -0.52], fb: [-0.22, -0.52] },
  clash: { hf: [0.5, 0.12], hb: [0.44, 0.06], ff: [0.36, -0.52], fb: [-0.44, -0.48, -0.5], w: 0, rot: -0.26, sq: 0.9 },
  fly: { hf: [0.42, 0.36], hb: [0.32, 0.44], ff: [0.36, -0.34, 0.6], fb: [0.16, -0.46, 0.3], w: 1.6, rot: 0.5 },
  down: { hf: [-0.1, 0.5], hb: [0.12, 0.46], ff: [0.18, -0.5], fb: [-0.08, -0.52], w: 2.4, rot: 1.45, sq: 0.94 },
  getup: { hf: [0.28, -0.24], hb: [0.2, -0.2], ff: [0.26, -0.36], w: -0.6, sq: 0.76 },
  win: { hf: [0.26, 0.6], hb: [-0.18, 0.1], w: 1.5, sq: 1.02 }
}
const MOOD = { tense: 'charge', feint: 'fight', aim: 'charge', shoot: 'fight', dodge: 'fight', recover: 'hurt', jam: 'hurt', clash: 'charge', fly: 'hurt', down: 'dizzy', getup: 'hurt', win: 'happy' }
const SNAP = { shoot: 70, dodge: 40, feint: 45, fly: 40, recover: 26, clash: 30 }

export function createDuelist(paint, id, ground) {
  const { THREE } = paint
  const order = 100 + id * 45
  const av = createAvatar(paint, id, { order, weapon: false })
  const side = id ? 1 : -1
  av.root.scale.setScalar(SIZE)
  const part = (w, h, draw, o, opts) => paint.layer(w, h, draw, { order: order + o, flash: av.flash, ...opts })

  const gun = part(190, 130, (x) => drawGun(x, id), 45, { ox: 50, oy: 64 })
  gun.scale.setScalar(1.12)
  av.weapon.add(gun)
  av.pivot.add(av.weapon)
  const holster = part(60, 70, drawHolster, 25, { oy: 26 })
  holster.position.set(0.11, -0.12, 0)
  const packed = part(190, 130, (x) => drawGun(x, id), 24.5, { ox: 50, oy: 64 })
  packed.position.set(0.12, -0.02, 0)
  packed.rotation.z = -1.35
  packed.scale.setScalar(0.72)
  av.torso.add(holster, packed)

  const hat = part(290, 180, (x) => drawHat(x, id), 34, { oy: 120 })
  hat.position.set(0.02, 0.27, 0)
  hat.rotation.z = 0.07
  av.skull.add(hat)
  const lost = paint.layer(290, 180, (x) => drawHat(x, id), { order: order + 40, oy: 120 })
  lost.scale.setScalar(SIZE)
  lost.visible = false

  const cur = structuredClone(REST)
  const st = { name: 'calm', since: 0, kick: 0, spin: 0, squash: 0, squashV: 0, flash: 0, back: 0, y: 0, vy: 0, vx: 0, gone: false, jump: 0, trail: 0, hatV: [0, 0, 0] }
  const tip = new THREE.Vector3()

  function choose(sim) {
    const p = sim.duel[id]
    const o = sim.duel[1 - id]
    if (sim.phase === 'over') return p.hp > 0 ? 'win' : 'down'
    if (sim.phase === 'hit') {
      if (p.act === 'hit') return st.y > 0.02 || sim.t < 0.2 ? 'fly' : p.hp > 0 && sim.t > 1.45 ? 'getup' : 'down'
      return o.act === 'hit' && sim.t > 0.6 ? 'win' : 'shoot'
    }
    if (sim.phase === 'intro') return sim.t < (sim.round === 1 ? 1.7 : 0.5) && !st.back ? 'tip' : 'calm'
    if (sim.phase === 'clash') return 'clash'
    if (p.act === 'feint') return p.t < 0.22 ? 'feint' : 'tense'
    if (p.act !== 'idle') return p.act
    if (p.jam > 0) return 'jam'
    if (p.reloading) return 'reload'
    return sim.phase === 'stand' ? 'tense' : 'aim'
  }

  return {
    id, av, lost, st,
    get x() { return av.root.position.x },
    kick(k) { st.kick = k; st.squashV -= 4 * k },
    hit(k, dead) {
      Object.assign(st, { flash: 1, vy: dead ? 10.5 : 6.2 + k, vx: dead ? 11 : 4.4, y: 0.01, squashV: -9, gone: false })
      lost.visible = true
      hat.visible = false
      lost.position.copy(av.root.position).add(tip.set(0, 2.2, 0))
      st.hatV = [side * 2.5, 8.5, side * -9]
    },
    muzzle() { return av.weapon.localToWorld(tip.set(0.6, 0.15, 0)) },
    update(sim, dt, time) {
      const p = sim.duel[id]
      const name = choose(sim)
      if (name !== st.name) {
        if (name === 'win' || (name === 'calm' && st.name === 'win')) st.spin = 14
        st.name = name
        st.since = 0
      }
      st.since += dt
      const T = { ...REST, ...POSES[name] }
      const breathe = Math.sin(time * 3.4 + id) * 0.018
      let mood = MOOD[name] ?? 'idle'
      T.sq += breathe
      T.hf = [T.hf[0], T.hf[1] + breathe * 1.4]

      if (name === 'tense') T.hf[0] += Math.sin(time * 31) * 0.012 * Math.min(1, sim.t / 2) // 手指微微發抖
      if (name === 'jam') { const w = Math.abs(Math.sin(time * 14)); T.hb = [0.3, 0.02 + w * 0.2]; T.w = 0.7 - w * 0.2 }
      if (name === 'reload') T.w = 1.1 + Math.sin(time * 20) * 0.25
      if (name === 'recover') { T.rot += Math.sin(time * 26) * 0.08; T.hb = [-0.34, 0.3 + Math.sin(time * 30) * 0.12] }
      if (name === 'clash') {
        const push = (sim.clash?.push ?? 0) * -side
        T.rot = -0.26 - push * 0.16
        T.hf = [0.5 + Math.sin(time * 70) * 0.015, 0.12 + Math.sin(time * 83) * 0.015]
        if (push < -0.35) mood = 'hurt'
      }
      if (name === 'win') { const s = Math.abs(Math.sin(time * 6)); T.hf = [0.26, 0.56 + s * 0.1]; T.sq += s * 0.07; st.jump += (s * 0.22 - st.jump) * (1 - Math.exp(-20 * dt)) }
      if (mood === 'idle' && Math.sin(time * 1.3 + id * 2) > 0.985) mood = 'blink'

      const k = 1 - Math.exp(-(SNAP[name] ?? 15) * dt)
      for (const key of ['hf', 'hb', 'ff', 'fb']) for (let i = 0; i < 3; i += 1) cur[key][i] = (cur[key][i] ?? 0) + ((T[key][i] ?? 0) - (cur[key][i] ?? 0)) * k
      for (const key of ['w', 'rot', 'sq', 'hr']) cur[key] += (T[key] - cur[key]) * k
      for (let left = dt; left > 1e-6; left -= 1 / 120) {
        const h = Math.min(left, 1 / 120)
        st.squashV += (-st.squash * 420 - st.squashV * 20) * h
        st.squash += st.squashV * h
      }
      st.kick *= Math.exp(-10 * dt)
      st.spin *= Math.exp(-4 * dt)

      // 閃避是後空翻：起跳極快，讓最後一刻才按也來得及離地
      let flipA = 0
      if (name === 'dodge') {
        const t = p.t
        st.jump = 1.15 * (1 - Math.exp(-t * 30)) * (1 - Math.max(0, t - 0.16) * 2.2)
        flipA = Math.PI * 2 * Math.min(1, t / 0.27)
      } else if (name !== 'win') st.jump = Math.max(0, st.jump - dt * 7)

      // 中彈：往後飛、落地彈一下；最後一擊則飛出畫面變成星星
      if (st.y > 0 || st.vy) {
        st.y += st.vy * dt
        st.vy -= 21 * dt
        st.back += st.vx * dt
        if (st.y <= 0) {
          st.y = 0
          if (Math.abs(st.vy) > 3.2) { st.vy *= -0.32; st.vx *= 0.4; st.squashV -= 6 } else { st.vy = 0; st.vx = 0 }
        }
      } else if (['calm', 'tip', 'tense', 'aim'].includes(name) && st.back) {
        st.back = Math.max(0, st.back - dt * 3.4)
        const s = Math.sin(time * 17)
        cur.ff = [s * 0.28, -0.52 + Math.max(0, Math.cos(time * 17)) * 0.16, 0]
        cur.fb = [-s * 0.28, -0.52 + Math.max(0, -Math.cos(time * 17)) * 0.16, 0]
      }
      if (sim.phase === 'intro' && !hat.visible && st.back < 0.3) { hat.visible = true; lost.visible = false; st.squashV -= 3 }

      const lie = Math.max(0, Math.min(1, cur.rot / 1.45)) * (st.y > 0 ? 0 : 0.34)
      av.root.position.set(side * (STAND_X + st.back + st.kick * 0.22), ground + st.y + (st.jump - lie) * SIZE, 0)
      const sq = Math.max(0.6, Math.min(1.4, cur.sq + st.squash))
      av.flip.scale.set(-side / Math.sqrt(sq), sq, 1)
      av.pivot.rotation.z = cur.rot + flipA + st.kick * 0.16 + (st.y > 0.05 && name === 'fly' ? st.since * 9 : 0)
      av.head.rotation.z = -cur.rot * 0.35 + cur.hr + breathe * 0.6 + st.kick * 0.12
      av.body.position.y = (Math.abs(cur.ff[0]) + Math.abs(cur.fb[0])) * -0.05
      const drawn = !['calm', 'tip', 'tense', 'feint', 'fly', 'down', 'getup'].includes(name)
      gun.visible = drawn
      packed.visible = !drawn
      const pose = { ...cur, w: cur.w + st.kick * 0.75 + (name === 'win' ? st.spin * 2 : 0) }
      av.pose(pose, 0)

      st.trail += dt * 5
      const wind = Math.min(1, st.jump + st.y + Math.abs(st.kick) * 0.6 + 0.12)
      av.tails.forEach((j, i) => { j.rotation.z = (1 - wind) * (i ? 0.08 : 0.9) + Math.sin(st.trail - i * 1.1) * (0.1 + wind * 0.1) })
      av.backHair.rotation.z = Math.sin(st.trail * 0.6) * 0.04 - st.kick * 0.2
      hat.position.y = 0.27 + st.kick * 0.12 + (name === 'recover' ? 0.03 : 0)

      if (lost.visible) {
        st.hatV[1] -= 11 * dt
        st.hatV[0] *= Math.exp(-0.9 * dt)
        lost.position.x += st.hatV[0] * dt
        lost.position.y = Math.max(ground - 0.1, lost.position.y + st.hatV[1] * dt)
        if (lost.position.y > ground) lost.rotation.z += st.hatV[2] * dt
        else { lost.rotation.z *= Math.exp(-12 * dt); st.hatV[0] = 0 }
      }
      av.face(mood)
      return name
    },
    reset() {
      Object.assign(st, { back: 0, y: 0, vy: 0, vx: 0, jump: 0, flash: 0, kick: 0, name: 'calm' })
      hat.visible = true
      lost.visible = false
    }
  }
}
