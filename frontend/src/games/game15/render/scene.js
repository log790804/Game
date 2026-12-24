// 把模擬狀態畫成像素畫面，並把事件轉成特效、鏡頭與光源。
import { isTouch } from '@/shared/touch/device'
import { createPixelStage, GLSL } from '@/shared/pixel/stage'
import { createSpriteKit } from '@/shared/pixel/sprite'
import { createPixelFx } from '@/shared/pixel/fx'
import { canEat, canSwallow, KINDS, LEVELS, MOVE, PEARL, RULES, SHARK, SUPER, REEFS } from '../sim'
import { createViews } from './views'
import { createWorld, bubbles, FOAM } from './world'
import { createNpc, createPlayer } from './fish'
import { art } from './art'
import p1 from './p1.json'
import p2 from './p2.json'
import npc from './npc.json'

const RAMP = ['fire', 'ice']
const LIGHT = ['#ff9a6a', '#8fe9ff']
const TINT = ['#ff5a5a', '#4fc8ff']
const MEAT = ['#ffffff', '#ffd0d8', '#ff6a8a', '#a82a5a']
const { PI } = Math

export function createScene(THREE, canvas, { calm = false } = {}) {
  const stage = createPixelStage(THREE, canvas, { calm, minView: 240, maxView: 480, bloom: 0.34 })
  const kit = createSpriteKit(stage)
  const cams = createViews(stage)
  const fx = createPixelFx(stage)
  // 鏡頭拉近後特效會跟著變大，統一縮小，才不會蓋住自己的魚
  const { star, ring, glow } = fx
  fx.star = (x, y, r, ...o) => star(x, y, r * 0.6, ...o)
  fx.ring = (x, y, r, c, o = {}) => ring(x, y, r * 0.78, c, { ...o, thick: Math.min(3, o.thick ?? 3) })
  fx.glow = (x, y, r, c, o = {}) => glow(x, y, r * 0.75, c, { ...o, power: (o.power ?? 0.8) * 0.7 })
  const world = createWorld(kit, stage, fx)
  const players = [p1, p2].map((d, i) => createPlayer(kit, kit.sheet(art(`p${i + 1}`), d), i))
  const sheet = kit.sheet(art('npc'), npc)
  const pool = []
  const live = new Map()
  const makeNpc = () => { const v = createNpc(kit, sheet); v.s.has = (n) => !!npc.anims[n]; return v }
  const shark = kit.sprite(sheet, { z: 30 }).show(false)
  const caps = Array.from({ length: 14 }, () => kit.image(art('bubble'), 48, 48, { z: 28 }).show(false))

  const quad = (w, h, z, uniforms, body) => {
    const names = Object.entries(uniforms).map(([k, v]) => `uniform ${v.value?.isVector2 ? 'vec2' : 'float'} ${k};`).join('')
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { t: { value: 0 }, a: { value: 1 }, c: { value: new THREE.Color() }, s: { value: new THREE.Vector2(w * stage.ppm, h * stage.ppm) }, ...uniforms },
      vertexShader: 'varying vec2 p; uniform vec2 s; void main(){ p = position.xy*s; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 p; uniform float t, a; uniform vec3 c; uniform vec2 s; ${names} ${GLSL} ${body}`
    }))
    m.scale.set(w, h, 1)
    m.visible = false
    m.frustumCulled = false
    m.renderOrder = z
    stage.scene.add(m)
    return m
  }
  const colour = (m, hex) => m.material.uniforms.c.value.setStyle(hex, THREE.LinearSRGBColorSpace)

  // 肉塊：被咬掉的體重，誰都可以搶
  const orbs = Array.from({ length: 70 }, () => quad(0.3, 0.3, 12, {}, 'void main(){ vec2 q = floor(p) + .5; float d = length(q); if (d > 5.6) discard; vec3 k = d > 4.4 ? vec3(.22,.03,.16) : (q.x < -.6 && q.y > .6 && d < 3.4) ? vec3(1.,.94,.92) : q.y < -1.6 ? c*.72 : c; gl_FragColor = vec4(k, 1.); }'))
  // 珍珠：帶粉紫光澤的圓珠與轉動的光芒，外圈顯示剩餘時間
  const pearl = quad(1.5, 1.5, 24, { left: { value: 1 } }, `
    void main(){ vec2 q = floor(p) + .5; float d = length(q); float R = ${(PEARL.r * 40).toFixed(1)}; float g = atan(q.x, q.y)/6.2832 + .5;
      if (d < R) { vec2 n = q/R; float l = dot(vec3(n, sqrt(max(0., 1. - dot(n, n)))), normalize(vec3(-.5, .65, .6))); vec3 k = l > .93 ? vec3(1.) : l > .62 ? vec3(1.,.90,.95) : l > .28 ? vec3(.96,.74,.90) : l > -.05 ? vec3(.70,.55,.86) : vec3(.44,.40,.76); if (n.y < -.35 && l < .3 && d < R - 2.) k += vec3(.10,.22,.22); gl_FragColor = vec4(d > R - 1.3 ? vec3(.24,.10,.34) : k, 1.); return; }
      if (d > R + 4. && d < R + 7.) { gl_FragColor = g < left ? vec4(c, 1.) : vec4(.05,.03,.13,.8); return; }
      float ray = step(.82, abs(sin(atan(q.y, q.x)*4. + t*1.4)))*smoothstep(30., R, d)*.5; ray = ditherStep(ray, 4.); if (ray <= 0.) discard; gl_FragColor = vec4(vec3(1.,.86,.62)*ray, 0.); }`)
  // 吸水漩渦：流向嘴巴的水紋
  const cones = [0, 1].map((i) => {
    const m = quad(MOVE.suck.range, 4.4, 17, {}, `
    void main(){ float x = p.x/s.x + .5; float w = s.y*.5*(.16 + .84*x); float v = p.y/w; if (abs(v) > 1.) discard;
      float n = vnoise(vec2(x*7. + t*9. - abs(v)*1.5, v*4.5 + sin(t*4. + x*6.)*.8)); float l = step(.63, n)*(1. - x)*(1. - v*v); float g = (1. - x)*(1. - abs(v))*.28; float k = ditherStep((l*.85 + g)*a, 6.); if (k <= 0.) discard;
      gl_FragColor = vec4(mix(c, vec3(1.), l*.7)*k, k*.35); }`)
    colour(m, LIGHT[i])
    return m
  })
  // 吞食拉鋸條：左右兩色對推
  const tug = quad(2.6, 0.36, 62, { v: { value: 0.5 } }, `
    void main(){ vec2 q = floor(p + s*.5); if (q.x < 1. || q.y < 1. || q.x >= s.x - 1. || q.y >= s.y - 1.) { gl_FragColor = vec4(.05,.03,.13,1.); return; }
      float x = q.x/s.x; vec3 k = x < v ? c : vec3(1.) - c*vec3(.75,.55,.0); k = abs(x - v) < .02 ? vec3(1.) : k*(q.y > s.y*.55 ? 1.15 : .8); gl_FragColor = vec4(k, 1.); }`)
  // 體力：三格，只在沒滿時顯示
  const pips = [0, 1].map((i) => {
    const m = quad(0.8, 0.15, 61, { v: { value: 3 } }, 'void main(){ vec2 q = floor(p + s*.5); float k = q.x/s.x*3.; float f = fract(k); bool rim = q.y < 1. || q.y >= s.y - 1. || f < .1 || f > .9; vec3 z = rim ? vec3(.05,.03,.13) : k < v ? (floor(k) + 1. <= v ? c : c*.6) : vec3(.16,.15,.32); gl_FragColor = vec4(z, 1.); }')
    colour(m, TINT[i])
    return m
  })
  const marks = [0, 1].map((i) => {
    const m = quad(0.34, 0.25, 60, {}, 'void main(){ vec2 q = floor(p) + .5; float w = (q.y + s.y*.5)*.68; if (abs(q.x) > w) discard; bool rim = abs(q.x) > w - 1.6 || q.y > s.y*.5 - 1.6; gl_FragColor = vec4(rim ? vec3(.05,.03,.13) : c, 1.); }')
    colour(m, TINT[i])
    return m
  })
  // 巨鯊來襲的警告帶
  const lane = quad(RULES.w + 6, SHARK.half * 2, 4, { d: { value: 1 } }, `
    void main(){ vec2 q = floor(p); float e = abs(q.y)/(s.y*.5); float ch = step(.5, fract((q.x*d - abs(q.y)*.9)/64. - t*2.4)); float k = (e > .93 ? .9 : ch*.42 + .10)*a; k = ditherStep(k, 6.); if (k <= 0.) discard; gl_FragColor = vec4(vec3(1.,.16,.26)*k, k*.6); }`)
  // 雷光領域的力場
  const field = quad(SUPER.storm.range * 2, SUPER.storm.range * 2, 7, {}, `
    void main(){ float r = length(p)/(s.x*.5); if (r > 1.) discard; float g = atan(p.y, p.x); float n = abs(vnoise(vec2(g*3. + floor(t*14.)*3.7, r*6.)) - .5); float k = step(n, .018)*r*.8 + smoothstep(.95, .99, r)*.5 + r*r*.10; k = ditherStep(k*a, 5.); if (k <= 0.) discard; gl_FragColor = vec4(vec3(.36,.86,1.)*k, k*.3); }`)
  const cine = quad(40, 24, 9, { o: { value: new THREE.Vector2() } }, `
    void main(){ vec2 d = p - o; float g = atan(d.y, d.x)*16.; float k = hash(vec2(floor(g), floor(t*15.))); float w = step(.6, k)*smoothstep(90. + k*120., 330., length(d))*smoothstep(.5, .2, abs(fract(g) - .5));
      float v = floor(a*.8*24. + .5)/24.; gl_FragColor = vec4(mix(vec3(.02,.01,.10), c, w*.85)*v, v); }`)

  // 自己腳下的光圈：混在魚群裡也一眼找得到
  const halo = quad(3, 3, 6, {}, 'void main(){ float r = length(p)/(s.x*.5); if (r > 1.) discard; float ring = smoothstep(.80, .84, r)*smoothstep(.94, .90, r)*(.55 + .45*step(.5, fract(atan(p.y, p.x)*.6366*2. + t*.5))); float k = ditherStep((1. - r)*(1. - r)*.5 + ring*.6, 6.); if (k <= 0.) discard; gl_FragColor = vec4(c*k, k*.25); }')
  // 成長條：再吃多少就進化
  const grow = quad(1.7, 0.2, 61, { v: { value: 0 } }, 'void main(){ vec2 q = floor(p + s*.5); bool rim = q.x < 1. || q.y < 1. || q.x >= s.x - 1. || q.y >= s.y - 1.; vec3 z = rim ? vec3(.05,.03,.13) : q.x/s.x < v ? (q.y > s.y*.5 ? vec3(.80,1.,.45) : vec3(.36,.86,.30)) : vec3(.14,.16,.34); gl_FragColor = vec4(z, 1.); }')
  // 畫面外的對手與珍珠：貼在畫面邊緣的指標
  const pins = [0, 1].map(() => {
    const m = quad(1.9, 1.9, 70, { g: { value: 0 } }, 'void main(){ vec2 q = floor(p) + .5; float d = length(q); vec2 u = vec2(cos(g), sin(g)); float f = dot(q, u); float w = abs(dot(q, vec2(-u.y, u.x))); if (d < 23.) { gl_FragColor = d > 19. ? vec4(c, 1.) : vec4(.07,.09,.24, 1.); return; } if (f > 18. && f < 36. && w < (36. - f)*.75) { gl_FragColor = vec4(c, 1.); return; } if (d < 25. || (f > 18. && f < 38. && w < (39. - f)*.8)) { gl_FragColor = vec4(.05,.03,.13,1.); return; } discard; }')
    const pin = {
      m, on: false, x: 0, y: 0,
      set(cx, cy, o, want, hex, hurry) {
        const hw = stage.vw / 80
        const hh = stage.vh / 80
        const dx = o.x - cx
        const dy = o.y - cy
        pin.on = want && (Math.abs(dx) > hw - 0.2 || Math.abs(dy) > hh - 0.2)
        m.visible = pin.on
        if (!pin.on) return
        // 上方讓出計分板的位置；手機再讓出瀏海，以及兩側下方的搖桿與按鍵
        const side = isTouch ? 1 + hh * 0.34 : 1
        const px = Math.max(-hw + side, Math.min(hw - side, dx))
        const low = isTouch && Math.abs(px) > hw - hh * 1.6 ? hh * 0.15 : 1.1 - hh
        pin.x = cx + px
        pin.y = cy + Math.max(low, Math.min(hh - 2.5, dy))
        m.position.set(stage.snap(pin.x), stage.snap(pin.y), 0)
        m.scale.setScalar(1.9 * (hurry && Math.sin(clock * 16) > 0 ? 1.12 : 1))
        m.material.uniforms.g.value = Math.atan2(o.y - pin.y, o.x - pin.x)
        colour(m, hex)
      }
    }
    return pin
  })
  const faces = [0, 1].map((i) => kit.image(art(`face${i + 1}`), 34, 34, { z: 71 }).show(false))
  faces.forEach((f) => f.u.scale.value.set(0.8, 0.8))
  const gem = quad(0.6, 0.6, 71, {}, 'void main(){ vec2 q = floor(p) + .5; float d = length(q); if (d > 11.) discard; vec3 k = length(q - vec2(-4., 4.)) < 2.6 ? vec3(1.) : q.y - q.x > -3. ? vec3(1.,.88,.95) : vec3(.80,.62,.90); gl_FragColor = vec4(k, 1.); }')
  let hudFor = null
  const cu = cine.material.uniforms
  const follow = stage.onCamera
  stage.onCamera = (x, y) => { follow(x, y); hudFor?.(x, y) }

  // 特寫只給主角自己的畫面，別人出招時鏡頭不會離開自己的魚
  const closeUp = (id, ...a) => { cams.only(id); stage.focus(...a); cams.again() }

  let clock = 0
  let emitT = 0
  let tick = 0
  let cineLeft = 0
  let cineId = 0
  const danger = [0, 0] // 正被對手盯上、可能被吞的時間
  let ghosts = []
  let quiet = 0 // 吞噬大字顯示期間不疊其他字
  const text = (s, x, y, o) => fx.text(s, x, Math.min(RULES.top - 0.4, y), { ...o, size: Math.round((o.size ?? 16) * 0.8) })

  // 鏡頭以自己的魚為中心，往前進方向多看一點；越長越大就拉得越遠
  function goal(sim, at, id, single, over) {
    const p = sim.players[id]
    const q = sim.players[1 - id]
    const [x, y] = at(p)
    let view = (single ? [300, 325, 355, 390, 430] : [345, 370, 400, 435, 475])[p.level - 1]
    if (over) view = 300
    // 對手靠近時拉遠一點，讓兩條魚都在畫面裡
    else if (single && q.state !== 'out' && Math.hypot(q.x - x, q.y - y) < 10) view += 45
    const hw = (view / 80) * (stage.vw / stage.vh)
    const hh = view / 80
    const fit = (v, lo, hi) => (lo > hi ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, v)))
    // 手機：游到牆邊時鏡頭繼續往外，魚才不會躲到搖桿、按鍵或瀏海後面
    const past = isTouch ? hh * 1.6 : 0.5
    return [fit(x + (over ? 0 : p.vx * 0.16), -RULES.w / 2 - past + hw, RULES.w / 2 + past - hw), fit(y + (over ? 0 : p.vy * 0.1 + 0.3), RULES.floor - 0.9 + hh, RULES.top + 2 - hh), view, over ? 2.6 : 7]
  }

  // 只屬於某一位玩家的畫面：魚能不能吃的顏色、自己的光圈與成長條、指向對手與珍珠的箭頭
  function mine(sim, at, id, over) {
    const me = sim.players[id]
    const foe = sim.players[1 - id]
    const [x, y] = at(me)
    for (const f of sim.fish) {
      const v = live.get(f.n)
      if (!v) continue
      // 看不到的魚不畫，兩個畫面才不會加倍負擔
      v.s.show(Math.abs(f.x - stage.cam.x) < stage.vw / 80 + 3 && Math.abs(f.y - stage.cam.y) < stage.vh / 80 + 2.5)
      const ok = canEat(me, f)
      v.mood(f, f.kind === 'gold' ? 'gold' : ok ? 'food' : KINDS[f.kind].hunts ? 'danger' : 'big', clock)
    }
    const on = me.state !== 'out' && !over
    halo.visible = on && me.state !== 'held'
    halo.position.set(x, y, 0)
    const size = 1 + me.r * 2.7
    halo.scale.setScalar(size)
    halo.material.uniforms.s.value.setScalar(size * stage.ppm)
    halo.material.uniforms.t.value = clock
    colour(halo, TINT[id])
    grow.visible = on && me.state !== 'held'
    const top = LEVELS[me.level + 1]?.mass
    grow.material.uniforms.v.value = top ? (me.mass - LEVELS[me.level].mass) / (top - LEVELS[me.level].mass) : 1
    grow.position.set(stage.snap(x), stage.snap(y - me.r * 1.05 - 0.25), 0)
    marks.forEach((m, i) => { m.visible = m.visible && !over })

    const risk = canSwallow(foe, me)
    const prey = canSwallow(me, foe)
    if (foe.state !== 'out' && !over) players[1 - id].s.edge(risk ? '#ff2a4a' : prey ? '#8dff7a' : '#ffffff', risk || prey ? 1 : 0.6)
    players[id].s.edge(me.rage > 0 ? '#ffd45a' : id ? '#8feaff' : '#ffc0a8', me.rage > 0 ? 1 : 0.7)
    hudFor = (cx, cy) => {
      const o = sim.pearl
      pins[0].set(cx, cy, foe, foe.state !== 'out' && !over, risk ? '#ff2a4a' : prey ? '#6fe85a' : '#e8f0ff', risk)
      faces.forEach((f, i) => f.show(pins[0].on && i === 1 - id).at(pins[0].x, pins[0].y))
      pins[1].set(cx, cy, o ?? foe, !!o && o.by < 0 && !over, '#ffd45a', false)
      gem.visible = pins[1].on
      gem.position.set(pins[1].x, pins[1].y, 0)
      cine.visible = cu.a.value > 0.02 && !calm && cineId === id
      cine.position.set(cx, cy, 0)
      cine.material.uniforms.o.value.set((sim.players[cineId].x - cx) * 40, (sim.players[cineId].y - cy) * 40)
    }
  }

  const api = {
    stage, players,
    ready: stage.loaded(),
    resize: stage.resize,
    reset() {
      cams.reset()
      for (const v of live.values()) { v.s.show(false); pool.push(v) }
      live.clear()
      players.forEach((v) => v.reset())
      cineLeft = 0
      ghosts = []
      danger.fill(0)
    },
    event(e, sim) {
      const c = RAMP[e.id]
      const me = players[e.id]
      const by = RAMP[e.by] ?? 'white'
      cams.aim([e.id, e.by], e.x, e.y)
      switch (e.type) {
        case 'dash':
          bubbles(fx, e.x, e.y, 12, 1.3, -e.ax * 4, -e.ay * 4)
          fx.ring(e.x - e.ax * 0.4, e.y - e.ay * 0.4, 0.9, FOAM, { life: 0.26, thick: 3 })
          fx.sparks(e.x, e.y, 9, c, { angle: Math.atan2(-e.ay, -e.ax), spread: 0.4, speed: 10, life: 0.25, g: 0, streak: 0.06 })
          me.impulse(5)
          break
        case 'turn': bubbles(fx, sim.players[e.id].x, sim.players[e.id].y, 2, 0.6); break
        case 'tired': bubbles(fx, e.x, e.y + 0.3, 3, 0.5); pips[e.id].userData.shake = 0.3; break
        case 'eat': {
          const big = e.rank
          me.impulse(-3 - big)
          fx.star(e.x, e.y, 0.35 + big * 0.2, e.kind === 'gold' ? 'gold' : c, { n: 8, life: 0.15 })
          fx.sparks(e.x, e.y, 4 + big * 4, e.kind === 'gold' ? 'gold' : MEAT, { speed: 5 + big, life: 0.35, g: 2, streak: 0.02 })
          bubbles(fx, e.x, e.y, 3 + big * 2, 0.8)
          text(`+${e.n}`, e.x, e.y + 0.4, { size: 11 + big * 2 + (e.kind === 'gold' ? 6 : 0), vy: 3, g: 4, life: 0.6, top: '#ffffff', bottom: e.kind === 'gold' ? '#ffb02a' : LIGHT[e.id] })
          if (big >= 3 || e.kind === 'gold') { fx.ring(e.x, e.y, 0.8 + big * 0.35, e.kind === 'gold' ? 'gold' : c, { life: 0.3 }); fx.glow(e.x, e.y, 1 + big * 0.4, e.kind === 'gold' ? 'gold' : c, { life: 0.25 }); stage.shake(0.06 + big * 0.03) }
          if (e.kind === 'gold') { stage.flash(0.18, '#ffe27a'); fx.sparks(e.x, e.y, 26, 'gold', { speed: 10, life: 0.6, g: 3 }) }
          break
        }
        case 'gorge':
          fx.ring(e.x, e.y, 2.6, 'gold', { life: 0.45, thick: 4 })
          fx.sparks(e.x, e.y, 30, 'gold', { speed: 12, life: 0.5, g: 0 })
          text('狂吃模式！', e.x, e.y + 1.3, { size: 26, vy: 1.6, g: 1.4, life: 1, top: '#ffffff', bottom: '#ffb02a' })
          me.impulse(-9)
          stage.shake(0.25)
          break
        case 'orb': fx.star(e.x, e.y, 0.3, c, { n: 6, life: 0.12 }); break
        case 'level':
          if (e.up) {
            fx.star(e.x, e.y, 1.6 + e.level * 0.3, c, { n: 16, life: 0.35 })
            fx.ring(e.x, e.y, 2 + e.level * 0.35, 'gold', { life: 0.5, thick: 6 })
            fx.ring(e.x, e.y, 1.4 + e.level * 0.3, c, { life: 0.4 })
            fx.glow(e.x, e.y, 2.6, c, { life: 0.3, power: 0.5, light: 0.8 })
            fx.sparks(e.x, e.y, 30, 'gold', { speed: 11, life: 0.6, g: 3 })
            bubbles(fx, e.x, e.y, 14, 2)
            if (clock > quiet) text(e.level === 5 ? '霸主！' : '進化！', e.x, e.y + 1.1, { size: 18 + e.level * 2, vy: 2, g: 2, life: 0.9, top: '#ffffff', bottom: '#ffb02a' })
            me.hit(0.09)
            me.impulse(-7)
            stage.shake(0.14)
          } else fx.ring(e.x, e.y, 1.2, 'violet', { life: 0.35 })
          break
        case 'spit': fx.ring(e.x, e.y, 0.5 + e.k * 0.7, FOAM, { life: 0.25 }); bubbles(fx, e.x, e.y, 10, 1, e.ax * 5, e.ay * 5); me.impulse(4 + e.k * 4); stage.shake(0.05 + e.k * 0.08); break
        case 'loaded': fx.ring(e.x, e.y, 1.3, c, { life: 0.25 }); fx.glow(e.x, e.y, 1.6, c, { life: 0.25 }); break
        case 'trap':
          fx.ring(e.x, e.y, 1.6, FOAM, { life: 0.35, thick: 5 })
          bubbles(fx, e.x, e.y, 18, 1.6)
          text('困住！', e.x, e.y + 1, { size: 19, vy: 2, g: 2, bottom: '#5fe6ff', top: '#ffffff' })
          stage.shake(0.2)
          break
        case 'trapFish': fx.ring(e.x, e.y, 0.8, FOAM, { life: 0.22 }); break
        case 'pop': fx.ring(e.x, e.y, 0.8, FOAM, { life: 0.2, thick: 3 }); bubbles(fx, e.x, e.y, 8, 1.2); if (e.cut) text('刺破！', e.x, e.y + 0.8, { size: 16 }); break
        case 'bite': {
          me.hit(0.14)
          me.impulse(8)
          me.knock(e.dx, e.dy, e.crit ? 1.3 : 0.9)
          const a = Math.atan2(e.dy, e.dx)
          fx.star(e.x, e.y, e.crit ? 2 : 1.4, by, { n: 13, life: 0.22 })
          // 上下兩排咬合的弧光
          const deg = (a * 180) / PI
          fx.slash(e.x - e.dx * 0.3, e.y - e.dy * 0.3, { from: deg + 120, to: deg + 8, r: 1.2, width: 0.45, ramp: by, life: 0.2 })
          fx.slash(e.x - e.dx * 0.3, e.y - e.dy * 0.3, { from: deg - 120, to: deg - 8, r: 1.2, width: 0.45, ramp: by, life: 0.2 })
          fx.sparks(e.x, e.y, e.crit ? 34 : 20, MEAT, { angle: a, spread: 0.8, speed: 14, life: 0.45, g: 3 })
          fx.glow(e.x, e.y, 2.2, by, { life: 0.2, power: 0.5, light: 0.9 })
          bubbles(fx, e.x, e.y, 14, 2)
          text(e.crit ? '咬尾巴！' : '咬！', e.x, e.y + 1, { size: e.crit ? 24 : 18, vy: 2.4, g: 2, bottom: '#ff5a3a' })
          stage.shake(e.crit ? 0.42 : 0.28)
          stage.split(e.crit ? 2.4 : 1.4)
          break
        }
        case 'clash':
          fx.star(e.x, e.y, 2.2, 'white', { n: 18, life: 0.28 })
          fx.ring(e.x, e.y, 3.4, 'fire', { life: 0.4 })
          fx.ring(e.x, e.y, 2.4, 'ice', { life: 0.4 })
          fx.sparks(e.x, e.y, 40, 'gold', { speed: 15, life: 0.45, g: 2 })
          bubbles(fx, e.x, e.y, 24, 2.4)
          text('對撞！', e.x, e.y + 1.2, { size: 24, vy: 2, g: 2, top: '#ffffff', bottom: '#d9a0ff' })
          stage.flash(0.25)
          stage.shake(0.5)
          stage.split(3)
          break
        case 'grab':
          players[e.id].hit(0.12)
          fx.star(e.x, e.y, 1.5, by, { n: 14, life: 0.18 })
          fx.ring(e.x, e.y, 2.2, by, { life: 0.35, thick: 6 })
          bubbles(fx, e.x, e.y, 18, 2)
          text('連按掙脫！', e.x, e.y + 1.9, { size: 20, vy: 0.6, g: 0.3, life: 0.75, top: '#ffffff', bottom: LIGHT[e.id] })
          stage.shake(0.4)
          stage.split(2)
          break
        case 'struggle': bubbles(fx, e.x, e.y, 3, 1.2); fx.sparks(e.x, e.y, 3, c, { speed: 7, life: 0.2, g: 0 }); stage.shake(0.04); break
        case 'dodge': {
          const q = sim.players[e.id]
          fx.ring(e.x, e.y, 1.9, c, { life: 0.32, thick: 3 })
          fx.sparks(q.x, q.y, 16, c, { angle: Math.atan2(-q.ay, -q.ax), spread: 0.5, speed: 13, life: 0.3, g: 0, streak: 0.07 })
          bubbles(fx, e.x, e.y, 16, 1.8)
          text('完美閃避！', q.x, q.y + 1.2, { size: 22, vy: 2, g: 2, top: '#ffffff', bottom: LIGHT[e.id] })
          me.impulse(7)
          ghosts.push({ x: q.x, y: q.y, dx: q.ax, dy: q.ay, t: 0.3, id: e.id })
          stage.flash(0.12, LIGHT[e.id])
          stage.split(1.8)
          break
        }
        case 'pearl': fx.glow(e.x, e.y, 3, 'gold', { life: 0.5, light: 1 }); fx.ring(e.x, e.y, 2.6, 'gold', { life: 0.5, thick: 3 }); fx.sparks(e.x, e.y, 24, 'gold', { speed: 8, life: 0.7, g: 1 }); break
        case 'pearlGet': fx.ring(e.x, e.y, 1.6, c, { life: 0.35, thick: 3 }); fx.sparks(e.x, e.y, 16, 'gold', { speed: 8, life: 0.4, g: 0 }); me.impulse(-5); text('搶到珍珠！', e.x, e.y + 0.9, { size: 18, vy: 2, g: 2, top: '#ffffff', bottom: LIGHT[e.id] }); break
        case 'pearlTick': text(`+${e.n}`, e.x + 0.5, e.y + 0.3, { size: 13, vy: 2.4, g: 3, life: 0.45, top: '#ffffff', bottom: '#ffb8e0' }); fx.sparks(e.x, e.y, 4, 'gold', { speed: 4, life: 0.3, g: 0 }); break
        case 'pearlDrop': fx.star(e.x, e.y, 1, 'gold', { n: 10, life: 0.2 }); bubbles(fx, e.x, e.y, 10, 1.4); break
        case 'pearlEnd': fx.sparks(e.x, e.y, 30, 'gold', { speed: 11, life: 0.6, g: 2 }); fx.ring(e.x, e.y, 2, 'gold', { life: 0.4, thick: 3 }); if (e.id >= 0) text(`守住珍珠！+${e.n}`, e.x, e.y + 1, { size: 22, vy: 2, g: 2, top: '#ffffff', bottom: '#ffb02a' }); break
        case 'escape':
          fx.star(e.x, e.y, 2.2, c, { n: 16, life: 0.3 })
          fx.ring(e.x, e.y, 2.8, c, { life: 0.4, thick: 6 })
          fx.sparks(e.x, e.y, 30, c, { speed: 14, life: 0.45, g: 2 })
          bubbles(fx, e.x, e.y, 24, 2.4)
          text('掙脫！', e.x, e.y + 1.2, { size: 26, vy: 2, g: 2, top: '#ffffff', bottom: LIGHT[e.id] })
          me.impulse(9)
          stage.flash(0.2, LIGHT[e.id])
          stage.shake(0.4)
          break
        case 'swallow':
          fx.star(e.x, e.y, 1.7, by, { n: 20, life: 0.28 })
          fx.ring(e.x, e.y, 4.4, by, { life: 0.5, thick: 5 })
          fx.ring(e.x, e.y, 2.8, 'gold', { life: 0.35, thick: 3 })
          fx.sparks(e.x, e.y, 60, MEAT, { speed: 16, life: 0.7, g: 3, size: 3 })
          fx.glow(e.x, e.y, 4, by, { life: 0.35, power: 0.45, light: 0.4 })
          bubbles(fx, e.x, e.y, 34, 3)
          quiet = clock + 0.8
          text(`${e.upset ? '逆轉吞噬' : '吞噬'}！+${e.n}`, e.x, e.y + 2, { size: 30, vy: 2, g: 1.6, life: 1.2, top: '#ffffff', bottom: '#ff5a3a' })
          players[e.by].impulse(-12)
          closeUp(e.by, e.x, e.y, 0.5, 0.72)
          stage.flash(0.25, LIGHT[e.by])
          stage.shake(0.75)
          stage.split(3.4)
          break
        case 'respawn': fx.pillar(e.x, e.y + 3.5, 7, 1.6, -PI / 2, c, 0.5); fx.ring(e.x, e.y, 1.6, c, { life: 0.4 }); bubbles(fx, e.x, e.y, 24, 2); break
        case 'alert': text('！', e.x, e.y + 0.7, { size: 24, vy: 1, g: 1, life: 0.5, top: '#ffffff', bottom: '#ff2a4a' }); break
        case 'lunge': bubbles(fx, e.x, e.y, 10, 1.4); break
        case 'hurt':
          me.hit(0.16)
          me.impulse(9)
          me.knock(-(sim.players[e.id]?.facing ?? 1), 0.3)
          fx.star(e.x, e.y, 1.8, 'violet', { n: 12, life: 0.22 })
          fx.sparks(e.x, e.y, 26, MEAT, { speed: 13, life: 0.45, g: 3 })
          text('被咬！', e.x, e.y + 1, { size: 20, vy: 2, g: 2, top: '#ffffff', bottom: '#c06aff' })
          stage.shake(0.35)
          stage.split(2)
          break
        case 'nip': fx.star(e.x, e.y, 1, 'gold', { n: 9, life: 0.16 }); fx.sparks(e.x, e.y, 12, MEAT, { speed: 9, life: 0.35 }); me.impulse(-6); stage.shake(0.12); break
        case 'wall': fx.dust(e.x, e.y, 5, e.k); me.impulse(-6 * e.k); stage.shake(0.08); break
        case 'sting': fx.sparks(e.x, e.y, 14, ['#ffffff', '#ffb0e0', '#ff5aa0', '#a02a7a'], { speed: 7, life: 0.35, g: 0 }); world.sting(REEFS[0].x * e.x > 0 ? 0 : 1); break
        case 'gold': fx.glow(e.x, e.y, 2.4, 'gold', { life: 0.6, light: 1.4 }); fx.sparks(e.x, e.y, 20, 'gold', { speed: 7, life: 0.6, g: 0 }); break
        case 'goldGone': fx.sparks(e.x, e.y, 14, 'gold', { speed: 5, life: 0.5, g: 0 }); break
        case 'gaugeFull': fx.ring(e.x, e.y, 2.2, 'gold', { life: 0.45 }); fx.glow(e.x, e.y, 2.6, 'gold', { life: 0.45, light: 1.4 }); fx.sparks(e.x, e.y, 26, 'gold', { speed: 9, life: 0.6, g: 0 }); break
        case 'super':
          cineLeft = 0.7
          cineId = e.id
          fx.star(e.x, e.y, 2.4, c, { n: 18, life: 0.25 })
          fx.ring(e.x, e.y, 5.5, c, { life: 0.6, thick: 8 })
          fx.glow(e.x, e.y, 5, c, { life: 0.5, power: 0.5, light: 0.8 })
          fx.sparks(e.x, e.y, 60, c, { speed: 17, life: 0.8, g: -3, size: 3 })
          bubbles(fx, e.x, e.y, 30, 3)
          me.impulse(-10)
          closeUp(e.id, e.x, e.y, 0.6, 0.62)
          stage.flash(0.5, LIGHT[e.id])
          stage.shake(0.5)
          break
        case 'storm':
          fx.star(e.x, e.y, 2.6, 'ice', { n: 20, life: 0.25 })
          ring(e.x, e.y, SUPER.storm.range, 'ice', { life: 0.5, thick: 6 })
          fx.ring(e.x, e.y, SUPER.storm.range * 0.7, 'white', { life: 0.35, thick: 3 })
          fx.glow(e.x, e.y, 6, 'ice', { life: 0.4, power: 0.45, light: 0.9 })
          e.hits.slice(-10).forEach(([x, y]) => { fx.bolt(e.x, e.y, x, y, '#e8fbff', { w: 3, life: 0.35 }); fx.star(x, y, 0.7, 'ice', { n: 8, life: 0.25 }) })
          if (e.near) text('麻痺！', e.hits.at(-1)[0], e.hits.at(-1)[1] + 1, { size: 24, vy: 2, g: 2, top: '#ffffff', bottom: '#5fe6ff' })
          stage.flash(0.4, '#c8f0ff')
          stage.shake(0.8)
          stage.split(3.5)
          break
        case 'rageEnd': fx.ring(e.x, e.y, 1.6, 'fire', { life: 0.35 }); break
        case 'crunch': fx.sparks(e.x, e.y, 8, MEAT, { speed: 9, life: 0.3 }); break
        case 'shark': stage.shake(0.4); break
        case 'sharkBite':
          fx.star(e.x, e.y, 2.2, 'gold', { n: 16, life: 0.3 })
          fx.sparks(e.x, e.y, 40, 'gold', { speed: 15, life: 0.6, g: 3 })
          text(`咬到鯊魚！+${e.n}`, e.x, e.y + 1.2, { size: 22, vy: 2, g: 2 })
          stage.shake(0.4)
          break
        case 'devoured':
          fx.star(e.x, e.y, 3, 'violet', { n: 18, life: 0.4 })
          fx.sparks(e.x, e.y, 60, MEAT, { speed: 17, life: 0.7, g: 3, size: 3 })
          bubbles(fx, e.x, e.y, 36, 3)
          text('被巨鯊吞掉！', e.x, e.y + 1.2, { size: 26, vy: 2, g: 1.6, life: 1.1, bottom: '#ff2a4a' })
          stage.flash(0.4, '#ff4a5a')
          stage.shake(0.8)
          break
        default:
      }
    },
    frame(sim, dt, alpha, real) {
      clock += dt
      const frozen = sim.freeze > 0
      const a = frozen ? 1 : alpha
      const at = (o) => [o.px + (o.x - o.px) * a, o.py + (o.y - o.py) * a]
      const over = sim.phase === 'over'
      world.update(sim, dt, clock)

      sim.players.forEach((p, i) => {
        const [x, y] = at(p)
        const held = p.state === 'held'
        players[i].s.mesh.renderOrder = held ? 19 : 20 + (p.level < sim.players[1 - i].level ? 1 : 0)
        players[i].update(p, frozen ? dt * 0.35 : dt, clock, x, y, { held, win: over && sim.winner === i })
        const shown = p.state !== 'out'
        marks[i].visible = shown && !held
        marks[i].position.set(stage.snap(x), stage.snap(y + p.r * 1.15 + (sim.pearl?.by === i ? 1.25 : 0.5) + Math.round(Math.sin(clock * 5) * 1.4) / 40), 0)
        // 對手已經大到吞得下自己：記號變成閃爍的紅色警示
        const q = sim.players[1 - i]
        const risk = shown && !held && !over && q.state === 'free' && p.invul <= 0 && canSwallow(q, p) && Math.hypot(q.x - p.x, q.y - p.y) < 7
        if (risk && danger[i] <= 0) text('會被吞！', x, y + p.r + 1.1, { size: 17, vy: 1.2, g: 1, life: 0.7, top: '#ffffff', bottom: '#ff2a4a' })
        danger[i] = risk ? 5 : Math.max(0, danger[i] - dt)
        const blink = risk && Math.sin(clock * 20) > 0
        colour(marks[i], blink ? '#fff04a' : TINT[i])
        marks[i].scale.set(risk ? 0.51 : 0.34, risk ? 0.375 : 0.25, 1)
        const pip = pips[i]
        pip.visible = shown && !held && p.stamina < MOVE.stamina && !over
        pip.material.uniforms.v.value = p.stamina
        pip.userData.shake = Math.max(0, (pip.userData.shake ?? 0) - dt)
        pip.position.set(stage.snap(x + (pip.userData.shake > 0 ? Math.sin(clock * 90) * 0.06 : 0)), stage.snap(y - p.r * 1.05 - 0.48), 0)
        const cone = cones[i]
        cone.visible = p.suck > 0 && p.state === 'free'
        if (cone.visible) {
          const g = Math.atan2(p.ay, p.ax)
          const d = p.r * 0.7 + MOVE.suck.range / 2
          cone.position.set(x + p.ax * d, y + p.ay * d, 0)
          cone.rotation.z = g
          cone.material.uniforms.t.value = clock
          cone.material.uniforms.a.value = Math.min(1, p.suck * 6)
        }
        if (shown) stage.light(x + p.facing * p.r, y + p.r * 0.6, LIGHT[i], 2.2 + p.r, p.rage > 0 ? 1.1 : i ? 0.42 : 0.3)
      })

      const h = sim.players.find((p) => p.state === 'hold')
      tug.visible = !!h
      if (h) {
        const q = sim.players[1 - h.id]
        const [x, y] = at(h)
        const share = Math.max(0.03, Math.min(0.97, 0.5 + (h.struggle - q.struggle) * 0.5))
        // 玩家 1 固定在左邊
        tug.material.uniforms.v.value = h.id === 0 ? share : 1 - share
        colour(tug, '#ff4a4a')
        tug.position.set(stage.snap(x + Math.sin(clock * 70) * 0.03), stage.snap(y + h.r + 0.9), 0)
      }

      // 魚群
      for (const [n, v] of live) if (!sim.fish.some((f) => f.n === n)) { v.s.show(false); pool.push(v); live.delete(n) }
      let cap = 0
      const wrap = (x, y, r) => { const b = caps[cap]; if (!b) return; cap += 1; b.show(true).at(x, y); const k = Math.round(r * 2.5 * 40) / 48; b.u.scale.value.set(k * (1 + Math.sin(clock * 9 + cap) * 0.04), k * (1 - Math.sin(clock * 9 + cap) * 0.04)) }
      for (const f of sim.fish) {
        let v = live.get(f.n)
        if (!v) { v = pool.pop() ?? makeNpc(); v.bind(f); live.set(f.n, v) }
        const [x, y] = at(f)
        v.update(f, frozen ? 0 : dt, clock, x, y)
        if (f.bubble > 0) wrap(x, y, f.kind === 'cuda' ? f.r * 1.4 : f.r)
        if (f.kind === 'gold') stage.light(x, y, '#ffd45a', 2.2, 0.8)
      }
      for (const p of sim.players) if (p.bubble > 0 && p.state === 'free') wrap(...at(p), p.r * 1.25)
      for (const b of sim.bubbles) wrap(...at(b), b.r * 0.82)
      for (let i = cap; i < caps.length; i += 1) caps[i].show(false)
      orbs.forEach((m, i) => {
        const o = sim.orbs[i]
        m.visible = !!o && (o.life > 1.6 || Math.sin(clock * 24) > -0.2)
        if (!o) return
        const [x, y] = at(o)
        m.position.set(stage.snap(x), stage.snap(y), 0)
        colour(m, o.by >= 0 ? '#ff7a96' : '#ffb06a')
      })

      const o = sim.pearl
      pearl.visible = !!o && (o.left > 3 || Math.sin(clock * 22) > -0.5)
      if (o) {
        const [x, y] = at(o)
        pearl.position.set(stage.snap(x), stage.snap(y + (o.by < 0 ? Math.sin(clock * 3) * 0.1 : 0)), 0)
        pearl.material.uniforms.t.value = clock
        pearl.material.uniforms.left.value = o.left / PEARL.time
        colour(pearl, o.by < 0 ? '#ffd45a' : TINT[o.by])
        stage.light(x, y, '#ffd0ea', 2.6, 0.7)
      }

      // 巨鯊
      const s = sim.shark
      lane.visible = !!s && s.warn > 0
      shark.show(!!s && s.warn <= 0)
      if (s) {
        const [x, y] = at(s)
        lane.position.set(0, s.y, 0)
        lane.material.uniforms.t.value = clock
        lane.material.uniforms.d.value = s.dir
        lane.material.uniforms.a.value = Math.min(1, (SHARK.warn - s.warn) * 4) * (0.7 + 0.3 * Math.sin(clock * 18))
        const near = sim.players.some((p) => p.state !== 'out' && Math.abs(p.x - x) < 5)
        shark.frame(near ? 'shark-o' : 'shark-s', Math.floor(clock * 13)).at(x, y)
        shark.u.flip.value = s.dir
        shark.edge('#ff2a4a', 0.8)
        if (s.warn <= 0) { cams.aim([], x, s.y); stage.shake(0.03) }
      }

      emitT += frozen ? 0 : dt
      while (emitT > 1 / 60) {
        emitT -= 1 / 60
        tick += 1
        for (const p of sim.players) {
          if (p.state === 'out') continue
          const c = RAMP[p.id]
          if (p.dash > 0 || p.bite > 0.05) {
            fx.dot({ x: p.x + fx.R(-0.5, 0.5) * p.r, y: p.y + fx.R(-0.6, 0.6) * p.r, vx: -p.vx * 0.1, vy: -p.vy * 0.1, life: 0.3, size: 3, streak: 0.12, ramp: c })
            bubbles(fx, p.x - p.ax * p.r, p.y - p.ay * p.r, 1, 0.8)
          } else if (tick % 9 === p.id * 4 && Math.hypot(p.vx, p.vy) > 4) bubbles(fx, p.x - p.facing * p.r, p.y, 1, 0.5)
          if (p.suck > 0) {
            const g = Math.atan2(p.ay, p.ax) + fx.R(-0.75, 0.75)
            const d = fx.R(1.6, MOVE.suck.range)
            const mx = p.x + p.ax * p.r * 0.8
            const my = p.y + p.ay * p.r * 0.8
            fx.dot({ x: mx + Math.cos(g) * d, y: my + Math.sin(g) * d, vx: (-Math.cos(g) * d) / 0.32, vy: (-Math.sin(g) * d) / 0.32, life: 0.3, size: 2, streak: 0.04, ramp: tick % 3 ? FOAM : c })
            if (p.suck > MOVE.suck.full) fx.gather(mx, my, c, 0.9, 1)
          }
          if (p.gorge > 0) fx.dot({ x: p.x + fx.R(-1, 1) * p.r, y: p.y + fx.R(-0.8, 0.8) * p.r, vx: -p.vx * 0.15, vy: 1, life: 0.35, size: 3, ramp: 'gold' })
          if (p.rage > 0) {
            fx.dot({ x: p.x + fx.R(-1, 1) * p.r, y: p.y + fx.R(-0.7, 0.8) * p.r, vx: -p.vx * 0.2, vy: fx.R(1, 4), life: 0.4, size: 4, ramp: 'fire' })
            fx.dot({ x: p.x - p.ax * p.r, y: p.y + fx.R(-0.4, 0.4), vx: -p.vx * 0.3, vy: 1, life: 0.35, size: 3, streak: 0.08, ramp: 'fire' })
          }
          if (p.storm > 0) { fx.gather(p.x, p.y, 'ice', 3, 4); if (tick % 3 === 0) fx.bolt(p.x, p.y, p.x + fx.R(-2, 2), p.y + fx.R(-2, 2)) }
          if (p.magnet > 0 && tick % 6 === 0) for (const f of sim.fish) if (f.stun > 0 && Math.random() < 0.25) fx.bolt(p.x, p.y, f.x, f.y, '#8fe9ff', { w: 1, life: 0.1 })
          if (p.gauge >= 100 && tick % 3 === 0) fx.dot({ x: p.x + fx.R(-1, 1) * p.r, y: p.y - p.r * 0.5, vy: fx.R(2, 4), life: 0.4, size: 2, ramp: 'gold' })
          if (p.dizzy > 0 && tick % 8 === 0) fx.dot({ x: p.x + Math.cos(clock * 6) * 0.6, y: p.y + p.r + 0.2, vy: 0.4, life: 0.4, size: 4, ramp: 'gold' })
        }
        // 完美閃避留下的殘影水流
        for (const g of ghosts) { g.t -= 1 / 60; for (let k = 0; k < 3; k += 1) fx.dot({ x: g.x + fx.R(-0.6, 0.6), y: g.y + fx.R(-0.5, 0.5), vx: g.dx * 5, vy: g.dy * 5, life: 0.35, size: 3, streak: 0.1, ramp: RAMP[g.id] }) }
        ghosts = ghosts.filter((g) => g.t > 0)
        if (sim.pearl && tick % 3 === 0) fx.dot({ x: sim.pearl.x + fx.R(-0.4, 0.4), y: sim.pearl.y + fx.R(-0.4, 0.4), vy: 0.6, life: 0.5, size: 2, ramp: 'gold' })
        for (const f of sim.fish) if (f.kind === 'gold' && tick % 2 === 0) fx.dot({ x: f.x + fx.R(-0.3, 0.3), y: f.y + fx.R(-0.3, 0.3), vy: 0.5, life: 0.5, size: 2, ramp: 'gold' })
        if (s && s.warn <= 0) bubbles(fx, s.x - s.dir * fx.R(-3, 3.6), s.y + fx.R(-1, 1), 2, 1.6)
        if (over && sim.winner >= 0 && Math.random() < 0.5) bubbles(fx, sim.players[sim.winner].x, sim.players[sim.winner].y, 2, 3)
      }

      const caster = sim.players[1]
      const fu = field.material.uniforms
      fu.a.value = Math.max(0, Math.min(1, caster.magnet > 0 ? caster.magnet * 2 : 0))
      fu.t.value = clock
      field.visible = fu.a.value > 0
      field.position.set(caster.x, caster.y, 0)

      cineLeft -= real
      cu.a.value = Math.max(0, Math.min(1, cu.a.value + (cineLeft > 0 ? real * 9 : -real * 4)))
      cu.t.value = clock
      colour(cine, cineId ? '#3f8dff' : '#ff4a3a')

      fx.update(frozen ? dt * 0.25 : dt)

      // 單人、選單與結算用一個大畫面，雙人對戰左右各看自己的魚
      const star = over && sim.winner >= 0 ? sim.winner : 0
      const single = sim.solo || over
      cams.render(single ? 1 : 2, dt, real, (v) => goal(sim, at, single ? star : v.id, single, over), (v) => mine(sim, at, single ? star : v.id, over))
    },
    dispose: stage.dispose
  }
  return api
}
