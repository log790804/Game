// 手繪風 2D 圖層：用 Canvas 畫出帶彩色描邊、分層上色的圖，再當成 Three.js 貼圖使用。
// 全部圖層共用同一個著色器，以 renderOrder 排序，不使用深度。
export const UNIT = 200 // 1 公尺 = 200 設計單位

const VERT = 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }'
const FRAG = `varying vec2 v; uniform sampler2D map; uniform vec4 flash; uniform vec3 tint; uniform float opacity, add;
  void main(){ vec4 c = texture2D(map, v); c.rgb = mix(c.rgb*tint, flash.rgb*c.a, flash.a)*opacity; c.a *= opacity*(1.-add); gl_FragColor = c; }`

export function createPaint(THREE) {
  const blend = {
    transparent: true, depthTest: false, depthWrite: false, fog: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor
  }
  // 建立貼圖；draw 的座標以 (ox, oy) 為原點，y 向下
  function texture(w, h, draw, { ox = w / 2, oy = h / 2, res = 1.6 } = {}) {
    const c = document.createElement('canvas')
    c.width = Math.ceil(w * res)
    c.height = Math.ceil(h * res)
    const x = c.getContext('2d')
    x.scale(res, res)
    x.translate(ox, oy)
    x.lineJoin = x.lineCap = 'round'
    draw(x)
    const t = new THREE.CanvasTexture(c)
    t.premultiplyAlpha = true
    t.anisotropy = 4
    t.userData = { w, h, ox, oy }
    return t
  }
  const material = (map, { add = 0, opacity = 1, tint = '#ffffff', flash } = {}) => new THREE.ShaderMaterial({
    ...blend, vertexShader: VERT, fragmentShader: FRAG,
    uniforms: { map: { value: map }, flash: flash ?? { value: new THREE.Vector4(1, 1, 1, 0) }, tint: { value: new THREE.Color().setStyle(tint, THREE.LinearSRGBColorSpace) }, opacity: { value: opacity }, add: { value: add } }
  })
  // 以貼圖原點為軸心的平面
  function sprite(map, { order = 0, unit = UNIT, ...opts } = {}) {
    const { w, h, ox, oy } = map.userData
    const geo = new THREE.PlaneGeometry(w / unit, h / unit)
    geo.translate((w / 2 - ox) / unit, (oy - h / 2) / unit, 0)
    const m = new THREE.Mesh(geo, material(map, opts))
    m.renderOrder = order
    return m
  }
  const layer = (w, h, draw, opts = {}) => sprite(texture(w, h, draw, opts), opts)
  return { THREE, blend, texture, material, sprite, layer }
}

export const rgba = (hex, a) => {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`
}
export function mixHex(a, b, k) {
  const p = parseInt(a.slice(1), 16)
  const q = parseInt(b.slice(1), 16)
  const c = [16, 8, 0].map((s) => Math.round(((p >> s) & 255) * (1 - k) + ((q >> s) & 255) * k))
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`
}

// 一塊「賽璐璐」圖形：描邊、漸層底色、裁切在圖形內的暗部與亮部
export function cel(x, d, { fill, y = [-60, 60], line, lw = 4, dark = [], light = [], inner } = {}) {
  const p = typeof d === 'string' ? new Path2D(d) : d
  if (line && lw) {
    x.strokeStyle = line
    x.lineWidth = lw * 2
    x.stroke(p)
  }
  if (Array.isArray(fill)) {
    const g = x.createLinearGradient(0, y[0], 0, y[1])
    fill.forEach((c, i) => g.addColorStop(i / (fill.length - 1), c))
    x.fillStyle = g
  } else x.fillStyle = fill
  x.fill(p)
  if (dark.length || light.length || inner) {
    x.save()
    x.clip(p)
    for (const [path, color] of [...dark, ...light]) {
      x.fillStyle = color
      x.fill(new Path2D(path))
    }
    inner?.(x)
    x.restore()
  }
}
export function stroke(x, d, color, lw) {
  x.strokeStyle = color
  x.lineWidth = lw
  x.stroke(new Path2D(d))
}
// 髮束邊緣：根 → 尖 → 根，曲線往尖端收
export function locks(pts, bend = 0.25) {
  let d = ''
  for (let i = 0; i + 2 < pts.length + 1; i += 2) {
    const [ax, ay] = pts[i]
    const [tx, ty] = pts[i + 1] ?? pts[i]
    const [bx, by] = pts[i + 2] ?? [tx, ty]
    d += `Q ${ax + (tx - ax) * 0.35 - (ty - ay) * bend} ${ay + (ty - ay) * 0.75 + (tx - ax) * bend} ${tx} ${ty} `
    if (pts[i + 2]) d += `Q ${bx + (tx - bx) * 0.45} ${by + (ty - by) * 0.55} ${bx} ${by} `
  }
  return d
}
