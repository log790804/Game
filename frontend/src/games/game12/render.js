// 把模擬狀態畫成像素畫面，並把事件轉成特效、鏡頭與光源。只讀模擬狀態，不影響規則。
import { isTouch } from '@/shared/touch/device'
import { createPixelStage, GLSL } from '@/shared/pixel/stage'
import { createSpriteKit } from '@/shared/pixel/sprite'
import { createPixelFx } from '@/shared/pixel/fx'
import { STEP, RULES, W, muzzle, speedOf } from './sim'
import { art, createArena, K, wx, wy } from './arena'
import { createCart, PIVOT } from './cart'

const RAMP = ['fire', 'ice']
const TINT = ['#ff4a5a', '#3f9dff']
const PALE = ['#ffb070', '#8fe9ff']
const TRAIL = [['#ffe27a', '#ff9a3a', '#e8443a', '#7a2040'], ['#b8f4ff', '#5ac0ff', '#3a6cf0', '#2a2f94']]
const FROST = ['#ffffff', '#d8fbff', '#7fdcff', '#3a8cff']
const { PI } = Math
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
// 各種砲彈的圖與大小；有兩色的依玩家換圖
const SHELL = { normal: ['ball', 28, 28, 1], triple: ['ball', 28, 28, 1], mega: ['mega', 56, 56, 1], ice: ['ice', 36, 36], drill: ['drill', 44, 28], meteor: ['meteor', 48, 48, 1] }
const ICONS = ['triple', 'mega', 'ice', 'drill', 'heal']

const BAND = 3.2 // 手機下方留給按鍵的高度（公尺）

export function createView(THREE, canvas, { calm = false, sim: first } = {}) {
  const stage = createPixelStage(THREE, canvas, { calm, minView: 330, maxView: 500 })
  const kit = createSpriteKit(stage)
  const fx = createPixelFx(stage)
  const { R, pick } = fx
  const arena = createArena(kit, stage, fx)
  const carts = [0, 1].map((i) => createCart(kit, stage, i))
  let clock = 0
  let dark = 0
  let darkFor = 0
  const later = [] // 延遲觸發的特效
  const after = (t, fn) => later.push({ t, fn })

  const quad = (w, h, z, uniforms, body) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { t: { value: 0 }, a: { value: 1 }, c: { value: new THREE.Color(1, 1, 1) }, s: { value: new THREE.Vector2(w, h) }, ...uniforms },
      vertexShader: 'varying vec2 p; uniform vec2 s; void main(){ p = position.xy*s; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 p; uniform float t, a; uniform vec3 c; uniform vec2 s; ${Object.keys(uniforms).map((k) => `uniform float ${k};`).join('')} ${GLSL} ${body}`
    }))
    m.scale.set(w / stage.ppm, h / stage.ppm, 1)
    m.visible = false
    m.frustumCulled = false
    m.renderOrder = z
    m.u = m.material.uniforms
    m.at = (x, y) => { m.position.set(stage.snap(x), stage.snap(y), 0); m.visible = true; return m }
    stage.scene.add(m)
    return m
  }
  const colour = (m, hex) => { m.u.c.value.setStyle(hex, THREE.LinearSRGBColorSpace); return m }

  let band = BAND
  // 推近時不超出場地邊界
  const focus = (x, y, sec, zoom) => {
    const half = Math.max(0, (W / 2) * K - (Math.max(210, stage.cam.view * zoom) * stage.vw) / stage.vh / 80)
    stage.focus(clamp(x, -half, half), Math.max(y - (isTouch ? 1.2 : 0), (Math.max(210, stage.cam.view * zoom)) / 80 - (isTouch ? band : 0)), sec, isTouch ? Math.max(0.84, zoom) : zoom)
  }
  // ---- 固定用的小圖形 ----
  // 頭上血條：白色殘影慢慢追上
  const bars = [0, 1].map((i) => colour(quad(56, 8, 34, { hp: { value: 1 }, ghost: { value: 1 } }, `
    void main(){ vec2 q = floor(p + s*.5); if (q.x < 1. || q.y < 1. || q.x > s.x - 2. || q.y > s.y - 2.) { gl_FragColor = vec4(.05,.03,.12,1.); return; }
      float u = (q.x - 1.)/(s.x - 3.); vec3 k = hp < .31 ? mix(vec3(1.,.2,.2), vec3(1.,.75,.3), step(0., sin(t*14.))) : c;
      vec3 o = u <= hp ? (q.y > s.y - 4. ? min(k*1.3 + .22, 1.) : q.y < 2.5 ? k*.62 : k) : u <= ghost ? vec3(1.,.96,.86) : vec3(.17,.1,.28); gl_FragColor = vec4(o, 1.); }`), TINT[i]))
  // 蓄力條：由綠到紅，刻度標在 25/50/75
  const charge = [0, 1].map(() => quad(72, 12, 34, { v: { value: 0 } }, `
    void main(){ vec2 q = floor(p + s*.5); if (q.x < 2. || q.y < 2. || q.x > s.x - 3. || q.y > s.y - 3.) { gl_FragColor = vec4(q.x < 1. || q.y < 1. || q.x > s.x - 2. || q.y > s.y - 2. ? vec3(.05,.03,.12) : vec3(1.,.95,.82), 1.); return; }
      float u = (q.x - 2.)/(s.x - 5.); vec3 k = u < .5 ? mix(vec3(.35,.9,.4), vec3(1.,.86,.25), u*2.) : mix(vec3(1.,.86,.25), vec3(1.,.22,.2), u*2. - 1.);
      bool gold = u > .91; if (gold) k = mix(vec3(1.,.78,.15), vec3(1.), step(0., sin(t*30.))*step(.92, v));
      vec3 o = u <= v ? (q.y > s.y - 5. ? min(k + .3, 1.) : q.y < 4. ? k*.7 : k) : gold ? vec3(.86,.6,.12) : vec3(.14,.08,.24);
      if (abs(u - v) < .022) o = vec3(1.); if (u > v && (abs(u - .25) < .008 || abs(u - .5) < .008 || abs(u - .75) < .008)) o = vec3(.5,.4,.66); gl_FragColor = vec4(o, 1.); }`))
  const aims = [0, 1].map((i) => Array.from({ length: 12 }, () => colour(quad(7, 7, 33, { r: { value: 2 } }, 'void main(){ vec2 q = floor(p) + .5; float d = length(q); if (d > r + 1.2) discard; gl_FragColor = d > r ? vec4(vec3(.05,.03,.12)*a, a) : vec4((q.y > .6 ? vec3(1.) : c)*a, a); }'), PALE[i])))
  // 落點警示圈
  const rings = Array.from({ length: 14 }, () => quad(96, 34, 22, { k: { value: 0 }, r: { value: 26 } }, `
    void main(){ vec2 q = floor(p) + .5; float d = length(vec2(q.x, q.y*3.)), g = r*(2. - k); float ang = atan(q.y*3., q.x);
      if (abs(d - r) < 2.6) { gl_FragColor = vec4(abs(d - r) < 1.4 ? c : vec3(.05,.03,.12), 1.); return; }
      if (abs(d - g) < 1.6 && fract(ang*1.9 + t*1.2) < .62) { gl_FragColor = vec4(1.,1.,.9,1.); return; }
      if (d < r && bayer(gl_FragCoord.xy) + .5 < .16 + k*.4) { gl_FragColor = vec4(c*.75, .75); return; } discard; }`))
  // 光柱：流星要落下的位置
  const beams = Array.from({ length: 10 }, () => quad(40, 520, 21, { k: { value: 0 } }, 'void main(){ float w = 3. + 15.*(1. - k); float d = abs(floor(p.x) + .5); if (d > w) discard; float n = ditherStep((1. - d/w)*(.22 + .4*k), 5.); if (d < 1. ) n = max(n, .35 + .4*k); if (n <= 0.) discard; gl_FragColor = vec4(c*n, 0.); }'))
  const shields = [0, 1].map((i) => colour(quad(124, 124, 30, { k: { value: 0 } }, `
    void main(){ vec2 q = floor(p) + .5; float R = 54.*(.72 + .28*min(1., k*5.)); float d = length(q)/R; if (d > 1.) discard;
      vec2 h = q/9.; vec2 e = vec2(h.x, h.y*1.1547 + mod(floor(h.x), 2.)*.5); vec2 f = abs(fract(e) - .5); float cell = max(f.x, f.y); float id = hash(floor(e) + floor(t*12.));
      float v = smoothstep(.45, 1., d)*.75 + step(.42, cell)*.35 + step(.86, id)*.3; v *= 1. - k*.55; if (d > .95) v = 1.2; float sw = fract((q.x + q.y)/120. - t*2.2); if (sw < .12) v += .4;
      v = ditherStep(min(v, 1.), 5.); if (v <= .05) discard; vec3 o = d > .95 ? vec3(1.) : mix(c, vec3(1.), v*.45); gl_FragColor = vec4(o*v, v*.35); }`), PALE[i]))
  // 加速環：立在空中的橢圓光環，砲彈穿過就變會心砲
  const hoops = [0, 1].map(() => quad(56, 132, 23, { k: { value: 1 } }, `
    void main(){ vec2 q = floor(p) + .5; float d = length(vec2(q.x*2.7, q.y)); float r = 52.*k; float ang = atan(q.y, q.x*2.7); float e = abs(d - r);
      if (e < 7.) { bool dash = fract(ang*1.9099 + t*1.6) < .5; vec3 o = e > 5. ? vec3(.05,.03,.12) : e < 1.6 ? vec3(1.,1.,.9) : dash ? vec3(1.,.8,.24) : vec3(.9,.42,.2); gl_FragColor = vec4(o, 1.); return; }
      if (d < r) { float v = ditherStep(.1 + .28*(d/r)*(.6 + .4*sin(d*.25 - t*9.)), 5.); gl_FragColor = vec4(vec3(1.,.8,.3)*v, v*.2); return; }
      float v = ditherStep(max(0., .4 - (d - r)/34.), 5.); if (v <= .05) discard; gl_FragColor = vec4(vec3(1.,.62,.2)*v*.7, 0.); }`))
  // 雪球：預告結束前從天上掉下來
  const snowballs = Array.from({ length: 4 }, () => quad(72, 72, 40, {}, `
    void main(){ vec2 q = floor(p) + .5; float n = vnoise(q*.16 + 9.); float r = 29. + n*5.; float d = length(q); if (d > r) discard; if (d > r - 2.) { gl_FragColor = vec4(.1,.14,.36,1.); return; }
      float l = dot(normalize(vec3(q/r, .6)), normalize(vec3(-.5,.8,.6))) + (vnoise(q*.3) - .5)*.5 + bayer(gl_FragCoord.xy)*.2;
      vec3 k = l > .72 ? vec3(1.) : l > .4 ? vec3(.8,.92,1.) : l > .08 ? vec3(.5,.7,.95) : vec3(.28,.42,.78); gl_FragColor = vec4(k, 1.); }`))
  const arrows = Array.from({ length: 6 }, () => quad(18, 16, 60, {}, 'void main(){ vec2 q = floor(p) + .5; float w = (7.5 - q.y)*.56; float d = abs(q.x) - w; if (d > 0.) discard; gl_FragColor = vec4(d > -1.6 || q.y < -6. ? vec3(.05,.03,.12) : c, 1.); }'))
  const wind = quad(76, 14, 58, { v: { value: 0 } }, `
    void main(){ float dir = v < 0. ? -1. : 1.; vec2 q = floor(vec2(p.x*dir, p.y)) + .5; float n = floor(q.x/12. + 2.5); if (n < 0. || n > 4.) discard; float x = q.x - (n - 2.)*12.; float d = abs(x + abs(q.y) - 2.);
      if (abs(q.y) > 5.6 || d > 3.) discard; bool on = n + .5 < abs(v)*5.; vec3 k = d > 1.9 || abs(q.y) > 4.6 ? vec3(.05,.03,.12) : on ? (fract(t*1.6 - n*.2) < .3 ? vec3(1.) : c) : vec3(.3,.2,.46); gl_FragColor = vec4(k, 1.); }`)
  colour(wind, '#ffe27a')

  // 砲彈池：同一種圖最多同時出現 9 顆
  const shellPool = {}
  const shellSprite = (s) => {
    const [n, w, h, two] = SHELL[s.kind]
    const name = two ? n + s.owner : n
    const list = (shellPool[name] ??= { used: 0, items: [], w, h })
    if (list.used >= list.items.length) list.items.push(kit.image(art(name), w, h, { z: 41, normal: true }))
    return list.items[list.used++]
  }
  for (const [n, w, h, two] of Object.values(SHELL)) for (const id of two ? [0, 1] : ['']) {
    const name = n + id
    if (!shellPool[name]) shellPool[name] = { used: 0, w, h, items: Array.from({ length: n === 'ball' ? 6 : n === 'meteor' ? 8 : 3 }, () => kit.image(art(name), w, h, { z: 41, normal: true }).show(false)) }
  }
  const box = kit.image(art('crate'), 56, 52, { z: 6, normal: true }).show(false)
  const chute = kit.image(art('chute'), 104, 64, { z: 5, normal: true }).show(false)
  const icons = Object.fromEntries(ICONS.map((n) => [n, kit.image(art(`icon${n}`), 24, 24, { z: 7 }).show(false)]))
  const flyer = Object.fromEntries(ICONS.map((n) => [n, kit.image(art(`icon${n}`), 24, 24, { z: 45 }).show(false)]))
  let fly = null

  // 碎塊：會翻滾、彈跳的石頭與木板
  const debris = Array.from({ length: 48 }, (_, i) => ({ s: i % 6 === 5 ? kit.image(art('wood'), 20, 12, { z: 24, normal: true }).show(false) : kit.image(art(`deb${i % 3}`), 16, 16, { z: 24, normal: true }).show(false), wood: i % 6 === 5, life: 0 }))
  let debAt = 0
  function chunk(x, y, vx, vy, { wood = false, tint = arena.look.debris, life = 1.4, scale = 1 } = {}) {
    for (let i = 0; i < debris.length; i += 1) {
      const d = debris[debAt = (debAt + 1) % debris.length]
      if (d.wood !== wood) continue
      Object.assign(d, { x, y, vx, vy, life, spin: R(-14, 14), rot: R(0, 6) })
      d.s.u.mul.value.set(...tint)
      d.s.u.scale.value.set(scale, scale)
      d.s.show(true)
      return
    }
  }

  // ---- 爆炸 ----
  const fireball = fx.pool(14, `
    void main(){ vec2 q = floor(p) + .5; float r = length(q)/R; float n = fbm(q*.075 + seed + vec2(0., -t*2.2)); float grow = 1. - pow(1. - min(1., t*3.4), 3.);
      float e = grow*(.6 + n*.62); if (r > e) discard; if (t > .3 && n < (t - .3)*1.12 + .12) discard;
      float heat = 1.28 - t*1.75 - r/e*.62 + (n - .5)*.9 + bayer(gl_FragCoord.xy)*.12;
      vec3 k = heat > .72 ? c0 : heat > .42 ? c1 : heat > .16 ? c2 : heat > -.12 ? c3 : heat > -.5 ? vec3(.30,.20,.38) : vec3(.18,.11,.27); gl_FragColor = vec4(k, 1.); }`, { R: 40 })
  const boomAt = (x, y, r, ramp, life = 0.5, delay = 0) => fireball({ x, y, w: r * 40 * 2.6, ramp, life, R: r * 40, delay })
  function explosion(x, y, r, ramp, { soil = false, big = 1 } = {}) {
    boomAt(x, y, r * 0.95, ramp, 0.5 + 0.12 * big)
    fx.star(x, y, r * 1.5, ramp, { n: 14, life: 0.2 })
    fx.glow(x, y, r * 2.4, ramp, { life: 0.42, power: 0.9, light: 1.5 })
    fx.ring(x, y, r * 1.55, 'white', { life: 0.3, thick: 5 })
    fx.ring(x, y, r * 1.2, ramp, { life: 0.46, thick: 4, delay: 0.06 })
    for (let i = 0; i < 3 + big * 2; i += 1) { const a = R(0, 2 * PI); boomAt(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.45 + 0.1, r * R(0.3, 0.5), ramp, R(0.34, 0.55), R(0.05, 0.2)) }
    fx.sparks(x, y, Math.round(10 + 12 * big), ramp, { speed: 9 + 5 * big, life: 0.5, size: 2, g: 12 })
    for (let i = 0; i < 4 + big * 2; i += 1) fx.puff(x + R(-0.5, 0.5) * r, y + R(-0.2, 0.5) * r, r * R(0.16, 0.3), 'dust', { life: R(0.6, 1.1), vx: R(-0.8, 0.8), vy: R(0.7, 1.8), delay: R(0.18, 0.36) })
    if (soil) {
      const n = Math.round(6 + 9 * big)
      for (let i = 0; i < n; i += 1) { const a = PI / 2 + R(-0.95, 0.95); const v = R(4, 11) * (0.8 + 0.3 * big); chunk(x + R(-0.4, 0.4) * r, y + 0.1, Math.cos(a) * v, Math.sin(a) * v, { scale: R(0.7, 1.2) }) }
      fx.sparks(x, y, 26 + 20 * big, arena.look.soil, { angle: PI / 2, spread: 0.85, speed: 10 + 3 * big, life: 0.75, g: 22, streak: 0.02, size: 3, drag: 1.2 })
      fx.crack(x, y - 0.05, r * 2.2, ramp, 0.7)
    }
  }
  function splash(x, y, k = 1) {
    const ramp = arena.look.ramp
    fx.sparks(x, y, Math.round(34 * k), ramp, { angle: PI / 2, spread: 0.55, speed: 11 * k, life: 0.8, g: 20, size: 3, streak: 0.02, drag: 0.8 })
    fx.ring(x, y, 1.9 * k, ramp, { life: 0.5, squash: 0.25, thick: 5 })
    fx.ring(x, y, 1.1 * k, ramp, { life: 0.6, squash: 0.25, delay: 0.12 })
    fx.pillar(x, y - 0.3, 2.6 * k, 1.1 * k, PI / 2, ramp, 0.4)
    fx.glow(x, y, 1.8, ramp, { life: 0.4, light: 1 })
  }
  arena.onBreak = (x, y, name, look) => {
    const woody = name === 'tree' || name === 'pine'
    for (let i = 0; i < 9; i += 1) chunk(x + R(-0.5, 0.5), y + R(-1, 1), R(-5, 5), R(3, 9), { wood: woody && i % 2 === 0, tint: woody && i % 2 === 0 ? [1, 1, 1] : look.debris, scale: R(0.8, 1.5) })
    const c = name === 'tree' ? ['#ffc8e0', '#ff9ac8', '#e070b0', '#a04a90'] : name === 'pine' || name === 'icicle' || name === 'totem' ? FROST : 'dust'
    for (let i = 0; i < 34; i += 1) fx.dot({ x: x + R(-0.9, 0.9), y: y + R(-0.8, 1.4), vx: R(-3, 3), vy: R(-1, 4), g: 5, drag: 1.4, sway: 5, life: R(0.6, 1.5), size: 3, ramp: c, glow: 0 })
    fx.dust(x, y - 1, 8, 1.6)
  }

  const number = (x, y, n, crit) => fx.text(String(n), x + R(-0.15, 0.15), y, { size: crit ? (n >= 30 ? 34 : 27) : 19, top: crit ? '#fff3a0' : '#ffffff', bottom: crit ? '#ff5a2a' : '#8fd0ff', ink: crit ? '#5a0a24' : '#16204a', vy: 4.4, g: 8, life: crit ? 1.05 : 0.8 })
  const label = (x, y, str, top = '#fff3c0', bottom = '#ffb02a', size = 17) => fx.text(str, x, y, { size, top, bottom, vy: 2.2, g: 2.4, life: 1.1 })

  function event(e, sim) {
    const S = carts[e.id]?.s
    const x = e.x === undefined ? 0 : wx(e.x)
    const y = e.y === undefined ? 0 : wy(e.y)
    const t = sim.tanks[e.id]
    const tx = t ? wx(t.x) : 0
    const ty = t ? wy(t.y) : 0
    switch (e.type) {
      case 'round':
        arena.round(sim)
        carts.forEach((c, i) => { c.reset(); hp[i] = 1 })
        later.length = 0
        fly = null
        darkFor = 0
        Object.assign(stage.cam, { x: 0, y: 6.25, view: 500, ft: 0 }) // 新回合直接看全場
        for (const d of debris) { d.life = 0; d.s.show(false) }
        break
      case 'fire': {
        const k = e.power / 100
        const big = e.kind === 'mega' ? 1.7 : 1
        const ramp = e.crit ? 'gold' : e.kind === 'ice' ? FROST : RAMP[e.id]
        if (e.crit) {
          label(tx, ty + 2.5, '會心！', '#ffffff', '#ffc83a', 19)
          fx.star(S.tipX, S.tipY, 2.1, 'white', { n: 8, life: 0.16 })
          fx.ring(S.tipX, S.tipY, 2, 'gold', { life: 0.32, thick: 5 })
          fx.sparks(S.tipX, S.tipY, 22, 'gold', { angle: Math.atan2(-e.dy, e.dx), spread: 0.5, speed: 20, life: 0.35, g: 6 })
          stage.split(1.4)
        }
        const a = Math.atan2(-e.dy, e.dx)
        const mx = tx + e.dx * 1.3
        const my = ty + PIVOT - e.dy * 1.3
        Object.assign(S, { fire: 0, recoil: 0.6 + k * 0.5, heat: 1 })
        S.sqv -= 3 + k * 4
        carts[e.id].rock((e.id ? 1 : -1) * -1 * (1.4 + k * 2.2))
        fx.star(mx, my, (0.75 + k * 0.6) * big, ramp, { n: 9, life: 0.13 })
        fx.glow(mx, my, (1.5 + k) * big, ramp, { life: 0.2, light: 1.3 })
        fx.sparks(mx, my, 14 + k * 14, ramp, { angle: a, spread: 0.38, speed: 13 + k * 9, life: 0.26, g: 3, size: 2 })
        fx.ring(mx, my, (0.7 + k * 0.6) * big, ramp, { life: 0.24, thick: 3 })
        for (let i = 0; i < 6 * big; i += 1) { const b = a + R(-0.5, 0.5); fx.puff(mx, my, R(0.13, 0.26) * big, 'dust', { life: R(0.35, 0.7), vx: Math.cos(b) * R(1, 4), vy: Math.sin(b) * R(1, 4) + 0.4, delay: R(0, 0.07) }) }
        fx.dust(tx - t.face * 0.6, ty, 5, 0.8 + k * 0.7)
        stage.shake(0.12 + k * 0.16 + (big > 1 ? 0.2 : 0))
        break
      }
      case 'boom': {
        const mega = e.kind === 'mega'
        const r = e.r * K * (mega ? 1.05 : 0.95)
        const ramp = e.kind === 'ice' ? FROST : RAMP[e.by]
        explosion(x, y, r, ramp, { soil: e.soil, big: mega ? 2.6 : e.kind === 'triple' ? 0.5 : 1 })
        stage.shake(mega ? 0.85 : e.kind === 'triple' ? 0.22 : 0.36)
        if (e.crit) {
          fx.ring(x, y, r * 2.1, 'gold', { life: 0.42, thick: 6, delay: 0.04 })
          fx.sparks(x, y, 30, 'gold', { speed: 15, life: 0.55, g: 10 })
          stage.shake(0.5)
        }
        if (e.water) splash(x, y, mega ? 1.6 : 1.1)
        if (e.kind === 'ice') {
          for (let i = 0; i < 9; i += 1) { const a = (i / 9) * 2 * PI; fx.bolt(x, y, x + Math.cos(a) * r * 1.3, y + Math.sin(a) * r * 1.1, '#d8fbff', { w: 2, life: 0.2 }) }
          fx.sparks(x, y, 24, FROST, { speed: 8, life: 0.9, streak: 0, size: 3, g: 9 })
        }
        if (mega) {
          fx.pillar(x, y - 0.4, 7, 2.6, PI / 2, ramp, 0.55)
          stage.flash(0.45, '#fff0c8')
          stage.split(3)
          after(0.09, () => explosion(x - r * 0.6, y + 0.3, r * 0.5, ramp, { big: 0.6 }))
          after(0.17, () => explosion(x + r * 0.6, y + 0.4, r * 0.5, ramp, { big: 0.6 }))
        }
        break
      }
      case 'hurt': {
        const by = e.by >= 0 ? e.by : e.id
        carts[e.id].hurt(e.k)
        if (e.by >= 0 && e.by !== e.id) carts[e.by].s.cheer = 0.7
        number(x, y + 0.75, e.dmg, e.direct)
        const cy = ty + 0.75
        fx.sparks(tx, cy, Math.round(8 + e.k * 26), RAMP[by], { speed: 9 + e.k * 9, life: 0.4, size: 2 })
        stage.light(tx, cy, PALE[by], 3 + e.k * 2, 1.4, 0.2)
        if (e.direct) {
          fx.star(tx, cy, 1.5 + e.k * 1.4, 'white', { n: 10, life: 0.17 })
          fx.star(tx, cy, 1.1 + e.k, RAMP[by], { n: 8, life: 0.26, delay: 0.04 })
          for (let i = 0; i < 3 + e.k * 5; i += 1) chunk(tx, cy, R(-6, 6), R(3, 9), { tint: e.id ? [0.5, 0.8, 1.6] : [1.6, 0.6, 0.5], scale: 0.7 })
          stage.shake(0.25 + e.k * 0.4)
          stage.split(1 + e.k * 2.5)
          if (e.dmg >= 20) focus(tx, Math.max(4, cy + 1), 0.24, 0.84)
        }
        if (e.crit && e.direct) label(x, y + 1.5, '會心一擊！', '#ffffff', '#ffc83a', 24)
        else if (e.air) label(x, y + 1.5, '空中追擊！', '#ffffff', '#6fe8ff')
        else if (e.rally > 1) label(x, y + 1.5, `${e.rally} 次反彈！`)
        break
      }
      case 'shield':
        fx.ring(tx, ty + 0.5, 1.3, RAMP[e.id], { life: 0.22, thick: 3 })
        stage.light(tx, ty + 0.6, PALE[e.id], 3, 0.8, 0.25)
        S.sqv += 3
        break
      case 'block':
        label(tx, ty + 2.3, '擋下！', '#ffffff', PALE[e.id])
        fx.ring(tx, ty + 0.5, 1.6, 'white', { life: 0.25, thick: 4 })
        fx.sparks(tx, ty + 0.6, 12, RAMP[e.id], { from: 1, speed: 6 })
        break
      case 'parry': {
        const n = Math.min(4, e.n) + (e.perfect ? 1 : 0)
        if (e.perfect) {
          fx.star(x, y, 3.2, 'gold', { n: 8, life: 0.3, delay: 0.03 })
          fx.ring(x, y, 4, 'white', { life: 0.45, thick: 4, delay: 0.08 })
          for (let i = 0; i < 6; i += 1) { const a = (i / 6) * 2 * PI + 0.3; fx.bolt(x, y, x + Math.cos(a) * 2.2, y + Math.sin(a) * 2.2, '#ffe27a', { life: 0.2 }) }
          stage.flash(0.25, '#fff3c0')
        }
        fx.star(x, y, 1.9 + n * 0.25, 'white', { n: 12, life: 0.2 })
        fx.ring(x, y, 2.5 + n * 0.3, 'gold', { life: 0.35, thick: 6 })
        fx.ring(x, y, 1.7, RAMP[e.id], { life: 0.45, thick: 4, delay: 0.05 })
        fx.slash(tx, ty + 0.6, { from: -70, to: 110, r: 1.9, width: 0.7, ramp: RAMP[e.id], facing: t.face, life: 0.24 })
        fx.sparks(x, y, 24 + n * 6, 'gold', { angle: t.face > 0 ? 0.6 : PI - 0.6, spread: 0.8, speed: 16, life: 0.4 })
        fx.glow(x, y, 3, RAMP[e.id], { life: 0.35, light: 1.6 })
        label(tx, ty + 2.5, (e.perfect ? '完美' : '') + (e.n > 1 ? `反彈 ×${e.n}` : '反彈！'), '#ffffff', '#ffc83a', 20 + n * 3)
        S.cheer = 0.6
        S.sqv += 7
        stage.shake(0.34)
        stage.split(2)
        focus(tx + t.face, Math.max(4, ty + 1.4), 0.3, 0.78)
        break
      }
      case 'clash':
        fx.star(x, y, 2.3, 'white', { n: 16, life: 0.2 })
        explosion(x - 0.25, y, 0.95, 'fire', { big: 0.6 })
        explosion(x + 0.25, y, 0.95, 'ice', { big: 0.6 })
        for (let i = 0; i < 6; i += 1) { const a = (i / 6) * 2 * PI + 0.4; fx.bolt(x, y, x + Math.cos(a) * 2, y + Math.sin(a) * 2, i % 2 ? '#8fe9ff' : '#ffd45a', { life: 0.18 }) }
        label(x, y + 1.3, e.crush ? '輾過去！' : '對撞！', '#ffffff', '#ffc83a', 22)
        stage.shake(0.42)
        stage.split(2.5)
        break
      case 'dash':
        fx.dust(tx - e.dir * 0.8, ty, 10, 1.5)
        fx.sparks(tx - e.dir * 0.9, ty + 0.25, 20, RAMP[e.id], { angle: e.dir > 0 ? PI - 0.25 : 0.25, spread: 0.35, speed: 12, life: 0.35, g: 8 })
        fx.ring(tx, ty + 0.6, 1.2, RAMP[e.id], { life: 0.22, thick: 3 })
        carts[e.id].rock(e.dir * 2.2)
        S.sqv -= 5
        break
      case 'evade':
        label(tx, ty + 2.4, '閃過！', '#ffffff', '#7dffb0', 22)
        fx.ring(tx, ty + 0.7, 1.8, RAMP[e.id], { life: 0.35, thick: 4 })
        S.cheer = 0.5
        break
      case 'ring':
        fx.star(x, y, 1.6, 'gold', { n: 10, life: 0.2 })
        fx.ring(x, y, 2.1, 'gold', { life: 0.35, thick: 5 })
        fx.sparks(x, y, 24, 'gold', { speed: 13, life: 0.4 })
        label(x, y + 1.5, '加速！', '#ffffff', '#ffc83a', 20)
        stage.shake(0.15)
        break
      case 'geyser':
        fx.pillar(x, y - 0.4, 8.5, 2.2, PI / 2, 'fire', 0.6)
        fx.pillar(x, y - 0.4, 6, 1.1, PI / 2, 'gold', 0.5)
        fx.ring(x, y, 2.4, 'fire', { life: 0.45, squash: 0.3, thick: 5 })
        fx.glow(x, y + 1, 3.4, 'fire', { life: 0.6, light: 1.7 })
        fx.sparks(x, y, 60, 'fire', { angle: PI / 2, spread: 0.28, speed: 19, life: 0.9, g: 20, size: 3 })
        fx.crack(x, y - 0.05, 3.4, 'fire', 0.8)
        for (let i = 0; i < 6; i += 1) chunk(x, y + 0.2, R(-4, 4), R(8, 15))
        stage.shake(0.4)
        break
      case 'snow':
        fx.ring(x, y, 2.2, FROST, { life: 0.4, squash: 0.35, thick: 5 })
        fx.sparks(x, y, 50, FROST, { angle: PI / 2, spread: 1.1, speed: 11, life: 0.8, g: 14, streak: 0, size: 4 })
        for (let i = 0; i < 9; i += 1) fx.puff(x + R(-1.1, 1.1), y + R(0, 0.6), R(0.25, 0.5), FROST, { life: R(0.5, 0.9), vx: R(-2, 2), vy: R(0.5, 2) })
        stage.shake(0.3)
        break
      case 'land':
        S.sqv -= 9 * e.k + 1
        fx.dust(x, y, Math.round(4 + e.k * 9), 0.7 + e.k)
        if (e.k > 0.5) stage.shake(0.2 * e.k)
        break
      case 'splash': splash(x, y, 1.25); stage.shake(0.3); break
      case 'drill': fx.sparks(x, y, 18, arena.look.soil, { angle: PI / 2, spread: 0.8, speed: 9, life: 0.5, size: 3, g: 18 }); break
      case 'crate':
        fx.star(x, y, 1.5, 'gold', { n: 12, life: 0.22 })
        fx.ring(x, y, 1.8, 'gold', { life: 0.4 })
        fx.glow(x, y, 2.2, 'gold', { life: 0.4, light: 1.3 })
        fx.sparks(x, y, 26, 'gold', { speed: 9, life: 0.6, g: 10 })
        for (let i = 0; i < 9; i += 1) chunk(x, y, R(-6, 6), R(1, 7), { wood: true, tint: [1, 1, 1] })
        fly = { x, y, id: e.id, kind: e.kind, t: 0 }
        S.cheer = 1
        break
      case 'peak': S.heat = 1; fx.glow(S.tipX, S.tipY, 0.9, RAMP[e.id], { life: 0.15 }); fx.ring(S.tipX, S.tipY, 0.6, RAMP[e.id], { life: 0.2, thick: 2 }); break
      case 'frozen': label(tx, ty + 2.5, '結冰！', '#ffffff', '#6fd0ff', 20); fx.ring(tx, ty + 0.8, 1.7, FROST, { life: 0.4 }); break
      case 'thaw':
        fx.star(tx, ty + 0.8, 1.3, FROST, { life: 0.18 })
        for (let i = 0; i < 9; i += 1) chunk(tx + R(-0.6, 0.6), ty + R(0.3, 1.4), R(-5, 5), R(2, 7), { tint: [0.8, 1.5, 2], scale: R(0.7, 1.3) })
        break
      case 'gaugeFull':
        fx.ring(tx, ty + 0.8, 1.9, 'gold', { life: 0.5, thick: 5 })
        fx.pillar(tx, ty - 0.1, 3.4, 1.4, PI / 2, 'gold', 0.45)
        label(tx, ty + 2.5, '必殺就緒！', '#ffffff', '#ffc83a', 20)
        break
      case 'super':
        darkFor = 1.15
        S.super = 1.25
        focus(tx, Math.max(3.4, ty + 1.3), 0.8, 0.6)
        stage.flash(0.4, PALE[e.id])
        fx.pillar(tx, ty - 0.2, 12, 2.6, PI / 2, RAMP[e.id], 0.95)
        fx.ring(tx, ty + 0.8, 3.4, RAMP[e.id], { life: 0.5, thick: 6 })
        fx.ring(tx, ty + 0.1, 3.6, 'white', { life: 0.6, squash: 0.25, thick: 5, delay: 0.1 })
        fx.glow(tx, ty + 0.9, 4.4, RAMP[e.id], { life: 1, light: 1.6 })
        for (let i = 0; i < 6; i += 1) after(0.1 + i * 0.12, () => { const a = R(0, 2 * PI); fx.bolt(tx + Math.cos(a) * 2, ty + 3 + R(0, 2), tx + R(-0.5, 0.5), ty + 0.5, PALE[e.id], { life: 0.16 }); fx.ring(tx, ty + 0.8, 2.2, RAMP[e.id], { life: 0.3 }) })
        break
      case 'ko': {
        stage.shake(1)
        stage.flash(0.75)
        stage.split(3)
        focus(tx, Math.max(3.6, ty + 1.6), 1, 0.66)
        darkFor = 0.5
        explosion(tx, ty + 0.7, 2.4, 'fire', { big: 2.6 })
        fx.pillar(tx, ty - 0.2, 9, 3, PI / 2, RAMP[1 - e.id], 0.7)
        for (let i = 0; i < 14; i += 1) chunk(tx, ty + 0.8, R(-9, 9), R(4, 13), { tint: e.id ? [0.5, 0.8, 1.6] : [1.6, 0.6, 0.5], scale: R(0.8, 1.5), life: 2 })
        for (let i = 1; i < 7; i += 1) after(i * 0.13, () => { const c = carts[e.id].s; explosion(c.x + R(-0.9, 0.9), c.y + R(0.2, 1.6), R(0.6, 1), pick(['fire', 'gold']), { big: 0.4 }) })
        break
      }
      case 'roundEnd': if (e.winner >= 0) carts[e.winner].s.cheer = 9; break
      default:
    }
  }

  const hp = [1, 1]
  const live = [1, 1]
  const pos = [{ x: 0, y: 0 }, { x: 0, y: 0 }]
  arena.overlay = (x, y) => {
    // 風向指示固定在畫面上方
    if (!wind.on) { wind.visible = false; return }
    wind.at(x, y + stage.vh / 80 - 1.75)
  }

  function drawTank(t, sim, i, dt, alpha) {
    const x = wx(t.px + (t.x - t.px) * alpha)
    const y = wy(t.py + (t.y - t.py) * alpha)
    const slope = t.ground ? -Math.atan((sim.topAt(t.x + 26) - sim.topAt(t.x - 26)) / 52) : clamp(-t.vx * 0.0007, -0.4, 0.4)
    const c = carts[i]
    c.update(t, x, y, clamp(slope, -0.7, 0.7), dt, clock, i ? arena.look.shade : 1)
    pos[i] = { x, y }
    const s = c.s
    if (t.gauge >= 100 && !t.ko) {
      stage.light(x, y + 0.8, '#ffd45a', 2.6, 0.45 + 0.15 * Math.sin(clock * 9))
      if (Math.random() < dt * 40) fx.dot({ x: x + R(-1, 1), y: y + R(0, 0.5), vy: R(2, 5), life: R(0.3, 0.6), size: 3, ramp: 'gold', glow: 0.6 })
    }
    if (t.charging) {
      const k = t.power / 100
      if (Math.random() < dt * (18 + k * 60)) fx.gather(s.tipX, s.tipY, RAMP[i], 0.7 + k * 0.7)
      stage.light(s.tipX, s.tipY, PALE[i], 1.2 + k * 2, 0.4 + k * 0.6)
      if (k > 0.75 && Math.random() < dt * 20) { const a = R(0, 2 * PI); fx.bolt(s.tipX, s.tipY, s.tipX + Math.cos(a) * 0.8, s.tipY + Math.sin(a) * 0.8, PALE[i], { w: 1.5, life: 0.08 }) }
    }
    if (t.ko && Math.random() < dt * 30) fx.puff(x, y + 0.6, R(0.15, 0.32), 'dust', { life: 0.7, vy: 0.8 })
    if (t.hp <= 30 && !t.ko && Math.random() < dt * 7) fx.puff(x - t.face * 0.7, y + 1, R(0.1, 0.2), 'dust', { life: 0.8, vy: 1.3, vx: sim.wind * 0.01 })
    if (t.moving && t.ground && Math.random() < dt * 16) fx.dust(x - t.moving * 0.7, y, 1, 0.5)

    const bar = bars[i]
    const now = t.hp / RULES.hp
    hp[i] = now > hp[i] ? now : hp[i] + (now - hp[i]) * (1 - Math.exp(-(s.hurt < 0.45 ? 0 : 5) * dt))
    bar.visible = !t.ko
    if (!t.ko) bar.at(x, y + (i ? 2.32 : 2.18))
    live[i] += (now - live[i]) * (1 - Math.exp(-16 * dt))
    bar.u.hp.value = live[i]
    bar.u.ghost.value = hp[i]
    bar.u.t.value = clock
    const ch = charge[i]
    ch.visible = t.charging
    if (t.charging) { ch.at(x, y - 0.42); ch.u.v.value = t.power / 100; ch.u.t.value = clock }

    const sh = shields[i]
    sh.visible = t.shieldT > 0
    if (t.shieldT > 0) { sh.at(x, y + 0.5); sh.u.k.value = 1 - t.shieldT / RULES.shield; sh.u.t.value = clock }

    // 前段彈道提示，後半段要靠經驗
    const show = sim.phase === 'fight' && !t.ko && !t.frozen
    const m = muzzle(t)
    const v = speedOf(t.charging ? t.power : 45) * (t.ammo?.kind === 'mega' ? 0.95 : 1)
    let ax = m.x, ay = m.y, avx = m.dx * v, avy = m.dy * v
    const n = t.charging ? 11 : 6
    aims[i].forEach((d, j) => {
      d.visible = false
      if (!show || j > n) return
      if (j) {
        d.at(wx(ax), wy(ay))
        d.u.r.value = j < 4 ? 2.6 : j < 8 ? 2 : 1.2
        d.u.a.value = t.charging ? 1 : 0.8
      }
      for (let q = 0; q < 7; q += 1) { avy += RULES.gravity * STEP; avx += sim.wind * STEP; ax += avx * STEP; ay += avy * STEP }
    })
  }

  const last = new Map()
  function drawShells(sim, dt, alpha) {
    for (const p of Object.values(shellPool)) p.used = 0
    let arrow = 0
    const alive = new Set()
    const ceil = stage.cam.y + stage.vh / 80
    for (const s of sim.shells) {
      alive.add(s.id)
      const x = wx(s.px + (s.x - s.px) * alpha)
      const y = wy(s.py + (s.y - s.py) * alpha)
      const p = shellSprite(s)
      const ang = Math.atan2(-s.vy, s.vx)
      p.show(true).at(x, y)
      const spin = s.kind === 'drill' ? ang : s.kind === 'mega' ? Math.sin(clock * 9) * 0.25 : -Math.sign(s.vx) * clock * (s.kind === 'ice' ? 8 : 14)
      p.u.rot.value = Math.round(spin / (PI / 8)) * (PI / 8)
      if (s.kind === 'drill') p.u.rot.value = Math.round(ang / (PI / 16)) * (PI / 16)
      const size = s.kind === 'triple' ? 0.8 : 1
      p.u.scale.value.set(size, size)
      p.edge('#ffe27a', s.rally || s.crit ? 1 : 0)
      const ramp = s.crit ? 'gold' : s.kind === 'ice' ? FROST : s.rally > 1 ? 'gold' : TRAIL[s.owner]
      const r = s.r * K
      stage.light(x, y, s.crit ? '#ffd45a' : PALE[s.owner], (s.crit ? 2.6 : 1.6) + r * 4, s.crit ? 1.1 : 0.75)
      // 拖尾：沿路徑每 5 像素留一顆，速度快也不會斷
      const o = last.get(s.id) ?? { x, y }
      const d = Math.hypot(x - o.x, y - o.y)
      if (dt > 0) {
        const n = Math.min(14, Math.ceil(d / 0.12))
        for (let i = 0; i < n; i += 1) {
          const u = i / n
          fx.dot({ x: o.x + (x - o.x) * u + R(-0.4, 0.4) * r, y: o.y + (y - o.y) * u + R(-0.4, 0.4) * r, vx: R(-0.3, 0.3), vy: R(-0.2, 0.5), life: R(0.16, 0.36) * (s.kind === 'mega' ? 1.5 : 1), size: r * 40 * (s.kind === 'mega' ? 1.1 : 1.15) * R(0.45, 1), ramp, glow: 0.3 })
        }
        if (s.crit && Math.random() < dt * 60) fx.sparks(x, y, 1, 'gold', { speed: 4, life: 0.4, g: 6 })
        if (Math.random() < dt * 12) fx.puff(x, y, r * R(0.5, 0.9), 'dust', { life: 0.5, vy: 0.3 })
        last.set(s.id, { x, y })
      }
      if (s.digging) fx.sparks(x, wy(sim.topAt(s.x)), 2, arena.look.soil, { angle: PI / 2, spread: 0.6, speed: 7, g: 18, size: 3, life: 0.4 })
      if (y > ceil && arrow < arrows.length) colour(arrows[arrow++], TINT[s.owner]).at(x, ceil - 0.5 + Math.sin(clock * 12) * 0.06)
    }
    for (const id of last.keys()) if (!alive.has(id)) last.delete(id)
    for (const p of Object.values(shellPool)) for (let i = p.used; i < p.items.length; i += 1) p.items[i].show(false)
    for (let i = arrow; i < arrows.length; i += 1) arrows[i].visible = false
  }

  function drawMarks(sim, dt) {
    let n = 0
    let b = 0
    const put = (x, id, k, big) => {
      if (n >= rings.length) return null
      const m = colour(rings[n++], TINT[id]).at(wx(x), wy(Math.min(sim.topAt(x), sim.water)) + 0.04)
      m.u.k.value = clamp(k, 0, 1)
      m.u.r.value = big ? 30 : 21
      m.u.t.value = clock
      return m
    }
    for (const q of sim.marks) {
      const k = 1 - q.wait / q.total
      const m = put(q.x, q.by, k, true)
      if (m && b < beams.length) { colour(beams[b], TINT[q.by]).at(m.position.x, m.position.y + 6.5); beams[b++].u.k.value = k }
    }
    for (const s of sim.shells) if (s.land && s.kind !== 'meteor') put(s.land.x, s.owner, 1 - s.land.t / 1.6, s.kind === 'mega')
    let ball = 0
    for (const h of sim.hazards) {
      const snow = h.kind === 'snow'
      const gy = wy(Math.min(sim.topAt(h.x), sim.water))
      if (h.wait > 0) {
        const k = 1 - h.wait / h.total
        const m = put(h.x, 0, k, true)
        if (m) colour(m, snow ? '#d8f4ff' : '#ff8a2a')
        if (!snow && dt > 0 && Math.random() < dt * (10 + k * 60)) fx.sparks(wx(h.x) + R(-0.5, 0.5), gy, 1, 'fire', { angle: PI / 2, spread: 0.3, speed: 4 + k * 7, g: 12, life: 0.5, size: 3 })
        if (!snow) stage.light(wx(h.x), gy, '#ff7a2a', 1.5 + k * 2, 0.3 + k * 0.7)
        if (snow && h.wait < 0.6 && ball < snowballs.length) snowballs[ball++].at(wx(h.x), gy + 0.6 + h.wait * 18)
      } else if (dt > 0) {
        fx.sparks(wx(h.x) + R(-0.4, 0.4), gy, 3, 'fire', { angle: PI / 2, spread: 0.12, speed: 18, g: 12, life: 0.6, size: 4 })
        stage.light(wx(h.x), gy + 1.5, '#ff9a3a', 4, 1.3)
      }
    }
    for (let i = ball; i < snowballs.length; i += 1) snowballs[i].visible = false
    hoops.forEach((m, i) => {
      const g = sim.rings[i]
      m.visible = false
      if (!g) return
      m.at(wx(g.x), wy(g.y))
      m.u.t.value = clock
      m.u.k.value = Math.min(1, g.t * 4, (g.life - g.t) * 4)
      stage.light(wx(g.x), wy(g.y), '#ffd45a', 2.4, 0.6)
    })
    for (let i = n; i < rings.length; i += 1) rings[i].visible = false
    for (let i = b; i < beams.length; i += 1) beams[i].visible = false
  }

  function drawCrate(sim, dt) {
    const c = sim.crate
    box.show(!!c)
    chute.show(!!c)
    for (const n of ICONS) { icons[n].show(c?.kind === n); flyer[n].show(fly?.kind === n) }
    if (c) {
      const x = wx(c.x)
      const y = wy(c.y)
      const sw = Math.sin(c.t * 1.9) * 0.1 - sim.wind * 0.001
      const top = [x - Math.sin(sw) * 1.55, y + Math.cos(sw) * 1.42]
      box.at(x, y).edge('#ffe27a', 0.5 + 0.5 * Math.sin(clock * 6))
      box.u.rot.value = sw
      chute.at(...top)
      chute.u.rot.value = sw
      icons[c.kind].at(x, y)
      stage.light(x, y, '#ffd45a', 2.4, 0.6 + 0.2 * Math.sin(clock * 6))
      if (Math.random() < dt * 9) fx.dot({ x: x + R(-0.7, 0.7), y: y + R(-0.6, 0.6), vy: R(-0.6, 0.4), life: 0.5, size: 2.5, ramp: 'gold', glow: 0.6 })
    }
    if (fly) {
      fly.t += dt
      const u = Math.min(1, fly.t / 0.5)
      const g = pos[fly.id]
      const e = u * u
      const x = fly.x + (g.x - fly.x) * e
      const y = fly.y + (g.y + 0.9 - fly.y) * e + Math.sin(u * PI) * 1.1
      flyer[fly.kind].at(x, y)
      fx.dot({ x, y, vx: R(-0.6, 0.6), vy: R(-0.6, 0.6), life: 0.3, size: 4, ramp: 'gold', glow: 0.5 })
      if (u >= 1) { fx.ring(g.x, g.y + 0.8, 1.3, 'gold', { life: 0.3 }); fx.star(g.x, g.y + 0.9, 0.9, 'gold', { life: 0.16 }); fly = null }
    }
  }

  function frame(sim, dt, alpha, real) {
    clock += dt
    darkFor = Math.max(0, darkFor - real)
    dark += ((darkFor > 0 ? 1 : 0) - dark) * (1 - Math.exp(-real * (darkFor > 0 ? 16 : 5)))
    for (let i = later.length - 1; i >= 0; i -= 1) { later[i].t -= dt || real * 0.5; if (later[i].t <= 0) later.splice(i, 1)[0].fn() }
    arena.update(sim, dt, clock, dark)
    sim.tanks.forEach((t, i) => drawTank(t, sim, i, dt, alpha))
    drawShells(sim, dt, alpha)
    drawMarks(sim, dt)
    drawCrate(sim, dt)
    for (const d of debris) {
      if (d.life <= 0) continue
      d.life -= dt
      d.vy -= 24 * dt
      d.x += d.vx * dt
      d.y += d.vy * dt
      d.rot += d.spin * dt
      const g = wy(sim.topAt((d.x / K) + W / 2)) + 0.08
      if (d.y < g && d.vy < 0) { d.y = g; d.vy *= -0.38; d.vx *= 0.55; d.spin *= 0.4 }
      d.s.at(d.x, d.y)
      d.s.u.rot.value = Math.round(d.rot / (PI / 8)) * (PI / 8)
      d.s.u.alpha.value = Math.min(1, d.life * 3)
      if (d.life <= 0) d.s.show(false)
    }
    wind.on = sim.phase === 'fight' && Math.abs(sim.wind) > 8
    wind.u.v.value = sim.wind / 130
    wind.u.t.value = clock

    // 鏡頭：框住兩台砲車，砲彈飛高或飛遠時再拉遠
    let x0 = Math.min(pos[0].x, pos[1].x) - 2.6
    let x1 = Math.max(pos[0].x, pos[1].x) + 2.6
    let y1 = Math.max(pos[0].y, pos[1].y) + 4.4
    for (const s of sim.shells) { x0 = Math.min(x0, wx(s.x) - 1); x1 = Math.max(x1, wx(s.x) + 1); y1 = Math.max(y1, wy(s.y) + 1) }
    if (sim.crate) y1 = Math.max(y1, wy(sim.crate.y) + 2.6)
    const asp = stage.vw / stage.vh
    const edge = (W / 2) * K
    x0 = Math.max(-edge, x0)
    x1 = Math.min(edge, x1)
    const over = sim.phase === 'over' && sim.winner >= 0
    let view = clamp(Math.max(((x1 - x0) * 40) / asp, y1 * 40), 380, 500)
    let cx = (x0 + x1) / 2
    if (over) { view = 330; cx = pos[sim.winner].x }
    const half = Math.max(0, edge - (view * asp) / 80)
    if (isTouch && !over) {
      // 手機：下方留一條給搖桿與按鍵，兩側也可以超出場地，砲車不會被蓋住
      view = Math.min(clamp(Math.max(((x1 - x0) * 40) / asp, (y1 + BAND) * 40), 380, 500), 990 / asp)
      const room = Math.max(0, 12.4 - (view * asp) / 80) // 天空圖寬 25 公尺
      // 砲車站得高時少留一點，才不會頂到上方名牌
      band = clamp(view / 40 - Math.max(pos[0].y, pos[1].y) - 4.3, 0.8, BAND)
      stage.look(clamp(cx, -room, room), view / 80 - band, view, 2.6)
    } else stage.look(clamp(cx, -half, half), over ? Math.max(view / 80, pos[sim.winner].y + 1) : view / 80, view, 2.6)
    fx.update(dt)
    stage.render(dt, real)
  }

  if (first) arena.round(first)
  return {
    ready: stage.loaded(), event, frame,
    resize: stage.resize,
    reset(sim) { event({ type: 'round' }, sim) },
    dispose: stage.dispose
  }
}
