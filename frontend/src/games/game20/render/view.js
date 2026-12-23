// 把模擬狀態與事件畫出來（美術為暫代，規則不依賴這個檔案）。單位換算：62 像素 = 1 公尺。
import { createStage2d } from '@/shared/arcade2d/stage'
import { cel, rgba, stroke } from '@/shared/arcade2d/paint'
import { anchorOf, drawCharacter, lookOf } from './character.js'
import { IDLE, mix, poseOf } from './poses.js'
import { createArena } from './arena.js'
import { createHud } from './hud.js'
import { FIGHTERS } from '../moves.js'
import { RULES } from '../sim.js'

const U = 62
const CW = 440
const CH = 350
const OX = 220
const OY = 260
const RES = 2
const TEAM = ['#ff5f93', '#3f9dff']
const ELEM = { flame: '#ff7a2c', wind: '#4fe0a0', volt: '#9a8bff', rock: '#e0a050', '': '' }
const R = (a, b) => a + Math.random() * (b - a)
const lerp = (a, b, t) => a + (b - a) * t

export function createView(THREE, canvas, { calm = false } = {}) {
  const stage = createStage2d(THREE, canvas, { calm, view: [15.4, 8.7], center: [0, 2.7], background: '#191b2c' })
  const { paint, fx, scene, cam } = stage
  const arena = createArena(paint, scene)
  const hud = createHud(paint)
  scene.add(hud.mesh)
  // 介面固定在鏡頭上：繪製前才對齊，震動時也不會晃
  hud.mesh.frustumCulled = false
  hud.mesh.onBeforeRender = () => {
    const c = stage.camera
    const w = Math.min((c.right - c.left) / 15.6, (c.top - c.bottom) / 8.7)
    hud.mesh.position.set(0, c.top - 0.12 * w, 0).applyAxisAngle(c.up.clone().set(0, 0, 1), c.rotation.z).add(c.position)
    hud.mesh.rotation.z = c.rotation.z
    hud.mesh.scale.setScalar(w)
    hud.mesh.updateMatrixWorld()
  }
  const set = (m, o) => { m.material.uniforms.opacity.value = o }
  const soft = (color, order, add = 0) => paint.layer(256, 256, (x) => {
    const g = x.createRadialGradient(0, 0, 0, 0, 0, 126)
    g.addColorStop(0, rgba(color, 1)); g.addColorStop(0.5, rgba(color, 0.55)); g.addColorStop(1, rgba(color, 0))
    x.fillStyle = g
    x.fillRect(-128, -128, 256, 256)
  }, { unit: 128, order, add, res: 0.5 })
  const add = (m) => { scene.add(m); m.visible = false; return m }

  // ---- 角色 ----
  const actors = [0, 1].map((id) => {
    const tex = paint.texture(CW, CH, () => {}, { ox: OX, oy: OY, res: RES })
    tex.generateMipmaps = false
    tex.minFilter = THREE.LinearFilter
    const flash = { value: new THREE.Vector4(1, 1, 1, 0) }
    const body = paint.sprite(tex, { unit: U, order: 110 + id, flash })
    scene.add(body)
    const shadow = soft('#4a1a3a', 60); scene.add(shadow)
    const ring = paint.layer(260, 90, (x) => {
      x.strokeStyle = TEAM[id]; x.lineWidth = 9; x.beginPath(); x.ellipse(0, 0, 112, 32, 0, 0, 7); x.stroke()
      x.strokeStyle = '#fff'; x.lineWidth = 3; x.stroke()
    }, { unit: 150, order: 61, res: 1 })
    scene.add(ring)
    const tag = paint.layer(120, 90, (x) => {
      cel(x, 'M -34 -34 h 68 q 12 0 12 12 v 18 q 0 12 -12 12 h -22 L 0 28 L -12 8 h -22 q -12 0 -12 -12 v -18 q 0 -12 12 -12 Z', { fill: TEAM[id], line: id ? '#142c5c' : '#5a1a3c', lw: 4 })
      x.font = '900 30px "Arial Rounded MT Bold",Arial,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillText(`${id + 1}P`, 0, -12)
    }, { unit: 150, order: 190, res: 1.4 })
    scene.add(tag)
    const bubble = add(paint.layer(300, 340, (x) => {
      const g = x.createRadialGradient(0, 0, 60, 0, 0, 140)
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.75, 'rgba(255,255,255,.22)'); g.addColorStop(0.96, 'rgba(255,255,255,.95)'); g.addColorStop(1, 'rgba(255,255,255,0)')
      x.fillStyle = g; x.scale(0.95, 1.12); x.fillRect(-150, -150, 300, 300)
      stroke(x, 'M -78 -70 Q -52 -104 -14 -112', 'rgba(255,255,255,.95)', 9)
    }, { unit: 150, order: 125, add: 0.4, res: 1 }))
    const stars = [0, 1, 2].map(() => add(paint.layer(60, 60, (x) => {
      let d = ''
      for (let i = 0; i < 10; i += 1) { const a = i * 0.6283 - 1.571; const r = i % 2 ? 10 : 23; d += `${i ? 'L' : 'M'} ${Math.cos(a) * r} ${Math.sin(a) * r} ` }
      cel(x, `${d}Z`, { fill: ['#fff6b0', '#ffc52e'], y: [-20, 20], line: '#8a4a1c', lw: 3 })
    }, { unit: 130, order: 150, res: 1.5 })))
    const ghosts = Array.from({ length: 5 }, () => {
      const t = paint.texture(CW, CH, () => {}, { ox: OX, oy: OY, res: 0.8 })
      t.generateMipmaps = false
      t.minFilter = THREE.LinearFilter
      const m = add(paint.sprite(t, { unit: U, order: 100 }))
      return { t, m, life: 0 }
    })
    return { id, tex, flash, body, shadow, ring, tag, bubble, stars, ghosts, gi: 0, gt: 0, pose: IDLE, chain: Array.from({ length: 6 }, () => ({ x: 0, y: 0 })), white: 0, color: [1, 1, 1], shake: 0, look: null, kind: '', x: 0, y: 0 }
  })

  function drawActor(a, f, sim, alpha, dt, real, clock) {
    const other = sim.fighters[1 - a.id]
    const alt = a.id === 1 && other.kind === f.kind
    f.alt = alt
    if (a.kind !== f.kind + alt) { a.kind = f.kind + alt; a.look = lookOf(f.kind, alt) }
    a.x = lerp(f.px ?? f.x, f.x, alpha)
    a.y = lerp(f.py ?? f.y, f.y, alpha)
    const { pose, rate } = poseOf(f, sim, clock)
    // 頓幀時角色停住、只抖動；其餘時間平滑追上目標姿勢
    a.pose = mix(a.pose, pose, sim.freeze > 0 && f.t > 0.02 ? 1 : 1 - Math.exp(-dt * rate))
    const p = a.pose
    // 飄帶：以世界座標模擬，轉身與擊飛時會甩動
    const an = anchorOf(a.look, p)
    const wx = a.x + an[0] * f.face
    const wy = a.y - an[1]
    const ch = a.chain
    if (Math.hypot(ch[0].x - wx, ch[0].y - wy) > 260) ch.forEach((q) => { q.x = wx; q.y = wy; q.vx = q.vy = 0 })
    ch[0].x = wx; ch[0].y = wy
    const seg = a.look.kind === 'wind' ? 12 : a.look.kind === 'rock' ? 8 : 10
    const h = Math.min(real, 0.033)
    for (let i = 1; i < ch.length; i += 1) {
      const q = ch[i]
      q.vx = ((q.vx ?? 0) + (-f.face * 260 + Math.sin(clock * 7 + i) * 190) * h) * Math.exp(-3.2 * h)
      q.vy = ((q.vy ?? 0) + (-420 + Math.sin(clock * 9 - i) * 160) * h) * Math.exp(-3.2 * h)
      const ox = q.x; const oy = q.y
      q.x += q.vx * h; q.y += q.vy * h
      const dx = q.x - ch[i - 1].x; const dy = q.y - ch[i - 1].y
      const d = Math.hypot(dx, dy) || 1
      q.x = ch[i - 1].x + (dx / d) * seg; q.y = Math.max(2, ch[i - 1].y + (dy / d) * seg)
      if (h > 0) { q.vx = lerp(q.vx, (q.x - ox) / h, 0.6); q.vy = lerp(q.vy, (q.y - oy) / h, 0.6) }
    }
    const c = a.tex.image.getContext('2d')
    c.clearRect(-OX, -OY, CW, CH)
    drawCharacter(c, a.look, p, { clock, chain: ch.map((q) => [(q.x - a.x) * f.face, a.y - q.y]) })
    a.tex.needsUpdate = true

    a.shake = Math.max(0, a.shake - real * 5)
    a.white = Math.max(0, a.white - real * 7)
    const jx = (sim.freeze > 0 && (f.state === 'hit' || f.state === 'air' || f.state === 'block') ? 1 : a.shake) * Math.sin(clock * 0 + performance.now() * 0.11) * 0.07
    a.body.position.set(a.x / U + jx, a.y / U, 0)
    a.body.scale.x = f.face
    a.body.renderOrder = ['attack', 'special', 'ultimate', 'throw', 'hold'].includes(f.state) ? 112 : 110 + a.id * 0.5
    let tint = a.white
    let col = a.color
    if (!tint) {
      if (f.chili > 0) { tint = 0.16 + Math.sin(clock * 16) * 0.1; col = [1, 0.35, 0.1] }
      else if (f.armor > 0) { tint = 0.3; col = [1, 0.85, 0.5] }
      else if (f.state === 'rise') { tint = 0.3; col = [1, 1, 1] }
    }
    a.flash.value.set(...col, tint)
    const lift = Math.max(0, 1 - a.y / 420)
    a.shadow.position.set(a.x / U, -0.04, 0); a.shadow.scale.set(0.8 * (0.6 + lift * 0.4), 0.17 * (0.6 + lift * 0.4), 1); set(a.shadow, 0.65 * lift)
    a.ring.position.set(a.x / U, -0.02, 0); set(a.ring, f.hp > 0 ? 0.85 * lift : 0)
    a.tag.position.set(a.x / U, a.y / U + 2.35 + Math.sin(clock * 4) * 0.04, 0); a.tag.visible = !sim.cine && f.hp > 0 && f.state !== 'down'

    const guard = f.state === 'guard' || f.state === 'block'
    a.bubble.visible = guard
    if (guard) {
      a.bubble.position.set(a.x / U, 0.92, 0)
      const s = f.state === 'block' ? 1.08 : 1
      a.bubble.scale.set(s * f.face, s, 1)
      a.bubble.material.uniforms.tint.value.setRGB(1, 0.45 + f.guard / 180, 0.35 + f.guard / 155)
      set(a.bubble, f.state === 'block' ? 1 : f.guardT < 0.12 ? 1 : 0.5)
    }
    a.stars.forEach((m, i) => {
      m.visible = f.state === 'dizzy'
      const w = clock * 5 + i * 2.094
      m.position.set(a.x / U + Math.cos(w) * 0.72, a.y / U + 2.05 + Math.sin(w) * 0.17, 0)
      m.renderOrder = Math.sin(w) > 0 ? 108 : 150
    })

    // 殘影
    const fast = f.state === 'dash' || ((f.state === 'special' || f.state === 'ultimate') && Math.abs(f.vx) > 200) || ['rush', 'fly', 'dive', 'spin', 'hook'].includes(f.move) && f.state === 'attack'
    a.gt -= dt
    if (fast && a.gt <= 0 && dt > 0) {
      a.gt = 0.035
      const g = a.ghosts[a.gi++ % a.ghosts.length]
      const x = g.t.image.getContext('2d')
      x.clearRect(-OX, -OY, CW, CH)
      x.drawImage(a.tex.image, -OX, -OY, CW, CH)
      g.t.needsUpdate = true
      g.m.position.copy(a.body.position); g.m.scale.x = f.face
      const k = new THREE.Color().setStyle(f.state === 'attack' || f.state === 'dash' ? TEAM[a.id] : FIGHTERS[f.kind].color, THREE.LinearSRGBColorSpace)
      g.m.material.uniforms.flash.value.set(k.r, k.g, k.b, 0.75)
      g.life = 0.2
      g.m.visible = true
    }
    for (const g of a.ghosts) { g.life -= dt; g.m.visible = g.life > 0; set(g.m, Math.max(0, g.life / 0.2) * 0.5) }

    const mx = a.x / U
    const my = a.y / U
    if (dt > 0) {
      if (f.chili > 0 && Math.random() < 0.3) fx.trail(mx, my + 1, 0.3, '#ff5a2c')
      if (f.gauge >= RULES.gauge && Math.random() < 0.12) fx.glint(mx, my + 1, '#ffe25a')
      if (f.state === 'dizzy' && Math.random() < 0.05) fx.sweat(mx, my + 1.4, f.face, 1)
      if (f.hp > 0 && f.hp <= 25 && Math.random() < 0.03) fx.steam(mx + f.face * 0.4, my + 1.5)
      const hand = [mx + f.face * (p.hN[0] + p.hip[0]) / U * 0.9, my - p.hN[1] / U]
      if (f.state === 'special' || f.state === 'ultimate') {
        const e = f.kind
        if (e === 'flame' && f.t < 0.5) { fx.trail(...hand, 0.55, '#ff6a1c'); fx.trail(mx - f.face * 0.4, my + 0.8, 0.45, '#ffb02e') }
        if (e === 'wind' && f.t < 0.64 && Math.random() < 0.7) fx.slash(mx, my + 1, { size: 1.5, dir: Math.random() < 0.5 ? 1 : -1, from: 0.4, to: -0.4, squash: 0.28, color: '#4fe0a0', life: 0.16 })
        if (e === 'volt' && Math.random() < 0.5) fx.bolt(...hand, R(0, 6.28), R(0.5, 1), '#c6b8ff')
        if (e === 'rock' && f.t < 0.3) fx.gather(mx, my + 2, '#ffc257', 1)
      }
    }
  }

  // ---- 飛行道具與物品 ----
  const orbs = [0, 1, 2, 3].map(() => {
    const g = new THREE.Group()
    g.add(soft('#7a5cff', 201, 0.5), soft('#ffffff', 203, 0.8))
    g.children[0].scale.setScalar(0.72); g.children[1].scale.setScalar(0.36)
    scene.add(g); g.visible = false
    return g
  })
  const funnels = [0, 1].map(() => {
    const g = new THREE.Group()
    for (let i = 0; i < 9; i += 1) {
      const m = paint.layer(260, 90, (x) => {
        cel(x, 'M -118 0 C -110 -44 110 -44 118 0 C 104 40 -104 40 -118 0 Z', { fill: ['rgba(215,255,232,.75)', 'rgba(79,214,160,.7)', 'rgba(32,138,128,.75)'], y: [-36, 36] })
        stroke(x, 'M -112 2 C -90 42 80 44 114 -4', '#ffffff', 6); stroke(x, 'M -70 -14 C -40 14 60 12 84 -14', 'rgba(255,255,255,.75)', 5)
        stroke(x, 'M -118 0 C -110 -44 110 -44 118 0', 'rgba(22,102,104,.7)', 4)
      }, { unit: 118, order: 126 + i, res: 0.8, opacity: 0.9 })
      g.add(m)
    }
    scene.add(g); g.visible = false
    return g
  })
  const beam = add(paint.layer(512, 200, (x) => {
    const g = x.createLinearGradient(0, -100, 0, 100)
    ;[[0, 'rgba(122,92,255,0)'], [0.2, 'rgba(122,92,255,.7)'], [0.34, '#b7a2ff'], [0.42, '#fff'], [0.58, '#fff'], [0.66, '#fff27a'], [0.8, 'rgba(122,92,255,.7)'], [1, 'rgba(122,92,255,0)']].forEach(([a, c]) => g.addColorStop(a, c))
    x.fillStyle = g
    x.fillRect(0, -100, 512, 200)
  }, { ox: 0, unit: 128, order: 200, add: 0.35, res: 1 }))
  const rocks = Array.from({ length: 14 }, (_, i) => ({ life: 0, m: add(paint.layer(150, 220, (x) => {
    const w = 34 + (i % 3) * 9
    cel(x, `M ${-w} 20 L ${-w * 0.7} -70 L ${-w * 0.1} ${-150 - (i % 4) * 14} L ${w * 0.6} -84 L ${w} 20 Z`, { fill: ['#ffe2a6', '#d08a4a', '#7a4636'], y: [-160, 20], line: '#4a2430', lw: 5, dark: [[`M ${w * 0.1} -170 L ${w * 0.2} 30 L ${w * 2} 30 L ${w * 2} -100 Z`, 'rgba(80,30,50,.35)']] })
  }, { oy: 190, unit: 120, order: 130, res: 1 })) }))
  let ri = 0
  function rock(x, h, side = 0) {
    const r = rocks[ri++ % rocks.length]
    r.life = 0.62; r.h = h
    r.m.position.set(x, -0.18, 0); r.m.rotation.z = side
    fx.dust(x, 0, 5, 1.1, '#e0b27a')
  }

  const itemArt = {
    bun: (x) => {
      cel(x, 'M -52 14 C -58 -28 -26 -52 0 -56 C 26 -52 58 -28 52 14 Q 0 34 -52 14 Z', { fill: ['#ffffff', '#fff0dc', '#e8bfa4'], y: [-56, 26], line: '#8a4a4a', lw: 4 })
      for (const d of ['M 0 -52 Q -8 -30 -24 -20', 'M 0 -52 Q 0 -30 0 -18', 'M 0 -52 Q 8 -30 24 -20']) stroke(x, d, '#d9a48c', 4)
      x.fillStyle = 'rgba(255,120,130,.5)'; x.beginPath(); x.ellipse(-28, 4, 9, 5, 0, 0, 7); x.ellipse(28, 4, 9, 5, 0, 0, 7); x.fill()
      x.fillStyle = '#5a2c3a'; x.beginPath(); x.arc(-13, 0, 4, 0, 7); x.arc(13, 0, 4, 0, 7); x.fill(); stroke(x, 'M -6 8 Q 0 13 6 8', '#5a2c3a', 3)
    },
    chi: (x) => {
      cel(x, 'M -14 -56 h 28 v 16 Q 44 -26 40 8 Q 34 30 0 30 Q -34 30 -40 8 Q -44 -26 -14 -40 Z', { fill: ['#e6fbff', '#5cc4ff', '#2f6fe0'], y: [-50, 30], line: '#1c3a7a', lw: 4, light: [['M -28 -14 Q -24 -30 -12 -32 Q -20 -10 -20 12 Z', 'rgba(255,255,255,.75)']] })
      cel(x, 'M -17 -66 h 34 v 14 h -34 Z', { fill: ['#ffd98a', '#c9803a'], y: [-66, -52], line: '#6a3a20', lw: 3 })
      cel(x, 'M 6 -26 L -14 4 L -1 4 L -8 24 L 16 -6 L 2 -6 Z', { fill: '#fff27a', line: '#8a5a1c', lw: 2.5 })
    },
    chili: (x) => {
      cel(x, 'M -34 -34 Q 14 -56 36 -20 Q 50 12 14 34 Q 26 8 6 -4 Q -10 -14 -34 -34 Z', { fill: ['#ffb08a', '#f4402c', '#a01c34'], y: [-46, 34], line: '#5a1228', lw: 4, light: [['M -10 -36 Q 18 -40 28 -14 Q 10 -28 -10 -36 Z', 'rgba(255,255,255,.7)']] })
      cel(x, 'M -30 -38 Q -48 -44 -50 -62 Q -30 -58 -20 -46 Q -8 -50 -2 -40 Q -16 -26 -30 -38 Z', { fill: ['#b8ec7a', '#4a9a48'], y: [-60, -30], line: '#1f4a34', lw: 3 })
    }
  }
  const items = Object.fromEntries(Object.entries(itemArt).map(([k, draw]) => [k, add(paint.layer(140, 140, draw, { unit: 118, order: 104, res: 1.6 }))]))
  const chute = add(paint.layer(220, 200, (x) => {
    stroke(x, 'M -78 -40 L 0 84 M 78 -40 L 0 84 M 0 -44 L 0 84', '#8a4a5a', 3)
    cel(x, 'M -88 -34 C -84 -98 84 -98 88 -34 Q 58 -52 30 -36 Q 0 -54 -30 -36 Q -58 -52 -88 -34 Z', { fill: ['#fff4dc', '#ffb0a0', '#ec5a5a'], y: [-90, -34], line: '#6a2238', lw: 4 })
  }, { unit: 120, order: 103, res: 1 }))
  const itemGlow = add(soft('#ffe58a', 102, 0.9))

  // 拚招角力的拉鋸條
  const tug = new THREE.Group()
  const tugBar = (color, order) => { const m = paint.layer(200, 30, (x) => { x.fillStyle = color; x.fillRect(0, -15, 200, 30) }, { ox: 0, unit: 100, order, res: 0.5 }); tug.add(m); return m }
  const tugBg = tugBar('#3a1f45', 226); tugBg.scale.set(1.7, 1.7, 1); tugBg.position.x = -1.7
  const tugA = tugBar(TEAM[0], 227); tugA.position.x = -1.6
  const tugB = tugBar(TEAM[1], 227); tugB.position.x = 1.6
  scene.add(tug); tug.visible = false

  // 奧義時壓暗背景
  const dim = add(paint.layer(16, 16, (x) => { x.fillStyle = '#2a1040'; x.fillRect(-8, -8, 16, 16) }, { unit: 0.4, order: 56, res: 1 }))
  let dark = 0
  let clock = 0
  let beamOf = -1

  function event(e, sim) {
    const X = (e.x ?? 0) / U
    const Y = (e.y ?? 0) / U
    const a = actors[e.id]
    const f = sim.fighters[e.id]
    const flash = (k, c = [1, 1, 1]) => { if (a) { a.white = k; a.color = c } }
    switch (e.type) {
      case 'round': hud.reset(); break
      case 'pick': fx.ring(f.x / U, 1, 2, TEAM[e.id], 0.3); fx.dust(f.x / U, 0, 6); flash(0.8); break
      case 'picked': fx.circle(f.x / U, 0, 1.8, FIGHTERS[e.kind].color, 0.8, true); fx.petals(f.x / U, 1.2, 18, [TEAM[e.id], '#ffd24a', '#fff'], 8, 'star'); arena.cheer(0.6); break
      case 'jump': fx.dust(f.x / U, 0, 6); break
      case 'land': fx.dust(X, 0, 5, 0.8); break
      case 'dash': fx.dust(f.x / U, 0, 8, 1.2); fx.lines(f.x / U, 0.9, e.back === (f.face > 0) ? 0 : Math.PI, 4, 1.4, '#fff6e0', 0.1); break
      case 'swing': {
        const s = { hook: [1.35, 1.0, -0.6, 0.8], spin: [1.7, 1.2, -0.7, 0.55], upper: [1.6, -0.9, 1.3, 1.1], sweep: [1.7, 0.3, -0.5, 0.25], fly: [1.4, 0.4, -0.3, 0.5], kick: [1.35, 0.5, -0.4, 0.4], rush: [1.2, 0.5, -0.4, 0.5], dive: [1.2, 0.2, -1.1, 0.7], airJab: [1, 0.7, -0.5, 0.6] }[e.move]
        if (s) actors[e.id].slash = { at: { hook: 0.08, spin: 0.11, upper: 0.06, sweep: 0.1 }[e.move] ?? 0.07, s, low: e.move === 'sweep' }
        break
      }
      case 'hit': {
        const v = sim.fighters[e.id]
        const c = ELEM[e.elem] || TEAM[e.by]
        const ang = e.move === 'upper' ? Math.PI / 2 : e.dir > 0 ? 0.25 : Math.PI - 0.25
        flash(1); a.shake = 1
        fx.hit(X, Y, e.k, ang, c)
        fx.number(v.x / U, v.y / U + 1.9, Math.max(1, Math.round(e.dmg * 10)), { by: e.by, crit: e.counter || e.dmg >= 10, stack: Math.min(4, (e.combo - 1) % 5) })
        if (e.heavy) fx.sweat(X, Y, e.dir, 5)
        if (e.counter) fx.word('反擊！', '#ffcf3a', X, Y + 1.5, 1.7)
        else if (e.k > 0.7 && !e.dead) fx.word(['碰！', '磅！', '轟！'][Math.floor(R(0, 3))], c, X + e.dir * 0.6, Y + 1.1, 1.5)
        if (e.elem === 'flame') for (let i = 0; i < 12; i += 1) fx.trail(X + R(-0.6, 0.6), Y + R(-0.5, 0.7), R(0.4, 0.8), ['#ff5a1c', '#ffb02e'][i % 2])
        if (e.elem === 'volt') for (let i = 0; i < 5; i += 1) fx.bolt(X, Y, R(0, 6.28), R(0.9, 1.8), '#cbbdff')
        if (e.elem === 'wind') fx.petals(X, Y, 14, ['#4fe0a0', '#b9ffd9', '#ffffff'], 9, 'leaf')
        if (e.elem === 'rock') { fx.crack(X, 0, 1.4); fx.dust(X, 0, 12, 1.6, '#e0b27a') }
        if (e.move === 'finish' || e.move === 'duel') { fx.boom(X, Y); fx.circle(X, Y, 2.4, c, 0.6) }
        stage.shake(0.14 + e.k * 0.42 + (e.dead ? 0.4 : 0))
        if (e.k > 0.6 || e.dead) stage.focus(X, Y + 0.7, e.dead ? 0.9 : 0.13, e.dead ? 1.75 : cam.zoom * 1.1)
        if (e.dead) { fx.burst(X, Y, 2.6, c); fx.lines(X, Y, ang, 16, 5, '#fff0c0', 0.9); fx.ring(X, Y, 7, '#fff6d8', 0.55) }
        hud.hurt(e.id, e.k)
        arena.cheer(0.12 + e.k * 0.4)
        break
      }
      case 'flurry': flash(0.8, [1, 0.8, 0.5]); a.shake = 1; fx.burst(X, Y, 0.8, '#ff8a2c'); fx.lines(X, Y, R(0, 6.28), 3, 1.6, '#ffe58a'); fx.number(X, 1.9, Math.round(e.dmg * 10), { by: e.by, stack: e.n % 5 }); stage.shake(0.12); hud.hurt(e.id, 0.2); break
      case 'guard': fx.ring(X, Y, 1.1 + e.k, '#bfe9ff', 0.2); fx.lines(X, Y, f.face > 0 ? 0 : Math.PI, 4, 1, '#e8fbff', 1); stage.shake(0.08 + e.k * 0.1); break
      case 'armor': flash(0.9, [1, 0.8, 0.4]); fx.ring(X, Y, 1.8, '#ffc257', 0.3); fx.number(X, 1.9, Math.round(e.dmg * 10), { by: 1 - e.id }); break
      case 'parry': flash(1, [1, 0.95, 0.6]); fx.burst(X, Y, 1.5, '#ffe25a'); fx.ring(X, Y, 3.4, '#fff3a8', 0.45); fx.petals(X, Y, 14, ['#fff27a', '#ffffff'], 9, 'star'); fx.word('完美格擋！', '#ffd23e', f.x / U, 2.7, 2); stage.focus(X, 1.4, 0.35, 1.5); stage.shake(0.3); arena.cheer(0.6); break
      case 'reflect': fx.word('反彈！', '#9a8bff', X, Y + 1.2, 1.5); break
      case 'clash': fx.burst(X, Y, 1.5, '#ffe25a'); fx.ring(X, Y, 2.6, '#fff', 0.3); fx.word('鏘！', '#ffd23e', X, Y + 1, 1.6); stage.shake(0.4); break
      case 'duel': fx.burst(X, Y, 2, '#ffe25a'); fx.ring(X, Y, 5, '#fff', 0.5); fx.circle(X, Y, 1.7, '#ffd24a', 1.8); stage.shake(0.6); arena.cheer(1); break
      case 'duelMash': fx.lines(X, Y, R(0, 6.28), 2, 1.3, TEAM[e.id], 0.3); fx.front.add('star', { x: X, y: Y, vx: R(-7, 7), vy: R(2, 9), g: 16, size: R(0.1, 0.2), spin: 9, life: 0.4, color: '#ffe25a' }); stage.shake(0.05); break
      case 'duelEnd': fx.word('拚贏了！', TEAM[e.id], X, Y + 1.7, 2); break
      case 'guardBreak': flash(1, [1, 0.5, 0.4]); fx.petals(X, Y, 26, ['#bfe9ff', '#ffffff', '#ff9a8a'], 12, 'shard'); fx.ring(X, Y, 4, '#ff9a8a', 0.5); fx.word('破防！', '#ff4a3a', f.x / U, 2.8, 2.3); stage.shake(0.6); stage.focus(X, 1.3, 0.3, 1.45); arena.cheer(0.7); break
      case 'tech': fx.word('拆招！', '#59d6a0', X, 2.6, 1.9); fx.burst(X, Y, 1.2, '#9cf0c4'); fx.ring(X, Y, 2.4, '#d6ffe8', 0.3); stage.shake(0.25); arena.cheer(0.4); break
      case 'grab': fx.word('抓住！', TEAM[e.id], f.x / U, 2.5, 1.5); break
      case 'slam': fx.dust(X, 0, 10, 1 + e.k); fx.crack(X, -0.05, 0.7 + e.k * 0.4); stage.shake(0.16 + e.k * 0.16); break
      case 'wall': fx.burst(X, Y, 1.3, '#ffb040'); fx.word('撞！', '#ff8a3c', X - e.dir, Y + 1, 1.6); if (e.dmg) fx.number(X - e.dir * 0.8, Y + 1, Math.round(e.dmg * 10), { by: 1 - e.id }); fx.lines(X, Y, e.dir > 0 ? Math.PI : 0, 7, 2, '#fff0c0', 1); stage.shake(0.45); arena.cheer(0.4); break
      case 'special': fx.circle(f.x / U, 0, 1.6, FIGHTERS[e.kind].color, 0.7, true); fx.glow(f.x / U, 1, 2.4, FIGHTERS[e.kind].color, 0.35); break
      case 'ultimate': fx.circle(f.x / U, 1.1, 2.6, FIGHTERS[e.kind].glow, 1.1); fx.circle(f.x / U, 0, 2.8, FIGHTERS[e.kind].color, 1.3, true); stage.focus(f.x / U + f.face * 0.8, 1.6, 0.85, 1.95); arena.cheer(1.2); break
      case 'shoot':
        if (e.kind === 'orb') { fx.ring(f.x / U + f.face, 1, 1.6, '#cbbdff', 0.25); fx.glow(f.x / U + f.face, 1, 2, '#8f7bff', 0.25) }
        if (e.kind === 'quake') { stage.shake(0.4); fx.crack(X, 0, 1.6); fx.dust(X, 0, 14, 1.6, '#e0b27a') }
        if (e.kind === 'tornado') { fx.ring(f.x / U + f.face, 1.2, 3.4, '#b9ffd9', 0.4); stage.shake(0.3) }
        break
      case 'shotEnd': case 'shotClash': if (e.kind !== 'quake') { fx.burst(X, Y, 1, '#b9a8ff'); fx.ring(X, Y, 1.8, '#fff', 0.25) } break
      case 'beam': beamOf = e.id; stage.shake(0.6); break
      case 'quake':
        stage.shake(1); fx.boom(X, 0.4); fx.crack(X, 0, 3); fx.ring(X, 0.1, 9, '#ffe0a3', 0.6, true); fx.word('崩！', '#ff9a3c', X, 3, 2.8)
        for (let i = 1; i <= 5; i += 1) for (const s of [-1, 1]) rock(X + s * i * 0.95, 1.5 - i * 0.16, -s * (0.12 + i * 0.05))
        break
      case 'gaugeFull': fx.circle(f.x / U, 0, 1.6, '#ffe25a', 0.9, true); fx.ring(f.x / U, 1, 2.6, '#fff3a8', 0.4); break
      case 'item': fx.petals(X, Y, 16, ['#ffe25a', '#fff', '#ffa84a'], 7, 'star'); fx.ring(X, Y, 2, '#fff3a8', 0.35); fx.word({ bun: '回血！', chi: '能量！', chili: '好辣！' }[e.kind], { bun: '#59c878', chi: '#4aa8ff', chili: '#ff4a2c' }[e.kind], f.x / U, 2.7, 1.7); break
      case 'cheer': arena.cheer(1.4); break
      case 'ko': arena.cheer(1.4); break
      default:
    }
  }

  function frame(sim, dt, alpha, real) {
    if (real > 0 && dt > 0) clock += dt
    const [a, b] = sim.fighters
    sim.fighters.forEach((f, i) => {
      const act = actors[i]
      drawActor(act, f, sim, alpha, dt, real, clock)
      if (act.slash && (f.state !== 'attack' || f.t >= act.slash.at)) {
        const [size, from, to, squash] = act.slash.s
        if (f.state === 'attack') fx.slash(act.x / U + f.face * 0.35, act.slash.low ? 0.3 : 1.05 + act.y / U, { size, dir: f.face, from, to, squash, color: i ? '#6cc0ff' : '#ff86ac', life: 0.2 })
        act.slash = null
      }
    })

    // 鏡頭：兩人靠近時拉近，跳高時跟上
    const pick = sim.phase === 'select'
    const dist = Math.abs(a.x - b.x) / U
    const zoom = pick ? 1.12 : Math.max(0.92, Math.min(1.36, 12.6 / (dist + 6.2)))
    const half = 4.35 / zoom
    const lim = Math.max(0, 9.6 - 7.7 / zoom)
    const mid = Math.max(-lim, Math.min(lim, (actors[0].x + actors[1].x) / 2 / U))
    stage.look(mid, half * 0.62 - (pick ? 0.1 : 0) + Math.max(0, Math.max(a.y, b.y) / U - 2.2) * 0.4, zoom)

    // 飛行道具
    orbs.forEach((g) => { g.visible = false })
    funnels.forEach((g) => { g.visible = false })
    let oi = 0
    let ti = 0
    for (const s of sim.shots) {
      const x = lerp(s.px ?? s.x, s.x, alpha) / U
      if (s.kind === 'orb' && oi < orbs.length) {
        const g = orbs[oi++]
        g.visible = true
        g.position.set(x, s.y / U, 0)
        g.children[0].scale.setScalar(0.68 + Math.sin(clock * 40) * 0.1)
        if (dt > 0) { fx.trail(x, s.y / U, 0.4, '#8f7bff'); if (Math.random() < 0.5) fx.bolt(x, s.y / U, R(0, 6.28), R(0.6, 1.1), '#fff6a0') }
      } else if (s.kind === 'tornado' && ti < funnels.length) {
        const g = funnels[ti++]
        g.visible = true
        g.position.set(x, 0, 0)
        g.children.forEach((m, i) => {
          const u = i / 8
          const w = 0.42 + u * 0.95
          m.position.set(Math.sin(clock * 15 + i * 0.9) * (0.1 + u * 0.18), 0.1 + u * 3.1, 0)
          m.scale.set(w * (i % 2 ? 1 : -1) * (0.94 + Math.sin(clock * 30 + i) * 0.08), 0.72 + u * 0.3, 1)
        })
        if (dt > 0) { if (Math.random() < 0.6) fx.petals(x, R(0.2, 2.8), 1, ['#4fe0a0', '#ff9a5a', '#fff'], 8, 'leaf'); fx.dust(x, 0, 1, 1.2) }
      } else if (s.kind === 'quake' && dt > 0) {
        s.seen = (s.seen ?? 0) + dt
        if (s.seen > 0.055) { s.seen = 0; rock(x, 0.75 + s.t * 0.7, -s.dir * R(0, 0.25)); stage.shake(0.08) }
      }
    }
    for (const r of rocks) {
      r.life -= dt
      r.m.visible = r.life > 0
      const u = 1 - r.life / 0.62
      if (r.m.visible) r.m.scale.set(r.h * 0.9, r.h * (u < 0.15 ? u / 0.15 : u > 0.65 ? Math.max(0.01, 1 - (u - 0.65) / 0.35) : 1), 1)
    }
    // 光砲
    const bf = beamOf >= 0 ? sim.fighters[beamOf] : null
    if (bf && bf.state === 'ultimate' && bf.t < 1.2) {
      const act = actors[beamOf]
      const u = Math.min(1, (bf.t - 0.2) / 0.08)
      const end = Math.min(1, (1.2 - bf.t) / 0.12)
      const hx = act.x / U + bf.face * 1.15
      beam.visible = true
      beam.position.set(hx, 1.22, 0)
      beam.scale.set(bf.face * 4.6 * u, (0.95 + Math.sin(clock * 70) * 0.12) * end, 1)
      if (dt > 0) {
        fx.glow(hx, 1.22, 2.6, '#c8b8ff', 0.1)
        fx.bolt(hx + bf.face * R(0, 9), 1.22 + R(-0.5, 0.5), bf.face > 0 ? 0 : Math.PI, R(1.5, 3), Math.random() < 0.5 ? '#fff27a' : '#cbbdff')
        stage.shake(0.05)
      }
    } else { beam.visible = false; beamOf = -1 }

    // 掉落物
    const it = sim.item
    for (const k in items) items[k].visible = !!it && it.kind === k && (it.t < 9 || Math.sin(clock * 22) > 0)
    itemGlow.visible = !!it
    chute.visible = !!it && it.y > 0
    if (it) {
      const y = it.y / U + 0.42 + (it.y ? 0 : Math.abs(Math.sin(clock * 4)) * 0.14)
      items[it.kind].position.set(it.x / U, y, 0)
      items[it.kind].rotation.z = Math.sin(clock * 3) * 0.12
      itemGlow.position.set(it.x / U, y, 0); itemGlow.scale.setScalar(1 + Math.sin(clock * 6) * 0.1); set(itemGlow, 0.5)
      chute.position.set(it.x / U, y + 1.1, 0); chute.rotation.z = Math.sin(clock * 3) * 0.1
    }

    tug.visible = !!sim.duel
    if (sim.duel) {
      const k = Math.max(0.06, Math.min(0.94, 0.5 + (a.mash - b.mash) / 20))
      const left = a.x < b.x ? k : 1 - k
      const [L1, R1] = a.x < b.x ? [tugA, tugB] : [tugB, tugA]
      L1.position.x = -1.6; L1.scale.set(1.6 * left, 1, 1)
      R1.position.x = 1.6; R1.scale.set(-1.6 * (1 - left), 1, 1)
      tug.position.set(sim.duel.x / U, 2.75 + Math.sin(clock * 40) * 0.03, 0)
      if (dt > 0 && Math.random() < 0.5) fx.lines(sim.duel.x / U, 1.15, R(0, 6.28), 1, 1.4, '#ffe58a')
    }

    const wantDark = sim.cine ? 0.72 : sim.fighters.some((f) => f.state === 'ultimate') ? 0.4 : 0
    dark += (wantDark - dark) * (1 - Math.exp(-real * 12))
    dim.visible = dark > 0.01
    dim.position.set(cam.x, cam.y, 0)
    set(dim, dark)

    arena.update(dt, cam.x, fx)
    if (sim.phase === 'ko' && sim.winner < 0 && sim.roundWinner >= 0 && Math.max(...sim.wins) >= RULES.wins && dt > 0 && Math.random() < 0.3) fx.confetti()
    hud.update(sim, real, clock)
    stage.render(dt, real)
  }

  return {
    event,
    frame,
    resize: stage.resize,
    reset() { hud.reset(); beamOf = -1 },
    dispose: stage.dispose,
    stage
  }
}
