// 像素特效：粒子、刀光、爆閃、落雷、光束、煙塵與跳字。全部用物件池，畫在低解析畫布上自然成為像素。
import { GLSL } from './stage'

const MAX = 1100
const R = (a, b) => a + Math.random() * (b - a)
const pick = (a) => a[(Math.random() * a.length) | 0]
const TAU = Math.PI * 2
// 常用色階：由亮到暗
export const RAMPS = {
  fire: ['#fffbe0', '#ffd45a', '#ff7a2a', '#c22a3a'],
  ice: ['#f4feff', '#8fe9ff', '#3a8cff', '#2a3fc4'],
  gold: ['#fffbe0', '#ffe27a', '#ffb02a', '#c8641e'],
  white: ['#ffffff', '#fff3d8', '#e0c8e8', '#a08bc0'],
  violet: ['#fbeaff', '#d9a0ff', '#9a5cff', '#4a2a9a'],
  dust: ['#c8b8d8', '#a08bae', '#6d5a80', '#4a3a60'],
  leaf: ['#d8f08a', '#8fc24e', '#4f9f45', '#25644e']
}

export function createPixelFx(stage, { z = 40, slashes = 10 } = {}) {
  const { THREE, scene, ppm } = stage
  const col = (c) => new THREE.Color().setStyle(c, THREE.LinearSRGBColorSpace)
  const cache = new Map()
  const rgb = (c) => { if (!cache.has(c)) { const k = col(c); cache.set(c, [k.r, k.g, k.b]) } return cache.get(c) }
  const ramp = (r) => (Array.isArray(r) ? r : RAMPS[r] ?? [r, r, r, r])
  const NORMAL = { transparent: true, depthTest: false, depthWrite: false }
  // 預乘 alpha：同一個材質可同時做一般疊色與發光
  const GLOW = { ...NORMAL, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }

  // ---- 粒子 ----
  const geo = new THREE.InstancedBufferGeometry()
  const unit = new THREE.PlaneGeometry(1, 1)
  geo.index = unit.index
  geo.setAttribute('position', unit.attributes.position)
  const attr = (n, name) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * n), n).setUsage(THREE.DynamicDrawUsage); geo.setAttribute(name, a); return a }
  const aPos = attr(4, 'iPos') // x, y, 長, 寬（像素）
  const aCol = attr(4, 'iCol')
  const aRot = attr(1, 'iRot')
  geo.instanceCount = 0
  const dots = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    ...GLOW, side: THREE.DoubleSide, uniforms: { ppm: { value: ppm } },
    vertexShader: `attribute vec4 iPos, iCol; attribute float iRot; uniform float ppm; varying vec4 c;
      void main(){ float s = sin(iRot), k = cos(iRot); vec2 p = position.xy*iPos.zw; p = vec2(p.x*k-p.y*s, p.x*s+p.y*k);
      vec2 o = iRot == 0. ? floor(iPos.xy*ppm) + mod(iPos.zw, 2.)*.5 : iPos.xy*ppm; c = iCol; gl_Position = projectionMatrix*viewMatrix*vec4((o+p)/ppm, 0., 1.); }`,
    fragmentShader: 'varying vec4 c; void main(){ gl_FragColor = vec4(c.rgb, c.a); }'
  }))
  dots.frustumCulled = false
  dots.renderOrder = z
  scene.add(dots)
  const list = []
  // size 為像素；streak 大於 0 時沿速度方向拉長（秒）；glow 0 = 實色、1 = 純發光
  function dot(o) {
    if (list.length >= MAX) list.shift()
    const p = { x: 0, y: 0, vx: 0, vy: 0, g: 0, drag: 0, size: 2, life: 0.4, streak: 0, sway: 0, glow: 0.35, ground: null, ...o }
    p.max = p.life
    p.ramp = ramp(o.ramp ?? 'white').map(rgb)
    list.push(p)
  }
  function updateDots(dt) {
    let n = 0
    for (const p of list) {
      p.life -= dt
      if (p.life <= 0) continue
      const k = Math.exp(-p.drag * dt)
      p.vx = p.vx * k + (p.sway ? Math.sin(p.life * 5 + p.max * 40) * p.sway * dt : 0)
      p.vy = p.vy * k - p.g * dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      if (p.ground !== null && p.y < p.ground) { p.y = p.ground; p.vy *= -0.45; p.vx *= 0.6 }
      const u = 1 - p.life / p.max
      const c = p.ramp[Math.min(3, (u * 4) | 0)]
      const s = Math.max(1, Math.ceil(p.size * (1 - u * u)))
      const len = p.streak ? Math.max(s, Math.hypot(p.vx, p.vy) * p.streak * ppm * (1 - u * 0.6)) : s
      aPos.setXYZW(n, p.x, p.y, len, p.streak ? Math.max(1.01, s) : s)
      aCol.setXYZW(n, c[0], c[1], c[2], 1 - p.glow)
      aRot.setX(n, p.streak ? Math.atan2(p.vy, p.vx) || 0.0001 : 0)
      list[n] = p
      n += 1
    }
    list.length = n
    geo.instanceCount = n
    aPos.needsUpdate = aCol.needsUpdate = aRot.needsUpdate = true
  }

  // ---- 一次性圖形：每種一個池，t 由 0 走到 1 ----
  const shots = []
  function pool(n, body, extra = {}, mat = GLOW, order = z) {
    const make = () => {
      const u = { t: { value: 0 }, s: { value: new THREE.Vector2(1, 1) }, seed: { value: 0 }, c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() }, c3: { value: new THREE.Color() } }
      for (const [k, v] of Object.entries(extra)) u[k] = { value: v?.clone ? v.clone() : v }
      const decl = Object.entries(extra).map(([k, v]) => `uniform ${v?.isVector4 ? 'vec4' : v?.isVector2 ? 'vec2' : 'float'} ${k};`).join('')
      const m = new THREE.Mesh(unit, new THREE.ShaderMaterial({
        ...mat, side: THREE.DoubleSide, uniforms: u,
        vertexShader: 'varying vec2 p; uniform vec2 s; void main(){ p = position.xy*s; gl_Position = projectionMatrix*modelViewMatrix*vec4(position.xy*s/' + ppm.toFixed(1) + ', 0., 1.); }',
        fragmentShader: `varying vec2 p; uniform float t, seed; uniform vec2 s; uniform vec3 c0, c1, c2, c3; ${decl} ${GLSL} const float TAU = 6.2831853; ${body}`
      }))
      m.visible = false
      m.frustumCulled = false
      m.renderOrder = order
      scene.add(m)
      const it = { m, u, on: false, time: 0, life: 1, fn: null }
      shots.push(it)
      return it
    }
    const items = Array.from({ length: n }, make)
    let i = 0
    return (o) => {
      const it = items[i]
      i = (i + 1) % n
      ramp(o.ramp ?? 'white').forEach((c, k) => it.u[`c${k}`].value.setRGB(...rgb(c)))
      it.u.s.value.set(o.w, o.h ?? o.w)
      it.u.seed.value = Math.random() * 100
      for (const k in extra) if (o[k] !== undefined) extra[k]?.copy ? it.u[k].value.copy(o[k]) : (it.u[k].value = o[k])
      it.m.position.set(stage.snap(o.x), stage.snap(o.y), 0)
      it.m.rotation.z = o.rot ?? 0
      Object.assign(it, { on: true, time: -(o.delay ?? 0), life: o.life, fn: o.fn })
      it.u.t.value = 0
      it.m.visible = !o.delay
      return it
    }
  }

  // 刀光：四階色帶的新月，尾端碎裂消散。dir 1 = 逆時針
  const slashPool = pool(slashes, `
    void main(){ vec2 q = vec2(p.x, p.y/sq); float r = length(q), a = atan(q.y, q.x)*dir;
      float k = mod(a - a0, TAU)/span; float head = min(1., t*2.6), tail = max(0., t*1.5 - .5);
      if (k > head || k < 0.) discard; float u = (k - tail)/max(head - tail, .001); if (u < 0.) discard;
      float n = vnoise(vec2(r*.45, seed)); float w = width*pow(u, .8)*(1. - t*t*.7); float d = (R - r)/max(w, .01);
      if (d < 0. || d > 1. || u < n*.5*(.3 + t)) discard;
      d += bayer(gl_FragCoord.xy)*.14;
      vec3 c = d < .16 ? c0 : d < .4 ? c1 : d < .7 ? c2 : c3; float al = d < .16 ? 1. : d < .4 ? .95 : d < .7 ? .8 : .5;
      gl_FragColor = vec4(c*al, al*.85); }`, { R: 60, width: 20, a0: 0, span: 2, dir: 1, sq: 1 })
  // 爆閃：放射尖刺，三層色
  const starPool = pool(12, `
    void main(){ float a = atan(p.y, p.x) + seed, r = length(p); float k = a/TAU*n; float i = floor(k), f = abs(fract(k) - .5)*2.;
      float l = .5 + .5*hash(vec2(mod(i, n), seed)); float g = R*l*(t < .18 ? .55 + t*2.5 : 1. - (t - .18)*.35); float th = pow(1. - f, 2.2);
      float core = R*.2*(1. - t); float e = max(core, g*th)*(1. - smoothstep(.45, 1., t)*.6);
      float hole = R*max(0., t - .3)*1.1*l; if (r > e || r < hole) discard;
      float d = r/max(e, .01); vec3 c = d < .45 ? c0 : d < .72 ? c1 : c2; gl_FragColor = vec4(c, 1.); }`, { n: 12, R: 40 })
  // 光圈：虛線外擴
  const ringPool = pool(14, `
    void main(){ vec2 q = vec2(p.x, p.y/sq); float r = length(q), e = R*(1. - pow(1. - t, 3.)); float w = max(1., thick*(1. - t));
      float cut = step(.18 + t*.7, vnoise(vec2(atan(q.y, q.x)*5. + seed, seed))); if (abs(r - e) > w || cut < .5) discard;
      vec3 c = r > e + w*.2 ? c1 : t < .4 ? c0 : c2; gl_FragColor = vec4(c*.9, .55); }`, { R: 40, thick: 4, sq: 1 })
  // 光暈：階梯狀抖色
  const glowPool = pool(16, `
    void main(){ float d = length(p)/R; float v = pow(max(0., 1. - d), 1.6)*pow(1. - t, 1.5)*power; v = ditherStep(v, 7.); if (v <= 0.) discard;
      gl_FragColor = vec4(mix(c2, c1, v)*v, 0.); }`, { R: 60, power: 0.8 }, GLOW, z - 1)
  // 煙塵團
  const puffPool = pool(36, `
    void main(){ float n = vnoise(p*.16 + seed) - .5; float r = length(p*vec2(1., 1.15)) + n*R*.5; float e = R*(t < .2 ? .6 + t*2. : 1.) ;
      float hole = length(p - vec2(R*.25, R*.3)) - n*R*.4; if (r > e || hole < e*1.35*max(0., t - .35)) discard;
      float d = (p.y*.8 - p.x*.3)/R + n*.7 + bayer(gl_FragCoord.xy)*.25; vec3 c = d > .35 ? c0 : d > -.1 ? c1 : d > -.5 ? c2 : c3; gl_FragColor = vec4(c, 1.); }`, { R: 10 })
  // 衝擊柱：擊飛出場時由邊緣噴出
  const pillarPool = pool(3, `
    void main(){ float u = p.x/s.x + .5; float w = s.y*.5*(1. - t*t)*(.25 + .75*smoothstep(0., .25, u))*(1. - u*.55); float n = fbm(vec2(p.x*.03 - t*9., p.y*.09 + seed));
      float d = abs(p.y)/max(w, .01) + (n - .5)*.8; if (d > 1. || u > min(1., t*5.) ) discard; d += bayer(gl_FragCoord.xy)*.12;
      vec3 c = d < .3 ? c0 : d < .55 ? c1 : d < .8 ? c2 : c3; gl_FragColor = vec4(c, .9); }`, {})
  // 地裂光紋
  const crackPool = pool(5, `
    void main(){ float a = abs(p.x)/(s.x*.5); float y = (vnoise(vec2(p.x*.14, seed)) - .5)*8. + (vnoise(vec2(p.x*.5, seed+9.)) - .5)*3.; float w = (1. - a)*2.2*(1. - t*.6);
      if (abs(p.y - y) > w || a > min(1., t*8.) || hash(floor(gl_FragCoord.xy)) < t*t) discard; gl_FragColor = vec4(t < .3 ? c0 : t < .6 ? c1 : c2, 1.); }`, {})

  // ---- 落雷：折線，每幀重新抖動 ----
  const BOLT = 12
  const bolts = Array.from({ length: 10 }, () => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(BOLT * 12), 3).setUsage(THREE.DynamicDrawUsage))
    const idx = []
    for (let i = 0; i < BOLT; i += 1) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3)
    g.setIndex(idx)
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...NORMAL, side: THREE.DoubleSide, uniforms: { c: { value: new THREE.Color() } }, vertexShader: 'void main(){ gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform vec3 c; void main(){ gl_FragColor = vec4(c, 1.); }' }))
    m.visible = false
    m.frustumCulled = false
    m.renderOrder = z + 1
    scene.add(m)
    return { m, life: 0, tick: 0 }
  })
  let boltAt = 0
  function drawBolt(b) {
    const a = b.m.geometry.attributes.position
    let px = b.x0
    let py = b.y0
    const dx = b.x1 - b.x0
    const dy = b.y1 - b.y0
    const len = Math.hypot(dx, dy) || 1
    const w = (b.w * Math.min(1, (b.life / b.max) * 2)) / ppm / 2
    for (let i = 0; i < BOLT; i += 1) {
      const u = (i + 1) / BOLT
      const j = i === BOLT - 1 ? 0 : R(-0.13, 0.13) * Math.min(len, 5)
      const qx = b.x0 + dx * u - (dy / len) * j
      const qy = b.y0 + dy * u + (dx / len) * j
      const l = Math.hypot(qx - px, qy - py) || 1
      const nx = (-(qy - py) / l) * w
      const ny = ((qx - px) / l) * w
      a.setXYZ(i * 4, px + nx, py + ny, 0); a.setXYZ(i * 4 + 1, px - nx, py - ny, 0); a.setXYZ(i * 4 + 2, qx + nx, qy + ny, 0); a.setXYZ(i * 4 + 3, qx - nx, qy - ny, 0)
      px = qx
      py = qy
    }
    a.needsUpdate = true
  }

  // ---- 跳字：把字型轉成硬邊像素字 ----
  const texts = Array.from({ length: 16 }, () => {
    const m = new THREE.Mesh(unit, new THREE.ShaderMaterial({ ...NORMAL, uniforms: { map: { value: null }, a: { value: 1 } }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 v; uniform sampler2D map; uniform float a; ${GLSL} void main(){ vec4 t = texture2D(map, v); if (t.a < .5 || bayer(gl_FragCoord.xy) + .5 > a) discard; gl_FragColor = vec4(t.rgb, 1.); }` }))
    m.visible = false
    m.renderOrder = z + 6
    scene.add(m)
    return { m, life: 0 }
  })
  let textAt = 0
  const glyphs = new Map()
  function glyph(text, size, top, bottom, ink) {
    const key = `${text}|${size}|${top}|${bottom}`
    if (glyphs.has(key)) return glyphs.get(key)
    if (glyphs.size > 160) { const [k, g] = glyphs.entries().next().value; g.tex.dispose(); glyphs.delete(k) }
    const c = document.createElement('canvas')
    const x = c.getContext('2d', { willReadFrequently: true })
    const font = `900 ${size}px "Arial Black","Noto Sans TC","Microsoft JhengHei","PingFang TC",sans-serif`
    x.font = font
    const w = Math.ceil(x.measureText(text).width) + 8
    const h = Math.ceil(size * 1.3) + 6
    c.width = w
    c.height = h
    x.font = font
    x.textBaseline = 'middle'
    x.fillText(text, 4, h / 2 + 1)
    // 外圍多留一圈空白，描邊時就不必逐點檢查邊界（連擊時每次命中都會產生新數字，這裡要快）
    const src = new Uint32Array(x.getImageData(0, 0, w, h).data.buffer)
    const W = w + 3
    const on = new Uint8Array(W * (h + 3))
    for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) if (src[j * w + i] >>> 24 > 118) on[(j + 2) * W + i + 1] = 1
    const out = x.createImageData(w, h)
    const px = new Uint32Array(out.data.buffer)
    const pack = (k) => ((255 << 24) | (Math.round(k[2] * 255) << 16) | (Math.round(k[1] * 255) << 8) | Math.round(k[0] * 255)) >>> 0
    const A = pack(rgb(top))
    const B = pack(rgb(bottom))
    const K = pack(rgb(ink))
    for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) {
      const q = (j + 2) * W + i + 1
      if (on[q]) px[j * w + i] = !on[q - W] ? 0xffffffff : j < h * 0.52 + ((i + j) % 2) ? A : B
      else if (on[q - 1] | on[q + 1] | on[q - W - 1] | on[q - W] | on[q - W + 1] | on[q + W - 1] | on[q + W] | on[q + W + 1] | on[q - 2 * W - 1] | on[q - 2 * W] | on[q - 2 * W + 1]) px[j * w + i] = K
    }
    x.putImageData(out, 0, 0)
    const g = { tex: stage.prepare(new THREE.CanvasTexture(c)), w, h }
    glyphs.set(key, g)
    return g
  }

  const fx = {
    dot, ramp, R, pick, pool, TAU,
    text(str, x, y, { size = 16, top = '#fff3c0', bottom = '#ffb02a', ink = '#2a1030', vx = 0, vy = 3.2, g = 5, life = 0.8, pop = true } = {}) {
      const t = texts[textAt]
      textAt = (textAt + 1) % texts.length
      const k = glyph(str, size, top, bottom, ink)
      t.m.material.uniforms.map.value = k.tex
      Object.assign(t, { x, y, vx, vy, g, life, max: life, w: k.w, h: k.h, pop })
      t.m.visible = true
    },
    // 刀光：以度數描述由 from 揮到 to
    slash(x, y, { from, to, r = 1.6, width = 0.5, ramp: c = 'white', life = 0.24, facing = 1, squash = 1, delay = 0 }) {
      let a = from
      let b = to
      if (facing < 0) { a = 180 - a; b = 180 - b }
      const dir = b > a ? 1 : -1
      const px = r * ppm
      return slashPool({ x, y, w: px * 2.1, ramp: c, life, delay, R: px, width: width * ppm, a0: ((a * dir) * Math.PI) / 180, span: (Math.abs(b - a) * Math.PI) / 180, dir, sq: squash })
    },
    star: (x, y, r, c = 'fire', { n = 12, life = 0.22, delay = 0 } = {}) => starPool({ x, y, w: r * ppm * 2.1, ramp: c, life, n, R: r * ppm, delay }),
    ring: (x, y, r, c = 'white', { life = 0.35, thick = 4, squash = 1, delay = 0 } = {}) => ringPool({ x, y, w: r * ppm * 2.2, ramp: c, life, R: r * ppm, thick, sq: squash, delay }),
    // 光暈同時會打亮附近的角色與地形
    glow(x, y, r, c = 'fire', { life = 0.3, power = 0.8, light = 1, delay = 0 } = {}) {
      glowPool({ x, y, w: r * ppm * 2, ramp: c, life, R: r * ppm, power, delay })
      if (light && !delay) stage.light(x, y, ramp(c)[1], r * 1.5, light, life)
    },
    puff: (x, y, r = 0.25, c = 'dust', { life = 0.4, vx = 0, vy = 0.4, delay = 0 } = {}) => puffPool({
      x, y, w: r * ppm * 3, ramp: c, life, R: r * ppm, delay, fn: (it, dt) => { it.m.position.x += vx * dt * (1 - it.u.t.value); it.m.position.y += vy * dt }
    }),
    pillar: (x, y, len, w, rot, c, life = 0.6) => pillarPool({ x: x + (Math.cos(rot) * len) / 2, y: y + (Math.sin(rot) * len) / 2, w: len * ppm, h: w * ppm, rot, ramp: c, life }),
    crack: (x, y, w, c = 'fire', life = 0.6) => crackPool({ x, y, w: w * ppm, h: 14, ramp: c, life }),
    bolt(x0, y0, x1, y1, color = '#c8f4ff', { w = 2, life = 0.16 } = {}) {
      const b = bolts[boltAt]
      boltAt = (boltAt + 1) % bolts.length
      b.m.material.uniforms.c.value.setRGB(...rgb(color))
      Object.assign(b, { x0, y0, x1, y1, w, life, max: life, tick: 0 })
      b.m.visible = true
      drawBolt(b)
    },
    // 四散火花：angle 為主方向（弧度），spread 為散開角度
    sparks(x, y, n, c = 'fire', { angle = 0, spread = Math.PI, speed = 11, life = 0.35, g = 14, streak = 0.035, size = 2, from = 0.15, drag = 3.5, ground = null } = {}) {
      for (let i = 0; i < n; i += 1) {
        const a = angle + R(-spread, spread)
        const v = speed * R(0.35, 1.1)
        dot({ x: x + Math.cos(a) * from, y: y + Math.sin(a) * from, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g, drag, life: life * R(0.5, 1.2), size: R(1, size + 1) | 0 || 1, streak, ramp: c, ground })
      }
    },
    // 向中心聚集的光點
    gather(x, y, c, r = 1.5, n = 1) {
      for (let i = 0; i < n; i += 1) {
        const a = R(0, TAU)
        const d = r * R(0.6, 1.1)
        dot({ x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, vx: (-Math.cos(a) * d) / 0.3, vy: (-Math.sin(a) * d) / 0.3, life: 0.28, size: 2, streak: 0.03, ramp: c })
      }
    },
    dust(x, y, n = 6, power = 1, c = 'dust') {
      for (let i = 0; i < n; i += 1) {
        const s = i % 2 ? 1 : -1
        fx.puff(x + s * R(0, 0.35), y + 0.06, R(0.08, 0.2) * (0.6 + power * 0.5), c, { vx: s * R(0.5, 3.4) * power, vy: R(0.1, 1) * power, life: R(0.22, 0.5) })
      }
      for (let i = 0; i < n; i += 1) dot({ x, y: y + 0.05, vx: R(-3, 3) * power, vy: R(1, 4) * power, g: 16, life: R(0.2, 0.45), size: 2, ramp: c, glow: 0, ground: y })
    },
    update(dt) {
      updateDots(dt)
      for (const it of shots) {
        if (!it.on) continue
        it.time += dt
        if (it.time < 0) continue
        it.m.visible = it.time < it.life
        it.u.t.value = Math.min(1, it.time / it.life)
        it.fn?.(it, dt)
        if (!it.m.visible) it.on = false
      }
      for (const b of bolts) {
        if (b.life <= 0) continue
        b.life -= dt
        b.tick += dt
        if (b.tick > 0.03) { b.tick = 0; drawBolt(b) }
        if (b.life <= 0) b.m.visible = false
      }
      for (const t of texts) {
        if (t.life <= 0) continue
        t.life -= dt
        const u = 1 - t.life / t.max
        t.vy -= t.g * dt
        t.x += t.vx * dt
        t.y += Math.max(0.2, t.vy) * dt
        const k = t.pop && u < 0.12 ? 2 : 1
        t.m.scale.set((t.w * k) / ppm, (t.h * k) / ppm, 1)
        t.m.position.set(stage.snap(t.x) + ((t.w * k) % 2) / 2 / ppm, stage.snap(t.y) + ((t.h * k) % 2) / 2 / ppm, 0)
        t.m.material.uniforms.a.value = u > 0.7 ? 1 - (u - 0.7) / 0.3 : 1.1
        if (t.life <= 0) t.m.visible = false
      }
    }
  }
  return fx
}
