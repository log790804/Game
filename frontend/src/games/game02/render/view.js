// 把模擬狀態畫成像素畫面，並把事件轉成特效、鏡頭與光源。
import { createPixelStage, GLSL } from '@/shared/pixel/stage'
import { createSpriteKit } from '@/shared/pixel/sprite'
import { createPixelFx } from '@/shared/pixel/fx'
import { createSway } from '@/shared/pixel/swing'
import { createShapes, TYPE, HUE } from './shapes'
import { ATLAS } from './art'
import { FIELD, HALF, OFFSET, ROLL, BEAM, BOSS, RULES } from '../sim'

const RAMP = ['fire', 'ice']
const TINT = ['#ff5a4a', '#4aa8ff']
const SMOKE = [['#8a6a94', '#664c7c', '#473460', '#302246'], ['#6a80a8', '#4a5f8a', '#33446c', '#22304f']]
const BOOM = { grunt: 0.62, comet: 0.6, raider: 0.9, drone: 0.95, heavy: 1.3, meteor: 1.8, boss: 2.8 }
export const ITEM_NAMES = { power: '火力提升', missile: '追蹤飛彈', shield: '護盾', energy: '能量' }
// 母艦缺口位置，與 g02_air.py 的 wreck 相同
const WRECK = [[[0.32, 0.35], [-0.75, 0.4], [0.85, -0.05]], [[0.7, 0.6], [-0.5, -0.75], [-0.25, 0.35]]]
const { PI } = Math

export function createView(THREE, canvas, { calm = false } = {}) {
  const stage = createPixelStage(THREE, canvas, { calm, minView: 300, maxView: 592, bloom: 0.5 })
  const kit = createSpriteKit(stage)
  const fx = createPixelFx(stage, { z: 40 })
  const haze = createPixelFx(stage, { z: 13 }) // 煙塵畫在機體後面，不遮住戰機與子彈
  const { R } = fx
  Object.assign(stage.cam, { x: 0, y: FIELD.h / 2, view: 360 })
  stage.uniforms.ambient.value.setRGB(0.92, 0.9, 1)

  const kick = [{ x: 0, y: 0, k: 0 }, { x: 0, y: 0, k: 0 }]
  const X = (i, x) => x + (i ? OFFSET : -OFFSET) + kick[i].x
  const Y = (i, y) => y + kick[i].y
  // 只晃動受影響的空域，不干擾另一位玩家
  const jolt = (i, k) => { kick[i].k = Math.min(1, kick[i].k + k * (calm ? 0.2 : 1)) }

  const quad = (w, h, z, uniforms, body) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { t: { value: 0 }, s: { value: new THREE.Vector2(w * stage.ppm, h * stage.ppm) }, ...uniforms },
      vertexShader: 'varying vec2 p; uniform vec2 s; void main(){ p = position.xy*s; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 p; uniform float t; uniform vec2 s; ${GLSL} ${body}`
    }))
    m.scale.set(w, h, 1)
    m.renderOrder = z
    m.frustumCulled = false
    stage.scene.add(m)
    return m
  }

  // 夜空雲海：三層雲以不同速度捲動，由光照差算出立體感
  const SKY = `uniform float side, heat, dark;
    float cloud(vec2 q){ return vnoise(q)*.5 + vnoise(q*2.03 + 11.)*.28 + vnoise(q*4.1 + 5.)*.15 + vnoise(q*8.3)*.07; }
    vec3 shade(float v){ vec3 a = mix(vec3(.09,.05,.19), vec3(.04,.07,.2), side), b = mix(vec3(.23,.1,.33), vec3(.08,.17,.4), side), c = mix(vec3(.45,.2,.45), vec3(.16,.34,.6), side), d = mix(vec3(.72,.4,.52), vec3(.38,.6,.8), side);
      return v < .33 ? mix(a, b, v*3.) : v < .66 ? mix(b, c, v*3. - 1.) : mix(c, d, v*3. - 2.); }
    void main(){ vec2 q = floor(p) + vec2(side*400., 0.); float sp = t*26.;
      vec3 col = mix(vec3(.05,.03,.13), vec3(.025,.04,.14), side) + .05*(p.y/s.y + .5);
      vec2 g = floor((q + vec2(0., sp*.25))/9.); vec2 l = floor(q + vec2(0., floor(sp*.25))) - floor((q + vec2(0., floor(sp*.25)))/9.)*9.; float h = hash(floor((q + vec2(0., floor(sp*.25)))/9.));
      if (h > .86 && l.x == floor(h*70.) - 60. + 0. ) col += .0;
      if (h > .8 && distance(l, vec2(4.)) < (h > .97 ? 1.2 : .6)) col += vec3(.55,.5,.75)*(.45 + .55*sin(t*3. + h*90.));
      { vec2 w = q + vec2(0., floor(sp*.45)); float land = vnoise(w*.011 + 40.)*.7 + vnoise(w*.035)*.3; vec2 c = floor(w/4.), f = w - c*4.; float town = smoothstep(.5, .64, land);
        if (land > .5) col += mix(vec3(.06,.02,.055), vec3(.012,.05,.075), side);
        float n = hash(c); bool road = mod(c.x, 7.) < 1. || mod(c.y, 9.) < 1.; if (f.x < 1. + step(.93, hash(c + 3.)) && f.y < 1. && n < town*(road ? .75 : .2)) col += mix(vec3(.75,.42,.22), vec3(.3,.55,.7), side)*(.7 + .6*hash(c + 7.)); }
      for (int i = 0; i < 3; i++){ float k = float(i); vec2 u = (q + vec2(k*137., sp*(.6 + k*.75)))*(.0125 - k*.0026); u.x *= .8; float c = cloud(u), lit = cloud(u + vec2(-.12, .16)); float cut = .595 - k*.005 - heat*.02;
        float v = (c - cut)*6.; if (v > bayer(gl_FragCoord.xy)*.6 + .1) { float b = clamp(.2 + (c - lit)*2.6 + v*.16 + k*.05, 0., 1.); b = floor(b*7. + bayer(gl_FragCoord.xy) + .5)/7.; col = mix(col, shade(b*(.42 + k*.16)), .8); } }
      { vec2 u = (q + vec2(0., sp*7.))*vec2(.017, .0085); float v = vnoise(u + 70.)*.65 + vnoise(u*2.7)*.35; v = ditherStep(smoothstep(.6, .95, v)*.3, 8.); col = mix(col, mix(vec3(.6,.36,.55), vec3(.35,.55,.8), side), v); }
      col *= 1. - dark*.35; col = mix(col, col*vec3(1.5,.75,.85), heat*.35);
      gl_FragColor = vec4(col, 1.); }`
  const skies = [0, 1].map((i) => quad(FIELD.w + 0.2, FIELD.h + 0.6, 0, { side: { value: i }, heat: { value: 0 }, dark: { value: 0 } }, SKY))
  // 空域濾鏡：受傷紅閃與瀕死警示
  const veils = [0, 1].map(() => quad(FIELD.w, FIELD.h + 0.6, 37, { a: { value: 0 }, low: { value: 0 }, c: { value: new THREE.Vector3(1, 0.15, 0.2) } }, `uniform float a, low; uniform vec3 c;
    void main(){ vec2 q = abs(p)/s*2.; float e = pow(max(q.x, q.y), 5.)*low*(.55 + .45*sin(t*7.)); float v = ditherStep(max(a, e*.7), 8.); if (v <= 0.) discard; gl_FragColor = vec4(c*v, v*.75); }`))
  // 金屬邊框與中央軌道
  const FRAME = `uniform float mid; void main(){ vec2 q = floor(p); float e = s.x*.5 - abs(q.x); float seg = mod(q.y + 400., 24.); vec3 c = mix(vec3(.13,.09,.25), vec3(.2,.14,.36), step(12., seg));
      if (mid > .5) { if (e < 2.) c = vec3(.05,.03,.1); else if (e < 4.) c = vec3(.5,.42,.78); else { float w = mod(q.y*1. + abs(q.x)*2. + t*30., 16.); c = w < 5. ? vec3(.6,.38,.17) : vec3(.16,.1,.28); c *= .75 + .25*step(6., e); } }
      else { float n = hash(floor(q/vec2(12., 24.))); c *= .7 + n*.35; if (seg < 1. || mod(q.x + 400., 24.) < 1.) c *= .5; if (e < 2.) c = vec3(.05,.03,.1); else if (e < 4.) c = vec3(.42,.34,.68); }
      gl_FragColor = vec4(c, 1.); }`
  const rail = quad(FIELD.gap, FIELD.h + 0.6, 30, { mid: { value: 1 } }, FRAME)
  const EDGE = OFFSET + HALF
  ;[-1, 1].forEach((d) => { const m = quad(9, 16, 30, { mid: { value: 0 } }, FRAME); m.position.set(d * (EDGE + 4.5), FIELD.h / 2, 0) })
  ;[-1, 1].forEach((d) => { const m = quad(FIELD.w * 2 + 1, 4, 30, { mid: { value: 0 } }, FRAME); m.position.set(0, d > 0 ? FIELD.h + 2 : -2, 0) })
  const beams = [0, 1].map((i) => quad(1.5, FIELD.h, 26, { side: { value: i }, k: { value: 0 } }, `uniform float side, k;
    void main(){ float n = vnoise(vec2(p.x*.2, p.y*.06 - t*34.)); float w = s.x*.29*k*(.86 + .14*sin(t*60. + p.y*.2)) + n*4.*k; float d = abs(p.x)/max(w, .01); float up = p.y/s.y + .5; if (up < .02) discard;
      vec3 a = mix(vec3(1.,.83,.35), vec3(.56,.92,1.), side), b = mix(vec3(1.,.4,.15), vec3(.2,.5,1.), side);
      if (d < 1.) { d += bayer(gl_FragCoord.xy)*.14; gl_FragColor = vec4(d < .45 ? vec3(1.) : d < .75 ? a : b, 1.); }
      else { float g = ditherStep((1. - (abs(p.x) - w)/(s.x*.5 - w))*.6*k, 6.); if (g <= 0.) discard; gl_FragColor = vec4(b*g, 0.); } }`))

  // ---- 圖像池 ----
  const sheet = kit.sheet(ATLAS.url, ATLAS.data)
  const make = (name, z) => kit.sprite(sheet, { z }).frame(name).show(false)
  const pools = {}
  for (const [name, n] of Object.entries({ grunt: 60, raider: 14, heavy: 4, drone: 14, boss1: 2, boss2: 2 })) pools[name] = { list: Array.from({ length: n }, () => make(name, name.startsWith('boss') ? 14 : 16)), n: 0 }
  const ships = [1, 2].map((n) => make(`ship${n}bank`, 24))
  const ghosts = [1, 2].map((n) => [0, 1, 2].map(() => make(`ship${n}bank`, 23)))
  const supply = make('supply', 34)
  const icons = Object.fromEntries(Object.keys(ITEM_NAMES).map((n) => [n, make(n, 35)]))
  const under = createShapes(stage, 22)
  const over = createShapes(stage, 44)

  let time = 0
  let trail = 0
  const bank = [0, 0]
  const hurtFlash = [0, 0]
  // 中彈：戰機被打偏、打轉再穩住；hitT 是中彈後的秒數
  const hitT = [9, 9]
  const slip = [0, 1].map(() => createSway({ stiff: 190, damp: 13, max: 0.6 }))
  const reel = [0, 1].map(() => createSway({ stiff: 150, damp: 10, max: 0.9 }))
  const past = [[], []]
  const say = (i, text, y = 5.6, o = {}) => fx.text(text, X(i, 0), y, { size: 20, vy: 1, g: 1.2, life: 1.3, ...o })

  function boom(i, x, y, size, n, c) {
    const r = size * (1 + Math.min(n, 12) * 0.035)
    fx.star(x, y, r, c, { n: 10, life: 0.26 })
    fx.glow(x, y, r * 1.7, c, { life: 0.3, power: 0.6, light: 0.9 })
    fx.ring(x, y, r * 1.15, c, { life: 0.32, thick: 3 })
    fx.sparks(x, y, 5 + size * 5, c, { speed: 6 + size * 3, life: 0.4, g: 4, streak: 0.03 })
    for (let k = 0; k < 2 + size * 2; k += 1) haze.puff(x + R(-0.3, 0.3) * size, y + R(-0.3, 0.3) * size, R(0.1, 0.19) * size + 0.04, SMOKE[i], { vx: R(-1, 1), vy: R(-0.8, 0.8), life: R(0.35, 0.6), delay: 0.07 })
  }

  function event(e, sim) {
    const i = e.id
    const x = e.x !== undefined && i !== undefined ? X(i, e.x) : 0
    const { y } = e
    switch (e.type) {
      case 'shot': fx.dot({ x, y: y + 0.55, vx: 0, vy: 1, life: 0.05, size: 7, ramp: RAMP[i], glow: 0.8 }); break
      case 'spark': fx.sparks(x, y, 2, 'gold', { angle: -PI / 2, spread: 1, speed: 6, life: 0.16, g: 0 }); break
      case 'fizz': fx.dot({ x, y, life: 0.22, size: 5, ramp: 'violet' }); break
      case 'graze': fx.sparks(x, y, 2, 'white', { speed: 4, life: 0.18, g: 0, size: 1 }); break
      case 'boom': {
        boom(i, x, y, BOOM[e.kind], e.n, e.n >= 3 ? RAMP[i] : 'fire')
        jolt(i, 0.06 + BOOM[e.kind] * 0.08 + Math.min(e.n, 12) * 0.012)
        if (e.n >= 2) fx.text(String(e.n), x, y + 0.25, { size: Math.min(30, 11 + e.n * 1.3), life: 0.6, vx: R(-0.6, 0.6), vy: 3, ...(i ? { top: '#f4feff', bottom: '#5ab8ff', ink: '#0f1a4a' } : { top: '#fff3c0', bottom: '#ff8a3a', ink: '#3a0f1a' }) })
        break
      }
      case 'reflect':
        fx.star(x, y, 0.7, RAMP[i], { n: 8, life: 0.18 })
        fx.sparks(x, y, 7, RAMP[i], { angle: PI / 2, spread: 1.1, speed: 12, g: 0 })
        fx.glow(x, y, 1.3, RAMP[i], { life: 0.2 })
        stage.split(1)
        break
      case 'perfect':
        fx.star(x, y, 1.9, RAMP[i], { n: 14, life: 0.26 })
        fx.ring(x, y, 1.9, 'white', { life: 0.4, thick: 7 })
        fx.ring(x, y, 2.5, RAMP[i], { life: 0.5, thick: 4, delay: 0.05 })
        fx.glow(x, y, 2.6, RAMP[i], { life: 0.35 })
        fx.sparks(x, y, 22, RAMP[i], { speed: 13, g: 0, life: 0.4 })
        fx.text('完美翻滾！', Math.max(X(i, -1.9), Math.min(X(i, 1.9), x)), y + 1, { size: 18, vy: 1.6, g: 1, life: 1, ...(i ? { top: '#f4feff', bottom: '#5ab8ff' } : {}) })
        jolt(i, 0.3)
        break
      case 'counter':
        fx.text('反擊！', Math.max(X(i, -2.2), Math.min(X(i, 2.2), x)), Math.min(7.6, y + 0.7), { size: 20, vy: 1.6, g: 1, life: 1, top: '#ffffff', bottom: '#8dff9a', ink: '#0f3a2a' })
        fx.ring(x, y, 1.8, 'leaf', { life: 0.4, thick: 6 })
        break
      case 'send':
        if (e.kind !== 'meteor') break
        say(i, '隕石 發射！', 5.2, { size: 22, life: 1.2 })
        fx.glow(x, y, 2.6, RAMP[i], { life: 0.4 })
        fx.ring(x, y, 2.6, RAMP[i], { life: 0.5, thick: 8 })
        break
      case 'roll': fx.ring(x, y, 1, RAMP[i], { life: 0.3, thick: 3 }); break
      case 'hurt':
        hurtFlash[i] = 1
        hitT[i] = 0
        slip[i].push(x > X(i, 0) ? -6 : 6)
        reel[i].push(x > X(i, 0) ? 13 : -13)
        for (let k = 0; k < 10; k += 1) fx.dot({ x, y, vx: R(-6, 6), vy: R(-2, 6), g: 12, life: R(0.35, 0.8), size: R(3, 5) | 0, ramp: RAMP[i], glow: 0.2 })
        jolt(i, 1)
        boom(i, x, y, 1.1, 0, 'gold')
        fx.ring(x, y, 2.4, 'white', { life: 0.45, thick: 6 })
        break
      case 'shieldBreak':
        jolt(i, 0.6)
        fx.ring(x, y, 2.2, 'ice', { life: 0.4, thick: 6 })
        fx.sparks(x, y, 22, 'ice', { speed: 10, g: 5 })
        break
      case 'down':
        stage.shake(0.85)
        stage.flash(0.5, '#fff0d8')
        stage.focus(Math.max(-3, Math.min(3, x)), Math.max(3.1, y), 1.1, 0.68)
        boom(i, x, y, 2.4, 0, 'gold')
        for (let k = 0; k < 7; k += 1) { const a = R(0, 6.3); const d = R(0.3, 1.3); fx.star(x + Math.cos(a) * d, y + Math.sin(a) * d, R(0.5, 1.1), 'fire', { delay: 0.08 + k * 0.09, life: 0.3 }) }
        fx.sparks(x, y, 40, RAMP[i], { speed: 13, life: 0.9, g: 7, size: 3 })
        break
      case 'beam':
        fx.star(x, y + 0.7, 1.4, RAMP[i], { life: 0.2 })
        jolt(i, 0.5)
        break
      case 'missile': haze.puff(x - 0.3, y, 0.12); haze.puff(x + 0.3, y, 0.12); break
      case 'summon':
        fx.ring(x, y, 5, RAMP[i], { life: 0.6, thick: 8 })
        fx.glow(x, y, 3, RAMP[i], { life: 0.5 })
        stage.flash(0.25, TINT[i])
        stage.shake(0.35)
        break
      case 'bossIn':
        say(i, '警告', 5.3, { size: 30, top: '#ffe0d0', bottom: '#ff3a4a', life: 1.6 })
        jolt(i, 0.7)
        break
      case 'bossDown':
        stage.shake(0.7)
        stage.flash(0.4)
        for (let k = 0; k < 8; k += 1) fx.star(x + R(-1.3, 1.3), y + R(-0.9, 0.9), R(0.6, 1.3), 'fire', { delay: k * 0.06, life: 0.32 })
        fx.ring(x, y, 4, 'gold', { life: 0.7, thick: 9 })
        fx.sparks(x, y, 46, 'fire', { speed: 14, life: 0.9, g: 5, size: 3 })
        if (!e.returned) say(i, '擊退！', 4.8, { size: 26, life: 1.4 })
        break
      case 'supply': {
        const p = sim.players[i]
        fx.star(e.x, y, 1.5, 'gold', { life: 0.3 })
        fx.ring(e.x, y, 1.7, 'gold', { life: 0.4 })
        fx.sparks(e.x, y, 20, 'gold', { speed: 9 })
        for (let k = 0; k < 14; k += 1) fx.dot({ x: e.x + R(-0.3, 0.3), y: y + R(-0.3, 0.3), vx: (X(i, p.x) - e.x) * R(2, 3), vy: (p.y - y) * R(2, 3), life: 0.38, size: 3, streak: 0.03, ramp: 'gold' })
        fx.text(ITEM_NAMES[e.item], X(i, p.x), p.y + 0.8, { size: 17, vy: 1.4, g: 1, life: 1.2 })
        break
      }
      case 'gaugeFull': fx.ring(x, y, 1.3, 'gold', { life: 0.4 }); fx.text('能量全滿', x, y + 0.7, { size: 15, vy: 1.4, g: 1, life: 1 }); break
      default:
    }
  }

  const lerp = (o, k, a) => o[`p${k}`] + (o[k] - o[`p${k}`]) * a

  function frame(sim, dt, alpha, real) {
    time += dt
    trail += dt
    const puff = trail > 0.022
    if (puff) trail = 0
    under.begin(dt)
    over.begin(dt)
    for (const n in pools) pools[n].n = 0

    kick.forEach((k) => {
      k.k = Math.max(0, k.k - real * 3.4)
      const m = k.k * k.k * 0.16
      k.x = stage.snap(Math.sin(performance.now() * 0.071) * m)
      k.y = stage.snap(Math.sin(performance.now() * 0.083 + 1) * m)
    })

    sim.fields.forEach((f, i) => {
      const p = sim.players[i]
      const boss = f.foes.some((e) => e.kind === 'boss')
      const sky = skies[i]
      sky.position.set(X(i, 0), Y(i, FIELD.h / 2), 0)
      const u = sky.material.uniforms
      const speed = 1 + sim.heat() * 1.6
      u.t.value += dt * speed
      u.heat.value = sim.sudden ? 1 : sim.heat() * 0.6
      u.dark.value += ((boss || p.beam > 0 ? 1 : 0) - u.dark.value) * Math.min(1, real * 5)
      hurtFlash[i] = Math.max(0, hurtFlash[i] - real * 3.2)
      const v = veils[i]
      v.position.set(X(i, 0), FIELD.h / 2, 0)
      v.material.uniforms.t.value = time
      v.material.uniforms.a.value = calm ? 0 : hurtFlash[i] * 0.4
      v.material.uniforms.low.value = p.hp === 1 && !p.dead && sim.phase === 'fight' ? 0.6 : 0

      for (const e of f.foes) {
        const ex = lerp(e, 'x', alpha)
        const ey = lerp(e, 'y', alpha)
        if (Math.abs(ex) > HALF + 0.3) continue
        const x = X(i, ex)
        const y = Y(i, ey)
        const by = 1 - i
        // 巨型隕石：大火球拖著碎屑，受擊時轉亮並顯示剩餘耐久
        if (e.kind === 'meteor') {
          under.add(TYPE.comet, e.hurt > 0 ? HUE.gold : by, x, y + 0.75, 62, 124, e.id % 50, Math.atan2(e.vx, e.v))
          stage.light(x, y, TINT[by], 3, 0.9)
          if (puff) fx.dot({ x: x + R(-0.5, 0.5), y: y + R(0.3, 1), vx: R(-0.8, 0.8), vy: R(1, 3), life: R(0.3, 0.6), size: R(3, 6), ramp: RAMP[by] })
          if (e.hp < e.max) over.add(TYPE.bar, HUE.gold, x, y - 0.85, 40, 5, e.hp / e.max)
          continue
        }
        if (e.kind === 'comet') {
          const k = 24 + Math.min(e.gen, 3) * 4
          under.add(TYPE.comet, by, x, y + 0.28, k, k * 2.1, e.id % 50, Math.atan2(e.vx, e.v))
          if (e.gen) stage.light(x, y, TINT[by], 1.4, 0.5)
          continue
        }
        const name = e.kind === 'boss' ? `boss${e.look + 1}` : e.kind
        const pool = pools[name]
        const s = pool.list[pool.n]
        if (!s) continue
        pool.n += 1
        const dx = (e.x - e.px) * 120
        s.at(x, y).show(true)
        if (e.kind === 'boss') s.frame(name, e.hp < e.max * 0.4 ? 1 : 0)
        else if (e.kind === 'drone') s.frame(name, Math.floor(e.t * 14))
        else s.frame(name, 2 + Math.max(-2, Math.min(2, Math.round(dx * 1.1))))
        s.u.rot.value = e.kind === 'boss' || e.kind === 'drone' ? 0 : Math.max(-0.3, Math.min(0.3, dx * 0.1))
        if (e.hurt > 0) s.flash('#ffffff', e.kind === 'boss' ? 0.22 : 0.85)
        else if (e.kind !== 'boss' && e.fire > 0 && e.fire < 0.16) s.flash('#ff7ac0', 0.55)
        else s.flash('#ffffff', 0)
        if (e.kind === 'boss') {
          over.add(TYPE.bar, by, X(i, 0), Y(i, 8.45), 150, 8, e.hp / e.max)
          if (e.hp < e.max * 0.4 && puff) haze.puff(x + R(-1, 1), y + R(-0.6, 0.6), R(0.12, 0.26), SMOKE[i], { vy: 1.4, life: 0.6 })
          if (e.hp < e.max * 0.4 && puff) { const [wx, wy] = WRECK[e.look][Math.floor(Math.random() * 3)]; for (let k = 0; k < 3; k += 1) fx.dot({ x: x + wx + R(-0.12, 0.12), y: y + wy, vx: R(-0.4, 0.4), vy: R(1, 2.4), life: R(0.2, 0.4), size: R(2, 4.5), ramp: 'fire' }); if (Math.random() < 0.12) fx.sparks(x + wx, y + wy, 4, 'gold', { speed: 6, life: 0.3, g: 6 }) }
          if (e.t < BOSS.stay && puff) fx.dot({ x: x + R(-0.4, 0.4), y: y + 1, vy: 3, life: 0.25, size: 5, ramp: RAMP[by] })
        } else if (e.hp < e.max && e.max > 6) over.add(TYPE.bar, HUE.gold, x, y + e.r + 0.22, 22, 5, e.hp / e.max)
      }

      for (const s of f.shots) {
        const x = X(i, lerp(s, 'x', alpha))
        const y = Y(i, lerp(s, 'y', alpha))
        if (s.homing) {
          under.add(TYPE.missile, i, x, y, 7, 16, 0, Math.atan2(s.vy, s.vx) - PI / 2)
          if (puff) fx.dot({ x, y, life: 0.25, size: 3, ramp: 'dust', glow: 0 })
        } else under.add(TYPE.shot, i, x, y, 6, 20, 0, Math.atan2(s.vy, s.vx) - PI / 2)
      }
      for (const b of f.bullets) {
        const x = lerp(b, 'x', alpha)
        if (Math.abs(x) < HALF) over.add(TYPE.bullet, HUE.foe, X(i, x), Y(i, lerp(b, 'y', alpha)), b.big ? 15 : 11)
      }

      // 玩家戰機
      const ship = ships[i]
      hitT[i] += real
      const struck = hitT[i] < 0.35
      const visible = !p.dead && (struck || !(p.invul > 0 && p.roll <= 0 && Math.floor(time * 18) % 2))
      const x = X(i, lerp(p, 'x', alpha)) + slip[i].step(dt)
      const y = Y(i, lerp(p, 'y', alpha))
      bank[i] += (p.vx / RULES.speed - bank[i]) * Math.min(1, dt * 14)
      ship.at(x, y).show(visible)
      if (p.roll > 0) ship.frame(`ship${i + 1}roll`, Math.floor((1 - p.roll / ROLL.time) * 12) * p.rollDir)
      else ship.frame(`ship${i + 1}bank`, 3 + Math.round(Math.max(-1, Math.min(1, bank[i])) * 3))
      ship.u.rot.value = reel[i].step(dt)
      if (struck) ship.flash(hitT[i] < 0.08 ? '#ffffff' : '#ff3a3a', hitT[i] < 0.08 ? 0.9 : 0.8 * (1 - hitT[i] / 0.35))
      else ship.flash('#ffffff', p.roll > 0 ? 0.25 : 0)
      past[i].unshift([x, y, ship.name, ship.index])
      past[i].length = Math.min(past[i].length, 12)
      ghosts[i].forEach((g, n) => {
        const q = past[i][(n + 1) * 3]
        g.show(p.roll > 0 && !!q)
        if (!q) return
        g.at(q[0], q[1])
        g.frame(q[2], q[3])
        g.flash(TINT[i], 0.75)
        g.u.alpha.value = 0.6 - n * 0.16
      })
      if (!p.dead) {
        const push = 0.6 + Math.max(0, p.vy / RULES.speed) * 0.4
        if (visible) for (const s of [-0.13, 0.13]) under.add(TYPE.flame, i, x + s, y - 0.72, 7, 20, push)
        if (puff) fx.dot({ x: x + R(-0.12, 0.12), y: y - 0.7, vy: -4, life: 0.22, size: 3, ramp: RAMP[i] })
        if (p.roll > 0) over.add(TYPE.ring, i, x, y, ROLL.r * 80, ROLL.r * 80, 1)
        if (p.shield) over.add(TYPE.ring, HUE.ice, x, y, 54, 54, 0.3)
        over.add(TYPE.core, i, x, y, 6)
        // 翻滾冷卻
        if (p.rollCool > 0 && p.roll <= 0) over.add(TYPE.bar, HUE.gold, x, y - 0.95, 24, 4, 1 - p.rollCool / (ROLL.cool - ROLL.time))
        stage.light(x, y + 0.4, TINT[i], 1.8, p.firing ? 0.35 : 0.15)
      }
      const beam = beams[i]
      const bu = beam.material.uniforms
      bu.k.value += ((p.beam > 0 ? 1 : 0) - bu.k.value) * Math.min(1, dt * 24)
      bu.t.value = time
      beam.visible = bu.k.value > 0.04
      beam.position.set(x, y + 0.45 + FIELD.h / 2, 0)
      if (p.beam > 0) {
        jolt(i, real * 2.2)
        stage.light(x, y + 2.5, TINT[i], 4, 1.1)
        if (puff) fx.sparks(x + R(-BEAM.half, BEAM.half), y + 0.6, 2, RAMP[i], { angle: PI / 2, spread: 1.2, speed: 9, g: 0 })
      }
    })
    for (const n in pools) pools[n].list.forEach((s, k) => { if (k >= pools[n].n) s.show(false) })

    // 飛越中線的攻擊與落點警示
    for (const o of sim.transit) {
      const k = Math.min(1, o.t / o.dur)
      const u = k * k * (3 - 2 * k)
      const x0 = X(o.from, o.x0)
      const x1 = X(o.to, o.x1)
      const x = x0 + (x1 - x0) * u
      const y = o.y0 + (FIELD.h - 0.1 - o.y0) * u + Math.sin(k * PI) * (o.kind === 'bolt' ? 0.4 : 1.1) * (o.y0 < 7 ? 1 : 0.2)
      const size = o.kind === 'boss' ? 90 : o.kind === 'meteor' ? 64 : o.kind === 'bolt' ? 20 : 32 + o.gen * 6
      over.add(TYPE.orb, o.from, x, Math.min(y, FIELD.h - 0.1), size)
      if (puff) fx.dot({ x, y: Math.min(y, FIELD.h - 0.1), vx: R(-0.5, 0.5), vy: R(-0.5, 0.5), life: 0.3, size: o.kind === 'bolt' ? 3 : 5, ramp: RAMP[o.from] })
      if (k > 0.35 && o.kind !== 'bolt') over.add(TYPE.warn, o.from, x1, FIELD.h - 0.3, o.kind === 'boss' ? 40 : o.kind === 'meteor' ? 30 : 15, o.kind === 'boss' ? 30 : o.kind === 'meteor' ? 24 : 13)
    }

    const s = sim.supply
    supply.show(!!s)
    for (const n in icons) icons[n].show(!!s && s.item === n)
    if (s) {
      const x = lerp(s, 'x', alpha)
      const y = lerp(s, 'y', alpha)
      supply.frame('supply', Math.floor(time * 16)).at(x, y).flash('#ffffff', s.hurt > 0 ? 0.7 : 0)
      icons[s.item].at(x, y + Math.sin(time * 5) * 0.04)
      over.add(TYPE.bar, HUE.gold, x, y + 0.75, 46, 6, s.hp / s.max)
      stage.light(x, y, '#ffd45a', 2, 0.6)
    }

    rail.position.set(0, FIELD.h / 2, 0)
    rail.material.uniforms.t.value = time
    under.end()
    over.end()
    haze.update(dt)
    fx.update(dt)
    stage.look(0, FIELD.h / 2, Math.max(FIELD.h * stage.ppm, ((EDGE + 1.7) * 2 * stage.ppm) / aspect))
    stage.render(dt, real)
  }

  let aspect = 16 / 9
  return {
    ready: stage.loaded(),
    event,
    frame,
    reset() { hurtFlash.fill(0); past.forEach((p) => { p.length = 0 }); hitT.fill(9); slip.concat(reel).forEach((q) => q.reset()) },
    resize(w, h, ratio) { aspect = w / h; stage.resize(w, h, ratio) },
    dispose: stage.dispose
  }
}
