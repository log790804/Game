// 雙人排球的畫面：把模擬狀態畫成像素畫面，並把事件轉成特效、鏡頭與光源。規則不依賴這裡。
import { createPixelStage } from '@/shared/pixel/stage'
import { createSpriteKit } from '@/shared/pixel/sprite'
import { createPixelFx } from '@/shared/pixel/fx'
import { createPlayer } from './player'
import { art, cells, createQuad, createWorld } from './world'
import { BALL_R, RULES } from '../sim'

const RAMP = ['fire', 'ice']
const TINT = ['#ff4a5a', '#3f9dff']
const LIGHT = ['#ffb070', '#8fe9ff']
const SAND = ['#fff0c8', '#f0c890', '#c8926a', '#7a5070']
const GREEN = ['#f4fff0', '#a8ffb0', '#3fe07a', '#1a8a5a']
const WIDTH = 19.2 // 整個球場都要看得到，上方多留空間，高球才不會被計分板擋住
const MID = 4.4
const { PI, abs, atan2, cos, floor, hypot, max, min, sin } = Math
const lerp = (a, b, k) => a + (b - a) * k
const clamp = (v, a, b) => max(a, min(b, v))

export function createScene(THREE, canvas, { calm = false } = {}) {
  const stage = createPixelStage(THREE, canvas, { calm, minView: 240 })
  const kit = createSpriteKit(stage)
  const fx = createPixelFx(stage)
  const quad = createQuad(stage)
  const world = createWorld(kit, stage, fx, quad)
  const models = [0, 1].map((i) => createPlayer(kit, i))
  const { ppm } = stage
  const color = (hex) => new THREE.Color().setStyle(hex, THREE.LinearSRGBColorSpace)
  const place = (m, x, y) => m.position.set(stage.snap(x), stage.snap(y), 0)

  // 腳下的隊伍光圈與球的影子：影子越小代表球越高，用來判斷落點
  const marks = [0, 1, 2].map((i) => {
    const m = quad(i < 2 ? 48 : 40, i < 2 ? 12 : 10, 3, { ring: i < 2 ? 1 : 0 }, 'void main(){ float d = length(p/s)*2.; if (d > 1.) discard; float e = ring*step(.74, d); gl_FragColor = vec4(c*e, mix(.40, .95, e)*a); }')
    if (i < 2) m.u.c.value.copy(color(TINT[i]))
    m.visible = true
    return m
  })

  const ballSheet = { ...kit.sheet(art('ball'), { w: 352, h: 44 }), anims: cells([['roll', 0, 8]], 44, 44) }
  const trail = Array.from({ length: 8 }, () => ({ s: kit.sprite(ballSheet, { z: 24, lit: false }).show(false), life: 0, max: 1 }))
  const ball = kit.sprite(ballSheet, { z: 26 })
  // 必殺球的外焰：前端圓、後端拖尾
  const comet = quad(190, 90, 25, { c2: new THREE.Color(), dir: new THREE.Vector2(1, 0) }, `
    void main(){ vec2 q = vec2(dot(p, dir), dot(p, vec2(-dir.y, dir.x))); float back = max(0., -q.x); float n = fbm(vec2(q.x*.05 + t*13., q.y*.10)); float w = 27.*(1. - back/92.) + (n - .5)*18.; float d = (q.x > 0. ? length(q) : abs(q.y))/max(w, .1);
      if (d > 1. || back > 88.) discard; d += bayer(gl_FragCoord.xy)*.16; vec3 k = d < .45 ? vec3(1.,.99,.90) : d < .72 ? mix(c, vec3(1.), .45) : d < .9 ? c : c2; gl_FragColor = vec4(k, .85); }`)
  let roll = 0
  let trailAt = 0
  let trailT = 0

  // 必殺技：壓暗背景並放出集中線
  const cine = quad(1100, 700, 10, { o: new THREE.Vector2() }, `
    void main(){ vec2 d = p - o; float g = atan(d.y, d.x)*16.; float k = hash(vec2(floor(g), floor(t*15.))); float w = step(.58, k)*smoothstep(80. + k*120., 320., length(d))*smoothstep(.5, .2, abs(fract(g) - .5));
      float v = floor(a*.8*24. + .5)/24.; gl_FragColor = vec4(mix(vec3(.03,.01,.10), c, w*.9)*v, v); }`)
  const stars = Array.from({ length: 6 }, () => quad(14, 14, 34, {}, 'void main(){ vec2 q = abs(p); float d = q.x + q.y + min(q.x, q.y)*1.6; if (d > 6.5) discard; gl_FragColor = vec4(d < 4. ? vec3(1.,.98,.7) : vec3(1.,.72,.2), 1.); }'))

  let clock = 0
  let emitT = 0
  let tick = 0
  let cineT = 0
  let party = 0
  let stretch = 0
  const drama = (x, y, hex, seconds) => { cine.u.c.value.copy(color(hex)); cine.at = [x, y]; cineT = seconds }
  const say = (text, x, y, size, bottom, o = {}) => fx.text(text, clamp(x, -6.8, 6.8), min(y, 8), { size, vy: 2, g: 2, life: 0.9, top: '#fffbe0', bottom, ...o })
  const sand = (x, n, k) => {
    for (let i = 0; i < n; i += 1) {
      const a = fx.R(0.15, 0.85) * PI
      const v = fx.R(3, 11) * k
      fx.dot({ x: x + fx.R(-0.3, 0.3), y: 0.05, vx: cos(a) * v, vy: sin(a) * v, g: 20, drag: 0.8, life: fx.R(0.4, 0.95), size: fx.R(2, 5) | 0, ramp: SAND, glow: 0, ground: 0 })
    }
    fx.dust(x, 0, min(14, n / 2), 0.8 + k * 0.6, SAND)
  }
  const splash = (x, y, n, id, speed) => {
    for (let i = 0; i < n; i += 1) fx.dot({ x, y, vx: fx.R(-speed, speed), vy: fx.R(-speed * 0.3, speed), g: id ? 14 : 3, drag: 1.6, sway: id ? 0 : 12, life: fx.R(0.4, 1.1), size: 3, ramp: RAMP[id], glow: 0.5 })
  }
  // 快到碰球上限時提醒
  const count = (sim, x, y) => {
    const left = RULES.touches - sim.touches
    if (sim.mode === 'rally' && left <= 1) say(left ? '再碰 1 次！' : '快過網！', x, y + 0.8, 17, left ? '#ffb02a' : '#ff4a5a', { life: 0.7 })
  }

  function onPoint(e, sim) {
    const c = RAMP[e.id]
    const big = e.how === 'super'
    const k = big ? 1 : e.how === 'spike' ? 0.6 : 0.25
    const inX = e.x * 0.9
    sand(e.x, 16 + k * 46, 0.7 + k * 0.5)
    fx.ring(e.x, 0.05, 1.6 + k * 4, SAND, { squash: 0.24, thick: 4 + k * 5, life: 0.45 })
    if (k > 0.3) {
      fx.star(e.x, 0.4, 1 + k * 1.8, c, { n: 14, life: 0.28 })
      fx.crack(e.x, 0.02, 2.5 + k * 3, c, 0.8)
      fx.glow(e.x, 0.5, 2.5 + k * 3, c, { life: 0.5, light: 1 + k })
      fx.sparks(e.x, 0.3, 18 + k * 34, c, { angle: PI / 2, spread: 1.2, speed: 10 + k * 8, life: 0.55, ground: 0 })
      stage.flash(0.1 + k * 0.25, big ? LIGHT[e.id] : '#ffffff')
      stage.split(2 + k * 2)
      stage.focus(clamp(e.x * 0.7, -4.6, 4.6), 2.4, 0.5, 0.72)
    }
    if (big) {
      fx.pillar(e.x, 0, 7.5, 1.7, PI / 2, c, 0.5)
      for (const s of [-1, 1]) for (let i = 1; i < 4; i += 1) { const x = e.x + s * i * 1.1; if (abs(x) < 8) fx.pillar(x, 0, 2.6 - i * 0.5, 0.8, PI / 2, c, 0.3 + i * 0.05) }
      splash(e.x, 0.5, 60, e.id, 11)
      if (e.id) for (let i = 0; i < 5; i += 1) fx.bolt(e.x, 0.2, e.x + fx.R(-3, 3), fx.R(1, 4.5), '#d8f8ff', { w: 3, life: 0.3 })
    }
    stage.shake(0.15 + k * 0.75)
    const text = { super: '必殺得分！', spike: '殺球得分！', fault: '碰球過多！', error: '沒過網！', drop: '落地！' }[e.how]
    say(text, inX, 2.4 + k, 20 + k * 14, e.how === 'error' || e.how === 'fault' ? '#a08bc0' : TINT[e.id], { life: 1.2, vy: 1.4 })
    if (e.rally >= 12) say(`${e.rally} 拍！`, inX, 1.6, 18, '#ffb02a', { life: 1.2, vy: 1 })
    models[e.id].mood(true)
    models[1 - e.id].mood(false)
    world.cheer(1 + k * 1.4, e.id)
    if (e.won) party = 2.5
  }

  function event(e, sim) {
    const m = models[e.id]
    const p = sim.players[e.id]
    const c = RAMP[e.id]
    switch (e.type) {
      case 'jump': fx.dust(e.x, 0, 8, 0.9, SAND); m.impulse(4); break
      case 'land': fx.dust(e.x, 0, 7, min(1.2, e.v / 11), SAND); m.land(); m.impulse(-min(4, e.v * 0.28)); break
      case 'serve':
        fx.ring(e.x, e.y, 1.6, c, { life: 0.4 })
        fx.gather(e.x, e.y, c, 1.8, 16)
        break
      case 'arm':
        m.arm()
        fx.pillar(p.x, p.y, 5, 1.3, PI / 2, c, 0.5)
        fx.ring(p.x, p.y + 1, 3.2, c, { life: 0.5, thick: 6 })
        fx.sparks(p.x, p.y + 0.4, 40, c, { angle: PI / 2, spread: 1, speed: 13, life: 0.8, g: 2 })
        fx.glow(p.x, p.y + 1, 4, c, { life: 0.6, light: 1.2 })
        say('蓄勢待發！', p.x, p.y + 3, 22, TINT[e.id])
        stage.shake(0.25)
        break
      case 'spike': {
        const a = atan2(e.vy, e.vx)
        stretch = 1
        m.act('spike')
        m.impulse(5)
        fx.slash(p.x + p.dir * 0.25, p.y + 1.7, { from: 130, to: -50, r: 1.35, width: 0.5, ramp: c, life: 0.24, facing: p.dir })
        if (e.big) {
          drama(e.x, e.y, TINT[e.id], 0.62)
          fx.star(e.x, e.y, 3, c, { n: 18, life: 0.4 })
          fx.star(e.x, e.y, 1.6, 'white', { n: 12, life: 0.3 })
          fx.ring(e.x, e.y, 5, c, { life: 0.5, thick: 8 })
          fx.glow(e.x, e.y, 5, c, { life: 0.7, power: 0.7, light: 1.6 })
          fx.sparks(e.x, e.y, 60, c, { speed: 17, life: 0.7 })
          splash(e.x, e.y, 40, e.id, 9)
          if (e.id) for (let i = 0; i < 5; i += 1) fx.bolt(e.x, e.y, e.x + fx.R(-2.6, 2.6), e.y + fx.R(-2.2, 2.2), '#d8f8ff', { w: 3, life: 0.35 })
          stage.focus(clamp(e.x, -4.8, 4.8), max(2.8, e.y - 0.8), 0.62, 0.58)
          stage.flash(0.35, LIGHT[e.id])
          stage.split(4)
          stage.shake(0.8)
          world.cheer(1.6, e.id)
          break
        }
        if (e.soft) { fx.ring(e.x, e.y, 1.3, c, { life: 0.26 }); fx.sparks(e.x, e.y, 8, c, { angle: a, spread: 0.6, speed: 8, life: 0.3 }); break }
        fx.star(e.x, e.y, 1.5, c, { n: 13, life: 0.22 })
        fx.ring(e.x, e.y, 2.1, c, { life: 0.32, thick: 5 })
        fx.sparks(e.x, e.y, 24, c, { angle: a, spread: 0.5, speed: 17, life: 0.38 })
        fx.sparks(e.x, e.y, 8, 'white', { speed: 9, life: 0.22 })
        fx.glow(e.x, e.y, 2.4, c, { life: 0.28 })
        stage.split(1.6)
        stage.shake(0.28)
        break
      }
      case 'tip':
        m.act('tip')
        fx.ring(e.x, e.y, 0.9, 'white', { life: 0.24, thick: 2 })
        fx.sparks(e.x, e.y, 7, c, { speed: 5, life: 0.3, g: 4 })
        say('輕吊', p.x, p.y + 3, 15, TINT[e.id], { life: 0.6 })
        break
      case 'block':
        m.act('block')
        m.impulse(-3)
        stretch = 1
        fx.star(e.x, e.y, e.big ? 3 : 2, c, { n: 15, life: 0.3 })
        fx.ring(e.x, e.y, e.big ? 5 : 3, c, { life: 0.4, thick: 7 })
        fx.sparks(e.x, e.y, e.big ? 54 : 34, c, { angle: p.dir > 0 ? -0.4 : PI + 0.4, spread: 0.9, speed: 17, life: 0.45 })
        fx.sparks(e.x, e.y, 14, 'gold', { speed: 11, life: 0.3 })
        fx.glow(e.x, e.y, 3.6, c, { life: 0.4, light: 1.5 })
        say(e.big ? '擋下必殺！' : '攔網！', e.x, e.y + 0.9, e.big ? 32 : 27, TINT[e.id])
        stage.flash(e.big ? 0.35 : 0.2)
        stage.split(3)
        stage.shake(e.big ? 0.8 : 0.5)
        stage.focus(e.x * 0.7, max(2.8, e.y - 0.6), 0.3, 0.74)
        world.net(6)
        world.cheer(1.4, e.id)
        break
      case 'set':
        m.act('set')
        m.impulse(e.perfect ? 5 : 3)
        if (e.perfect) {
          fx.star(e.x, e.y, e.big ? 2.4 : 1.5, GREEN, { n: 13, life: 0.28 })
          fx.ring(e.x, e.y, e.big ? 3.6 : 2.4, GREEN, { life: 0.4, thick: 5 })
          fx.sparks(e.x, e.y, 26, GREEN, { angle: PI / 2, spread: 1, speed: 12, life: 0.45 })
          fx.glow(e.x, e.y, 3, GREEN, { life: 0.35 })
          say(e.big ? '完美化解！' : '完美接球！', e.x, e.y + 1.5, e.big ? 28 : 21, '#3fe07a')
          stage.shake(0.2)
          world.cheer(0.8, e.id)
        } else { fx.ring(e.x, e.y, 1, c, { life: 0.24, thick: 3 }); fx.sparks(e.x, e.y, 8, c, { angle: PI / 2, spread: 0.6, speed: 8, life: 0.3 }) }
        count(sim, e.x, e.y)
        break
      case 'bump':
        m.act('bump')
        m.impulse(-3)
        fx.ring(e.x, e.y - 0.4, 0.9, e.hot ? c : 'white', { life: 0.22, thick: 3 })
        fx.sparks(e.x, e.y - 0.4, e.hot ? 14 : 6, e.hot ? c : 'white', { speed: e.hot ? 9 : 5, life: 0.28 })
        if (e.hot) { m.hit(0.6); stage.shake(0.18) }
        count(sim, e.x, e.y)
        break
      case 'dive': fx.dust(e.x - e.dir * 0.4, 0, 12, 1.4, SAND); fx.sparks(e.x, 0.3, 8, c, { angle: e.dir > 0 ? PI : 0, spread: 0.4, speed: 9, life: 0.25 }); break
      case 'save':
        fx.star(e.x, e.y, 1.2, 'gold', { n: 11, life: 0.24 })
        fx.ring(e.x, e.y, 1.9, 'gold', { life: 0.32, thick: 4 })
        sand(e.x, 14, 0.7)
        say('救球！', e.x, 1.9, 21, TINT[e.id])
        stage.shake(0.2)
        world.cheer(0.7, e.id)
        count(sim, e.x, e.y + 0.8)
        break
      case 'blast': {
        const o = RAMP[1 - e.id]
        m.hit(1.6)
        fx.star(e.x, e.y, 2.6, o, { n: 16, life: 0.32 })
        fx.ring(e.x, e.y, 4, o, { life: 0.42, thick: 7 })
        fx.sparks(e.x, e.y, 46, o, { speed: 16, life: 0.55 })
        fx.glow(e.x, e.y, 4, o, { life: 0.5, light: 1.6 })
        splash(e.x, e.y, 30, 1 - e.id, 9)
        say('轟飛！', e.x, e.y + 1.4, 30, TINT[1 - e.id])
        stage.flash(0.28, LIGHT[1 - e.id])
        stage.split(3.5)
        stage.shake(0.75)
        break
      }
      case 'wall': {
        const i = e.x > 0 ? 1 : 0
        const k = min(1, e.v / 20)
        world.wall(i, (i ? 1 : -1) * (4 + k * 14))
        fx.star(e.x + (i ? 0.45 : -0.45), e.y, 0.5 + k * 0.7, 'gold', { n: 9, life: 0.16 })
        fx.sparks(e.x, e.y, 6 + k * 14, 'gold', { angle: i ? PI : 0, spread: 1, speed: 6 + k * 8, life: 0.35 })
        stage.shake(0.06 + k * 0.2)
        break
      }
      case 'net': case 'tape':
        world.net(-(Math.sign(sim.ball.vx) || 1) * (3 + min(7, e.v * 0.4)))
        fx.ring(e.x, e.y, 0.8, 'white', { life: 0.2, thick: 2 })
        fx.sparks(0, min(e.y, 2.6), 8, 'white', { speed: 5, life: 0.3 })
        if (e.type === 'tape') say('擦網！', 0, 3.6, 15, '#a08bc0', { life: 0.6 })
        break
      case 'gaugeFull':
        fx.ring(p.x, p.y + 0.9, 2.6, 'gold', { life: 0.5 })
        fx.glow(p.x, p.y + 0.9, 3, 'gold', { life: 0.5, light: 1.2 })
        fx.sparks(p.x, p.y + 0.9, 26, 'gold', { speed: 9, life: 0.6, g: 4 })
        break
      case 'point': onPoint(e, sim); break
      case 'over': party = 5; world.cheer(2.6, e.winner); break
      default:
    }
  }

  function placeBall(sim, dt, alpha) {
    const b = sim.ball
    const x = lerp(b.px, b.x, alpha)
    let y = lerp(b.py, b.y, alpha)
    const waiting = sim.mode === 'serve' && sim.wait > 0
    if (waiting) y += sin(clock * 6) * 0.08
    const speed = hypot(b.vx, b.vy)
    roll += waiting ? dt * 5 : (b.vx * dt) / BALL_R
    stretch = max(0, stretch - dt * 5)
    const hot = b.kind !== 'free'
    // 沿飛行方向拉長
    const s = clamp((speed - 12) * 0.013, 0, 0.22) + stretch * 0.14
    ball.at(x, y).frame('roll', floor((roll * 8) / PI))
    ball.u.scale.value.set(1 + s, 1 - s * 0.7)
    ball.u.rot.value = s > 0.02 ? atan2(b.vy, b.vx) : 0
    ball.edge(hot ? LIGHT[b.by] : '#ffffff', hot ? 1 : 0)
    for (const g of trail) {
      if (g.life <= 0) continue
      g.life -= dt
      g.s.u.alpha.value = max(0, (g.life / g.max) * 0.65)
      if (g.life <= 0) g.s.show(false)
    }
    trailT -= dt
    if (hot && trailT <= 0 && dt > 0 && sim.freeze <= 0) {
      trailT = 0.018
      const g = trail[trailAt]
      trailAt = (trailAt + 1) % trail.length
      g.s.copy(ball).show(true).flash(TINT[b.by], 0.8)
      g.life = g.max = 0.15
    }
    comet.visible = b.kind === 'super'
    if (comet.visible) {
      comet.u.t.value = clock
      comet.u.c.value.copy(color(b.by ? '#5ad0ff' : '#ff9a2a'))
      comet.u.c2.value.copy(color(b.by ? '#2a5cf0' : '#e0283a'))
      comet.u.dir.value.set(b.vx / (speed || 1), b.vy / (speed || 1))
      // 方向可能是直的，用正方形畫布才不會被裁掉
      comet.u.s.value.set(190, 190)
      comet.scale.set(190 / ppm, 190 / ppm, 1)
      place(comet, x, y)
      stage.light(x, y, LIGHT[b.by], 5, 1.2, 0.03)
    } else if (hot) stage.light(x, y, LIGHT[b.by], 3, 0.8, 0.03)
    return { x, y }
  }

  const api = {
    stage, models, event,
    ready: stage.loaded(),
    resize: stage.resize,
    dispose: stage.dispose,
    reset() { party = 0; cineT = 0; for (const m of models) m.reset() },
    frame(sim, dt, alpha, real) {
      const frozen = sim.freeze > 0
      const step = frozen ? dt * 0.15 : dt
      const a = frozen ? 1 : alpha
      clock += dt
      world.update(sim, dt, clock)
      models.forEach((m, i) => m.update(sim.players[i], sim, step, clock, a))
      const b = placeBall(sim, step, a)

      sim.players.forEach((p, i) => {
        const m = models[i]
        const k = max(0.5, 1 - p.y * 0.12)
        marks[i].scale.set((48 * k) / ppm, (12 * k) / ppm, 1)
        place(marks[i], m.x, 0)
        for (let q = 0; q < 3; q += 1) {
          const s = stars[i * 3 + q]
          s.visible = p.state === 'stun' && p.ground
          place(s, m.x + cos(clock * 5 + q * 2.09) * 0.55, p.y + 1.75 + sin(clock * 5 + q * 2.09) * 0.13)
        }
      })
      const bk = clamp(1.05 - b.y * 0.075, 0.4, 1)
      marks[2].scale.set((40 * bk) / ppm, (10 * bk) / ppm, 1)
      place(marks[2], b.x, 0)

      // 持續性特效以固定頻率產生，與更新率無關
      emitT += frozen ? 0 : dt
      while (emitT > 1 / 60) {
        emitT -= 1 / 60
        tick += 1
        const s = sim.ball
        if (s.kind === 'super') {
          fx.dot({ x: b.x + fx.R(-0.3, 0.3), y: b.y + fx.R(-0.3, 0.3), life: 0.5, size: 9, ramp: RAMP[s.by], glow: 0.7 })
          fx.dot({ x: b.x + fx.R(-0.4, 0.4), y: b.y + fx.R(-0.4, 0.4), vx: -s.vx * 0.15 + fx.R(-2, 2), vy: fx.R(-1, 3), g: s.by ? 9 : 0, life: 0.6, size: 3, ramp: RAMP[s.by], glow: 0.5 })
          if (s.by && tick % 3 === 0) fx.bolt(b.x, b.y, b.x + fx.R(-1.4, 1.4), b.y + fx.R(-1.4, 1.4))
        } else if (s.kind === 'smash') {
          fx.dot({ x: b.x + fx.R(-0.2, 0.2), y: b.y + fx.R(-0.2, 0.2), life: 0.35, size: 6, ramp: RAMP[s.by], glow: 0.7 })
        } else if (sim.mode === 'rally' && hypot(s.vx, s.vy) > 8 && tick % 2) fx.dot({ x: b.x, y: b.y, life: 0.2, size: 4, ramp: 'white', glow: 0.85 })
        for (const p of sim.players) {
          const c = RAMP[p.id]
          if (p.armed) {
            fx.dot({ x: p.x + fx.R(-0.45, 0.45), y: p.y + fx.R(0.1, 1.9), vy: fx.R(2, 5), life: 0.45, size: 4, ramp: c, glow: 0.6 })
            if (p.id && tick % 9 === 0) fx.bolt(p.x + fx.R(-0.5, 0.5), p.y + 0.2, p.x + fx.R(-0.8, 0.8), p.y + 2.3)
            stage.light(p.x, p.y + 1, LIGHT[p.id], 3, 0.8, 0.03)
          } else if (p.gauge >= 100 && tick % 3 === 0) fx.dot({ x: p.x + fx.R(-0.5, 0.5), y: p.y + fx.R(0, 0.6), vy: fx.R(2, 5), life: 0.4, size: 2, ramp: 'gold', glow: 0.6 })
          if (p.state === 'dive' && p.ground && abs(p.vx) > 2 && p.t > 0.2) fx.dot({ x: p.x + fx.R(-0.5, 0.5), y: 0.05, vx: -p.vx * 0.2, vy: fx.R(1, 4), g: 14, life: 0.4, size: 3, ramp: SAND, glow: 0, ground: 0 })
          if (p.state === 'free' && p.ground && abs(p.vx) > 5 && Math.random() < 0.16) fx.puff(p.x - Math.sign(p.vx) * 0.3, 0.05, 0.1, SAND, { vx: -Math.sign(p.vx) * 1.2, life: 0.3 })
        }
        if (party > 0) {
          party -= 1 / 60
          if (tick % 2) fx.dot({ x: fx.R(-8.8, 8.8), y: 9, vx: fx.R(-1, 1), vy: -2.8, sway: 8, life: 3.2, size: 3, glow: 0, ramp: Array(4).fill(fx.pick(['#ffd45a', '#ff4a7a', '#5fe6ff', '#b080ff', '#7affa0'])) })
        }
      }

      cineT -= real
      const cu = cine.u
      cu.a.value = clamp(cu.a.value + (cineT > 0 && !calm ? real * 9 : -real * 4), 0, 1)
      cu.t.value = clock
      cine.visible = cu.a.value > 0.02 && !!cine.at
      if (cine.visible) {
        cine.position.set(stage.cam.x, stage.cam.y, 0)
        cu.o.value.set((cine.at[0] - stage.cam.x) * ppm, (cine.at[1] - stage.cam.y) * ppm)
      }

      // 平常全場可見，只輕微跟著球移動
      if (sim.phase === 'over' && sim.winner >= 0) stage.look(clamp(sim.players[sim.winner].x, -5, 5), 2.6, 280, 2.2)
      else {
        const high = max(0, min(b.y, 10.5) - 8.2)
        stage.look(clamp(b.x * 0.05, -0.4, 0.4), MID + high * 0.6, ((WIDTH + high * 1.4) * ppm) / (stage.vw / stage.vh), 4)
      }
      fx.update(dt)
      stage.render(dt, real)
    }
  }
  return api
}
