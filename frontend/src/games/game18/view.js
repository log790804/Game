// 把規則狀態畫成像素畫面，並把事件轉成特效、鏡頭與光源。
import { isTouch } from '@/shared/touch/device'
import { createPixelStage, GLSL } from '@/shared/pixel/stage'
import { createSpriteKit } from '@/shared/pixel/sprite'
import { createPixelFx } from '@/shared/pixel/fx'
import { assetUrl } from '@/utils/assetUrl'
import { RULES } from './sim'
import { createDuelist, STAND_X, MUZZLE, LINE_Y, TINT, LIGHT } from './render/duelist'
import { createWorld } from './render/world'
import { createPixelText } from './render/pixelText'

const RAMP = ['fire', 'ice']
const { PI } = Math
const VIEW = 352
const lerp = (a, b, k) => a + (b - a) * k
// 不論遠近，地面都落在畫面同一個高度
const eye = (view) => view / 80 - 1.45

export function createView(THREE, canvas, { calm = false } = {}) {
  const stage = createPixelStage(THREE, canvas, { calm, minView: 190 })
  const kit = createSpriteKit(stage)
  const fx = createPixelFx(stage)
  const world = createWorld(kit, stage, fx)
  const duel = [0, 1].map((i) => createDuelist(kit, stage, i))
  const text = createPixelText(stage, kit)

  const quad = (w, h, z, extra, body) => {
    const decl = Object.entries(extra).map(([k, v]) => `uniform ${typeof v === 'number' ? 'float' : v.isColor ? 'vec3' : 'vec2'} ${k};`).join('')
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: Object.fromEntries(Object.entries({ t: 0, a: 1, s: new THREE.Vector2(w * stage.ppm, h * stage.ppm), ...extra }).map(([k, value]) => [k, { value }])),
      vertexShader: 'varying vec2 p; uniform vec2 s; void main(){ p = position.xy*s; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 p; uniform float t, a; uniform vec2 s; ${decl} ${GLSL} ${body}`
    }))
    m.scale.set(w, h, 1)
    m.visible = false
    m.frustumCulled = false
    m.renderOrder = z
    stage.scene.add(m)
    return m
  }
  const colour = (m, hex) => m.material.uniforms.c.value.setStyle(hex, THREE.LinearSRGBColorSpace)

  // 子彈：發亮的彈頭加上抖色尾焰；k = 0 紅、1 藍、2 黃金
  const shells = Array.from({ length: 8 }, () => quad(3.4, 0.7, 27, { k: 0, len: 1 }, `void main(){ vec2 q = floor(p); float x = s.x*.5 - 12. - q.x; float big = k > 1.5 ? 1.35 : 1.; float y = abs(q.y + .5)/big;
    vec3 L = k < .5 ? vec3(1.,.74,.34) : k < 1.5 ? vec3(.56,.92,1.) : vec3(1.,.92,.45), M = k < .5 ? vec3(1.,.30,.24) : k < 1.5 ? vec3(.20,.50,1.) : vec3(1.,.62,.14);
    float h = x/big; if (h > -9. && h < 7. && y < (h > -2. ? 4.4 : 4.4*sqrt(max(0., 1. - pow((h + 2.)/7., 2.))))) { vec3 c = y > 3.4 || h > 5.6 ? vec3(.10,.04,.12) : q.y > 1. ? vec3(1.) : q.y > -2. ? L : M; gl_FragColor = vec4(c, 1.); return; }
    float u = (x - 4.)/(s.x*.8*len); if (u < 0. || u > 1.) discard; float n = vnoise(vec2(q.x*.12 + t*30., q.y*.5)); float w = 5.2*(1. - u)*(.65 + n*.6); if (y > w) discard;
    float d = y/w + u*.7; vec3 c = d < .35 ? vec3(1.) : d < .75 ? L : M; float v = ditherStep(1.15 - u, 5.); gl_FragColor = vec4(c*v, v*.6); }`))
  let used = 0
  const shell = (x, from, kind, stretch) => {
    const m = shells[used]
    if (!m) return
    used += 1
    const f = from ? -1 : 1
    m.visible = true
    // 彈頭在貼圖右端，往回移半個貼圖讓它落在 x
    m.position.set(stage.snap(x - f * 1.4), stage.snap(LINE_Y), 0)
    m.scale.x = 3.4 * f
    m.material.uniforms.k.value = kind
    m.material.uniforms.len.value = stretch
    m.material.uniforms.t.value = clock % 60
    stage.light(x, LINE_Y, kind === 2 ? '#ffd45a' : LIGHT[from], 3, 0.9)
  }

  // 招牌：亮框是真訊號與進階假訊號，紅框是前兩回合的假訊號
  const boards = ['signA', 'signB'].map((n) => kit.image(assetUrl(`/assets/G18/pixel/${n}.png`), 190, 96, { z: 42 }).show(false))
  const rays = quad(13, 13, 40, {}, `void main(){ float r = length(p)/(s.x*.5); if (r > 1. || r < .16) discard; float g = atan(p.y, p.x) + t*.5; float w = step(.5, fract(g*2.2282)); float v = ditherStep(w*pow(1. - r, 1.2)*a*.95, 6.); if (v <= 0.) discard; gl_FragColor = vec4(vec3(1.,.80,.34)*v, v*.25); }`)
  const sign = { y: 6, v: 0, t: 9, now: null, face: null, board: null }

  // 壓暗與集中線、定格衝擊、電影黑邊
  const cine = quad(40, 24, 10, { c: new THREE.Color(), o: new THREE.Vector2() }, `void main(){ vec2 d = p - o; float g = atan(d.y, d.x)*16.; float k = hash(vec2(floor(g), floor(t*15.))); float w = step(.55, k)*smoothstep(80. + k*110., 330., length(d))*smoothstep(.5, .2, abs(fract(g) - .5));
    float v = floor(a*.86*24. + .5)/24.; gl_FragColor = vec4(mix(vec3(.03,.01,.10), c, w*.9)*v, v); }`)
  const impactQuad = quad(40, 24, 11, { c: new THREE.Color(), o: new THREE.Vector2() }, `void main(){ vec2 d = p - o; float g = atan(d.y, d.x)*14.; float k = hash(vec2(floor(g), 3.)); float w = step(.4, k)*step(50. + k*90. + abs(fract(g) - .5)*260., length(d)); gl_FragColor = vec4(mix(vec3(1.,.95,.80), c, w), 1.); }`)
  const bars = [1, -1].map(() => quad(40, 3, 60, {}, 'void main(){ gl_FragColor = vec4(.04,.02,.09,1.); }'))
  const marks = duel.map((d, i) => {
    const m = quad(1.9, 0.36, 4, { c: new THREE.Color() }, 'void main(){ float d = length(p/s)*2.; if (d > 1.) discard; float k = d > .78 ? .85 : .0; gl_FragColor = vec4(c*k, max(k, .42)); }')
    m.visible = true
    colour(m, TINT[i])
    return m
  })

  let clock = 0
  let tick = 0
  let impact = 0
  let bar = 0
  let cineBy = -1
  let brink = null // 生死瞬間：{ id, left }
  let strays = []

  const chest = (id) => ({ x: duel[id].x, y: duel[id].y + 1.35 })
  const crossX = (at) => lerp(-(STAND_X - MUZZLE), STAND_X - MUZZLE, at)
  const say = (str, x, y, size, bottom, o = {}) => fx.text(str, Math.max(-6.4, Math.min(6.4, x)), y, { size, vy: 2, g: 2.4, life: 0.95, bottom, ...o })
  const boom = (x, y, k, c) => {
    fx.star(x, y, 1.2 + k * 1.6, c, { n: 16, life: 0.2 + k * 0.14 })
    fx.ring(x, y, 1.8 + k * 2.2, c, { life: 0.34 + k * 0.12, thick: 6 })
    fx.glow(x, y, 2 + k * 2.6, c, { life: 0.3 + k * 0.2, light: 1 + k * 0.6 })
    fx.sparks(x, y, 18 + Math.round(k * 34), c, { speed: 11 + k * 9, life: 0.35 + k * 0.3, size: 3, ground: 0 })
  }

  // 槍口火光；big 是黃金子彈與三連發
  function muzzle(id, big) {
    const d = duel[id]
    const { x, y } = d.gun()
    const c = big ? 'gold' : RAMP[id]
    d.kick(big ? 1.5 : 1)
    fx.star(x + d.face * 0.25, y, big ? 1.7 : 1.15, c, { n: 9, life: 0.13 })
    fx.pillar(x, y, big ? 3.2 : 2.1, big ? 1.1 : 0.7, d.dir, c, 0.16)
    fx.glow(x, y, big ? 4.4 : 3.2, c, { life: 0.26, power: 0.9, light: 1.7 })
    fx.sparks(x, y, big ? 26 : 14, c, { angle: d.dir, spread: 0.45, speed: 17, life: 0.28 })
    for (let i = 0; i < 6; i += 1) fx.puff(x + d.face * 0.2, y + fx.R(-0.1, 0.1), fx.R(0.1, 0.24), 'white', { vx: d.face * fx.R(0.6, 3.4), vy: fx.R(0.3, 1.3), life: fx.R(0.35, 0.75) })
    // 退出的彈殼
    fx.dot({ x: x - d.face * 0.7, y: y + 0.15, vx: -d.face * fx.R(1.5, 3), vy: fx.R(4, 6), g: 18, life: 0.9, size: 3, ramp: 'gold', glow: 0, ground: 0.05 })
    fx.dust(d.x - d.face * 0.5, 0, 6, 0.9)
    stage.shake(big ? 0.5 : 0.34)
    world.duck()
  }

  function event(e, sim) {
    const id = e.id ?? 0
    const d = duel[id]
    const at = chest(id)
    const c = RAMP[id]
    switch (e.type) {
      case 'round':
        impact = 0
        cineBy = -1
        brink = null
        strays = []
        if (sim.round === 1 && !e.replay) duel.forEach((q) => q.reset())
        duel.forEach((q) => q.round(sim))
        break
      case 'decoy': world.decoy(e.kind); if (e.kind === 'crow') say('嘎！', 5.4, 5.6, 16, '#9a7aff'); break
      case 'draw':
        world.ring()
        fx.ring(0, 5.4, 6, 'gold', { life: 0.45, thick: 7 })
        fx.glow(0, 5.4, 5, 'gold', { life: 0.45, light: 1.2 })
        fx.sparks(0, 5.4, 34, 'gold', { speed: 15, life: 0.5 })
        stage.flash(0.28, '#fff0b0')
        stage.shake(0.3)
        break
      case 'feint':
        fx.dust(at.x, 0, 7, 0.9)
        say('假的！', at.x, 3.1, 18, TINT[id])
        break
      case 'foul': {
        const g = d.gun()
        say('偷跑！', at.x, 3.3, 26, '#ff5a3a')
        for (let i = 0; i < 9; i += 1) fx.puff(g.x + fx.R(-0.3, 0.2), 1.3 + fx.R(0, 0.4), fx.R(0.12, 0.26), 'dust', { vy: fx.R(0.8, 2), life: fx.R(0.5, 1.1), delay: fx.R(0, 0.25) })
        fx.sparks(g.x, 1.4, 12, 'gold', { speed: 6 })
        fx.pillar(duel[1 - id].x, 0, 5, 1.5, PI / 2, 'gold', 0.5)
        fx.ring(duel[1 - id].x, 0.05, 1.9, 'gold', { squash: 0.3, life: 0.5 })
        stage.shake(0.3)
        break
      }
      case 'bothFoul': duel.forEach((q) => say('偷跑！', q.x, 3.3, 24, '#ff5a3a')); break
      case 'fire':
        muzzle(id, e.super || e.gold)
        if (e.reaction) say(`${e.reaction.toFixed(3)} 秒`, at.x, 3, 18, e.reaction < 0.3 ? '#ffb02a' : LIGHT[id], { life: 0.85 })
        if (e.behind > 0) say(`慢 ${e.behind.toFixed(3)}`, at.x, 2.45, 14, '#c8b8d8', { life: 0.85 })
        break
      case 'super':
        cineBy = id
        fx.star(at.x, at.y, 3, 'gold', { n: 18, life: 0.45 })
        fx.ring(at.x, at.y, 5, 'gold', { life: 0.55, thick: 8 })
        fx.sparks(at.x, 0.3, 46, 'gold', { angle: PI / 2, spread: 1.2, speed: 14, life: 0.8, g: -4 })
        for (let i = 0; i < 5; i += 1) fx.bolt(at.x, at.y, at.x + Math.cos(i * 1.3) * fx.R(1.6, 3), at.y + Math.sin(i * 1.7) * 2.2, '#ffe27a', { w: 3, life: 0.35 })
        say('神射！', at.x, 3.6, 30, '#ff8a2a', { life: 1.2 })
        stage.flash(0.4, '#fff0b0')
        stage.shake(0.5)
        break
      case 'brink':
        brink = { id, left: 0.75 }
        fx.ring(at.x, at.y + 0.3, 4, RAMP[1 - id], { life: 0.3, thick: 5 })
        break
      case 'regret': say(e.why === 'late' ? '太晚閃！' : '慢了一步！', d.x - d.side * 0.6, 4.3, 18, '#c8b8d8', { life: 1.1 }); break
      case 'volley': if (sim.duel[id].t > 0.1) muzzle(id, true); break
      case 'click': { const g = d.gun(); fx.sparks(g.x, 1.4, 4, 'white', { speed: 4, life: 0.2 }); say('喀！', g.x, 2.2, 14, '#c8b8d8', { life: 0.5 }); break }
      case 'duck': fx.dust(at.x, 0, 10, 1.2); fx.slash(at.x, 1.5, { from: 40, to: 330, r: 1.5, width: 0.35, ramp: c, life: 0.24, facing: d.face, delay: 0.03 }); break
      case 'dodge':
        strays.push({ x: d.x, v: id ? 30 : -30, from: 1 - id, kind: e.super ? 2 : 1 - id })
        if (e.clutch) brink = null
        say(e.clutch ? '絕處逢生！' : e.perfect ? '完美閃避！' : '閃！', at.x - (e.perfect || e.clutch ? d.side * 1.6 : 0), 3.5, e.perfect || e.clutch ? 24 : 18, e.perfect || e.clutch ? '#ffb02a' : LIGHT[id])
        fx.sparks(d.x, LINE_Y, 10, RAMP[1 - id], { angle: id ? 0 : PI, spread: 0.4, speed: 14, life: 0.25 })
        if (e.perfect) {
          fx.ring(at.x, at.y + 0.4, 3.4, 'gold', { life: 0.45, thick: 6 })
          fx.glow(at.x, at.y + 0.4, 2.4, 'gold', { life: 0.25, power: 0.35, light: 0.5 })
          fx.sparks(at.x, at.y + 0.4, 28, 'gold', { speed: 14, life: 0.5 })
          stage.focus(at.x * 0.8, 2.4, 0.3, 0.78)
          stage.split(2.5)
        }
        break
      case 'clash': {
        const x = crossX(e.at)
        boom(x, LINE_Y, 1, 'gold')
        fx.ring(x, LINE_Y, 5, 'fire', { life: 0.5, thick: 7 })
        fx.ring(x, LINE_Y, 3.6, 'ice', { life: 0.45 })
        say('相撞！', 0, 4.4, 34, '#ff7a2a')
        stage.flash(0.5)
        stage.shake(0.8)
        stage.split(3.5)
        break
      }
      case 'mash': d.nudge(0.12); fx.sparks(d.gun().x, LINE_Y, 5, c, { angle: d.dir, spread: 0.3, speed: 20, life: 0.2 }); stage.shake(0.1); break
      case 'clashDraw': boom(0, LINE_Y, 1.2, 'gold'); stage.shake(0.8); break
      case 'clashWin': fx.pillar(d.gun().x, LINE_Y, 7, 2.2, d.dir, c, 0.4); break
      case 'deflect': boom(crossX(e.at), LINE_Y, 0.5, 'gold'); say('彈開！', crossX(e.at), 2.8, 20, '#ffb02a'); stage.shake(0.4); break
      case 'hit': {
        const k = e.ko ? 1.4 : 0.4 + e.dmg * 0.25
        const by = e.gold || e.super ? 'gold' : RAMP[e.by]
        d.hit(k, e.ko)
        boom(at.x, 1.7, k, by)
        fx.sparks(at.x, 1.7, 16 + e.dmg * 10, by, { angle: d.side > 0 ? 0.3 : PI - 0.3, spread: 0.5, speed: 20, life: 0.5, size: 3 })
        say(e.ko ? 'K.O.！' : e.dmg > 1 ? '砰！！' : '砰！', at.x - d.side * 3.1, 3.2, e.ko ? 40 : 20 + e.dmg * 6, '#ff4a3a')
        fx.text(`-${e.dmg}`, at.x + d.side * 1.3, 2.5, { size: 20 + e.dmg * 5, vx: d.side * 1.4, vy: 5, g: 10, life: 0.95, top: '#fffbe0', bottom: e.dmg > 1 ? '#ff5a3a' : '#ffb02a' })
        if (e.why === 'early') say(`早了 ${e.early.toFixed(2)} 秒`, at.x - d.side * 0.6, 4.3, 18, '#c8b8d8', { life: 1.1 })
        brink = null
        if (e.ko) {
          fx.pillar(at.x, 1.5, 9, 3.4, d.side > 0 ? 0.25 : PI - 0.25, by, 0.6)
          fx.ring(at.x, 1.7, 7, by, { life: 0.6, thick: 10 })
        }
        if (sim.twist === 'bounty') world.rain(at.x, 1.8, 28)
        if (!calm) impact = e.ko ? 0.2 : 0.1
        cineBy = -1
        stage.shake(0.4 + k * 0.4)
        stage.split(1.5 + k * 2)
        stage.focus(at.x * 0.72, 2.2, e.ko ? 1.1 : 0.4, e.ko ? 0.66 : 0.8)
        world.cheer()
        break
      }
      case 'gaugeFull':
        if (sim.duel[id].hp <= 0) break
        fx.ring(at.x, at.y, 2.8, 'gold', { life: 0.5 })
        fx.pillar(at.x, 0, 5, 1.4, PI / 2, 'gold', 0.5)
        fx.sparks(at.x, at.y, 26, 'gold', { speed: 9, life: 0.6, g: 4 })
        say('神射就緒！', at.x, 3.7, 22, '#ffb02a')
        break
      case 'reload': say('換彈…', at.x, 3, 16, '#c8b8d8'); for (let i = 0; i < 6; i += 1) fx.dot({ x: d.gun().x - d.face * 0.9, y: 1.4, vx: fx.R(-1.4, 1.4), vy: fx.R(1, 3), g: 16, life: 0.8, size: 3, ramp: 'gold', glow: 0, ground: 0.05 }); break
      case 'hurry': say('升溫！', 0, 4.4, 28, '#ff7a2a'); fx.crack(0, 0.1, 7, 'fire'); fx.glow(0, 0.6, 5, 'fire', { life: 0.6 }); break
      default:
    }
  }

  function updateSign(sim, dt) {
    const s = sim.sign
    if (s && s !== sign.now) {
      sign.face?.show(false)
      sign.board?.show(false)
      const lit = s.real || s.tricky
      sign.board = boards[lit ? 0 : 1]
      sign.face = text(s.text, 46, lit ? ['#ff4a4a', '#c8143a', '#5a0a28'] : ['#fff6d8', '#ffd45a', '#4a0820'], 43)
      Object.assign(sign, { y: 2.4, v: -9, t: 0 })
    }
    sign.now = s
    sign.t += dt
    for (let left = dt; left > 1e-6; left -= 1 / 120) {
      const h = Math.min(left, 1 / 120)
      sign.v += (((s ? 0 : 5.5) - sign.y) * 330 - sign.v * 21) * h
      sign.y += sign.v * h
    }
    const on = !!sign.board && sign.y < 4.5
    const y = 5.35 + sign.y
    const rot = Math.sin(sign.t * 14) * 0.06 * Math.exp(-sign.t * 5)
    for (const q of [sign.board, sign.face]) q?.show(on)
    if (on) {
      sign.board.at(0, y).u.rot.value = rot
      sign.face.at(0, y - 0.12).u.rot.value = rot
      const pop = s?.real ? 1.12 : 1
      for (const q of [sign.board, sign.face]) q.u.scale.value.setScalar(pop)
      if (s) stage.light(0, y - 0.5, s.real || s.tricky ? '#ffd45a' : '#ff4a5a', 5, 0.7)
    }
    rays.visible = !!s?.real
    rays.position.set(0, y, 0)
    rays.material.uniforms.t.value = clock
  }

  function frame(sim, dt, _alpha, real) {
    clock += dt
    world.update(sim, dt, clock, real)
    impact = Math.max(0, impact - real)
    const live = sim.phase === 'live'

    duel.forEach((d, i) => {
      const p = sim.duel[i]
      const landed = d.update(sim, dt, clock, real)
      if (landed > 2) { fx.dust(d.x, 0, Math.min(14, 4 + landed), Math.min(1.6, landed / 5)); if (landed > 7) { fx.crack(d.x, 0.05, 3, RAMP[1 - i]); stage.shake(0.35) } }
      const gold = p.gold > 0 && live
      const full = p.gauge >= RULES.gaugeMax
      if (impact > 0) d.body.flash('#2a0f34', 1)
      else if (d.st.flash > 0) d.body.flash(d.st.flash > 0.55 ? '#ffffff' : '#ff3a3a', d.st.flash > 0.55 ? 0.9 : d.st.flash)
      else if (gold) d.body.flash('#ffd45a', 0.22 + 0.16 * Math.sin(clock * 26))
      else d.body.flash('#ffffff', 0)
      d.body.edge(gold || full ? '#ffd45a' : LIGHT[i], gold ? 1 : full ? 0.55 + 0.45 * Math.sin(clock * 10) : sim.twist === 'night' ? 0.55 : 0)
      marks[i].position.set(stage.snap(d.x), 0.04, 0)
      const s = Math.max(0.35, 1 - d.y * 0.22)
      marks[i].scale.set(1.9 * s, 0.36 * s, 1)
      if (full || gold) stage.light(d.x, 1.3, '#ffd45a', 2.6, 0.45)
    })

    // 子彈
    for (const m of shells) m.visible = false
    used = 0
    const flying = []
    for (const b of sim.bullets) {
      if (!b.launched) continue
      const x = lerp((b.from ? 1 : -1) * (STAND_X - MUZZLE), duel[1 - b.from].x, Math.min(1, b.t / b.dur))
      const kind = b.super || b.gold ? 2 : b.from
      shell(x, b.from, kind, Math.min(1, 0.35 + (b.t / b.dur) * 0.9))
      flying.push([x, kind, b.from])
    }
    for (const s of strays) {
      s.x += s.v * dt
      shell(s.x, s.from, s.kind, 1)
      flying.push([s.x, s.kind, s.from])
    }
    strays = strays.filter((s) => Math.abs(s.x) < 13)

    // 拚彈：兩顆子彈頭頂頭，推到誰面前誰就中彈
    let cx = 0
    if (sim.clash) {
      cx = sim.clash.push * (STAND_X - 2) + Math.sin(clock * 70) * 0.04
      shell(cx - 0.25, 0, 0, 1)
      shell(cx + 0.25, 1, 1, 1)
      stage.light(cx, LINE_Y, '#fff0c0', 5, 1)
      stage.shake(real * 1.4)
    }

    // 持續性特效以固定頻率產生，與更新率無關
    tick += dt
    while (tick > 1 / 60) {
      tick -= 1 / 60
      for (const [x, k, from] of flying) {
        const c = k === 2 ? 'gold' : RAMP[from]
        fx.dot({ x: x - (from ? -0.3 : 0.3), y: LINE_Y + fx.R(-0.08, 0.08), vx: (from ? 1 : -1) * fx.R(0, 2), vy: fx.R(-0.8, 0.8), life: 0.32, size: k === 2 ? 3 : 2, ramp: c, glow: 0.6 })
      }
      if (sim.clash) {
        const n = Math.random() < 0.5
        fx.dot({ x: cx, y: LINE_Y, vx: fx.R(-9, 9), vy: fx.R(-3, 12), g: 16, drag: 1, life: fx.R(0.25, 0.6), size: 3, streak: 0.03, ramp: n ? 'fire' : 'ice', ground: 0 })
        if (Math.random() < 0.18) fx.star(cx, LINE_Y, fx.R(0.9, 1.5), n ? 'fire' : 'ice', { n: 9, life: 0.12 })
        if (Math.random() < 0.16) fx.ring(cx, LINE_Y, 2, 'white', { life: 0.22 })
        if (Math.random() < 0.12) fx.bolt(cx, LINE_Y, cx + fx.R(-2.4, 2.4), LINE_Y + fx.R(-1.5, 2.4), n ? '#ffd45a' : '#c8f4ff')
      }
      duel.forEach((d, i) => {
        const p = sim.duel[i]
        const name = d.st.name
        if (p.gauge >= RULES.gaugeMax || (p.gold > 0 && live)) fx.dot({ x: d.x + fx.R(-0.55, 0.55), y: d.y + fx.R(0, 0.8), vy: fx.R(2, 5), life: 0.4, size: 2, ramp: 'gold', glow: 0.6 })
        if (name === 'air') { fx.puff(d.x + fx.R(-0.2, 0.2), d.y + 1 + fx.R(-0.25, 0.25), fx.R(0.08, 0.17), 'dust', { life: 0.36 }); fx.dot({ x: d.x + fx.R(-0.3, 0.3), y: d.y + 1 + fx.R(-0.4, 0.4), life: 0.3, size: 2, ramp: RAMP[1 - i] }) }
        if (name === 'jam' && Math.random() < 0.25) fx.puff(d.gun().x - d.face * 0.7, 1.7, 0.12, 'dust', { vy: 1.6, life: 0.5 })
        if (name === 'win' && Math.random() < 0.12) fx.puff(d.x + d.face * 0.72, 2.45, 0.08, 'white', { vy: 1, life: 0.6 })
        if (name === 'recover' && Math.random() < 0.3) fx.dust(d.x, 0, 1, 0.6)
        if (['dodge', 'air'].includes(name) && dt > 0) { d.st.ghost += 1; if (d.st.ghost % 3 === 0) d.ghost(TINT[i]) }
      })
      if (sim.phase === 'over' && Math.random() < 0.5) fx.dot({ x: stage.cam.x + fx.R(-8, 8), y: stage.cam.y + 5, vx: fx.R(-1, 1), vy: -2.4, sway: 8, life: 3.5, size: 3, glow: 0, ramp: [fx.pick(['#ffd45a', '#ff4a5a', '#5fe6ff', '#d9a0ff']), '#ffb02a', '#c22a3a', '#3a8cff'] })
    }

    updateSign(sim, dt)

    // 神射時壓暗場景並放出集中線
    if (cineBy >= 0 && !sim.bullets.some((b) => b.super && b.from === cineBy)) cineBy = -1
    const cu = cine.material.uniforms
    // 生死瞬間也用同一層壓暗，集中線指向快要中彈的人
    if (brink && (brink.left -= real) <= 0) brink = null
    cu.a.value = Math.max(0, Math.min(1, cu.a.value + (cineBy >= 0 || brink ? real * 9 : -real * 4)))
    cu.t.value = clock
    cine.visible = cu.a.value > 0.02
    const star = brink ? brink.id : cineBy
    if (star >= 0) { colour(cine, brink ? '#8a1c3c' : cineBy ? '#3f8dff' : '#ff4a3a'); cu.o.value.set((duel[star].x - stage.cam.x) * 40, (1.6 - stage.cam.y) * 40) }
    impactQuad.visible = impact > 0
    const hurt = sim.duel.findIndex((p) => p.act === 'hit')
    if (impact > 0 && hurt >= 0) { colour(impactQuad, TINT[1 - hurt]); impactQuad.material.uniforms.o.value.set((duel[hurt].x - stage.cam.x) * 40, (1.6 - stage.cam.y) * 40) }

    // 鏡頭：第一回合先給兩人特寫，對峙時慢慢逼近
    let cinema = 0
    // 視窗較窄時拉遠，兩位槍手一定都在畫面裡
    // 手機兩側都有按鍵，再拉遠一點，槍手才不會被蓋住
    const room = isTouch ? 1.16 : 1
    const fit = (v, half) => Math.max(v, (half * room * 80 * stage.vh) / stage.vw)
    const wide = fit(VIEW, 6.9)
    if (sim.phase === 'intro' && sim.round === 1 && sim.t < 1.75 && !calm) {
      const d = duel[sim.t < 0.87 ? 0 : 1]
      stage.look(d.x + d.face * 0.7, 1.75, 200, 9)
      cinema = 1
    } else if (brink && !calm) {
      const d = duel[brink.id]
      stage.look(d.x + d.face * 1.9, 1.95, 250, 14)
      cinema = 1
    } else if (sim.phase === 'stand') {
      const v = calm ? wide : fit(VIEW - Math.min(46, sim.t * 11), 6.4)
      stage.look(0, eye(v), v)
      cinema = 1
    } else if (sim.phase === 'clash') { const v = calm ? wide : fit(300, 6.4); stage.look(cx * 0.4, eye(v), v, 7) }
    else if (sim.phase === 'over' && sim.winner >= 0) { const d = duel[sim.winner]; stage.look(d.x + d.face * 1.4, 1.95, 235, 2.4) }
    else stage.look(0, eye(wide), wide, live ? 9 : 4.5)
    bar += (cinema - bar) * (1 - Math.exp(-9 * real))
    fx.update(dt)
    stage.render(dt, real)
  }

  stage.afterCamera = (x, y) => {
    cine.position.set(x, y, 0)
    impactQuad.position.set(x, y, 0)
    bars.forEach((m, i) => {
      const s = i ? -1 : 1
      m.visible = bar > 0.02
      m.position.set(x, y + s * (stage.vh / 80 + 1.5 - bar * (stage.vh / 80) * 0.14), 0)
    })
  }

  return {
    event,
    frame,
    ready: stage.loaded(),
    resize: stage.resize,
    dispose: stage.dispose,
    reset() {
      duel.forEach((d) => d.reset())
      world.reset()
      strays = []
      impact = 0
      cineBy = -1
      brink = null
      cine.material.uniforms.a.value = 0
      Object.assign(sign, { y: 6, v: 0, t: 9, now: null })
      sign.board?.show(false)
      sign.face?.show(false)
    }
  }
}
