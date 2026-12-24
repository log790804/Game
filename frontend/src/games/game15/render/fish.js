// 魚的動作：游動、張嘴、衝刺咬、吸水、轉身。只讀模擬狀態，不影響規則。
import { createSway } from '@/shared/pixel/swing'
import { LEVELS } from '../sim'

const TURN = [['t', 0, 0], ['t', 1, 0], ['t', 2, 0], ['t', 1, 1], ['t', 0, 1]]
const STEP5 = Math.PI / 24

// 轉身時先轉向鏡頭再翻面，才有立體感
function turner(seconds) {
  let side = 0
  let t = 9
  return (facing, dt, frames) => {
    if (!side) side = facing
    if (facing !== side) { side = facing; t = 0 }
    t += dt / seconds
    if (t >= 1) return null
    const f = frames[Math.floor(t * frames.length)]
    return { name: f[0], index: f[1], flip: f[2] ? facing : -facing }
  }
}

export function createPlayer(kit, sheet, id) {
  const s = kit.sprite(sheet, { z: 20 + id })
  const turn = turner(0.17)
  let phase = 0
  let tilt = 0
  let squash = 0
  let sv = 0
  let white = 0
  let whiteMax = 0
  // 被咬或被撞時往受力方向彈開、甩一下再穩住
  const kx = createSway({ stiff: 230, damp: 14, max: 0.7 })
  const ky = createSway({ stiff: 230, damp: 14, max: 0.7 })
  const reel = createSway({ stiff: 170, damp: 10, max: 0.6 })
  return {
    s,
    impulse(v) { sv += v },
    hit(k) { white = whiteMax = Math.max(white, k) },
    knock(dx, dy, k = 1) { kx.push(dx * 9 * k); ky.push(dy * 9 * k); reel.push((dx >= 0 ? -1 : 1) * 8 * k) },
    reset() { kx.reset(); ky.reset(); reel.reset(); squash = sv = white = tilt = 0 },
    update(p, dt, clock, x, y, { held, win } = {}) {
      s.show(p.state !== 'out')
      if (p.state === 'out') return
      const speed = Math.hypot(p.vx, p.vy)
      phase += dt * (5 + speed * 1.7 + (held ? 26 : 0))
      sv += (-squash * 320 - sv * 17) * dt
      squash += sv * dt
      white = Math.max(0, white - dt)
      const L = p.level
      const go = turn(p.facing, dt, TURN)
      let name = 's'
      let i = Math.floor(phase)
      let flip = p.facing
      if (held || p.dizzy > 0 || p.bubble > 0) { name = 'h'; i = Math.floor(clock * 7) }
      else if (go) { name = go.name; i = go.index; flip = go.flip }
      else if (p.state === 'hold') { name = 'b'; i = Math.floor(clock * 11) % 2 ? 1 : 2 }
      else if (p.suck > 0) { name = 'u'; i = Math.floor(clock * 14) }
      else if (p.storm > 0) { name = 'g'; i = Math.floor(clock * 20) }
      else if (p.bite > 0) { name = 'b'; i = p.bite > 0.1 ? 0 : 1 }
      else if (p.gulp > 0) { name = p.gulp > 0.13 && p.gulp <= 0.2 ? 'b' : 'g'; i = name === 'b' ? 2 : Math.floor(p.gulp * 9) }
      else if (p.mouth > 0) { name = 'o'; i = Math.floor(phase) }
      s.frame(`${L}${name}`, i)
      // 往上下游時身體跟著傾斜，以固定角度跳格保持像素乾淨
      const want = held ? Math.sin(clock * 38) * 0.35 : p.dizzy > 0 ? Math.sin(clock * 5) * 0.25 : win ? Math.sin(clock * 6) * 0.15 : Math.atan2(p.ay, Math.abs(p.ax) + 0.0001) * (p.dash > 0 || p.bite > 0 ? 0.85 : 0.5)
      tilt += (want - tilt) * (1 - Math.exp(-dt * 16))
      s.u.flip.value = flip
      s.u.rot.value = Math.round((tilt * flip + reel.step(dt)) / STEP5) * STEP5
      const big = p.r / LEVELS[L].r
      const k = Math.abs(big - 1) < 0.03 ? 1 : big
      const sq = Math.max(-0.3, Math.min(0.3, squash))
      s.u.scale.value.set(k * (1 + sq), k * (1 - sq))
      s.at(x + kx.step(dt), y + ky.step(dt))
      const blink = p.invul > 0 && p.rage <= 0 && Math.sin(clock * 34) > 0.35
      if (white > whiteMax * 0.65) s.flash('#ffffff', 0.75) // 前段閃白，後段轉紅淡出
      else if (white > 0) s.flash('#ff4a4a', 0.6 * white / whiteMax)
      else if (p.rage > 0) s.flash('#ff7a1a', 0.12 + 0.14 * Math.sin(clock * 24))
      else if (p.storm > 0) s.flash('#c8f8ff', 0.35 + 0.35 * Math.sin(clock * 60))
      else s.flash('#ffffff', blink ? 0.5 : 0)
      s.edge(p.rage > 0 ? '#ffd45a' : id ? '#8feaff' : '#ffb0a0', p.rage > 0 ? 1 : p.gauge >= 100 ? 0.6 + 0.4 * Math.sin(clock * 12) : 0.55)
    }
  }
}

const NPC_TURN = [['t', 0, 0], ['t', 1, 0], ['t', 0, 1]]
export function createNpc(kit, sheet) {
  const s = kit.sprite(sheet, { z: 10 })
  let turn = turner(0.22)
  let phase = 0
  return {
    s,
    bind(f) { turn = turner(0.22); phase = f.n * 1.7; s.mesh.renderOrder = 8 + f.rank; s.show(true) },
    // 依觀看的玩家上色：綠邊吃得下，紅邊會咬人，暗色的還太大
    mood(f, kind, clock) {
      const angry = f.target >= 0 || f.lunge > 0
      const [r, g, b] = f.kind === 'clown' ? [0.86, 1, 0.55] : [1, 1, 1]
      const k = kind === 'big' ? 0.5 : kind === 'danger' ? 0.8 : 1
      s.u.mul.value.set(r * k, g * k, b * (kind === 'big' ? 0.68 : k))
      if (kind === 'danger') s.edge('#ff2a4a', angry ? 1 : 0.75)
      else if (kind === 'big') s.edge('#ffffff', 0)
      else s.edge(kind === 'gold' ? '#fff0a0' : '#8dff7a', 1)
      if (angry) s.flash('#ff3a3a', f.lunge > 0 ? 0.12 : 0.25 * (Math.sin(clock * 30) > 0 ? 1 : 0))
      else s.flash('#c8f8ff', f.stun > 0 && Math.sin(clock * 40 + f.n) > 0.4 ? 0.5 : 0)
    },
    update(f, dt, clock, x, y) {
      const speed = Math.hypot(f.vx, f.vy)
      const limp = f.stun > 0 || f.bubble > 0
      phase += dt * (limp ? 3 : 4 + speed * 2.2)
      const go = turn(f.facing, dt, NPC_TURN)
      let flip = f.facing
      if (go) { s.frame(`${f.kind}-${go.name}`, go.index); flip = go.flip }
      else if ((f.target >= 0 || f.lunge > 0) && s.has(`${f.kind}-o`)) s.frame(`${f.kind}-o`, Math.floor(clock * 9))
      else s.frame(`${f.kind}-s`, Math.floor(phase))
      const shiver = f.target >= 0 && f.lunge <= 0 ? Math.round(Math.sin(clock * 60)) / 40 : 0
      const tilt = limp ? Math.sin(clock * 4 + f.n) * 0.5 + (f.stun > 0 ? 2.6 : 0) : Math.atan2(f.vy, Math.abs(f.vx) + 1.2) * 0.6
      s.u.flip.value = flip
      s.u.rot.value = Math.round((tilt * flip) / STEP5) * STEP5
      s.at(x + shiver, y)
    }
  }
}
