// 平台爭霸的角色動作：依模擬狀態擺出紙娃娃的姿勢、表情與武器軌跡。
import { createAvatar } from '@/shared/arcade2d/avatar'
import { cel, rgba, stroke } from '@/shared/arcade2d/paint'
import { LOOKS } from '@/shared/arcade2d/looks'
import { MOVES, SUPER } from '../sim'

const REST = { hf: [0.22, -0.06], hb: [0.24, 0.02], ff: [0.12, -0.52, 0], fb: [-0.11, -0.52, 0], w: 0.75, rot: 0, sq: 1, hx: 0, hr: 0 }
// 每一招：[預備, 命中]
const ATTACK = {
  jab1: [{ hf: [-0.12, 0.3], w: 2.5, rot: 0.12, sq: 0.95 }, { hf: [0.44, 0.06], hb: [-0.14, 0.02], ff: [0.34, -0.52], fb: [-0.3, -0.48, -0.4], w: -0.35, rot: -0.16, sq: 1.04 }],
  jab2: [{ hf: [0.12, -0.18], w: -1.5, rot: -0.12, sq: 0.94 }, { hf: [0.46, 0.34], hb: [-0.16, 0.06], ff: [0.36, -0.52], fb: [-0.3, -0.48, -0.4], w: 0.75, rot: 0.1, sq: 1.05 }],
  jab3: [{ hf: [-0.28, 0.16], hb: [0.32, 0.18], w: 0.05, rot: 0.2, sq: 0.86 }, { hf: [0.62, 0.14], hb: [-0.3, 0.1], ff: [0.44, -0.52], fb: [-0.42, -0.44, -0.6], w: 0, rot: -0.3, sq: 1.08 }],
  upper: [{ hf: [0.2, -0.3], w: -1.7, rot: -0.24, sq: 0.74 }, { hf: [0.34, 0.66], hb: [-0.24, -0.06], ff: [0.22, -0.42], fb: [-0.2, -0.58, -0.4], w: 1.55, rot: 0.16, sq: 1.2 }],
  wave: [{ hf: [0.02, 0.72], hb: [0.0, 0.66], w: 1.9, rot: 0.2, sq: 1.12 }, { hf: [0.44, -0.24], hb: [0.38, -0.16], ff: [0.36, -0.52], fb: [-0.3, -0.5, -0.3], w: -0.7, rot: -0.34, sq: 0.8 }],
  smash: [{ hf: [-0.22, 0.46], hb: [-0.14, 0.4], w: 2.7, rot: 0.24, sq: 0.88 }, { hf: [0.6, 0.02], hb: [0.5, 0.0], ff: [0.46, -0.52], fb: [-0.44, -0.46, -0.55], w: -0.55, rot: -0.34, sq: 1.1 }],
  spin: [{ w: 0 }, { hf: [0.5, 0.08], hb: [-0.42, 0.08], ff: [0.2, -0.46], fb: [-0.2, -0.46, -0.3], w: 0 }],
  spike: [{ hf: [0.2, 0.5], w: 1.2, ff: [0.18, -0.3], fb: [0, -0.28] }, { hf: [0.12, -0.2], hb: [0.04, -0.14], ff: [0.2, -0.32, 0.4], fb: [-0.24, -0.3, -0.4], w: -1.57, sq: 1.14 }]
}

export function createFighterModel(paint, id) {
  const { THREE } = paint
  const look = LOOKS[id]
  const av = createAvatar(paint, id, { order: 100 + id * 45 })
  const { root, flip, pivot, body, head, tails, backHair, frontHair, flash, weapon } = av

  // 傷痕
  const mark = (w, h, draw, x, y, at) => {
    const m = paint.layer(w, h, draw, { order: 133 + id * 45, flash })
    m.position.set(x / 200, -y / 200, 0)
    av.skull.add(m)
    return [at, m]
  }
  const marks = [
    mark(50, 40, (x) => { for (const a of [0.6, -0.6]) { x.save(); x.rotate(a); cel(x, 'M -16 -5 h 32 v 10 h -32 Z', { fill: '#fff3dc', line: '#b98a6a', lw: 1.8 }); x.restore() } }, -26, 30, 45),
    mark(150, 60, (x) => { cel(x, 'M -66 0 Q 0 -26 64 -6 L 65 10 Q 0 -10 -64 16 Z', { fill: ['#fff', '#e3dcea'], y: [-16, 14], line: '#8d7f9a', lw: 2.4 }); stroke(x, 'M -40 -10 L -34 8 M 6 -16 L 10 -2 M 40 -12 L 40 2', '#b9adc6', 2) }, 2, -26, 90),
    mark(50, 40, (x) => { x.fillStyle = rgba('#a24a9a', 0.5); x.beginPath(); x.ellipse(0, 0, 15, 10, 0.2, 0, 7); x.fill(); stroke(x, 'M -8 -4 L 6 4 M -2 -7 L 9 0', rgba('#7a2f6a', 0.7), 2) }, 46, 30, 135)
  ]

  // 防禦罩與暈眩星星
  const shield = paint.layer(420, 420, (x) => {
    const g = x.createRadialGradient(-40, -50, 20, 0, 0, 200)
    g.addColorStop(0, 'rgba(255,255,255,.12)'); g.addColorStop(0.7, rgba(look.glow, 0.3)); g.addColorStop(0.93, rgba(look.glow, 0.95)); g.addColorStop(1, 'rgba(255,255,255,0)')
    x.fillStyle = g
    x.beginPath(); x.arc(0, 0, 200, 0, 7); x.fill()
    x.save(); x.beginPath(); x.arc(0, 0, 186, 0, 7); x.clip()
    for (let a = -5; a < 6; a += 1) for (let b = -5; b < 6; b += 1) {
      const cx = a * 62 + (b % 2) * 31
      const cy = b * 54
      let d = ''
      for (let k = 0; k < 6; k += 1) d += `${k ? 'L' : 'M'} ${cx + Math.sin(k * 1.047) * 33} ${cy + Math.cos(k * 1.047) * 33} `
      stroke(x, `${d}Z`, 'rgba(255,255,255,.35)', 2)
    }
    x.restore()
    x.fillStyle = 'rgba(255,255,255,.8)'
    x.beginPath(); x.ellipse(-92, -118, 44, 18, -0.7, 0, 7); x.fill()
  }, { order: 198, res: 1, add: 0.35 })
  shield.position.y = 0.88
  root.add(shield)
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
  cur.x = 0
  let flashA = 0
  let squash = 0
  let squashV = 0
  let spinA = 0
  let runPhase = 0
  let trailA = 0
  let snapHead = 0
  let snapV = 0
  let hurtT = 0
  let shieldFlash = 0
  let turn = id ? -1 : 1
  let spinY = 0
  const tip = new THREE.Vector3()

  return {
    root,
    avatar: av,
    hit(k, source) {
      flashA = 1
      hurtT = 0.28 + k * 0.3
      squashV -= 5 + k * 8
      snapV = source === 'spike' ? -14 : source === 'upper' ? 30 : 15 + k * 16
    },
    impulse(v) { squashV += v },
    guardFlash() { shieldFlash = 1 },
    update(f, dt, time, alpha, { win = false, frozen = false } = {}) {
      const x = f.px + (f.x - f.px) * alpha
      const y = f.py + (f.y - f.py) * alpha
      const jitter = frozen && f.state === 'hitstun' ? Math.sin(time * 190) * 0.09 : 0
      root.position.set(x + jitter, y, 0)
      root.visible = !f.out && f.respawn <= 0 && !(f.invul > 0 && Math.sin(time * 34) > 0.35)
      if (f.out || f.respawn > 0) return

      const T = { ...REST }
      const tired = Math.max(0, Math.min(1, (f.damage - 80) / 60))
      const breathe = Math.sin(time * (3.4 + tired * 4) + id) * (0.018 + tired * 0.02)
      const speed = Math.abs(f.vx)
      const m = MOVES[f.move]
      let snap = 18
      let spin = 0
      let mood = 'idle'
      spinY = f.state === 'attack' && f.move === 'spin' ? spinY : 0

      if (f.state === 'free' || f.state === 'land') {
        if (f.ground) {
          if (speed > 0.8) {
            runPhase += speed * dt * 1.75
            const s = Math.sin(runPhase)
            const c = Math.cos(runPhase)
            T.ff = [s * 0.3, -0.52 + Math.max(0, c) * 0.2, s < 0 ? s * 0.9 : s * 0.3]
            T.fb = [-s * 0.3, -0.52 + Math.max(0, -c) * 0.2, s > 0 ? -s * 0.9 : -s * 0.3]
            T.hf = [0.16 - s * 0.12, -0.02 + Math.abs(s) * 0.04]
            T.hb = [0.06 + s * 0.26, 0.0]
            T.w = 0.55 - s * 0.12
            T.rot = -0.15
            T.sq = 1 + Math.abs(c) * 0.05 - 0.02
            snap = 30
          } else {
            T.hf = [0.22, -0.06 + breathe * 1.5 - tired * 0.06]
            T.hb = [0.24, 0.02 + breathe * 1.5 - tired * 0.1]
            T.w = 0.75 - tired * 0.9 + breathe * 2
            T.sq = 1 + breathe
            T.rot = -0.14 * tired
            const lip = f.ground.half - Math.abs(f.x - f.ground.x)
            if (lip < 0.3) {
              const w = Math.sin(time * 17)
              T.hf = [0.28, 0.42 + w * 0.2]
              T.hb = [-0.24, 0.4 - w * 0.2]
              T.w = 1.4 + w * 0.3
              T.rot = (Math.sign(f.x - f.ground.x) === f.facing ? -1 : 1) * (0.16 + w * 0.08)
              snap = 26
              mood = 'hurt'
            }
          }
          if (f.state === 'land') { T.sq = 0.76; T.hf = [0.32, -0.12]; T.hb = [-0.18, -0.08]; T.w = 0.2 }
        } else {
          const up = f.vy > 0
          T.ff = up ? [0.2, -0.36, 0.25] : [0.16, -0.54, -0.2]
          T.fb = up ? [-0.18, -0.55, -0.55] : [-0.14, -0.46, -0.5]
          T.hf = up ? [0.26, 0.2] : [0.3, 0.36]
          T.hb = up ? [-0.14, 0.02] : [-0.2, 0.4]
          T.w = up ? 0.9 : 1.5
          T.sq = 1 + Math.min(0.14, Math.abs(f.vy) * 0.008)
          T.rot = -0.1 * Math.sign(f.vx * f.facing || 1) * Math.min(1, speed / 6)
          if (f.jumps === 0 && up) spin = 15
        }
        if (tired > 0.3 && mood === 'idle' && breathe > 0.01) mood = 'hurt'
      } else if (f.state === 'charge') {
        const q = f.charge
        const k = Math.sin(time * 75) * 0.02 * (0.3 + q)
        Object.assign(T, { hf: [-0.22 + k, 0.44 + k], hb: [-0.12 + k, 0.36 + k], ff: [0.26, -0.52], fb: [-0.28, -0.52], w: 2.5 + q * 0.4, rot: 0.14, sq: 0.92 - q * 0.06 })
        mood = 'charge'
      } else if (f.state === 'attack' && m) {
        const t = f.t
        const on = t >= m.start
        const past = t > m.start + m.active + 0.05
        const u = past ? Math.min(1, (t - m.start - m.active) / m.end) : 0
        snap = past ? 13 : on ? 62 : 42
        const pose = ATTACK[f.move][on ? 1 : 0]
        for (const key in pose) {
          if (!past) T[key] = pose[key]
          else if (Array.isArray(pose[key])) T[key] = pose[key].map((v, i) => v + ((T[key][i] ?? 0) - v) * u)
          else T[key] = pose[key] + (T[key] - pose[key]) * u
        }
        if (f.move === 'spin' && !past) spinY += dt * 30
        if (f.move === 'spike' && !on) spin = -26
        mood = 'fight'
      } else if (f.state === 'guard') {
        Object.assign(T, { hf: [0.32, 0.1], hb: [0.3, 0.26], w: 1.35, sq: 0.9, fb: [-0.24, -0.52] })
        mood = 'charge'
      } else if (f.state === 'hitstun') {
        snap = 40
        mood = 'hurt'
        if ((f.launch ?? 0) > 14) {
          Object.assign(T, { hf: [0.42, 0.34], hb: [0.3, 0.42], ff: [0.36, -0.36, 0.6], fb: [0.14, -0.5, 0.3], w: 0.9, rot: 0.45 })
          spin = (f.hurtBy === 'upper' ? 6 : 13) + f.launch * 0.3
        } else if (f.hurtBy === 'jab2') Object.assign(T, { hf: [0.3, -0.1], hb: [0.28, -0.14], w: -0.5, rot: -0.36, sq: 0.9 })
        else Object.assign(T, { hf: [0.34, 0.12], hb: [-0.2, 0.2], ff: [0.28, -0.48, 0.3], w: 0.2, rot: 0.3 })
      } else if (f.state === 'caught') {
        const w = Math.sin(time * 60)
        Object.assign(T, { hf: [0.3 + w * 0.1, 0.3], hb: [-0.1 - w * 0.1, 0.34], ff: [0.34, -0.42, 0.4], fb: [0.1, -0.5, 0.2], w: 1 + w * 0.4, rot: 0.26 + w * 0.14, sq: 0.95 + w * 0.08 })
        mood = 'hurt'
        snap = 60
      } else if (f.state === 'down') {
        Object.assign(T, { rot: 1.45, sq: 0.94, hf: [-0.1, 0.5], hb: [0.1, 0.46], ff: [0.16, -0.5], w: 2.2 })
        root.position.y -= 0.34
        snap = 30
      } else if (f.state === 'getup') {
        Object.assign(T, { hf: [0.28, -0.24], hb: [0.2, -0.2], ff: [0.24, -0.34], w: 0, sq: 0.78 })
        if (f.roll) spin = -24 * f.roll * f.facing
        mood = 'charge'
      } else if (f.state === 'hang' || f.state === 'climb') {
        const s = Math.sin(time * 5) * 0.06
        Object.assign(T, { hf: [0.26, 0.66], hb: [0.34, 0.7], ff: [0.08 + s, -0.56, -0.2], fb: [-0.06 - s, -0.52, -0.4], w: -1.9, rot: -0.05 + s, sq: 1.08 })
        snap = 45
        mood = 'charge'
        if (f.state === 'climb') Object.assign(T, { sq: 0.84, rot: -0.45, hf: [0.32, 0.1], hb: [0.34, 0.14] })
      } else if (f.state === 'perch') {
        T.sq = 1 + breathe * 2
        T.w = 1.2
      } else if (f.state === 'super') {
        if (id === 0) {
          const go = f.t > SUPER.rush.start
          Object.assign(T, go ? { hf: [0.52, 0.12], hb: [-0.28, 0.1], w: 0.02, rot: -0.5, sq: 1.12 } : { hf: [-0.26, 0.14], hb: [0.3, 0.16], w: 0.1, rot: 0.18, sq: 0.84 }, { ff: [0.36, -0.5], fb: [-0.44, -0.38, -0.9] })
        } else {
          const go = f.t > SUPER.beam.start
          const q = Math.sin(time * 90) * 0.02
          Object.assign(T, go ? { hf: [0.46 + q, 0.14], hb: [0.36 + q, 0.12], w: 0.02, rot: 0.1 } : { hf: [0.06, 0.52 + q], hb: [0.02, 0.44], w: 1.4, rot: -0.06 }, { ff: [0.32, -0.52], fb: [-0.36, -0.5, -0.3], sq: 0.94 })
        }
        mood = 'fight'
        snap = 40
      } else if (f.state === 'superHit') {
        const c = SUPER.rush
        const last = f.t > c.hits * c.gap
        const w = Math.sin((f.t / c.gap) * Math.PI)
        Object.assign(T, last
          ? { hf: [-0.24, 0.46], hb: [-0.14, 0.4], w: 2.7, rot: 0.24 }
          : { hf: [0.42 + Math.abs(w) * 0.1, 0.14 + w * 0.26], hb: [-0.16, 0.06], w: w * 1.3, rot: -0.16 + w * 0.08 }, { ff: [0.36, -0.52], fb: [-0.38, -0.48, -0.4] })
        snap = last ? 26 : 80
        mood = 'fight'
      } else if (f.state === 'superEnd') {
        const w = f.whiff ? 0 : Math.max(0, 1 - f.t / 0.35)
        Object.assign(T, { hf: [0.24 + w * 0.36, -0.06 + w * 0.08], w: f.whiff ? -0.6 : 0.6 - w * 1.2, rot: f.whiff ? -0.34 : -0.3 * w, sq: f.whiff ? 0.87 : 1, ff: [0.34, -0.52], fb: [-0.36, -0.5, -0.3] })
        snap = 50
        mood = f.whiff ? 'hurt' : 'fight'
      } else if (f.state === 'dizzy') {
        const s = Math.sin(time * 7)
        Object.assign(T, { rot: s * 0.16, hx: s * 0.04, hr: s * 0.2, hf: [0.18 + s * 0.05, -0.2], hb: [-0.1 + s * 0.05, -0.16], w: -1.1, sq: 0.95 })
      }
      if (win) {
        const s = Math.abs(Math.sin(time * 6))
        Object.assign(T, { hf: [0.24, 0.62 + s * 0.08], hb: [-0.16, 0.5 + s * 0.08], w: 1.35 + s * 0.15, sq: 0.95 + s * 0.12 })
        if (s > 0.4) { T.ff = [0.16, -0.4, 0.2]; T.fb = [-0.2, -0.44, -0.5] }
        root.position.y += s * 0.35
        mood = 'happy'
      }

      const k = 1 - Math.exp(-snap * dt)
      for (const key of ['hf', 'hb', 'ff', 'fb']) for (let i = 0; i < 3; i += 1) cur[key][i] = (cur[key][i] ?? 0) + ((T[key][i] ?? 0) - (cur[key][i] ?? 0)) * k
      for (const key of ['rot', 'sq', 'hx', 'hr', 'w']) cur[key] += (T[key] - cur[key]) * k

      for (let left = dt; left > 1e-6; left -= 1 / 120) {
        const h = Math.min(left, 1 / 120)
        squashV += (-squash * 420 - squashV * 20) * h
        squash += squashV * h
        snapV += (-snapHead * 260 - snapV * 13) * h
        snapHead += snapV * h
      }
      const sq = Math.max(0.6, Math.min(1.4, cur.sq + squash))
      flip.position.y = 0
      if (spin) spinA += spin * dt
      else {
        spinA = ((spinA + Math.PI) % (Math.PI * 2)) - Math.PI
        spinA *= Math.exp(-16 * dt)
      }
      // 轉身時快速壓扁再翻面，旋轉斬則連續翻面
      turn += (f.facing - turn) * (1 - Math.exp(-34 * dt))
      const face = spinY ? Math.cos(spinY) * f.facing : turn
      const wide = 1 / Math.sqrt(sq)
      flip.scale.set((Math.abs(face) < 0.22 ? 0.22 * (Math.sign(face) || 1) : face) * wide, sq, 1)
      pivot.rotation.z = cur.rot + spinA
      head.position.x = 0.02 + cur.hx
      head.rotation.z = -cur.rot * 0.45 + cur.hr + Math.max(-0.5, Math.min(0.7, snapHead * 0.8)) + breathe * 0.5
      body.position.y = (T.ff[1] > -0.5 ? 0 : (Math.abs(cur.ff[0]) + Math.abs(cur.fb[0])) * -0.05)

      const wind = Math.min(1, (speed + Math.abs(f.vy) * 0.5) / 8)
      trailA += dt * (4 + wind * 14)
      tails.forEach((j, i) => { j.rotation.z = (1 - wind) * (i ? 0.08 : 1.05) + (i ? 0 : -f.vy * 0.03 * wind) + Math.sin(trailA - i * 1.1) * (0.07 + wind * 0.13) })
      backHair.rotation.z = -wind * 0.28 * (f.state === 'hitstun' ? -1 : 1) + Math.sin(trailA * 0.6) * (0.03 + wind * 0.05) + Math.max(-0.3, Math.min(0.3, f.vy * 0.016))
      frontHair.rotation.z = Math.sin(trailA * 0.6 + 1) * 0.012 + snapHead * 0.1
      av.pose(cur, 0)

      const big = f.glove > 0 ? (f.glove < 2 && Math.sin(time * 25) > 0 ? 1.25 : 1.65) : 1
      const boost = f.state.startsWith('super') ? 1.3 : f.move === 'smash' || f.state === 'charge' ? 1.12 + (f.charge || 0) * 0.3 : 1
      weapon.scale.setScalar(weapon.scale.x + (big * boost - weapon.scale.x) * k)

      hurtT = Math.max(0, hurtT - dt)
      const dizzy = f.state === 'dizzy' || f.state === 'down' || (f.state === 'hitstun' && f.launch > 16)
      if (dizzy) mood = 'dizzy'
      else if (hurtT > 0) mood = 'hurt'
      else if (mood === 'idle' && Math.sin(time * 1.3 + id * 2) > 0.985) mood = 'blink'
      av.face(mood)
      for (const [at, o] of marks) o.visible = f.damage >= at
      stars.forEach((s, i) => {
        s.visible = f.state === 'dizzy'
        const a = time * 4 + i * 1.571
        s.position.set(Math.cos(a) * 0.55, 1.95 + Math.sin(a) * 0.13, 0)
        s.scale.setScalar(1 + Math.sin(a) * -0.25)
        s.renderOrder = Math.sin(a) > 0 ? 99 : 200
      })

      shield.visible = f.state === 'guard'
      const ss = (0.8 + 0.35 * Math.max(0, f.guard)) * (f.t < 0.1 ? 0.8 + f.t * 2 : 1)
      shield.scale.setScalar(ss * (1 + shieldFlash * 0.08))
      shieldFlash = Math.max(f.t < 0.14 && f.parryOk ? 0.6 : 0, shieldFlash - dt * 5)
      const su = shield.material.uniforms
      su.tint.value.setRGB(1 + shieldFlash, 0.5 + 0.5 * Math.max(0, f.guard) + shieldFlash, 0.5 + 0.5 * Math.max(0, f.guard) + shieldFlash)

      // 先閃白、再轉紅，最後恢復；能量滿與蓄力時泛光
      flashA = Math.max(0, flashA - dt * 7)
      const v = flash.value
      if (flashA > 0) v.set(1, flashA > 0.45 ? 1 : 0.25, flashA > 0.45 ? 1 : 0.2, flashA > 0.45 ? 0.95 : flashA)
      else if (f.state === 'charge') v.set(1, 0.85, 0.4, f.charge * (0.25 + 0.2 * Math.sin(time * 40)))
      else if (f.state === 'super') v.set(1, 0.95, 0.8, 0.25)
      else if (f.gauge >= 100) v.set(1, 0.9, 0.55, 0.1 + 0.1 * Math.sin(time * 9))
      else v.w = 0
    },
    // 武器尖端的世界位置
    tip() { return weapon.localToWorld(tip.set(0.75, 0, 0)) }
  }
}
