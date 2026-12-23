// 招牌用的硬邊像素字：把字型轉成三色點陣，不留任何半透明像素。
export function createPixelText(stage, kit) {
  const { THREE } = stage
  const made = new Map()
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))

  function draw(text, size, [top, bottom, ink]) {
    const c = document.createElement('canvas')
    const x = c.getContext('2d', { willReadFrequently: true })
    const font = `900 ${size}px "Arial Black","Noto Sans TC","Microsoft JhengHei","PingFang TC",sans-serif`
    x.font = font
    const w = 2 * Math.ceil((x.measureText(text).width + 6) / 2)
    const h = 2 * Math.ceil((size * 1.3 + 4) / 2)
    c.width = w
    c.height = h
    x.font = font
    x.textBaseline = 'middle'
    x.fillText(text, 3, h / 2 + 1)
    const src = x.getImageData(0, 0, w, h)
    const on = (i, j) => i >= 0 && j >= 0 && i < w && j < h && src.data[(j * w + i) * 4 + 3] > 120
    const out = x.createImageData(w, h)
    const [a, b, k] = [top, bottom, ink].map(rgb)
    for (let j = 0; j < h; j += 1) {
      for (let i = 0; i < w; i += 1) {
        const col = on(i, j) ? (j < h * 0.5 + ((i + j) % 2) ? a : b) : on(i - 1, j - 2) || on(i, j - 1) || on(i - 1, j) || on(i + 1, j) || on(i, j + 1) ? k : null
        if (col) out.data.set([...col, 255], (j * w + i) * 4)
      }
    }
    x.putImageData(out, 0, 0)
    return { map: stage.prepare(new THREE.CanvasTexture(c)), w, h, anims: {} }
  }

  return (text, size, colors, z) => {
    const key = `${text}|${size}|${colors}`
    if (!made.has(key)) made.set(key, kit.sprite(draw(text, size, colors), { z }).show(false))
    return made.get(key)
  }
}
