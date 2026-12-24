// 畫在世界裡的硬邊描邊字；同樣的字只畫一次。
export function createLabels(stage) {
  const { THREE } = stage
  const cache = new Map()
  // 硬邊描邊字；同樣的字只畫一次
  function texture(text, size, color) {
    const key = `${text}|${size}|${color}`
    if (cache.has(key)) return cache.get(key)
    const c = document.createElement('canvas')
    const x = c.getContext('2d', { willReadFrequently: true })
    const font = `800 ${size}px "Noto Sans TC","Microsoft JhengHei","PingFang TC",sans-serif`
    x.font = font
    const w = Math.ceil(x.measureText(text).width) + 4
    const h = Math.ceil(size * 1.25) + 4
    c.width = w
    c.height = h
    x.font = font
    x.textBaseline = 'middle'
    x.fillText(text, 2, h / 2 + 1)
    const d = x.getImageData(0, 0, w, h)
    const on = (i, j) => i >= 0 && j >= 0 && i < w && j < h && d.data[(j * w + i) * 4 + 3] > 110
    const out = x.createImageData(w, h)
    const rgb = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16))
    for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) {
      const near = on(i, j) || on(i - 1, j) || on(i + 1, j) || on(i, j - 1) || on(i, j + 1)
      if (near) out.data.set([...(on(i, j) ? rgb : [18, 10, 36]), 255], (j * w + i) * 4)
    }
    x.putImageData(out, 0, 0)
    const g = { map: stage.prepare(new THREE.CanvasTexture(c)), w, h }
    cache.set(key, g)
    return g
  }
  return function label(z) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, uniforms: { map: { value: null }, dim: { value: 1 } },
      vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec2 v; uniform sampler2D map; uniform float dim; void main(){ vec4 t = texture2D(map, v); if (t.a < .5) discard; gl_FragColor = vec4(t.rgb*dim, 1.); }'
    }))
    m.renderOrder = z
    m.frustumCulled = false
    stage.scene.add(m)
    let last = ''
    return {
      set(text, x, y, { size = 12, color = '#fff4e0', dim = 1 } = {}) {
        const key = `${text}|${size}|${color}`
        if (key !== last) { last = key; const g = texture(text, size, color); m.material.uniforms.map.value = g.map; m.userData = g; m.scale.set(g.w / stage.ppm, g.h / stage.ppm, 1) }
        m.material.uniforms.dim.value = dim
        const { w, h } = m.userData
        m.position.set(stage.snap(x) + (w % 2) / 2 / stage.ppm, stage.snap(y) + (h % 2) / 2 / stage.ppm, 0)
        m.visible = true
      },
      hide() { m.visible = false }
    }
  }
}
