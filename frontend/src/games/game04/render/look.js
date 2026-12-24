// 配色、主題與像素圖示。
export const KARTS = [
  { main: '#ff4a4a', dark: '#8a1236', light: '#ffc27a' },
  { main: '#3f8aff', dark: '#1c3a9a', light: '#9ff0ff' },
  { main: '#ffb02a', dark: '#7a4212', light: '#d9a0ff' },
  { main: '#4ac87a', dark: '#125a48', light: '#b8ff9a' }
]
const SHROOM = { shroomA: '#ff6ad8', shroomB: '#4ac8ff', shroomC: '#ff9a4a', crysA: '#3aa8ff', crysB: '#ff6a2a', crysC: '#b05aff' }
// amb 為環境光，ground / roadK 為地面與石板的亮度，skyTint 乘在共用的天空圖上
export const THEMES = {
  forest: { grass: 'grassA', tree: 'treeA', tuft: 'tuftA', shrooms: ['shroomA', 'shroomB'], crystal: 'crysC', light: SHROOM, rune: '#4affd0', fog: '#5c4f9c', skyTint: [0.66, 0.8, 1], amb: [0.92, 1.02, 1.16], ground: 1.7, roadK: 0.92 },
  swamp: { grass: 'grassC', tree: 'treeC', tuft: 'tuftC', shrooms: ['shroomB'], crystal: 'crysA', light: SHROOM, rune: '#4ad0ff', fog: '#4048a8', skyTint: [0.5, 0.72, 1.1], amb: [0.84, 0.96, 1.25], ground: 1.6, roadK: 0.9 },
  sunset: { grass: 'grassB', tree: 'treeB', tuft: 'tuftB', shrooms: ['shroomC'], crystal: 'crysB', light: SHROOM, rune: '#ffb04a', fog: '#8a3a62', skyTint: [1.05, 0.74, 0.72], amb: [1.16, 0.94, 0.98], ground: 1.6, roadK: 0.95 }
}
export const TIERS = ['#ffffff', '#5ad0ff', '#ffa02a', '#d86aff']
export const ITEM_COLORS = { mushroom: '#ff5a5a', beetle: '#cf8cff', peel: '#ffe04a', bubble: '#6ae0ff', star: '#ffd83a', pollen: '#ffb02a', silk: '#f4fbff', swap: '#5affa8' }

const INK = '#1a1030'
export function pixels(w, h, draw) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d', { willReadFrequently: true })
  draw(g)
  return c
}
// 去掉反鋸齒並加上一圈深色外框
function crisp(c, outline = INK) {
  const g = c.getContext('2d', { willReadFrequently: true })
  const { width: w, height: h } = c
  const im = g.getImageData(0, 0, w, h)
  const d = im.data
  const solid = new Uint8Array(w * h)
  for (let i = 0; i < w * h; i += 1) { solid[i] = d[i * 4 + 3] > 120 ? 1 : 0; d[i * 4 + 3] = solid[i] * 255 }
  if (outline) {
    const [r, gg, b] = [1, 3, 5].map((k) => parseInt(outline.slice(k, k + 2), 16))
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const i = y * w + x
        if (solid[i]) continue
        if ((x && solid[i - 1]) || (x < w - 1 && solid[i + 1]) || (y && solid[i - w]) || (y < h - 1 && solid[i + w])) d.set([r, gg, b, 255], i * 4)
      }
    }
  }
  g.putImageData(im, 0, 0)
  return c
}

const dot = (g, c, x, y, r, ry = r) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, r, ry, 0, 0, 7); g.fill() }
const box = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h) }
const poly = (g, c, ...p) => { g.fillStyle = c; g.beginPath(); p.forEach(([x, y]) => g.lineTo(x, y)); g.fill() }
const DRAW = {
  mushroom(g) { box(g, '#fff0d0', 9, 12, 7, 8); dot(g, '#ff5a5a', 12.5, 10, 9, 7); box(g, '#ff5a5a', 4, 10, 17, 3); dot(g, '#fff', 9, 7, 2.2); dot(g, '#fff', 16, 9, 2); box(g, INK, 10, 15, 1, 2); box(g, INK, 14, 15, 1, 2) },
  beetle(g) { dot(g, '#7a3ad0', 12.5, 14, 8, 7); dot(g, '#b05aff', 11, 12, 5, 4); box(g, INK, 12, 9, 1, 12); dot(g, '#3a2060', 12.5, 6, 4, 3); box(g, '#ffe04a', 9, 5, 2, 2); box(g, '#ffe04a', 14, 5, 2, 2) },
  peel(g) { poly(g, '#ffe04a', [12, 3], [15, 9], [22, 18], [19, 21], [13, 14], [6, 21], [3, 18], [10, 9]); poly(g, '#fff6b0', [12, 5], [13, 12], [8, 17]); box(g, '#8a5a2a', 11, 2, 3, 3) },
  bubble(g) { dot(g, '#3a9ae0', 12.5, 12.5, 9.5); dot(g, '#8af0ff', 12.5, 12.5, 7.5); dot(g, '#c8fbff', 13.5, 14, 5.5); box(g, '#fff', 7, 7, 4, 2); box(g, '#fff', 7, 7, 2, 4) },
  star(g) { const p = []; for (let i = 0; i < 10; i += 1) { const r = i % 2 ? 4.4 : 10.5; const a = (i / 10) * Math.PI * 2 - Math.PI / 2; p.push([12.5 + Math.cos(a) * r, 13 + Math.sin(a) * r]) } poly(g, '#ffd83a', ...p); box(g, '#fff6b0', 10, 7, 3, 4); box(g, INK, 10, 12, 1, 3); box(g, INK, 14, 12, 1, 3) },
  pollen(g) { for (let i = 0; i < 6; i += 1) { const a = (i / 6) * 6.283; dot(g, '#ff9a3a', 12.5 + Math.cos(a) * 6, 12.5 + Math.sin(a) * 6, 4) } dot(g, '#ffe27a', 12.5, 12.5, 5); box(g, '#c8641e', 11, 11, 1, 1); box(g, '#c8641e', 14, 13, 1, 1) },
  silk(g) { dot(g, '#a08bc0', 10, 15, 7); dot(g, '#f4fbff', 10, 14, 6); for (const y of [11, 14, 17]) box(g, '#c0b0e0', 5, y, 10, 1); g.strokeStyle = '#f4fbff'; g.lineWidth = 2; g.beginPath(); g.moveTo(13, 9); g.lineTo(21, 3); g.lineTo(22, 8); g.stroke() },
  swap(g) { poly(g, '#ff5a5a', [3, 9], [9, 3], [9, 7], [20, 7], [20, 11], [9, 11], [9, 15]); poly(g, '#4aa8ff', [22, 17], [16, 11], [16, 15], [5, 15], [5, 19], [16, 19], [16, 23]) }
}
const icons = new Map()
export function icon(name) {
  if (!icons.has(name)) icons.set(name, crisp(pixels(25, 25, (g) => DRAW[name](g))))
  return icons.get(name)
}

// 觸控按鍵用的圖示網址
const urls = new Map()
export function iconUrl(name) {
  if (!urls.has(name)) urls.set(name, icon(name).toDataURL())
  return urls.get(name)
}

// 文字以兩倍解析度繪製並加深色描邊，中文在小視窗也看得清楚；回傳的 w、h 是 HUD 的邏輯尺寸
export const TEXT_SCALE = 2
const words = new Map()
export function word(text, color = '#fff4e0', size = 14) {
  const key = `${text}|${color}|${size}`
  if (!words.has(key)) {
    if (words.size > 400) words.clear()
    const px = size * TEXT_SCALE
    const pad = 4
    const font = `900 ${px}px "Arial Black", "Noto Sans TC", "Microsoft JhengHei", sans-serif`
    const probe = pixels(1, 1, () => {}).getContext('2d')
    probe.font = font
    const w = Math.ceil(probe.measureText(text).width) + pad * 2
    const h = Math.ceil(px * 1.4) + pad
    const c = pixels(w, h, (g) => {
      Object.assign(g, { font, textBaseline: 'middle', lineJoin: 'round', lineWidth: 5, strokeStyle: INK, fillStyle: color })
      g.strokeText(text, pad, px * 0.72 + pad / 2)
      g.fillText(text, pad, px * 0.72 + pad / 2)
    })
    words.set(key, { c, w: w / TEXT_SCALE, h: h / TEXT_SCALE })
  }
  return words.get(key)
}
