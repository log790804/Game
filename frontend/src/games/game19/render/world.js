// 場景：陽光草原上的浮島，手繪多層背景（天空、雲、遠山城堡、蘑菇村、樹林）與會歡呼的觀眾。
import { cel, stroke } from '@/shared/arcade2d/paint'
import { createNature } from '@/shared/arcade2d/nature'
import { createScenery } from '@/shared/arcade2d/scenery'

export function createWorld(paint, scene) {
  const { THREE } = paint
  const n = createNature(11)
  const { R, pick } = n
  const scenery = createScenery(paint, scene, n)
  const { tinted } = scenery // 狂熱時間會一起染成夕陽色

  // 島
  const platforms = [[7.5, 420, 26], [1.75, 110, 3], [1.75, 110, 3], [1.9, 115, 3]].map(([half, depth, flowers], i) => {
    const w = half * 200
    const g = new THREE.Group()
    g.add(paint.layer(w * 2 + 90, depth + 130, (x) => n.island(x, w + 14, depth, { flowers }), { oy: 56, order: 50 + (i ? 4 : 0), res: i ? 1.3 : 1 }))
    scene.add(g)
    return g
  })
  // 主島後方的景物：樹、柵欄、小屋與蘑菇
  const deco = new THREE.Group()
  platforms[0].add(deco)
  const prop = (w, h, draw, x, order = 40, res = 1.1) => {
    const m = paint.layer(w, h, draw, { oy: h - 20, order, res })
    m.position.x = x
    deco.add(m)
    tinted.push([m.material, 0.6])
    return m
  }
  const trees = [
    prop(800, 800, (x) => n.tree(x, 0, 0, 620, { tones: ['#1f7452', '#2f9654', '#55b957', '#93d95e', '#d6f68a'] }), -5.9),
    prop(660, 660, (x) => n.tree(x, 0, 0, 500, { tones: ['#b34a78', '#e2719a', '#f79ab8', '#ffc4d4', '#fff0f2'], line: '#7a2f58' }), 6.1)
  ]
  prop(360, 330, (x) => n.mushroomHouse(x, 0, 0, 1.15, '#ff6f5c'), 4.05, 41)
  prop(420, 110, (x) => n.fence(x, -180, 180, 0), -3.2, 42)
  prop(150, 130, (x) => { n.mushroom(x, -24, 0, 1.15, '#ff8a4c'); n.mushroom(x, 32, 0, 0.75, '#ffb84c') }, -7.0, 43)
  prop(150, 120, (x) => { n.mushroom(x, -20, 0, 0.7, '#b58bff'); n.mushroom(x, 26, 0, 1.05, '#8f7bf5') }, 7.0, 43)
  // 指示牌
  prop(150, 170, (x) => {
    cel(x, 'M -8 4 L -7 -110 L 8 -110 L 8 4 Z', { fill: ['#e0a466', '#9a5f3a'], y: [-110, 4], line: '#4e2a2c', lw: 3.5 })
    cel(x, 'M -58 -118 L 44 -122 L 66 -98 L 46 -72 L -56 -76 Z', { fill: ['#ffd89a', '#d8944f'], y: [-122, -72], line: '#4e2a2c', lw: 4 })
    stroke(x, 'M -40 -104 L 22 -106 M -40 -91 L 12 -92', '#8a5030', 4)
  }, 2.0, 41)
  // 背景灌木
  for (const [px, k] of [[-4.6, 1], [-1.4, 0.7], [0.6, 0.6], [5.2, 0.9], [2.9, 0.6]]) prop(300, 150, (x) => n.foliage(x, [[-60 * k, -22 * k, 46 * k], [10, -40 * k, 58 * k], [74 * k, -20 * k, 44 * k]], { leaf: 9 }), px, 44)
  // 前景草叢：擋在角色腳前一點點
  const front = []
  for (let i = 0; i < 9; i += 1) {
    const m = paint.layer(150, 70, (x) => { n.tuft(x, -30, 14, R(26, 36)); n.tuft(x, 22, 16, R(22, 32)); if (i % 2) n.flower(x, 6, -14, 9, pick(['#ff9dbd', '#fff', '#ffd25a']), 26) }, { oy: 52, order: 190 })
    m.position.set(-7.1 + i * 1.78 + R(-0.4, 0.4), -0.16, 0)
    platforms[0].add(m)
    front.push(m)
  }

  // 觀眾：棉花糖精靈，坐在兩側的小浮島
  const critter = [['#fff4e2', '#ffd9b8', '#8a4a3a'], ['#ffd1e0', '#ff93b5', '#8a2f58'], ['#cdeeff', '#7cc6f5', '#23508a'], ['#dff7b0', '#96d65f', '#3f6e2a'], ['#ecdcff', '#b698f2', '#533a8a']].map(([a, b, l], i) => paint.texture(120, 140, (x) => {
    cel(x, i % 2 ? 'M -30 -64 Q -44 -104 -22 -98 Q -10 -90 -8 -70 Z M 30 -64 Q 44 -104 22 -98 Q 10 -90 8 -70 Z' : 'M -4 -74 Q -20 -108 4 -106 Q 22 -100 4 -88 Z', { fill: [a, b], y: [-105, -60], line: l, lw: 4 })
    cel(x, 'M -40 -8 C -48 -50 -30 -78 0 -78 C 30 -78 48 -50 40 -8 Q 20 6 0 2 Q -20 6 -40 -8 Z', { fill: [a, a, b], y: [-78, 4], line: l, lw: 4.5, light: [['M -26 -56 Q -14 -72 4 -70 Q -14 -60 -20 -46 Z', 'rgba(255,255,255,.8)']] })
    x.fillStyle = '#3a1a2c'
    for (const e of [-14, 14]) { x.beginPath(); x.ellipse(e, -42, 4.6, 8, 0, 0, 7); x.fill() }
    x.fillStyle = '#fff'
    for (const e of [-15, 13]) { x.beginPath(); x.arc(e, -45, 2, 0, 7); x.fill() }
    cel(x, 'M -7 -30 Q 0 -26 7 -30 Q 5 -18 0 -18 Q -5 -18 -7 -30 Z', { fill: '#a3304a' })
    x.fillStyle = 'rgba(255,100,120,.4)'
    for (const e of [-26, 26]) { x.beginPath(); x.ellipse(e, -30, 7, 4.5, 0, 0, 7); x.fill() }
  }, { oy: 122, res: 1 }))
  const crowd = []
  const stands = [[-13.4, 1.4, -11, 5], [13.6, 2, -11, 5], [-9.5, 8.6, -18, 4], [10.5, 9, -18, 4]].map(([x, y, z, c]) => {
    const g = new THREE.Group()
    const w = c * 78 + 30
    const base = paint.layer(w * 2 + 80, 260, (k) => n.island(k, w, 120, { flowers: 3 }), { oy: 60, order: 20, res: 0.8 })
    for (let i = 0; i < c; i += 1) {
      const b = paint.sprite(critter[Math.floor(n.rnd() * 5)], { order: 21 })
      b.position.set((i - (c - 1) / 2) * 0.78, 0.02, 0)
      b.userData = { off: R(0, 6), rate: R(0.8, 1.3) }
      scenery.haze(b, 0.3)
      g.add(b)
      crowd.push(b)
      tinted.push([b.material, 0.6])
    }
    scenery.haze(base, 0.42)
    g.add(base)
    tinted.push([base.material, 0.6])
    g.position.set(x, y, z)
    g.scale.setScalar(1.7)
    g.userData = { y, off: R(0, 6) }
    scene.add(g)
    return g
  })

  let cheer = 0
  let hot = 0
  return {
    platforms,
    cheer(v) { cheer = Math.max(cheer, v) },
    update(sim, dt, time, alpha) {
      sim.platforms.forEach((p, i) => { platforms[i].position.set(p.x + p.dx * (alpha - 1), p.y + p.dy * (alpha - 1), 0) })
      hot += ((sim.frenzy ? 1 : 0) - hot) * Math.min(1, dt * 1.5)
      scenery.update(time, hot)
      cheer = Math.max(hot * 0.35, cheer - dt * 0.45)
      for (const b of crowd) {
        const hop = Math.abs(Math.sin(time * (3 + cheer * 6) * b.userData.rate + b.userData.off))
        b.position.y = 0.02 + hop * (0.03 + Math.min(1, cheer) * 0.6)
        const s = 1 + (hop - 0.5) * 0.14 * (1 + cheer)
        b.scale.set(1 / s, s, 1)
      }
      for (const s of stands) s.position.y = s.userData.y + Math.sin(time * 0.6 + s.userData.off) * 0.25
      trees.forEach((t, i) => { t.rotation.z = Math.sin(time * 1.1 + i * 2) * 0.012 })
      front.forEach((t, i) => { t.rotation.z = Math.sin(time * 2 + i) * 0.05 })
    }
  }
}
