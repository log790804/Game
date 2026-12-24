// 投籃對決的畫面：把模擬狀態畫成像素畫面，並把事件轉成特效、鏡頭與光源。規則不依賴這裡。
import { createPixelStage, GLSL } from '@/shared/pixel/stage'
import { createSpriteKit } from '@/shared/pixel/sprite'
import { createPixelFx } from '@/shared/pixel/fx'
import { isTouch } from '@/shared/touch/device'
import { keyFor, play } from '@/shared/arcade/solo'
import { createPlayer } from './player'
import { art, cells, createWorld } from './world'
import { PRANKS, RULES, THREE as LINE } from '../sim'

const RAMP = ['fire', 'ice']
const TINT = ['#ff4a5a', '#3f9dff']
const PETAL = ['#fff0f6', '#ffb0cc', '#ff6f9c', '#b02a5c']
const GREEN = ['#f4fff0', '#a8ffb0', '#3fe07a', '#1a8a5a']
const PRANK = { wobble: ['violet', '#b070ff', '籃框亂飄！'], small: [PETAL, '#ff5a7a', '籃框縮小！'], ice: ['ice', '#7fe0ff', '結冰！'] }
const DOTS = 20
const WIDTH = 18.8 // 整個球場都要看得到
const MID = 3.55
const TOP = 6.1 // 手機看到的高度；以下多出來的空間都留給地板下方的按鍵
const { PI } = Math
const lerp = (a, b, k) => a + (b - a) * k
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

export function createScene(THREE, canvas, { calm = false } = {}) {
  const stage = createPixelStage(THREE, canvas, { calm, minView: 240 })
  const kit = createSpriteKit(stage)
  const fx = createPixelFx(stage)
  const world = createWorld(kit, stage, fx)
  const models = [0, 1].map((i) => createPlayer(kit, stage, i))
  const { ppm } = stage
  const color = (hex) => new THREE.Color().setStyle(hex, THREE.LinearSRGBColorSpace)

  // 著色器畫的小元件：p 為以中心為原點的像素座標，s 為像素大小
  const quad = (w, h, z, body, hex = '#ffffff') => {
    const u = { t: { value: 0 }, c: { value: color(hex) }, s: { value: new THREE.Vector2(w, h) } }
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: u,
      vertexShader: 'varying vec2 p; uniform vec2 s; void main(){ p = position.xy*s; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 p; uniform float t; uniform vec3 c; uniform vec2 s; ${GLSL} ${body}`
    }))
    m.scale.set(w / ppm, h / ppm, 1)
    m.visible = false
    m.frustumCulled = false
    m.renderOrder = z
    m.u = u
    stage.scene.add(m)
    return m
  }
  const place = (m, x, y) => m.position.set(stage.snap(x), stage.snap(y), 0)
  const SHADOW = (ring) => `void main(){ float d = length(p/s)*2.; if (d > 1.) discard; float e = ${ring}*step(.74, d); gl_FragColor = vec4(c*e, mix(.42, .95, e)); }`
  const marks = TINT.map((hex) => quad(46, 12, 3, SHADOW('1.'), hex))
  marks.forEach((m) => { m.visible = true })

  // 球：兩人手上各一顆，其他給飛行中的球輪流使用
  const ballSheet = { ...kit.sheet(art('ball'), { w: 208, h: 26 }), anims: cells([['roll', 0, 8]], 26, 26) }
  const balls = Array.from({ length: 12 }, () => ({ s: kit.sprite(ballSheet, { z: 33 }).show(false), shade: quad(22, 6, 3, SHADOW('0.')) }))
  const held = [0, 1].map(() => kit.sprite(ballSheet, { z: 26 }))

  // 瞄準線：放手後球會走的路。綠色會進、紅色會砸到對手
  const DOT = 'void main(){ float d = length(p); if (d > 4.6) discard; gl_FragColor = vec4(d > 3.4 ? vec3(.05,.03,.12) : mix(c, vec3(1.), step(length(p - vec2(-1.,1.)), 1.2)*.7), 1.); }'
  const dots = [0, 1].map(() => Array.from({ length: DOTS }, () => quad(10, 10, 58, DOT)))
  const cross = [0, 1].map(() => quad(44, 44, 59, `
    void main(){ float d = length(p), a = atan(p.y, p.x) + t*2.; bool ring = d > 15. && d < 18.5 && fract(a/6.2832*4.) > .22; bool tick = d > 11. && d < 21. && min(abs(p.x), abs(p.y)) < 1.6;
      bool ink = d > 13.5 && d < 20. && fract(a/6.2832*4.) > .17; if (!ring && !tick && !ink) discard; gl_FragColor = vec4(ring || tick ? c : vec3(.05,.03,.12), 1.); }`, '#ff4a4a'))

  // 干擾道具：頭上的提示、飛行中的圖示、籃框旁的狀態
  const icons = () => Object.fromEntries(PRANKS.map((k) => [k, kit.image(art(`item-${k}`), 42, 36, { z: 61, normal: true }).show(false)]))
  const ready = [icons(), icons()]
  const flying = [icons(), icons()]
  const bubble = [0, 1].map(() => quad(52, 52, 60, `
    void main(){ float r = length(p)/(24. + sin(t*8.)*1.2); if (r > 1.) discard; float rim = step(.88, r); float v = ditherStep(smoothstep(.5, 1., r)*.8, 5.); float al = max(rim, .35 + v*.4); gl_FragColor = vec4(mix(vec3(.12,.07,.28), c, max(rim, v))*al, al); }`, '#ffd45a'))
  const ice = [0, 1].map(() => kit.image(art('iceblock'), 84, 128, { z: 40, normal: true }).show(false))
  const stars = Array.from({ length: 6 }, () => quad(14, 14, 34, 'void main(){ vec2 q = abs(p); float d = q.x + q.y + min(q.x, q.y)*1.6; if (d > 6.5) discard; gl_FragColor = vec4(d < 4. ? vec3(1.,.98,.7) : vec3(1.,.72,.2), 1.); }'))

  let clock = 0
  let emitT = 0
  let tick = 0
  let party = 0
  let hint = 0
  const say = (text, x, y, size, bottom, o = {}) => fx.text(text, clamp(x, -7.8, 7.8), y, { size, vy: 2, g: 2, life: 0.9, top: '#fffbe0', bottom, ...o })
  const still = { vy: 0, g: 0, life: 0.6, pop: false }

  function onScore(e, sim) {
    const c = RAMP[e.id]
    const k = e.fire ? 1 : e.base === 3 && !e.gift ? 0.7 : 0.35
    say(`+${e.pts}`, e.x, e.y + 1.9, 24 + k * 14, e.fire ? '#ff6a2a' : TINT[e.id], { life: 1 })
    if (e.gift) say('投錯框，送分！', e.x, e.y + 2.8, 18, '#ffd45a', { life: 1.2 })
    else if (e.swish) say('空心！', e.x, e.y - 1.2, 15, '#3fe07a', { vy: -0.5, g: 0 })
    fx.star(e.x, e.y - 0.3, 0.8 + k, c, { n: 12, life: 0.24 })
    fx.ring(e.x, e.y - 0.1, 1.2 + k * 2, c, { life: 0.4, thick: 3 + k * 4 })
    fx.glow(e.x, e.y - 0.2, 2 + k * 2, c, { life: 0.4, light: 0.8 + k * 0.6 })
    fx.sparks(e.x, e.y - 0.5, 14 + k * 24, e.fire ? 'fire' : c, { angle: -PI / 2, spread: 1.1, speed: 8 + k * 8, life: 0.5, ground: 0 })
    for (let i = 0; i < 8 + k * 16; i += 1) fx.dot({ x: e.x, y: e.y - 0.4, vx: fx.R(-6, 6), vy: fx.R(0, 6), g: 5, drag: 2, sway: 12, life: fx.R(0.5, 1.3), size: 3, ramp: e.id ? 'ice' : PETAL, glow: 0.3 })
    world.kick(e.id, 8 + k * 10)
    world.cheer(0.8 + k, e.id)
    if (!e.gift) models[e.id].cheer()
    stage.shake(0.1 + k * 0.22)
    if (e.fire) stage.flash(0.12, '#ffb070')
    if (sim.sudden) party = 2.5
  }

  function event(e, sim) {
    const m = models[e.id]
    const p = sim.players[e.id]
    const c = RAMP[e.id]
    switch (e.type) {
      case 'charge': m.impulse(-2); break
      case 'shoot':
        m.impulse(4)
        fx.ring(e.x, e.y, e.good ? 1.4 : 0.7, e.good ? GREEN : 'white', { life: 0.25, thick: e.good ? 4 : 2 })
        if (e.good) fx.sparks(e.x, e.y, 14, GREEN, { speed: 8, life: 0.35 })
        break
      case 'refill': fx.ring(p.x + p.face * 0.4, 1, 0.6, 'gold', { life: 0.18, thick: 2 }); break
      case 'bounce': if (e.v > 3) fx.dust(e.x, 0, 3, Math.min(0.7, e.v / 12)); break
      case 'rim':
        world.rattle(e.id, Math.min(6, e.v * 0.8))
        fx.star(e.x, e.y, 0.5, 'gold', { n: 7, life: 0.12 })
        fx.sparks(e.x, e.y, 8, 'gold', { speed: 7, life: 0.3 })
        stage.shake(0.08)
        break
      case 'miss': if (!e.hit) say('沒進', e.x, 0.9, 14, '#a08bc0', { life: 0.6 }); break
      case 'clash':
        fx.star(e.x, e.y, 1.6, 'gold', { n: 13, life: 0.24 })
        fx.ring(e.x, e.y, 2, 'white', { life: 0.3 })
        fx.sparks(e.x, e.y, 24, 'gold', { speed: 13, life: 0.4 })
        say('撞球！', e.x, e.y + 0.6, 20, '#ffb02a')
        stage.shake(0.25)
        break
      case 'hit':
        fx.star(e.x, e.y, 1.8, RAMP[e.by], { n: 14, life: 0.26 })
        fx.ring(e.x, e.y, 2.6, RAMP[e.by], { life: 0.35, thick: 5 })
        fx.sparks(e.x, e.y, 28, 'gold', { speed: 13, life: 0.4 })
        fx.glow(e.x, e.y, 3, RAMP[e.by])
        say('砸中！', e.x, 3, 26, TINT[e.by])
        m.hit()
        stage.shake(0.45)
        stage.split(2.5)
        world.cheer(1.2, e.by)
        break
      case 'fire':
        fx.pillar(p.x, 0, 4.4, 1.1, PI / 2, 'fire', 0.45)
        fx.ring(p.x, 1, 2.8, 'fire', { life: 0.5, thick: 6 })
        fx.sparks(p.x, 0.4, 36, 'fire', { angle: PI / 2, spread: 0.9, speed: 12, life: 0.8, g: 3 })
        say('火球！每球 +1', p.x, 3, 22, '#ff6a2a', { life: 1.3 })
        world.cheer(1.6, e.id)
        break
      case 'douse':
        for (let i = 0; i < 10; i += 1) fx.puff(e.x + fx.R(-0.5, 0.5), fx.R(0.4, 2), fx.R(0.12, 0.28), 'dust', { vy: fx.R(1, 2.5), life: fx.R(0.5, 0.9) })
        break
      case 'gaugeFull':
        fx.ring(p.x, 0.9, 2.2, 'gold', { life: 0.5 })
        fx.sparks(p.x, 0.9, 22, 'gold', { speed: 9, life: 0.6, g: 4 })
        break
      case 'prank': {
        const [ramp] = PRANK[e.kind]
        m.impulse(5)
        fx.star(e.x, e.y, 1.6, ramp, { n: 12, life: 0.25 })
        fx.ring(e.x, e.y, 2.4, ramp, { life: 0.35, thick: 5 })
        stage.shake(0.2)
        break
      }
      case 'pranked': {
        const [ramp, hex, text] = PRANK[e.kind]
        const y = e.kind === 'ice' ? 3 : e.y + 2
        fx.star(e.x, e.y, 2.2, ramp, { n: 15, life: 0.3 })
        fx.ring(e.x, e.y, 3.2, ramp, { life: 0.45, thick: 7 })
        fx.glow(e.x, e.y, 4, ramp, { life: 0.5, light: 1.4 })
        fx.sparks(e.x, e.y, 40, ramp, { speed: 14, life: 0.5 })
        say(text, e.x, y, 28, hex, { life: 1.4, vy: 0.6, g: 0.5 })
        if (e.kind === 'ice') models[e.id].hit()
        else world.rattle(e.id, 9)
        stage.flash(0.16, hex)
        stage.shake(0.4)
        stage.split(2)
        world.cheer(1.2, e.by)
        break
      }
      case 'crack': fx.sparks(e.x + fx.R(-0.4, 0.4), fx.R(0.6, 2), 8, 'ice', { speed: 8, life: 0.35 }); stage.shake(0.08); break
      case 'thaw':
        fx.sparks(e.x, 1.2, 36, 'ice', { speed: 12, life: 0.5, size: 3, ground: 0 })
        fx.ring(e.x, 1.1, 2, 'ice', { life: 0.3 })
        break
      case 'score': onScore(e, sim); break
      case 'over': party = 5; world.cheer(2.4, e.winner); break
      default:
    }
  }

  // 瞄準線與「放開」提示
  function drawAim(p, i, sim) {
    const on = p.state === 'charge' && sim.phase === 'play'
    const a = on ? sim.aim(p) : null
    world.glow(i, on && a.good)
    cross[i].visible = on && a.hit
    if (cross[i].visible) {
      cross[i].u.t.value = clock * 2
      place(cross[i], models[1 - i].x, 1.2)
    }
    const hex = !on ? null : a.good ? '#4dff8a' : a.hit ? '#ff5a4a' : '#fff0c8'
    dots[i].forEach((d, k) => {
      const t = on ? ((k + ((clock * 3) % 1)) / DOTS) * 1.3 : 0
      d.visible = on && t < a.t && t > 0.05
      if (!d.visible) return
      d.u.c.value.copy(color(hex))
      const s = (a.good ? 13 : 10) / ppm
      d.scale.set(s, s, 1)
      place(d, a.x + a.vx * t, a.y + a.vy * t - 9 * t * t)
    })
    return a
  }

  const api = {
    stage, models, event,
    ready: stage.loaded(),
    resize: stage.resize,
    dispose: stage.dispose,
    reset() { party = 0; hint = 0 },
    frame(sim, dt, alpha, real) {
      const a = sim.freeze > 0 ? 1 : alpha
      clock += dt
      world.update(sim, dt, clock, a)
      models.forEach((m, i) => m.update(sim.players[i], sim, dt, clock, a))

      hint -= dt
      const nag = hint <= 0
      if (nag) hint = 0.36
      sim.players.forEach((p, i) => {
        const m = models[i]
        place(marks[i], m.x, 0)
        const has = p.reload <= 0 && p.state !== 'stun' && sim.phase !== 'over'
        held[i].show(has)
        if (has) {
          const at = m.ball(p)
          held[i].at(at.x, at.y).frame('roll', Math.floor(Math.abs(p.vx) > 0.8 ? clock * 14 : 0))
          held[i].edge('#ff7a2a', p.streak >= RULES.fire ? 1 : 0)
        }
        const aim = drawAim(p, i, sim)
        // 剛開始玩的人：頭上提示按哪顆鍵、什麼時候放手
        const mine = !i || !(play.solo || isTouch) // 手機只有單人，電腦不用提示
        if (nag && sim.phase === 'play' && mine && p.stats.made < 2) {
          const key = isTouch ? '投籃' : keyFor(i, ['F', '「.」鍵'], '空白鍵')
          if (aim?.good) say('放開！', sim.hoops[i].x, 5.7, 22, '#3fe07a', still)
          else if (!aim && p.state === 'free' && p.reload <= 0) say(`按住 ${key}`, m.x, 3, 20, TINT[i], still)
        }
        if (nag && p.state === 'ice' && mine) say('連按掙脫！', m.x, 3.5, 17, '#7fe0ff', still)

        const full = p.gauge >= 100 && sim.phase === 'play' && p.state !== 'ice'
        bubble[i].visible = full
        for (const k of PRANKS) ready[i][k].show(full && p.prank === k)
        if (full) {
          const side = clamp(m.x - p.dir * 0.95, -8.9, 8.9)
          const y = 3.15 + Math.sin(clock * 5) * 0.08
          bubble[i].u.t.value = clock
          place(bubble[i], side, y)
          ready[i][p.prank].at(side, y)
          stage.light(side, y, '#ffd45a', 2, 0.6)
          if (nag && mine && !isTouch) say(`按 ${keyFor(i, ['G', '「/」'], 'D')}`, side, y + 0.85, 17, '#ffd45a', still)
        }
        const fly = sim.pranks.find((k) => k.from === i)
        for (const k of PRANKS) flying[i][k].show(fly?.kind === k)
        if (fly) {
          const u = Math.min(1, fly.t / 0.5)
          const to = fly.kind === 'ice' ? [models[1 - i].x, 1.2] : [sim.hoops[1 - i].x, sim.hoops[1 - i].y]
          const x = lerp(fly.x, to[0], u)
          const y = lerp(fly.y, to[1], u) + Math.sin(u * PI) * 2.2
          const s = 1.2 + Math.sin(u * PI) * 0.6
          flying[i][fly.kind].at(x, y).u.scale.value.set(s, s)
          fly.sx = x
          fly.sy = y
          stage.light(x, y, PRANK[fly.kind][1], 3, 1)
        }

        ice[i].show(p.state === 'ice')
        if (p.state === 'ice') {
          const s = Math.min(1, p.t * 9)
          ice[i].at(m.x + (p.stunFor - p.t < 0.6 ? Math.sin(clock * 60) * 0.04 : 0), 1.35 * s).u.scale.value.set(1, s)
          ice[i].u.alpha.value = 0.62
          stage.light(m.x, 1.2, '#7fe0ff', 2.6, 0.7)
        }
        for (let q = 0; q < 3; q += 1) {
          const s = stars[i * 3 + q]
          s.visible = p.state === 'stun'
          place(s, m.x + Math.cos(clock * 5 + q * 2.09) * 0.55, (m.body.name === 'sit' ? 1.65 : 2.35) + Math.sin(clock * 5 + q * 2.09) * 0.13)
        }
      })

      balls.forEach((o, i) => {
        const b = sim.balls[i]
        // 落地後閃爍消失
        const shown = !!b && !(b.floor > 0.7 && Math.sin(b.floor * 50) > 0)
        o.s.show(shown)
        o.shade.visible = shown
        if (!shown) return
        const x = lerp(b.px, b.x, a)
        const y = lerp(b.py, b.y, a)
        o.s.at(x, y).frame('roll', Math.floor(b.id * 3 + (clock * b.vx) * 2))
        // 正在穿過籃網時畫在前框後面
        o.s.mesh.renderOrder = !b.live && !b.floor && y > 2 ? 28 : 33
        o.s.edge(b.fire ? '#ffb02a' : b.sure ? '#a8ffb0' : TINT[b.by], b.live ? 1 : 0)
        const k = clamp(1 - y * 0.09, 0.35, 1)
        o.shade.scale.set((22 * k) / ppm, (6 * k) / ppm, 1)
        place(o.shade, x, 0)
      })

      // 持續性特效以固定頻率產生，與更新率無關
      emitT += sim.freeze > 0 ? 0 : dt
      while (emitT > 1 / 60) {
        emitT -= 1 / 60
        tick += 1
        for (const b of sim.balls) {
          if (!b.live) continue
          const r = b.fire ? 'fire' : b.sure ? GREEN : b.by ? 'ice' : PETAL
          if (b.fire || b.sure || tick % 2) fx.dot({ x: b.x + fx.R(-0.08, 0.08), y: b.y + fx.R(-0.08, 0.08), life: b.fire ? 0.45 : 0.28, size: b.fire ? 8 : 5, ramp: r, glow: 0.6 })
          if (b.fire) stage.light(b.x, b.y, '#ff9a4a', 2.4, 0.8, 0.03)
        }
        for (const k of sim.pranks) if (k.sx != null) fx.dot({ x: k.sx + fx.R(-0.25, 0.25), y: k.sy + fx.R(-0.25, 0.25), life: 0.45, size: 6, ramp: PRANK[k.kind][0], glow: 0.7 })
        for (const p of sim.players) {
          if (p.streak >= RULES.fire && tick % 2) fx.dot({ x: p.x + fx.R(-0.35, 0.35), y: fx.R(0.3, 2), vy: fx.R(1.5, 3.5), life: 0.45, size: 4, ramp: 'fire', glow: 0.5 })
          if (p.gauge >= 100 && tick % 4 === 0) fx.dot({ x: p.x + fx.R(-0.5, 0.5), y: fx.R(0, 0.6), vy: fx.R(2, 5), life: 0.4, size: 2, ramp: 'gold', glow: 0.6 })
          if (p.state === 'free' && Math.abs(p.vx) > 4.6 && Math.random() < 0.12) fx.puff(p.x - p.face * 0.3, 0.05, 0.09, 'dust', { vx: -p.face * 1.2, life: 0.28 })
          if (Math.abs(p.x) > LINE && p.state === 'charge' && tick % 5 === 0) fx.dot({ x: p.x + fx.R(-0.6, 0.6), y: 0.05, vy: fx.R(1, 2), life: 0.4, size: 2, ramp: 'gold', glow: 0.6 })
        }
        sim.hoops.forEach((h, i) => { if (h.wobble && tick % 3 === 0) fx.dot({ x: h.x + fx.R(-0.6, 0.6), y: h.y + fx.R(-0.2, 1.2), life: 0.5, size: 3, ramp: 'violet', glow: 0.6 }); if (h.small && tick % 4 === 0) for (const s of [-1, 1]) fx.dot({ x: h.x + s * 1, y: h.y, vx: -s * 2, life: 0.3, size: 3, streak: 0.04, ramp: PETAL, glow: 0.6 + i * 0 }) })
        if (party > 0) {
          party -= 1 / 60
          if (tick % 2) fx.dot({ x: fx.R(-9.4, 9.4), y: 9, vx: fx.R(-1, 1), vy: -2.8, sway: 8, life: 3.2, size: 3, glow: 0, ramp: Array(4).fill(fx.pick(['#ffd45a', '#ff4a7a', '#5fe6ff', '#b080ff', '#7affa0'])) })
        }
      }

      // 兩邊同時在投，鏡頭固定看全場；結束時才推近贏家
      const over = sim.phase === 'over' && sim.winner >= 0
      if (isTouch) {
        const wide = stage.vw / stage.vh
        const view = (over ? 15 / wide : Math.max(19.6 / wide, TOP + 2.6)) * ppm
        stage.look(over ? clamp(sim.players[sim.winner].x, -2.4, 2.4) : 0, TOP - view / ppm / 2, view, over ? 2.2 : 5)
      } else if (over) stage.look(clamp(sim.players[sim.winner].x, -6, 6), 2.6, 290, 2.2)
      else stage.look(0, MID, (WIDTH * ppm) / (stage.vw / stage.vh), 5)
      fx.update(dt)
      stage.render(dt, real)
    }
  }
  return api
}
