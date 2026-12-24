// 疊樓的高解析像素畫面：把 sim 的狀態畫到像素舞台，並把事件轉成特效、光源與鏡頭。
// 兩座高樓同在一個畫面，各自依樓高捲動；座標單位為公尺，畫面中心為 (0, 0)。
import { withKey } from '@/shared/arcade/solo'
import { isTouch } from '@/shared/touch/device'
import { createPixelStage, GLSL } from '@/shared/pixel/stage'
import { createSpriteKit } from '@/shared/pixel/sprite'
import { createPixelFx } from '@/shared/pixel/fx'
import { createSway } from '@/shared/pixel/swing'
import { KINDS, RULES } from '../sim'
import { createArt } from './art'
import { createWorld } from './world'
import { createWorker } from './worker'

const VIEW = 573
const { H } = RULES
const RAMP = ['fire', 'ice']
const TINT = ['#ff5a5a', '#4aa8ff']
const LIGHT = ['#ffb070', '#8fe9ff']
const { PI, sin, abs, min, max, sign } = Math

export function createScene(THREE, canvas, { calm = false } = {}) {
  const stage = createPixelStage(THREE, canvas, { calm, maxView: VIEW })
  const kit = createSpriteKit(stage)
  const fx = createPixelFx(stage)
  const art = createArt(kit, stage)
  const world = createWorld(kit, stage, fx)
  const crew = [0, 1].map((id) => createWorker(art.workers[id], id, fx))
  const R = fx.R

  // ---- 程式繪製的面 ----
  const quad = (z, body, uniforms = {}) => {
    const decl = Object.entries(uniforms).map(([k, v]) => `uniform ${v.value?.isVector4 ? 'vec4' : v.value?.isTexture || v.tex ? 'sampler2D' : 'float'} ${k};`).join('')
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { t: { value: 0 }, a: { value: 1 }, c: { value: new THREE.Color() }, s: { value: new THREE.Vector2(1, 1) }, ...uniforms },
      vertexShader: 'varying vec2 p, v; uniform vec2 s; void main(){ v = uv; p = position.xy*s; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 p, v; uniform float t, a; uniform vec3 c; uniform vec2 s; ${decl} ${GLSL} ${body}`
    }))
    m.visible = false
    m.frustumCulled = false
    m.renderOrder = z
    stage.scene.add(m)
    return {
      m, u: m.material.uniforms,
      put(x, y, w, h, rot = 0) { m.visible = true; m.position.set(x, y, 0); m.scale.set(w, h, 1); m.rotation.z = rot; m.material.uniforms.s.value.set(w * stage.ppm, h * stage.ppm) },
      color(hex) { m.material.uniforms.c.value.setStyle(hex, THREE.LinearSRGBColorSpace) },
      hide() { m.visible = false }
    }
  }
  const pair = (fn) => [0, 1].map(fn)
  const beams = pair(() => quad(2, 'void main(){ vec2 q = floor(p + s*.5); float e = min(q.y, s.y - 1. - q.y); vec3 k = vec3(.08,.05,.15); if (e > 1.) k = vec3(.93,.64,.2); if (e > 4.) { float d = abs(mod(q.x + (mod(floor(q.x/22.), 2.) > .5 ? 1. : -1.)*q.y, 22.) - 11.); k = d < 2.5 ? vec3(.85,.52,.16) : vec3(.10,.07,.2); } if (q.y > s.y - 4. && e > 1.) k = vec3(1.,.87,.5); gl_FragColor = vec4(k, 1.); }'))
  const ropes = pair(() => quad(3, 'void main(){ float d = abs(p.y); vec3 k = d > 1.6 ? vec3(.08,.05,.15) : mod(floor(p.x) + floor(p.y), 6.) < 3. ? vec3(.9,.86,1.) : vec3(.6,.55,.75); gl_FragColor = vec4(k, 1.); }'))
  const chains = pair((i) => { const q = quad(20, 'void main(){ float d = abs(p.x); float l = step(4., mod(floor(p.y), 12.)); if (d > (l > .5 ? 6. : 3.)) discard; vec3 k = d > (l > .5 ? 4. : 1.) ? vec3(.08,.05,.15) : l > .5 && d < 2. ? vec3(.08,.05,.15) : mix(c, vec3(1.), p.x < 0. ? .35 : 0.); gl_FragColor = vec4(k, 1.); }'); q.color(TINT[i]); return q })
  // 落點影子：good 為 1 時是完美位置
  const ghosts = pair(() => quad(1, 'void main(){ vec2 q = floor(p + s*.5); float e = min(min(q.x, s.x - 1. - q.x), min(q.y, s.y - 1. - q.y)); vec3 k = mix(vec3(.85,.8,1.), vec3(.45,1.,.6), good); float al = e < 2. ? .95 : mod(q.x + q.y + floor(t*20.), 8.) < 3. ? .22 + good*.3 : .08 + good*.16; if (q.y < 4.) al = 1.; al *= a; gl_FragColor = vec4(k*al, al); }', { good: { value: 0 } }))
  const bars = pair(() => quad(36, 'void main(){ vec2 q = floor(p + s*.5); float e = min(min(q.x, s.x - 1. - q.x), min(q.y, s.y - 1. - q.y)); vec3 k = e < 2. ? vec3(.08,.05,.15) : v.x < a ? (q.y > s.y*.6 ? vec3(1.,.7,.6) : vec3(1.,.22,.3)) : vec3(.2,.13,.3); gl_FragColor = vec4(k, 1.); }'))
  const racks = [0, 1, 2, 3].map(() => quad(0, 'void main(){ vec2 q = floor(p + s*.5); float e = min(min(q.x, s.x - 1. - q.x), min(q.y, s.y - 1. - q.y)); vec3 k = e < 2. ? vec3(.08,.05,.15) : e < 4. ? mix(vec3(.3,.24,.46), c, a) : vec3(.13,.09,.25); gl_FragColor = vec4(k*.94, .94); }'))
  const aim = quad(37, 'void main(){ float d = abs(length(p) - s.x*.5 + 4.); if (d > 3.) discard; gl_FragColor = vec4(d > 1.7 ? vec3(.08,.05,.15) : c, 1.); }')
  const frames = pair(() => quad(38, 'void main(){ vec2 q = abs(p) - s*.5; float e = -max(q.x, q.y); float k = ditherStep(max(0., 1. - e/46.)*a, 6.); gl_FragColor = vec4(vec3(1.,.16,.24)*k, k); }'))
  const dim = quad(9, 'void main(){ gl_FragColor = vec4(vec3(.03,.01,.1)*a, a); }')
  // 中間的縮圖：整棟樓的歪斜、特殊樓層與快倒的接縫一眼看得出來
  const map = document.createElement('canvas')
  map.width = 104
  map.height = 416
  const pen = map.getContext('2d')
  const mapTex = stage.prepare(new THREE.CanvasTexture(map))
  const meter = quad(34, 'void main(){ gl_FragColor = vec4(texture2D(map, v).rgb, 1.); }', { map: { value: mapTex, tex: true } })
  const PAINT = { normal: [['#e0586a', '#b83c58'], ['#5a9cf0', '#3c70c8']], steel: '#dfeaff', gold: '#ffd24a', bonus: '#7fe0a0' }
  let mapWait = 0
  function drawMap(sim, dt) {
    mapWait -= dt
    if (mapWait > 0) return
    mapWait = 1 / 30
    const { width: w, height: h } = map
    const n = max(24, ...sim.players.map((p) => p.score + 5))
    const k = min(11, (h - 14) / n)
    const row = (u) => Math.round(h - 7 - u * k)
    pen.fillStyle = '#140c26'
    pen.fillRect(0, 0, w, h)
    pen.fillStyle = '#211740'
    pen.fillRect(3, 3, w - 6, h - 6)
    pen.fillStyle = '#4a3a78'
    for (let u = 10; u < n; u += 10) pen.fillRect(3, row(u), w - 6, u % 20 ? 1 : 2)
    pen.fillStyle = '#140c26'
    pen.fillRect(w / 2 - 1, 0, 2, h)
    sim.players.forEach((p, id) => {
      const mid = w * (id ? 0.75 : 0.25)
      const blink = sin(time * 20) > 0
      let u = 0
      p.floors.forEach((f, i) => {
        const y = row(u + f.u)
        const tall = row(u) - y
        const fw = Math.round(f.w * 4)
        const x = Math.round(max(3, min(w - 3 - fw, mid + (f.x + sim.swayAt(p, u * H)) * 4 - fw / 2)))
        const base = f.gold ? PAINT.gold : f.bonus ? PAINT.bonus : f.kind === 'steel' && f.armor ? PAINT.steel : PAINT.normal[id][i % 2]
        pen.fillStyle = p.danger > 0 && i >= p.joint && blink ? '#ffffff' : base
        pen.fillRect(x, y, fw, max(1, tall - (k > 5 ? 1 : 0)))
        u += f.u
      })
    })
    mapTex.needsUpdate = true
  }

  // 持續顯示的像素字（狂按提示、補救方向）
  const glyphs = new Map()
  function glyph(str, size, color) {
    const key = `${str}|${size}|${color}`
    if (glyphs.has(key)) return glyphs.get(key)
    if (glyphs.size > 120) { for (const g of glyphs.values()) g.tex.dispose(); glyphs.clear() }
    const cv = document.createElement('canvas')
    const x = cv.getContext('2d')
    const font = `900 ${size}px "Arial Black","Noto Sans TC","Microsoft JhengHei","PingFang TC",sans-serif`
    x.font = font
    cv.width = Math.ceil(x.measureText(str).width) + 10
    cv.height = Math.ceil(size * 1.35) + 6
    x.font = font
    x.textBaseline = 'middle'
    x.lineJoin = 'round'
    x.lineWidth = 6
    x.strokeStyle = '#140c26'
    x.strokeText(str, 5, cv.height / 2)
    x.fillStyle = color
    x.fillText(str, 5, cv.height / 2)
    const g = { tex: stage.prepare(new THREE.CanvasTexture(cv)), w: cv.width, h: cv.height }
    glyphs.set(key, g)
    return g
  }
  const labels = Array.from({ length: 14 }, () => quad(39, 'void main(){ vec4 k = texture2D(map, v); if (k.a < .5) discard; gl_FragColor = vec4(k.rgb/max(k.a, .01), 1.); }', { map: { value: null, tex: true } }))
  let labelAt = 0
  function label(str, x, y, size, color, k = 1) {
    const q = labels[labelAt % labels.length]
    labelAt += 1
    const g = glyph(str, size, color)
    q.u.map.value = g.tex
    q.put(stage.snap(x), stage.snap(y), (g.w * k) / stage.ppm, (g.h * k) / stage.ppm)
  }

  // ---- 版面 ----
  let time = 0
  let halfW = 12.7
  let halfH = VIEW / 80
  const fresh = () => ({ beam: null, shake: 0, squash: 0, pop: 0, ox: 0, oy: 0, bend: createSway({ stiff: 120, damp: 7, max: 1 }), lean: 0 })
  let sides = [fresh(), fresh()]
  let falling = []
  // 手機把電腦的樓往中間移，才不會被右下角的按鍵蓋住
  const cx = (id) => (id ? 1 : -1) * (halfW / 2 + 0.35) - (id && isTouch ? 1.9 : 0)
  const sx = (id, x) => cx(id) + x + sides[id].ox
  // 吊臂比樓頂高 8 公尺，平常貼在計分板下方；畫面太矮時改以樓頂為準，至少留 SHOW 公尺看得到最上層
  const REACH = RULES.drop + RULES.rope + 1.2
  const SHOW = 2.4
  const sy = (id, y) => max(halfH - 3.2, REACH + SHOW - halfH) + (y - (sides[id].beam ?? REACH)) + sides[id].oy
  const inner = (id) => (id ? -1 : 1)
  const contact = (sim, id) => {
    const p = sim.players[id]
    // 工人揮槌的位置
    return [sx(id, sim.topX(p) + inner(id) * 2.3), sy(id, sim.topY(p) + 1)]
  }
  const say = (id, str, y, size, top, bottom, life = 1) => fx.text(str, cx(id), y, { size, top, bottom, life, vy: 2 })

  function tower(sim, p) {
    const id = p.id
    const s = sides[id]
    const tug = sim.tug && sim.tug.by !== id ? sim.tug : null
    let y = 0
    p.floors.forEach((f, i) => {
      const top = p.floors.length - 1 - i
      let py = sy(id, y)
      if (py > -halfH - 4 && py < halfH + 1) {
        // 被鐵球打中時整棟樓像鞭子一樣彎過去再彈回來，越高彎越多
        let px = sx(id, f.x + sim.swayAt(p, y)) + s.lean * max(0, 1 - top * 0.12) ** 2
        if (tug && top < tug.n) {
          const lead = tug.hits[tug.by] - tug.hits[id]
          py += 0.3 + max(0, min(0.9, 0.25 + lead * 0.12)) + (calm ? 0 : sin(time * 60) * 0.06)
          px += calm ? 0 : sin(time * 47) * 0.07
        }
        // 落地的壓扁回彈由上往下傳
        const q = top < 4 ? max(0, s.squash * (1 - top * 0.25)) : 0
        const danger = p.danger > 0 && i >= p.joint
        art.floor(f, px, py, 0, {
          sq: sin(min(1, q) * PI * 2.2) * q * 0.14,
          flash: danger ? 0.2 + 0.35 * abs(sin(time * 13)) : top === 0 ? s.pop * 0.75 : 0,
          flashColor: danger ? '#ff2a3a' : '#ffffff'
        })
      }
      y += f.u * H
    })
    chains[id].hide()
    if (tug) {
      const x = sx(id, sim.topX(p))
      const shiver = calm ? 0 : sin(time * 55) * 0.05
      const cy = sy(id, sim.topY(p)) + 0.35 + shiver
      art.take(`claw${tug.by}`, 21).at(x, cy)
      chains[id].color(TINT[tug.by])
      chains[id].put(x, (cy + 1.5 + halfH + 1) / 2, 0.36, halfH + 1 - cy - 1.5)
      stage.light(x, cy, LIGHT[tug.by], 5, 0.7)
      if (Math.random() < 0.5) fx.sparks(x + (Math.random() < 0.5 ? -2 : 2), cy - 1, 2, RAMP[tug.by], { speed: 6, life: 0.3 })
    }
  }

  const mix = (o, a) => [(o.px ?? o.x) + (o.x - (o.px ?? o.x)) * a, (o.py ?? o.y) + (o.y - (o.py ?? o.y)) * a]
  function crane(sim, p, alpha) {
    const id = p.id
    const by = sy(id, p.beam)
    beams[id].put(sx(id, 0), by, (RULES.range + 1.3) * 2, 0.5)
    const tx = sx(id, p.tx)
    art.take(`trolley${id}`, 4).at(tx, by + 0.02)
    const [hx, hy] = mix(p.hang, alpha)
    const k = KINDS[p.kind]
    const g = max(0.08, min(1, p.grow))
    const x = sx(id, hx)
    const top = sy(id, hy) + k.u * H * g
    const y0 = by - 0.35
    const y1 = top + 0.75
    const len = Math.hypot(x - tx, y1 - y0)
    ropes[id].put((x + tx) / 2, (y0 + y1) / 2, len, 0.13, Math.atan2(y1 - y0, x - tx))
    art.take('hook', 5).at(x, top + 0.45)
    art.floor({ kind: p.kind, art: p.art, u: k.u, gold: !!sim.gold }, x, top - k.u * H * g, 4, { rot: -p.a * 0.2, size: g })
    if (sim.gold) { stage.light(x, top - 0.8, '#ffd24a', 4, 0.6); if (Math.random() < 0.25) fx.dot({ x: x + R(-1.6, 1.6), y: top - R(0, 1.6), vy: R(0.5, 2), life: 0.5, size: 2, ramp: 'gold', glow: 0.8 }) }

    const ghost = ghosts[id]
    ghost.hide()
    if (sim.phase === 'fight' && !sim.tug && sim.canDrop(p)) {
      const at = sim.predict(p)
      const good = abs(at.x - (p.floors.length ? sim.topX(p) : 0)) <= RULES.perfect
      ghost.u.good.value = good ? 1 : 0
      ghost.u.a.value = good ? 1 : 0.6
      ghost.put(stage.snap(sx(id, at.x)), stage.snap(sy(id, sim.topY(p)) + (k.u * H) / 2), k.w, k.u * H)
    }
    if (p.fall) {
      const f = p.fall
      const [fx0, fy0] = mix(f, alpha)
      const kf = KINDS[f.kind]
      const px = sx(id, fx0)
      const py = sy(id, fy0)
      art.floor({ kind: f.kind, art: f.art, u: kf.u, gold: !!sim.gold && f.gold === sim.gold }, px, py, 6, { sq: -min(0.08, -f.vy * 0.005) })
      if (f.vy < -8) for (const d of [-1, 1]) fx.dot({ x: px + d * kf.w * R(0.2, 0.5), y: py + kf.u * H + R(0, 0.5), vy: -3, life: 0.16, size: 2, streak: 0.12, ramp: 'white', glow: 0.2 })
    }
  }

  function flyingBall(sim) {
    const b = sim.ball
    aim.hide()
    if (!b) return
    const [x0, y0] = contact(sim, b.from)
    const [x1, y1] = contact(sim, b.to)
    const u = min(1, b.t / b.time)
    const x = x0 + (x1 - x0) * u
    const y = y0 + (y1 - y0) * u + sin(u * PI) * max(1.8, 4.4 - b.rally * 0.4)
    const s = art.take(`ball${b.power}`, 14)
    s.u.rot.value = -time * 9 * (b.to ? 1 : -1)
    s.at(x, y)
    const ramp = b.power > 1 ? 'fire' : 'gold'
    fx.dot({ x: x + R(-0.2, 0.2), y: y + R(-0.2, 0.2), vx: R(-1, 1), vy: R(-1, 1), life: 0.3, size: 4 + b.power * 2, ramp, glow: 0.5 })
    stage.light(x, y, b.power > 1 ? '#ff7a3a' : '#ffd08a', 4 + b.power, 0.8)
    const left = b.time - b.t
    aim.color(left < 0.17 ? '#7dff9a' : '#fff4e0')
    const r = (1 + b.power * 0.15 + (left / b.time) * 4.4) * 1.3
    aim.put(x1, y1, r, r)
  }

  // 備用與下一塊，放在各自外側、吊臂下方
  function slots(sim, p) {
    const id = p.id
    const x = cx(id) - inner(id) * 5
    const y = halfH - 4.6
    const show = (f, dy, name, on) => {
      const g = racks[id * 2 + (dy ? 1 : 0)]
      g.u.a.value = on ? 1 : 0.5
      g.color(TINT[id])
      g.put(stage.snap(x), stage.snap(y - dy), 1.75, 1.3)
      const tall = f?.kind === 'tall'
      if (f) art.floor({ ...f, u: KINDS[f.kind].u }, x, y - dy - (tall ? 0.48 : 0.32), 1, { size: tall ? 0.3 : 0.38 })
      label(name, x, y - dy + 0.82, 12, on ? '#fff4e0' : '#a898c8')
    }
    show(p.hold, 0, p.hold || isTouch ? '備用' : withKey('備用', id, ['W', '↑'], '↑'), !p.swapped)
    show(p.next, 1.95, '下一塊', true)
  }

  function notices(sim) {
    labelAt = 0
    for (const q of labels) q.hide()
    if (sim.phase !== 'over') sim.players.forEach((p) => { if (!(isTouch && p.id)) slots(sim, p) })
    else for (const q of racks) q.hide()
    for (const p of sim.players) {
      const id = p.id
      bars[id].hide()
      frames[id].hide()
      if (p.danger > 0 && !sim.tug) {
        const x = sx(id, sim.topX(p))
        const y = sy(id, sim.topY(p)) - 0.7
        const to = -sign(p.ratio)
        frames[id].u.a.value = 0.55 + 0.35 * sin(time * 13)
        frames[id].put(((id ? 1 : -1) * halfW) / 2, 0, halfW, halfH * 2)
        bars[id].u.a.value = 1 - p.danger / RULES.dangerTime
        bars[id].put(x, y - 0.8, 3.6, 0.34)
        const push = 3.7 + abs(sin(time * 9)) * 0.3
        label(to > 0 ? '往右補！' : '往左補！', x + to * push, y + 0.1, 18, '#ffd24a')
      }
      if (sim.tug) {
        label(sim.tug.by === id ? '狂按搶樓！' : '狂按守住！', cx(id), 2.6, 26, '#ffe27a')
        label(String(sim.tug.hits[id]), cx(id), 1.2, 30, LIGHT[id], sides[id].shake > 0.25 ? 2 : 1)
      }
    }
    if (!sim.tug && abs(sim.wind) > 0.35) {
      const n = Math.ceil(abs(sim.wind) / 0.9)
      label(sim.wind > 0 ? `風 ${'>'.repeat(n)}` : `${'<'.repeat(n)} 風`, 0, -halfH + 0.5, 13, '#bfe8ff')
    }
  }

  const place = (e) => [sx(e.id, e.x), sy(e.id, e.y)]
  function event(e, sim) {
    const s = sides[e.id]
    for (const w of crew) w.event(e, sim)
    const hit = (k) => { s.shake = min(1, s.shake + k * (calm ? 0.25 : 1)) }
    const throwBlock = (f, x, y, vx, vy, spin) => falling.push({ f, x, y, vx, vy, rot: 0, spin, life: 1.8, gold: f.gold })
    switch (e.type) {
      case 'drop': fx.sparks(...[sx(e.id, e.x), sy(e.id, e.y) + H], 6, 'gold', { speed: 5, life: 0.2 }); break
      case 'land': {
        const [x, y] = place(e)
        const perfect = e.grade === 'perfect'
        s.squash = 1
        s.pop = perfect ? 1 : 0.25
        hit(perfect ? 0.4 : 0.3)
        for (const d of [-1, 1]) for (let i = 0; i < 4; i += 1) fx.puff(x + (d * e.w) / 2, y + 0.1, R(0.12, 0.3), 'dust', { vx: d * R(1, 5), vy: R(0.1, 0.8), life: R(0.25, 0.5) })
        // 落地瞬間的暖光，照亮上下兩層
        if (!perfect) { fx.glow(x, y, 1.5, e.grade === 'great' ? 'gold' : 'fire', { light: 0.8, life: 0.22, power: 0.45 }); fx.sparks(x, y + 0.05, 8, 'gold', { speed: 7, life: 0.25 }) }
        if (perfect) {
          const k = min(5, e.combo)
          fx.ring(x, y + 0.1, 2.6 + k * 0.4, 'gold', { squash: 0.35, thick: 5 })
          fx.glow(x, y + 0.6, 2.4 + k * 0.3, 'gold', { light: 1.1, life: 0.35 })
          for (const d of [-1, 1]) fx.sparks(x + (d * e.w) / 2, y + 0.1, 8 + k * 3, 'gold', { angle: d > 0 ? 0.5 : PI - 0.5, spread: 0.5, speed: 9 + k })
          fx.text(e.combo > 1 ? `完美 x${e.combo}` : '完美！', x, y + 2.7, { size: 20 + k * 2, life: 0.85 })
          if (k > 2) stage.split(1 + k * 0.3)
        } else if (e.grade === 'great') fx.text('不錯', x, y + 2.4, { size: 14, top: '#eaffd8', bottom: '#8fe07a', life: 0.6 })
        else fx.text(e.off > 0 ? '偏右' : '偏左', x, y + 2.4, { size: 14, top: '#fff0e0', bottom: '#ff9a6a', life: 0.6 })
        break
      }
      case 'bonus': {
        const [x, y] = place(e)
        s.squash = 1
        fx.pillar(x, y - 1, 9, 3, PI / 2, 'ice', 0.6)
        fx.ring(x, y + 0.8, 4, 'ice', { life: 0.5, thick: 6 })
        fx.sparks(x, y + 0.8, 34, 'ice', { speed: 13, life: 0.5 })
        fx.glow(x, y + 0.8, 4, 'ice', { light: 1.6, life: 0.5 })
        fx.text('加蓋一層！', x, y + 3.6, { size: 24, top: '#f4feff', bottom: '#5ae0ff', life: 1.2 })
        break
      }
      case 'gold': {
        const [x, y] = place(e)
        fx.star(x, y + 1.6, 3, 'gold', { n: 16, life: 0.35 })
        fx.sparks(x, y + 1.6, 46, 'gold', { speed: 14, life: 0.7 })
        fx.glow(x, y + 1.6, 5, 'gold', { light: 1.8, life: 0.6 })
        say(e.id, '黃金樓層 +1', 1.8, 26, '#fffbe0', '#ffb02a', 1.3)
        hit(0.4)
        break
      }
      case 'miss': {
        const [x, y] = place(e)
        throwBlock(e, x, y, e.dir * (e.graze ? 4 : 1), e.graze ? 5 : e.vy, -e.dir * 4)
        fx.text('沒疊上', x + e.dir, y + 2, { size: 18, top: '#ffe0e0', bottom: '#ff6a6a' })
        if (e.graze) { hit(0.4); fx.star(x - e.dir, y, 1, 'fire'); fx.dust(x, y, 8, 1.2) }
        break
      }
      case 'collapse': {
        e.pieces.forEach((f, i) => {
          const x = sx(e.id, f.x)
          const y = sy(e.id, f.y)
          throwBlock(f, x, y, e.dir * (4 + i * 1.8), 4 + i * 1.7, -e.dir * (2 + i))
          fx.sparks(x, y + 0.5, 14, 'fire', { speed: 10, life: 0.45 })
          for (let n = 0; n < 5; n += 1) fx.puff(x + R(-1.6, 1.6), y + R(0, 1), R(0.25, 0.6), 'dust', { vx: R(-2, 2), life: R(0.4, 0.8) })
        })
        hit(1)
        stage.shake(0.3)
        say(e.id, e.why === 'tilt' ? `倒塌！ -${e.n} 層` : `-${e.n} 層`, 0.4, 30, '#fff0e0', '#ff3a4a', 1.1)
        break
      }
      case 'hold': { const [x, y] = place(e); fx.ring(x, y + 0.8, 2, RAMP[e.id], { life: 0.25 }); fx.sparks(x, y + 0.8, 12, RAMP[e.id], { speed: 7, life: 0.3 }); break }
      case 'steel': {
        const [x, y] = place(e)
        for (const d of [-1, 1]) fx.sparks(x + d * 1.5, y, 14, 'ice', { angle: d > 0 ? -0.6 : PI + 0.6, spread: 0.4, speed: 12, life: 0.35 })
        fx.ring(x, y + 0.8, 3.4, 'ice', { thick: 6, life: 0.4 })
        fx.glow(x, y + 0.6, 3, 'ice', { light: 1.4, life: 0.4 })
        fx.text('鋼骨加固！', x, y + 3.5, { size: 20, top: '#f4feff', bottom: '#5ab8ff', life: 0.9 })
        hit(0.35)
        break
      }
      case 'block': {
        const [x, y] = contact(sim, e.id)
        const by = sy(e.id, e.y) - 0.8
        fx.ring(x - inner(e.id) * 0.6, by, 3.4, 'ice', { thick: 8, life: 0.45 })
        fx.star(x - inner(e.id) * 0.6, by, 2.2, 'ice', { n: 14, life: 0.3 })
        fx.sparks(x, by, 44, 'ice', { angle: inner(e.id) > 0 ? 0.5 : PI - 0.5, spread: 1, speed: 16, life: 0.5 })
        fx.glow(x, by, 5, 'ice', { light: 2, life: 0.5 })
        fx.text('鋼骨擋下！', cx(e.id), y + 1.6, { size: 26, top: '#f4feff', bottom: '#5ab8ff', life: 1 })
        stage.shake(0.4)
        stage.split(1.8)
        hit(0.5)
        break
      }
      case 'mark': {
        say(e.id, `${e.n} 層達成！`, 1.8, 28, '#fffbe0', '#ffb02a', 1.4)
        for (let i = 0; i < 4; i += 1) { const x = cx(e.id) + (i - 1.5) * 2.4; const y = R(-1, 2.5); fx.star(x, y, 1.5, ['gold', 'ice', 'violet'][i % 3], { delay: i * 0.1, life: 0.4 }); fx.sparks(x, y, 18, ['gold', 'ice', 'violet'][i % 3], { speed: 11, life: 0.8 }) }
        break
      }
      case 'lead': say(e.id, '超車！', 3, 28, '#ffffff', TINT[e.id], 1); break
      case 'saved': say(e.id, '穩住了！', 1, 22, '#f4ffe8', '#8fe07a'); fx.ring(sx(e.id, sim.topX(sim.players[e.id])), sy(e.id, sim.topY(sim.players[e.id])), 2.4, 'leaf'); break
      case 'throw': { const [x, y] = contact(sim, e.id); fx.ring(x, y, 1.8, RAMP[e.id]); fx.sparks(x, y, 16, RAMP[e.id], { speed: 10 }); break }
      case 'swing': { const [x, y] = contact(sim, e.id); const d = inner(e.id); fx.slash(x - d * 1.1, y - 0.6, { from: 140, to: -20, r: 2.2, width: 0.9, ramp: RAMP[e.id], facing: d }); break }
      case 'bat': {
        const [x, y] = contact(sim, e.id)
        const k = min(1, 0.4 + e.rally * 0.1 + (e.perfect ? 0.25 : 0))
        fx.star(x, y, 1.4 + k * 1.8, RAMP[e.id], { n: 14, life: 0.26 })
        fx.ring(x, y, 2 + k * 2.4, 'white', { thick: 5 })
        fx.sparks(x, y, 18 + k * 26, RAMP[e.id], { angle: inner(e.id) > 0 ? 0.3 : PI - 0.3, spread: 0.9, speed: 12 + k * 10, life: 0.4 })
        fx.glow(x, y, 3 + k * 2, RAMP[e.id], { light: 1.6 })
        fx.text(e.perfect ? '完美回擊！' : `回擊 ${e.rally}`, x, y + 2, { size: e.perfect ? 26 : 20 })
        stage.shake(0.25 + k * 0.25)
        stage.split(1 + k * 2)
        if (e.perfect) stage.flash(0.25)
        break
      }
      case 'ballHit': {
        const [x, y] = contact(sim, e.id)
        fx.star(x, y, 2.6 + e.power * 0.6, 'fire', { n: 18, life: 0.35 })
        fx.ring(x, y, 4 + e.power, 'fire', { thick: 7, life: 0.45 })
        fx.sparks(x, y, 40 + e.power * 12, 'fire', { speed: 18, life: 0.6 })
        fx.glow(x, y, 6, 'fire', { light: 2, life: 0.5 })
        stage.shake(0.4 + e.power * 0.12)
        stage.split(2.5)
        stage.flash(0.3, '#ffd0a0')
        s.bend.push(-inner(e.id) * (9 + e.power * 2))
        hit(0.7)
        break
      }
      case 'tug': { say(e.id, '巨爪搶樓！', 4, 30, '#ffffff', TINT[e.id], 0.9); stage.flash(0.35, LIGHT[e.id]); stage.shake(0.35); break }
      case 'pull': s.shake = max(s.shake, 0.35); break
      case 'steal': {
        const from = 1 - e.id
        const p = sim.players[e.id]
        const x0 = sx(from, 0)
        const y0 = sy(from, e.fromY)
        const x1 = sx(e.id, sim.topX(p))
        const y1 = sy(e.id, e.y)
        // 搶走的樓層沿弧線飛過去的殘影
        for (let i = 0; i < 26; i += 1) {
          const u = i / 25
          const x = x0 + (x1 - x0) * u
          const y = y0 + (y1 - y0) * u + sin(u * PI) * 3.4
          fx.glow(x, y, 1.3, RAMP[e.id], { life: 0.3, delay: u * 0.16, light: 0 })
          fx.sparks(x, y, 2, RAMP[e.id], { speed: 5, life: 0.5 })
        }
        fx.star(x1, y1 + 1, 3, 'gold', { delay: 0.16, life: 0.35 })
        fx.ring(x1, y1, 4.5, RAMP[e.id], { delay: 0.16, thick: 6 })
        say(e.id, `搶到 ${e.n} 層！`, 1.6, 30, '#fffbe0', '#ffb02a', 1.3)
        say(from, `被搶 ${e.n} 層`, 1.6, 22, '#ffe0e0', '#ff6a6a', 1.3)
        s.squash = 1
        hit(0.8)
        stage.shake(0.3)
        break
      }
      case 'tugHold': say(e.id, '守住了！', 1.6, 32, '#f4ffe8', '#6fe07a', 1.3); fx.ring(cx(e.id), 0, 5, 'leaf', { thick: 7, life: 0.5 }); fx.sparks(cx(e.id), 0, 40, 'leaf', { speed: 15, life: 0.6 }); stage.flash(0.25); hit(0.5); break
      case 'gaugeFull': say(e.id, '可以搶樓了！', 3, 18, '#fffbe0', '#ffb02a', 1.1); break
      case 'over': if (e.winner >= 0) for (let i = 0; i < 7; i += 1) { const x = cx(e.winner) + (i - 3) * 1.5; const y = R(0, 4); fx.star(x, y, 1.6, ['gold', 'ice', 'violet'][i % 3], { delay: i * 0.12, life: 0.4 }); fx.sparks(x, y, 22, ['gold', 'ice', 'violet'][i % 3], { speed: 12, life: 0.9 }) } break
      default:
    }
  }

  function frame(sim, dt, alpha, real) {
    time += dt
    halfW = stage.vw / 2 / stage.ppm
    halfH = stage.vh / 2 / stage.ppm
    art.begin()
    sim.players.forEach((p, i) => {
      const s = sides[i]
      // 規則裡的吊臂高度已經平滑過，鏡頭直接跟著
      s.beam = p.beam
      s.shake = max(0, s.shake - real * 2.4)
      s.squash = max(0, s.squash - dt * 3.2)
      s.pop = max(0, s.pop - dt * 6)
      s.lean = s.bend.step(dt)
      const k = s.shake ** 2 * 0.36
      s.ox = sin(time * 91) * k
      s.oy = sin(time * 77 + 1) * k
    })
    world.update(sim, dt, time, { sides, sx, sy, cx, halfW, halfH })
    dim.hide()
    if (sim.tug) { dim.u.a.value = 0.4; dim.put(0, 0, halfW * 2 + 2, halfH * 2 + 2) }
    sim.players.forEach((p) => {
      tower(sim, p)
      const top = sim.topY(p)
      crew[p.id].frame(sim, p, dt, { x: sim.topX(p) + sides[p.id].lean, top, sx, sy, calm })
      crane(sim, p, alpha)
      ghosts[p.id].u.t.value = time
    })
    flyingBall(sim)
    notices(sim)
    falling = falling.filter((o) => (o.life -= dt) > 0)
    for (const o of falling) {
      o.vy -= 34 * dt
      o.x += o.vx * dt
      o.y += o.vy * dt
      o.rot += o.spin * dt
      art.floor(o.f, o.x, o.y, 8, { rot: o.rot })
    }
    drawMap(sim, real)
    // 上方留給時鐘
    meter.put(isTouch ? -0.9 : 0, -0.9, 2.6, halfH * 2 - 3.9)
    fx.update(dt)
    stage.look(0, 0, VIEW, 100)
    stage.render(dt, real)
  }

  return {
    stage,
    ready: stage.loaded(),
    event,
    frame,
    reset() { sides = [fresh(), fresh()]; falling = []; for (const w of crew) w.reset() },
    resize: stage.resize,
    dispose() { for (const g of glyphs.values()) g.tex.dispose(); stage.dispose() }
  }
}
