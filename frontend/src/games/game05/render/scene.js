// 把模擬狀態畫成斜俯視的像素畫面。規則用格子座標（y 向下），畫面用公尺（y 向上）。
import { createPixelFx } from '@/shared/pixel/fx'
import { createSpriteKit } from '@/shared/pixel/sprite'
import { createPixelStage, GLSL } from '@/shared/pixel/stage'
import { assetUrl } from '@/utils/assetUrl'
import { isTouch } from '@/shared/touch/device'
import { DT, H, MAPS, RULES, W, lengthOf } from '../sim'
import { createEffects, LIGHT, TINT } from './effects'
import snake0 from './snake0.json'
import snake1 from './snake1.json'

const CX = 0.9 // 一格寬 36 像素
const CY = 0.725 // 一格深 29 像素（鏡頭仰角 54 度）
const VIEW = 568 // 畫面高度（像素），正好容納整個場地
const CAM_Y = 0.82 // 鏡頭往上移，讓兩側計分板不擋場地
const TAU = Math.PI * 2
const STEP = 1 / 3 // 身體每隔多少格放一節
const at = (x, y) => [(x + 0.5 - W / 2) * CX, -(y + 0.5 - H / 2) * CY]
const art = (n) => assetUrl(`/assets/G05/pixel/${n}.png`)
// 圖檔大小，以及圖中心比地面高多少（公尺）
const SIZE = {
  f0: [44, 48, 0.21], f1: [44, 52, 0.21], f2: [48, 48, 0.21], gold: [56, 60, 0.21], s0: [44, 44, 0.21], s1: [44, 44, 0.21],
  magnet: [48, 52, 0.21], storm: [48, 48, 0.21], shield: [48, 52, 0.21], bomb: [52, 56, 0.21], rock: [56, 72, 0.27], hole: [56, 48, 0.03],
  th0: [56, 56, 0.21], th1: [56, 56, 0.21], th2: [56, 56, 0.21]
}
const AMBIENT = [[0.86, 0.88, 1], [0.86, 0.98, 0.92], [0.96, 0.86, 1]]
const STONE = [[0.7, 0.72, 0.86], [0.62, 0.8, 0.72], [0.8, 0.66, 0.9]] // 石柱染成各場地的石色
const MOTE = [['#e0fbff', '#7fe0ff', '#3a8cff', '#22307a'], 'leaf', 'violet']
const PORTAL = ['#a06bff', '#ff9a4a']

export function createScene(THREE, canvas, { calm = false } = {}) {
  const stage = createPixelStage(THREE, canvas, { calm, minView: 300, maxView: VIEW, bloom: 0.36, buffer: isTouch ? [1400, 600] : undefined })
  const kit = createSpriteKit(stage)
  const fx = createPixelFx(stage)
  const effects = createEffects(stage, fx, at)
  Object.assign(stage.cam, { x: 0, y: CAM_Y, view: VIEW })
  stage.look(0, CAM_Y, VIEW)

  const image = (n, w, h) => ({ map: stage.texture(art(n)), normal: stage.texture(art(`${n}-n`)), w, h, anims: {} })
  const fields = [0, 1, 2].map((i) => kit.sprite(image(`field${i}`, 1060, 620), { z: 0 }).at(0, 0.8).show(false))
  // 手機畫面比場地寬：兩側各接一塊壓暗的鏡像
  const wings = isTouch ? [0, 1, 2].map((i) => [-1, 1].map((s) => { const w = kit.sprite(image(`field${i}`, 1060, 620), { z: 0 }).at(s * 26.5, 0.8).show(false); w.u.flip.value = -1; w.u.mul.value.set(0.4, 0.4, 0.5); return w })) : []
  const sheets = Object.fromEntries(Object.entries(SIZE).map(([n, [w, h]]) => [n, image(n, w, h)]))
  const snakes = [snake0, snake1].map((d, i) => kit.sheet(art(`snake${i}`), d))
  const crown = kit.image(art('crown'), 36, 32, { z: 38 }).show(false)

  // 物件池：每格畫面從頭取用，沒用到的隱藏
  const pool = (make) => {
    const list = []
    let n = 0
    return { next() { if (n === list.length) list.push(make()); n += 1; return list[n - 1].show(true) }, end() { for (let i = n; i < list.length; i += 1) list[i].show(false); n = 0 } }
  }
  const props = Object.fromEntries(Object.keys(SIZE).map((n) => [n, pool(() => kit.sprite(sheets[n]))]))
  const parts = snakes.map((s) => pool(() => kit.sprite(s)))

  // 地上的影子：同一片網點，重疊時不會越疊越黑
  const MAX = 420
  const shadows = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 p; void main(){ p = position.xy*2.; gl_Position = projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position, 1.); }',
    fragmentShader: `varying vec2 p; ${GLSL} void main(){ if (dot(p, p) > 1. || mod(gl_FragCoord.x + gl_FragCoord.y, 2.) > .9) discard; gl_FragColor = vec4(.03, .02, .1, 1.); }`
  }), MAX)
  shadows.frustumCulled = false
  shadows.renderOrder = 4
  stage.scene.add(shadows)
  const matrix = new THREE.Matrix4()
  let shades = 0
  const shade = (x, y, w, h) => { if (shades < MAX) { matrix.makeScale(w, h, 1).setPosition(stage.snap(x), stage.snap(y), 0); shadows.setMatrixAt(shades, matrix); shades += 1 } }

  const quad = (w, h, z, uniforms, body) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { t: { value: 0 }, c: { value: new THREE.Color(1, 1, 1) }, s: { value: new THREE.Vector2(w * stage.ppm, h * stage.ppm) }, ...uniforms },
      vertexShader: 'varying vec2 p; uniform vec2 s; void main(){ p = position.xy*s; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 p; uniform float t; uniform vec3 c; uniform vec2 s; ${GLSL} ${body}`
    }))
    m.scale.set(w, h, 1)
    m.visible = false
    m.frustumCulled = false
    m.renderOrder = z
    stage.scene.add(m)
    return m
  }
  const colour = (m, hex) => { m.material.uniforms.c.value.setStyle(hex, THREE.LinearSRGBColorSpace); return m }
  const swirls = [0, 1, 2, 3].map((i) => colour(quad(1.1, 0.9, 1, {}, `
    void main(){ vec2 q = p/vec2(15., 12.); float r = length(q); if (r > 1.) discard; float a = atan(q.y, q.x);
      float v = .5 + .5*sin(a*3. + 9.*r - t*7.); v = ditherStep(v*.85 + .3*(1. - r), 4.); vec3 k = mix(vec3(.05,.02,.14), c, v); k = mix(k, vec3(1.), step(r, .16)*.8); gl_FragColor = vec4(k, 1.); }`), PORTAL[i >> 1]))
  // 即將長出荊棘的那一圈
  const warn = quad(W * CX, H * CY, 3, { ring: { value: 0 } }, `uniform float ring;
    void main(){ vec2 g = floor(vec2(p.x/36. + ${W / 2}., ${H / 2}. - p.y/29.)); float e = min(min(g.x, ${W - 1}. - g.x), min(g.y, ${H - 1}. - g.y)); if (abs(e - ring) > .1) discard;
      vec2 f = fract(vec2(p.x/36., p.y/29.)) - .5; float b = max(abs(f.x), abs(f.y)); float k = (.5 + .5*sin(t*14.)); float v = b > .42 ? 1. : step(.5, fract((p.x + p.y)/12. + t*1.5))*.55; v *= .55 + .45*k; if (v < .1) discard;
      gl_FragColor = vec4(vec3(1.,.2,.36)*v, v*.7); }`)
  // 收網的地面記號：平常是淡淡的預告，收網瞬間整片亮起。強度放在矩陣的 z 縮放，玩家編號放在 z 位置
  const tiles = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { t: { value: 0 } },
    vertexShader: 'varying vec2 p; varying float k, who; void main(){ p = position.xy; k = instanceMatrix[2][2]; who = instanceMatrix[3][2]; gl_Position = projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position, 1.); }',
    fragmentShader: `varying vec2 p; varying float k, who; uniform float t; ${GLSL} void main(){ vec3 c = who < .5 ? vec3(1.,.5,.25) : vec3(.35,.8,1.);
      float e = max(abs(p.x), abs(p.y)); float s = step(.5, fract((gl_FragCoord.x + gl_FragCoord.y)/10. - t*1.6)); float v = ditherStep(k*(e > .44 ? 1. : .35 + .35*s), 6.); if (v < .05) discard; gl_FragColor = vec4(mix(c, vec3(1.), max(0., v - .6))*v, v*.55); }`
  }), 600)
  tiles.frustumCulled = false
  tiles.renderOrder = 3
  stage.scene.add(tiles)
  let tileCount = 0
  let lit = [] // 收網後正在熄滅的格子
  const tile = (gx, gy, id, k) => {
    if (tileCount >= 600 || k <= 0.02) return
    const [x, y] = at(gx, gy)
    matrix.makeScale(CX, CY, k).setPosition(stage.snap(x), stage.snap(y), id)
    tiles.setMatrixAt(tileCount, matrix)
    tileCount += 1
  }
  const landing = quad(1.7, 1.37, 3, {}, `
    void main(){ vec2 q = p/vec2(1., .805); float r = length(q), a = atan(q.y, q.x); float e = mix(12., 33., t); float on = step(abs(r - e), 1.6) + step(abs(r - 11.), 1.)*step(.4, fract(a*1.273 + t*4.)) + step(r, 9.)*step(.0, bayer(gl_FragCoord.xy)); if (on < .5) discard; gl_FragColor = vec4(1., .8, .25, 1.); }`)
  // 落雷瞄準圈
  const aims = [0, 1].map(() => quad(3.2, 2.6, 3, {}, `
    void main(){ vec2 q = p/vec2(1., .805); float r = length(q), e = mix(58., 16., t), a = atan(q.y, q.x); float on = step(abs(r - e), 2.)*step(.35, fract(a*1.9 + t*3.)) + step(abs(r - 14.), 1.); if (on < .5) discard; gl_FragColor = vec4(1., .92, .35, 1.); }`))
  const bubbles = [0, 1].map(() => quad(1.9, 1.7, 37, {}, `
    void main(){ vec2 q = p/vec2(34., 30.); float r = length(q); if (r > 1.) discard; float v = pow(r, 5.)*.8 + .5*smoothstep(.36, .1, length(q - vec2(-.42, .45))) + .12*step(.94, sin(q.x*5. + q.y*7. - t*5.)); v = ditherStep(v, 5.); gl_FragColor = vec4(vec3(.5,.88,1.)*v, v*.35); }`))

  // 頭下方的體力格：衝刺與硬化各用掉一格
  const pips = [0, 1].map((i) => colour(quad(0.95, 0.25, 38, { fill: { value: 3 }, red: { value: 0 } }, `uniform float fill, red;
    void main(){ float x = p.x + s.x*.5, i = floor(x/12.); vec2 q = abs(vec2(mod(x, 12.) - 6., p.y)); float d = q.x + q.y; if (d > 4.9) discard;
      float f = clamp(fill - i, 0., 1.); vec3 k = d > 3.4 ? vec3(.07,.04,.14) : f >= 1. ? mix(c, vec3(1.), step(p.y, 5.)*step(.5, p.y)*.55) : p.y < f*6. - 3. ? c*.55 : vec3(.2,.15,.3); gl_FragColor = vec4(mix(k, vec3(1.,.15,.2), red), 1.); }`), ['#ffb03a', '#8ff0ff'][i]))
  const looks = [0, 1].map(() => ({ bulges: [], mouth: 0, white: 0, empty: 0, ghosts: [], wait: 0, whip: 9, lunge: 0 }))
  let map = -1
  let grown = 0 // 荊棘長出來的動畫
  let lastBorder = 0
  let mote = 0

  // 把格子串成平滑的身體。穿過傳送門時分成兩截
  function trace(sim, s, alpha) {
    const moving = s.stun <= 0 && sim.phase === 'play' && !s.brink
    const t = Math.min(1, s.t + (moving ? alpha * DT * sim.speedOf(s) : 0))
    const mix = (a, b) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })
    const near = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) <= 1
    const cells = s.cells
    const chunks = [[]]
    if (cells.length > 1 && !near(cells[0], cells[1])) {
      chunks[0].push(cells[0])
      chunks.push([mix(cells[1], sim.portalAt(cells[0].x, cells[0].y) ?? cells[1])])
    } else chunks[0].push(cells.length > 1 ? mix(cells[1], cells[0]) : cells[0])
    for (let i = 1; i < cells.length; i += 1) {
      if (i > 1 && !near(cells[i - 1], cells[i])) {
        chunks[chunks.length - 1].push(cells[i - 1])
        chunks.push([sim.portalAt(cells[i - 1].x, cells[i - 1].y) ?? cells[i]])
      }
      chunks[chunks.length - 1].push(cells[i])
    }
    const last = cells[cells.length - 1]
    // 尾巴從上一格慢慢收進來
    if (near(s.tail, last)) chunks[chunks.length - 1].push(mix(s.tail, last))
    const dots = []
    let base = 0
    for (const pts of chunks) {
      const lens = [0]
      for (let i = 1; i < pts.length; i += 1) lens.push(lens[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y))
      const total = lens[lens.length - 1]
      const sample = (u) => {
        const v = Math.max(0, Math.min(total, u))
        let i = 1
        while (i < lens.length - 1 && lens[i] < v) i += 1
        if (pts.length < 2) return pts[0]
        const f = (v - lens[i - 1]) / (lens[i] - lens[i - 1] || 1)
        return { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * f, y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * f }
      }
      // 每節離頭的距離固定是 STEP 的倍數，花紋才會跟著身體走
      for (let u = Math.ceil(base / STEP - 1e-6) * STEP - base; u <= total + 0.001; u += STEP) {
        const r = Math.min(0.42, Math.max(0.05, u), Math.max(0.05, total - u))
        const a = sample(u - r)
        const b = sample(u)
        const d = sample(u + r)
        const [x, y] = at((a.x + 2 * b.x + d.x) / 4, (a.y + 2 * b.y + d.y) / 4)
        const flat = Math.abs(a.x - d.x) + Math.abs(a.y - d.y) < 0.01
        dots.push({ x, y, u: base + u, a: flat ? Math.atan2(-s.dir.y, s.dir.x) : Math.atan2(d.y - a.y, a.x - d.x) })
      }
      base += total
    }
    if (dots.length) dots[0].a = Math.atan2(-s.dir.y, s.dir.x)
    return { dots, length: base }
  }

  const heading = (a) => (Math.round((a / TAU) * 16) + 16) % 16
  // 越靠近畫面下方越前面
  const layer = (sp, y, extra = 0) => { sp.mesh.renderOrder = 20 - y + extra; return sp }

  function drawSnake(sim, s, dots) {
    const look = looks[s.id]
    const rage = s.rage > 0
    const n = dots.length
    // 被咬或撞到時，一道甩動從頭傳到尾，幅度逐漸變小
    if (look.whip < 0.7) {
      for (const d of dots) {
        const late = look.whip - d.u * 0.035
        const w = late < 0 ? 0 : Math.sin(late * 30) * 0.26 * Math.exp(-late * 7)
        d.x += Math.sin(d.a) * w
        d.y += Math.cos(d.a) * w
      }
    }
    const blink = s.inv > 0 && s.stun <= 0 && Math.floor(stage.time * 14) % 2 ? 0.5 : 1
    const ready = s.gauge >= 100 && !rage
    const paint = (sp, i, wave = 0) => {
      sp.u.alpha.value = blink
      const d = i % 3 === 1 ? 0.8 : 1
      if (s.guard > 0) sp.u.mul.value.set(1.5, 1.25, 0.6)
      else if (rage) sp.u.mul.value.set(1.12, 1.08, 1.05)
      else sp.u.mul.value.set(d, d, d)
      const sweep = s.guard > 0 && Math.abs(i - (1 - effects.guardLeft(s)) * (n + 3)) < 1.6 ? 0.85 : 0
      const zebra = s.stun > 0 ? 0.12 + 0.1 * Math.sin(stage.time * 18) : 0
      const w = Math.max(look.white, sweep, zebra)
      sp.flash(look.white > 0 || sweep ? '#ffffff' : '#ffe27a', w)
      if (s.guard > 0) sp.edge('#ffe27a', 1)
      else if (rage) sp.edge(s.id ? '#9ff4ff' : '#ffb02a', 1)
      else if (ready) sp.edge('#ffd84a', 0.55 + 0.45 * Math.sin(stage.time * 9 - wave))
      else sp.edge('#000000', 0)
      return sp
    }
    for (let i = n - 1; i > 0; i -= 1) {
      const d = dots[i]
      const left = n - 1 - i
      const name = left === 0 ? 't' : rage ? 'br' : left < 3 ? 'b2' : left < 5 ? 'b1' : 'b0'
      if (i < 2 && n > 4) continue // 頭蓋住的部分
      let k = 1
      for (const b of look.bulges) k += 0.32 * Math.exp(-((d.u - b) ** 2) * 2.4)
      k = Math.min(1.45, k)
      const sp = layer(paint(parts[s.id].next().frame(name, heading(d.a)).at(d.x, d.y + 0.21), i, i * 0.6), d.y)
      sp.u.scale.value.set(k, k)
      shade(d.x + 0.06, d.y - 0.04, 0.8, 0.52)
    }
    const h = dots[0]
    const mood = rage ? 'hr' : s.stun > 0 ? 'hd' : s.dash > 0 || look.mouth > 0 ? 'ho' : 'hc'
    const sp = layer(paint(parts[s.id].next().frame(mood, heading(h.a)).at(h.x, h.y + 0.21), 0), h.y, s.dir.y < 0 ? 0.35 : 0.5)
    const k = 1 + look.lunge * 0.14
    sp.u.scale.value.set(k, k)
    shade(h.x + 0.06, h.y - 0.05, rage ? 1.6 : 1.1, rage ? 1 : 0.72)
    return { mood, frame: heading(h.a) }
  }

  // 衝刺殘影
  function drawGhosts(s, h, face, dt) {
    const look = looks[s.id]
    look.wait -= dt
    if (h && s.dash > 0 && look.wait <= 0) { look.wait = 0.025; look.ghosts.push({ x: h.x, y: h.y, ...face, life: 0.2 }) }
    look.ghosts = look.ghosts.filter((g) => (g.life -= dt) > 0)
    for (const g of look.ghosts) {
      const sp = parts[s.id].next().frame(g.mood, g.frame).at(g.x, g.y + 0.21).flash(TINT[s.id], 0.8).edge(LIGHT[s.id], 1)
      sp.mesh.renderOrder = 12
      sp.u.alpha.value = 0.1 + (g.life / 0.2) * 0.55
      sp.u.scale.value.set(1, 1)
    }
  }

  function put(name, gx, gy, { lift = 0, k = 1, shadow = 0.62 } = {}) {
    const [x, y] = at(gx, gy)
    const sp = layer(props[name].next().at(x, y + SIZE[name][2] + lift), y)
    sp.u.scale.value.set(k, k)
    if (shadow) shade(x + 0.03, y - 0.05, shadow * Math.max(0.4, 1 - lift), shadow * 0.6 * Math.max(0.4, 1 - lift))
    return sp
  }
  function eachEdge(b, fn) {
    for (let x = b; x < W - b; x += 1) { fn(x, b); fn(x, H - 1 - b) }
    for (let y = b + 1; y < H - 1 - b; y += 1) { fn(b, y); fn(W - 1 - b, y) }
  }

  function setMap(m) {
    map = m
    fields.forEach((f, i) => f.show(i === m))
    wings.forEach((pair, i) => pair.forEach((w) => w.show(i === m)))
    stage.uniforms.ambient.value.setRGB(...AMBIENT[m])
    const holes = MAPS[m].portals.flat()
    swirls.forEach((q, i) => { q.visible = !!holes[i]; if (holes[i]) { const [x, y] = at(...holes[i]); q.position.set(stage.snap(x), stage.snap(y) + 0.02, 0) } })
  }

  function drawField(sim, dt) {
    const time = stage.time
    if (sim.map !== map) setMap(sim.map)
    for (const [x, y] of MAPS[map].rocks) put('rock', x, y, { shadow: 1.15 }).u.mul.value.set(...STONE[map])
    MAPS[map].portals.forEach((pair, i) => pair.forEach(([x, y]) => {
      const sp = put('hole', x, y, { shadow: 0 })
      sp.mesh.renderOrder = 2
      const [px, py] = at(x, y)
      stage.light(px, py, PORTAL[i], 1.9, 0.5 + 0.12 * Math.sin(time * 5 + i))
    }))
    for (const q of swirls) q.material.uniforms.t.value = time
    // 火盆的火光
    for (const [x, y] of [[-9.42, 7.45], [9.42, 7.45], [-9.42, -4.23], [9.42, -4.23]]) {
      stage.light(x, y, '#ff8a3a', 3.6, 0.5 + 0.1 * Math.sin(time * 9 + x + y) + 0.05 * Math.sin(time * 23 + y))
      if (Math.random() < dt * 34) fx.dot({ x: x + fx.R(-0.22, 0.22), y: y + fx.R(-0.05, 0.15), vx: fx.R(-0.2, 0.2), vy: fx.R(0.8, 1.9), life: fx.R(0.3, 0.7), size: fx.pick([3, 4, 6]), ramp: 'fire' })
    }
    // 飄浮光點
    mote += dt * 9
    while (mote >= 1) { mote -= 1; fx.dot({ x: fx.R(-12, 12), y: fx.R(-6, 7), vx: fx.R(-0.3, 0.3), vy: fx.R(0.1, 0.5), sway: 1.2, life: fx.R(1.5, 3.4), size: 2, ramp: MOTE[map] }) }

    if (sim.border !== lastBorder) { lastBorder = sim.border; grown = sim.border ? 0 : 1 }
    warn.visible = sim.warn > 0
    warn.material.uniforms.t.value = time
    warn.material.uniforms.ring.value = sim.border
    for (let b = 0; b < sim.border; b += 1) {
      const g = b === sim.border - 1 ? Math.min(1, grown) : 1
      const k = g < 1 ? Math.max(0.05, 1 + 2.4 * (g - 1) ** 3 + 1.4 * (g - 1) ** 2) : 1
      eachEdge(b, (x, y) => { put(`th${(x * 7 + y * 5) % 3}`, x, y, { k, shadow: 0.95 }).u.flip.value = (x + y) % 2 ? 1 : -1 })
    }
  }

  function drawThings(sim, dt) {
    const time = stage.time
    tileCount = 0
    for (const s of sim.snakes) {
      const loop = sim.phase === 'play' ? sim.loopAhead(s.id) : null
      if (!loop) continue
      for (const c of loop.inside) tile(c.x, c.y, s.id, 0.58 + 0.14 * Math.sin(time * 10))
      tile(loop.x, loop.y, s.id, 0.8 + 0.2 * Math.sin(time * 20))
    }
    lit = lit.filter((q) => (q.life -= dt) > 0)
    for (const q of lit) tile(q.x, q.y, q.id, Math.min(1, q.life * 2.6))
    tiles.count = tileCount
    tiles.instanceMatrix.needsUpdate = true
    tiles.material.uniforms.t.value = time
    landing.visible = !!sim.drop
    if (sim.drop) {
      const [x, y] = at(sim.drop.x, sim.drop.y)
      const u = Math.max(0, Math.min(1, sim.goldIn / RULES.dropSeconds))
      landing.position.set(stage.snap(x), stage.snap(y), 0)
      landing.material.uniforms.t.value = u
      stage.light(x, y + 0.3, '#ffc84a', 2.4, 0.35 + (1 - u) * 0.5)
      if (Math.random() < dt * 40) fx.dot({ x: x + fx.R(-0.3, 0.3), y: y + fx.R(0, 0.2), vy: fx.R(3, 7), life: 0.4, size: 2, streak: 0.05, ramp: 'gold' })
      if (u < 0.2) put('gold', sim.drop.x, sim.drop.y, { lift: u * 40, shadow: 0.5 })
    }
    for (const f of sim.food) {
      const gold = f.kind === 'gold'
      const scrap = f.kind === 'scrap'
      const bob = 0.04 + 0.05 * Math.sin(time * (gold ? 6 : 4) + f.id * 1.7)
      const sp = put(gold ? 'gold' : scrap ? `s${f.owner}` : `f${f.look % 3}`, f.px ?? f.x, f.py ?? f.y, { lift: scrap ? 0 : bob, shadow: 0.55 })
      sp.show(!(scrap && f.ttl < 2 && Math.floor(time * 10) % 2))
      if (gold) {
        const [x, y] = at(f.px ?? f.x, f.py ?? f.y)
        stage.light(x, y + 0.2, '#ffc84a', 2.2, 0.55)
        sp.edge('#fff0a0', 0.5 + 0.5 * Math.sin(time * 7))
        if (Math.random() < dt * 9) fx.dot({ x: x + fx.R(-0.5, 0.5), y: y + fx.R(-0.1, 0.7), vy: 0.8, life: 0.4, size: 3, ramp: 'gold' })
      }
    }
    for (const it of sim.items) {
      const sp = put(it.kind, it.x, it.y, { lift: 0.1 + 0.07 * Math.sin(time * 5) })
      sp.edge('#ffffff', 0.5 + 0.5 * Math.sin(time * 6))
      sp.show(!(it.ttl < 2 && Math.floor(time * 10) % 2))
    }
    for (const b of sim.bombs) {
      const slide = b.dir ? Math.min(1, b.t) : 0
      const gx = b.x + (b.dir?.x ?? 0) * slide
      const gy = b.y + (b.dir?.y ?? 0) * slide
      const sp = put('bomb', gx, gy, { shadow: 0.85 })
      sp.edge('#ff5a2a', b.dir ? 1 : 0.4 + 0.4 * Math.sin(time * 6))
      if (b.dir) { const [x, y] = at(gx, gy); stage.light(x, y, '#ff8a3a', 2, 0.8); if (Math.random() < dt * 60) fx.dot({ x, y: y + 0.1, vx: fx.R(-1, 1), vy: fx.R(0, 2), life: 0.3, size: 4, ramp: 'fire' }) }
    }
  }

  function frame(sim, dt, alpha, real) {
    const time = stage.time
    grown += dt * 3
    for (const l of looks) {
      l.bulges = l.bulges.map((b) => b + dt * 15).filter((b) => b < 60)
      l.mouth = Math.max(0, l.mouth - dt)
      l.empty -= real
      l.white = l.white > 0.05 ? l.white - real * 6 : 0
      l.whip += dt
    }
    shades = 0
    drawField(sim, dt)
    drawThings(sim, dt)

    const score = sim.snakes.map((s) => s.lives * 1000 + (s.alive ? lengthOf(s) : 0))
    crown.show(false)
    for (const s of sim.snakes) {
      const l = looks[s.id]
      l.lunge += ((s.dash > 0 && s.rage <= 0 ? 1 : l.mouth > 0.14 ? 1.4 : 0) - l.lunge) * (1 - Math.exp(-dt * 26))
      const bubble = bubbles[s.id]
      bubble.visible = pips[s.id].visible = false
      if (!s.alive) { drawGhosts(s, null, null, dt); continue }
      const { dots } = trace(sim, s, alpha)
      const h = dots[0]
      drawGhosts(s, h, drawSnake(sim, s, dots), dt)
      effects.aura(s, dots, dt)
      stage.light(h.x, h.y + 0.2, LIGHT[s.id], s.rage > 0 ? 4 : 2, s.rage > 0 ? 1 : 0.42)
      pips[s.id].visible = true
      pips[s.id].position.set(stage.snap(h.x), stage.snap(h.y - (s.dir.y > 0 ? 0.95 : 0.62)), 0)
      pips[s.id].material.uniforms.fill.value = s.pips
      pips[s.id].material.uniforms.red.value = looks[s.id].empty > 0 ? 1 : 0
      if (s.shield) { bubble.visible = true; bubble.position.set(stage.snap(h.x), stage.snap(h.y + 0.25), 0); bubble.material.uniforms.t.value = time }
      if (s.stun <= 0 && score[s.id] > score[1 - s.id]) crown.show(true).at(h.x, h.y + (s.dir.y < 0 ? 1.12 : 1.4) + 0.05 * Math.sin(time * 5))
    }
    aims.forEach((m, i) => {
      const z = sim.storms.find((q) => q.target === i)
      m.visible = !!z && sim.snakes[i].alive
      if (!m.visible) return
      const cells = sim.snakes[i].cells
      const [x, y] = at(cells[Math.min(cells.length - 1, 3)].x, cells[Math.min(cells.length - 1, 3)].y)
      m.position.set(stage.snap(x), stage.snap(y), 0)
      m.material.uniforms.t.value = Math.max(0, Math.min(1, 1 - z.t))
      effects.cloud(x, y, 1 - z.t, dt)
    })
    for (const p of Object.values(props)) p.end()
    parts.forEach((p) => p.end())
    shadows.count = shades
    shadows.instanceMatrix.needsUpdate = true
    fx.update(dt)
    stage.render(dt, real)
  }

  return {
    ready: stage.loaded(),
    resize: stage.resize,
    frame,
    event(e) {
      effects.event(e)
      const look = looks[e.id]
      if (e.type === 'eat') { look.bulges.push(0.4); look.mouth = 0.14 }
      if (e.type === 'lose' || e.type === 'crash' || e.type === 'rage') look.white = 1
      if (e.type === 'lose' || e.type === 'crash') look.whip = 0
      if (e.type === 'net') { e.inside.forEach((c) => lit.push({ x: c.x, y: c.y, id: e.id, life: 0.55 })); look.mouth = 0.3 }
      if (e.type === 'empty') look.empty = 0.25
      if (e.type === 'bite') look.mouth = 0.3
      if (e.type === 'bump' || e.type === 'clash') looks.forEach((l) => { l.white = 0.8; l.whip = 0 })
    },
    reset() {
      looks.forEach((l) => Object.assign(l, { bulges: [], mouth: 0, white: 0, whip: 9, lunge: 0, ghosts: [] }))
      fx.update(9) // 清掉上一局的特效
      lit = []
      lastBorder = 0
      grown = 1
      Object.assign(stage.cam, { ft: 0, trauma: 0, flash: 0 })
    },
    dispose() { shadows.dispose(); tiles.dispose(); stage.dispose() }
  }
}
