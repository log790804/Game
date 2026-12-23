// 砲車的動作：車身與砲手、砲管（依仰角換圖）、近側輪子三層疊起來。
import { art } from './arena'
import { createSway } from '@/shared/pixel/swing'
import p1 from './art/p1.json'
import p2 from './art/p2.json'

const DATA = [p1, p2]
const ROLL = [7.5, 5.1] // 輪子每換一格走多遠
export const PIVOT = 0.69 // 砲管轉軸離地高度（公尺）
const { PI } = Math

export function createCart(kit, stage, id) {
  const sheet = kit.sheet(art(`p${id + 1}`), DATA[id])
  const ghost = kit.sprite(sheet, { z: 9 }).show(false)
  const body = kit.sprite(sheet, { z: 10 }).frame('idle')
  const barrel = kit.sprite(sheet, { z: 11 }).frame('barrel', 7)
  const wheel = kit.sprite(sheet, { z: 12 }).frame('wheel')
  const block = kit.image(art('block'), 108, 104, { z: 13, normal: true }).show(false)
  const all = [body, barrel, wheel]
  // 開砲與中彈時整台車前後晃，彈簧帶回
  const rockSway = createSway({ stiff: 210, damp: 12, max: 0.3 })
  const tint = id ? '#6fe0ff' : '#ff9a4a'
  const s = { fire: 9, hurt: 9, hurtFor: 0, cheer: 0, super: 0, white: 0, recoil: 0, tilt: 0, sq: 0, sqv: 0, roll: 0, spin: 0, heat: 0, x: 0, y: 0, tipX: 0, tipY: 0 }
  return {
    s,
    reset() { rockSway.reset(); Object.assign(s, { red: 0, fire: 9, hurt: 9, cheer: 0, super: 0, white: 0, recoil: 0, tilt: 0, sq: 0, sqv: 0, spin: 0, heat: 0 }); ghost.show(false) },
    rock(v) { rockSway.push(v) },
    hurt(k, dir = id ? 1 : -1) { rockSway.push(-dir * (1.6 + k * 4)); s.red = 1; s.hurt = 0; s.hurtFor = 0.28 + k * 0.4; s.white = 0.09; s.sqv = -9 * k - 3 },
    update(t, x, y, slope, dt, time, shade = 1) {
      for (const k of ['fire', 'hurt']) s[k] += dt
      for (const k of ['cheer', 'super', 'white']) s[k] = Math.max(0, s[k] - dt)
      s.heat = Math.max(0, s.heat - dt * 1.8)
      s.recoil *= Math.exp(-10 * dt)
      s.sqv += (-s.sq * 300 - s.sqv * 15) * dt
      s.sq = Math.max(-0.28, Math.min(0.28, s.sq + s.sqv * dt))
      s.tilt += (slope - s.tilt) * (1 - Math.exp(-14 * dt))
      s.roll += (t.x - t.px) * t.face * (dt * 120) * 0.5
      if (t.ko) s.spin += dt * 9 * t.face

      const power = t.charging ? t.power / 100 : 0
      const shake = power > 0.6 && !t.frozen ? (Math.random() - 0.5) * (power - 0.5) * 0.12 : 0
      const rock = t.moving && t.ground ? Math.sin(time * 26) * 0.012 : 0
      s.red = Math.max(0, (s.red ?? 0) - dt * 4)
      const lean = rockSway.step(dt)
      const rot = t.ko ? s.spin : Math.round(((s.tilt + rock) * 180) / PI / 3) * 3 * (PI / 180) + lean
      const px = x + shake
      const py = y + (t.ko ? 0.2 : 0)

      if (t.ko) body.frame('ko', Math.floor(time * 9))
      else if (s.hurt < s.hurtFor || t.frozen) body.frame('hurt', t.frozen ? 1 : Math.min(2, Math.floor((s.hurt / s.hurtFor) * 3)))
      else if (s.super > 0) body.frame('super', Math.floor(time * 14))
      else if (s.fire < 0.26) body.frame('fire', Math.min(2, Math.floor(s.fire / 0.087)))
      else if (t.charging) body.frame('aim', Math.floor(time * 12))
      else if (s.cheer > 0) body.frame('cheer', Math.floor(time * 10))
      else body.frame('idle', Math.floor(time * 7))
      barrel.frame('barrel', Math.max(0, Math.min(13, Math.round((t.angle - 6) / 6))))
      wheel.frame('wheel', Math.floor(s.roll / ROLL[id]))

      const a = (t.angle * PI) / 180
      const back = s.recoil * 0.26 + power * 0.07
      const c = Math.cos(rot)
      const n = Math.sin(rot)
      const vx = 1 - s.sq * 0.8
      const vy = 1 + s.sq
      for (const p of all) {
        const dx = p === barrel ? -Math.cos(a) * back * t.face : 0
        const dy = p === barrel ? -Math.sin(a) * back : p === body ? -s.recoil * 0.05 : 0
        p.at(px + dx * c - dy * n, py + dx * n + dy * c)
        p.u.flip.value = t.face
        p.u.rot.value = rot
        p.u.scale.value.set(vx, vy)
        if (s.white > 0) p.flash('#ffffff', 0.85)
        else p.flash('#ff3a3a', s.red * 0.7)
        const full = t.gauge >= 100 && !t.ko
        p.edge(full ? '#ffe27a' : tint, full ? 0.5 + 0.5 * Math.sin(time * 9) : power)
        p.u.mul.value.set(t.frozen ? 0.6 : shade * 0.92 + 0.08, t.frozen ? 0.85 : shade, t.frozen ? 1.25 : 1) // 雪地上把藍色壓深一點才分得開
      }
      // 開過砲或蓄力時砲管發燙
      const h = Math.max(s.heat, power * 0.7) * 0.55
      if (!t.frozen) barrel.u.mul.value.set(shade + h * (id ? 0.4 : 1), shade + h * (id ? 0.8 : 0.45), 1 + h * (id ? 1 : 0.1))

      block.show(t.frozen > 0)
      if (t.frozen > 0) { block.at(px, py + 0.85); block.u.alpha.value = 0.56; block.u.scale.value.set(1, 1) }
      Object.assign(s, { x: px, y: py })
      // 砲口實際位置，火光與聚氣都從這裡出來
      const mx = (Math.cos(a) * 1.28) * t.face
      const my = PIVOT + Math.sin(a) * 1.28
      s.tipX = px + mx * c - my * n
      s.tipY = py + mx * n + my * c
      // 衝刺或被打飛時留下殘影
      const dash = t.dashT > 0
      const fast = dash || (Math.hypot(t.vx, t.vy) > 420 && !t.ground)
      ghost.show(fast)
      if (fast) { ghost.copy(body); ghost.at(dash ? px - t.dashDir * 0.75 : px - t.vx * 0.0009, dash ? py : py + t.vy * 0.0009).flash(tint, 0.8); ghost.u.alpha.value = 0.4 }
    }
  }
}
