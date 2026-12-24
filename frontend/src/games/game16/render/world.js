// 場景：夜晚屋頂球場。天空、街景、鐵網、看台觀眾、地板，以及掛在拱架上的兩個籃框，分層捲動。
import { assetUrl } from '@/utils/assetUrl'
import { isTouch } from '@/shared/touch/device'
import { RIM } from '../sim'

export const art = (n) => assetUrl(`/assets/G16/pixel/${n}.png`)
// 等寬橫排的圖集：每格 w×h，origin 在格子中央
export const cells = (names, w, h) => Object.fromEntries(names.map(([n, from, count]) => [n, Array.from({ length: count }, (_, i) => [(from + i) * w, 0, w, h, -w / 2, h / 2])]))

const { exp, floor, max, min, random, sin } = Math

export function createWorld(kit, stage, fx) {
  const layers = [
    [kit.image(art('sky'), 1100, 560, { z: -50 }), 0.05, 3.6],
    [kit.image(art('mid'), 1240, 420, { z: -40 }), 0.2, 1.6]
  ]
  kit.image(art('fence'), 1040, 150, { z: -30 }).at(0, 2.9)
  kit.image(art('floor'), 1040, 170, { z: -20, normal: true }).at(0, -0.8)
  if (isTouch) kit.image(art('floor'), 1040, 170, { z: -21, normal: true }).at(0, -2.4) // 手機看得到更下面，磚牆往下接
  kit.image(art('stand'), 1040, 310, { z: -18, normal: true }).at(0, 3.7)

  const crowdSheet = { ...kit.sheet(art('crowd'), { w: 1020, h: 64 }), anims: cells([['g0', 0, 2], ['g1', 2, 2], ['g2', 4, 2]], 170, 64) }
  const crowd = [[-7, 2.42, 0], [6.6, 2.42, 1], [-6.4, 1.82, 2], [7, 1.82, 0]].map(([x, y, g], i) => ({ s: kit.sprite(crowdSheet, { z: -16 + (i > 1 ? 1 : 0) }).at(x, y), x, y, g: `g${g}`, t: i * 0.37, side: x > 0 ? 1 : 0 }))
  const cat = kit.sprite({ ...kit.sheet(art('cat'), { w: 96, h: 56 }), anims: cells([['bob', 0, 2]], 48, 56) }, { z: -17 })

  const netSheet = { map: stage.texture(art('net')), w: 504, h: 64, anims: { net: Array.from({ length: 9 }, (_, i) => [i * 56, 0, 56, 64, -28, 1]) } }
  const hoops = [0, 1].map((id) => {
    const im = (n, w, h, z) => kit.image(art(n), w, h, { z, normal: true })
    return { id, board: im(`board${id + 1}`, 76, 78, 5), back: im('rimB', 52, 18, 6), net: kit.sprite(netSheet, { z: 30, lit: false }), front: im('rimF', 52, 18, 31), kick: 0, kickV: 0, sway: 0, swayV: 0, good: 0 }
  })

  let hot = 0
  let cheer = 0
  let fan = -1
  let next = 0
  stage.onCamera = (x, y) => { for (const [s, par, oy] of layers) s.at(stage.snap(x * (1 - par)), stage.snap((y - 3.55) * (1 - par) + oy)) }

  return {
    cheer(k, side = -1) { cheer = min(2.4, max(cheer, k)); fan = side },
    kick(id, power) { hoops[id].kickV += power },
    rattle(id, power) { hoops[id].swayV += power },
    // 瞄準線已經對準籃框
    glow(id, on) { hoops[id].good = on ? 1 : 0 },
    update(sim, dt, time, alpha) {
      hot += ((sim.frenzy || sim.sudden ? 1 : 0) - hot) * (1 - exp(-dt * 1.2))
      cheer = max(0, cheer - dt)
      const beat = time * (2 + hot * 0.5)
      const pulse = (1 - (beat % 1)) ** 2
      stage.uniforms.ambient.value.setRGB(0.97 + hot * 0.08, 0.97 - hot * 0.05, 1 - hot * 0.05)
      layers.forEach(([s], i) => s.u.mul.value.set(1 + hot * (0.3 - i * 0.1), 1 - hot * 0.2, 1 - hot * 0.22))

      for (const c of crowd) {
        // 得分方那一側的觀眾跳得比較高
        const k = cheer > 0 ? (fan < 0 || fan === c.side ? 1 : 0.45) : 0
        c.t += dt * (k ? 4 + k * 4 : 1 + hot * 1.5)
        c.s.frame(c.g, k ? floor(c.t) % 2 : floor(c.t) % 5 === 0 ? 1 : 0)
        c.s.at(c.x, stage.snap(c.y + (k ? Math.abs(sin(c.t * 1.57)) * 0.16 * k : 0)))
      }
      cat.frame('bob', floor(beat) % 2).at(0, stage.snap(2.33 + pulse * 0.03))

      stage.light(0, 4.4, '#ff8a4a', 3.4, 0.22 + pulse * 0.22)
      stage.light(-2, 1.4, '#ff4a9a', 2.4, 0.15 + pulse * (0.4 + hot * 0.3))
      stage.light(2, 1.4, '#3fd8ff', 2.4, 0.15 + pulse * (0.4 + hot * 0.3))

      hoops.forEach((h, i) => {
        for (let left = min(dt, 0.1); left > 1e-6; left -= 1 / 240) {
          const s = min(left, 1 / 240)
          h.kickV += (-h.kick * 240 - h.kickV * 8) * s
          h.kick += h.kickV * s
          h.swayV += (-h.sway * 900 - h.swayV * 11) * s
          h.sway += h.swayV * s
        }
        const q = sim.hoops[i]
        const wide = q.r / RIM
        const x = q.px + (q.x - q.px) * alpha
        const y = q.py + (q.y - q.py) * alpha
        const sx = h.sway * 0.1
        h.board.at(x + sx * 0.5, y + 0.88)
        h.board.u.rot.value = h.sway * 0.05
        const dy = -Math.abs(h.sway) * 0.14
        const pop = 1 + h.good * 0.06 * sin(time * 22)
        for (const s of [h.back, h.front]) { s.at(x + sx, y + dy); s.u.scale.value.set(wide * pop, pop); s.u.rot.value = h.sway * 0.16 }
        // 1～5 往下拉長、6～8 往上翻捲
        const k = h.kick
        h.net.frame('net', k > 0.06 ? min(5, Math.ceil(k * 5)) : k < -0.12 ? 5 + min(3, Math.ceil(-k * 4)) : 0).at(x + sx, y + dy)
        h.net.u.scale.value.x = wide
        h.net.u.rot.value = sin(time * 1.6 + i * 2) * 0.02 + h.sway * 0.14
        const col = h.good ? '#6affa0' : q.wobble ? '#b070ff' : q.small ? '#ff5a7a' : null
        for (const s of [h.back, h.front]) s.flash(col ?? '#ffffff', col ? (h.good ? 0.7 : 0.35 + 0.2 * sin(time * 9)) : 0)
        h.board.flash(col ?? '#ffffff', col ? (h.good ? 0.3 : 0.22 + 0.1 * sin(time * 9)) : 0)
        if (col) stage.light(x, y, col, 2.4, h.good ? 1 : 0.6)
      })

      // 夜風裡的光點；加倍時間變成往上竄的火星
      next -= dt
      while (next < 0) {
        next += 0.12 - hot * 0.07
        const x = stage.cam.x + fx.R(-11, 11)
        if (random() < hot * 0.8) fx.dot({ x, y: fx.R(-0.5, 2), vx: fx.R(-0.5, 0.5), vy: fx.R(1.5, 3.5), sway: 3, life: fx.R(1, 2.4), size: 2, ramp: 'fire', glow: 0.7 })
        else fx.dot({ x, y: fx.R(1, 8), vx: fx.R(-0.7, -0.2), vy: fx.R(-0.1, 0.3), sway: 1.5, life: fx.R(2, 4), size: 1, ramp: random() < 0.5 ? 'violet' : 'ice', glow: 0.7 })
      }
    }
  }
}
