// 畫在世界裡的像素字。ink 為描邊色，不給就不描邊（用在淺色紙上）。
const FONT = '"Noto Sans TC","Microsoft JhengHei","PingFang TC",sans-serif'

export function createText(stage) {
  const { THREE, ppm } = stage
  const cache = new Map()
  const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))
  function texture(key, text, size, color, ink) {
    if (cache.has(key)) return cache.get(key)
    const c = document.createElement('canvas')
    const x = c.getContext('2d', { willReadFrequently: true })
    x.font = `${size < 16 ? 600 : 800} ${size}px ${FONT}`
    const w = Math.ceil(x.measureText(text).width) + 4
    const h = Math.ceil(size * 1.3) + 4
    c.width = w
    c.height = h
    x.font = `${size < 16 ? 600 : 800} ${size}px ${FONT}`
    x.textBaseline = 'middle'
    x.fillText(text, 2, h / 2 + 1)
    const d = x.getImageData(0, 0, w, h)
    const on = (i, j) => i >= 0 && j >= 0 && i < w && j < h && d.data[(j * w + i) * 4 + 3] > (size < 16 ? 135 : 118)
    const out = x.createImageData(w, h)
    const fill = rgb(color)
    const line = ink && rgb(ink)
    for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) {
      const me = on(i, j)
      if (me || (line && (on(i - 1, j) || on(i + 1, j) || on(i, j - 1) || on(i, j + 1)))) out.data.set([...(me ? fill : line), 255], (j * w + i) * 4)
    }
    x.putImageData(out, 0, 0)
    const g = { map: stage.prepare(new THREE.CanvasTexture(c)), w, h }
    cache.set(key, g)
    return g
  }
  const plane = new THREE.PlaneGeometry(1, 1)
  return function label(z) {
    const m = new THREE.Mesh(plane, new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, uniforms: { map: { value: null }, dim: { value: 1 } },
      vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec2 v; uniform sampler2D map; uniform float dim; void main(){ vec4 t = texture2D(map, v); if (t.a < .5) discard; gl_FragColor = vec4(t.rgb*dim, 1.); }'
    }))
    m.renderOrder = z
    m.frustumCulled = false
    m.visible = false
    stage.scene.add(m)
    let last = ''
    let g = null
    return {
      // x、y 為像素；align 為 -1 靠左、0 置中、1 靠右
      set(text, x, y, { size = 13, color = '#fff4e0', ink = '#120a24', align = 0, dim = 1 } = {}) {
        if (!text) { m.visible = false; return }
        const key = `${text}|${size}|${color}|${ink}`
        if (key !== last) { last = key; g = texture(key, text, size, color, ink); m.material.uniforms.map.value = g.map; m.scale.set(g.w / ppm, g.h / ppm, 1) }
        m.material.uniforms.dim.value = dim
        m.position.set((Math.round(x - (align * g.w) / 2) + (g.w % 2) / 2) / ppm, (Math.round(y) + (g.h % 2) / 2) / ppm, 0)
        m.visible = true
      },
      hide() { m.visible = false },
      dispose() {}
    }
  }
}
