// 招式的華麗層：會飛舞的光帶與火龍，以及連段越後面越盛大的刀光。只管畫面，不影響規則。
import { GLSL } from '../../../shared/pixel/stage.js'
import { ELEM } from './units.js'

const N = 26
const { PI, sin, cos, min, max } = Math
// 龍頭像素圖（朝右）：0 最亮，3 最暗，k 描邊，w 眼睛
const HEAD = [
  '....kk......kk..........',
  '...k2k.....k2k..........',
  '...k22k...k22k..........',
  '....k21k..k21kk.........',
  'k....k211kk2111kk.......',
  '2k...k1111111111kkk.....',
  '32kkk11100111111110kk...',
  '.322111001111ww1111110k.',
  '3322111001111wk11110001k',
  '.32211110111111111111kk.',
  '332211111111111111k11k..',
  '.3322111121k0kk0kk.kk...',
  '..33221112k.............',
  '.k3322111211k0kk0k......',
  '...k33221111111110k.....',
  '....kk332211111110k.....',
  '......kkk22222kkkk......',
  '.........kkkkk..........'
]

export function createFlair(THREE, stage, fx) {
  const ppm = stage.ppm
  const color = (c) => new THREE.Color().setStyle(c, THREE.LinearSRGBColorSpace)
  const bytes = new Uint8Array(24 * HEAD.length * 4)
  HEAD.forEach((row, j) => [...row].forEach((c, i) => { bytes.set(c === '.' ? [0, 0, 0, 0] : [c === 'k' ? 200 : c === 'w' ? 255 : Number(c) * 40, 0, 0, 255], ((HEAD.length - 1 - j) * 24 + i) * 4) }))
  const face = new THREE.DataTexture(bytes, 24, HEAD.length)
  face.magFilter = face.minFilter = THREE.NearestFilter
  face.needsUpdate = true
  const plane = new THREE.PlaneGeometry(1, 1)

  const pool = Array.from({ length: 10 }, () => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3).setUsage(THREE.DynamicDrawUsage))
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(N * 4), 2))
    const idx = []
    for (let i = 0; i < N; i += 1) {
      g.attributes.uv.setXY(i * 2, i / (N - 1), -1)
      g.attributes.uv.setXY(i * 2 + 1, i / (N - 1), 1)
      if (i < N - 1) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3)
    }
    g.setIndex(idx)
    const uniforms = { t: { value: 0 }, a: { value: 1 }, scale: { value: 0 }, c0: { value: color('#fff') }, c1: { value: color('#fff') }, c2: { value: color('#fff') }, c3: { value: color('#fff') }, map: { value: face } }
    const base = { transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, uniforms }
    // 光帶：中間亮、邊緣暗，尾端碎成火星；scale 為 1 時多一排鱗片
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      ...base, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
      fragmentShader: `varying vec2 v; uniform float t, a, scale; uniform vec3 c0, c1, c2, c3; ${GLSL}
        void main(){ float n = vnoise(vec2(v.x*16. + t*12., v.y*2.)); float d = abs(v.y) + (n - .5)*(.35 + v.x*.7) + bayer(gl_FragCoord.xy)*.14; if (d > 1. || n < (v.x - .55)*1.2 || n < 1.05 - a*1.1) discard;
        vec3 c = d < .26 ? c0 : d < .5 ? c1 : d < .78 ? c2 : c3; if (scale > .5 && v.y < .35 && fract(v.x*15. + abs(v.y)*.5) < .3) c = c3; float k = d < .78 ? .95 : .6; gl_FragColor = vec4(c*k, k*.9); }`
    }))
    const head = new THREE.Mesh(plane, new THREE.ShaderMaterial({
      ...base,
      vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
      fragmentShader: 'varying vec2 v; uniform float a; uniform sampler2D map; uniform vec3 c0, c1, c2, c3; void main(){ vec4 k = texture2D(map, v); if (k.a < .5 || a < .35) discard; float i = k.r*255.; vec3 c = i < 20. ? c0 : i < 60. ? c1 : i < 100. ? c2 : i < 140. ? c3 : i < 220. ? vec3(.16,.04,.08) : vec3(1.); gl_FragColor = vec4(c, 1.); }'
    }))
    for (const o of [m, head]) { o.visible = false; o.frustumCulled = false; stage.scene.add(o) }
    return { m, head, g, u: uniforms, life: 0 }
  })
  let at = 0

  // path(s, t) 傳回 [x, y]：s 是身體位置（0 頭、1 尾），t 是出現後的秒數。alive 傳回 false 時提早淡出
  function ribbon({ path, ramp = 'white', life = 0.5, width = 0.3, dragon = false, z = 34, alive = null, grow = 0.08 }) {
    const r = pool[at]
    at = (at + 1) % pool.length
    fx.ramp(ramp).forEach((c, i) => r.u[`c${i}`].value.setStyle(c, THREE.LinearSRGBColorSpace))
    r.u.scale.value = dragon ? 1 : 0
    r.m.renderOrder = z
    r.head.renderOrder = z + 0.1
    Object.assign(r, { path, life, max: life, width, dragon, alive, grow, time: 0 })
  }

  function update(dt) {
    for (const r of pool) {
      if (r.life <= 0) continue
      r.time += dt
      if (r.alive && r.life > 0.14 && !r.alive()) r.life = 0.14
      r.life -= dt
      r.m.visible = r.life > 0
      r.head.visible = r.dragon && r.life > 0
      if (r.life <= 0) continue
      const len = min(1, r.time / r.grow)
      const pos = r.g.attributes.position
      let [px, py] = r.path(0, r.time)
      const [hx, hy] = [px, py]
      const [nx, ny] = r.path(len / (N - 1), r.time)
      let dx = px - nx
      let dy = py - ny
      const ang = Math.atan2(dy, dx)
      for (let i = 0; i < N; i += 1) {
        const s = i / (N - 1)
        const [x, y] = r.path(s * len, r.time)
        if (i) { dx = px - x; dy = py - y }
        const l = Math.hypot(dx, dy) || 1
        const w = r.width * 0.5 * (r.dragon ? min(1, 0.72 + s * 2) * (1 - s ** 1.6) : sin(PI * min(1, 0.12 + s * 0.88)) ** 0.7)
        pos.setXYZ(i * 2, x - (dy / l) * w, y + (dx / l) * w, 0)
        pos.setXYZ(i * 2 + 1, x + (dy / l) * w, y - (dx / l) * w, 0)
        px = x
        py = y
      }
      pos.needsUpdate = true
      r.u.t.value = r.time
      r.u.a.value = min(1, r.life / min(0.16, r.max * 0.4))
      if (r.dragon) {
        const flip = cos(ang) < 0 ? -1 : 1
        const k = max(1, Math.round((r.width * ppm) / 11))
        r.head.scale.set((24 * k) / ppm, ((HEAD.length * k) / ppm) * flip, 1)
        r.head.rotation.z = ang
        r.head.position.set(stage.snap(hx + cos(ang) * 0.12), stage.snap(hy + sin(ang) * 0.12), 0)
      }
    }
  }

  // 繞著一個點（可移動）盤旋上升的光帶
  const coil = (at0, { r = 1.1, rise = 0, y = 1, turns = 1.2, spin = 14, phase = 0, dir = 1, flat = 0.34, ...o }) => ribbon({
    ...o, path: (s, t) => { const g = phase + dir * (t * spin - s * turns * 2 * PI); const [x, y0] = at0(); return [x + cos(g) * r * (1 - s * 0.25), y0 + y + sin(g) * r * flat + rise * (t - s * 0.16)] }
  })

  // 命中時的屬性餘韻；k 是 0–1 的力道
  function accent(kind, x, y, dir, k) {
    const n = Math.round(3 + k * 7)
    if (kind === 'flame') for (let i = 0; i < n; i += 1) fx.puff(x + fx.R(-0.3, 0.3), y + fx.R(-0.3, 0.4), fx.R(0.08, 0.2 + k * 0.1), 'fire', { vx: dir * fx.R(1, 5), vy: fx.R(0.5, 3), life: fx.R(0.2, 0.42) })
    else if (kind === 'wind') { for (let i = 0; i < n; i += 1) fx.dot({ x, y, vx: dir * fx.R(1, 7), vy: fx.R(-2, 5), sway: 60, life: fx.R(0.3, 0.6), size: 3, ramp: ELEM.wind }); if (k > 0.4) fx.slash(x, y, { from: 20, to: 330, r: 0.9 + k * 0.7, width: 0.34, ramp: ELEM.wind, life: 0.26, facing: dir, squash: 0.4 }) } else if (kind === 'volt') for (let i = 0; i < 1 + k * 3; i += 1) { const a = fx.R(-1.1, 1.1); fx.bolt(x, y, x + dir * cos(a) * (0.8 + k), y + sin(a) * (0.8 + k), i % 2 ? '#a06cff' : '#fff27a', { w: 2, life: 0.14 }) }
    else for (let i = 0; i < n; i += 1) fx.dot({ x, y, vx: dir * fx.R(1, 8), vy: fx.R(1, 7), g: 24, life: fx.R(0.35, 0.7), size: 4, ramp: 'gold', glow: 0, ground: 0 })
  }

  return { ribbon, coil, accent, update, stop() { for (const r of pool) { r.life = 0; r.m.visible = r.head.visible = false } } }
}
