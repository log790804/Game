// 固定位置的像素字：判定、連擊、段落提示與按鍵名稱。內容不變時不會重畫。
import { GLSL } from '@/shared/pixel/stage'

export function createLabels(stage) {
  const { THREE, scene, ppm } = stage
  const plane = new THREE.PlaneGeometry(1, 1)
  const cache = new Map()
  const rgb = (c) => new THREE.Color().setStyle(c, THREE.LinearSRGBColorSpace).toArray().map((v) => v * 255)

  function glyph(text, size, top, bottom) {
    const key = `${text}|${size}|${top}|${bottom}`
    if (cache.has(key)) return cache.get(key)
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
    const src = x.getImageData(0, 0, w, h).data
    const out = x.createImageData(w, h)
    const on = (i, j) => i >= 0 && j >= 0 && i < w && j < h && src[(j * w + i) * 4 + 3] > 118
    const A = rgb(top)
    const B = rgb(bottom)
    for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) {
      const o = (j * w + i) * 4
      if (on(i, j)) out.data.set([...(!on(i, j - 1) ? [255, 255, 255] : j < h * 0.52 + ((i + j) % 2) ? A : B), 255], o)
      else {
        let near = false
        for (let b = -2; b <= 1 && !near; b += 1) for (let a = -1; a <= 1; a += 1) near ||= on(i + a, j + b)
        if (near) out.data.set([20, 10, 36, 255], o)
      }
    }
    x.putImageData(out, 0, 0)
    const g = { tex: stage.prepare(new THREE.CanvasTexture(c)), w, h }
    cache.set(key, g)
    return g
  }

  return function label(z) {
    const u = { map: { value: null }, a: { value: 1 } }
    const m = new THREE.Mesh(plane, new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, uniforms: u,
      vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 v; uniform sampler2D map; uniform float a; ${GLSL} void main(){ vec4 t = texture2D(map, v); if (t.a < .5 || bayer(gl_FragCoord.xy) + .5 > a) discard; gl_FragColor = vec4(t.rgb, 1.); }`
    }))
    m.visible = false
    m.frustumCulled = false
    m.renderOrder = z
    scene.add(m)
    let g = null
    let life = 0
    let age = 0
    const api = {
      // life 為顯示秒數，0 表示一直顯示
      set(text, { size = 16, top = '#ffffff', bottom = '#ffd24a', life: l = 0 } = {}) {
        g = glyph(text, size, top, bottom)
        u.map.value = g.tex
        life = l || Infinity
        age = 0
        m.visible = true
        return api
      },
      hide() { m.visible = false; life = 0 },
      update(x, y, dt) {
        if (!m.visible) return
        age += dt
        life -= dt
        if (life <= 0) { m.visible = false; return }
        const k = age < 0.05 ? 1.35 : age < 0.09 ? 1.12 : 1
        const w = Math.round(g.w * k)
        const h = Math.round(g.h * k)
        m.scale.set(w / ppm, h / ppm, 1)
        m.position.set(stage.snap(x) + (w % 2) / 2 / ppm, stage.snap(y) + (h % 2) / 2 / ppm, 0)
        u.a.value = life < 0.15 ? life / 0.15 : 1.1
      }
    }
    return api
  }
}
