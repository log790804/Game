// 把模擬狀態畫成像素畫面，並把事件轉成特效、鏡頭與光源。
import { isTouch } from '@/shared/touch/device'
import { createPixelStage, GLSL } from '@/shared/pixel/stage'
import { createSpriteKit } from '@/shared/pixel/sprite'
import { createPixelFx } from '@/shared/pixel/fx'
import { assetUrl } from '@/utils/assetUrl'
import { createFlair } from '../../game20/render/flair'
import { createFighter } from './fighter'
import { createWorld } from './world'
import { MOVES, SUPER } from '../sim'

const RAMP = ['fire', 'ice']
const LIGHT = ['#ffb070', '#8fe9ff']
const TINT = ['#ff4a5a', '#3f9dff']
const art = (n) => assetUrl(`/assets/G19/pixel/${n}.png`)
const { PI } = Math

// 每招刀光：角度（面向右時）、半徑、寬度、高度、壓扁
const SLASH = {
  jab1: [128, -24, 1.75, 0.55, 1.05, 0.9], jab2: [-122, 52, 1.75, 0.55, 1.05, 0.9], jab3: [172, -38, 2.05, 0.8, 1.0, 0.62],
  dashHit: [165, -45, 2.3, 0.95, 0.95, 0.5], upper: [-118, 112, 2.1, 0.8, 1.15, 1], smash: [140, -40, 2.35, 1.1, 1.05, 0.95], wave: [112, -28, 2.0, 0.7, 1.0, 1]
}

export function createScene(THREE, canvas, { calm = false } = {}) {
  const stage = createPixelStage(THREE, canvas, { calm, minView: 240 })
  const kit = createSpriteKit(stage)
  const fx = createPixelFx(stage)
  const flair = createFlair(THREE, stage, fx)
  const world = createWorld(kit, stage, fx)
  const fighters = [0, 1].map((i) => createFighter(kit, stage, i))

  const quad = (w, h, z, uniforms, body, blend = {}) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, ...blend,
      uniforms: { t: { value: 0 }, a: { value: 1 }, c: { value: new THREE.Color() }, s: { value: new THREE.Vector2(w * stage.ppm, h * stage.ppm) }, ...uniforms },
      vertexShader: 'varying vec2 p; uniform vec2 s; void main(){ p = position.xy*s; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 p; uniform float t, a; uniform vec3 c; uniform vec2 s; ${GLSL} ${body}`
    }))
    m.scale.set(w, h, 1)
    m.visible = false
    m.frustumCulled = false
    m.renderOrder = z
    stage.scene.add(m)
    return m
  }
  const colour = (m, hex) => m.material.uniforms.c.value.setStyle(hex, THREE.LinearSRGBColorSpace)

  const bombs = [0, 1, 2, 3].map(() => kit.image(art('bomb'), 56, 56, { z: 14, normal: true }).show(false))
  const glove = kit.image(art('gauntlet'), 56, 56, { z: 14, normal: true }).show(false)
  const discs = [0, 1].map(() => kit.image(art('disc'), 120, 48, { z: 13, normal: true }).show(false))
  // 腳下落點標記
  const marks = [0, 1].map((i) => {
    const m = quad(1.1, 0.24, 3, {}, 'void main(){ float d = length(vec2(p.x/s.x, p.y/s.y))*2.; if (d > 1.) discard; float k = d > .72 ? .9 : .3; gl_FragColor = vec4(c*k, k); }')
    colour(m, TINT[i])
    return m
  })
  const arrows = [0, 1].map((i) => {
    const m = quad(0.9, 0.9, 60, {}, 'void main(){ float d = abs(p.y) - (s.x*.5 - p.x)*.55; if (d > 0. || p.x < -s.x*.34 + abs(p.y)*-.35) discard; vec3 k = d > -2.6 || p.x < -s.x*.24 ? vec3(.06,.03,.12) : c; gl_FragColor = vec4(k, 1.); }')
    colour(m, TINT[i])
    return m
  })
  const shields = [0, 1].map((i) => {
    const m = quad(2.7, 2.9, 30, { power: { value: 1 }, flash: { value: 0 } }, '')
    m.material.fragmentShader = m.material.fragmentShader.replace('uniform vec3 c;', 'uniform vec3 c; uniform float power, flash;') + `
      void main(){ vec2 q = p/(s*.5); float r = length(q); if (r > 1.) discard; vec2 h = vec2(p.x*.1, p.y*.115); h.x += mod(floor(h.y), 2.)*.5; vec2 f = abs(fract(h) - .5); float hex = step(.42, max(f.x, f.y));
        float v = smoothstep(.55, 1., r)*.8 + hex*.22*step(.25, r) + step(.93, r)*.5 + flash*.7 + .1; v = ditherStep(v*(.55 + .45*power), 5.); vec3 k = mix(vec3(1.,.3,.25), c, power); k = mix(k, vec3(1.), flash*.8 + step(.93, r)*.4); gl_FragColor = vec4(k*v, v*.45); }`
    colour(m, LIGHT[i])
    return m
  })
  const waves = [0, 1, 2].map(() => quad(1.9, 1.5, 24, {}, `
    void main(){ vec2 q = floor(p) + vec2(0., s.y*.5); float x = q.x/s.x + .5; float sp = 5.; float i = floor(x*sp); float f = abs(fract(x*sp) - .5)*2.; float h = s.y*(.25 + .75*pow(x, 1.3))*(.7 + .3*hash(vec2(i, floor(t*18.))));
      float y = q.y/max(h*(1. - f*f), .5); if (y > 1.) discard; y += bayer(gl_FragCoord.xy)*.15; vec3 k = y < .3 ? vec3(1.) : y < .6 ? mix(c, vec3(1.), .45) : c*.85; gl_FragColor = vec4(k, .85); }`))
  const beam = quad(1, 2.9, 32, {}, `
    void main(){ float x = p.x + s.x*.5; float n = fbm(vec2(x*.03 - t*13., p.y*.07)) - .5; float w = s.y*.5*a*(.72 + n*.35); w *= smoothstep(0., 16., x + 6.); float end = s.x - x; w *= smoothstep(0., 22., end);
      float d = abs(p.y + n*6.)/max(w, .01); if (d > 1.) discard; d += bayer(gl_FragCoord.xy)*.12; float st = step(.72, vnoise(vec2(x*.05 - t*24., floor(p.y/2.)*.7)));
      vec3 k = d < .2 ? vec3(1.) : d < .46 ? vec3(.62,.93,1.) : d < .74 ? vec3(.30,.74,1.) : vec3(.16,.36,.95); k = mix(k, vec3(1.), st*.45*step(d, .85)); gl_FragColor = vec4(k*.96, .85); }`)
  const orb = quad(2.4, 2.4, 33, {}, `
    void main(){ float r = length(p)/(s.x*.5); float g = atan(p.y, p.x); float n = vnoise(vec2(g*3. + t*9., r*5. - t*14.)); float d = r/(a*(.75 + n*.3)); if (d > 1.) discard; vec3 k = d < .45 ? vec3(1.) : d < .7 ? c : c*.6; gl_FragColor = vec4(k, d < .7 ? 1. : .5); }`)
  colour(orb, LIGHT[1])
  // 必殺技：壓暗場景並放出集中線
  const cine = quad(40, 24, 10, { o: { value: new THREE.Vector2() } }, '')
  cine.material.fragmentShader = cine.material.fragmentShader.replace('uniform vec3 c;', 'uniform vec3 c; uniform vec2 o;') + `
    void main(){ vec2 d = p - o; float g = atan(d.y, d.x)*16.; float k = hash(vec2(floor(g), floor(t*15.))); float w = step(.58, k)*smoothstep(90. + k*120., 330., length(d))*smoothstep(.5, .2, abs(fract(g) - .5));
      float v = floor(a*.86*24. + .5)/24.; gl_FragColor = vec4(mix(vec3(.03,.01,.10), c, w*.9)*v, v); }`
  // 頭暈星星
  const stars = [0, 1, 2, 3, 4, 5].map(() => quad(0.34, 0.34, 34, {}, 'void main(){ vec2 q = abs(p); float d = q.x + q.y + min(q.x, q.y)*1.6; if (d > 6.5) discard; gl_FragColor = vec4(d < 4. ? vec3(1.,.98,.7) : vec3(1.,.72,.2), 1.); }'))

  let clock = 0
  let emitT = 0
  let sprung = 0
  const doom = { t: 0, id: 0, by: 0 } // 致命一擊的特寫
  const guardHit = [0, 0]
  const hue = (id) => RAMP[id] ?? 'gold'

  function impact(e, f, power) {
    const c = e.by >= 0 ? hue(e.by) : 'fire'
    const a = e.angle < 0 ? -1.2 : e.dir > 0 ? e.angle : PI - e.angle
    const big = e.k > 0.42
    fx.star(e.x, e.y, 0.7 + power * 1.5, c, { n: big ? 14 : 9, life: 0.17 + power * 0.14 })
    fx.glow(e.x, e.y, 1.6 + power * 2.6, c, { life: 0.22 + power * 0.2, power: 0.6 + power * 0.4, light: 0.65 + power * 0.45 })
    fx.sparks(e.x, e.y, 10 + Math.round(power * 30), c, { angle: a, spread: 0.75, speed: 10 + power * 14, life: 0.3 + power * 0.25 })
    fx.sparks(e.x, e.y, 5 + Math.round(power * 10), 'white', { speed: 7 + power * 6, life: 0.22 })
    if (big) {
      fx.ring(e.x, e.y, 1.6 + power * 2.4, c, { life: 0.3 + power * 0.15, thick: 5 })
      stage.split(1 + power * 1.6)
    }
  }

  const api = {
    stage, fighters,
    ready: stage.loaded(),
    resize: stage.resize,
    event(e, sim) {
      const f = sim.fighters[e.id]
      const m = fighters[e.id]
      const c = hue(e.id)
      switch (e.type) {
        case 'jump':
          if (e.air) { m.flip(); fx.ring(e.x, e.y + 0.1, 0.9, c, { squash: 0.35, life: 0.28, thick: 3 }); fx.sparks(e.x, e.y, 6, c, { angle: -PI / 2, spread: 0.6, speed: 5, life: 0.25 }) }
          fx.dust(e.x, e.y, e.air ? 3 : 7, 0.8)
          m.impulse(4)
          break
        case 'land': fx.dust(e.x, e.y, 7, Math.min(1.3, e.v / 13)); m.land(); m.impulse(-Math.min(4, e.v * 0.26)); break
        case 'dash':
          fx.ring(e.x - e.dir * 0.3, e.y + 0.9, 1.3, c, { squash: 0.9, life: 0.22, thick: 3 })
          if (e.air) fx.sparks(e.x, e.y + 0.9, 12, c, { angle: e.dir > 0 ? PI : 0, spread: 0.5, speed: 9, life: 0.25 })
          else fx.dust(e.x - e.dir * 0.4, e.y, 9, 1.2)
          m.impulse(-3)
          break
        case 'grabbed':
          m.hit(0.05)
          fx.star(e.x, e.y, 1, hue(e.by), { n: 8, life: 0.16 })
          fx.ring(e.x, e.y, 1.3, hue(e.by), { life: 0.22, thick: 4 })
          break
        case 'throw': {
          const by = hue(e.by)
          if (e.aim === 'up') fx.pillar(e.x + e.facing * 0.7, e.y, 5, 1.2, PI / 2, by, 0.3)
          else fx.slash(e.x, e.y + 1, { from: e.aim === 'down' ? 120 : 200, to: e.aim === 'down' ? -80 : -20, r: 2.1, width: 0.9, ramp: by, life: 0.28, facing: e.facing, squash: 0.8 })
          if (e.aim === 'down') { fx.crack(e.x + e.facing * 0.7, e.y, 3, by); fx.dust(e.x + e.facing * 0.7, e.y, 14, 1.5) }
          fx.text('摔！', e.x, e.y + 2.6, { size: 24, vy: 2, g: 2, bottom: '#ffb02a' })
          stage.shake(0.35)
          break
        }
        case 'throwBreak':
          fx.star(e.x, e.y, 1.7, 'white', { n: 14, life: 0.26 })
          fx.ring(e.x, e.y, 2.8, 'white', { life: 0.35 })
          fx.sparks(e.x, e.y, 24, 'white', { speed: 13, life: 0.35 })
          fx.text('掙脫！', e.x, e.y + 1.4, { size: 24, vy: 2, g: 2, top: '#ffffff', bottom: '#a8f0c0' })
          stage.shake(0.35)
          break
        case 'fatal':
          Object.assign(doom, { t: e.last ? 0.6 : 0.36, id: e.id, by: e.by })
          fx.star(e.x, e.y, e.last ? 5 : 3.6, 'white', { n: 20, life: 0.3 })
          for (let i = 0; i < 5; i += 1) fx.bolt(e.x, e.y, e.x + Math.cos(i * 1.26 + 0.4) * fx.R(3, 6), e.y + Math.sin(i * 1.26 + 0.4) * fx.R(2, 4), LIGHT[Math.max(0, e.by)], { w: 3, life: 0.3 })
          stage.focus(e.x, e.y, e.last ? 0.5 : 0.3, e.last ? 0.5 : 0.66)
          stage.flash(0.6, '#ffffff')
          stage.shake(e.last ? 0.9 : 0.6)
          stage.split(4)
          world.cheer(1.2)
          break
        case 'hang': fx.dust(e.x, e.y - 0.1, 5, 0.6); break
        case 'perchEnd': fx.sparks(e.x, e.y, 16, 'ice', { speed: 7 }); fx.ring(e.x, e.y, 1.4, 'ice', { squash: 0.35 }); break
        case 'downed': fx.dust(e.x, e.y, 10, 1.1); m.impulse(-4); stage.shake(0.12); break
        case 'getup': fx.dust(e.x, e.y, 5, 0.7); break
        case 'wave':
          fx.dust(e.x, e.y, 10, 1.3)
          fx.crack(e.x + f.facing * 0.6, e.y, 3, c)
          fx.star(e.x, e.y + 0.1, 1.2, c)
          fx.glow(e.x, e.y + 0.3, 3, c, { light: 1.6 })
          fx.sparks(e.x, e.y + 0.1, 18, c, { angle: PI / 2 - f.facing * 0.5, spread: 0.8, speed: 13, ground: e.y })
          stage.shake(0.28)
          break
        case 'gaugeFull':
          fx.ring(f.x, f.y + 0.9, 2.6, 'gold', { life: 0.5 })
          fx.glow(f.x, f.y + 0.9, 3, 'gold', { life: 0.5, light: 1.4 })
          fx.sparks(f.x, f.y + 0.9, 30, 'gold', { speed: 9, life: 0.6, g: 4 })
          break
        case 'super':
          fx.star(e.x, e.y + 0.9, 3.2, c, { n: 18, life: 0.5 })
          fx.ring(e.x, e.y + 0.9, 6, c, { life: 0.6, thick: 8 })
          fx.ring(e.x, e.y + 0.05, 4, c, { squash: 0.25, life: 0.6, thick: 6 })
          fx.glow(e.x, e.y + 0.9, 7, c, { life: 0.8, power: 1, light: 1.1 })
          for (let i = 0; i < 7; i += 1) fx.bolt(e.x + fx.R(-0.3, 0.3), e.y + 0.9, e.x + Math.cos(i) * fx.R(2, 4), e.y + 0.9 + Math.sin(i * 1.7) * 2.6, e.id ? '#c8f4ff' : '#ffd45a', { w: 3, life: 0.4 })
          fx.sparks(e.x, e.y + 0.3, 50, c, { angle: PI / 2, spread: 1.2, speed: 15, life: 0.8, g: -4 })
          // 聚氣時光帶繞身：劍士是火龍，死神是兩道魂火
          for (const k of e.id ? [0, 1] : [0]) flair.coil(() => [f.x, f.y], { ramp: c, dragon: !e.id, life: 0.85, width: e.id ? 0.3 : 0.5, r: 1.3, y: 0.2, rise: 1.9, turns: 1.1, spin: 10, phase: k * PI, dir: f.facing })
          stage.focus(e.x, e.y + 1, 0.8, 0.6)
          stage.flash(0.55, LIGHT[e.id])
          stage.shake(0.5)
          world.cheer(1.4)
          break
        case 'beam':
          stage.shake(0.75)
          stage.flash(0.5, '#e8fbff')
          // 兩道魂火沿著光束盤旋前進
          for (const k of [0, 1]) flair.ribbon({ ramp: 'ice', life: SUPER.beam.active, width: 0.26, grow: 0.2, alive: () => f.state === 'super', path: (s, t) => { const d = (1 - s) * SUPER.beam.length; return [f.x + f.facing * (0.9 + d), f.y + 1 + Math.sin(d * 1.1 - t * 26 + k * PI) * (0.35 + d * 0.07)] } })
          fx.ring(f.x + f.facing * 0.9, f.y + 0.95, 4, 'ice', { thick: 8, life: 0.45 })
          fx.star(f.x + f.facing * 0.9, f.y + 0.95, 2.6, 'ice', { n: 16, life: 0.35 })
          break
        case 'superTick': {
          m.hit(0.12)
          m.react({ dir: e.dir, k: -0.2 })
          const by = hue(e.by)
          fx.star(e.x, e.y, fx.R(0.8, 1.2), by, { n: 9, life: 0.15 })
          fx.sparks(e.x, e.y, 9, by, { angle: e.dir > 0 ? 0 : PI, spread: 0.9, speed: 15, life: 0.3 })
          fx.glow(e.x, e.y, 2.4, by, { life: 0.16, light: 1.3 })
          if (e.by === 0) {
            const a = fx.R(0, 360)
            fx.slash(e.x - e.dir * 0.4, e.y, { from: a, to: a + 190, r: fx.R(1.2, 1.9), width: 0.45, ramp: 'fire', life: 0.2, squash: fx.R(0.3, 0.8) })
          } else fx.bolt(e.x, e.y, e.x + fx.R(-2, 2), e.y + fx.R(-1.6, 1.6), '#e8fbff')
          fx.text(String(e.n * 2), e.x + fx.R(-0.5, 0.5), e.y + 0.9, { size: 13, vx: fx.R(-1, 1), life: 0.45, top: '#ffffff', bottom: LIGHT[e.by] })
          stage.shake(0.16)
          stage.split(1.2)
          break
        }
        case 'armor': fx.sparks(e.x, e.y, 12, 'gold', { speed: 8 }); fx.ring(e.x, e.y, 1, 'gold', { life: 0.2 }); break
        case 'bounce':
          fx.dust(e.x, e.y, 14, 1.6)
          fx.crack(e.x, e.y, 3.4, 'gold')
          fx.ring(e.x, e.y + 0.05, 2.2, 'white', { squash: 0.25 })
          fx.sparks(e.x, e.y + 0.1, 14, 'gold', { angle: PI / 2, spread: 1.1, speed: 11, ground: e.y })
          m.hit(0.2)
          stage.shake(0.35)
          break
        case 'slam':
          fx.dust(e.x, e.y, 16, 1.7)
          fx.crack(e.x, e.y, 3, c)
          fx.ring(e.x, e.y + 0.05, 2.4, c, { squash: 0.25, thick: 6 })
          fx.star(e.x, e.y + 0.1, 1.3, c)
          fx.glow(e.x, e.y + 0.3, 2.6, c, { light: 1.4 })
          m.impulse(-4)
          stage.shake(0.3)
          break
        case 'swing': {
          const s = SLASH[e.move]
          if (s) {
            const smash = e.move === 'smash'
            const k = smash ? 1 + f.charge * 0.35 : 1
            const delay = MOVES[e.move].start * 0.75
            fx.slash(e.x + e.facing * (0.25 + MOVES[e.move].lunge * 0.035), e.y + s[4], { from: s[0], to: s[1], r: s[2] * k, width: s[3] * k, ramp: smash && f.charge > 0.9 ? 'gold' : c, life: smash ? 0.32 : e.move === 'jab3' || e.move === 'upper' ? 0.28 : 0.2, facing: e.facing, squash: s[5], delay })
            // 收尾與上挑多一道細刀光，並拖出光帶
            if (e.move === 'jab3' || e.move === 'dashHit' || smash) fx.slash(e.x + e.facing * 0.5, e.y + s[4], { from: s[0] + 20, to: s[1] - 14, r: s[2] * k * 1.18, width: 0.16, ramp: 'white', life: 0.24, facing: e.facing, squash: s[5], delay: delay + 0.03 })
            if (e.move === 'upper') flair.coil(() => [f.x + f.facing * 0.3, f.y], { ramp: c, life: 0.36, width: 0.24, r: 0.85, y: 0.3, rise: 5, turns: 0.6, spin: 16, phase: -PI / 2, dir: e.facing })
            if (smash && f.charge > 0.6) for (const j of [0, 1]) flair.coil(() => [f.x + f.facing * 0.9, f.y], { ramp: f.charge > 0.9 ? 'gold' : c, life: 0.34, width: 0.26, r: 1.1 + j * 0.35, y: 1, turns: 0.7, spin: 20, phase: j * PI, dir: -e.facing, flat: 0.8 })
            if (smash) { fx.dust(e.x - e.facing * 0.5, e.y, 9, 1.3); fx.glow(e.x + e.facing * 1.4, e.y + 1, 2.4, c, { delay, life: 0.25 }) }
          }
          if (e.move === 'spin') sprung = 0
          break
        }
        case 'charge': fx.ring(f.x, f.y + 0.9, 0.9 + e.lv * 0.5, e.lv === 3 ? 'gold' : c, { life: 0.28 }); fx.glow(f.x, f.y + 1, 1 + e.lv * 0.7, e.lv === 3 ? 'gold' : c, { life: 0.3 }); if (e.lv === 3) fx.sparks(f.x, f.y + 0.9, 20, 'gold', { speed: 9 }); break
        case 'hit': {
          m.hit(e.k)
          m.react({ dir: e.dir, k: e.k, high: e.source !== 'jab2' && e.source !== 'wave' })
          const last = e.source === 'super'
          impact(e, f, last ? 1.3 : e.k)
          if (e.source === 'upper') fx.sparks(e.x, e.y, 14, hue(e.by), { angle: PI / 2, spread: 0.2, speed: 22, life: 0.35, streak: 0.06 })
          if (e.source === 'wave') fx.dust(e.x, f.y, 10, 1.2)
          if (last) {
            fx.slash(e.x - e.dir * 0.6, e.y, { from: e.by ? 150 : -110, to: e.by ? -60 : 120, r: 3.4, width: 1.6, ramp: hue(e.by), life: 0.42, facing: e.dir })
            fx.ring(e.x, e.y, 7, hue(e.by), { life: 0.55, thick: 10 })
            fx.ring(e.x, e.y, 4.6, 'white', { life: 0.4, thick: 6 })
            fx.sparks(e.x, e.y, 60, hue(e.by), { speed: 20, life: 0.8, size: 3 })
            if (e.by === 0) flair.ribbon({ ramp: 'fire', dragon: true, life: 0.75, width: 0.6, grow: 0.3, path: (s, t) => { const u = t * 7 - s * 3.4; return [e.x - e.dir * 0.9 + e.dir * u * 0.55 + Math.sin(u * 1.5) * 0.7, Math.max(0.1, e.y - 0.8 + u * 0.95)] } })
            stage.flash(0.8, '#ffffff')
            stage.shake(0.8)
          }
          stage.shake(0.12 + e.k * 0.6)
          const dmg = Math.round(f.damage - (api.shown?.[e.id] ?? 0))
          if (dmg > 0) fx.text(String(dmg), e.x + e.dir * 0.3, e.y + 1.0, { size: 15 + Math.round(e.k * 14), vx: e.dir * (1 + e.k * 2), vy: 4 + e.k * 2, g: 9, life: 0.75, top: '#fffbe0', bottom: e.k > 0.6 ? '#ff5a3a' : '#ffb02a' })
          if (e.k > 0.75 || last) fx.text(last ? '必殺！' : e.source === 'bomb' ? '轟！' : '碎擊！', e.x - e.dir * 0.8, e.y + 2, { size: 26, vy: 2, g: 2, life: 0.8, bottom: '#ff5a3a' })
          if (e.k > 0.6) world.cheer(e.k * 0.8)
          break
        }
        case 'guard': guardHit[e.id] = 1; m.block(); m.react({ dir: -f.facing, k: -0.1 }); m.impulse(-2); fx.sparks(e.x, e.y, 12, c, { speed: 9, life: 0.25 }); fx.ring(e.x, e.y, 0.9, c, { life: 0.2 }); fx.glow(e.x, e.y, 1.6, c, { life: 0.18 }); break
        case 'parry':
          m.parry()
          fx.star(e.x, e.y, 2.2, 'ice', { n: 16, life: 0.32 })
          fx.ring(e.x, e.y, 3.6, 'white', { life: 0.45, thick: 6 })
          fx.sparks(e.x, e.y, 34, 'ice', { speed: 17, life: 0.45 })
          fx.glow(e.x, e.y, 4, 'ice', { life: 0.4, light: 2 })
          fx.text('格擋！', f.x, f.y + 2.8, { size: 22, vy: 2, g: 2, top: '#ffffff', bottom: '#5fe6ff' })
          stage.focus(e.x, e.y, 0.35, 0.78)
          stage.flash(0.4, '#c8fbff')
          stage.shake(0.3)
          stage.split(3)
          world.cheer(0.9)
          break
        case 'clash':
          fx.star(e.x, e.y, 2.4, 'white', { n: 18, life: 0.3 })
          fx.ring(e.x, e.y, 4, 'fire', { life: 0.4 })
          fx.ring(e.x, e.y, 2.8, 'ice', { life: 0.4 })
          fx.sparks(e.x, e.y, 26, 'fire', { angle: PI, spread: 1, speed: 17, life: 0.5 })
          fx.sparks(e.x, e.y, 26, 'ice', { angle: 0, spread: 1, speed: 17, life: 0.5 })
          fx.glow(e.x, e.y, 4.5, 'gold', { life: 0.35, light: 2 })
          fx.text('鏘！', e.x, e.y + 1.4, { size: 26, vy: 2, g: 2, top: '#ffffff', bottom: '#d9a0ff' })
          stage.flash(0.35)
          stage.shake(0.6)
          stage.split(3.5)
          world.cheer(0.8)
          break
        case 'guardBreak':
          fx.star(e.x, e.y, 2, 'fire', { n: 14 })
          for (let i = 0; i < 22; i += 1) fx.dot({ x: e.x, y: e.y, vx: fx.R(-9, 9), vy: fx.R(-2, 10), g: 22, life: fx.R(0.4, 0.8), size: 4, ramp: c })
          fx.text('破防！', f.x, f.y + 2.5, { size: 24, vy: 2, g: 2, bottom: '#ff5a3a' })
          stage.shake(0.5)
          break
        case 'bombHit':
          fx.star(e.x, e.y, 1.3 + Math.min(1, e.rally * 0.25), 'gold')
          fx.sparks(e.x, e.y, 18, 'gold', { angle: f.facing > 0 ? 0 : PI, spread: 0.7, speed: 15 })
          if (e.rally > 0) fx.text(`${e.rally + 1} 連回擊`, e.x, e.y + 1.4, { size: 20 })
          stage.shake(0.2 + e.rally * 0.05)
          break
        case 'boom':
          fx.star(e.x, e.y, 3.4, 'fire', { n: 18, life: 0.4 })
          fx.glow(e.x, e.y, 6, 'fire', { life: 0.6, power: 1, light: 2.4 })
          fx.ring(e.x, e.y, 3.8, 'fire', { thick: 9, life: 0.45 })
          for (let i = 0; i < 14; i += 1) fx.puff(e.x + fx.R(-1.3, 1.3), e.y + fx.R(-0.9, 1.3), fx.R(0.3, 0.75), i % 3 ? 'dust' : 'fire', { life: fx.R(0.4, 0.9), vy: 1.4, delay: fx.R(0, 0.12) })
          fx.sparks(e.x, e.y, 46, 'fire', { speed: 18, life: 0.7, size: 3 })
          stage.flash(0.5, '#ffe0a0')
          stage.shake(0.85)
          stage.split(3)
          world.cheer(0.9)
          break
        case 'glove':
          fx.ring(e.x, e.y, 2.4, 'gold')
          fx.glow(e.x, e.y, 3, 'gold', { life: 0.5, light: 1.6 })
          fx.sparks(e.x, e.y, 26, 'gold', { speed: 9, life: 0.6, g: 2 })
          fx.text('力量提升！', e.x, e.y + 1.6, { size: 18, vy: 2, g: 2 })
          break
        case 'respawn':
          fx.pillar(e.x, e.y + 4, 9, 1.8, -PI / 2, c, 0.5)
          fx.ring(e.x, e.y, 1.8, c, { squash: 0.35, life: 0.45 })
          break
        case 'ko': {
          const x = Math.max(stage.cam.x - stage.vw / 80, Math.min(stage.cam.x + stage.vw / 80, e.x))
          const y = Math.max(stage.cam.y - stage.vh / 80, Math.min(stage.cam.y + stage.vh / 80, e.y))
          const a = Math.atan2(3 - e.y, -e.x)
          const r = Math.abs(e.x) > 15 ? (e.x > 0 ? PI : 0) : e.y < 0 ? PI / 2 : a
          fx.pillar(x, y, 13, 5, r, c, 0.75)
          fx.star(x, y, 4, c, { n: 20, life: 0.5 })
          fx.ring(x, y, 7, c, { thick: 10, life: 0.6 })
          fx.sparks(x, y, 90, c, { angle: r, spread: 0.7, speed: 26, life: 1, size: 3 })
          fx.glow(x, y, 9, c, { life: 0.7, power: 1, light: 2.4 })
          stage.flash(0.7, LIGHT[e.id])
          stage.shake(1)
          stage.split(4)
          world.cheer(1.8)
          break
        }
        default:
      }
    },
    frame(sim, dt, alpha, real) {
      clock += dt
      const frozen = sim.freeze > 0
      const a = frozen ? 1 : alpha
      const over = sim.phase === 'over'
      world.update(sim, dt, clock, a)
      sim.fighters.forEach((f, i) => {
        fighters[i].update(f, frozen ? dt * 0.35 : dt, clock, a, { frozen, win: over && sim.winner === i && !!f.ground, cine: sim.cine > 0 && sim.cineId === i })
        const x = f.px + (f.x - f.px) * a
        const y = f.py + (f.y - f.py) * a
        let gy = null
        if (!f.out && f.respawn <= 0) for (const p of sim.platforms) if (Math.abs(f.x - p.x) < p.half + 0.2 && p.y <= f.y + 0.1 && (gy === null || p.y > gy)) gy = p.y
        marks[i].visible = gy !== null
        if (gy !== null) marks[i].position.set(stage.snap(x), stage.snap(gy + 0.02), 0)
        shields[i].visible = f.state === 'guard'
        if (f.state === 'guard') {
          guardHit[i] = Math.max(0, guardHit[i] - dt * 6)
          const s = 0.72 + 0.28 * Math.max(0, f.guard)
          shields[i].scale.set(2.7 * s, 2.9 * s, 1)
          shields[i].position.set(stage.snap(x), stage.snap(y + 1.0), 0)
          const u = shields[i].material.uniforms
          u.s.value.set(2.7 * s * 40, 2.9 * s * 40)
          u.power.value = Math.max(0, f.guard)
          u.flash.value = Math.max(guardHit[i], f.t < 0.14 && f.parryOk ? 0.7 : 0)
          stage.light(x, y + 1, LIGHT[i], 2.6, 0.5)
        }
        for (let k = 0; k < 3; k += 1) {
          const s = stars[i * 3 + k]
          s.visible = f.state === 'dizzy' && !f.out
          s.position.set(stage.snap(x + Math.cos(clock * 5 + k * 2.09) * 0.55), stage.snap(y + 2.25 + Math.sin(clock * 5 + k * 2.09) * 0.13), 0)
        }
        discs[i].show(f.state === 'perch' && f.respawn <= 0 && !f.out).at(x, y - 0.2)
      })

      // 持續性特效以固定頻率產生，與更新率無關
      emitT += frozen ? 0 : dt
      while (emitT > 1 / 60) {
        emitT -= 1 / 60
        sprung += 1
        for (const f of sim.fighters) {
          if (f.out || f.respawn > 0) continue
          const c = hue(f.id)
          const y = f.y + 0.95
          if (f.state === 'hitstun' && f.launch > 11) {
            if (sprung % 2) fx.puff(f.x + fx.R(-0.2, 0.2), y + fx.R(-0.25, 0.25), fx.R(0.07, 0.15), 'dust', { life: 0.34 })
            fx.dot({ x: f.x + fx.R(-0.35, 0.35), y: y + fx.R(-0.5, 0.5), vx: f.vx * 0.3, vy: f.vy * 0.3, life: 0.28, size: 2, streak: 0.05, ramp: f.launch > 20 ? 'gold' : 'white' })
            if (f.launch > 20) fx.dot({ x: f.x + fx.R(-0.3, 0.3), y: y + fx.R(-0.4, 0.4), vy: 1, life: 0.4, size: 3, ramp: 'fire' })
          }
          if (f.damage > 100 && Math.random() < 0.06) fx.puff(f.x + fx.R(-0.2, 0.2), f.y + 1.9, 0.12, 'dust', { vy: 1.6, life: 0.5 })
          if (f.gauge >= 100 || f.glove > 0) fx.dot({ x: f.x + fx.R(-0.55, 0.55), y: f.y + fx.R(0, 0.6), vy: fx.R(2, 5), life: 0.4, size: 2, ramp: f.glove > 0 ? 'gold' : c, glow: 0.6 })
          if (f.state === 'charge') { fx.gather(f.x - f.facing * 0.5, y + 0.5, f.charge > 0.9 ? 'gold' : c, 1.5, f.charge > 0.5 ? 2 : 1); stage.light(f.x - f.facing * 0.6, y + 0.5, LIGHT[f.id], 3, 0.4 + f.charge * 0.8, 0.05) }
          if (f.state === 'attack' && f.move === 'spin' && sprung % 5 === 1) fx.slash(f.x, y, { from: 0, to: 300, r: 1.75, width: 0.5, ramp: c, life: 0.18, facing: f.facing, squash: 0.36 })
          if (f.state === 'attack' && f.move === 'spike' && f.t > MOVES.spike.start) { fx.dot({ x: f.x + fx.R(-0.45, 0.45), y: f.y + fx.R(0.3, 1.8), vy: 7, life: 0.25, size: 2, streak: 0.09, ramp: c }); stage.light(f.x, f.y, LIGHT[f.id], 2.6, 0.7, 0.05) }
          if (f.state === 'super' && f.id === 0) {
            fx.dot({ x: f.x - f.facing * 0.4, y: f.y + fx.R(0.1, 1.8), vx: -f.facing * 14, life: 0.3, size: 3, streak: 0.06, ramp: 'fire' })
            fx.dot({ x: f.x - f.facing * 0.3, y: f.y + fx.R(0.1, 1.6), vx: -f.facing * 4, vy: fx.R(0, 3), life: 0.35, size: 4, ramp: 'fire', glow: 0.6 })
            stage.light(f.x, y, LIGHT[0], 4, 1.2, 0.05)
          }
          if (f.state === 'super' && f.id === 1) {
            if (f.t < SUPER.beam.start) fx.gather(f.x + f.facing * 0.7, f.y + 1.05, 'ice', 2.4, 4)
            else {
              const x = f.x + f.facing * fx.R(1, SUPER.beam.length)
              fx.dot({ x, y: f.y + 0.95 + fx.R(-0.8, 0.8), vx: f.facing * 16, life: 0.3, size: 2, streak: 0.06, ramp: 'ice' })
              if (Math.random() < 0.3) fx.bolt(x, f.y + 0.95, x + f.facing * fx.R(1, 3), f.y + fx.R(-0.6, 2.6))
              for (const k of [2, 6, 10]) stage.light(f.x + f.facing * k, f.y + 1, LIGHT[1], 4, 1.1, 0.03)
              stage.shake(0.03)
            }
          }
          if (f.state === 'free' && f.ground && Math.abs(f.vx) > 7 && Math.random() < 0.16) fx.puff(f.x - f.facing * 0.3, f.y + 0.05, 0.1, 'dust', { vx: -f.facing * 1.4, life: 0.3 })
        }
        for (const w of sim.waves) { fx.dot({ x: w.x + fx.R(-0.4, 0.4), y: w.y + 0.1, vx: -w.dir * 2, vy: fx.R(3, 8), g: 18, life: 0.35, size: 2, ramp: hue(w.owner) }); stage.light(w.x, w.y + 0.5, LIGHT[w.owner], 2.8, 0.9, 0.03) }
        for (const b of sim.bombs) {
          if (b.hot > 0) fx.puff(b.x, b.y, 0.2, b.owner >= 0 ? hue(b.owner) : 'gold', { life: 0.28 })
          if (Math.random() < 0.5) fx.dot({ x: b.x, y: b.y + 0.6, vx: fx.R(-2, 2), vy: fx.R(1, 4), g: 10, life: 0.3, size: 2, ramp: 'gold' })
        }
        if (over && sim.winner >= 0 && Math.random() < 0.4) fx.dot({ x: stage.cam.x + fx.R(-8, 8), y: stage.cam.y + 5, vx: fx.R(-1, 1), vy: -2.4, sway: 8, life: 3.5, size: 3, glow: 0, ramp: [fx.pick(['#ffd45a', '#ff4a5a', '#5fe6ff', '#d9a0ff'])].concat(['#ffb02a', '#c22a3a', '#3a8cff']) })
      }

      waves.forEach((m, i) => {
        const w = sim.waves[i]
        m.visible = !!w
        if (!w) return
        m.position.set(stage.snap(w.px + (w.x - w.px) * a), stage.snap(w.y + 0.75), 0)
        m.scale.set(1.9 * w.dir, 1.5, 1)
        m.material.uniforms.t.value = clock
        colour(m, w.owner ? '#5fb8ff' : '#ff8a3a')
      })

      const b2 = sim.fighters[1]
      const casting = b2.state === 'super'
      const firing = casting && b2.t >= SUPER.beam.start
      beam.visible = firing
      // 被光束打中的人畫在光束前面，才看得清楚
      fighters[0].body.mesh.renderOrder = firing || (doom.t > 0 && doom.id === 0) ? 32.5 : 20
      orb.visible = casting
      if (casting) {
        const u = firing ? 1 : Math.min(1, b2.t / SUPER.beam.start)
        orb.position.set(stage.snap(b2.x + b2.facing * (firing ? 1.05 : 0.7)), stage.snap(b2.y + 1.05), 0)
        orb.material.uniforms.t.value = clock
        orb.material.uniforms.a.value = firing ? 0.85 + Math.sin(clock * 50) * 0.1 : 0.12 + u * 0.5
        stage.light(orb.position.x, orb.position.y, LIGHT[1], 5, 0.35 + u * 0.45)
      }
      if (firing) {
        const u = (b2.t - SUPER.beam.start) / SUPER.beam.active
        const len = SUPER.beam.length - 0.9 + SUPER.beam.half
        beam.scale.set(b2.facing * len, 2.9, 1)
        beam.position.set(b2.x + b2.facing * (0.9 + len / 2), b2.y + 1.0, 0)
        beam.material.uniforms.s.value.set(len * 40, 2.9 * 40)
        beam.material.uniforms.t.value = clock
        beam.material.uniforms.a.value = Math.min(1, u * 12) * Math.min(1, (1 - u) * 8)
      }

      doom.t -= real
      const slain = doom.t > 0 && !sim.fighters[doom.id].out ? sim.fighters[doom.id] : null
      const act = sim.fighters.find((f) => ['super', 'superHit'].includes(f.state)) ?? slain
      const cu = cine.material.uniforms
      cu.a.value = Math.max(0, Math.min(1, cu.a.value + (act ? real * 9 : -real * 4)))
      cu.t.value = clock
      cine.visible = cu.a.value > 0.02
      cine.position.set(stage.cam.x, stage.cam.y, 0)
      if (act) { colour(cine, (act === slain ? doom.by : act.id) === 1 ? '#3f8dff' : '#ff4a3a'); cu.o.value.set((act.x - stage.cam.x) * 40, (act.y + 1 - stage.cam.y) * 40) }

      bombs.forEach((s, i) => {
        const b = sim.bombs[i]
        s.show(!!b)
        if (!b) return
        s.at(b.px + (b.x - b.px) * a, b.py + (b.y - b.py) * a)
        s.u.rot.value -= b.vx * dt * 1.4
        const tick = Math.sin(clock * (b.fuse < 1.5 ? 32 : b.fuse < 3 ? 16 : 6)) > 0.4
        s.flash(tick ? '#ff4a2a' : '#ffffff', tick ? 0.6 : 0)
        s.edge(b.owner >= 0 ? LIGHT[b.owner] : '#ffd45a', b.hot > 0 ? 1 : 0.35)
      })
      const p = sim.pickups[0]
      glove.show(!!p && (p.life > 2.5 || Math.sin(clock * 20) > -0.2))
      if (p) {
        glove.at(p.x, p.py + (p.y - p.py) * a + 0.15 + Math.sin(clock * 4) * 0.08).edge('#ffe27a', 0.6 + 0.4 * Math.sin(clock * 8))
        stage.light(p.x, p.y, '#ffd45a', 2.4, 0.7)
      }

      // 鏡頭：框住兩位玩家
      const live = sim.fighters.filter((f) => !f.out && f.respawn <= 0)
      let x0 = -3.6, x1 = 3.6, y0 = 0.2, y1 = 4
      if (live.length) { x0 = y0 = 99; x1 = y1 = -99 }
      for (const f of live) {
        const lx = f.x + f.vx * 0.08
        x0 = Math.min(x0, lx - 2.4); x1 = Math.max(x1, lx + 2.4); y0 = Math.min(y0, f.y - 1.4); y1 = Math.max(y1, f.y + 4)
      }
      x0 = Math.max(-13.5, x0); x1 = Math.min(13.5, x1); y0 = Math.max(-5.5, y0); y1 = Math.min(12, y1)
      const asp = stage.vw / stage.vh
      let tx = (x0 + x1) / 2
      let ty = (y0 + y1) / 2
      let view = Math.max(((x1 - x0) / asp) * 40, (y1 - y0) * 40) * 1.04
      if (over && live.length === 1) { tx = live[0].x + 2.2; ty = live[0].y + 1.5; view = 250 }
      // 靠近戰場中心，畫面不會因為小移動就晃
      else { tx *= 0.8; ty = Math.max(1.6, ty) * 0.85 + 0.45 }
      if (live.some((f) => f.y < -1.5)) ty = Math.min(ty, (y0 + y1) / 2)
      if (isTouch && !over) {
        // 手機：地面抬到畫面中間，下方留給搖桿與按鍵；天空圖寬 25 公尺，不拉超過
        view = Math.min(Math.max(390, view + 60), 980 / asp)
        ty = Math.max(-1.2, ((y0 + y1) / 2) * 0.75 - 1.1, y1 - 0.4 - view / 80) // 跳到高處時不躲進上方名牌
        const room = Math.max(0, 12.4 - (view * asp) / 80)
        tx = Math.max(-room, Math.min(room, tx))
      }
      stage.look(tx, ty, over ? view : Math.max(340, view), over ? 2.4 : 4.5)

      const hw = stage.vw / 80
      const hh = stage.vh / 80
      sim.fighters.forEach((f, i) => {
        const ax = f.x - stage.cam.x
        const ay = f.y + 0.9 - stage.cam.y
        const m = arrows[i]
        m.visible = stage.cam.ft <= 0 && !f.out && f.respawn <= 0 && (Math.abs(ax) > hw + 0.3 || Math.abs(ay) > hh + 0.5)
        if (!m.visible) return
        m.position.set(stage.cam.x + Math.max(0.8 - hw, Math.min(hw - 0.8, ax)), stage.cam.y + Math.max(0.8 - hh, Math.min(hh - 0.8, ay)), 0)
        m.rotation.z = Math.atan2(ay, ax)
      })
      api.shown = sim.fighters.map((f) => f.damage)
      fx.update(dt)
      flair.update(dt)
      stage.render(dt, real)
    },
    dispose: stage.dispose
  }
  return api
}
