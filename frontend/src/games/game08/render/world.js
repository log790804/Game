// 月下果園：天空、遠樹、果樹、平台、草地、果汁攤與樹冠。
import { PLATFORMS, W } from '../sim'
import { X, Y } from './catcher'

export const STALL = [X(80), X(W - 80)]
export const JAR = { bottom: 2.75, full: 50, mouth: 4.15 } // 液面高度單位為像素
export const CENTER = 4.09
const JAR_SCORE = 2400 // 裝滿果汁瓶所需分數，只影響畫面

export function createWorld(kit, stage, fx, art) {
  const { R, pick } = fx
  const layer = (name, w, h, x, y, z, normal = true) => kit.image(art(name), w, h, { z, normal }).at(x, y)
  const sky = layer('sky', 940, 540, 0, 4.1, 0, false)
  const mid = layer('mid', 940, 540, 0, 4.1, 1, false)
  const trees = layer('trees', 940, 470, 0, 5, 2)
  for (const p of PLATFORMS) layer('platform', 160, 64, X(p.x), Y(p.y) - 0.35, 4)
  const ground = layer('ground', 940, 150, 0, -1.2, 5)
  const canopy = layer('canopy', 940, 130, 0, 9.4, 7)
  const stalls = STALL.map((x, i) => {
    layer(`stall${i + 1}`, 132, 200, x, 2.25, 6)
    return { x, juice: kit.image(art(`juice${i + 1}`), 42, 58, { z: 6.1 }), top: kit.image(art(`top${i + 1}`), 42, 4, { z: 6.2 }), glare: layer('glare', 48, 62, x, JAR.bottom + 0.62, 6.3, false), level: 0, wave: 0, waveV: 0 }
  })
  stalls.forEach((s) => { s.glare.u.alpha.value = 0.55 })

  // 鏡頭推近時，遠景移動得比較慢
  stage.onCamera = (x, y) => {
    sky.at(stage.snap(x * 0.85), 4.1 + stage.snap((y - CENTER) * 0.85))
    mid.at(stage.snap(x * 0.6), 4.1 + stage.snap((y - CENTER) * 0.6))
  }
  let hot = 0
  let time = 0
  const warm = (s, r, g, b) => s.u.mul.value.set(1 + (r - 1) * hot, 1 + (g - 1) * hot, 1 + (b - 1) * hot)

  return {
    splash(i, k = 1) { stalls[i].waveV += 60 * k },
    level: (i) => JAR.bottom + stalls[i].level * JAR.full / stage.ppm,
    reset() { hot = 0; stalls.forEach((s) => { s.level = 0 }) },
    update(sim, dt) {
      time += dt
      hot += ((sim.frenzy || sim.sudden ? 1 : 0) - hot) * (1 - Math.exp(-dt * 1.4))
      warm(sky, 1.45, 0.78, 0.72)
      warm(mid, 1.7, 0.72, 0.8)
      warm(trees, 1.25, 0.88, 0.85)
      warm(canopy, 1.3, 0.9, 0.8)
      warm(ground, 1.15, 0.94, 0.9)
      // 燈籠的光會微微晃動
      for (const x of [-3.14, 3.14]) stage.light(x, 4.55, '#ff9a4a', 2.6, 0.28 + 0.05 * Math.sin(time * 7 + x))
      stalls.forEach((s, i) => {
        s.level += (Math.min(1, sim.cats[i].score / JAR_SCORE) - s.level) * (1 - Math.exp(-dt * 6))
        const h = Math.min(dt, 1 / 60)
        s.waveV += (-s.wave * 260 - s.waveV * 9) * h
        s.wave += s.waveV * h
        const px = Math.max(3, Math.min(JAR.full, Math.round(s.level * JAR.full + s.wave * 0.6)))
        s.juice.u.rect.value.set(0, 58 - px, 42, px)
        s.juice.u.origin.value.set(-21, px)
        s.juice.at(s.x, JAR.bottom)
        s.top.at(s.x, JAR.bottom + px / stage.ppm)
        if (dt && s.level > 0.08 && Math.random() < dt * 4) fx.dot({ x: s.x + R(-0.4, 0.4), y: JAR.bottom + 0.1, vy: 0.9, life: s.level, size: 1, ramp: i ? 'ice' : 'fire', glow: 0.2 })
      })
      if (dt && Math.random() < dt * (1.6 + hot * 12)) fx.dot({ x: R(-10, 10), y: 8.6, vx: R(-0.9, -0.1), vy: -0.8, g: 0.25, drag: 0.3, sway: 5, size: pick([1, 2, 2]), life: 6, ramp: hot > 0.5 ? 'gold' : 'leaf', glow: 0 })
      // 螢火蟲
      if (dt && Math.random() < dt * 1.8) fx.dot({ x: R(-9, 9), y: R(0.4, 4), vx: R(-0.3, 0.3), vy: R(0.05, 0.3), sway: 1.5, size: 1, life: R(1.5, 3), ramp: ['#d8ff9a', '#f4ffb0', '#a8e86a', '#4a8a5a'], glow: 0.7 })
    }
  }
}
