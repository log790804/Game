// 把模擬狀態畫成像素畫面，並把事件轉成特效、鏡頭與光源。俯視角，座標單位為公尺。
import { createPixelStage, GLSL } from '@/shared/pixel/stage'
import { createSpriteKit } from '@/shared/pixel/sprite'
import { createPixelFx } from '@/shared/pixel/fx'
import { assetUrl } from '@/utils/assetUrl'
import { createSway } from '@/shared/pixel/swing'
import { clip } from '../game19/render/clips'
import p1 from '../game19/render/p1.json'
import p2 from '../game19/render/p2.json'
import { BUMPERS, R, RINK, SWEET, TARGET } from './sim.js'

const art = (n) => assetUrl(`/assets/G07/pixel/${n}.png`)
const RAMP = ['fire', 'ice']
const TINT = ['#ff4a5a', '#3f9dff']
const LIGHT = ['#ffb070', '#8fe9ff']
const INK = { top: '#ffffff', ink: '#1a0a2c' }
const BOTTOM = ['#ff8a5a', '#6ac0ff']
const VIEW = 560 // 畫面高度（像素），剛好容納整張球桌
const HALF_W = 12.45 // 場景圖的安全範圍
const KMH = 5 // 場上速度換算成顯示用的時速
const CORE = 0.12 // 球桿圖的中心比底座高一點
const { w: W, h: H, goal: G } = RINK
const { PI } = Math
const ITEM = { multi: ['三顆球！', 'fire', '#ffb070'], big: ['巨大球桿！', 'gold', '#ffe27a'], wall: ['球門護牆！', 'leaf', '#7affc8'], ice: ['對手結冰！', 'ice', '#8fe9ff'] }
// 場邊鬥士的動作：[動畫, 每秒格數, 持續秒數]
const POSE = {
  hit: ['jab1', 18, 0.28], perfect: ['jab3', 18, 0.38], shot: ['smash', 16, 0.42], check: ['upper', 16, 0.4], catch: ['guard', 8, 0.24], super: [null, 14, 0.8],
  hurt: ['gut', 9, 0.46], lost: ['dizzy', 8, 1.5], cheer: ['win', 9, 1.6]
}

export function createView(THREE, canvas, { calm = false } = {}) {
  const stage = createPixelStage(THREE, canvas, { calm, minView: 400, maxView: VIEW })
  const kit = createSpriteKit(stage)
  const fx = createPixelFx(stage)
  const { snap, ppm } = stage
  Object.assign(stage.cam, { x: 0, y: 1, view: VIEW })
  // 噴流：起點粗、尾端撕裂成火舌
  const jets = fx.pool(8, `
    void main(){ vec2 q = floor(p); float u = q.x/s.x + .5; float n = fbm(vec2(q.x*.035 - t*9., q.y*.09 + seed)); float reach = min(1., t*5.); float e = u/max(reach*(.62 + n*.55), .01); if (e > 1.) discard;
      float w = s.y*.5*(1. - t*t)*(.3 + .7*smoothstep(0., .18, u))*sqrt(1. - e*e); float d = abs(q.y)/max(w, .01) + (n - .5)*.8; if (d > 1.) discard; d += bayer(gl_FragCoord.xy)*.12;
      vec3 c = d < .3 ? c0 : d < .55 ? c1 : d < .8 ? c2 : c3; gl_FragColor = vec4(c, .92); }`)
  const jet = (x, y, len, w, rot, ramp, life) => jets({ x: x + (Math.cos(rot) * len) / 2, y: y + (Math.sin(rot) * len) / 2, w: len * ppm, h: w * ppm, rot, ramp, life })

  const quad = (w, h, z, body, uniforms = {}) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { t: { value: 0 }, a: { value: 1 }, c: { value: new THREE.Color() }, s: { value: new THREE.Vector2(w * ppm, h * ppm) }, ...uniforms },
      vertexShader: 'varying vec2 p; uniform vec2 s; void main(){ p = position.xy*s; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 p; uniform float t, a; uniform vec3 c; uniform vec2 s; ${GLSL} ${body}`
    }))
    m.scale.set(w, h, 1)
    m.visible = false
    m.frustumCulled = false
    m.renderOrder = z
    stage.scene.add(m)
    const u = m.material.uniforms
    return {
      m, u,
      show(v) { m.visible = v; return this },
      at(x, y, rot = 0) { m.position.set(snap(x), snap(y), 0); m.rotation.z = rot; return this },
      size(x, y) { m.scale.set(x, y, 1); u.s.value.set(x * ppm, y * ppm); return this },
      color(hex) { u.c.value.setStyle(hex, THREE.LinearSRGBColorSpace); return this }
    }
  }

  // ---- 場景 ----
  const arena = kit.image(art('arena'), 1024, 600, { z: -20, normal: true }).at(0, 1)
  const fanSheet = kit.sheet(art('fans'), { w: 800, h: 40, anims: { a: [[0, 0, 400, 40, -200, 40], [400, 0, 400, 40, -200, 40]] } })
  const fans = [[0, 7.15, 0.62], [-10, 6.25, 0.85], [0, 6.25, 0.85], [10, 6.25, 0.85]].map(([x, y, k], i) => {
    const s = kit.sprite(fanSheet, { z: -15 + (i > 0) })
    s.u.mul.value.setScalar(k)
    return { s, x, y, i }
  })
  const posts = BUMPERS.map((b) => ({ s: kit.image(art('post'), 72, 92, { z: 17, normal: true }), b, punch: 0 }))
  const FLAME = `void main(){ vec2 q = floor(p); q.y += 30.; float u = q.y/52.; float n = vnoise(vec2(q.x*.13 + a*9., q.y*.09 - t*7.)) - .5; float w = 11.*(1. - u)*smoothstep(0., .16, u) + 1.; float d = abs(q.x + n*10.*u)/max(w*(1. + n*.8), .5);
    if (d > 1. || u < 0. || u > .75 + n) discard; vec3 k = d < .35 && u < .45 ? vec3(1.,.97,.78) : d < .65 ? vec3(1.,.78,.32) : vec3(1.,.42,.14); gl_FragColor = vec4(k, .9); }`
  const torches = [[-11.6, 5.55], [11.6, 5.55], [-11.6, -5.45], [11.6, -5.45]].map(([x, y], i) => {
    const m = quad(1.2, 1.7, -10, FLAME, { a: { value: i } }).at(x, y + 0.55).show(true)
    return { m, x, y }
  })
  // 必殺與進球時壓暗場地，球與球桿保持明亮
  const veil = quad(28, 17, 8, 'void main(){ gl_FragColor = vec4(c*a, a); }').at(0, 1).color('#0a0420')
  // 球門光牆：進球時由門口往場內噴光
  const mouths = [0, 1].map((i) => quad(4.6, G * 2 + 0.6, 4, `void main(){ float u = p.x/s.x + .5, v = abs(p.y)/(s.y*.5); float n = fbm(vec2(p.x*.03 - t*3., p.y*.07));
    float k = ditherStep((1. - u)*(1. - v*v)*(.55 + n)*a, 6.); if (k <= 0.) discard; gl_FragColor = vec4(mix(c, vec3(1.), k*k*.6)*k, k*.4); }`).color(TINT[i]).at(i ? W - 1.4 : 1.4 - W, 0, i ? PI : 0))
  const guards = [0, 1].map((i) => quad(0.9, G * 2 + 0.2, 13, `uniform float n, hit; void main(){ vec2 q = floor(p); if (abs(q.y) > s.y*.5 - 2.) discard; float x = q.x/(s.x*.5); vec2 g = vec2(q.x*.12, q.y*.12 + mod(floor(q.x*.12), 2.)*.5);
    vec2 f = abs(fract(g) - .5); float cell = step(.4, max(f.x, f.y)); float core = 1. - smoothstep(.0, n > 1.5 ? .85 : .5, abs(x)); float edge = step(abs(abs(q.y) - s.y*.5 + 4.), 2.);
    float k = ditherStep(core*(.5 + cell*.35 + .15*sin(t*6. + q.y*.1)) + hit + edge*.4, 6.); if (k <= .12) discard; gl_FragColor = vec4(mix(c, vec3(1.), min(1., hit + cell*core*.5))*k, k*.55); }`, { n: { value: 0 }, hit: { value: 0 } }).color('#5affc0').at(i ? W - 0.05 : 0.05 - W, 0))

  // ---- 場邊鬥士 ----
  const champs = [p1, p2].map((data, i) => {
    const s = kit.sprite(kit.sheet(assetUrl(`/assets/G19/pixel/p${i + 1}.png`), data), { z: 2 })
    s.u.flip.value = i ? -1 : 1
    s.u.mul.value.setScalar(1.18)
    const mark = quad(1.7, 0.6, 1, 'void main(){ float d = length(p/s)*2.; if (d > 1.) discard; float k = d > .8 ? .95 : .35; gl_FragColor = vec4(c*k, k); }').color(TINT[i]).show(true)
    return { s, mark, x: i ? 11.35 : -11.35, y: -1.7, pose: null, t: 0, sway: createSway() }
  })
  const act = (id, name) => {
    const c = champs[id]
    // 進球的慶祝與懊惱不被一般動作打斷
    if (c.pose && ['cheer', 'lost'].includes(c.pose) && ['hit', 'catch', 'shot'].includes(name)) return
    c.pose = name
    c.t = 0
  }

  // ---- 球桿、圓盤、道具 ----
  const SHADOW = 'void main(){ float d = length(p/s)*2.; if (d > 1. || (d > .82 && bayer(gl_FragCoord.xy) > 0.)) discard; gl_FragColor = vec4(vec3(.02,.01,.08)*.6, .6); }'
  const mallets = [0, 1].map((i) => ({
    small: kit.image(art(`m${i + 1}`), 92, 100, { z: 15, normal: true }), large: kit.image(art(`b${i + 1}`), 128, 136, { z: 15, normal: true }).show(false),
    ghosts: Array.from({ length: 6 }, () => ({ s: kit.image(art(`m${i + 1}`), 92, 100, { z: 10 }).show(false), life: 0 })), ghostAt: 0, ghostT: 0,
    shadow: quad(1.9, 1.9, 6, SHADOW).show(true), flash: 0, kx: 0, ky: 0, kvx: 0, kvy: 0, pop: 0, big: false,
    // 能量場：按住吸球鍵時張開的漩渦
    field: quad(4.4, 4.4, 9, `void main(){ vec2 q = floor(p) + .5; float r = length(q)/(s.x*.5); if (r > 1. || r < .3) discard; float g = atan(q.y, q.x); float w = fract(g/6.2831853*5. + r*1.4 - t*1.6);
      float k = ditherStep((smoothstep(.55, 1., w)*.8 + smoothstep(.93, .97, r)*.9)*a, 5.); if (k <= 0.) discard; gl_FragColor = vec4(mix(c, vec3(1.), k*.35)*k, k*.35); }`).color(LIGHT[i]),
    // 瞄準箭頭：一節一節往前推，蓄滿時變金色
    aim: quad(5, 1.1, 12, `uniform float n, gold; void main(){ vec2 q = floor(p); float u = q.x/s.x + .5; float len = .35 + n*.65; if (u > len) discard; float k = fract((q.x - abs(q.y)*-1.0)/24. - t*2.2); float w = s.y*.30*(1. - u*.45);
      if (abs(q.y) > w || k > .5) discard; vec3 h = mix(c, vec3(1.,.86,.3), gold); gl_FragColor = vec4(abs(q.y) > w - 2. ? h*.55 : k < .16 ? vec3(1.) : h, 1.); }`, { n: { value: 0 }, gold: { value: 0 } }).color(TINT[i]),
    // 射門時機圈：縮到圓盤邊緣變金色時放開，就是會心射門
    timer: quad(4.2, 4.2, 18, `uniform float n, gold; void main(){ float r = length(floor(p) + .5); float e = mix(80., 25., n); float w = 1.6 + gold*1.6; if (abs(r - e) > w) discard; gl_FragColor = vec4(mix(mix(c, vec3(1.), .4), vec3(1.,.86,.3), gold), 1.); }`, { n: { value: 0 }, gold: { value: 0 } }).color(LIGHT[i]),
    aura: quad(3.2, 3.6, 14, `void main(){ vec2 q = floor(p); q.y += 10.; float r = length(q)/(s.x*.5); float g = atan(q.y, q.x); float n = fbm(vec2(g*2.2, r*3. - t*3.2)) ; float e = .62 + n*.55 + max(0., q.y/s.y)*.35;
      float d = r/e; if (d > 1.) discard; vec3 k = d > .88 ? c : d > .74 ? mix(c, vec3(1.,.85,.4), .55) : vec3(1.,.96,.8); gl_FragColor = vec4(k*.9, .75); }`).color(i ? '#3a8cff' : '#ff5a1e')
  }))
  const pucks = Array.from({ length: 10 }, () => ({
    id: -1, s: kit.image(art('puck'), 288, 48, { z: 14, normal: true }).show(false), shadow: quad(1.05, 1.05, 7, SHADOW),
    ghosts: Array.from({ length: 7 }, () => ({ s: kit.image(art('puck'), 288, 48, { z: 11 }).show(false), life: 0 })), ghostAt: 0, ghostT: 0, turn: 0, flash: 0,
    // 火球：沿飛行方向往後拖的火焰
    flame: quad(4.6, 2.2, 13, `void main(){ vec2 q = floor(p); float u = (s.x*.5 - 26. - q.x)/(s.x - 26.); float n = fbm(vec2(q.x*.05 + t*9., q.y*.11)) - .5; float w = s.y*.5*(u < 0. ? sqrt(max(0., 1. - u*u*30.)) : pow(1. - min(1., u), .7))*.8;
      float d = abs(q.y + n*16.*u)/max(w*(1. + n*.9), .5); if (d > 1.) discard; vec3 k = d < .35 && u < .5 ? vec3(1.,.98,.86) : d < .62 ? mix(c, vec3(1.,.9,.5), .6) : d < .85 ? c : c*.6; gl_FragColor = vec4(k, .92); }`)
  }))
  for (const q of pucks) for (const s of [q.s, ...q.ghosts.map((g) => g.s)]) { s.u.rect.value.set(0, 0, 48, 48); s.u.origin.value.set(-24, 24) }
  const orbs = Object.fromEntries(Object.keys(ITEM).map((k) => [k, kit.image(art(k), 84, 84, { z: 12, normal: true }).show(false)]))
  const halo = quad(3.6, 3.6, 5, `void main(){ vec2 q = floor(p) + .5; float r = length(q)/(s.x*.5); if (r > 1.) discard; float g = atan(q.y, q.x)/6.2831853; float ray = step(.5, fract(g*8. + t*.25))*smoothstep(1., .3, r);
    float k = ditherStep(ray*.55 + step(abs(r - .8 - .06*sin(t*5.)), .025), 5.)*a; if (k <= 0.) discard; gl_FragColor = vec4(c*k, k*.4); }`)
  let itemAge = 0
  let itemId = -1
  const stars = [0, 1].map(() => Array.from({ length: 4 }, () => quad(0.4, 0.4, 30, 'void main(){ vec2 q = abs(floor(p)); if (q.x*q.y > 3. || q.x + q.y > 8.) discard; gl_FragColor = vec4(q.x + q.y > 4. ? vec3(1.,.7,.2) : vec3(1.,1.,.75), 1.); }')))

  let clock = 0
  let busy = false
  let emitT = 0
  let tick = 0
  let cheer = 0
  let hot = 0
  let dark = 0
  let darkGoal = 0
  let darkT = 0
  const glowGoal = [0, 0]
  const guardHit = [0, 0]

  // 推近時把鏡頭限制在場景圖內
  function zoom(x, y, seconds, k, always = false) {
    if (busy && !always) return // 場上還有其他球時不推近，兩人都看得到自己的球桿
    const half = (VIEW * k * (stage.vw / stage.vh)) / 2 / ppm
    const tall = (VIEW * k) / 2 / ppm
    const lim = Math.max(0, HALF_W - half)
    stage.focus(Math.max(-lim, Math.min(lim, x)), Math.max(-6 + tall, Math.min(8 - tall, y)), seconds, k)
  }
  const dim = (k, seconds) => { darkGoal = calm ? k * 0.5 : k; darkT = seconds }
  const kick = (id, angle, v) => { const m = mallets[id]; m.kvx += Math.cos(angle) * v; m.kvy += Math.sin(angle) * v }
  const label = (str, x, y, id, size = 20, o = {}) => fx.text(str, Math.max(-8.5, Math.min(8.5, x)), Math.min(3.9, y), { size, ...INK, bottom: id === 0 || id === 1 ? BOTTOM[id] : '#ffc83a', life: 0.9, ...o })
  const spark = (x, y, n, c, o) => fx.sparks(x, y, n, c, { g: 0, drag: 5, ...o })
  const nearPuck = (x, y) => pucks.filter((q) => q.id >= 0).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0]

  const on = {
    hit(e) {
      const c = RAMP[e.id]
      const m = mallets[e.id]
      const q = nearPuck(e.x, e.y)
      m.flash = Math.max(m.flash, 0.25 + e.k * 0.75)
      if (q) q.flash = 1
      kick(e.id, e.angle + PI, 3 + e.k * 9)
      fx.star(e.x, e.y, 0.5 + e.k * 1.15, e.k > 0.7 ? 'gold' : c, { n: 10 + Math.round(e.k * 6), life: 0.16 + e.k * 0.1 })
      fx.glow(e.x, e.y, 1 + e.k * 1.8, c, { life: 0.22, power: 0.7, light: 0.6 + e.k * 0.8 })
      spark(e.x, e.y, 4 + Math.round(e.k * 16), c, { angle: e.angle, spread: 0.9, speed: 8 + e.k * 14, streak: 0.045 })
      if (e.k > 0.35) {
        fx.ring(e.x, e.y, 0.9 + e.k * 1.5, c, { life: 0.28, thick: 3 + e.k * 4 })
        label(`${Math.round(e.speed * KMH)}`, e.x, e.y + 0.9, e.id, 13 + Math.round(e.k * 13), { life: 0.6 })
        act(e.id, 'hit')
      }
      if (e.k > 0.75) { fx.slash(e.x, e.y, { from: (e.angle * 180) / PI - 80, to: (e.angle * 180) / PI + 80, r: 1.7, width: 0.6, ramp: c, life: 0.2 }); stage.split(1.6) }
      stage.shake(0.06 + e.k * 0.34)
      cheer = Math.max(cheer, e.k * 0.5)
    },
    perfect(e) {
      const deg = (e.angle * 180) / PI
      mallets[e.id].flash = 1
      act(e.id, 'perfect')
      zoom(e.x, e.y, 0.28, 0.86)
      dim(0.5, 0.3)
      stage.flash(0.28)
      stage.split(3)
      stage.shake(0.45)
      fx.star(e.x, e.y, 2.6, 'gold', { n: 16, life: 0.32 })
      for (let i = 0; i < 3; i += 1) fx.ring(e.x, e.y, 1.6 + i * 1.1, i % 2 ? RAMP[e.id] : 'gold', { life: 0.35 + i * 0.1, thick: 5, delay: i * 0.05 })
      for (const s of [-1, 1]) fx.slash(e.x, e.y, { from: deg - s * 100, to: deg + s * 60, r: 2.1, width: 0.75, ramp: 'gold', life: 0.28 })
      spark(e.x, e.y, 34, 'gold', { angle: e.angle, spread: 0.6, speed: 24, streak: 0.06, life: 0.4 })
      label(e.heat > 1 ? `火球對拉 ×${e.heat}` : '完美回擊！', e.x, e.y + 1.5, 2, 24 + Math.min(4, e.heat) * 2, { life: 1.1 })
      if (e.heat > 1) fx.ring(e.x, e.y, 2.4 + e.heat * 0.6, RAMP[e.id], { life: 0.5, thick: 6 + e.heat })
      if (e.fire) jet(e.x, e.y, 6, 1.6, e.angle, RAMP[e.id], 0.4)
      cheer = Math.max(cheer, 1)
    },
    wall(e) {
      const a = e.side === 'y' ? (e.y > 0 ? -PI / 2 : PI / 2) : e.x > 0 ? PI : 0
      spark(e.x, e.y, 3 + Math.round(e.k * 11), 'white', { angle: a, spread: 1.2, speed: 4 + e.k * 11 })
      fx.glow(e.x, e.y, 0.7 + e.k * 1.4, 'violet', { life: 0.25, power: 0.8, light: 0.4 + e.k * 0.6 })
      if (e.k > 0.4) { fx.star(e.x, e.y, 0.35 + e.k * 0.6, 'white', { n: 8, life: 0.14 }); fx.ring(e.x, e.y, 0.6 + e.k, 'violet', { life: 0.25, thick: 3 }); stage.shake(e.k * 0.16) }
      const q = nearPuck(e.x, e.y)
      if (q) q.flash = Math.max(q.flash, e.k * 0.8)
    },
    bumper(e) {
      posts[e.i].punch = 1
      fx.star(e.x, e.y, 1.35, 'violet', { n: 14, life: 0.2 })
      fx.ring(e.x, e.y, 1.9, 'violet', { life: 0.35, thick: 6 })
      fx.glow(e.x, e.y, 2.4, 'violet', { life: 0.35, light: 1.2 })
      spark(e.x, e.y, 16, 'violet', { speed: 13 })
      stage.shake(0.2)
    },
    dash(e, sim) {
      const p = sim.players[e.id]
      const a = Math.atan2(p.vy, p.vx)
      fx.ring(e.x, e.y, 1.3, RAMP[e.id], { life: 0.25, thick: 4 })
      for (let i = 0; i < 5; i += 1) fx.puff(e.x - Math.cos(a) * 0.5 + fx.R(-0.4, 0.4), e.y - Math.sin(a) * 0.5 + fx.R(-0.4, 0.4), fx.R(0.1, 0.24), 'dust', { vx: -Math.cos(a) * fx.R(1, 3), vy: -Math.sin(a) * fx.R(1, 3), life: 0.35 })
      spark(e.x, e.y, 8, RAMP[e.id], { angle: a + PI, spread: 0.6, speed: 10 })
    },
    dry(e) { fx.text('還不能吸', e.x, e.y + 0.9, { size: 11, top: '#e0d4f0', bottom: '#a08bc0', life: 0.45, pop: false }) },
    field(e) { fx.ring(e.x, e.y, 1.9, RAMP[e.id], { life: 0.24, thick: 3 }) },
    sweet(e) {
      fx.star(e.x, e.y, 1, 'gold', { n: 8, life: 0.16 })
      fx.glow(e.x, e.y, 1.6, 'gold', { life: 0.2, light: 0.9 })
    },
    save(e) {
      act(e.id, 'perfect')
      cheer = Math.max(cheer, 1.4)
      fx.star(e.x, e.y, 2, 'white', { n: 14, life: 0.26 })
      fx.ring(e.x, e.y, 2.6, RAMP[e.id], { life: 0.4, thick: 7 })
      label('神救援！', e.x, e.y + 1.4, e.id, 28, { life: 1.2 })
      stage.shake(0.4); stage.split(2)
    },
    matchPoint(e) {
      for (const x of [-W, W]) if (x > 0 === (e.id === 0)) for (let i = 0; i < 3; i += 1) fx.ring(x, 0, 2.5 + i, 'gold', { life: 0.7, thick: 7, delay: 0.5 + i * 0.12 })
    },
    catch(e) {
      act(e.id, 'catch')
      fx.ring(e.x, e.y, 1.3, RAMP[e.id], { life: 0.3, thick: 4 })
      fx.gather(e.x, e.y, RAMP[e.id], 1.8, 18)
      fx.glow(e.x, e.y, 1.6, RAMP[e.id], { life: 0.3 })
    },
    steal(e) {
      act(e.id, 'check')
      fx.star(e.x, e.y, 1.6, RAMP[e.id], { n: 14, life: 0.24 })
      spark(e.x, e.y, 22, 'gold', { speed: 15 })
      label('搶球！', e.x, e.y + 1.2, e.id, 24)
      stage.shake(0.4)
    },
    check(e) {
      const foe = 1 - e.id
      act(e.id, 'check'); act(foe, 'hurt')
      mallets[foe].flash = 1
      fx.star(e.x, e.y, 2, RAMP[e.id], { n: 14, life: 0.26 })
      fx.ring(e.x, e.y, 2.4, 'white', { life: 0.35, thick: 6 })
      spark(e.x, e.y, 26, RAMP[e.id], { angle: e.id ? PI : 0, spread: 1, speed: 17 })
      label('撞飛！', e.x, e.y + 1.3, e.id, 24)
      stage.shake(0.55); stage.split(2)
      cheer = Math.max(cheer, 0.8)
    },
    clash(e) {
      for (const id of [0, 1]) { mallets[id].flash = 1; act(id, 'perfect') }
      zoom(e.x, e.y, 0.3, 0.82)
      dim(0.45, 0.25)
      stage.flash(0.3); stage.shake(0.7); stage.split(3)
      fx.star(e.x, e.y, 2.8, 'gold', { n: 18, life: 0.32 })
      fx.ring(e.x, e.y, 3, 'fire', { life: 0.4, thick: 6 })
      fx.ring(e.x, e.y, 2.2, 'ice', { life: 0.45, thick: 6, delay: 0.05 })
      for (let i = 0; i < 6; i += 1) { const a = (i / 6) * PI * 2 + fx.R(-0.3, 0.3); fx.bolt(e.x, e.y, e.x + Math.cos(a) * 2.6, e.y + Math.sin(a) * 2.6, i % 2 ? '#ffd45a' : '#8fe9ff', { w: 3, life: 0.22 }) }
      for (const c of RAMP) spark(e.x, e.y, 18, c, { speed: 18 })
      label('拚招！', e.x, e.y + 1.6, 2, 28, { life: 1.1 })
      cheer = Math.max(cheer, 1)
    },
    shot(e) {
      const a = Math.atan2(e.dy, e.dx)
      const c = RAMP[e.id]
      act(e.id, 'shot')
      mallets[e.id].flash = 0.4 + e.k * 0.6
      kick(e.id, a + PI, 5 + e.k * 8)
      fx.star(e.x, e.y, 0.9 + e.k * 1.1, c, { n: 12, life: 0.22 })
      jet(e.x, e.y, 3 + e.k * 4.5, 0.7 + e.k * 0.7, a, c, 0.3)
      fx.ring(e.x, e.y, 1.2 + e.k * 1.4, c, { life: 0.3, thick: 5 })
      spark(e.x, e.y, 10 + Math.round(e.k * 20), c, { angle: a, spread: 0.4, speed: 22, streak: 0.06 })
      stage.shake(0.15 + e.k * 0.35)
      if (e.sweet) {
        stage.split(3); stage.flash(0.2, '#ffe27a')
        fx.star(e.x, e.y, 2.4, 'gold', { n: 16, life: 0.28 })
        fx.ring(e.x, e.y, 2.6, 'gold', { life: 0.35, thick: 7 })
        label('會心射門！', e.x, e.y + 1.3, 2, 26, { life: 1 })
      }
    },
    super(e) {
      const c = RAMP[e.id]
      act(e.id, 'super')
      mallets[e.id].flash = 1
      zoom(e.x, e.y, 0.4, 0.7, true)
      dim(0.72, 0.6)
      stage.flash(0.35, LIGHT[e.id]); stage.shake(0.6); stage.split(3)
      jet(e.x, e.y - 0.6, 9, 3, PI / 2, c, 0.7)
      for (let i = 0; i < 4; i += 1) fx.ring(e.x, e.y, 1.6 + i, i % 2 ? 'gold' : c, { life: 0.5, thick: 6, delay: i * 0.08 })
      for (let i = 0; i < 6; i += 1) { const a = (i / 6) * PI * 2; fx.bolt(e.x, e.y, e.x + Math.cos(a) * 3, e.y + Math.sin(a) * 3, LIGHT[e.id], { w: 3, life: 0.3 }) }
      fx.gather(e.x, e.y, c, 4, 50)
      fx.glow(e.x, e.y, 4.5, c, { life: 0.7, light: 1.6 })
      const h = champs[e.id]
      jet(h.x, h.y, 5, 2, PI / 2, c, 0.7)
      cheer = 1.5
    },
    fire(e) {
      stage.flash(0.3, LIGHT[e.id]); stage.shake(0.6); stage.split(3)
      fx.star(e.x, e.y, 2.6, RAMP[e.id], { n: 18, life: 0.3 })
      fx.ring(e.x, e.y, 3.2, RAMP[e.id], { life: 0.45, thick: 7 })
      spark(e.x, e.y, 40, RAMP[e.id], { speed: 20, streak: 0.05, life: 0.5 })
      dim(0.4, 0.5)
    },
    smashed(e) {
      const c = RAMP[1 - e.id]
      act(e.id, 'hurt')
      mallets[e.id].flash = 1
      zoom(e.x, e.y, 0.35, 0.78)
      stage.flash(0.3, LIGHT[1 - e.id]); stage.shake(0.85); stage.split(3)
      fx.star(e.x, e.y, 2.7 + e.heat * 0.4, c, { n: 18, life: 0.34 })
      fx.star(e.x, e.y, 1.7, 'white', { n: 12, life: 0.2 })
      fx.ring(e.x, e.y, 3.4, c, { life: 0.45, thick: 8 })
      fx.glow(e.x, e.y, 4, c, { life: 0.5, light: 1.6 })
      spark(e.x, e.y, 44, c, { speed: 20, life: 0.5 })
      for (let i = 0; i < 12; i += 1) { const a = (i / 12) * PI * 2; fx.puff(e.x + Math.cos(a) * 0.7, e.y + Math.sin(a) * 0.7, fx.R(0.2, 0.45), i % 3 ? 'dust' : c, { vx: Math.cos(a) * 4, vy: Math.sin(a) * 4, life: fx.R(0.4, 0.7) }) }
      label('火球命中！', e.x, e.y + 1.6, 1 - e.id, 26, { life: 1.1 })
      cheer = 1.2
    },
    block(e) {
      guardHit[e.id] = 1
      act(e.id, 'catch')
      const a = e.id ? PI : 0
      fx.star(e.x, e.y, 1.7, 'leaf', { n: 14, life: 0.24 })
      fx.ring(e.x, e.y, 2.4, 'leaf', { life: 0.4, thick: 6 })
      spark(e.x, e.y, 26, 'leaf', { angle: a, spread: 1.1, speed: 16 })
      fx.glow(e.x, e.y, 3, 'leaf', { life: 0.35, light: 1.2 })
      label('擋下！', e.x - Math.sign(e.x) * 1.4, e.y + 1.2, 2, 24)
      stage.shake(0.4)
    },
    pickup(e) {
      const [name, c, tone] = ITEM[e.kind]
      const p = mallets[e.id]
      act(e.id, 'super')
      for (let i = 0; i < 3; i += 1) fx.ring(e.x, e.y, 1.6 + i * 0.9, i % 2 ? 'white' : c, { life: 0.4, thick: 6, delay: i * 0.06 })
      fx.star(e.x, e.y, 2.3, c, { n: 16, life: 0.3 })
      fx.glow(e.x, e.y, 3.4, c, { life: 0.5, light: 1.3 })
      spark(e.x, e.y, 36, c, { speed: 16, life: 0.5 })
      label(name, e.x, e.y + 1.5, e.id, 28, { life: 1.3 })
      stage.shake(0.35); stage.split(1.8)
      dim(0.35, 0.3)
      if (e.kind === 'multi') return
      // 能量從道具飛到球桿或球門，再在那裡展開
      const m = e.kind === 'big' ? p : e.kind === 'ice' ? mallets[1 - e.id] : null
      const x = m ? m.x : e.id ? W : -W
      const y = m ? m.y : 0
      for (let i = 0; i < 3; i += 1) fx.bolt(e.x, e.y, x, y, tone, { w: 4 - i, life: 0.3 })
      fx.ring(x, y, 3, c, { life: 0.5, thick: 7, delay: 0.1 })
      fx.star(x, y, 2.4, c, { n: 16, life: 0.34, delay: 0.08 })
      fx.glow(x, y, 3.6, c, { life: 0.6, light: 1.3 })
      if (m) m.flash = 1
      if (e.kind === 'ice') { act(1 - e.id, 'hurt'); for (let i = 0; i < 14; i += 1) { const a = (i / 14) * PI * 2; fx.puff(x + Math.cos(a) * 0.8, y + Math.sin(a) * 0.8, fx.R(0.15, 0.35), 'ice', { vx: Math.cos(a) * 2.4, vy: Math.sin(a) * 2.4, life: 0.6 }) } }
      if (m) return
      guardHit[e.id] = 1
    },
    nudge(e) { fx.ring(e.x, e.y, 1, 'white', { life: 0.3, thick: 3 }) },
    gaugeFull(e) {
      const m = mallets[e.id]
      if (!m) return
      fx.ring(m.x, m.y, 2, 'gold', { life: 0.45, thick: 5 })
      fx.gather(m.x, m.y, 'gold', 2.6, 24)
      label('能量滿！', m.x, m.y + 1.4, 2, 20)
    },
    frenzy() {
      stage.flash(0.4, '#ff7a3a'); stage.shake(0.6)
      cheer = 2
      for (const t of torches) jet(t.x, t.y, 4, 1.8, PI / 2, 'fire', 0.8)
      for (const x of [-W, W]) fx.ring(x, 0, 4, 'fire', { life: 0.6, thick: 7 })
    },
    goal(e) {
      const s = e.id ? 1 : -1 // 光柱往得分者的方向噴
      const c = RAMP[e.id]
      const x = -s * W
      act(e.id, 'cheer'); act(1 - e.id, 'lost')
      glowGoal[1 - e.id] = 1
      zoom(x, e.y, 0.55, 0.72)
      dim(0.5, 0.55)
      stage.flash(0.55); stage.shake(1); stage.split(4)
      fx.star(x, e.y, 3.8, c, { n: 20, life: 0.42 })
      fx.star(x, e.y, 2.2, 'white', { n: 12, life: 0.26 })
      jet(x, e.y, 16, 3.6, s < 0 ? PI : 0, c, 0.75)
      for (let i = 0; i < 4; i += 1) fx.ring(x, e.y, 2 + i * 1.5, i % 2 ? 'gold' : c, { life: 0.5 + i * 0.08, thick: 8, delay: i * 0.07 })
      fx.glow(x, e.y, 6, c, { life: 0.7, light: 2 })
      spark(x, e.y, 70, c, { angle: s < 0 ? PI : 0, spread: 1.1, speed: 26, life: 0.7, streak: 0.05, size: 3, drag: 3 })
      // 看台撒下彩紙
      for (let i = 0; i < 90; i += 1) fx.dot({ x: fx.R(-12, 12), y: fx.R(7, 10), vx: fx.R(-1, 1), vy: fx.R(-4, -1.5), sway: 7, life: fx.R(1.2, 2.6), size: 3, glow: 0, ramp: fx.pick([c, 'gold', 'white']) })
      cheer = 2.4
    }
  }

  const put = (s, x, y, dy = 0) => s.at(x, y + dy)

  function drawMallet(sim, i, dt, a, frozen) {
    const p = sim.players[i]
    const m = mallets[i]
    const x0 = p.px + (p.x - p.px) * a
    const y0 = p.py + (p.y - p.py) * a
    // 擊球後座力：彈簧
    for (let left = dt; left > 1e-6; left -= 1 / 120) {
      const h = Math.min(left, 1 / 120)
      m.kvx += (-m.kx * 700 - m.kvx * 30) * h; m.kvy += (-m.ky * 700 - m.kvy * 30) * h
      m.kx += m.kvx * h; m.ky += m.kvy * h
      m.pop += (-m.pop * 14) * h
    }
    const jitter = p.stun > 0 ? (Math.floor(clock * 60) % 2 ? 0.07 : -0.07) : 0
    const x = x0 + m.kx + jitter
    const y = y0 + m.ky
    m.x = x0
    m.y = y0
    const big = p.big > 0
    if (big !== m.big) { m.big = big; m.pop = big ? -0.4 : 0.35 }
    const s = big ? m.large : m.small
    m.small.show(!big); m.large.show(big)
    const k = 1 + m.pop
    s.u.scale.value.set(k, k)
    put(s, x, y, big ? CORE * 1.4 : CORE)
    m.shadow.size(big ? 2.75 : 1.9, big ? 2.75 : 1.9).at(x0 + 0.12, y0 - 0.16)
    m.flash = Math.max(0, m.flash - (frozen ? dt * 0.35 : dt) * 7)
    const ending = big && p.big < 2 && Math.floor(clock * 10) % 2
    if (m.flash > 0.05) s.flash(m.flash > 0.55 ? '#ffffff' : LIGHT[i], m.flash > 0.55 ? 0.8 : m.flash)
    else if (ending) s.flash('#ffffff', 0.45)
    else if (p.stun > 0) s.flash('#3a2a6a', 0.35)
    else if (p.ice > 0 && (p.ice > 1.2 || Math.floor(clock * 10) % 2)) s.flash('#a8f0ff', 0.5)
    else s.flash('#ffffff', 0)
    const full = p.gauge >= 100 || p.fire
    if (p.ice > 0) s.edge('#e8fcff', 0.9)
    else s.edge(p.fire ? '#ffffff' : '#ffe27a', full ? 0.55 + 0.45 * Math.sin(clock * 12) : 0)
    m.aura.show(p.fire).size(big ? 4.4 : 3.2, big ? 5 : 3.6).at(x, y + 0.1)
    if (p.fire) stage.light(x, y, LIGHT[i], 4, 1)
    m.field.show(p.reach > 0).at(x0, y0)
    m.field.u.a.value = p.reach
    if (p.reach > 0) stage.light(x0, y0, LIGHT[i], 3, 0.5 * p.reach)
    m.aim.show(!!p.hold)
    m.timer.show(!!p.hold && p.holdT <= SWEET[1])
    if (p.hold) {
      const ang = Math.atan2(p.aimY, p.aimX)
      const n = Math.min(1, p.holdT / SWEET[0])
      const gold = p.holdT >= SWEET[0] && p.holdT <= SWEET[1] ? 1 : 0
      m.timer.u.n.value = n
      m.aim.u.gold.value = m.timer.u.gold.value = gold
      m.timer.at(p.hold.x, p.hold.y)
      const off = (big ? 1.2 : 0.82) + R.puck * 2 + 2.6
      m.aim.u.n.value = n
      m.aim.at(x0 + Math.cos(ang) * off, y0 + Math.sin(ang) * off, ang)
      stage.light(p.hold.x, p.hold.y, LIGHT[i], 2 + n * 2, 0.4 + n * 0.6)
    }
    for (const g of m.ghosts) {
      if (g.life <= 0) continue
      g.life -= dt
      g.s.u.alpha.value = Math.max(0, (g.life / 0.2) * 0.7)
      g.s.show(g.life > 0)
    }
    m.ghostT -= dt
    if (p.dash > 0 && m.ghostT <= 0 && dt > 0 && !frozen) {
      m.ghostT = 0.025
      const g = m.ghosts[m.ghostAt]
      m.ghostAt = (m.ghostAt + 1) % m.ghosts.length
      g.s.u.scale.value.setScalar(big ? 1.4 : 1)
      put(g.s, x, y, CORE).show(true).flash(TINT[i], 0.85)
      g.life = 0.2
    }
    stars[i].forEach((q, j) => {
      const g = clock * 6 + (j * PI) / 2
      q.show(p.stun > 0.02).at(x + Math.cos(g) * 0.75, y + 0.65 + Math.sin(g) * 0.28)
    })
  }

  function drawPucks(sim, dt, a, frozen) {
    for (const v of pucks) if (v.id >= 0 && !sim.pucks.some((q) => q.id === v.id)) { v.id = -1; v.s.show(false); v.shadow.show(false); v.flame.show(false) }
    for (const q of sim.pucks) {
      let v = pucks.find((k) => k.id === q.id)
      if (!v) {
        v = pucks.find((k) => k.id < 0)
        if (!v) continue
        Object.assign(v, { id: q.id, turn: 0, flash: 1, born: clock })
      }
      const x = q.px + (q.x - q.px) * a
      const y = q.py + (q.y - q.py) * a
      const sp = Math.hypot(q.vx, q.vy)
      const c = q.by
      v.x = x
      v.y = y
      if (!frozen) v.turn += (sp * 1.5 + 1) * dt * (q.vx < 0 ? -1 : 1)
      const f = ((Math.floor(v.turn * 2.86) % 6) + 6) % 6
      v.s.u.rect.value.x = f * 48
      // 發球前由上方落下，提示位置
      const drop = sim.serve > 0 ? Math.max(0, sim.serve - 0.45) / 0.35 : 0
      v.s.u.scale.value.setScalar(1 + drop * 0.9)
      put(v.s, x, y + drop * 1.6).show(true)
      v.shadow.show(true).at(x + 0.08, y - 0.1)
      v.flash = Math.max(0, v.flash - (frozen ? dt * 0.35 : dt) * 8)
      if (v.flash > 0.1) v.s.flash('#ffffff', v.flash * 0.9)
      else v.s.flash(c >= 0 ? TINT[c] : '#ffffff', c >= 0 ? 0.12 : 0)
      v.s.edge(c >= 0 ? LIGHT[c] : '#d9c8ff', 0.9)
      const lit = q.fire > 0
      const sharp = !lit && q.sharp > 0 && sp > 8
      const k = lit ? 1 + (q.heat - 1) * 0.16 : 0.75
      v.flame.show(lit || sharp)
      if (lit || sharp) {
        const g = Math.atan2(q.vy, q.vx)
        v.flame.color(sharp ? '#ffb81e' : c === 1 ? '#2f7dff' : '#ff5a1e').size(4.6 * k, 2.2 * k).at(x - Math.cos(g) * (2.3 * k - 0.75), y - Math.sin(g) * (2.3 * k - 0.75), g)
      }
      stage.light(x, y, c >= 0 ? LIGHT[c] : '#e0d0ff', lit ? 5 : 2.2, lit ? 1.3 : 0.35 + Math.min(0.5, sp / 40))
      v.ghostT -= dt
      if (sp > 7 && v.ghostT <= 0 && dt > 0 && !frozen && sim.serve <= 0) {
        v.ghostT = 0.018
        const g = v.ghosts[v.ghostAt]
        v.ghostAt = (v.ghostAt + 1) % v.ghosts.length
        g.s.copy(v.s).show(true).flash(c >= 0 ? TINT[c] : '#b89aff', 0.9)
        g.life = g.max = 0.05 + Math.min(0.1, sp / 220)
      }
    }
    for (const v of pucks) for (const g of v.ghosts) {
      if (g.life <= 0) continue
      g.life -= dt
      const u = Math.max(0, g.life / g.max)
      g.s.u.alpha.value = 0.2 + u * 0.6
      g.s.u.scale.value.setScalar(0.45 + u * 0.5)
      g.s.show(g.life > 0)
    }
  }

  function drawItem(sim, dt) {
    const it = sim.items[0]
    for (const k in orbs) if (!it || it.kind !== k) orbs[k].show(false)
    halo.show(!!it)
    if (!it) return
    if (it.id !== itemId) {
      itemId = it.id
      itemAge = 0
      fx.ring(it.x, it.y, 2.6, ITEM[it.kind][1], { life: 0.5, thick: 6 })
      jet(it.x, it.y, 5, 1.8, PI / 2, ITEM[it.kind][1], 0.5)
      fx.star(it.x, it.y, 1.8, ITEM[it.kind][1], { n: 14, life: 0.3 })
    }
    itemAge += dt
    const s = orbs[it.kind]
    const grow = Math.min(1, itemAge / 0.18)
    const k = grow * (1 + 0.22 * Math.max(0, 1 - itemAge * 3) + 0.05 * Math.sin(clock * 5))
    s.u.scale.value.set(k, k)
    put(s, it.x, it.y, 0.12 + Math.sin(clock * 3.4) * 0.1).show(it.life > 2.2 || Math.floor(clock * 9) % 2 === 0)
    s.edge('#ffffff', 0.45 + 0.45 * Math.sin(clock * 8))
    halo.color(ITEM[it.kind][2]).at(it.x, it.y)
    stage.light(it.x, it.y, ITEM[it.kind][2], 3.4, 0.75)
  }

  function drawScene(sim, dt, frozen) {
    hot += ((sim.frenzy ? 1 : 0) - hot) * (1 - Math.exp(-dt * 1.4))
    cheer = Math.max(0, cheer - dt)
    stage.uniforms.ambient.value.setRGB(1 + hot * 0.22, 1 - hot * 0.1, 1 - hot * 0.2)
    darkT -= dt
    dark += ((darkT > 0 ? darkGoal : 0) - dark) * (1 - Math.exp(-dt * (darkT > 0 ? 24 : 7)))
    veil.show(dark > 0.01).u.a.value = dark
    const wild = cheer > 0
    for (const f of fans) {
      const beat = Math.floor(clock * (wild ? 9 : hot > 0.5 ? 4 : 2) + f.i * 0.5)
      f.s.frame('a', beat)
      f.s.at(f.x, f.y + (wild && (beat + f.i) % 2 ? 0.15 : 0))
    }
    const flick = 0.5 + Math.sin(clock * 11) * 0.06 + Math.sin(clock * 17.3) * 0.05
    for (const t of torches) {
      t.m.u.t.value = clock
      stage.light(t.x, t.y, '#ff9a4a', 3, flick)
    }
    for (const q of posts) {
      q.punch = Math.max(0, q.punch - dt * 5)
      q.s.u.scale.value.set(1 + q.punch * 0.22, 1 + q.punch * 0.22)
      q.s.at(q.b.x, q.b.y + 0.3).flash('#ffffff', q.punch > 0.6 ? 0.75 : 0)
    }
    for (const i of [0, 1]) {
      glowGoal[i] = Math.max(0, glowGoal[i] - dt * 0.7)
      // 賽末點：快被攻破的球門會急促閃爍
      const edge = sim.phase !== 'over' && sim.score[1 - i] === TARGET - 1
      const base = 0.16 + 0.06 * Math.sin(clock * 3 + i) + hot * 0.15 + (edge ? 0.3 + 0.3 * Math.sin(clock * 9) : 0)
      mouths[i].u.t.value = clock
      mouths[i].u.a.value = base + glowGoal[i] * 1.3
      mouths[i].show(true)
      const n = sim.players[i].wall
      guardHit[i] = Math.max(0, guardHit[i] - dt * 4)
      guards[i].show(n > 0 || guardHit[i] > 0.02)
      Object.entries({ t: clock, n, hit: guardHit[i] }).forEach(([k, v]) => { guards[i].u[k].value = v })

      const c = champs[i]
      const p = sim.players[i]
      c.t += frozen ? dt * 0.4 : dt
      let [name, fps, span] = c.pose ? POSE[c.pose] : ['idle', 8, Infinity]
      name ??= i ? 'cast' : 'charge'
      const over = sim.phase === 'over'
      if (over) [name, fps, span] = sim.winner === i ? ['win', 9, Infinity] : ['dizzy', 8, Infinity]
      else if (c.t > span) { c.pose = null; [name, fps] = ['idle', 8] } else if (!c.pose && p.hold) [name, fps] = ['charge', 10 + p.holdT * 12]
      const loop = ['idle', 'win', 'dizzy', 'charge', 'cast'].includes(name)
      if (loop) c.s.frame(name, Math.floor((c.pose ? c.t : clock) * fps))
      else c.s.frame(...clip(name, c.t, span, 0.05))
      const hurt = c.pose === 'hurt' || c.pose === 'lost'
      if (hurt && c.t < 0.02 && dt > 0) c.sway.push(i ? 1.6 : -1.6)
      const lean = c.sway.step(dt)
      c.s.u.rot.value = -lean
      c.s.at(c.x + lean * 1.2, c.y)
      c.s.flash(hurt ? '#ffffff' : LIGHT[i], hurt && c.t < 0.09 ? 0.8 : c.pose === 'super' ? 0.1 + 0.12 * (Math.floor(clock * 20) % 2) : 0)
      c.s.edge(LIGHT[i], p.gauge >= 100 ? 0.55 + 0.45 * Math.sin(clock * 12) : 0)
      c.mark.at(c.x, c.y)
    }
  }

  // 持續性特效以固定頻率產生，與更新率無關
  function emit(sim) {
    tick += 1
    for (const q of sim.pucks) {
      const sp = Math.hypot(q.vx, q.vy)
      const c = q.by >= 0 ? RAMP[q.by] : 'violet'
      if (q.fire > 0) {
        for (let i = 0; i < 3; i += 1) fx.dot({ x: q.x + fx.R(-0.4, 0.4), y: q.y + fx.R(-0.4, 0.4), vx: -q.vx * 0.2 + fx.R(-3, 3), vy: -q.vy * 0.2 + fx.R(-3, 3), life: fx.R(0.25, 0.6), size: 3, ramp: c, glow: 0.8 })
        if (tick % 9 === 0) fx.puff(q.x, q.y, fx.R(0.1, 0.18), 'dust', { life: 0.45 })
      } else if (sp > 9) fx.dot({ x: q.x + fx.R(-0.3, 0.3), y: q.y + fx.R(-0.3, 0.3), vx: q.vx * 0.12, vy: q.vy * 0.12, life: 0.3, size: 2, ramp: c, glow: 0.7 })
      // 冰屑
      if (sp > 4 && tick % 4 === 0) fx.dot({ x: q.x, y: q.y - 0.35, vx: fx.R(-1, 1), vy: fx.R(-1, 1), life: 0.35, size: 1.6, ramp: 'white', glow: 0.6 })
    }
    for (const p of sim.players) {
      const c = RAMP[p.id]
      if (p.hold) {
        fx.gather(p.hold.x, p.hold.y, p.holdT > SWEET[0] ? 'gold' : c, 1 + Math.min(1, p.holdT), 1 + (p.holdT > SWEET[0]))
        if (p.holdT > SWEET[0] && tick % 7 === 0) fx.bolt(p.hold.x, p.hold.y, p.hold.x + fx.R(-1.2, 1.2), p.hold.y + fx.R(-1.2, 1.2), LIGHT[p.id], { w: 2, life: 0.08 })
      } else if (p.reach > 0) fx.gather(p.x, p.y, c, 2.2, 1)
      if (p.fire) for (let i = 0; i < 2; i += 1) fx.dot({ x: p.x + fx.R(-0.9, 0.9), y: p.y + fx.R(-0.6, 0.9), vx: fx.R(-0.8, 0.8), vy: fx.R(2, 5), life: fx.R(0.3, 0.6), size: 3, ramp: c, glow: 0.8 })
      if (p.ice > 0 && tick % 3 === 0) fx.dot({ x: p.x + fx.R(-0.9, 0.9), y: p.y + fx.R(-0.9, 0.9), vx: fx.R(-0.5, 0.5), vy: fx.R(-0.8, 0.3), life: 0.6, size: 3, ramp: 'ice', glow: 0.7 })
      if (p.big > 0 && tick % 5 === 0) fx.dot({ x: p.x + fx.R(-1, 1), y: p.y + fx.R(-1, 1), vy: 1.4, life: 0.5, size: 2, ramp: 'gold', glow: 0.8 })
      if (p.dash > 0) fx.dot({ x: p.x + fx.R(-0.7, 0.7), y: p.y + fx.R(-0.7, 0.7), vx: p.vx * 0.2, vy: p.vy * 0.2, life: 0.22, size: 2, streak: 0.06, ramp: c })
    }
    // 場上的寒光與狂熱時的餘燼
    if (tick % 6 === 0) fx.dot({ x: fx.R(-12, 12), y: fx.R(-6, 7), vx: fx.R(-0.4, 0.4), vy: fx.R(0.2, 0.9) * (1 + hot * 3), sway: 2, life: fx.R(1.2, 2.8), size: 1.6, ramp: hot > 0.4 && Math.random() < 0.8 ? 'fire' : 'ice', glow: 0.8 })
    const t = torches[tick % 4]
    if (tick % 3 === 0) fx.dot({ x: t.x + fx.R(-0.2, 0.2), y: t.y + 0.4, vx: fx.R(-0.4, 0.4), vy: fx.R(1, 2.4), sway: 5, life: fx.R(0.4, 0.9), size: 1.5, ramp: 'fire', glow: 0.6 })
  }

  return {
    ready: stage.loaded(),
    event(e, sim) {
      busy = e.type === 'goal' ? sim.serve <= 0 && sim.phase !== 'over' : sim.pucks.length > 1
      on[e.type]?.(e, sim)
    },
    frame(sim, dt, alpha, real) {
      clock += dt
      const frozen = sim.freeze > 0
      const a = frozen ? 1 : alpha
      drawScene(sim, dt, frozen)
      for (const i of [0, 1]) drawMallet(sim, i, dt, a, frozen)
      drawPucks(sim, dt, a, frozen)
      drawItem(sim, dt)
      for (const q of [halo, ...mallets.flatMap((m) => [m.field, m.aim, m.aura]), ...pucks.map((v) => v.flame)]) q.u.t.value = clock
      emitT += frozen ? 0 : dt
      while (emitT > 1 / 60) { emitT -= 1 / 60; emit(sim) }
      fx.update(dt)
      // 畫面較窄時跟著球左右移動
      const lead = sim.pucks[0]
      const lim = Math.max(0, HALF_W - stage.vw / 2 / ppm)
      stage.look(lead && stage.vw / ppm < 21.5 ? Math.max(-lim, Math.min(lim, lead.x)) : 0, 1, VIEW)
      stage.render(dt, real)
    },
    resize: stage.resize,
    // 螢幕位置換算成場上座標
    at(clientX, clientY) {
      const r = canvas.getBoundingClientRect()
      return [stage.cam.x + ((clientX - r.left) / r.width - 0.5) * (stage.vw / ppm), stage.cam.y + (0.5 - (clientY - r.top) / r.height) * (stage.vh / ppm)]
    },
    reset() {
      Object.assign(stage.cam, { ft: 0, trauma: 0, flash: 0, split: 0 })
      cheer = dark = darkT = 0
      itemId = -1
      fx.update(9) // 清掉上一局留下的特效與跳字
      for (const i of [0, 1]) {
        glowGoal[i] = guardHit[i] = 0
        champs[i].pose = null
        Object.assign(mallets[i], { flash: 0, kx: 0, ky: 0, kvx: 0, kvy: 0, pop: 0, big: false })
        for (const g of mallets[i].ghosts) { g.life = 0; g.s.show(false) }
      }
      for (const v of pucks) {
        v.id = -1
        for (const q of [v.s, v.shadow, v.flame]) q.show(false)
        for (const g of v.ghosts) { g.life = 0; g.s.show(false) }
      }
    },
    dispose: stage.dispose
  }
}
