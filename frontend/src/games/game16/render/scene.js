// 投籃對決的畫面：把模擬狀態畫成像素畫面，並把事件轉成特效、鏡頭與光源。規則不依賴這裡。
import { createPixelStage, GLSL } from '@/shared/pixel/stage'
import { createSpriteKit } from '@/shared/pixel/sprite'
import { createPixelFx } from '@/shared/pixel/fx'
import { createPlayer } from './player'
import { art, cells, createWorld } from './world'
import { COURT } from '../sim'

const RAMP = ['fire', 'ice']
const TINT = ['#ff4a5a', '#3f9dff']
const LIGHT = ['#ffb070', '#8fe9ff']
const PETAL = ['#fff0f6', '#ffb0cc', '#ff6f9c', '#b02a5c']
const GREEN = ['#f4fff0', '#a8ffb0', '#3fe07a', '#1a8a5a']
const WIDTH = 18.8 // 整個球場都要看得到
const MID = 3.55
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

  // 著色器畫的小元件：p 為以中心為原點的像素座標，s 為像素大小
  const quad = (w, h, z, uniforms, body) => {
    const u = { t: { value: 0 }, a: { value: 1 }, c: { value: new THREE.Color() }, s: { value: new THREE.Vector2(w, h) } }
    let decl = ''
    for (const [k, v] of Object.entries(uniforms)) { u[k] = { value: v }; decl += `uniform ${v.isVector2 ? 'vec2' : v.isColor ? 'vec3' : 'float'} ${k};` }
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: u,
      vertexShader: 'varying vec2 p; uniform vec2 s; void main(){ p = position.xy*s; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 p; uniform float t, a; uniform vec3 c; uniform vec2 s; ${decl} ${GLSL} ${body}`
    }))
    m.scale.set(w / ppm, h / ppm, 1)
    m.visible = false
    m.frustumCulled = false
    m.renderOrder = z
    m.u = u
    stage.scene.add(m)
    return m
  }
  const color = (hex) => new THREE.Color().setStyle(hex, THREE.LinearSRGBColorSpace)
  const place = (m, x, y) => m.position.set(stage.snap(x), stage.snap(y), 0)

  const marks = [0, 1, 2].map((i) => {
    const m = quad(i < 2 ? 46 : 22, i < 2 ? 12 : 6, 3, { ring: i < 2 ? 1 : 0 }, 'void main(){ float d = length(p/s)*2.; if (d > 1.) discard; float e = ring*step(.74, d); gl_FragColor = vec4(c*e, mix(.42, .95, e)*a); }')
    if (i < 2) m.u.c.value.copy(color(TINT[i]))
    m.visible = true
    return m
  })
  const ball = kit.sprite({ ...kit.sheet(art('ball'), { w: 208, h: 26 }), anims: cells([['roll', 0, 8]], 26, 26) }, { z: 26 })
  let roll = 0

  // 力道條：綠區是完美出手的時機
  const meters = [0, 1].map((i) => {
    const m = quad(24, 76, 60, { v: 0, mid: 0.7, span: 0.1, near: 0, side: 1 }, `
      void main(){ vec2 q = floor(p); float y = (q.y + 33.)/66.; vec3 ink = vec3(.05,.03,.12);
        float tip = (v*66. - 33.) - q.y; vec2 g = vec2((q.x*side + 12.), abs(tip));
        if (g.x >= 0. && g.x < 7. && g.y < 5. - g.x*.6) { gl_FragColor = vec4(g.x < 1. || g.y > 3.6 - g.x*.6 ? ink : vec3(1.,.95,.6), 1.); return; }
        q.x -= side*2.; if (abs(q.x + .5) > 6. || abs(q.y + .5) > 36.) discard;
        if (abs(q.x + .5) > 5. || abs(q.y + .5) > 35.) { gl_FragColor = vec4(ink, 1.); return; }
        if (abs(q.x + .5) > 4. || abs(q.y + .5) > 34.) { gl_FragColor = vec4(1.,.96,.88, 1.); return; }
        bool z = abs(y - mid) <= span; vec3 zone = near > .5 ? vec3(1.,.78,.2) : vec3(.25,.92,.45); vec3 k = z ? zone : vec3(.17,.11,.30);
        if (y < v) k = z ? mix(zone, vec3(1.), .55) : mix(c, vec3(1.), step(1.5, q.x)*.35); if (q.x < -2.5) k *= .8; gl_FragColor = vec4(k, 1.); }`)
    m.u.c.value.copy(color(TINT[i]))
    return m
  })
  // 空中對決：兩色拔河條
  const tug = quad(150, 20, 62, { k: 0.5, c2: color(TINT[1]) }, `
    void main(){ vec2 q = floor(p); vec2 e = s*.5 - abs(q + .5); if (min(e.x, e.y) < 1. ) { gl_FragColor = vec4(.05,.03,.12,1.); return; } if (min(e.x, e.y) < 3.) { gl_FragColor = vec4(1.,.96,.88,1.); return; }
      float d = q.x - (k - .5)*(s.x - 6.); float w = abs(d + sin(q.y*1.3 + t*40.)*2.); vec3 b = d < 0. ? c : c2; if (q.y > 3.) b = mix(b, vec3(1.), .4); if (q.y < -4.) b *= .7; if (w < 3.) b = vec3(1.,1.,.85); gl_FragColor = vec4(b, 1.); }`)
  tug.u.c.value.copy(color(TINT[0]))

  // 道具：泡泡與圖示
  const items = Object.fromEntries(['big', 'wobble', 'wind'].map((k) => [k, kit.image(art(`item-${k}`), 42, 36, { z: 15, normal: true }).show(false)]))
  const bubble = quad(64, 64, 16, {}, `
    void main(){ float r = length(p)/(30. + sin(atan(p.y, p.x)*3. + t*4.)*1.2); if (r > 1.) discard; float v = ditherStep(smoothstep(.62, 1., r)*.8, 5.); float rim = step(.93, r);
      float shine = step(length((p - vec2(-13.,15.))*vec2(1., 1.6)), 5.) ; vec3 k = mix(c, vec3(1.), max(rim*.7, shine)); float al = max(max(v*.6, rim), shine); if (al < .02) discard; gl_FragColor = vec4(k*al, al*.75); }`)
  bubble.u.c.value.copy(color('#ffd45a'))

  // 必殺技與空中對決：壓暗背景並放出集中線
  const cine = quad(1100, 700, 10, { o: new THREE.Vector2() }, `
    void main(){ vec2 d = p - o; float g = atan(d.y, d.x)*16.; float k = hash(vec2(floor(g), floor(t*15.))); float w = step(.58, k)*smoothstep(80. + k*120., 320., length(d))*smoothstep(.5, .2, abs(fract(g) - .5));
      float v = floor(a*.8*24. + .5)/24.; gl_FragColor = vec4(mix(vec3(.03,.01,.10), c, w*.9)*v, v); }`)
  const stars = Array.from({ length: 6 }, () => quad(14, 14, 34, {}, 'void main(){ vec2 q = abs(p); float d = q.x + q.y + min(q.x, q.y)*1.6; if (d > 6.5) discard; gl_FragColor = vec4(d < 4. ? vec3(1.,.98,.7) : vec3(1.,.72,.2), 1.); }'))

  let clock = 0
  let emitT = 0
  let tick = 0
  let cineT = 0
  let party = 0
  let mash = 0
  const drama = (x, y, hex, seconds) => { cine.u.c.value.copy(color(hex)); cine.at = [x, y]; cineT = seconds }
  const ramp = (id) => RAMP[id] ?? 'gold'
  const say = (text, x, y, size, bottom, o = {}) => fx.text(text, clamp(x, -7.6, 7.6), y, { size, vy: 2, g: 2, life: 0.9, top: '#fffbe0', bottom, ...o })
  const petals = (x, y, n, id, speed = 7) => {
    for (let i = 0; i < n; i += 1) fx.dot({ x, y, vx: fx.R(-speed, speed), vy: fx.R(0, speed), g: 5, drag: 2, sway: 12, life: fx.R(0.5, 1.4), size: 3, ramp: id === 0 ? PETAL : 'ice', glow: id ? 0.5 : 0 })
    if (id === 1) for (let i = 0; i < n / 7; i += 1) fx.bolt(x, y, x + fx.R(-2.4, 2.4), y + fx.R(-1.6, 1.8), '#d8f8ff', { w: 2, life: 0.22 })
  }

  function onScore(e, sim) {
    const c = ramp(e.id)
    const slam = ['dunk', 'super', 'tip'].includes(e.how)
    const k = e.how === 'super' ? 1 : slam ? 0.8 : e.base === 3 ? 0.65 : 0.4
    const inX = e.x - Math.sign(e.x) * 1.5
    say(`+${e.pts}`, inX, e.y - 1, 20 + k * 14, e.base === 3 ? '#ff8a2a' : '#ffb02a', { life: 1.1 })
    fx.star(e.x, e.y - 0.3, 0.8 + k * 1.6, c, { n: 12 + k * 6, life: 0.2 + k * 0.14 })
    fx.ring(e.x, e.y - 0.1, 1.3 + k * 3, c, { life: 0.42, thick: 3 + k * 5 })
    fx.ring(e.x, e.y, 0.9 + k, 'white', { squash: 0.3, life: 0.3 })
    fx.glow(e.x, e.y - 0.2, 2 + k * 3, c, { life: 0.4 + k * 0.2, light: 0.8 + k * 0.7 })
    fx.sparks(e.x, e.y - 0.5, 14 + k * 34, c, { angle: -PI / 2, spread: 1.1, speed: 8 + k * 11, life: 0.5, ground: 0 })
    petals(e.x, e.y - 0.4, 10 + k * 26, e.id, 4 + k * 6)
    world.kick(e.id, 7 + k * 13)
    world.cheer(0.9 + k * 1.4, e.id)
    models[e.id].mood(true)
    models[1 - e.id].mood(false)
    if (e.how === 'swish') say('空心！', inX, e.y + 1.3, 20, '#3fe07a')
    if (e.how === 'bank') say('進球！', inX, e.y + 1.3, 18, '#ff8a3a')
    if (slam) {
      models[e.id].slam()
      say({ super: '爆扣！', tip: '補扣！', dunk: '灌籃！' }[e.how], inX - Math.sign(e.x) * 0.5, e.y + 0.5, e.how === 'super' ? 36 : 28, TINT[e.id], { vy: 1.2 })
      fx.sparks(e.x, e.y, 26, 'gold', { speed: 15, life: 0.45 })
      fx.crack(e.x - Math.sign(e.x) * 0.3, 0.02, 2.4 + k * 2, c, 0.8)
      fx.dust(e.x, 0, 16, 1.7)
      fx.ring(e.x, 0.05, 3 + k * 1.6, c, { squash: 0.22, thick: 6, life: 0.45 })
      if (e.how === 'super') { fx.pillar(e.x, 8.5, 8.6, 1.3, -PI / 2, c, 0.35); fx.ring(e.x, e.y, 7, c, { life: 0.6, thick: 10 }) }
      world.rattle(e.id, 9 + k * 8)
      if (sim.players[1 - e.id].state === 'stun') models[1 - e.id].hit()
      stage.split(2 + k * 2)
      stage.flash(0.1 + k * 0.22, e.how === 'super' ? LIGHT[e.id] : '#ffffff')
      stage.shake(0.45 + k * 0.45)
    } else stage.shake(0.1 + k * 0.25)
    if (e.base === 3 || slam) { stage.focus(e.x * 0.74, e.y - 0.7, 0.6, 0.72); party = Math.max(party, 0.8) }
    if (e.buzzer || sim.sudden) party = 2.5
  }

  function event(e, sim) {
    const m = models[e.id]
    const p = sim.players[e.id]
    const c = ramp(e.id)
    switch (e.type) {
      case 'jump': fx.dust(e.x, 0, 7, 0.8); m.impulse(4); break
      case 'land': fx.dust(e.x, 0, 7, Math.min(1.2, e.v / 10)); m.land(); m.impulse(-Math.min(4, e.v * 0.3)); break
      case 'bounce': if (e.v > 2.5) fx.dust(e.x, 0, 3, Math.min(0.7, e.v / 12)); break
      case 'charge': m.impulse(-2); fx.ring(p.x, p.y + 1, 0.9, c, { life: 0.22, thick: 2 }); break
      case 'shoot':
        m.impulse(4)
        if (e.perfect) {
          fx.star(e.x, e.y, 1, GREEN, { n: 10, life: 0.22 })
          fx.ring(e.x, e.y, 1.7, GREEN, { life: 0.32 })
          fx.sparks(e.x, e.y, 16, GREEN, { speed: 8, life: 0.4 })
          fx.glow(e.x, e.y, 2, GREEN, { life: 0.3 })
          say('完美！', e.x - p.dir * 0.8, e.y + 0.7, 18, '#3fe07a')
        } else { fx.ring(e.x, e.y, 0.7, 'white', { life: 0.2, thick: 2 }); say(e.early ? '太早' : '太晚', e.x - p.dir * 0.8, e.y + 0.6, 14, '#a08bc0', { life: 0.6 }) }
        break
      case 'rim': {
        const i = e.x > 0 ? 0 : 1
        world.rattle(i, Math.min(6, e.v * 0.8))
        fx.star(e.x, e.y, 0.5, 'gold', { n: 7, life: 0.12 })
        fx.sparks(e.x, e.y, 8, 'gold', { speed: 7, life: 0.3 })
        stage.shake(0.1)
        break
      }
      case 'cross':
        fx.dust(e.x, 0, 9, 1.2)
        fx.sparks(e.x, 0.3, 12, c, { angle: e.dir > 0 ? PI : 0, spread: 0.4, speed: 12, life: 0.25 })
        if (e.fake) say('假動作！', e.x, 2.7, 17, TINT[e.id])
        break
      case 'dash': fx.dust(e.x, e.y, 8, 1.1); fx.sparks(e.x, e.y + 0.8, 9, c, { angle: e.dir > 0 ? PI : 0, spread: 0.35, speed: 11, life: 0.22 }); break
      case 'reach': fx.slash(e.x + p.face * 0.5, 0.95, { from: 60, to: -50, r: 0.95, width: 0.3, ramp: c, life: 0.18, facing: p.face, squash: 0.7, delay: 0.05 }); break
      case 'swat': fx.slash(e.x + p.face * 0.1, e.y + 1.7, { from: 140, to: -20, r: 1.15, width: 0.4, ramp: c, life: 0.22, facing: p.face, delay: 0.03 }); break
      case 'steal':
        fx.star(e.x, e.y, 1.3, c, { n: 11 })
        fx.sparks(e.x, e.y, 22, c, { speed: 13, life: 0.35 })
        fx.glow(e.x, e.y, 2.4, c)
        say('抄截！', e.x, 2.7, 22, TINT[e.id])
        models[e.from].hit()
        stage.shake(0.35)
        stage.split(2)
        world.cheer(0.8, e.id)
        break
      case 'guarded': {
        const s = Math.sign(sim.players[e.by].x - p.x) || 1
        fx.slash(p.x + s * 0.25, 1.1, { from: 75, to: -75, r: 1.05, width: 0.35, ramp: 'gold', life: 0.25, facing: s })
        fx.star(e.x, e.y, 1, 'gold', { n: 9, life: 0.18 })
        fx.sparks(e.x, e.y, 14, 'gold', { angle: s > 0 ? 0 : PI, spread: 0.7, speed: 10, life: 0.3 })
        say('護住！', p.x, 2.7, 20, '#ffb02a')
        m.impulse(3)
        models[e.by].hit()
        stage.shake(0.2)
        break
      }
      case 'bump':
        fx.dust(e.x, 0, e.broke ? 16 : 7, 1.4)
        fx.sparks(e.x, e.y, e.broke ? 28 : 8, c, { speed: e.broke ? 14 : 8, life: 0.35 })
        m.impulse(-3)
        models[e.from].impulse(-4)
        stage.shake(e.broke ? 0.5 : 0.15)
        if (!e.broke) break
        fx.star(e.x, e.y, 1.7, c, { n: 13, life: 0.25 })
        fx.ring(e.x, e.y, 2.4, c, { life: 0.35, thick: 5 })
        say('撞開！', e.x, 2.8, 25, TINT[e.id])
        models[e.from].hit()
        stage.split(2.5)
        world.cheer(1, e.id)
        break
      case 'fire':
        fx.pillar(p.x, p.y, 5, 1.2, PI / 2, 'fire', 0.5)
        fx.ring(p.x, p.y + 1, 3, 'fire', { life: 0.5, thick: 6 })
        fx.sparks(p.x, p.y + 0.4, 40, 'fire', { angle: PI / 2, spread: 0.9, speed: 13, life: 0.8, g: 3 })
        fx.glow(p.x, p.y + 1, 4, 'fire', { life: 0.6, light: 1.2 })
        world.cheer(2, e.id)
        break
      case 'douse':
        for (let i = 0; i < 12; i += 1) fx.puff(e.x + fx.R(-0.5, 0.5), e.y + fx.R(0.4, 2), fx.R(0.12, 0.28), 'dust', { vy: fx.R(1, 2.5), life: fx.R(0.5, 0.9) })
        say('熄火', e.x, e.y + 2.8, 18, '#a08bc0')
        break
      case 'ankle':
        m.sit(true)
        say('晃倒！', e.x, 2.6, 24, TINT[e.by])
        fx.dust(e.x, 0, 14, 1.4)
        fx.sparks(e.x, 0.3, 14, 'gold', { angle: PI / 2, spread: 1, speed: 9, ground: 0 })
        stage.focus(e.x * 0.85, 2.2, 0.4, 0.75)
        stage.shake(0.3)
        world.cheer(1.2, e.by)
        break
      case 'block':
        fx.star(e.x, e.y, e.big ? 2.8 : 1.8, c, { n: 15, life: 0.28 })
        fx.ring(e.x, e.y, e.big ? 4.4 : 2.8, c, { life: 0.4, thick: 6 })
        fx.glow(e.x, e.y, 3.6, c, { life: 0.35, light: 1.5 })
        fx.sparks(e.x, e.y, e.big ? 50 : 30, c, { angle: sim.players[e.from].dir > 0 ? PI : 0, spread: 0.8, speed: 17, life: 0.45 })
        fx.sparks(e.x, e.y, 12, 'white', { speed: 9, life: 0.25 })
        say(e.big ? '完全封殺！' : '蓋火鍋！', e.x, Math.min(5, e.y + 0.9), e.big ? 30 : 26, TINT[e.id])
        models[e.from].hit()
        stage.flash(e.big ? 0.3 : 0.18)
        stage.split(3)
        stage.shake(e.big ? 0.8 : 0.55)
        stage.focus(e.x * 0.8, Math.max(2.6, e.y - 0.4), 0.35, 0.74)
        world.cheer(1.5, e.id)
        break
      case 'dunkStart':
        fx.dust(e.x, 0, 11, 1.4)
        fx.ring(e.x, e.y + 0.1, 1.4, c, { squash: 0.3 })
        if (!e.big) stage.focus(sim.hoops[e.id].x * 0.76, 3, 0.55, 0.74)
        break
      case 'clash':
        mash = 0
        drama(e.x, e.y, '#ffb52e', 1.45)
        stage.focus(clamp(e.x * 0.86, -6.4, 6.4), e.y - 0.4, 1.4, 0.62)
        fx.star(e.x, e.y, 2.4, 'white', { n: 18, life: 0.3 })
        fx.ring(e.x, e.y, 4, 'fire', { life: 0.4 })
        fx.ring(e.x, e.y, 2.8, 'ice', { life: 0.4 })
        stage.flash(0.25)
        stage.shake(0.6)
        stage.split(3.5)
        break
      case 'mash': {
        const d = sim.players[sim.clash?.dunker ?? 0]
        mash += 1
        fx.star(d.x + d.dir * 0.3, d.y + 2.1, 0.7 + Math.min(1, mash * 0.04), c, { n: 8, life: 0.12 })
        fx.sparks(d.x + d.dir * 0.3, d.y + 2.1, 8, c, { angle: e.id ? PI : 0, spread: 0.8, speed: 13, life: 0.3 })
        stage.shake(0.12)
        break
      }
      case 'clashEnd': cineT = 0; if (e.winner < 0) say('平分秋色！', e.x, e.y + 1, 22, '#ffb02a'); break
      case 'super':
        drama(e.x, e.y + 1, TINT[e.id], 0.7)
        fx.star(e.x, e.y + 0.9, 2.4, c, { n: 16, life: 0.3 })
        fx.ring(e.x, e.y + 0.9, 5, c, { life: 0.4, thick: 4 })
        fx.glow(e.x, e.y + 0.9, 4.5, c, { life: 0.6, power: 0.6, light: 0.8 })
        petals(e.x, e.y + 0.9, 44, e.id, 10)
        fx.sparks(e.x, e.y + 0.3, 44, c, { angle: PI / 2, spread: 1.2, speed: 15, life: 0.8, g: -4 })
        stage.focus(clamp(e.x * 0.9, -6.4, 6.4), e.y + 1.3, 0.62, 0.6)
        stage.flash(0.32, LIGHT[e.id])
        stage.shake(0.5)
        world.cheer(1.6, e.id)
        break
      case 'shock':
        m.quake()
        m.impulse(-5)
        fx.star(e.x, 0.2, 2.6, c, { n: 16, life: 0.35 })
        fx.crack(e.x, 0.02, 6, c, 0.9)
        fx.glow(e.x, 0.4, 5, c, { life: 0.5, light: 1.8 })
        for (let i = 1; i < 6; i += 1) for (const s of [-1, 1]) {
          const x = e.x + s * i * 1.45
          if (Math.abs(x) > COURT + 1) continue
          fx.pillar(x, 0, 2.4 - i * 0.22, 0.9, PI / 2, e.id ? 'ice' : PETAL, 0.28 + i * 0.05)
          fx.dust(x, 0, 6, 1.5)
          if (e.id) fx.bolt(x, 0, x + fx.R(-0.6, 0.6), 2.6, '#d8f8ff', { w: 3, life: 0.2 + i * 0.05 })
        }
        petals(e.x, 0.5, 34, e.id, 11)
        say(e.hit ? '震飛！' : '落空…', e.x, 2.8, e.hit ? 28 : 20, TINT[e.id])
        if (e.hit) models[1 - e.id].hit()
        stage.flash(0.25, LIGHT[e.id])
        stage.split(3)
        stage.shake(0.9)
        break
      case 'gaugeFull':
        fx.ring(p.x, p.y + 0.9, 2.6, 'gold', { life: 0.5 })
        fx.glow(p.x, p.y + 0.9, 3, 'gold', { life: 0.5, light: 1.2 })
        fx.sparks(p.x, p.y + 0.9, 26, 'gold', { speed: 9, life: 0.6, g: 4 })
        break
      case 'itemSpawn': fx.ring(e.x, e.y, 1.8, 'gold', { life: 0.5 }); fx.sparks(e.x, e.y, 14, 'gold', { speed: 6, life: 0.5, g: 2 }); break
      case 'item':
        fx.star(e.x, e.y, 1.5, 'gold')
        fx.ring(e.x, e.y, 2.2, c, { life: 0.4 })
        fx.sparks(e.x, e.y, 28, 'gold', { speed: 9, life: 0.6, g: 3 })
        fx.glow(e.x, e.y, 3, 'gold')
        break
      case 'catch': if (e.how === 'rebound') say('籃板！', e.x, e.y + 2.7, 17, TINT[e.id]); if (e.how !== 'check') fx.ring(e.x, e.y + 1.1, 0.8, c, { life: 0.18, thick: 2 }); break
      case 'score': onScore(e, sim); break
      case 'over': party = 5; world.cheer(2.4, e.winner); break
      default:
    }
  }

  function placeBall(sim, dt, alpha) {
    const b = sim.ball
    let x = lerp(b.px, b.x, alpha)
    let y = lerp(b.py, b.y, alpha)
    if (b.holder >= 0) {
      const p = sim.players[b.holder]
      const at = models[b.holder].ball(p)
      x = at.x
      y = at.y
      roll += Math.abs(p.vx) > 0.8 ? p.vx * dt * 1.3 : 0
    } else roll += b.vx * dt * 1.5
    ball.at(x, y).frame('roll', Math.floor((roll * 8) / PI))
    const hot = b.kind === 'shot' && (b.sure || sim.players[b.by].fire)
    ball.edge(b.kind === 'shot' && b.sure ? '#a8ffb0' : '#ffe27a', hot ? 1 : 0)
    return { x, y }
  }

  const api = {
    stage, models, event,
    ready: stage.loaded(),
    resize: stage.resize,
    dispose: stage.dispose,
    reset() { party = 0; cineT = 0; for (const m of models) m.sit(false) },
    frame(sim, dt, alpha, real) {
      const frozen = sim.freeze > 0
      const step = frozen ? dt * 0.15 : dt
      const a = frozen ? 1 : alpha
      clock += dt
      world.update(sim, dt, clock)
      models.forEach((m, i) => m.update(sim.players[i], sim, step, clock, a))
      const b = placeBall(sim, step, a)
      // 持球的人畫在前面
      models.forEach((m, i) => { m.body.mesh.renderOrder = sim.ball.holder === i ? 22 : 20 + i })

      sim.players.forEach((p, i) => {
        const m = models[i]
        const k = Math.max(0.5, 1 - p.y * 0.12)
        marks[i].scale.set((46 * k) / ppm, (12 * k) / ppm, 1)
        place(marks[i], m.x, 0)
        const bar = meters[i]
        bar.visible = p.state === 'charge'
        if (bar.visible) {
          const z = sim.zone(p)
          bar.u.v.value = p.charge
          bar.u.mid.value = z.c
          bar.u.span.value = z.w
          bar.u.near.value = z.near ? 1 : 0
          bar.u.side.value = p.dir
          place(bar, m.x - p.dir * 1.15, p.y + 1.35)
        }
        for (let q = 0; q < 3; q += 1) {
          const s = stars[i * 3 + q]
          s.visible = p.state === 'stun' && p.stunFor > 0.6 && p.ground
          const low = m.body.name === 'sit' ? 1.65 : 2.35
          place(s, m.x + Math.cos(clock * 5 + q * 2.09) * 0.55, p.y + low + Math.sin(clock * 5 + q * 2.09) * 0.13)
        }
      })
      const bk = clamp(1 - b.y * 0.09, 0.35, 1)
      marks[2].scale.set((22 * bk) / ppm, (6 * bk) / ppm, 1)
      place(marks[2], b.x, 0)

      const it = sim.item
      const shown = !!it && !(it.t > 7 && Math.sin(it.t * 22) > 0.2)
      for (const k in items) items[k].show(shown && it.kind === k)
      bubble.visible = shown
      if (shown) {
        const y = it.y + Math.sin(clock * 3) * 0.12
        const k = Math.min(1, it.t * 5)
        items[it.kind].at(it.x, y).u.scale.value.set(k, k)
        bubble.scale.set((64 * k) / ppm, (64 * k) / ppm, 1)
        bubble.u.t.value = clock
        place(bubble, it.x, y)
        stage.light(it.x, y, '#ffd45a', 2.4, 0.6)
      }

      const cl = sim.clash
      tug.visible = !!cl
      if (cl) {
        const total = cl.n[0] + cl.n[1]
        const d = sim.players[cl.dunker]
        tug.u.k.value = clamp(0.5 + ((cl.n[0] - cl.n[1]) / (total + 6)) * 0.9, 0.06, 0.94)
        tug.u.t.value = clock
        place(tug, clamp(d.x * 0.92, -6.6, 6.6), d.y + 3.15)
        stage.light(d.x, d.y + 2.1, '#ffd45a', 3.4, 0.7 + Math.min(0.6, mash * 0.03))
      }

      // 持續性特效以固定頻率產生，與更新率無關
      emitT += frozen ? 0 : dt
      while (emitT > 1 / 60) {
        emitT -= 1 / 60
        tick += 1
        const s = sim.ball
        if (s.kind === 'shot') {
          const hot = sim.players[s.by].fire
          if (s.sure || hot) {
            const r = hot ? 'fire' : s.sure ? GREEN : 'white'
            fx.dot({ x: b.x + fx.R(-0.1, 0.1), y: b.y + fx.R(-0.1, 0.1), life: 0.4, size: 7, ramp: r, glow: 0.7 })
            if (tick % 2) fx.dot({ x: b.x + fx.R(-0.2, 0.2), y: b.y + fx.R(-0.2, 0.2), vx: -s.vx * 0.2, vy: fx.R(-1, 1), g: 3, life: 0.5, size: 2, ramp: r, glow: 0.6 })
            stage.light(b.x, b.y, hot ? '#ff9a4a' : '#7affa0', 2.4, 0.8, 0.03)
          } else if (tick % 2) fx.dot({ x: b.x, y: b.y, life: 0.2, size: 4, ramp: 'white', glow: 0.85 })
        }
        for (const p of sim.players) {
          const c = p.id === 0 ? PETAL : 'ice'
          if (p.state === 'dunk' && !sim.clash) {
            fx.dot({ x: p.x + fx.R(-0.4, 0.4), y: p.y + fx.R(0.2, 1.9), vy: fx.R(-2, 0), sway: 10, life: 0.55, size: p.big2 ? 4 : 3, ramp: c, glow: 0.3 })
            stage.light(p.x, p.y + 1, LIGHT[p.id], p.big2 ? 4 : 2.6, 0.9, 0.03)
            if (p.big2) { fx.dot({ x: p.x + fx.R(-0.3, 0.3), y: p.y + fx.R(0.3, 1.6), life: 0.5, size: 8, ramp: RAMP[p.id], glow: 0.7 }); if (p.id && tick % 3 === 0) fx.bolt(p.x, p.y + 1, p.x + fx.R(-1.6, 1.6), p.y + fx.R(-0.8, 2.6)) }
          }
          if (p.state === 'super') fx.gather(p.x, p.y + 1, c, 2.2, 3)
          if (p.state === 'charge' && tick % 3 === 0) fx.gather(b.x, b.y, RAMP[p.id], 0.9 + p.charge * 0.5)
          if (p.wind > 0 && Math.abs(p.vx) > 2 && tick % 2) fx.dot({ x: p.x - p.face * 0.2, y: p.y + fx.R(0.05, 0.9), vx: -p.vx * 0.3, life: 0.3, size: 2, streak: 0.06, ramp: GREEN, glow: 0.6 })
          if (p.gauge >= 100 && tick % 3 === 0) fx.dot({ x: p.x + fx.R(-0.5, 0.5), y: p.y + fx.R(0, 0.6), vy: fx.R(2, 5), life: 0.4, size: 2, ramp: 'gold', glow: 0.6 })
          if (p.fire) {
            if (tick % 2) fx.dot({ x: p.x + fx.R(-0.35, 0.35), y: p.y + fx.R(0.3, 2), vy: fx.R(1.5, 3.5), life: 0.45, size: 4, ramp: 'fire', glow: 0.5 })
            stage.light(p.x, p.y + 1, '#ff8a3a', 2.6, 0.6, 0.03)
          }
          if (p.shield && tick % 4 === 0) fx.dot({ x: p.x - p.face * 0.55, y: fx.R(0.4, 1.8), vx: -p.face * 0.6, life: 0.3, size: 3, ramp: 'gold', glow: 0.6 })
          if (p.state === 'free' && p.ground && Math.abs(p.vx) > 4.6 && Math.random() < 0.12) fx.puff(p.x - p.face * 0.3, 0.05, 0.09, 'dust', { vx: -p.face * 1.2, life: 0.28 })
        }
        if (party > 0) {
          party -= 1 / 60
          if (tick % 2) fx.dot({ x: fx.R(-9.4, 9.4), y: 9, vx: fx.R(-1, 1), vy: -2.8, sway: 8, life: 3.2, size: 3, glow: 0, ramp: Array(4).fill(fx.pick(['#ffd45a', '#ff4a7a', '#5fe6ff', '#b080ff', '#7affa0'])) })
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
      const over = sim.phase === 'over' && sim.winner >= 0
      if (over) stage.look(clamp(sim.players[sim.winner].x, -6, 6), 2.6, 290, 2.2)
      else stage.look(clamp(b.x * 0.06, -0.5, 0.5), MID + Math.max(0, b.y - 7) * 0.3, (WIDTH * ppm) / (stage.vw / stage.vh), 5)
      fx.update(dt)
      stage.render(dt, real)
    }
  }
  return api
}
