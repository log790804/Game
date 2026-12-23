// 把規則狀態畫出來：場景、鏡頭、子彈、招牌，以及每個事件的特效。
import { createStage2d } from '@/shared/arcade2d/stage'
import { createNature } from '@/shared/arcade2d/nature'
import { RULES } from './sim'
import * as art from './art'
import { createDuelist, SIZE, STAND_X } from './duelist'

const GROUND = -1.35
const LINE_Y = GROUND + 1.22 // 子彈飛行高度
const C = [art.TEAM[0].main, art.TEAM[1].main]
const L = [art.TEAM[0].light, art.TEAM[1].light]
const GOLD = '#ffd24a'
const lerp = (a, b, k) => a + (b - a) * k
const R = (a, b) => a + Math.random() * (b - a)

export function createView(THREE, canvas, { calm }) {
  const stage = createStage2d(THREE, canvas, { calm, view: [16, 9], background: '#ffc78a' })
  const { paint, fx, scene } = stage
  const n = createNature(11)
  const put = (m, x, y) => { m.position.set(x, y, 0); scene.add(m); return m }
  const solid = (color, order, opacity = 0) => {
    const m = put(paint.layer(8, 8, (x) => { x.fillStyle = '#fff'; x.fillRect(-4, -4, 8, 8) }, { unit: 8, order, res: 1, opacity, tint: color }), 0, 0)
    m.scale.set(60, 40, 1)
    return m
  }
  const alpha = (m, a) => { m.material.uniforms.opacity.value = a; m.visible = a > 0.004 }

  // ---- 背景，遠的跟著鏡頭多移動一點，產生視差 ----
  const far = []
  const layer = (m, x, y, depth) => { put(m, x, y); far.push([m, x, y, depth]); return m }
  const sky = layer(paint.layer(64, 512, art.drawSky, { ox: 0, oy: 0, res: 1, order: 0 }), 0, 0, 0.95)
  sky.geometry = new THREE.PlaneGeometry(34, 15)
  layer(paint.layer(256, 256, (x) => { const g = x.createRadialGradient(0, 0, 0, 0, 0, 126); g.addColorStop(0, 'rgba(255,250,214,1)'); g.addColorStop(0.24, 'rgba(255,238,170,.95)'); g.addColorStop(0.32, 'rgba(255,214,130,.5)'); g.addColorStop(1, 'rgba(255,190,110,0)'); x.fillStyle = g; x.fillRect(-128, -128, 256, 256) }, { unit: 42, order: 1, res: 1, add: 0.4 }), 0.5, 1.5, 0.9)
  const cloudTex = [0, 1].map(() => paint.texture(520, 260, (x) => n.cloud(x, 480, 190, ['#ffb99a', '#ffe0c0', '#fffaf0']), { oy: 190, res: 1 }))
  const clouds = Array.from({ length: 6 }, (_, i) => {
    const m = layer(paint.sprite(cloudTex[i % 2], { unit: 110 + ((i * 37) % 90), order: 2, opacity: 0.92 }), i * 4.4 - 11, 2 + ((i * 1.7) % 2.3), 0.85)
    return { m, v: 0.09 + i * 0.02 }
  })
  layer(paint.layer(3600, 1000, (x) => art.drawMesas(x, n), { order: 4, res: 0.6 }), 0, GROUND + 2.5, 0.6)
  layer(paint.layer(3900, 980, (x) => art.drawTown(x, n), { order: 10, res: 0.8, oy: 880 }), 0, GROUND + 0.5, 0.18)
  const mill = layer(paint.layer(270, 270, art.drawWindmill, { order: 11, res: 1 }), 3.73, GROUND + 3.35, 0.18)
  layer(paint.layer(4400, 1120, (x) => art.drawGround(x, n), { order: 50, res: 0.6, oy: 24 }), 0, GROUND + 0.52, 0)

  // ---- 觀眾：聽到槍聲就躲，打中就歡呼 ----
  const fans = [[-2.05, 2], [-1.35, 0], [1.75, 1], [2.45, 3], [-6.75, 1], [6.55, 0]].map(([x, kind], i) => {
    const m = put(paint.layer(150, 170, (c) => art.drawFan(c, kind), { oy: 160, order: 52 }), x, 0)
    m.scale.setScalar(0.92)
    return { m, y: GROUND + 0.92, phase: i * 1.3, duck: 0 }
  })
  const barrel = paint.texture(170, 190, art.drawBarrel, { oy: 172 })
  for (const x of [-2.05, -1.35, 2.45]) put(paint.sprite(barrel, { order: 54 }), x, GROUND + 0.4)
  const crates = paint.texture(290, 250, art.drawCrates, { oy: 236 })
  put(paint.sprite(crates, { order: 54 }), 1.55, GROUND + 0.4)
  put(paint.sprite(crates, { order: 54 }), -6.8, GROUND + 0.42)
  put(paint.sprite(barrel, { order: 54 }), 6.55, GROUND + 0.4)
  const cactus = paint.texture(320, 460, (x) => art.drawCactus(x, n), { oy: 430 })
  for (const [x, y, s] of [[-8.3, -2.9, 1.15], [8.5, -3.1, 1.25]]) put(paint.sprite(cactus, { order: 192 }), x, y).scale.setScalar(s)

  // ---- 回合變化 ----
  const night = solid('#1c1850', 96)
  const nightLamp = [-7.1, 5.65].map((x) => { const m = put(paint.layer(256, 256, (c) => { const g = c.createRadialGradient(0, 0, 0, 0, 0, 126); g.addColorStop(0, 'rgba(255,214,120,.95)'); g.addColorStop(1, 'rgba(255,150,60,0)'); c.fillStyle = g; c.fillRect(-128, -128, 256, 256) }, { unit: 60, order: 97, res: 1, add: 1, opacity: 0 }), x, GROUND + 1.6); return m })
  const dustTex = paint.texture(900, 420, (x) => {
    for (let i = 0; i < 26; i += 1) { const px = n.R(-330, 330); const py = n.R(-130, 130); const r = n.R(70, 130); const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, 'rgba(240,190,120,.6)'); g.addColorStop(1, 'rgba(240,190,120,0)'); x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2) }
  }, { res: 0.6 })
  const dust = Array.from({ length: 9 }, (_, i) => put(paint.sprite(dustTex, { unit: 95, order: 219, opacity: 0 }), i * 3 - 12, ((i * 2.7) % 7) - 3.4))
  const poster = paint.texture(110, 130, art.drawPoster)
  const posters = Array.from({ length: 9 }, (_, i) => { const m = put(paint.sprite(poster, { order: 98, opacity: 0 }), i * 2 - 8, 0); m.userData.seed = i * 1.7; return m })
  let twistA = { night: 0, dust: 0, bounty: 0 }

  // ---- 槍手 ----
  const duel = [0, 1].map((id) => createDuelist(paint, id, GROUND))
  const shadow = paint.texture(200, 60, (x) => { const g = x.createRadialGradient(0, 0, 0, 0, 0, 96); g.addColorStop(0, 'rgba(90,30,50,.5)'); g.addColorStop(1, 'rgba(90,30,50,0)'); x.scale(1, 0.26); x.fillStyle = g; x.beginPath(); x.arc(0, 0, 96, 0, 7); x.fill() }, { res: 1 })
  const shadows = duel.map((d) => { scene.add(d.av.root, d.lost); return put(paint.sprite(shadow, { order: 64, unit: 110 }), 0, GROUND) })

  // ---- 子彈 ----
  const bulletTex = [0, 1, 2].map((k) => paint.texture(150, 80, (x) => art.drawBullet(x, k)))
  const tail = paint.texture(400, 90, (x) => { const g = x.createLinearGradient(-400, 0, 0, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,.95)'); x.fillStyle = g; x.fill(new Path2D('M -400 0 Q -120 -40 0 -34 L 0 34 Q -120 40 -400 0 Z')) }, { ox: 400, res: 1 })
  const shells = Array.from({ length: 8 }, () => {
    const g = new THREE.Group()
    const t = paint.sprite(tail, { order: 200, add: 0.6 })
    const b = paint.sprite(bulletTex[0], { order: 202 })
    g.add(t, b)
    g.visible = false
    scene.add(g)
    return { g, t, b }
  })
  const setShell = (s, x, y, from, kind, size, stretch = 1) => {
    s.g.visible = true
    s.g.position.set(x, y, 0)
    s.g.scale.set((from ? -1 : 1) * size, size, 1)
    s.b.material.uniforms.map.value = bulletTex[kind]
    s.t.scale.set(stretch, 1, 1)
    s.t.material.uniforms.tint.value.setStyle(kind === 2 ? GOLD : L[from], THREE.LinearSRGBColorSpace)
  }
  const strays = []

  // ---- 招牌 ----
  const signs = {}
  const signMesh = put(paint.layer(4, 4, () => {}, { order: 216 }), 0, 0)
  const rays = put(paint.layer(820, 820, art.drawRays, { order: 215, res: 0.7, add: 0.7 }), 0, 0)
  const signFor = (text, style) => (signs[text + style] ??= paint.texture(680, 460, (x) => art.drawSign(x, text, style), { oy: 340, res: 1 }))
  signMesh.geometry = new THREE.PlaneGeometry(3.4, 2.3)
  signMesh.geometry.translate(0, 0.55, 0)
  let signT = 9
  let signV = 0
  let signY = 5
  let lastSign = null

  // ---- 干擾物與衝擊畫面 ----
  const weed = put(paint.layer(190, 190, art.drawTumbleweed, { order: 194 }), 99, 0)
  const crowTex = [true, false].map((up) => paint.texture(230, 230, (x) => art.drawCrow(x, up)))
  const crow = put(paint.sprite(crowTex[0], { order: 194 }), 99, 0)
  const coin = paint.texture(74, 74, art.drawCoin)
  const coins = Array.from({ length: 24 }, () => { const m = put(paint.sprite(coin, { order: 212 }), 0, 0); m.visible = false; m.userData = { vx: 0, vy: 0, t: 9 }; return m })
  const back = solid('#fff3c0', 98)
  const speed = put(paint.layer(1600, 900, (x) => { for (let i = 0; i < 80; i += 1) { const a = n.R(0, 6.28); const r = n.R(230, 420); x.fillStyle = 'rgba(232,56,84,.9)'; x.beginPath(); x.moveTo(Math.cos(a) * r, Math.sin(a) * r); x.lineTo(Math.cos(a - 0.02) * 1000, Math.sin(a - 0.02) * 1000); x.lineTo(Math.cos(a + 0.02) * 1000, Math.sin(a + 0.02) * 1000); x.fill() } }, { order: 99, unit: 80, res: 0.6 }), 0, 0)
  const bars = [1, -1].map(() => solid('#1f1230', 226, 1))
  let impact = 0
  let bar = 0
  let time = 0
  let clashT = 0

  const mouthOf = (id) => ({ x: (id ? 1 : -1) * (STAND_X - 1.15), y: LINE_Y })
  const chest = (id) => ({ x: duel[id].x, y: GROUND + 1.25 })
  const dirOf = (id) => (id ? Math.PI : 0)

  function rain(x, y, count) {
    coins.slice(0, count).forEach((m) => { m.position.set(x, y, 0); m.visible = true; Object.assign(m.userData, { vx: R(-6, 6), vy: R(5, 12), t: 0 }) })
  }

  function event(e, sim) {
    const id = e.id ?? 0
    const at = chest(id)
    switch (e.type) {
      case 'round':
        impact = 0
        strays.length = 0
        if (sim.round === 1 && !e.replay) duel.forEach((d) => d.reset())
        break
      case 'decoy':
        if (e.kind === 'weed') { weed.position.set(-10.5, GROUND - 0.5, 0); weed.userData.go = 7 }
        if (e.kind === 'crow') { crow.position.set(10.5, 1.9, 0); crow.userData.go = 8; fx.word('嘎！', '#8a78c8', 5.4, 2.7, 1.1) }
        break
      case 'draw':
        stage.shake(0.35)
        fx.ring(0, 1.75, 6.5, '#fff0a0', 0.4)
        fx.burst(0, 1.9, 2.6, GOLD)
        break
      case 'feint':
        fx.dust(at.x, GROUND, 6, 0.8, '#ffe6b8')
        fx.word('假的！', C[id], at.x, GROUND + 3.75, 1.15)
        break
      case 'foul':
        fx.word('偷跑！', '#ff5b4a', at.x, GROUND + 3.9, 1.9)
        for (let i = 0; i < 7; i += 1) fx.steam(at.x + (id ? -0.8 : 0.8), LINE_Y)
        fx.sweat(at.x, at.y + 0.9, id ? 1 : -1, 6)
        fx.circle(chest(1 - id).x, GROUND, 1.7, GOLD, 1, true)
        stage.shake(0.3)
        break
      case 'bothFoul': duel.forEach((d) => fx.word('偷跑！', '#ff5b4a', d.x, GROUND + 3.9, 1.6)); break
      case 'fire': {
        const m = mouthOf(id)
        const big = e.super || e.gold
        duel[id].kick(big ? 1.5 : 1)
        fx.burst(m.x, m.y, big ? 1.7 : 1.15, big ? GOLD : L[id])
        fx.lines(m.x, m.y, dirOf(id), big ? 12 : 7, big ? 3 : 2, '#fff0b4', 0.4)
        for (let i = 0; i < 6; i += 1) fx.front.add('smoke', { x: m.x, y: m.y, vx: (id ? -1 : 1) * R(1, 4), vy: R(0.2, 2), drag: 4, size: R(0.16, 0.34), grow: 1.2, life: R(0.4, 0.8), color: '#fff3e2', alpha: 0.75 })
        // 彈殼
        fx.front.add('shard', { x: m.x + (id ? 0.7 : -0.7), y: m.y + 0.2, vx: (id ? 1 : -1) * R(1.5, 3), vy: R(5, 7), g: 18, size: 0.13, spin: 18, life: 0.8, color: GOLD })
        fx.dust(at.x, GROUND, 5, 0.8, '#ffe6b8')
        if (e.reaction) fx.number(at.x, GROUND + 3.3, e.reaction.toFixed(3), { by: id })
        stage.shake(big ? 0.5 : 0.36)
        fans.forEach((f) => { f.duck = 0.9 })
        break
      }
      case 'super':
        fx.circle(at.x, at.y, 2.3, GOLD, 0.9)
        fx.word('神射！', GOLD, at.x, GROUND + 4, 1.9)
        break
      case 'volley': fx.burst(mouthOf(id).x, LINE_Y, 1.2, GOLD); duel[id].kick(1.1); break
      case 'click': fx.word('喀！', '#c9c4dc', at.x + (id ? -1 : 1), LINE_Y + 0.6, 0.85); break
      case 'duck': fx.dust(at.x, GROUND, 9, 1.1, '#ffe6b8'); break
      case 'dodge': {
        strays.push({ x: duel[id].x, v: id ? 30 : -30, from: 1 - id, kind: e.super ? 2 : 1 - id })
        fx.word(e.perfect ? '完美閃避！' : '閃！', e.perfect ? GOLD : L[id], at.x, GROUND + 4, e.perfect ? 2 : 1.15)
        if (e.perfect) {
          fx.ring(at.x, at.y + 0.6, 3.2, '#fff3a8', 0.4)
          fx.circle(at.x, GROUND, 1.8, GOLD, 1, true)
          for (let i = 0; i < 10; i += 1) fx.glint(at.x, at.y + 0.6, GOLD)
        }
        break
      }
      case 'clash': {
        const x = lerp(mouthOf(0).x, mouthOf(1).x, e.at)
        clashT = 0
        fx.boom(x, LINE_Y)
        fx.word('相撞！', '#ff8a3c', 0, 2.3, 2.4)
        stage.shake(0.9)
        break
      }
      case 'mash': duel[id].kick(0.35); stage.shake(0.12); break
      case 'clashDraw': fx.boom(0, LINE_Y); stage.shake(0.8); break
      case 'clashWin': fx.lines(0, LINE_Y, dirOf(id), 16, 5, L[id], 0.3); break
      case 'deflect': fx.hit(lerp(mouthOf(0).x, mouthOf(1).x, e.at), LINE_Y, 0.8, 1.57, GOLD); stage.shake(0.4); break
      case 'hit': {
        const dir = id ? 0.35 : Math.PI - 0.35
        const k = e.ko ? 1 : 0.55 + e.dmg * 0.15
        duel[id].hit(k, e.ko)
        fx.hit(at.x, at.y, k, dir, C[e.by])
        fx.word(e.ko ? 'K.O.！' : e.dmg > 1 ? '砰！！' : '砰！', e.dmg > 1 || e.ko ? '#ff5b4a' : GOLD, at.x + (id ? -1.5 : 1.5), at.y + 2.3, 1.6 + e.dmg * 0.35)
        fx.number(at.x, at.y + 1.1, `-${e.dmg}`, { by: e.by, crit: e.dmg > 1 })
        if (e.ko) { fx.ko(at.x, at.y, C[e.by], L[e.by]); fx.boom(at.x, at.y) }
        if (sim.twist === 'bounty') rain(at.x, at.y, 24)
        if (!calm) impact = e.ko ? 0.2 : 0.1
        stage.shake(0.5 + k * 0.5)
        stage.focus(at.x * 0.6, GROUND + 1.6, e.ko ? 1.3 : 0.5, e.ko ? 1.5 : 1.22)
        fans.forEach((f) => { f.duck = 0; f.cheer = 1.7 })
        break
      }
      case 'gaugeFull': fx.circle(at.x, GROUND, 1.9, GOLD, 1.2, true); fx.word('神射就緒！', GOLD, at.x, GROUND + 3.9, 1.4); break
      case 'reload': fx.word('換彈…', '#d9d2ee', at.x, GROUND + 3.6, 1); break
      case 'hurry': fx.word('升溫！', '#ff8a3c', 0, 2.2, 1.6); break
      default:
    }
  }

  function frame(sim, dt, _alpha, real) {
    time += dt
    // 每回合的場景變化
    for (const k in twistA) twistA[k] += ((sim.twist === k && sim.phase !== 'over' ? 1 : 0) - twistA[k]) * (1 - Math.exp(-4 * real))
    const shot = duel.some((d) => d.st.kick > 0.5)
    alpha(night, twistA.night * (shot ? 0.35 : 0.8))
    nightLamp.forEach((m, i) => alpha(m, twistA.night * (0.75 + Math.sin(time * 9 + i * 2) * 0.08)))
    dust.forEach((m, i) => { m.position.x += dt * (7 + (i % 3) * 3); if (m.position.x > 14) m.position.x -= 28; alpha(m, twistA.dust * 0.85) })
    posters.forEach((m) => { const s = m.userData.seed; const u = (time * 0.17 + s) % 1; m.position.set(((s * 5.3) % 16) - 8 + Math.sin(time * 2 + s) * 0.6, 5 - u * 9, 0); m.rotation.z = Math.sin(time * 2.4 + s) * 0.5; alpha(m, twistA.bounty) })

    // 槍手
    duel.forEach((d, i) => {
      const p = sim.duel[i]
      const name = d.update(sim, dt, time)
      d.st.flash = Math.max(0, d.st.flash - real * 6)
      const v = d.av.flash.value
      if (impact > 0) v.set(0.13, 0.04, 0.16, 1)
      else if (d.st.flash > 0) v.set(1, d.st.flash > 0.5 ? 1 : 0.25, d.st.flash > 0.5 ? 1 : 0.2, d.st.flash)
      else if (p.gold > 0 && sim.phase === 'live') v.set(1, 0.85, 0.3, 0.3 + 0.2 * Math.sin(time * 26))
      else if (p.gauge >= RULES.gaugeMax) v.set(1, 0.88, 0.45, 0.12 + 0.1 * Math.sin(time * 9))
      else v.set(0.12, 0.1, 0.34, twistA.night * (shot ? 0.12 : 0.5))
      if (name === 'dodge' && dt) fx.trail(d.x, d.av.root.position.y + 1.1, 0.36, L[i])
      if (name === 'fly' && dt) fx.trail(d.x, d.av.root.position.y + 1, 0.4, C[1 - i])
      if (p.gauge >= RULES.gaugeMax && dt && Math.random() < dt * 9) fx.glint(d.x, GROUND + 1.3, GOLD)
      shadows[i].position.x = d.x
      shadows[i].scale.setScalar(Math.max(0.35, 1 - (d.av.root.position.y - GROUND) * 0.22))
    })

    // 子彈
    let used = 0
    for (const b of sim.bullets) {
      if (!b.launched || used >= shells.length) continue
      const u = Math.min(1, b.t / b.dur)
      const x = lerp(mouthOf(b.from).x, duel[1 - b.from].x, u)
      const big = b.super || b.gold
      setShell(shells[used++], x, LINE_Y, b.from, big ? 2 : b.from, big ? 1.55 : 1.15, 0.4 + u)
      if (dt) fx.trail(x, LINE_Y, big ? 0.26 : 0.16, big ? GOLD : L[b.from])
    }
    for (const s of strays) {
      s.x += s.v * dt
      if (Math.abs(s.x) < 11 && used < shells.length) setShell(shells[used++], s.x, LINE_Y, s.from, s.kind, 1.15, 1.6)
    }
    while (strays.length && Math.abs(strays[0].x) >= 11) strays.shift()

    // 拚彈：兩顆子彈頭頂頭，推到誰面前誰就中彈
    if (sim.clash) {
      clashT += dt
      const x = sim.clash.push * (STAND_X - 1.6) + Math.sin(time * 70) * 0.04
      const pump = 1.7 + Math.sin(time * 30) * 0.08
      setShell(shells[used++], x - 0.5, LINE_Y, 0, 0, pump, (x + STAND_X) / 3.2)
      setShell(shells[used++], x + 0.5, LINE_Y, 1, 1, pump, (STAND_X - x) / 3.2)
      if (dt) {
        fx.front.add(Math.random() < 0.5 ? 'flare' : 'star', { x, y: LINE_Y, vx: R(-7, 7), vy: R(-3, 11), g: 16, drag: 1, size: R(0.12, 0.3), spin: 10, life: R(0.25, 0.6), color: [GOLD, C[0], C[1]][Math.floor(R(0, 3))], add: 0.5 })
        if (Math.random() < dt * 14) fx.ring(x, LINE_Y, 1.7, '#fff3c0', 0.22)
        if (Math.random() < dt * 9) fx.bolt(x, LINE_Y, R(0, 6.28), 1.5)
      }
      stage.shake(real * 1.6)
    }
    for (let i = used; i < shells.length; i += 1) shells[i].g.visible = false

    // 招牌：從上方甩下來，彈一下，再收回去
    if (sim.sign && sim.sign !== lastSign) {
      signMesh.material.uniforms.map.value = signFor(sim.sign.text, sim.sign.real || sim.sign.tricky ? 'real' : 'red')
      signY = 2.2
      signV = -8
      signT = 0
    }
    lastSign = sim.sign
    signT += dt
    for (let left = dt; left > 1e-6; left -= 1 / 120) {
      const h = Math.min(left, 1 / 120)
      signV += (((sim.sign ? 0 : 5.5) - signY) * 330 - signV * 21) * h
      signY += signV * h
    }
    signMesh.position.set(0, 1.85 + signY * 0.85, 0)
    signMesh.rotation.z = Math.sin(signT * 14) * 0.05 * Math.exp(-signT * 4)
    signMesh.scale.setScalar(sim.sign?.real ? 1.42 : 1.25)
    signMesh.visible = signY < 4.8
    rays.position.set(0, 1.9, 0)
    rays.rotation.z = time * 0.7
    alpha(rays, sim.sign?.real ? 0.95 : 0)

    // 干擾物
    if (weed.userData.go) { weed.position.x += weed.userData.go * dt; weed.position.y = GROUND - 0.35 + Math.abs(Math.sin(weed.position.x * 1.5)) * 0.8; weed.rotation.z -= dt * 8; if (weed.position.x > 11) weed.userData.go = 0 }
    if (crow.userData.go) { crow.position.x -= crow.userData.go * dt; crow.position.y = 1.9 + Math.sin(time * 6) * 0.3; crow.scale.set(-0.75, 0.75, 1); crow.material.uniforms.map.value = crowTex[Math.floor(time * 11) % 2]; if (crow.position.x < -11) crow.userData.go = 0 }
    for (const m of coins) {
      const u = m.userData
      if (!m.visible) continue
      u.t += dt
      u.vy -= 22 * dt
      m.position.x += u.vx * dt
      m.position.y += u.vy * dt
      if (m.position.y < GROUND - 0.3 && u.vy < 0) { m.position.y = GROUND - 0.3; u.vy *= -0.45; u.vx *= 0.6 }
      m.scale.x = Math.cos(u.t * 11)
      if (u.t > 1.8) m.visible = false
    }

    // 觀眾
    fans.forEach((f) => {
      f.duck = Math.max(0, f.duck - dt)
      f.cheer = Math.max(0, (f.cheer ?? 0) - dt)
      const hop = f.cheer ? Math.abs(Math.sin(time * 11 + f.phase)) * 0.3 : Math.sin(time * 2 + f.phase) * 0.03
      const y = f.y + hop - (f.duck > 0 ? 0.75 : 0)
      f.m.position.y += (y - f.m.position.y) * (1 - Math.exp(-(f.duck > 0 ? 30 : 12) * dt))
    })
    if (sim.phase === 'over' && dt) fx.confetti()
    clouds.forEach((c) => { const e = far.find(([m]) => m === c.m); e[1] += c.v * dt; if (e[1] > 15) e[1] -= 30 })
    mill.rotation.z -= dt * (0.7 + twistA.dust * 5)

    // 定格衝擊畫面
    impact = Math.max(0, impact - real)
    alpha(back, impact > 0 ? 1 : 0)
    alpha(speed, impact > 0 ? 1 : 0)
    fx.update(dt)

    // 鏡頭：對峙時慢慢逼近，第一回合先給兩人特寫
    let bars2 = 0
    if (sim.phase === 'intro' && sim.round === 1 && sim.t < 1.7 && !calm) {
      const who = sim.t < 0.85 ? 0 : 1
      stage.look(duel[who].x * 0.9, GROUND + 1.65, 2)
      bars2 = 1
    } else if (sim.phase === 'stand') { stage.look(0, -0.1, calm ? 1 : 1 + Math.min(0.13, sim.t * 0.028)); bars2 = 1 }
    else if (sim.phase === 'clash') stage.look(sim.clash ? sim.clash.push * 1.2 : 0, -0.1, calm ? 1 : 1.16)
    else stage.look(0, 0, 1)
    stage.render(dt, real)

    const cam = stage.camera
    far.forEach(([m, x, y, d]) => m.position.set(x + cam.position.x * d, y + (cam.position.y) * d * 0.6, 0))
    speed.position.set(cam.position.x, cam.position.y, 0)
    bar += (bars2 - bar) * (1 - Math.exp(-9 * real))
    bars.forEach((m, i) => {
      const s = i ? -1 : 1
      const hh = cam.top
      m.scale.set(60, 4, 1)
      m.position.set(cam.position.x, cam.position.y + s * (hh + 2 - bar * hh * 0.09), 0)
    })
  }

  return {
    event,
    frame,
    resize: stage.resize,
    dispose: stage.dispose,
    reset() {
      duel.forEach((d) => d.reset())
      strays.length = 0
      impact = 0
      weed.userData.go = crow.userData.go = 0
      weed.position.x = crow.position.x = 99
      twistA = { night: 0, dust: 0, bounty: 0 }
      signY = 5.5
    }
  }
}
