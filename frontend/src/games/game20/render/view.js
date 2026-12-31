// 像素畫面：把模擬狀態與事件轉成角色動作、特效、鏡頭與光源。規則不依賴這個檔案。
import { isTouch } from '@/shared/touch/device'
import { createPixelStage, GLSL } from '@/shared/pixel/stage'
import { createSpriteKit } from '@/shared/pixel/sprite'
import { createPixelFx } from '@/shared/pixel/fx'
import { FIGHTERS } from '../moves.js'
import { RULES } from '../sim.js'
import { createArena } from './arena.js'
import { art, loadCast } from './art.js'
import { createFighter } from './fighter.js'
import { createFlair } from './flair.js'
import { createHud } from './hud.js'
import { ELEM, HUE, LIGHT, TEAM, U } from './units.js'

const { PI } = Math
const lerp = (a, b, t) => a + (b - a) * t
// 每招刀光：[起角, 止角, 半徑, 寬, 高度, 壓扁]
const SLASH = {
  jab1: [70, -30, 1.45, 0.4, 1.2, 0.7], jab2: [-70, 40, 1.5, 0.4, 1.2, 0.7], hook: [150, -50, 1.8, 0.8, 1.2, 0.8], kick: [-100, 30, 1.9, 0.6, 1.0, 0.75], spin: [200, -60, 2.1, 0.85, 1.25, 0.55],
  upper: [-110, 100, 1.9, 0.8, 1.4, 1.1], sweep: [190, -20, 2.0, 0.6, 0.35, 0.28], rush: [80, -60, 1.6, 0.7, 1.1, 0.8], fly: [100, -50, 1.8, 0.7, 1.1, 0.7], airJab: [100, -60, 1.5, 0.5, 1.1, 0.9], dive: [30, -110, 1.5, 0.6, 0.7, 1]
}
const number = (v) => String(Math.max(1, Math.round(v * 10)))

export function createView(THREE, canvas, { calm = false } = {}) {
  const stage = createPixelStage(THREE, canvas, { calm, minView: 262, maxView: 540 })
  const kit = createSpriteKit(stage)
  const fx = createPixelFx(stage, { slashes: 18 })
  const flair = createFlair(THREE, stage, fx)
  const arena = createArena(kit, stage, fx)
  const pic = (n, w, h, z) => kit.image(art(n), w, h, { z, normal: true }).show(false)
  const props = { bun: pic('bun', 32, 28, 15), chi: pic('chi', 28, 34, 15), chili: pic('chili', 28, 32, 15) }
  const chunks = Array.from({ length: 14 }, (_, i) => ({ s: pic(`rock${(i % 3) + 1}`, 48, 44, 16), life: 0, x: 0, y: 0, vx: 0, vy: 0, spin: 0 }))
  let chunkAt = 0
  // 噴飛的碎岩
  function chunk(x, vx, vy) {
    const c = chunks[chunkAt]
    chunkAt = (chunkAt + 1) % chunks.length
    Object.assign(c, { life: 1.1, x, y: 0.2, vx, vy, spin: fx.R(-9, 9) })
  }
  let actors = null
  let hud = null
  let size = null
  let dead = false
  const ready = loadCast(kit).then(async (cast) => {
    await stage.loaded()
    return cast
  }).then((cast) => {
    if (dead) return
    actors = [0, 1].map((i) => createFighter(kit, cast, i))
    hud = createHud(canvas, cast)
    if (size) hud.resize(...size)
  })

  const quad = (w, h, z, body, uniforms = {}) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { t: { value: 0 }, a: { value: 1 }, c: { value: new THREE.Color() }, s: { value: new THREE.Vector2(w * stage.ppm, h * stage.ppm) }, o: { value: new THREE.Vector2() }, ...uniforms },
      vertexShader: 'varying vec2 p; uniform vec2 s; void main(){ p = position.xy*s; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 p; uniform float t, a; uniform vec3 c; uniform vec2 s, o; ${GLSL} ${body}`
    }))
    m.scale.set(w, h, 1)
    m.visible = false
    m.frustumCulled = false
    m.renderOrder = z
    stage.scene.add(m)
    return m
  }
  const colour = (m, hex) => m.material.uniforms.c.value.setStyle(hex, THREE.LinearSRGBColorSpace)
  const place = (m, x, y) => m.position.set(stage.snap(x), stage.snap(y), 0)

  const marks = [0, 1].map((i) => {
    const m = quad(1.6, 0.3, 12, 'void main(){ float d = length(p/s)*2.; if (d > 1.) discard; float k = d > .7 ? .95 : .35; gl_FragColor = vec4(c*k, k); }')
    colour(m, TEAM[i])
    return m
  })
  // 防禦盾：越弱越紅
  const shields = [0, 1].map((i) => {
    const m = quad(2.5, 2.9, 30, `void main(){ vec2 q = p/(s*.5); float r = length(q); if (r > 1.) discard; vec2 h = vec2(p.x*.1, p.y*.115); h.x += mod(floor(h.y), 2.)*.5; vec2 f = abs(fract(h) - .5); float hex = step(.42, max(f.x, f.y));
      float v = smoothstep(.55, 1., r)*.75 + hex*.2*step(.35, r) + step(.93, r)*.5 + t*.6 + .06; v = ditherStep(v*(.55 + .45*a), 5.); vec3 k = mix(vec3(1.,.3,.25), c, a); k = mix(k, vec3(1.), min(1., t*.8 + step(.93, r)*.4)); gl_FragColor = vec4(k*v, v*.45); }`)
    colour(m, LIGHT[i])
    return m
  })
  const stars = [0, 1, 2, 3, 4, 5].map(() => quad(0.34, 0.34, 34, 'void main(){ vec2 q = abs(p); float d = q.x + q.y + min(q.x, q.y)*1.6; if (d > 6.5) discard; gl_FragColor = vec4(d < 4. ? vec3(1.,.98,.7) : vec3(1.,.72,.2), 1.); }'))
  const ORB = 'void main(){ float r = length(p)/(s.x*.5); float g = atan(p.y, p.x); float n = vnoise(vec2(g*3. + t*9., r*5. - t*14.)); float d = r/(a*(.75 + n*.3)); if (d > 1.) discard; vec3 k = d < .42 ? vec3(1.) : d < .62 ? vec3(1.,.95,.48) : d < .82 ? c : c*.55; gl_FragColor = vec4(k, d < .82 ? 1. : .5); }'
  const orbs = [0, 1, 2, 3].map(() => { const m = quad(2, 2, 33, ORB); colour(m, '#a06cff'); return m })
  const muzzle = quad(2.6, 2.6, 33, ORB)
  colour(muzzle, '#a06cff')
  // 龍捲：上寬下窄的旋轉風帶
  const funnels = [0, 1].map(() => quad(3.6, 4.6, 26, `void main(){ vec2 q = floor(p); float u = q.y/s.y + .5; float sway = sin(u*7. - t*11.)*7.*(.3 + u); float w = mix(10., 58., pow(u, .8)); float x = (q.x - sway)/w; if (abs(x) > 1. || u < 0.) discard;
    float front = sqrt(1. - x*x); float n = vnoise(vec2(x*2.6 - t*13., u*16.)); float k = fract(u*8. + front*.42 - t*2.4 + x*.22) + (n - .5)*.5; if (k < .3 || u > .9 + n*.12) discard; k += bayer(gl_FragCoord.xy)*.12; k -= abs(x)*.12;
    vec3 v = k > .92 ? vec3(.96,1.,.95) : k > .72 ? vec3(.62,.98,.78) : k > .5 ? vec3(.18,.72,.52) : vec3(.07,.34,.40); gl_FragColor = vec4(v, .94); }`))
  const beam = quad(1, 2.6, 32, `void main(){ float x = p.x + s.x*.5; float n = fbm(vec2(x*.03 - t*13., p.y*.07)) - .5; float w = s.y*.5*a*(.72 + n*.35); w *= smoothstep(0., 16., x + 6.);
    float d = abs(p.y + n*6.)/max(w, .01); if (d > 1.) discard; d += bayer(gl_FragCoord.xy)*.12; float st = step(.72, vnoise(vec2(x*.05 - t*24., floor(p.y/2.)*.7)));
    vec3 k = d < .2 ? vec3(1.) : d < .44 ? vec3(1.,.95,.48) : d < .74 ? vec3(.66,.44,1.) : vec3(.36,.18,.78); k = mix(k, vec3(1.), st*.45*step(d, .85)); gl_FragColor = vec4(k*.96, .85); }`)
  // 天雷落點
  const aims = [0, 1].map(() => { const m = quad(2, 0.5, 13, 'void main(){ float d = length(p/s)*2.; float q = 1. - t; if (d > 1.) discard; float k = d > .84 ? 1. : abs(d - q) < .1 ? .95 : .3; gl_FragColor = vec4(c*k, k); }'); colour(m, '#fff27a'); return m })
  // 炸彈：t 是引信剩餘比例，a 是發紅程度，o.x 是滾動角度
  const bomb = quad(1.4, 1.4, 24, `void main(){ vec2 q = floor(p) + .5; float r = length(q); float R = 19.; if (r > R) { gl_FragColor = vec4(0.); discard; }
    vec2 n = q/R; float l = n.x*-.45 + n.y*.7 + sqrt(max(0., 1. - dot(n, n)))*.55; vec3 k = l > .82 ? vec3(.62,.60,.86) : l > .5 ? vec3(.30,.27,.50) : l > .1 ? vec3(.17,.14,.32) : vec3(.09,.07,.19);
    vec2 w = mat2(cos(o.x), sin(o.x), -sin(o.x), cos(o.x))*q; if (abs(w.y) < 3.) k = l > .4 ? vec3(1.,.72,.25) : vec3(.72,.34,.16); if (length(w - vec2(0., 17.)) < 5.) k = vec3(.85,.75,.6);
    if (length(q - vec2(-7., 9.)) < 2.6) k = vec3(1.); k = mix(k, vec3(1.,.25,.12), a); if (r > R - 1.6) k = mix(vec3(.05,.02,.10), c, .85); gl_FragColor = vec4(k, 1.); }`)
  // 炸彈的落點與影子，還在畫面外時就先看得到
  const shade = quad(1.8, 0.4, 13, 'void main(){ float d = length(p/s)*2.; if (d > 1.) discard; float k = d > .78 ? .95 : .45*a; gl_FragColor = vec4(mix(vec3(.05,.02,.1), c, step(.78, d))*k, k); }')
  colour(shade, '#ff8a2a')
  let roll = 0
  // 裂地與落岩：從地面竄起的尖岩
  const spikes = Array.from({ length: 22 }, () => ({ life: 0, max: 1, m: quad(1, 1, 14, `void main(){ vec2 q = floor(p); float u = q.y/s.y + .5; float j = (vnoise(vec2(q.y*.16, t)) - .5)*.35; float w = (1. - u)*(.86 + j) + .03; float x = q.x/(s.x*.5); if (abs(x) > w || u > a) discard;
    float e = abs(x)/w; float f = x/w + (vnoise(q*.12 + t) - .5)*.8; vec3 k = f < -.25 ? vec3(1.,.86,.55) : f < .2 ? vec3(.80,.52,.24) : vec3(.42,.24,.26); if (vnoise(vec2(q.x*.3 + t, q.y*.1)) > .74) k = vec3(1.,.82,.30);
    if ((1. - e)*w*s.x*.5 < 1.3) k = vec3(.10,.05,.12); gl_FragColor = vec4(k, 1.); }`) }))
  let spikeAt = 0
  function spike(x, h, tilt = 0) {
    const s = spikes[spikeAt]
    spikeAt = (spikeAt + 1) % spikes.length
    const w = 0.55 + h * 0.28
    s.life = s.max = 0.6
    s.m.scale.set(w, h, 1)
    s.m.material.uniforms.s.value.set(w * 40, h * 40)
    s.m.material.uniforms.t.value = Math.random() * 50
    s.m.rotation.z = tilt
    place(s.m, x - Math.sin(tilt) * h * 0.5, h * 0.5 - 0.1)
    fx.dust(x, 0, 4, 1)
  }
  // 奧義：壓暗場景並放出集中線
  const cine = quad(44, 24, 11, `void main(){ vec2 d = p - o; float g = atan(d.y, d.x)*16.; float k = hash(vec2(floor(g), floor(t*15.))); float w = step(.58, k)*smoothstep(90. + k*120., 330., length(d))*smoothstep(.5, .2, abs(fract(g) - .5));
    float v = floor(a*.86*24. + .5)/24.; gl_FragColor = vec4(mix(vec3(.03,.01,.10), c, w*.9)*v, v); }`)

  let clock = 0
  let emitT = 0
  let ticks = 0
  let beamOf = -1
  const guardHit = [0, 0]
  const rampOf = (e) => (e.elem ? ELEM[e.elem] : null) ?? HUE[e.by] ?? 'fire'
  const callout = (s, x, y, bottom, big = 22) => fx.text(s, x, y, { size: big, vy: 1.6, g: 1.6, life: 0.85, top: '#ffffff', bottom })

  function impact(e, X, Y) {
    const c = rampOf(e)
    const { k } = e
    const a = e.move === 'upper' ? PI / 2 : e.dir > 0 ? 0.25 : PI - 0.25
    fx.star(X, Y, 0.6 + k * 1.05, c, { n: e.heavy ? 14 : 9, life: 0.16 + k * 0.12 })
    fx.glow(X, Y, 1.6 + k * 2.2, c, { life: 0.2 + k * 0.18, power: 0.35 + k * 0.25, light: 0.5 + k * 0.5 })
    fx.sparks(X, Y, 10 + Math.round(k * 24), c, { angle: a, spread: 0.75, speed: 10 + k * 13, life: 0.3 + k * 0.22 })
    fx.sparks(X, Y, 5 + Math.round(k * 9), 'white', { speed: 7 + k * 6, life: 0.22 })
    if (e.heavy) { fx.ring(X, Y, 1.7 + k * 2.2, c, { life: 0.26, thick: 2.5 }); stage.split(1 + k * 1.6) }
  }

  // 技能與奧義的光帶。body 跟著角色走，招式結束或被打斷就淡出
  const body = (f) => () => [f.x / U, f.y / U]
  const during = (f, state, fn = () => true) => () => f.state === state && fn()
  function specialFlair(f) {
    const { face } = f
    const c = ELEM[f.kind]
    if (f.kind === 'flame') {
      // 火龍繞身半圈後跟著拳頭往前竄
      flair.ribbon({ ramp: c, dragon: true, width: 0.42, life: 0.8, grow: 0.16, z: 22, path: (s, t) => { const q = Math.min(1, t / 0.14); const g = s * 8 - t * 20; const out = Math.max(0, t - 0.3 - s * 0.2); return [f.x / U + face * (lerp(-0.4, 1.35, q) - s * 2.9 + out * 11), f.y / U + 1.3 + Math.sin(g) * 0.5 * (0.25 + s) + out * out * 9] } })
      flair.ribbon({ ramp: c, width: 0.2, life: 0.5, z: 17, path: (s, t) => { const g = s * 9 - t * 24 + PI; return [f.x / U + face * (0.7 - s * 2.4), f.y / U + 1.1 + Math.sin(g) * 0.7 * (0.3 + s)] }, alive: during(f, 'special') })
    } else if (f.kind === 'wind') {
      for (let i = 0; i < 3; i += 1) flair.coil(body(f), { ramp: c, width: 0.26 - i * 0.04, life: 0.66, r: 1.5 - i * 0.2, y: 0.5 + i * 0.55, turns: 0.72, spin: 26, dir: face, phase: i * 2.1, flat: 0.2, z: i ? 17 : 34, alive: during(f, 'special') })
    } else if (f.kind === 'volt') {
      for (const i of [0, 1]) flair.coil(() => [f.x / U + face * 0.9, f.y / U + 1.3], { ramp: c, width: 0.14, life: 0.24, r: 1.1, y: 0, turns: 0.7, spin: 28, phase: i * PI, flat: i ? 0.9 : 0.35, alive: during(f, 'special') })
    } else for (let i = 0; i < 4; i += 1) chunk(f.x / U + fx.R(-1, 1), fx.R(-1, 1), fx.R(8, 12))
  }
  function skyFlair(f) {
    const { face } = f
    const c = ELEM[f.kind]
    const alive = during(f, 'airSkill', () => !f.stage)
    if (f.kind === 'flame') for (const i of [0, 1]) flair.ribbon({ ramp: c, dragon: !i, width: i ? 0.22 : 0.4, life: 1, z: i ? 17 : 34, grow: 0.12, alive, path: (s, t) => { const w = Math.sin(s * 9 - t * 26 + i * PI) * 0.5 * (0.15 + s); return [f.x / U + face * (0.75 - s * 1.9) + w * 0.7, f.y / U + 0.35 + s * 2.1 + w * face * 0.6] } })
    else if (f.kind === 'wind') for (let i = 0; i < 3; i += 1) flair.coil(body(f), { ramp: c, width: 0.26, life: 0.5, r: 1.2 + i * 0.2, y: 0.2 + i * 0.75, turns: 0.75, spin: 27, dir: face, phase: i * 2, flat: 0.22, z: i % 2 ? 17 : 34, alive })
    else if (f.kind === 'volt') flair.coil(body(f), { ramp: c, width: 0.14, life: 0.34, r: 0.7, y: 2.3, turns: 0.8, spin: 30, flat: 0.4, alive })
    else for (const i of [-1, 1]) flair.ribbon({ ramp: c, width: 0.24, life: 0.9, z: i < 0 ? 17 : 34, grow: 0.2, alive, path: (s, t) => [f.x / U + i * (0.25 + s * 0.5) + Math.sin(s * 6 - t * 18) * 0.12, f.y / U + 0.3 + s * 2.6] })
  }
  function chargeFlair(f) {
    // 特寫聚氣：光帶由腳邊盤旋而上
    const c = ELEM[f.kind]
    for (const i of [0, 1]) flair.coil(body(f), { ramp: c, dragon: f.kind === 'flame' && !i, width: f.kind === 'flame' ? 0.44 : 0.26, life: 0.95, r: 1.45, y: 0.4, rise: 2, turns: 1.15, spin: 10, phase: i * PI, flat: 0.26, z: i ? 17 : 34, grow: 0.3 })
  }

  function event(e, sim) {
    if (!actors) return
    const X = (e.x ?? 0) / U
    const Y = (e.y ?? 0) / U
    const f = sim.fighters[e.id]
    const m = actors[e.id]
    const fxX = f ? f.x / U : 0
    const fxY = f ? f.y / U : 0
    const kind = f ? ELEM[f.kind] : 'fire'
    const team = HUE[e.id]
    switch (e.type) {
      case 'round': hud.reset(); flair.stop(); break
      case 'pick': m.glow(1, '#ffffff'); fx.ring(fxX, 1, 1.8, team, { life: 0.3 }); fx.sparks(fxX, 1, 14, kind, { speed: 8 }); fx.dust(fxX, 0, 5); break
      case 'picked': fx.ring(fxX, 0.05, 2.6, kind, { squash: 0.3, life: 0.5, thick: 6 }); fx.pillar(fxX, 0, 6, 1.6, PI / 2, kind, 0.5); fx.glow(fxX, 1, 3, kind, { life: 0.5, light: 1.4 }); arena.cheer(0.6); break
      case 'jump': fx.dust(fxX, 0, 7, 0.9); m.impulse(4); break
      case 'land': fx.dust(fxX, 0, 6, 0.9); m.land(); break
      case 'dash': fx.dust(fxX - Math.sign(f.vx || f.face) * 0.3, 0, 8, 1.1); break
      case 'swing': {
        const s = SLASH[e.move]
        const heavy = !['jab1', 'jab2', 'airJab'].includes(e.move)
        const delay = { hook: 0.08, spin: 0.1, upper: 0.055, sweep: 0.09, kick: 0.08 }[e.move] ?? 0.04
        fx.slash(fxX + f.face * 0.3, fxY + s[4], { from: s[0], to: s[1], r: s[2], width: s[3], ramp: f.chili > 0 ? 'fire' : team, life: heavy ? 0.26 : 0.17, facing: f.face, squash: s[5], delay })
        // 屬性色的第二道刀光；連段越後面越大
        const grow = 1 + Math.min(4, f.combo) * 0.07
        if (heavy || f.combo) fx.slash(fxX + f.face * 0.2, fxY + s[4], { from: s[0] - 14 * Math.sign(s[1] - s[0]), to: s[1], r: s[2] * grow * 1.16, width: s[3] * 0.5, ramp: kind, life: heavy ? 0.32 : 0.2, facing: f.face, squash: s[5], delay: delay + 0.025 })
        if (e.move === 'spin' || e.move === 'hook') flair.coil(body(f), { ramp: kind, width: 0.2, life: 0.32, r: 1.35 * grow, y: s[4] - 0.1, turns: 0.6, spin: 21, dir: -f.face, phase: f.face > 0 ? PI : 0, flat: 0.3, alive: during(f, 'attack') })
        if (e.move === 'upper') flair.coil(body(f), { ramp: kind, width: 0.24, life: 0.38, r: 0.95, y: 0.2, rise: 6, turns: 0.9, spin: 19, dir: f.face, flat: 0.26, alive: during(f, 'attack') })
        if (e.move === 'upper') fx.dust(fxX, 0, 7, 1)
        break
      }
      case 'hit': {
        m.hit(1)
        m.react({ dir: e.dir, k: e.k, high: e.y - f.y > 58, move: e.move, heavy: e.heavy })
        if (e.move === 'throw') actors[e.by].slam()
        impact(e, X, Y)
        flair.accent(sim.fighters[e.by].kind, X, Y, e.dir, e.k)
        const last = e.move === 'finish' || e.move === 'duel'
        fx.text(number(e.dmg), f.x / U + e.dir * 0.3, f.y / U + 2.3, { size: 15 + Math.round(e.k * 12), vx: e.dir * (0.8 + e.k * 1.6), vy: 3.6 + e.k * 2, g: 9, life: 0.75, top: '#fffbe0', bottom: e.counter || e.dmg >= 10 ? '#ff5a3a' : '#ffb02a' })
        if (e.counter) callout('反擊！', X, Y + 1.8, '#ffb02a')
        else if (e.move === 'finish') callout('轟！', X, Y + 1.8, '#ff5a3a', 28)
        if (e.move === 'upper') fx.sparks(X, Y, 14, rampOf(e), { angle: PI / 2, spread: 0.2, speed: 20, life: 0.35, streak: 0.06 })
        if (e.elem === 'flame') for (let i = 0; i < 8; i += 1) fx.puff(X + fx.R(-0.7, 0.7), Y + fx.R(-0.5, 0.8), fx.R(0.15, 0.35), 'fire', { vy: 1.6, life: fx.R(0.25, 0.5) })
        if (e.elem === 'volt') for (let i = 0; i < 4; i += 1) fx.bolt(X, Y, X + fx.R(-2, 2), Y + fx.R(-1.2, 1.8), '#fff27a')
        if (e.elem === 'wind') fx.slash(X, Y, { from: 0, to: 300, r: 1.6, width: 0.5, ramp: ELEM.wind, life: 0.24, facing: e.dir, squash: 0.45 })
        if (e.elem === 'rock') { fx.crack(X, 0.02, 3, 'gold'); fx.dust(X, 0, 12, 1.5) }
        if (e.move === 'finish') {
          // 炎龍昇天：火龍繞著對手盤旋衝上天
          const s = e.dir
          flair.ribbon({ ramp: 'fire', dragon: true, width: 0.62, life: 1.15, grow: 0.5, path: (q, t) => { const w = t * 1.25 - q * 0.62; const g = w * 8.5 - 1.2; return [X + Math.sin(g) * (0.7 + Math.max(0, w) * 0.7) * s + w * 0.8 * s, Math.max(-0.4, 0.2 + w * 6)] } })
          fx.pillar(X, 0, 7, 1.8, PI / 2, 'fire', 0.45); fx.crack(X, 0.02, 6, 'fire')
        }
        if (last || e.dead) {
          fx.ring(X, Y, 6, rampOf(e), { life: 0.55, thick: 5 })
          fx.ring(X, Y, 4, 'white', { life: 0.4, thick: 3 })
          fx.sparks(X, Y, 50, rampOf(e), { speed: 19, life: 0.8, size: 3 })
          stage.flash(0.7)
        }
        stage.shake(0.1 + e.k * 0.42 + (e.dead ? 0.35 : 0))
        if (e.dead) stage.focus(X, Math.max(1.6, Y + 0.3), 0.85, 0.72)
        else if (e.k > 0.75) stage.focus(X, Math.max(1.7, Y + 0.4), 0.14, 0.88)
        hud.hurt(e.id, e.k)
        arena.cheer(0.12 + e.k * 0.4)
        break
      }
      case 'flurry': {
        m.hit(0.7, '#ffd45a')
        m.react({ dir: sim.fighters[e.by].face, k: 0, high: e.n % 2 === 0 })
        const a = fx.R(0, 360)
        fx.star(X, Y, fx.R(0.8, 1.2), 'fire', { n: 9, life: 0.14 })
        fx.slash(X - (sim.fighters[e.by].face) * 0.4, Y, { from: a, to: a + 190, r: fx.R(1.1, 1.8), width: 0.45, ramp: 'fire', life: 0.18, squash: fx.R(0.4, 0.9) })
        fx.sparks(X, Y, 8, 'fire', { angle: sim.fighters[e.by].face > 0 ? 0 : PI, spread: 0.9, speed: 14, life: 0.3 })
        fx.text(number(e.dmg), X + fx.R(-0.6, 0.6), 2.4, { size: 14, vx: fx.R(-1, 1), life: 0.5, bottom: '#ff7a2a' })
        stage.shake(0.12)
        stage.split(1)
        hud.hurt(e.id, 0.2)
        break
      }
      case 'guard': guardHit[e.id] = 1; m.react({ dir: -f.face, k: e.k * 0.4 }); fx.sparks(X, Y, 12, team, { speed: 9, life: 0.25 }); fx.ring(X, Y, 0.9 + e.k * 0.5, team, { life: 0.2 }); stage.shake(0.06 + e.k * 0.1); break
      case 'armor': hud.hurt(e.id, 0.2); m.react({ dir: -f.face, k: 0.1 }); m.glow(0.9, '#ffd45a'); fx.sparks(X, Y, 14, 'gold', { speed: 9 }); fx.ring(X, Y, 1.4, 'gold', { life: 0.25 }); fx.text(number(e.dmg), X, 2.5, { size: 15 }); break
      case 'parry':
        guardHit[e.id] = 1
        fx.star(X, Y, 2, 'ice', { n: 16, life: 0.32 })
        fx.ring(X, Y, 3.4, 'white', { life: 0.45, thick: 6 })
        fx.sparks(X, Y, 34, 'ice', { speed: 17, life: 0.45 })
        fx.glow(X, Y, 3.6, 'ice', { life: 0.4, light: 2 })
        callout('完美格擋！', fxX, 3, '#5fe6ff', 24)
        stage.focus(X, 1.9, 0.35, 0.78); stage.flash(0.35, '#c8fbff'); stage.shake(0.3); stage.split(3); arena.cheer(0.8)
        break
      case 'reflect': fx.star(X, Y, 1.5, 'ice', { n: 14, life: 0.25 }); fx.ring(X, Y, 2.4, 'ice', { life: 0.3 }); callout('反彈！', X, Y + 1.4, '#d9a0ff'); break
      case 'clash': fx.star(X, Y, 1.8, 'white', { n: 16, life: 0.26 }); fx.ring(X, Y, 2.8, 'gold', { life: 0.35 }); fx.sparks(X, Y, 24, 'gold', { speed: 15 }); callout('鏘！', X, Y + 1.5, '#ffb02a', 24); stage.shake(0.4); stage.split(3); break
      case 'duel':
        fx.star(X, Y, 2.4, 'white', { n: 18, life: 0.3 })
        fx.ring(X, Y, 4.4, 'fire', { life: 0.45 }); fx.ring(X, Y, 3, 'ice', { life: 0.45 })
        stage.flash(0.4); stage.shake(0.6); stage.split(3.5); arena.cheer(1.2)
        break
      case 'duelMash': fx.sparks(X, Y, 5, team, { speed: 13, life: 0.3 }); fx.star(X, Y, 0.8, team, { n: 8, life: 0.1 }); stage.shake(0.05); break
      case 'duelEnd': callout('拚贏了！', X, Y + 1.9, TEAM[e.id], 20); break
      case 'guardBreak':
        m.glow(1, '#ff9a8a')
        fx.star(X, Y, 2, 'fire', { n: 14 })
        for (let i = 0; i < 24; i += 1) fx.dot({ x: X, y: Y, vx: fx.R(-9, 9), vy: fx.R(-1, 10), g: 22, life: fx.R(0.4, 0.8), size: 4, ramp: team, ground: 0 })
        callout('破防！', fxX, 3, '#ff5a3a', 26)
        stage.shake(0.55); stage.focus(X, 1.8, 0.3, 0.82); arena.cheer(0.7)
        break
      case 'tech': fx.star(X, Y, 1.5, 'leaf'); fx.ring(X, Y, 2.4, 'white', { life: 0.3 }); callout('拆招！', X, 3, '#8fe04e', 24); stage.shake(0.25); arena.cheer(0.4); break
      case 'grab': callout('抓住！', fxX, 2.9, TEAM[e.id], 18); break
      case 'slam': fx.dust(X, 0, 12, 0.9 + e.k * 0.7); fx.crack(X, 0.02, 1.8 + e.k * 1.6, 'white'); fx.ring(X, 0.05, 1.6 + e.k, 'dust', { squash: 0.25 }); m.impulse(-4); stage.shake(0.14 + e.k * 0.18); break
      case 'wall':
        arena.wall(e.dir)
        fx.star(X, Y, 1.5, 'gold', { n: 12 }); fx.sparks(X, Y, 22, 'gold', { angle: e.dir > 0 ? PI : 0, spread: 1, speed: 14 })
        for (let i = 0; i < 12; i += 1) fx.dot({ x: X, y: Y + fx.R(-1, 1.5), vx: -e.dir * fx.R(1, 7), vy: fx.R(1, 7), g: 20, life: fx.R(0.4, 0.9), size: 4, ramp: 'dust', glow: 0, ground: 0 })
        callout('撞！', X - e.dir * 1.2, Y + 1.4, '#ffb02a')
        m.hit(0.8); hud.hurt(e.id, 0.3)
        if (e.dmg) fx.text(number(e.dmg), X - e.dir * 0.8, Y + 0.9, { size: 16 })
        stage.shake(0.45); arena.cheer(0.4)
        break
      case 'special': specialFlair(f); fx.ring(fxX, 0.05, 2.2, kind, { squash: 0.3, life: 0.35, thick: 5 }); fx.glow(fxX, fxY + 1, 2.2, kind, { life: 0.3, light: 1.2 }); break
      case 'airSkill': skyFlair(f); fx.ring(fxX, fxY + 1, 1.8, kind, { life: 0.25, thick: 4 }); fx.glow(fxX, fxY + 1, 2, kind, { life: 0.25, light: 1.1 }); if (e.kind !== 'volt') fx.puff(fxX, fxY, 0.3, 'dust', { life: 0.3 }); break
      case 'blast':
        if (e.kind === 'flame') {
          fx.star(X, 0.4, 1.6, 'fire', { n: 13, life: 0.24 }); fx.ring(X, 0.1, 3, 'fire', { squash: 0.3, life: 0.35, thick: 5 }); fx.crack(X, 0.02, 2.6, 'fire')
          for (let i = 0; i < 12; i += 1) fx.puff(X + fx.R(-1.3, 1.3), fx.R(0.1, 0.7), fx.R(0.18, 0.4), 'fire', { vy: 2, life: fx.R(0.25, 0.5) })
        } else if (e.kind === 'volt') {
          for (let i = 0; i < 4; i += 1) fx.bolt(X + fx.R(-0.8, 0.8), 9, X, 0.1, i ? '#d9a0ff' : '#ffffff', { w: i ? 2 : 6, life: 0.16 + i * 0.04 })
          fx.pillar(X, 0, 9, 1.1, PI / 2, ELEM.volt, 0.24); fx.star(X, 0.2, 1.6, ELEM.volt, { n: 12 }); fx.ring(X, 0.1, 2.8, ELEM.volt, { squash: 0.3, life: 0.3 }); fx.crack(X, 0.02, 2.4, ELEM.volt); stage.flash(0.2, '#f0e0ff')
        } else {
          fx.star(X, 0.2, 1.8, 'gold', { n: 14 }); fx.crack(X, 0.02, 5, 'gold'); fx.ring(X, 0.1, 4.6, 'gold', { squash: 0.24, life: 0.4, thick: 6 }); fx.dust(X, 0, 14, 1.6)
          for (const s of [-1, 1]) for (let i = 1; i <= 2; i += 1) spike(X + s * i * 1.05, 1.3 - i * 0.25, -s * 0.2)
          stage.split(2)
        }
        stage.shake(0.4)
        break
      case 'burst':
        fx.ring(X, Y, 5, 'white', { life: 0.35, thick: 6 }); fx.ring(X, Y, 3.4, team, { life: 0.45, thick: 5 }); fx.star(X, Y, 1.7, team, { n: 18, life: 0.26 });
        fx.sparks(X, Y, 44, team, { speed: 18, life: 0.5 }); fx.dust(X, 0, 12, 1.6)
        callout('爆氣！', X, Y + 2.2, TEAM[e.id], 28)
        m.glow(1, '#ffffff'); stage.flash(0.18); stage.shake(0.5); stage.split(2); stage.focus(X, Math.max(1.8, Y), 0.2, 0.84); arena.cheer(0.9)
        break
      case 'bombDrop': arena.cheer(0.5); break
      case 'bombLand': fx.dust(X, 0, 5, 0.8); stage.shake(0.05); break
      case 'bombHit':
        fx.star(X, Y, 1.4, HUE[e.id] ?? 'white', { n: 12, life: 0.18 }); fx.ring(X, Y, 2, HUE[e.id] ?? 'white', { life: 0.25 }); fx.sparks(X, Y, 18, 'gold', { speed: 13, life: 0.3 })
        if (e.rally > 1) callout(`${e.rally} 回合`, X, Y + 1.5, '#ffd45a', 18 + Math.min(12, e.rally * 2))
        stage.shake(0.16 + Math.min(0.3, e.rally * 0.04)); arena.cheer(0.15 + e.rally * 0.08)
        break
      case 'boom':
        fx.star(X, Y + 0.4, 3, 'fire', { n: 18, life: 0.32 }); fx.glow(X, Y + 0.4, 4.5, 'fire', { life: 0.5, power: 1, light: 2.2 }); fx.ring(X, Y + 0.4, 5.5, 'fire', { life: 0.4, thick: 7 }); fx.ring(X, Y + 0.4, 3.6, 'white', { life: 0.28, thick: 4 })
        for (let i = 0; i < 22; i += 1) fx.puff(X + fx.R(-1.6, 1.6), Y + fx.R(-0.2, 2), fx.R(0.25, 0.6), i % 3 ? 'fire' : 'dust', { vy: fx.R(1, 3), life: fx.R(0.35, 0.8) })
        fx.sparks(X, Y + 0.4, 46, 'fire', { speed: 19, life: 0.6, size: 3 }); fx.crack(X, 0.02, 5, 'fire'); fx.dust(X, 0, 14, 1.8)
        callout('轟！', X, Y + 3, '#ff5a3a', 34)
        stage.flash(0.55, '#ffe0a0'); stage.shake(0.9); stage.split(3.5); arena.cheer(1)
        break
      case 'noGauge': fx.puff(fxX + f.face * 0.5, fxY + 1.5, 0.14, 'dust'); break
      case 'ultimate':
        chargeFlair(f)
        fx.star(fxX, fxY + 1.1, 2.6, kind, { n: 18, life: 0.45 })
        fx.ring(fxX, fxY + 1.1, 5, kind, { life: 0.6, thick: 8 })
        fx.ring(fxX, 0.05, 3.6, kind, { squash: 0.25, life: 0.6, thick: 6 })
        fx.sparks(fxX, 0.3, 40, kind, { angle: PI / 2, spread: 1.2, speed: 14, life: 0.8, g: -4 })
        for (let i = 0; i < 5; i += 1) fx.bolt(fxX, fxY + 1.1, fxX + Math.cos(i * 1.3) * 3, fxY + 1.1 + Math.sin(i * 1.3) * 2.4, FIGHTERS[e.kind].glow, { w: 3, life: 0.35 })
        stage.focus(fxX + f.face * 0.6, fxY + 1.5, 0.8, 0.62); stage.flash(0.45, FIGHTERS[e.kind].glow); stage.shake(0.4); arena.cheer(1.3)
        break
      case 'shoot':
        if (e.kind === 'orb') { const s = sim.shots.at(-1); if (s) for (const i of [0, 1]) flair.coil(() => [s.x / U, s.y / U], { ramp: ELEM.volt, width: 0.13, life: 2.2, r: 0.85, y: 0, turns: 0.42, spin: 20, phase: i * PI, dir: i ? 1 : -1, flat: 0.5, z: i ? 17 : 34, alive: () => !s.gone }); fx.ring(fxX + f.face * 1.1, 1.3, 1.5, ELEM.volt, { life: 0.25 }); fx.star(fxX + f.face * 1.1, 1.3, 1, ELEM.volt) }
        if (e.kind === 'quake') { stage.shake(0.4); fx.crack(X, 0.02, 4, 'gold'); fx.dust(X, 0, 14, 1.5); fx.star(X, 0.2, 1.3, 'gold') }
        if (e.kind === 'tornado') { const s = sim.shots.at(-1); if (s) for (let i = 0; i < 3; i += 1) flair.coil(() => [s.x / U, 0], { ramp: ELEM.wind, width: 0.3, life: 2.6, r: 1.1 + i * 0.5, y: 0.5 + i * 1.25, turns: 0.7, spin: 17 - i * 2, phase: i * 2.2, flat: 0.2, z: i === 1 ? 17 : 34, alive: () => !s.gone }); fx.ring(fxX + f.face, 1.3, 3.2, ELEM.wind, { life: 0.4 }); fx.dust(fxX + f.face, 0, 14, 1.4); stage.shake(0.3) }
        break
      case 'shotEnd': case 'shotClash': if (e.kind !== 'quake') { const c = e.kind === 'tornado' ? ELEM.wind : ELEM.volt; fx.star(X, Y, 1.2, c); fx.ring(X, Y, 2, c, { life: 0.3 }); fx.sparks(X, Y, 18, c, { speed: 11 }) } break
      case 'beam': beamOf = e.id; for (const i of [0, 1]) flair.ribbon({ ramp: ELEM.volt, width: 0.2, life: 1, grow: 0.1, z: i ? 31 : 34, alive: during(f, 'ultimate', () => f.t < 1.15), path: (s, t) => [f.x / U + f.face * (1.1 + (1 - s) * 9), f.y / U + 1.35 + Math.sin(s * 15 + t * 30 + i * PI) * 0.85] }); stage.shake(0.6); stage.flash(0.4, '#fff8c0'); fx.ring(fxX + f.face, 1.35, 3.6, ELEM.volt, { thick: 8, life: 0.45 }); break
      case 'quake':
        stage.shake(1); stage.flash(0.4, '#ffe0a0'); stage.split(3.5)
        fx.star(X, 0.3, 3, 'gold', { n: 18, life: 0.4 }); fx.glow(X, 0.6, 5, 'gold', { life: 0.6, power: 1, light: 2.2 })
        fx.crack(X, 0.02, 11, 'gold', 0.9); fx.ring(X, 0.1, 8, 'gold', { squash: 0.22, life: 0.6, thick: 9 }); fx.dust(X, 0, 18, 2)
        callout('崩！', X, 3.6, '#ff8a2a', 32)
        for (let i = 1; i <= 5; i += 1) for (const s of [-1, 1]) spike(X + s * i * 0.95, 2.1 - i * 0.24, -s * (0.1 + i * 0.05))
        for (let i = 0; i < 12; i += 1) chunk(X + fx.R(-1, 1), (i % 2 ? 1 : -1) * fx.R(1, 8), fx.R(8, 17))
        for (const s of [-1, 1]) flair.ribbon({ ramp: 'gold', width: 0.4, life: 0.5, grow: 0.2, path: (q, t) => { const w = Math.min(1, t * 3) - q * 0.4; return [X + s * w * 5.4, Math.max(-0.3, 0.2 + Math.sin(Math.max(0, w) * PI) * 1.7)] } })
        fx.ring(X, 0.1, 5, 'white', { squash: 0.22, life: 0.45, thick: 5, delay: 0.12 })
        break
      case 'gaugeFull': fx.ring(fxX, fxY + 1, 2.4, 'gold', { life: 0.5 }); fx.glow(fxX, fxY + 1, 2.6, 'gold', { life: 0.5, light: 1.4 }); fx.sparks(fxX, fxY + 1, 26, 'gold', { speed: 9, life: 0.6, g: 4 }); break
      case 'item': {
        const [s, c] = { bun: ['回血！', '#8fe04e'], chi: ['能量！', '#5fc8ff'], chili: ['好辣！', '#ff5a3a'] }[e.kind]
        fx.ring(X, Y, 2, 'gold', { life: 0.35 }); fx.sparks(X, Y, 24, 'gold', { speed: 9, life: 0.5, g: 3 })
        callout(s, fxX, 3, c)
        break
      }
      case 'sudden': stage.flash(0.5, '#ff5a3a'); stage.shake(0.5); break
      case 'cheer': case 'ko': arena.cheer(1.4); break
      default:
    }
  }

  // 持續性特效固定每秒 60 次，與螢幕更新率無關
  function emit(sim) {
    ticks += 1
    for (const f of sim.fighters) {
      const x = f.x / U
      const y = f.y / U
      const c = ELEM[f.kind]
      if (f.chili > 0) fx.dot({ x: x + fx.R(-0.5, 0.5), y: y + fx.R(0.2, 2), vy: fx.R(2, 4), life: 0.35, size: 3, ramp: 'fire', glow: 0.6 })
      if (f.gauge >= RULES.gauge && ticks % 2) fx.dot({ x: x + fx.R(-0.6, 0.6), y: y + fx.R(0, 0.8), vy: fx.R(2, 5), life: 0.4, size: 2, ramp: 'gold', glow: 0.6 })
      if (f.state === 'air' && Math.hypot(f.vx, f.vy) > 420 && ticks % 2) fx.puff(x, y + 1, fx.R(0.08, 0.16), 'dust', { life: 0.32 })
      if (f.hp > 0 && f.hp <= 25 && ticks % 26 === 0) fx.puff(x + f.face * 0.2, y + 2.1, 0.12, 'dust', { vy: 1.4, life: 0.5 })
      if (f.walk && f.ground && ticks % 14 === 0) fx.puff(x, 0.05, 0.08, 'dust', { life: 0.25 })
      if (f.state === 'airSkill' && !f.stage) {
        stage.light(x, y + 1, FIGHTERS[f.kind].glow, 3, 0.9, 0.05)
        if (f.kind === 'flame') { for (let i = 0; i < 3; i += 1) fx.dot({ x: x + fx.R(-0.3, 0.3), y: y + fx.R(0.2, 1.4), vx: -f.face * fx.R(2, 8), vy: fx.R(2, 9), life: 0.32, size: 4, ramp: 'fire', glow: 0.5 }); if (ticks % 2) fx.puff(x - f.face * 0.4, y + 1.1, fx.R(0.16, 0.32), 'fire', { life: 0.28 }) }
        else if (f.kind === 'wind') { if (ticks % 5 === 0) fx.slash(x, y + fx.R(0.7, 1.4), { from: 0, to: 300, r: 1.8, width: 0.5, ramp: c, life: 0.18, facing: f.face, squash: 0.34 }); fx.dot({ x: x + fx.R(-1, 1), y, vx: fx.R(-3, 3), vy: fx.R(-6, -2), life: 0.3, size: 2, streak: 0.05, ramp: c }) }
        else if (f.kind === 'volt') { if (f.t < 0.34) { fx.gather(x + f.face * 0.5, y + 1.8, c, 1.4, 2); if (ticks % 4 === 0) fx.bolt(f.aim / U + fx.R(-0.7, 0.7), 0.1, f.aim / U + fx.R(-0.7, 0.7), fx.R(0.8, 1.6), '#fff27a', { w: 1, life: 0.08 }) } }
        else fx.dot({ x: x + fx.R(-0.7, 0.7), y: y + fx.R(0, 2), vy: 10, life: 0.26, size: 3, streak: 0.09, ramp: 'gold' })
      }
      if (f.state === 'special' || f.state === 'ultimate') {
        const ult = f.state === 'ultimate'
        stage.light(x + f.face * 0.6, y + 1.2, FIGHTERS[f.kind].glow, 3.4, 0.9, 0.05)
        if (f.kind === 'flame' && Math.abs(f.vx) > 100) {
          for (let i = 0; i < 3; i += 1) fx.dot({ x: x + f.face * 0.5, y: y + fx.R(0.4, 1.9), vx: -f.face * fx.R(3, 10), vy: fx.R(0, 2), life: 0.32, size: 4, ramp: 'fire', glow: 0.5 })
          if (ticks % 2) fx.puff(x - f.face * 0.4, y + fx.R(0.5, 1.6), fx.R(0.14, 0.3), 'fire', { life: 0.26 })
        }
        if (f.kind === 'wind' && f.t < 0.64 && ticks % 5 === 0) fx.slash(x, y + fx.R(0.8, 1.5), { from: 0, to: 300, r: 1.8, width: 0.5, ramp: c, life: 0.18, facing: f.face, squash: 0.34 })
        if (f.kind === 'volt') { if (f.t < 0.2) fx.gather(x + f.face, y + 1.3, c, 1.8, ult ? 4 : 2); else if (ticks % 4 === 0) fx.bolt(x + f.face, y + 1.3, x + f.face * fx.R(1, 2.4), y + fx.R(0.2, 2.6), '#fff27a') }
        if (f.kind === 'rock') { if (!ult && f.t < 0.3) fx.gather(x, y + 2.2, 'gold', 1.6, 2); else if (ult && f.stage === 1) fx.dot({ x: x + fx.R(-0.6, 0.6), y: y + fx.R(0, 2), vy: f.vy > 0 ? -4 : 8, life: 0.28, size: 3, streak: 0.08, ramp: 'gold' }) }
      }
    }
    for (const s of sim.shots) {
      const x = s.x / U
      if (s.kind === 'orb') { fx.dot({ x: x + fx.R(-0.2, 0.2), y: s.y / U + fx.R(-0.35, 0.35), vx: -s.dir * 3, life: 0.35, size: 3, ramp: ELEM.volt, glow: 0.5 }); if (ticks % 4 === 0) fx.bolt(x, s.y / U, x + fx.R(-1, 1), s.y / U + fx.R(-1, 1), '#fff27a', { w: 1, life: 0.08 }); stage.light(x, s.y / U, '#c8a0ff', 3, 1, 0.03) }
      if (s.kind === 'tornado') { fx.dot({ x: x + fx.R(-1, 1), y: fx.R(0.1, 3.4), vx: fx.R(-7, 7), vy: fx.R(1, 5), life: 0.4, size: 2, streak: 0.05, ramp: ELEM.wind }); if (ticks % 4 === 0) fx.dust(x, 0, 2, 1.2); stage.light(x, 1.6, '#8fffc8', 3.6, 0.8, 0.03) }
      if (s.kind === 'quake' && ticks % 4 === 0) { spike(x, 0.9 + s.t * 1.1, -s.dir * fx.R(0, 0.25)); if (ticks % 8 === 0) chunk(x, s.dir * fx.R(1, 4), fx.R(6, 10)); stage.shake(0.07) }
    }
    if (sim.duel) { const x = sim.duel.x / U; if (ticks % 3 === 0) fx.sparks(x, 1.4, 3, ticks % 2 ? 'fire' : 'ice', { speed: 12, life: 0.25 }); stage.light(x, 1.4, '#ffe27a', 3.4, 1, 0.03) }
    if (sim.bomb) {
      const b = sim.bomb
      const a = roll + PI / 2
      fx.dot({ x: b.x / U + Math.cos(a) * 0.55, y: b.y / U + 0.5 + Math.sin(a) * 0.55, vx: fx.R(-3, 3), vy: fx.R(1, 5), life: 0.25, size: 3, ramp: 'fire', glow: 0.8 })
      if (b.by >= 0) fx.dot({ x: b.x / U, y: b.y / U + 0.5 + fx.R(-0.3, 0.3), vx: -b.vx / U * 0.2, life: 0.3, size: 4, ramp: HUE[b.by], glow: 0.5 })
      stage.light(b.x / U, b.y / U + 0.6, '#ff9a3a', 2.6, 0.9, 0.03)
    }
    if (sim.item && ticks % 3 === 0) fx.dot({ x: sim.item.x / U + fx.R(-0.4, 0.4), y: sim.item.y / U + fx.R(0.2, 1), vy: fx.R(1, 2.4), life: 0.5, size: 2, ramp: 'gold', glow: 0.6 })
    if (sim.phase === 'ko' && Math.max(...sim.wins) >= RULES.wins && ticks % 2) fx.dot({ x: stage.cam.x + fx.R(-8, 8), y: 7, vx: fx.R(-1, 1), vy: -2.6, sway: 8, life: 3, size: 3, glow: 0, ramp: [fx.pick(['#ffd45a', '#ff4a5a', '#5fe6ff', '#d9a0ff']), '#ffb02a', '#c22a3a', '#3a8cff'] })
  }

  function frame(sim, dt, alpha, real) {
    if (!actors) return
    clock += dt
    const [a, b] = sim.fighters
    const step = sim.freeze > 0 ? 0 : dt
    arena.update(sim, dt, clock)
    sim.fighters.forEach((f, i) => {
      const act = actors[i]
      act.hidden = sim.phase === 'select'
      // 被光砲打中的人畫在光束前面，才看得清楚
      act.front = beamOf === 1 - i || f.state === 'burst'
      act.update(f, sim, step, real, clock, alpha)
      const lift = f.y / U
      marks[i].visible = f.hp > 0 && !act.hidden
      place(marks[i], act.x, 0.02)
      marks[i].scale.set(1.6 / (1 + lift * 0.3), 0.3, 1)
      aims[i].visible = f.state === 'airSkill' && f.kind === 'volt' && f.t < 0.34
      if (aims[i].visible) { aims[i].material.uniforms.t.value = f.t / 0.34; place(aims[i], f.aim / U, 0.02) }
      const guard = f.state === 'guard' || f.state === 'block'
      shields[i].visible = guard
      guardHit[i] = Math.max(0, guardHit[i] - dt * 6)
      if (guard) {
        const u = shields[i].material.uniforms
        u.a.value = Math.max(0, f.guard / 100)
        u.t.value = Math.max(guardHit[i], f.guardT < 0.12 ? 0.6 : 0)
        place(shields[i], act.x, act.y + 1.15)
        stage.light(act.x, act.y + 1, LIGHT[i], 2.6, 0.45)
      }
      for (let k = 0; k < 3; k += 1) {
        const s = stars[i * 3 + k]
        s.visible = f.state === 'dizzy'
        place(s, act.x + Math.cos(clock * 5 + k * 2.09) * 0.6, act.y + 2.5 + Math.sin(clock * 5 + k * 2.09) * 0.14)
      }
    })
    emitT += step
    while (emitT > 1 / 60) { emitT -= 1 / 60; emit(sim) }

    // 飛行道具
    orbs.forEach((m) => { m.visible = false })
    funnels.forEach((m) => { m.visible = false })
    let oi = 0
    let ti = 0
    for (const s of sim.shots) {
      const x = lerp(s.px ?? s.x, s.x, alpha) / U
      const m = s.kind === 'orb' ? orbs[oi++] : s.kind === 'tornado' ? funnels[ti++] : null
      if (!m) continue
      m.visible = true
      m.material.uniforms.t.value = clock
      if (s.kind === 'orb') { m.material.uniforms.a.value = 0.72 + Math.sin(clock * 40) * 0.08; place(m, x, s.y / U) } else place(m, x, 2.2)
    }
    for (const s of spikes) {
      s.life -= step
      s.m.visible = s.life > 0
      const u = 1 - s.life / s.max
      s.m.material.uniforms.a.value = u < 0.12 ? u / 0.12 : u > 0.6 ? 1 - (u - 0.6) / 0.4 : 1.1
    }
    for (const c of chunks) {
      if (c.life <= 0) continue
      c.life -= step
      c.vy -= 26 * step
      c.x += c.vx * step
      c.y += c.vy * step
      if (c.y < 0.3 && c.vy < 0) { c.y = 0.3; c.vy *= -0.4; c.vx *= 0.6; c.spin *= 0.5 }
      c.s.u.rot.value += c.spin * step
      c.s.u.alpha.value = Math.min(1, c.life * 3)
      c.s.show(c.life > 0).at(c.x, c.y)
    }
    const bo = sim.bomb
    bomb.visible = shade.visible = !!bo
    if (bo) {
      roll -= (bo.vx / U / 0.48) * step
      const u = bomb.material.uniforms
      place(shade, lerp(bo.px ?? bo.x, bo.x, alpha) / U, 0.02)
      const hurry = bo.fuse < 2 ? 22 : bo.fuse < 4 ? 11 : 5
      u.a.value = Math.sin(clock * hurry) > 0.55 ? 0.75 : 0
      u.o.value.set(roll, 0)
      colour(bomb, bo.by >= 0 ? TEAM[bo.by] : '#ffe27a')
      place(bomb, lerp(bo.px ?? bo.x, bo.x, alpha) / U, lerp(bo.py ?? bo.y, bo.y, alpha) / U + 0.46)
    }
    const bf = beamOf >= 0 ? sim.fighters[beamOf] : null
    const firing = !!bf && bf.state === 'ultimate' && bf.t < 1.2
    const caster = firing ? bf : sim.fighters.find((f) => f.kind === 'volt' && f.state === 'ultimate' && f.t < 0.2)
    beam.visible = firing
    muzzle.visible = !!caster
    if (caster) {
      const act = actors[caster.id]
      const hx = act.x + caster.face * 1.05
      place(muzzle, hx, act.y + 1.35)
      muzzle.material.uniforms.t.value = clock
      muzzle.material.uniforms.a.value = firing ? 0.85 + Math.sin(clock * 50) * 0.1 : 0.15 + caster.t * 2.5
      if (firing) {
        const len = 24
        beam.scale.set(bf.face * len, 2.6, 1)
        place(beam, hx + (bf.face * len) / 2, act.y + 1.35)
        beam.material.uniforms.s.value.set(len * 40, 2.6 * 40)
        beam.material.uniforms.t.value = clock
        beam.material.uniforms.a.value = Math.min(1, (bf.t - 0.2) / 0.08) * Math.min(1, (1.2 - bf.t) / 0.12)
        for (const k of [2, 6, 10]) stage.light(hx + bf.face * k, 1.6, '#e0c0ff', 4, 1)
        stage.shake(0.03)
      }
    } else beamOf = -1

    const it = sim.item
    for (const k in props) props[k].show(!!it && it.kind === k && (it.t < 9 || Math.sin(clock * 22) > 0))
    if (it) {
      const y = it.y / U + 0.5 + (it.y ? 0 : Math.sin(clock * 4) * 0.08)
      props[it.kind].at(it.x / U, y).edge('#ffe27a', 0.6 + 0.4 * Math.sin(clock * 8))
      stage.light(it.x / U, y, '#ffd45a', 2.6, 0.8)
    }

    const act = sim.fighters.find((f) => f.state === 'ultimate')
    const cu = cine.material.uniforms
    cu.a.value = Math.max(0, Math.min(1, cu.a.value + (sim.phase === 'select' ? 0.8 - cu.a.value : sim.cine ? real * 9 : act ? (0.62 - cu.a.value) * Math.min(1, real * 9) : -real * 4)))
    cu.t.value = clock
    cine.visible = cu.a.value > 0.02
    cine.position.set(stage.cam.x, stage.cam.y, 0)
    if (sim.phase === 'select') { colour(cine, '#4a2a9a'); cu.o.value.set(0, 0) }
    if (act) { colour(cine, FIGHTERS[act.kind].color); cu.o.value.set((act.x / U - stage.cam.x) * 40, (act.y / U + 1 - stage.cam.y) * 40) }

    // 鏡頭：兩人靠近就拉近，跳高時一起往上
    const asp = stage.vw / stage.vh
    const pick = sim.phase === 'select'
    const dist = Math.abs(actors[0].x - actors[1].x)
    const high = Math.max(actors[0].y, actors[1].y)
    let view = pick ? 300 : Math.max(270, ((dist + 5.2) / asp) * 40, (high * 1.2 + 4.8) * 40)
    let tx = (actors[0].x + actors[1].x) / 2
    // 腳底固定在畫面下方約兩成的位置，不被能量格擋住
    let ty = view / 80 - (pick ? 3.4 : view * 0.0047)
    // 手機：擂台抬高，下方留給搖桿與按鍵
    if (isTouch && !pick) { view = Math.min(Math.max(view, 290) * 1.08, 1000 / asp); ty = view * (1 / 80 - 0.36 / 40) }
    // 崩山落岩跳得最高：鏡頭跟快一點並往上抬，人才不會跑出畫面或被血條蓋住
    const leap = sim.fighters.some((f) => f.state === 'ultimate' && f.kind === 'rock' && !f.ground)
    if (leap) ty = Math.max(ty, high + 2.4 - view * 0.0075)
    if (sim.phase === 'over' && sim.winner >= 0) { view = 262; tx = actors[sim.winner].x; ty = view / 80 - 1.1 }
    const lim = Math.max(0, 12.5 - (view * asp) / 80)
    stage.look(Math.max(-lim, Math.min(lim, tx)), ty, view, leap ? 11 : 5.5)
    fx.update(dt)
    flair.update(dt)
    hud.update(sim, real, clock)
    stage.render(dt, real)
  }

  return {
    event, frame, stage, ready,
    get hud() { return hud },
    // 手機：點選角卡，回傳角色代號
    cardAt: (clientX, clientY) => hud?.cardAt(clientX, clientY) ?? '',
    resize(w, h, ratio) { size = [w, h, ratio]; stage.resize(w, h, ratio); hud?.resize(w, h, ratio) },
    reset() { hud?.reset(); flair.stop(); beamOf = -1 },
    dispose() { dead = true; hud?.dispose(); stage.dispose() }
  }
}
