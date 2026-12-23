// 把模擬狀態畫成手繪風果園，並把事件轉成特效與鏡頭震動。
import { createStage2d } from '@/shared/arcade2d/stage'
import { createNature } from '@/shared/arcade2d/nature'
import { drawAwning, DRAW, drawCanopy, drawChute, drawFar, drawFront, drawFruit, drawGround, drawJar, drawMelon, drawOrchard, drawPlatform, drawSails, drawSky, drawStall, JUICE, TEAM } from './art'
import { createCatcher, X, Y } from './catcher'
import { GROUND, H, PLATFORMS, RIM, W } from './sim'

const R = (a, b) => a + Math.random() * (b - a)
const STALL_X = [80, W - 80]
const JAR_FULL = 2400 // 玻璃罐裝滿所需分數，只影響畫面

export function createView(THREE, canvas, { calm = false } = {}) {
  const stage = createStage2d(THREE, canvas, { calm, view: [W / 100, H / 100], center: [0, (GROUND - H / 2) / 100], background: '#8ed0f4' })
  const { paint, fx, scene } = stage
  const n = createNature(23)
  const add = (m, order) => { if (order != null) m.renderOrder = order; scene.add(m); return m }
  // 以整個畫面的像素座標繪製的圖層
  const full = (draw, order, opts = {}) => {
    const m = paint.layer(W + 120, H + 60, (c) => draw(c, n), { ox: 60, oy: 30, unit: 100, order, res: 1.6, ...opts })
    m.position.set(X(0), Y(0), 0)
    return add(m)
  }

  const warm = [] // 狂熱時間會染成夕陽色的圖層
  warm.push(full(drawSky, 0, { res: 0.5 }))
  const cloudTex = [0, 1, 2].map(() => paint.texture(420, 200, (c) => n.cloud(c, 380, 140), { oy: 150, res: 1 }))
  const clouds = Array.from({ length: 6 }, (_, i) => {
    const m = add(paint.sprite(cloudTex[i % 3], { unit: 100 / R(0.5, 0.95), order: 2, opacity: 0.92 }))
    m.position.y = Y(R(130, 300))
    warm.push(m)
    return { m, x: i * 2.9, v: R(0.06, 0.16) }
  })
  warm.push(full(drawFar, 4))
  const sails = add(paint.layer(120, 120, drawSails, { unit: 162, order: 5 }))
  sails.position.set(X(252), Y(470 - 62), 0)
  warm.push(sails, full(drawOrchard, 10))
  full(drawGround, 50)
  for (const p of PLATFORMS) {
    const m = add(paint.layer(p.w + 60, 170, (c) => drawPlatform(c, n, p), { oy: 40, unit: 100, order: 52 }))
    m.position.set(X(p.x), Y(p.y), 0)
  }

  // 果汁攤與會漲高的果汁
  const stalls = STALL_X.map((sx, i) => {
    const g = new THREE.Group()
    g.position.set(X(sx), 0, 0)
    const juice = paint.layer(48, 60, (c) => {
      const grd = c.createLinearGradient(0, -60, 0, 0)
      grd.addColorStop(0, '#ffe08a'); grd.addColorStop(0.12, i ? '#6fc3ff' : '#ff8fb0'); grd.addColorStop(1, i ? '#2f7be6' : '#e83a72')
      c.fillStyle = grd
      c.beginPath(); c.roundRect(-22, -58, 44, 58, 5); c.fill()
    }, { oy: 60, unit: 100, order: 57 })
    const jar = new THREE.Group()
    const glass = paint.layer(70, 90, drawJar, { oy: 82, unit: 100, order: 58 })
    juice.position.y = 0.02
    jar.add(juice, glass)
    jar.position.y = 0.76
    const awning = paint.layer(200, 90, (c) => drawAwning(c, i), { oy: 245, unit: 100, order: 59 })
    g.add(paint.layer(190, 210, (c) => drawStall(c, i), { oy: 200, unit: 100, order: 56 }), jar, awning)
    scene.add(g)
    return { g, jar, juice, awning, level: 0, pulse: 0, pv: 0 }
  })

  full(drawCanopy, 86, { res: 1.4 })
  full(drawFront, 194, { res: 1.2 })

  /* ---------- 物件 ---------- */
  const textures = {}
  for (const type in DRAW) textures[type] = paint.texture(170, 170, (c) => drawFruit(c, type), { res: 1.2 })
  const free = []
  const live = new Map()
  function take(it) {
    const m = free.pop() ?? add(paint.sprite(textures.apple, { unit: 100 }))
    m.material.uniforms.map.value = textures[it.type]
    m.visible = true
    live.set(it.id, m)
    return m
  }
  const shadowTex = paint.texture(120, 40, (c) => {
    c.save()
    c.scale(1, 0.28)
    const g = c.createRadialGradient(0, 0, 6, 0, 0, 58)
    g.addColorStop(0, 'rgba(24,60,40,.62)'); g.addColorStop(0.65, 'rgba(24,60,40,.4)'); g.addColorStop(1, 'rgba(24,60,40,0)')
    c.fillStyle = g
    c.beginPath(); c.arc(0, 0, 58, 0, 7); c.fill()
    c.restore()
  })
  const ringTex = ['#ff3b30', '#ffd23f'].map((col) => paint.texture(120, 44, (c) => {
    c.save()
    c.scale(1, 0.3)
    c.strokeStyle = col
    c.lineWidth = 11
    c.beginPath(); c.arc(0, 0, 48, 0, 7); c.stroke()
    c.restore()
  }))
  const shadows = Array.from({ length: 44 }, () => add(paint.sprite(shadowTex, { unit: 100, order: 64 })))
  const warns = Array.from({ length: 10 }, () => add(paint.sprite(ringTex[0], { unit: 100, order: 65 })))
  const halos = Array.from({ length: 6 }, () => add(paint.layer(180, 180, (c) => {
    const g = c.createRadialGradient(0, 0, 10, 0, 0, 86)
    g.addColorStop(0, 'rgba(255,244,150,.95)'); g.addColorStop(0.5, 'rgba(255,214,80,.4)'); g.addColorStop(1, 'rgba(255,210,70,0)')
    c.fillStyle = g
    c.fillRect(-90, -90, 180, 180)
  }, { unit: 100, order: 95, add: 0.8, res: 0.6 })))
  // 腳下的隊伍色圈
  const marks = [0, 1].map((i) => add(paint.layer(150, 50, (c) => {
    c.save()
    c.scale(1, 0.28)
    const g = c.createRadialGradient(0, 0, 8, 0, 0, 68)
    g.addColorStop(0, 'rgba(24,60,40,.6)'); g.addColorStop(1, 'rgba(24,60,40,0)')
    c.fillStyle = g
    c.beginPath(); c.arc(0, 0, 68, 0, 7); c.fill()
    c.strokeStyle = TEAM[i].main
    c.lineWidth = 9
    c.beginPath(); c.arc(0, 0, 54, 0, 7); c.stroke()
    c.restore()
  }, { unit: 100, order: 66 })))

  const melon = new THREE.Group()
  const melonArt = [0, 1, 2, 3].map((k) => paint.layer(190, 190, (c) => drawMelon(c, k), { oy: 176, unit: 100, order: 97 }))
  const chute = paint.layer(260, 260, drawChute, { oy: 372, unit: 100, order: 96 })
  melon.add(chute, ...melonArt)
  melon.visible = false
  scene.add(melon)
  let melonSq = 0
  let melonV = 0

  const catchers = [0, 1].map((i) => {
    const c = createCatcher(paint, i, textures)
    scene.add(c.root)
    return c
  })

  // 從籃子飛進果汁罐的水果
  const flyers = []
  function fly(type, x, y, id, n) {
    const m = free.pop() ?? add(paint.sprite(textures.apple, { unit: 100 }))
    m.material.uniforms.map.value = textures[type]
    m.renderOrder = 193
    m.visible = true
    flyers.push({ m, type, id, n, t: 0, x, y, tx: X(STALL_X[id]), ty: 1.35 })
  }
  // 地面果漬
  const stains = Array.from({ length: 16 }, () => {
    const m = add(paint.layer(110, 40, (c) => {
      c.fillStyle = '#fff'
      for (const [a, b, r] of [[0, 0, 24], [-24, 3, 13], [25, 2, 14], [-42, 5, 6], [43, 6, 6], [10, 8, 13], [-10, 8, 12]]) { c.beginPath(); c.ellipse(a, b, r, r * 0.42, 0, 0, 7); c.fill() }
    }, { unit: 100, order: 63 }))
    m.visible = false
    return { m, t: 9 }
  })
  let stainI = 0
  function juicy(x, y, type, count = 12, power = 1) {
    const color = JUICE[type] ?? '#ffffff'
    for (let i = 0; i < count; i += 1) {
      const a = R(0.15, Math.PI - 0.15)
      const s = R(1.2, 4.6) * power
      fx.front.add('drop', { x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 13, drag: 0.6, size: R(0.05, 0.12), life: R(0.35, 0.65), color, aim: false, a: R(-0.5, 0.5) })
    }
    fx.front.add('smoke', { x, y, size: 0.22, grow: 1.1, life: 0.24, color, alpha: 0.55 })
  }
  function leaves(x, y, count) {
    for (let i = 0; i < count; i += 1) fx.front.add('leaf', { x: x + R(-0.3, 0.3), y, vx: R(-0.7, 0.7), vy: R(-0.4, 0.5), g: 1.7, drag: 1.4, sway: 7, size: R(0.06, 0.12), spin: R(-4, 4), life: R(1, 1.8), color: ['#6cc64f', '#a5e05f', '#3fa050'][i % 3] })
  }

  let hot = 0
  let time = 0
  const day = new THREE.Color(1, 1, 1)
  const dusk = new THREE.Color(1, 0.74, 0.58)

  function event(e, sim) {
    const x = X(e.x ?? 0)
    const y = Y(e.y ?? 0)
    const team = TEAM[e.id]
    switch (e.type) {
      case 'drop': leaves(x, y + 0.25, 3); break
      case 'jump': catchers[e.id].squash(3.4); fx.dust(x, y, 4, 0.5); break
      case 'land':
        catchers[e.id].squash(-Math.min(6, e.v / 170))
        fx.dust(x, y, 4 + Math.round(e.v / 260), 0.55)
        break
      case 'dash':
        catchers[e.id].squash(2.5)
        fx.dust(x - e.dir * 0.3, y, 8, 0.8)
        fx.ring(x - e.dir * 0.2, y + 0.7, 0.9, team.light, 0.25)
        break
      case 'catch': {
        const gold = e.fruit === 'golden'
        catchers[e.id].bump(gold ? 1.8 : 1)
        juicy(x, y, e.fruit, gold ? 16 : 6, 0.75)
        fx.ring(x, y, gold ? 1.5 : 0.8, gold ? '#fff0a0' : team.light, 0.26, true)
        if (gold) { fx.burst(x, y, 0.7, '#ffd23f'); fx.word('黃金果！', '#ffc02e', x, y + 0.8, 0.8) }
        if (e.tier) {
          fx.word(`分數 ×${e.tier}`, e.tier > 2 ? '#ff7a2e' : '#ffc02e', x, y + 0.95, e.tier > 2 ? 1.05 : 0.85)
          fx.circle(x, y - 0.6, 1.2, e.tier > 2 ? '#ffb040' : team.light, 0.7)
        } else if (e.full) fx.word('滿了！', '#ff5b4a', x, y + 0.95, 0.95)
        break
      }
      case 'power':
        catchers[e.id].bump(1.4)
        fx.circle(x, y - 0.6, 1.5, JUICE[e.power], 0.8)
        fx.word({ magnet: '磁鐵！', freeze: '冰凍對手！', shield: '護盾！' }[e.power], JUICE[e.power], x, y + 0.9, 0.9)
        for (let i = 0; i < 10; i += 1) fx.glint(x, y - 0.4, JUICE[e.power])
        if (e.power === 'freeze') {
          const f = sim.cats[1 - e.id]
          for (let i = 0; i < 16; i += 1) fx.front.add('shard', { x: X(f.x), y: Y(f.y) + 0.7, vx: R(-4, 4), vy: R(-1, 5), g: 9, drag: 1.4, size: R(0.08, 0.17), spin: R(-9, 9), life: 0.6, color: '#c9f3ff', add: 0.4 })
          fx.ring(X(f.x), Y(f.y) + 0.7, 1.8, '#c9f3ff', 0.4)
        }
        break
      case 'bounce': juicy(x, y + 0.08, e.fruit, 3, 0.5); break
      case 'splat': {
        juicy(x, y + 0.08, e.fruit, e.hit ? 18 : 11, e.hit ? 1.4 : 0.9)
        if (e.hit) fx.burst(x, y, 0.7, JUICE[e.fruit])
        else if (!e.wall && !e.power) {
          const s = stains[stainI]
          stainI = (stainI + 1) % stains.length
          s.t = 0
          s.m.position.set(x, 0.01, 0)
          s.m.material.uniforms.tint.value.setStyle(JUICE[e.fruit], THREE.LinearSRGBColorSpace)
        }
        break
      }
      case 'hurt': {
        catchers[e.id].hurt()
        const k = e.how === 'boom' ? 0.7 : e.how === 'dash' ? 0.6 : 0.3
        fx.hit(x, y, k, e.dir < 0 ? Math.PI - 0.4 : 0.4, TEAM[1 - e.id].main)
        fx.sweat(x, y + 0.3, e.dir, 6)
        stage.shake(k * 0.8)
        if (e.lost) fx.word(`掉 ${e.lost} 顆`, '#ff5b4a', x, y + 1.35, 0.85)
        break
      }
      case 'clash':
        fx.burst(x, y, 1.2, '#ffd23f')
        fx.ring(x, y, 2.4, '#fff3c0', 0.35)
        fx.word('互撞！', '#ffc02e', x, y + 0.8, 1)
        stage.shake(0.55)
        break
      case 'stomp':
        fx.burst(x, y, 0.8, team.main)
        fx.ring(x, y, 1.3, '#fff3c0', 0.28, true)
        if (e.n) fx.word(`偷走 ${e.n} 顆`, team.main, x, y + 0.75, 0.9)
        stage.shake(0.25)
        break
      case 'block':
        fx.ring(x, y, 2, '#ffe98a', 0.4)
        for (let i = 0; i < 14; i += 1) fx.front.add('shard', { x, y, vx: R(-6, 6), vy: R(-2, 6), g: 10, drag: 1.4, size: R(0.08, 0.17), spin: 9, life: 0.55, color: '#ffe98a', add: 0.4 })
        fx.word('擋住了！', '#ffc02e', x, y + 1.2, 0.85)
        break
      case 'throw': fx.lines(x, y - 0.3, sim.cats[e.id].face > 0 ? 0 : Math.PI, 4, 0.7, '#ffffff', 0.25); break
      case 'gotBomb': catchers[e.id].bump(1.6); fx.word(e.passes ? '接住！丟回去！' : '快丟出去！', '#ff5b4a', x, y + 1.1, 0.95); break
      case 'throwBomb': fx.word('接好！', team.main, x, y + 0.6, 0.8); fx.ring(x, y, 0.8, '#ffd9a0', 0.2); break
      case 'bombLand': fx.dust(x, y - 0.2, 5, 0.5); break
      case 'boom':
        fx.boom(x, y)
        fx.word('砰！', '#ff7a2e', x, y + 0.8, 1.5)
        stage.shake(0.95)
        break
      case 'melonLand':
        fx.dust(x, y, 18, 1.3)
        fx.crack(x, 0.02, 1.1)
        melonV -= 9
        stage.shake(0.6)
        break
      case 'melonHit':
        fx.hit(x, y, 0.4, Math.PI / 2, '#5fc05a')
        juicy(x, y, 'cherry', 10, 1.1)
        melonV += 7
        stage.shake(0.35)
        break
      case 'melonBurst':
        fx.boom(x, y)
        juicy(x, y, 'apple', 46, 2)
        fx.word('大爆汁！', '#ff4b6a', x, y + 1.2, 1.7)
        fx.circle(x, y, 2.6, '#ffb0a0', 0.9)
        stage.shake(0.9)
        break
      case 'bank': fly(e.fruit, x, y, e.id, e.n); break
      case 'banked': {
        const s = stalls[e.id]
        const gx = s.g.position.x + (e.id ? -0.35 : 0.35)
        fx.number(gx, 2.55, `+${e.sum}`, { by: e.id, crit: e.mult > 1 })
        if (e.mult > 1) {
          fx.word(e.mult > 2 ? `大豐收 ×${e.mult}` : `豐收 ×${e.mult}`, e.mult > 2 ? '#ff7a2e' : '#ffc02e', gx + (e.id ? -0.35 : 0.35), 3.35, e.mult > 2 ? 1.3 : 1)
          fx.circle(s.g.position.x, 1.1, e.mult, team.light, 0.9)
          for (let i = 0; i < e.mult * 8; i += 1) fx.front.add('star', { x: s.g.position.x, y: 1.5, vx: R(-4, 4), vy: R(3, 8), g: 12, drag: 0.8, size: R(0.08, 0.16), spin: R(-9, 9), life: R(0.6, 1), color: ['#ffd24a', team.main, '#fffbe8'][i % 3] })
          stage.shake(0.12 * e.mult)
        }
        break
      }
      case 'final':
        fx.ko(x, y, team.main, team.light)
        stage.focus(x, y, 0.9, 1.5)
        stage.shake(0.8)
        break
      case 'over':
        if (e.winner >= 0) {
          const c = sim.cats[e.winner]
          fx.circle(X(c.x), Y(c.y) + 0.8, 2.2, TEAM[e.winner].light, 1.4)
          stage.focus(X(c.x) * 0.6, 1.9, 2.2, 1.35)
        }
        break
      default:
    }
  }

  function objects(sim, dt, alpha) {
    const seen = new Set()
    let si = 0
    let wi = 0
    let hi = 0
    for (const it of sim.items) {
      const m = live.get(it.id) ?? take(it)
      seen.add(it.id)
      const x = X(it.px + (it.x - it.px) * alpha)
      let y = Y(it.py + (it.y - it.py) * alpha)
      let k = it.r / 50
      let rot = -it.rot
      m.renderOrder = it.kind === 'shot' || it.avoid >= 0 || it.kind === 'bomb' ? 190 : 98
      if (it.hang > 0) {
        // 掉落前先在枝頭抖動，讓玩家有時間判讀
        const u = 1 - Math.max(0, it.hang) / 0.6
        k *= Math.min(1, u * 2.2)
        rot = Math.sin(time * 40) * 0.22 * u
        y += (1 - Math.min(1, u * 2)) * 0.25
      }
      if (it.kind === 'power') { k *= 1.15; rot = Math.sin(time * 4 + it.id) * 0.18 }
      if (it.kind === 'bomb') {
        k *= 1.1 + Math.max(0, Math.sin(time * 22)) * (it.rest ? 0.28 : 0.08)
        if (Math.random() < dt * 40) fx.front.add('glow', { x: x + 0.2, y: y + 0.28, vx: R(-0.6, 0.6), vy: R(0.4, 1.6), size: 0.1, life: 0.3, color: '#ff9a3c', add: 0.8 })
      }
      const fast = it.kind === 'shot' || (it.kind === 'bomb' && it.owner >= 0 && !it.rest)
      if (fast && dt) fx.trail(x, y, 0.13, it.kind === 'shot' ? JUICE[it.type] : '#ffb27a')
      const stretch = it.hang > 0 || fast ? 0 : Math.min(0.1, Math.abs(it.vy) / 7000)
      m.position.set(x, y, 0)
      m.rotation.z = rot
      m.scale.set(k * (1 - stretch), k * (1 + stretch), 1)
      if ((it.type === 'golden' || it.kind === 'power') && hi < halos.length) {
        const h = halos[hi++]
        h.visible = true
        h.position.set(x, y, 0)
        h.scale.setScalar(0.75 + Math.sin(time * 7) * 0.07)
        if (it.type === 'golden' && Math.random() < dt * 14) fx.glint(x, y, '#ffe98a')
      }
      // 地面落點：影子越大代表越接近；炸彈是紅圈，黃金果是金圈
      const near = Math.max(0.25, 1 - (GROUND - it.y) / 620)
      if (si < shadows.length) {
        const s = shadows[si++]
        s.visible = true
        s.position.set(x, 0.0, 0)
        s.scale.setScalar(near * 0.62)
      }
      if ((it.kind === 'bomb' || it.type === 'golden') && wi < warns.length) {
        const w = warns[wi++]
        w.visible = true
        w.material.uniforms.map.value = ringTex[it.kind === 'bomb' ? 0 : 1]
        w.position.set(x, 0.0, 0)
        w.scale.setScalar((it.rest ? 3.2 + Math.sin(time * 26) * 0.2 : 0.9) * (0.92 + Math.sin(time * 14) * 0.08))
      }
    }
    for (; si < shadows.length; si += 1) shadows[si].visible = false
    for (; wi < warns.length; wi += 1) warns[wi].visible = false
    for (; hi < halos.length; hi += 1) halos[hi].visible = false
    for (const [id, m] of live) {
      if (seen.has(id)) continue
      m.visible = false
      live.delete(id)
      free.push(m)
    }
  }

  return {
    event,
    reset() {
      hot = 0
      flyers.splice(0).forEach((f) => { f.m.visible = false; free.push(f.m) })
      stains.forEach((s) => { s.t = 9 })
      stalls.forEach((s) => { s.level = 0 })
    },
    frame(sim, dt, alpha, real) {
      time += dt
      objects(sim, dt, alpha)
      sim.cats.forEach((c, i) => {
        const over = sim.phase === 'over' && sim.winner >= 0
        catchers[i].update(c, dt, time, alpha, { win: over && sim.winner === i, lose: over && sim.winner !== i })
        const root = catchers[i].root.position
        let floor = 0
        for (const p of PLATFORMS) if (Math.abs(c.x - p.x) < p.w / 2 && c.y <= p.y + 2) floor = Y(p.y)
        marks[i].position.set(root.x, floor, 0)
        marks[i].scale.setScalar(Math.max(0.45, 1 - (root.y - floor) * 0.3))
        if (!dt) return
        if (c.dash > 0) {
          fx.trail(root.x, root.y + 0.7, 0.42, TEAM[i].main)
          if (Math.random() < dt * 60) fx.lines(root.x - c.face * 0.5, root.y + R(0.2, 1.3), c.face > 0 ? Math.PI : 0, 1, 0.8, '#ffffff', 0.02)
        }
        if (c.ground && Math.abs(c.vx) > 300 && Math.random() < dt * 9) fx.dust(root.x - c.face * 0.2, root.y, 1, 0.4)
        if (c.magnet > 0 && Math.random() < dt * 26) fx.gather(root.x, root.y + RIM / 100, '#d9a8ff', 0.5)
        if (c.frozen > 0 && Math.random() < dt * 12) fx.front.add('flare', { x: root.x + R(-0.5, 0.5), y: root.y + R(0, 1.4), vy: -0.4, size: 0.12, life: 0.5, a: 0, color: '#d8f6ff', add: 0.8 })
        if (c.basket.length >= 10 && Math.random() < dt * 7) fx.glint(root.x, root.y + 1.6, '#ffd24a')
      })

      stalls.forEach((s, i) => {
        s.level += (Math.min(1, sim.cats[i].score / JAR_FULL) - s.level) * (1 - Math.exp(-dt * 6))
        s.pv += (-s.pulse * 300 - s.pv * 12) * Math.min(dt, 1 / 60)
        s.pulse += s.pv * Math.min(dt, 1 / 60)
        s.jar.scale.set(1 - s.pulse, 1 + s.pulse, 1)
        s.juice.scale.y = 0.04 + s.level * 0.96
        s.awning.scale.y = 1 + Math.sin(time * 2 + i) * 0.006
      })
      for (let i = flyers.length - 1; i >= 0; i -= 1) {
        const f = flyers[i]
        f.t += dt / 0.3
        const u = Math.min(1, f.t)
        f.m.position.set(f.x + (f.tx - f.x) * u, f.y + (f.ty - f.y) * u + Math.sin(u * Math.PI) * 0.7, 0)
        f.m.rotation.z = u * 7
        f.m.scale.setScalar(0.4 * (1 - u * 0.35))
        if (u < 1) continue
        flyers.splice(i, 1)
        f.m.visible = false
        free.push(f.m)
        juicy(f.tx, f.ty, f.type, 5, 0.8)
        stalls[f.id].pv += 2.6
      }
      for (const s of stains) {
        s.t += dt
        s.m.visible = s.t < 5
        s.m.material.uniforms.opacity.value = Math.min(0.8, (5 - s.t) * 0.5)
        s.m.scale.setScalar(Math.min(1, 0.5 + s.t * 6))
      }

      const m = sim.melon
      melon.visible = !!m
      if (m) {
        melonV += (-melonSq * 260 - melonV * 9) * Math.min(dt, 1 / 60)
        melonSq += melonV * Math.min(dt, 1 / 60)
        melonSq = Math.max(-0.3, Math.min(0.3, melonSq))
        melon.position.set(X(m.x), Y(m.py + (m.y - m.py) * alpha), 0)
        melon.rotation.z = m.landed ? Math.sin(time * 40) * Math.max(0, 0.25 - m.hitT) * 0.4 : Math.sin(time * 1.8) * 0.07
        melon.scale.set(1 - melonSq, 1 + melonSq, 1)
        const k = m.hp > 5 ? 0 : m.hp > 3 ? 1 : m.hp > 1 ? 2 : 3
        melonArt.forEach((a, i) => { a.visible = i === k })
        chute.visible = !m.landed
      }

      for (const c of clouds) c.m.position.x = ((c.x + time * c.v) % 17.4) - 8.7
      sails.rotation.z = -time * 0.6
      hot += ((sim.frenzy || sim.sudden ? 1 : 0) - hot) * (1 - Math.exp(-dt * 1.2))
      for (const w of warm) w.material.uniforms.tint.value.copy(day).lerp(dusk, hot)
      if (dt && Math.random() < dt * (1.4 + hot * 9)) fx.back.add('leaf', { x: R(-6.4, 6.4), y: 5.7, vx: R(-0.8, -0.1), vy: -0.4, g: 0.35, drag: 0.3, sway: 5, size: R(0.05, 0.1), spin: R(-3, 3), life: 4.5, color: hot > 0.5 ? ['#ffb03a', '#ff7f4a', '#ffd95a'][Math.floor(R(0, 3))] : ['#8fdc5a', '#5cbf55'][Math.floor(R(0, 2))] })
      if (sim.phase === 'over' && sim.winner >= 0 && dt && Math.random() < dt * 30) fx.confetti()
      stage.render(dt, real)
    },
    resize: stage.resize,
    dispose: stage.dispose
  }
}
