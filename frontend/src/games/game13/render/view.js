// 月夜櫻庭：把五子棋的狀態畫成像素畫面，並把事件轉成特效、鏡頭與光源。
import { keyFor, play } from '@/shared/arcade/solo'
import { createPixelStage, GLSL } from '@/shared/pixel/stage'
import { createSpriteKit } from '@/shared/pixel/sprite'
import { createPixelFx } from '@/shared/pixel/fx'
import { isTouch } from '@/shared/touch/device'
import { assetUrl } from '@/utils/assetUrl'
import { N } from '../board'
import { cellX, cellY, HOME } from '../layout'
import { bindPointer, pointer } from '../pointer'
import { RULES, SKILLS } from '../sim'
import { createDuelist } from './duelist'
import { createLabels, createTray } from './hud'
import p1 from './p1.json'
import p2 from './p2.json'

const art = (n) => assetUrl(`/assets/G13/pixel/${n}.png`)
const RAMP = ['fire', 'ice']
const LIGHT = ['#ff9a5a', '#8fe0ff']
const TINT = ['#ff5a4a', '#4aa8ff']
const PETAL = [['#ffe4ee', '#ffb8d0', '#f088b0', '#b0588c'], ['#ffd0e0', '#f79abc', '#d86a9c', '#8a4488']]
const LAMPS = [[-6.9, 4.4], [6.9, 4.4]]
const hitKey = (i) => (isTouch ? '點一下！' : keyFor(i, ['按 F 鍵', '按 . 鍵'], '按空白鍵'))
const FALL = 0.12 // 棋子落下的秒數
const X = (i) => cellX(i % N)
const Y = (i) => cellY((i / N) | 0)
const { PI } = Math

export function createView(THREE, canvas, { calm = false } = {}) {
  const stage = createPixelStage(THREE, canvas, { calm, minView: 300, maxView: 596, bloom: 0.3 })
  const kit = createSpriteKit(stage)
  const fx = createPixelFx(stage)
  const label = createLabels(stage)
  const unbind = bindPointer(canvas, stage)

  const quad = (w, h, z, uniforms, body) => {
    const extra = Object.keys(uniforms).map((k) => `uniform ${uniforms[k].value?.isVector2 ? 'vec2' : 'float'} ${k};`).join('')
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { t: { value: 0 }, a: { value: 1 }, c: { value: new THREE.Color() }, s: { value: new THREE.Vector2(w * stage.ppm, h * stage.ppm) }, ...uniforms },
      vertexShader: 'varying vec2 p; uniform vec2 s; void main(){ p = position.xy*s; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 p; uniform float t, a; uniform vec3 c; uniform vec2 s; ${extra} ${GLSL} ${body}`
    }))
    m.scale.set(w, h, 1)
    m.visible = false
    m.frustumCulled = false
    m.renderOrder = z
    stage.scene.add(m)
    return m
  }
  const colour = (m, hex) => m.material.uniforms.c.value.setStyle(hex, THREE.LinearSRGBColorSpace)

  const ground = kit.image(art('ground'), 1020, 600, { z: 0, normal: true }).at(0, 0.55)
  const board = kit.image(art('board'), 430, 356, { z: 5, normal: true })
  const men = [p1, p2].map((data, i) => createDuelist(kit, stage, kit.sheet(art(`p${i + 1}`), data), i))
  const single = (n, w, h) => ({ map: stage.texture(art(n)), normal: stage.texture(art(`${n}-n`)), w, h, anims: {} })
  const looks = [single('black', 32, 30), single('white', 32, 30)]
  const locks = { seal: single('seal', 32, 36), smash: single('crater', 32, 28) }
  const wear = (s, look) => { s.u.map.value = look.map; s.u.nmap.value = look.normal; return s }

  // 每個交點一顆棋子，越下方越後畫
  const stones = Array.from({ length: N * N }, (_, i) => ({
    s: kit.sprite(looks[0], { z: 10 + ((i / N) | 0) * 0.5 }).show(false), who: 0, h: 0, v: 0, squash: 0, wait: 0, glow: 0, fly: null
  }))
  const pins = Array.from({ length: 6 }, () => kit.sprite(locks.seal, { z: 9 }).show(false))
  const pinText = pins.map(() => label(30))
  const keyHint = [label(48), label(48)]
  const SHADE = quad(0.62, 0.4, 7, {}, 'void main(){ float d = length(p/s)*2.; if (d > a) discard; gl_FragColor = vec4(0.,0.,0.,.42); }')

  // 游標：四角框；待機的一方較小較暗
  const cursors = [0, 1].map((i) => {
    const m = quad(0.8, 0.62, 31 - i * 0.1, { gap: { value: 0 }, dim: { value: 1 } }, `
      void main(){ vec2 h = floor(vec2(13., 10.) + gap); vec2 d = abs(p); if (d.x > h.x || d.y > h.y) discard; bool rim = d.x > h.x - 3. || d.y > h.y - 3.; bool corner = d.x > h.x - 7. && d.y > h.y - 6.;
        if (!rim || !corner) discard; bool ink = d.x > h.x - 1. || d.y > h.y - 1.; vec3 k = ink ? vec3(.07,.03,.12) : mix(c, vec3(1.), .25); gl_FragColor = vec4(mix(vec3(.1,.06,.16), k, dim), 1.); }`)
    colour(m, TINT[i])
    return { m, x: 0, y: 0, set: false }
  })
  const ghost = kit.sprite(looks[0], { z: 30 }).show(false)
  const held = SKILLS.map((s) => kit.image(art(`icon_${s.id}`), 40, 40, { z: 33 }).show(false))
  // 預判：一隻眼睛
  const eyes = [0, 1].map((i) => {
    const m = quad(0.7, 0.5, 29, {}, `
      void main(){ float open = a; float e = abs(p.y) - 6.5*open*(1. - p.x*p.x/144.); if (e > 1.) discard; float r = length(p*vec2(1., 1.)); vec3 k = e > -1. ? vec3(.07,.03,.12) : r < 1.8 ? vec3(.07,.03,.12) : r < 4.4 ? c : vec3(1.,.97,.9); gl_FragColor = vec4(k, 1.); }`)
    colour(m, TINT[i])
    return m
  })
  // 光彈本體，與「圈縮到底時按下」的提示圈（光彈和搶先手共用）
  const orb = quad(1.3, 1.3, 42, { k: { value: 10 } }, `
    void main(){ float d = length(p); float w = k + 1.5*sin(atan(p.y, p.x)*5. + t*24.); if (d > w) discard; vec3 q = d < w*.42 ? vec3(1.) : d < w*.74 ? mix(c, vec3(1.), .5) : c; gl_FragColor = vec4(q, 1.); }`)
  const cue = quad(4.4, 4.4, 41, { k: { value: 40 }, goal: { value: 15 }, sq: { value: 1 } }, `
    void main(){ vec2 q = vec2(p.x, p.y/sq); float d = length(q); bool aim = abs(d - goal) < 1.2 && mod(floor(atan(q.y, q.x)*5.1), 2.) < 1.; bool ring = abs(d - k) < 1.8; bool rim = abs(d - k) < 3.2; if (!aim && !rim) discard; gl_FragColor = vec4(ring ? mix(c, vec3(1.), .35) : aim ? vec3(1.) : vec3(.07,.03,.12), 1.); }`)
  const token = kit.sprite(looks[0], { z: 43 }).show(false)
  // 差一手就成五的點
  const alerts = Array.from({ length: 12 }, () => quad(0.6, 0.5, 9.5, {}, `
    void main(){ float d = abs(p.x)/11. + abs(p.y)/8.; float w = fract(t*1.4); bool core = d < .36; bool ring = abs(d - w) < .13; if (d > 1. || (!core && !ring)) discard; float k = core ? .95 : (1. - w); gl_FragColor = vec4(mix(c, vec3(1.), core ? .35 : 0.)*k, k); }`))
  const pointers = [0, 1].map((i) => {
    const m = quad(0.6, 0.5, 40, {}, 'void main(){ float d = abs(p.x)*.8 + p.y*-1.; float y = p.y + 8.; float w = y*.72; if (y < 0. || y > 14. || abs(p.x) > w) discard; bool ink = y > 12. || abs(p.x) > w - 2. || y < 2.5; gl_FragColor = vec4(ink ? vec3(.07,.03,.12) : c, 1.); }')
    colour(m, TINT[i])
    return m
  })
  // 成五與必殺時壓暗棋盤以外的場景
  const dark = quad(40, 24, 8.5, {}, 'void main(){ float v = floor(a*.62*20. + .5)/20.; gl_FragColor = vec4(vec3(.03,.01,.09)*v, v); }')
  const tray = createTray(kit, quad, colour, label, art)

  let clock = 0
  let emitT = 0
  let bump = 0
  let bumpV = 0
  let wind = 0
  let lit = 0
  let tense = 0
  let shot = 0
  let who = [0, 0]
  let back = null // 被彈開的光彈

  const chest = (id) => [men[id].x + (id ? -0.25 : 0.25), HOME.y + 1.15]
  // 光彈沿弧線飛向對手；還沒放出去時停在棋子上方抖動
  function volleyAt(v, t) {
    const x = X(v.i)
    const y = Y(v.i) + 0.55
    const k = v.at < 0 ? 0 : Math.min(1, (t - v.at) / RULES.fly)
    const [fx1, fy1] = chest(1 - v.by)
    return [x + (fx1 - x) * k, y + (fy1 - y) * k + Math.sin(k * PI) * 1.1, k]
  }

  const near = (i, reach, power) => {
    for (let k = 0; k < stones.length; k += 1) {
      const o = stones[k]
      if (!o.who || k === i || o.fly) continue
      const d = Math.hypot((k % N) - (i % N), ((k / N) | 0) - ((i / N) | 0))
      if (d < reach) { o.wait = d * 0.028; o.kick = power * (1 - d / reach) }
    }
  }

  function land(o, i) {
    const x = X(i)
    const y = Y(i)
    const c = RAMP[o.who - 1]
    const k = o.chain
    o.squash = 1
    bumpV -= 0.5 + k * 0.22
    fx.ring(x, y, 0.7 + k * 0.22, c, { life: 0.26 + k * 0.03, thick: 2 + k * 0.6, squash: 0.7 })
    fx.glow(x, y + 0.1, 1 + k * 0.35, c, { life: 0.24 + k * 0.04, power: 0.45 + k * 0.08, light: 0.6 + k * 0.15 })
    fx.sparks(x, y + 0.05, 5 + k * 4, c, { angle: PI / 2, spread: 1.3, speed: 4 + k * 1.6, life: 0.3, g: 16 })
    fx.dust(x, y - 0.05, 4, 0.45, 'gold')
    if (k > 2) { fx.star(x, y + 0.1, 0.5 + k * 0.22, c, { n: 10, life: 0.24 }); near(i, k + 1, 0.8 + k * 0.45); stage.shake(0.06 + (k - 2) * 0.12) } else near(i, 2, 0.9)
  }

  function burst(i, whoId) {
    const x = X(i)
    const y = Y(i) + 0.1
    const ramp = whoId ? 'white' : 'violet'
    for (let n = 0; n < 22; n += 1) fx.dot({ x, y, vx: fx.R(-7, 7), vy: fx.R(0, 9), g: 24, life: fx.R(0.35, 0.8), size: fx.R(2, 5) | 0, ramp, glow: 0, ground: y - fx.R(0, 0.7) })
  }

  const api = {
    stage,
    ready: stage.loaded(),
    resize: stage.resize,
    reset(sim) {
      stones.forEach((o, i) => {
        o.fly = null; o.glow = 0
        // 比賽中畫面重建時，把盤上的棋子擺回去
        o.who = sim?.board[i] ?? 0
        if (o.who) { Object.assign(o, { h: 0, v: 0, t: 0, drop: false, chain: 0, squash: 0, wait: 0, kick: 0, slide: 0 }); wear(o.s, looks[o.who - 1]); o.s.edge('#ffffff', 0) }
        o.s.show(!!o.who)
      })
      men.forEach((m) => m.reset())
      who = [0, 0]
      lit = shot = 0
      back = null
    },
    event(e, sim) {
      const m = men[e.id]
      const c = RAMP[e.id]
      const x = e.i >= 0 ? X(e.i) : 0
      const y = e.i >= 0 ? Y(e.i) : 0
      switch (e.type) {
        case 'turn': who = [0, 0]; break
        case 'place': {
          const o = stones[e.i]
          Object.assign(o, { who: e.id + 1, h: 2.6, v: 0, t: 0, drop: true, chain: e.chain, squash: 0, wait: 0, kick: 0, glow: 0, slide: 0, fly: null })
          wear(o.s, looks[e.id]).show(true)
          o.s.edge('#ffffff', 0)
          m.play('cast')
          break
        }
        case 'threat': {
          const a = e.cells[0]
          const b = e.cells[e.cells.length - 1]
          for (const k of e.cells) { stones[k].glow = 1; fx.glow(X(k), Y(k) + 0.1, 1.1, c, { life: 0.5, power: 0.4, light: 0.5, delay: FALL }) }
          if (!e.double) fx.bolt(X(a), Y(a) + 0.12, X(b), Y(b) + 0.12, LIGHT[e.id], { w: 3, life: 0.3 })
          fx.text(e.name, x, y + 0.75, { size: e.double ? 30 : e.n > 3 ? 24 : 18, vy: 2.4, g: 2.4, life: e.double ? 1.3 : 1, top: '#ffffff', bottom: e.id ? '#5fc8ff' : '#ff7a3a' })
          if (e.n > 3 || e.double) {
            stage.split(e.double ? 3 : 1.5)
            stage.shake(e.double ? 0.4 : 0.22)
            fx.ring(x, y, e.double ? 4 : 2.6, c, { life: 0.45, thick: 6, squash: 0.7 })
            fx.sparks(x, y, 20, c, { speed: 11, life: 0.45 })
            wind = Math.max(wind, 1)
          }
          if (e.double) { stage.flash(0.35, LIGHT[e.id]); stage.focus(x * 0.6, y * 0.6 + 0.4, 0.5, 0.86) }
          break
        }
        case 'launch':
          m.play('skill')
          fx.ring(x, y + 0.5, 1.1, c, { life: 0.22, thick: 5 })
          fx.sparks(x, y + 0.5, 12, c, { speed: 9, life: 0.3 })
          break
        case 'early': fx.text('太早！', m.x, HOME.y + 2.9, { size: 20, vy: 1.4, g: 1, life: 0.8, top: '#ffffff', bottom: '#a08bae' }); break
        case 'parry': {
          const [cx, cy] = chest(e.id)
          const foe = men[1 - e.id]
          const dir = e.id ? -1 : 1
          m.play('cast')
          fx.slash(cx + dir * 0.2, cy, { from: -80, to: 80, r: 1.5, width: 0.55, ramp: 'gold', facing: dir, life: 0.26 })
          fx.star(cx + dir * 0.4, cy, 1.7, 'gold', { n: 14, life: 0.28 })
          fx.ring(cx, cy, 2.6, 'white', { life: 0.35, thick: 6 })
          fx.sparks(cx, cy, 34, 'gold', { angle: dir > 0 ? 0 : PI, spread: 1, speed: 15, life: 0.45 })
          fx.text('彈開！', m.x, HOME.y + 3, { size: 28, vy: 1.8, g: 1.6, life: 1, top: '#ffffff', bottom: '#ffd45a' })
          back = { t: 0, x: cx, y: cy, to: foe, id: 1 - e.id }
          stage.shake(0.28)
          stage.split(2)
          break
        }
        case 'hit': {
          const [cx, cy] = chest(e.id)
          const r = RAMP[1 - e.id]
          const big = e.big ? 1.5 : 1
          const dir = e.id ? 1 : -1
          m.hit(0.7 * big)
          fx.star(cx, cy, 1.6 * big, r, { n: 14, life: 0.32 })
          fx.ring(cx, cy, 2.4 * big, r, { life: 0.4, thick: 7 })
          fx.ring(m.x, HOME.y, 1.8 * big, 'white', { life: 0.4, thick: 4, squash: 0.4 })
          fx.glow(cx, cy, 2.6 * big, r, { life: 0.4, power: 0.8, light: 1.4 })
          fx.sparks(cx, cy, 26 * big, r, { angle: dir > 0 ? 0.4 : PI - 0.4, spread: 0.9, speed: 14, life: 0.5, size: 3 })
          for (let n = 0; n < 5; n += 1) fx.puff(m.x + fx.R(-0.6, 0.6), HOME.y + fx.R(0, 0.3), fx.R(0.15, 0.32), 'dust', { vx: dir * fx.R(0.5, 2.5) })
          fx.text(`時間 -${e.slow}`, m.x, HOME.y + 2.9, { size: e.big ? 24 : 19, vy: 1.6, g: 1.4, life: 1.2, top: '#ffffff', bottom: '#ff5a3a' })
          stage.shake(0.3 * big)
          stage.split(1.5 * big)
          if (e.big) stage.flash(0.25, LIGHT[1 - e.id])
          break
        }
        case 'tossPress': {
          fx.ring(m.x, HOME.y + 1, 1.3, c, { life: 0.3, thick: 4 })
          m.play('cast')
          break
        }
        case 'toss': {
          const cx = 0
          fx.star(cx, 0.1, 2, c, { n: 16, life: 0.35 })
          fx.ring(cx, 0, 3.4, c, { life: 0.45, thick: 7, squash: 0.7 })
          fx.sparks(cx, 0.1, 30, c, { speed: 12, life: 0.5 })
          e.err.forEach((v, i) => {
            const t = v === null ? '沒按' : Math.abs(v) < 0.02 ? '完美！' : `${v < 0 ? '早' : '晚'} ${Math.abs(v).toFixed(2)}`
            fx.text(t, men[i].x * 0.97, HOME.y + 2.9, { size: 15, vy: 0.9, g: 0.6, life: 1.3, top: '#ffffff', bottom: i === e.id ? '#ffd45a' : '#a08bae' })
          })
          fx.text(play.solo ? (e.id ? '電腦先下' : '你先下') : e.id ? '玩家 2 先下' : '玩家 1 先下', 0, 1.3, { size: 28, vy: 1.2, g: 1, life: 1.3, top: '#ffffff', bottom: e.id ? '#5fc8ff' : '#ff7a3a' })
          m.play('taunt')
          bumpV -= 1.6
          stage.shake(0.25)
          break
        }
        case 'push': {
          const o = stones[e.i]
          const p = stones[e.to]
          const dir = Math.sign(e.to - e.i)
          m.play('skill')
          Object.assign(p, { who: o.who, h: 0, v: 0, drop: false, squash: 0, kick: 0, glow: 0.5, fly: null, slide: -dir * (X(1) - X(0)) })
          wear(p.s, looks[o.who - 1]).show(true)
          o.who = 0
          o.s.show(false)
          fx.slash(x - dir * 0.25, y + 0.1, { from: -70, to: 70, r: 1.1, width: 0.45, ramp: 'ice', facing: dir, life: 0.24, squash: 0.8 })
          fx.sparks(x, y + 0.1, 22, 'white', { angle: dir > 0 ? 0 : PI, spread: 0.45, speed: 13, life: 0.35 })
          for (let n = 0; n < 5; n += 1) fx.puff(x - dir * n * 0.1, y + fx.R(-0.1, 0.15), fx.R(0.12, 0.24), 'dust', { delay: n * 0.02, vx: -dir })
          fx.text('推！', x, y + 0.9, { size: 24, vy: 2, g: 2, life: 0.9, top: '#ffffff', bottom: '#5fe0d0' })
          near(e.to, 3, 1)
          stage.shake(0.22)
          break
        }
        case 'block':
          fx.text(e.strong ? '擋下！' : '化解', x, y + 1.35, { size: e.strong ? 20 : 15, vy: 2, g: 2, life: 0.9, top: '#ffffff', bottom: '#ffd45a' })
          fx.sparks(x, y + 0.1, e.strong ? 22 : 10, 'gold', { speed: e.strong ? 12 : 7, life: 0.35 })
          if (e.strong) { fx.star(x, y + 0.1, 1.5, 'gold', { n: 14, life: 0.26 }); stage.shake(0.2) }
          break
        case 'read': {
          const foe = men[1 - e.id]
          fx.text('看穿！', x, y + 1.9, { size: 26, vy: 2, g: 2, life: 1.1, top: '#ffffff', bottom: '#d9a0ff' })
          fx.ring(x, y, 2.4, 'violet', { thick: 6, squash: 0.7 })
          fx.star(x, y + 0.1, 1.7, 'violet', { n: 12 })
          foe.hit(0.4)
          // 靈力從對手身上飛向看穿的人
          for (let n = 0; n < 16; n += 1) { const t = fx.R(0.45, 0.7); fx.dot({ x: foe.x, y: foe.y + fx.R(0.6, 1.8), vx: (m.x - foe.x) / t, vy: fx.R(-1, 3), g: 4, life: t, size: 3, streak: 0.02, ramp: 'violet', glow: 0.6 }) }
          m.play('taunt')
          break
        }
        case 'mark': fx.ring(x, y, 0.8, c, { life: 0.3, squash: 0.7, thick: 2 }); who[e.id] = 0; break
        case 'rush':
          m.play('taunt')
          fx.text('快點！', m.x, m.y + 3, { size: 22, vy: 1.4, g: 1, life: 1.1, bottom: '#ffb02a' })
          fx.ring(men[1 - e.id].x, HOME.y + 1, 2.4, 'gold', { life: 0.5, thick: 5 })
          fx.star(men[1 - e.id].x, HOME.y + 2.4, 1, 'gold', { n: 8 })
          stage.shake(0.15)
          break
        case 'timeout': fx.text('時間到', men[e.id].x, HOME.y + 3, { size: 20, vy: 1, g: 1, life: 1.2, top: '#ffe0d0', bottom: '#ff5a3a' }); men[e.id].hit(0.4); break
        case 'seal':
          m.play('skill')
          fx.star(x, y + 0.2, 1.6, 'violet', { n: 12, life: 0.35 })
          fx.ring(x, y, 1.8, 'violet', { life: 0.45, squash: 0.7, thick: 5 })
          fx.glow(x, y + 0.2, 2.4, 'violet', { life: 0.6, light: 1.2 })
          fx.sparks(x, y, 24, 'violet', { angle: PI / 2, spread: 0.7, speed: 9, life: 0.6, g: 3 })
          stage.shake(0.15)
          break
        case 'smash': {
          m.play('skill')
          const o = stones[e.i]
          burst(e.i, o.who - 1)
          o.who = 0
          o.s.show(false)
          for (let n = 0; n < 5; n += 1) fx.bolt(x + fx.R(-1.2, 1.2), 6.5, x, y, n % 2 ? '#fff6c8' : LIGHT[e.id], { w: 3, life: 0.3 })
          fx.star(x, y + 0.1, 2.2, 'gold', { n: 16, life: 0.34 })
          fx.ring(x, y, 3, c, { life: 0.45, thick: 8, squash: 0.7 })
          fx.crack(x, y, 2.2, 'fire', 0.8)
          fx.glow(x, y, 4, 'gold', { life: 0.45, power: 1, light: 1.5 })
          fx.sparks(x, y, 34, 'gold', { speed: 14, life: 0.5 })
          fx.text('破！', x, y + 1.2, { size: 30, vy: 2, g: 2, life: 1, bottom: '#ff5a3a' })
          near(e.i, 6, 2.4)
          bumpV -= 2.4
          stage.shake(0.6)
          stage.split(3)
          stage.flash(0.4, '#ffe6b0')
          break
        }
        case 'unlock': fx.ring(x, y, 0.8, e.kind === 'seal' ? 'violet' : 'dust', { life: 0.35, squash: 0.7 }); fx.sparks(x, y, 10, e.kind === 'seal' ? 'violet' : 'dust', { angle: PI / 2, spread: 1, speed: 5 }); break
        case 'undo': {
          const o = stones[e.i]
          o.fly = { vx: (e.id ? 1 : -1) * 4, vy: 7, spin: 6 }
          o.who = 0
          fx.ring(x, y, 1, 'white', { life: 0.3, squash: 0.7 })
          fx.text('悔棋', x, y + 0.7, { size: 18, vy: 2, g: 2, top: '#ffffff', bottom: '#c8b8d8' })
          break
        }
        case 'gaugeFull': fx.ring(men[e.id].x, HOME.y + 1, 2, 'gold', { life: 0.5 }); fx.sparks(men[e.id].x, HOME.y + 0.6, 24, 'gold', { angle: PI / 2, spread: 1, speed: 8, life: 0.6, g: 5 }); break
        case 'five': lit = shot = 0; stage.shake(0.35); stage.split(2.5); stage.flash(0.3, LIGHT[e.id]); break
        case 'strike': {
          const f = men[1 - e.id]
          const fy = f.y + 1.1
          f.hit(1)
          fx.star(f.x, fy, e.last ? 4 : 2.8, c, { n: 18, life: 0.45 })
          fx.ring(f.x, fy, e.last ? 7 : 4.6, c, { thick: 9, life: 0.55 })
          fx.ring(f.x, HOME.y, 3.4, 'white', { thick: 6, life: 0.5, squash: 0.4 })
          fx.glow(f.x, fy, 6, c, { life: 0.6, power: 1, light: 1.7 })
          fx.sparks(f.x, fy, e.last ? 80 : 46, c, { speed: 18, life: 0.8, size: 3 })
          for (let n = 0; n < 10; n += 1) fx.puff(f.x + fx.R(-1, 1), HOME.y + fx.R(0, 0.6), fx.R(0.2, 0.45), 'dust', { delay: fx.R(0, 0.1), vx: fx.R(-2, 2) })
          stage.flash(e.last ? 0.8 : 0.5, e.last ? '#ffffff' : LIGHT[e.id])
          stage.shake(e.last ? 1 : 0.7)
          stage.split(4)
          if (e.last) stage.focus(f.x * 0.75, fy, 0.7, 0.72)
          wind = 2
          men[e.id].play('win')
          break
        }
        case 'clear':
          wind = 3
          stones.forEach((o, i) => {
            if (!o.who) return
            const d = Math.hypot(X(i), Y(i)) + 0.3
            o.who = 0
            o.fly = { vx: (X(i) / d) * fx.R(3, 7) + fx.R(3, 7), vy: fx.R(5, 11), spin: fx.R(-9, 9) }
          })
          fx.ring(0, 0, 7, 'white', { life: 0.6, thick: 6, squash: 0.7 })
          stage.shake(0.25)
          break
        case 'deny':
          if (e.why) fx.text(e.why, x, y + 0.8, { size: 15, vy: 1.4, g: 1.2, life: 0.8, top: '#ffffff', bottom: '#ff9a8a' })
          fx.ring(x, y, 0.5, 'dust', { life: 0.2, squash: 0.7, thick: 2 }); break
        default:
      }
      if (e.type === 'over' && sim.winner >= 0) wind = 3
    },
    frame(sim, dt, alpha, real) {
      const frozen = sim.freeze > 0
      const step = frozen ? dt * 0.25 : dt
      clock += dt
      const over = sim.phase === 'over'
      const turn = sim.mode === 'turn' && sim.phase !== 'over'
      const live = turn && sim.phase === 'fight'
      const volley = sim.mode === 'volley' ? sim.volley : null
      const toss = sim.mode === 'toss' && sim.phase === 'fight' ? sim.toss : null
      pointer.turn = volley ? 1 - volley.by : toss ? 0 : sim.turn
      pointer.free = !!(volley || toss)
      pointer.toss = !!toss

      // 棋盤受力後的彈簧
      const g = Math.min(dt, 0.033)
      bumpV += (-bump * 900 - bumpV * 26) * g
      bump += bumpV * g
      const by = Math.max(-0.12, Math.min(0.12, bump))
      board.at(0, -0.35 + by)

      men.forEach((m, i) => m.update(step, {
        active: sim.turn === i || sim.mode !== 'turn', over, brace: volley && volley.by !== i,
        rest: over || (sim.mode === 'strike' && sim.t > 1.5) ? (sim.roundWinner === i ? 'win' : sim.roundWinner < 0 ? 'idle' : 'lose') : sim.turn === i && live ? 'think' : 'idle'
      }))

      // 棋子
      SHADE.visible = false
      stones.forEach((o, i) => {
        if (o.fly) {
          const f = o.fly
          f.x = (f.x ?? X(i)) + f.vx * step
          f.y = (f.y ?? Y(i)) + f.vy * step
          f.vy -= 26 * step
          o.s.at(f.x, f.y).u.rot.value += f.spin * step
          if (f.y < -7) { o.fly = null; o.s.show(false); o.s.u.rot.value = 0 }
          return
        }
        if (!o.who) return
        if (o.drop) {
          o.t += dt
          const k = Math.min(1, o.t / FALL)
          o.h = 2.6 * (1 - k * k)
          SHADE.visible = true
          SHADE.position.set(X(i), Y(i) - 0.03 + by, 0)
          SHADE.material.uniforms.a.value = 0.3 + k * 0.7
          if (k >= 1) { o.drop = false; o.h = 0; o.v = 0; land(o, i) }
        } else {
          if (o.kick) { o.wait -= dt; if (o.wait <= 0) { o.v = o.kick * 1.5; o.kick = 0 } }
          if (o.h > 0 || o.v > 0) { o.v -= 32 * step; o.h = Math.max(0, o.h + o.v * step); if (!o.h) { o.v = 0; o.squash = Math.max(o.squash, 0.4) } }
        }
        o.squash = Math.max(0, o.squash - step * 8)
        o.glow = Math.max(0, o.glow - dt * 1.3)
        o.slide = (o.slide ?? 0) * Math.exp(-step * 16)
        const s = o.s.at(X(i) + o.slide, Y(i) + by + o.h)
        s.u.scale.value.set(1 + o.squash * 0.18, 1 - o.squash * 0.28)
        s.u.rot.value = 0
        const last = sim.last === i && sim.mode !== 'strike'
        s.flash(LIGHT[o.who - 1], Math.max(o.glow * 0.2, o.drop ? 0.3 : 0))
        s.edge(o.glow > 0 ? LIGHT[o.who - 1] : '#ffd45a', o.glow > 0 ? 1 : last ? 0.75 + 0.25 * Math.sin(clock * 6) : 0)
      })

      // 光彈
      keyHint.forEach((l) => l.hide())
      orb.visible = cue.visible = false
      const paint = (m, hex, k) => { m.visible = true; colour(m, hex); m.material.uniforms.t.value = clock; m.material.uniforms.k.value = k }
      if (volley && sim.t > FALL) {
        const v = volley
        const [x, y, k] = volleyAt(v, sim.t)
        const wait = v.at < 0
        paint(orb, LIGHT[v.by], (v.big ? 19 : 14) * Math.min(1, (sim.t - FALL) * 9))
        orb.position.set(x + (wait ? fx.R(-0.04, 0.04) : 0), y, 0)
        stage.light(x, y, LIGHT[v.by], 2.4, 0.7)
        if (!frozen) for (let n = 0; n < 3; n += 1) wait ? fx.gather(x, y, RAMP[v.by], 1.1, 1) : fx.dot({ x: x + fx.R(-0.15, 0.15), y: y + fx.R(-0.15, 0.15), vx: fx.R(-1, 1), vy: fx.R(-1, 1), life: fx.R(0.15, 0.35), size: 4 - n, ramp: RAMP[v.by], glow: 0.5 })
        if (!v.tried) {
          const [cx, cy] = chest(1 - v.by)
          paint(cue, TINT[1 - v.by], 20 + (1 - k) * 52)
          cue.material.uniforms.goal.value = 20
          cue.material.uniforms.sq.value = 1
          cue.position.set(cx, cy, 0)
          if (hitKey(1 - v.by)) keyHint[1 - v.by].set(hitKey(1 - v.by), cx, cy + 1, { size: 14, color: '#ffe27a' })
        }
      }
      if (back) {
        back.t += step / 0.32
        const k = back.t
        const x = back.x + (back.to.x - back.x) * k
        const y = back.y + (HOME.y + 1.15 - back.y) * k + Math.sin(k * PI) * 0.8
        paint(orb, '#ffe27a', 9)
        orb.position.set(x, y, 0)
        fx.dot({ x, y, vx: fx.R(-1, 1), vy: fx.R(-1, 1), life: 0.25, size: 3, ramp: 'gold', glow: 0.5 })
        if (k >= 1) { back.to.hit(0.35); fx.star(x, y, 1.1, 'gold', { n: 10, life: 0.25 }); fx.sparks(x, y, 16, 'gold', { speed: 10, life: 0.35 }); back = null }
      }

      // 搶先手：棋子拋到空中再落回天元
      token.show(!!toss && toss.winner < 0)
      if (toss && toss.winner < 0) {
        const left = toss.at - sim.t
        const k = Math.max(0, Math.min(1, left / toss.at))
        const h = 4 * 3.4 * k * (1 - k)
        wear(token, looks[Math.floor(clock * 7) % 2]).at(0, by + 0.05 + h)
        token.u.rot.value = left > 0 ? k * PI * 6 : 0
        SHADE.visible = true
        SHADE.position.set(0, by - 0.03, 0)
        SHADE.material.uniforms.a.value = 1 - 0.7 * (h / 3.4)
        paint(cue, '#ffd45a', 15 + Math.min(70, Math.max(0, left) * 62))
        cue.material.uniforms.goal.value = 15
        cue.material.uniforms.sq.value = 0.72
        cue.position.set(0, by, 0)
        stage.light(0, 0.2, '#ffd45a', 2.4, 0.4)
        ;[0, 1].forEach((i) => { if (toss.err[i] === null && hitKey(i)) keyHint[i].set(hitKey(i), men[i].x, HOME.y + 2.7 + Math.round(Math.abs(Math.sin(clock * 5)) * 4) / 40, { size: 20, color: '#ffe27a' }) })
      }

      // 五連：依序點亮，再化成光彈打向輸家
      if (sim.mode === 'strike' && sim.line) {
        const w = sim.roundWinner
        const c = RAMP[w]
        const want = Math.min(sim.line.length, Math.floor((sim.t - 0.15) / 0.16) + 1)
        while (lit < want) {
          const i = sim.line[lit]
          lit += 1
          stones[i].kick = 2.2
          stones[i].wait = 0
          fx.star(X(i), Y(i) + 0.1, 1 + lit * 0.18, c, { n: 12, life: 0.35 })
          fx.ring(X(i), Y(i), 1.6, c, { squash: 0.7, thick: 5 })
          fx.sparks(X(i), Y(i), 14, c, { angle: PI / 2, spread: 0.8, speed: 10, life: 0.5 })
          stage.shake(0.14)
        }
        for (let k = 0; k < lit; k += 1) { const i = sim.line[k]; stones[i].glow = 0.6; stage.light(X(i), Y(i) + 0.2, LIGHT[w], 1.5, 0.3) }
        const f = men[1 - w]
        if (!shot && sim.t > 1.12) {
          shot = 1
          men[w].play('skill')
          for (const i of sim.line) for (let n = 0; n < 9; n += 1) {
            const t = 0.36
            const x0 = X(i) + fx.R(-0.15, 0.15)
            const y0 = Y(i) + 0.1
            const up = fx.R(2, 5)
            fx.dot({ x: x0, y: y0, vx: (f.x - x0) / t, vy: (HOME.y + 1.1 - y0) / t + up, g: (2 * up) / t, life: t + n * 0.01, size: 5 - (n >> 1), streak: 0.03, ramp: c, glow: 0.5 })
          }
          stage.shake(0.3)
        }
      }

      // 封印與坑洞
      const list = [...sim.locks]
      pins.forEach((s, k) => {
        const l = list[k]
        s.show(!!l)
        if (!l) { pinText[k].hide(); return }
        const [i, { kind, left }] = l
        const look = locks[kind]
        wear(s, look)
        s.u.atlas.value.set(look.w, look.h)
        s.u.rect.value.set(0, 0, look.w, look.h)
        s.u.origin.value.set(-look.w / 2, look.h / 2)
        s.at(X(i), Y(i) + by + (kind === 'seal' ? 0.12 + Math.round(Math.sin(clock * 3 + i) * 1.2) / 40 : 0))
        pinText[k].set(String(left), X(i) + 0.27, Y(i) + 0.3 + by, { size: 11, color: kind === 'seal' ? '#e8c0ff' : '#ffb070' })
      })

      // 游標與預覽
      sim.players.forEach((p, i) => {
        const cur = cursors[i]
        const tx = cellX(p.c)
        const ty = cellY(p.r)
        if (!cur.set) { cur.x = tx; cur.y = ty; cur.set = true }
        const k = 1 - Math.exp(-dt * 38)
        cur.x += (tx - cur.x) * k
        cur.y += (ty - cur.y) * k
        const mine = sim.turn === i
        cur.m.visible = live
        cur.m.position.set(stage.snap(cur.x), stage.snap(cur.y + by), 0)
        cur.m.renderOrder = mine ? 32 : 31
        const u = cur.m.material.uniforms
        u.gap.value = mine ? 1 + Math.round(Math.sin(clock * 7)) : -2
        u.dim.value = mine ? 1 : 0.6
        colour(cur.m, mine && p.skill >= 0 ? (['#c07aff', '#5fe0d0', '#ffd45a'][p.skill]) : TINT[i])
        const eye = eyes[i]
        eye.visible = p.mark >= 0 && live
        if (eye.visible) {
          who[i] = Math.min(1, who[i] + dt * 3)
          const blink = Math.sin(clock * 1.7) > 0.985 ? 0.15 : 1
          eye.position.set(X(p.mark), Y(p.mark) + by, 0)
          eye.material.uniforms.a.value = Math.max(0.15, who[i] * blink)
        }
      })
      const me = sim.players[sim.turn]
      const at = me.r * N + me.c
      const cur = cursors[sim.turn]
      ghost.show(live && me.skill < 0 && !sim.board[at] && !sim.locks.has(at))
      if (ghost.mesh.visible) {
        wear(ghost, looks[sim.turn]).at(cur.x, cur.y + by + 0.06 + Math.round(Math.sin(clock * 5)) / 40)
        ghost.u.alpha.value = 0.62
      }
      held[1].u.flip.value = sim.turn ? -1 : 1
      held.forEach((s, k) => s.show(live && me.skill === k).at(cur.x + 0.1, cur.y + 0.62 + Math.round(Math.sin(clock * 6) * 2) / 40))

      let n = 0
      sim.danger.forEach((cells, id) => cells.forEach((i) => {
        const a = alerts[n]
        if (!a || !live) return
        n += 1
        a.visible = true
        a.position.set(X(i), Y(i) + by, 0)
        a.material.uniforms.t.value = clock
        colour(a, TINT[id])
      }))
      for (; n < alerts.length; n += 1) alerts[n].visible = false

      pointers.forEach((m, i) => {
        m.visible = live && sim.turn === i
        m.position.set((i ? 1 : -1) * HOME.x, HOME.y + 3 + Math.round(Math.abs(Math.sin(clock * 4)) * 5) / 40, 0)
      })
      tray(sim, clock)

      // 光線：燈籠搖曳；快被連成五時整個庭院變暗
      const hot = live && (sim.danger[0].length || sim.danger[1].length) ? 1 : 0
      tense += (hot - tense) * Math.min(1, dt * 4)
      stage.uniforms.ambient.value.setRGB(0.97 - tense * 0.16, 0.95 - tense * 0.2, 1 - tense * 0.1)
      const du = dark.material.uniforms
      du.a.value += ((sim.mode === 'strike' && sim.t < 1.9 ? 1 : tense * 0.35) - du.a.value) * Math.min(1, dt * 6)
      dark.visible = du.a.value > 0.03
      dark.renderOrder = 4
      dark.position.set(stage.cam.x, stage.cam.y, 0)
      LAMPS.forEach(([x, y], i) => stage.light(x, y, '#ffb060', 3, 0.34 + 0.06 * Math.sin(clock * 9 + i * 2) + 0.04 * Math.sin(clock * 23 + i)))
      if (live) stage.light((sim.turn ? 1 : -1) * HOME.x, HOME.y + 0.6, LIGHT[sim.turn], 2.6, 0.34 + 0.08 * Math.sin(clock * 4))
      ground.show(true)

      // 飄落的花瓣：固定頻率產生
      wind = Math.max(0, wind - dt * 0.9)
      emitT += dt
      while (emitT > 1 / 30) {
        emitT -= 1 / 30
        if (Math.random() < 0.22 + wind * 0.8) fx.dot({ x: fx.R(-11, 8), y: 6, vx: fx.R(0.5, 1.4) + wind * 6, vy: fx.R(-1.5, -0.8), sway: 5, life: wind > 0.5 ? 2.4 : 7, size: fx.R(2, 4) | 0, glow: 0, ramp: fx.pick(PETAL) })
        if (live && me.gauge >= 100) fx.dot({ x: men[sim.turn].x + fx.R(-0.7, 0.7), y: HOME.y + fx.R(0, 0.5), vy: fx.R(1.5, 3.5), life: 0.5, size: 2, ramp: 'gold', glow: 0.6 })
        if (live && me.skill >= 0) fx.gather(...men[sim.turn].hand(), ['violet', 'ice', 'gold'][me.skill], 1, 1)
        if (over && sim.winner >= 0 && Math.random() < 0.5) fx.dot({ x: men[sim.winner].x + fx.R(-1.8, 1.8), y: HOME.y + 4, vy: -2, sway: 8, life: 1.8, size: 3, glow: 0, ramp: ['#ffe27a', '#ffb02a', TINT[sim.winner], '#8a4488'] })
      }

      // 鏡頭：平常固定看整個棋盤；直立小螢幕改為跟著游標左右移動
      const asp = stage.vw / stage.vh
      const view = Math.max(392, Math.min(590, 696 / asp))
      const half = (view * asp) / 80
      const side = Math.max(0, 5.2 - half)
      const winX = over && sim.winner >= 0 && half > 6 ? men[sim.winner].x * 0.16 : 0
      stage.look(side ? Math.max(-side, Math.min(side, cur.x)) : winX, 0.55, view, 5)
      fx.update(dt)
      stage.render(dt, real)
    },
    dispose() { unbind(); stage.dispose() }
  }
  return api
}
