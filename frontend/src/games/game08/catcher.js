// 頂著籃子的主角：共用紙娃娃＋籃子，姿勢由速度、狀態與彈簧推算。
import { createAvatar } from '@/shared/arcade2d/avatar'
import { cel } from '@/shared/arcade2d/paint'
import { drawBasketBack, drawBasketFront, drawFruit, TEAM } from './art'
import { GROUND, RIM, RULES, W } from './sim'

export const X = (x) => (x - W / 2) / 100
export const Y = (y) => (GROUND - y) / 100
const SCALE = 0.74
const REST = { hf: [0.24, -0.02], hb: [-0.16, 0.0], ff: [0.12, -0.52, 0], fb: [-0.11, -0.52, 0], rot: 0, sq: 1, hr: 0 }

// 籃內水果由下往上堆：5、4、3
function pilePos(i) {
  if (i < 5) return [(i - 2) * 0.19, 0.02 + (i % 2) * 0.04]
  if (i < 9) return [(i - 6.5) * 0.2, 0.2 + (i % 2) * 0.03]
  return [(i - 10) * 0.21, 0.38]
}

export function createCatcher(paint, id, textures) {
  const { THREE } = paint
  const order = 100 + id * 45
  const av = createAvatar(paint, id, { order, weapon: false })
  const root = new THREE.Group()
  const doll = new THREE.Group()
  doll.scale.setScalar(SCALE)
  doll.add(av.root)
  root.add(doll)

  // 籃子以頭頂為軸心搖晃，籃口固定在判定高度
  const basket = new THREE.Group()
  const REST_Y = RIM / 100 - 0.42
  basket.position.y = REST_Y
  root.add(basket)
  const px = { unit: 100, res: 2.4, flash: av.flash }
  const back = paint.layer(130, 50, drawBasketBack, { ...px, order: order + 33 })
  const front = paint.layer(140, 90, (c) => drawBasketFront(c, id), { ...px, oy: 20, order: order + 43 })
  back.position.y = front.position.y = 0.42
  basket.add(back, front)
  const pile = Array.from({ length: RULES.capacity }, (_, i) => {
    const m = paint.sprite(textures.apple, { unit: 100, order: order + 34 + i * 0.5 })
    const [a, b] = pilePos(i)
    m.position.set(a, 0.42 + b, 0)
    m.rotation.z = ((i * 37) % 10) * 0.07 - 0.32
    m.visible = false
    basket.add(m)
    return { m, pop: 0, type: '' }
  })
  const bomb = paint.sprite(textures.bomb, { unit: 100, order: order + 42 })
  const spark = paint.layer(80, 80, (c) => {
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 38)
    g.addColorStop(0, '#fff'); g.addColorStop(0.3, '#ffe45c'); g.addColorStop(0.6, 'rgba(255,120,30,.55)'); g.addColorStop(1, 'rgba(255,80,20,0)')
    c.fillStyle = g
    c.fillRect(-40, -40, 80, 80)
  }, { unit: 100, order: order + 42.5, add: 0.8 })
  basket.add(bomb, spark)

  const stars = Array.from({ length: 4 }, () => {
    const m = paint.layer(60, 60, (c) => {
      let d = ''
      for (let i = 0; i < 10; i += 1) { const a = (i * Math.PI) / 5 - 1.571; const r = i % 2 ? 11 : 24; d += `${i ? 'L' : 'M'} ${Math.cos(a) * r} ${Math.sin(a) * r} ` }
      cel(c, `${d}Z`, { fill: ['#fff6a8', '#ffc02e'], y: [-20, 20], line: '#a8621a', lw: 3 })
    }, { order: 198, unit: 220 })
    root.add(m)
    return m
  })
  const ice = paint.layer(150, 170, (c) => {
    cel(c, 'M -52 70 L -66 20 L -54 -52 L -20 -74 L 26 -70 L 60 -40 L 64 26 L 48 70 Z', { fill: ['rgba(235,252,255,.75)', 'rgba(130,215,250,.5)'], y: [-70, 70], line: 'rgba(60,150,210,.75)', lw: 2.5, light: [['M -46 -40 L -22 -62 L -30 40 L -50 30 Z M 20 -56 L 34 -50 L 20 30 L 12 20 Z', 'rgba(255,255,255,.65)']] })
  }, { unit: 100, order: 191, res: 2 })
  ice.position.y = 0.62
  const bubble = paint.layer(230, 230, (c) => {
    const g = c.createRadialGradient(-20, -26, 10, 0, 0, 108)
    g.addColorStop(0, 'rgba(255,255,255,.05)'); g.addColorStop(0.75, 'rgba(255,226,120,.25)'); g.addColorStop(0.95, 'rgba(255,236,150,.95)'); g.addColorStop(1, 'rgba(255,255,255,0)')
    c.fillStyle = g
    c.beginPath(); c.arc(0, 0, 110, 0, 7); c.fill()
    c.fillStyle = 'rgba(255,255,255,.85)'
    c.beginPath(); c.ellipse(-52, -64, 24, 10, -0.7, 0, 7); c.fill()
  }, { unit: 100, order: 192, add: 0.3 })
  bubble.position.y = 0.78
  root.add(ice, bubble)

  const cur = JSON.parse(JSON.stringify(REST))
  let squash = 0
  let squashV = 0
  let sway = 0
  let swayV = 0
  let dip = 0
  let dipV = 0
  let run = 0
  let wave = 0
  let flashA = 0
  let hurtT = 0
  let joy = 0
  let turn = id ? -1 : 1

  return {
    root,
    team: TEAM[id],
    squash(v) { squashV += v },
    // 接到東西：籃子往下一沉再彈回
    bump(k = 1) { dipV -= 3.4 * k; joy = 0.45 },
    hurt() { flashA = 1; hurtT = 0.45; squashV -= 7; swayV += 5 * (Math.random() < 0.5 ? -1 : 1) },
    update(cat, dt, time, alpha, { win = false, lose = false } = {}) {
      root.position.set(X(cat.px + (cat.x - cat.px) * alpha), Y(cat.py + (cat.y - cat.py) * alpha), 0)
      const vx = cat.vx / 100
      const vy = -cat.vy / 100
      const speed = Math.abs(vx)
      const stunned = cat.stun > 0
      root.visible = !(cat.safe > 0 && !stunned && Math.sin(time * 36) > 0.45)
      const full = cat.basket.length / RULES.capacity
      const T = JSON.parse(JSON.stringify(REST))
      let snap = 20
      let mood = 'idle'
      const breathe = Math.sin(time * (3.2 + full * 4) + id)
      if (stunned) {
        Object.assign(T, { hf: [0.38, 0.32], hb: [-0.24, 0.34], ff: [0.28, -0.46, 0.4], fb: [-0.12, -0.52, -0.2], rot: 0.22 + Math.sin(time * 30) * 0.05, sq: 0.94 })
        mood = 'dizzy'
        snap = 40
      } else if (cat.dash > 0) {
        Object.assign(T, { hf: [0.46, 0.16], hb: [0.3, 0.1], ff: [0.34, -0.5, 0.2], fb: [-0.44, -0.4, -0.9], rot: -0.42, sq: 1.06 })
        mood = 'fight'
        snap = 60
      } else if (cat.throwT > 0) {
        Object.assign(T, { hf: [0.5, 0.26], hb: [-0.2, 0.12], ff: [0.28, -0.52], fb: [-0.26, -0.5, -0.3], rot: -0.2 })
        mood = 'fight'
        snap = 50
      } else if (!cat.ground) {
        const up = vy > 0
        T.ff = up ? [0.2, -0.36, 0.25] : [0.16, -0.54, -0.2]
        T.fb = up ? [-0.18, -0.55, -0.55] : [-0.14, -0.46, -0.5]
        T.hf = up ? [0.3, 0.36] : [0.36, 0.42]
        T.hb = up ? [-0.22, 0.3] : [-0.26, 0.4]
        T.sq = 1 + Math.min(0.12, Math.abs(vy) * 0.012)
        T.rot = -0.08 * Math.sign(vx * cat.face || 1) * Math.min(1, speed / 4)
      } else if (speed > 0.5) {
        run += speed * dt * 2.7
        const s = Math.sin(run)
        const c = Math.cos(run)
        T.ff = [s * 0.3, -0.52 + Math.max(0, c) * 0.2, s < 0 ? s * 0.9 : s * 0.3]
        T.fb = [-s * 0.3, -0.52 + Math.max(0, -c) * 0.2, s > 0 ? -s * 0.9 : -s * 0.3]
        T.hf = [0.24 - s * 0.16, 0.02 + full * 0.34]
        T.hb = [-0.1 + s * 0.22, 0.02 + full * 0.3]
        T.rot = -0.13 + full * 0.06
        T.sq = 1 + Math.abs(c) * 0.05 - 0.02
        snap = 32
      } else {
        T.hf = [0.26, 0.02 + breathe * 0.02 + full * 0.34]
        T.hb = [-0.18, 0.02 + breathe * 0.02 + full * 0.34]
        T.sq = 1 + breathe * 0.016
      }
      if (full >= 0.8 && mood === 'idle') mood = 'charge'
      if (cat.bomb && mood !== 'dizzy') {
        T.hf = [0.34, 0.4 + Math.sin(time * 26) * 0.08]
        T.hb = [-0.26, 0.4 - Math.sin(time * 26) * 0.08]
        mood = 'hurt'
      }
      if (win) {
        const s = Math.abs(Math.sin(time * 6))
        Object.assign(T, { hf: [0.3, 0.5 + s * 0.1], hb: [-0.24, 0.48 + s * 0.1], sq: 0.94 + s * 0.12 })
        root.position.y += s * 0.4
        mood = 'happy'
      } else if (lose) {
        Object.assign(T, { hf: [0.2, -0.24], hb: [0.02, -0.26], rot: -0.2, sq: 0.9 })
        mood = 'hurt'
      }

      const k = 1 - Math.exp(-snap * dt)
      for (const key of ['hf', 'hb', 'ff', 'fb']) for (let i = 0; i < 3; i += 1) cur[key][i] = (cur[key][i] ?? 0) + ((T[key][i] ?? 0) - (cur[key][i] ?? 0)) * k
      for (const key of ['rot', 'sq']) cur[key] += (T[key] - cur[key]) * k
      // 彈簧以小步積分，低幀率也不會發散
      for (let left = dt; left > 1e-6; left -= 1 / 120) {
        const h = Math.min(left, 1 / 120)
        squashV += (-squash * 420 - squashV * 20) * h
        squash += squashV * h
        swayV += ((-vx * 0.026 - sway) * 170 - swayV * 8) * h
        sway += swayV * h
        dipV += (-dip * 480 - dipV * 17) * h
        dip += dipV * h
      }
      const sq = Math.max(0.6, Math.min(1.35, cur.sq + squash))
      turn += (cat.face - turn) * (1 - Math.exp(-34 * dt))
      const face = Math.abs(turn) < 0.22 ? 0.22 * (Math.sign(turn) || 1) : turn
      av.flip.scale.set(face / Math.sqrt(sq), sq, 1)
      av.pivot.rotation.z = cur.rot
      av.head.rotation.z = -cur.rot * 0.7
      av.body.position.y = T.ff[1] > -0.5 ? 0 : (Math.abs(cur.ff[0]) + Math.abs(cur.fb[0])) * -0.05
      const wind = Math.min(1, (speed + Math.abs(vy) * 0.5) / 5)
      wave += dt * (4 + wind * 14)
      av.tails.forEach((j, i) => { j.rotation.z = (1 - wind) * (i ? 0.08 : 1.05) - (i ? 0 : vy * 0.05 * wind) + Math.sin(wave - i * 1.1) * (0.07 + wind * 0.13) })
      av.backHair.rotation.z = -wind * 0.26 + Math.sin(wave * 0.6) * (0.03 + wind * 0.05) + Math.max(-0.3, Math.min(0.3, vy * 0.025))
      av.pose(cur, 0)

      hurtT = Math.max(0, hurtT - dt)
      joy = Math.max(0, joy - dt)
      if (mood !== 'dizzy' && hurtT > 0) mood = 'hurt'
      else if (mood === 'idle' && joy > 0) mood = 'happy'
      else if (mood === 'idle' && Math.sin(time * 1.3 + id * 2) > 0.985) mood = 'blink'
      av.face(mood)

      // 籃子跟著頭移動
      const lean = -cur.rot * cat.face
      basket.position.set(lean * 0.55, REST_Y * (0.55 + 0.45 * sq) + dip * 0.6, 0)
      basket.rotation.z = Math.max(-0.4, Math.min(0.4, sway - lean * 0.5))
      pile.forEach((p, i) => {
        const type = cat.basket[i] ?? ''
        if (type !== p.type) {
          p.type = type
          if (type) p.m.material.uniforms.map.value = textures[type]
          p.pop = 1
        }
        p.m.visible = !!type
        p.pop = Math.max(0, p.pop - dt * 6)
        p.m.scale.setScalar(0.33 * (1 + Math.sin(p.pop * Math.PI) * 0.45))
        p.m.position.x = pilePos(i)[0] - sway * (pilePos(i)[1] + 0.1) * 0.6
      })
      bomb.visible = spark.visible = !!cat.bomb
      if (cat.bomb) {
        const n = cat.basket.length
        const by = 0.52 + (n > 9 ? 0.52 : n > 5 ? 0.36 : n ? 0.2 : 0)
        const hot = cat.bomb.fuse < 0.8
        const s = 0.52 * (1 + Math.max(0, Math.sin(cat.bomb.fuse * (hot ? 46 : 20))) * (hot ? 0.24 : 0.1))
        bomb.position.set(0, by, 0)
        bomb.scale.setScalar(s)
        spark.position.set(0.36 * s, by + 0.5 * s, 0)
        spark.scale.setScalar(0.7 + Math.random() * 0.5)
        const u = bomb.material.uniforms.tint.value
        const red = hot && Math.sin(cat.bomb.fuse * 46) > 0
        u.setRGB(red ? 2.4 : 1, red ? 0.7 : 1, red ? 0.7 : 1)
      }
      stars.forEach((s, i) => {
        s.visible = stunned
        const a = time * 7 + i * 1.571
        s.position.set(Math.cos(a) * 0.55, 1.72 + Math.sin(a) * 0.12, 0)
      })
      ice.visible = cat.frozen > 0
      ice.material.uniforms.opacity.value = Math.min(1, cat.frozen * 2)
      bubble.visible = cat.shield
      bubble.scale.setScalar(1 + Math.sin(time * 5) * 0.02)

      flashA = Math.max(0, flashA - dt * 7)
      const v = av.flash.value
      if (flashA > 0) v.set(1, flashA > 0.45 ? 1 : 0.3, flashA > 0.45 ? 1 : 0.25, flashA > 0.45 ? 0.95 : flashA)
      else if (cat.magnet > 0) v.set(0.8, 0.6, 1, 0.14 + 0.1 * Math.sin(time * 10))
      else v.w = 0
    }
  }
}
