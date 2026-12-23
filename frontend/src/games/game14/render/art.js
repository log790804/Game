// 泡泡、石頭、道具標記與小圖示：執行時畫成像素圖集（含球面法線）。
// 小龍、砲台、石框與搗蛋球是 Blender 算好的圖，產生方式見 art/pixel/g14_*.py。
// 影格：b0~b4 泡泡、b5 彩虹泡泡、stone 石頭、mini 小石頭、dot 輔助點、bolt/bomb/ink/ice 道具標記、splat 墨漬、frost 冰塊、frame 底板
export const COLORS = [
  { hex: '#ff4562', ramp: ['#fff0f0', '#ff97a4', '#ff4562', '#a01c50'] },
  { hex: '#ffc21a', ramp: ['#fffbe0', '#ffe676', '#ffb81a', '#b8601e'] },
  { hex: '#2f9bff', ramp: ['#f0fcff', '#86d8ff', '#2f9bff', '#2646b8'] },
  { hex: '#3ed65c', ramp: ['#f2ffe0', '#a4f58a', '#3ed65c', '#18806a'] },
  { hex: '#b455ff', ramp: ['#fdf0ff', '#dfa8ff', '#b455ff', '#5a2aa8'] },
  { hex: '#fff0c0', ramp: ['#ffffff', '#fff3a0', '#ff9be0', '#7a5cff'] } // 彩虹
]
export const STONE_RAMP = ['#e8e4f4', '#aaa4c4', '#767094', '#454062']
const INK = [18, 10, 36]

// 每種顏色都有自己的圖案，不靠顏色也分得出來
const MARKS = {
  b0: ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'],
  b1: ['...#...', '..###..', '#######', '.#####.', '.##.##.', '#.....#'],
  b2: ['...#...', '..###..', '.#####.', '#######', '#######', '.#####.'],
  b3: ['..###..', '..###..', '#######', '#######', '..###..', '..###..'],
  b4: ['...#...', '..###..', '.#####.', '#######', '.#####.', '..###..', '...#...'],
  b5: ['.....#.....', '....###....', '....###....', '###########', '.#########.', '..#######..', '..#######..', '.####.####.', '.##.....##.'],
  bolt: ['.....##..', '....##...', '...##....', '..######.', '....##...', '...##....', '..##.....', '..#......'],
  bomb: ['......#.#', '.....#.#.', '..####...', '.######..', '########.', '########.', '.######..', '..####...'],
  ink: ['....#....', '...###...', '..#####..', '.#######.', '.#######.', '.#######.', '..#####..'],
  ice: ['....#....', '.#..#..#.', '..#.#.#..', '...###...', '#########', '...###...', '..#.#.#..', '.#..#..#.', '....#....']
}
const MARK_COLOR = { bolt: [255, 240, 120], bomb: [255, 150, 70], ink: [70, 40, 120], ice: [150, 240, 255] }

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const bayer = (x, y) => [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5][(y & 3) * 4 + (x & 3)] / 16 - 0.47

export function createAtlas(stage) {
  const { THREE } = stage
  const W = 512
  const H = 512
  const color = new Uint8ClampedArray(W * H * 4)
  const normal = new Uint8ClampedArray(W * H * 4).fill(255)
  for (let i = 0; i < W * H; i += 1) { normal[i * 4] = 128; normal[i * 4 + 1] = 128 }
  const anims = {}
  let cx = 0
  let cy = 0
  let line = 0
  // fn(x, y) 以左上為原點，回傳 [r, g, b, 法線 x, 法線 y] 或 null
  function add(name, w, h, fn, pivot = h / 2) {
    if (cx + w > W) { cx = 0; cy += line + 1; line = 0 }
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const p = fn(x, y)
        if (!p) continue
        const o = ((cy + y) * W + cx + x) * 4
        color.set([p[0], p[1], p[2], 255], o)
        normal.set([128 + (p[3] ?? 0) * 127, 128 + (p[4] ?? 0) * 127, 255 * Math.sqrt(Math.max(0, 1 - (p[3] ?? 0) ** 2 - (p[4] ?? 0) ** 2)), 255], o)
      }
    }
    anims[name] = [[cx, cy, w, h, -w / 2, pivot]]
    cx += w + 1
    line = Math.max(line, h)
  }
  const mark = (list, x, y, size, scale = 1) => {
    const w = list[0].length * scale
    const h = list.length * scale
    return list[Math.floor((y - Math.floor((size - h) / 2)) / scale)]?.[Math.floor((x - Math.floor((size - w) / 2)) / scale)] === '#'
  }
  const ball = (size, ramp, decor) => {
    const tones = ramp.map(hex)
    const rad = size / 2
    return (x, y) => {
      const u = (x + 0.5 - rad) / rad
      const v = (y + 0.5 - rad) / rad
      const d = Math.hypot(u, v)
      if (d > 1) return null
      if (d > 1 - 1.3 / rad) return [...INK, u * 0.7, -v * 0.7]
      const n = [u * 0.8, -v * 0.8]
      const own = decor?.(x, y, u, v)
      if (own) return [...own, ...n]
      // 左上高光、右下反光
      if (Math.hypot(u + 0.42, v + 0.46) < 0.2) return [...tones[0], ...n]
      const lit = 0.62 - (u * 0.45 + v * 0.62) * 0.62 - d * d * 0.22 + (d > 0.72 && u + v > 0.5 ? 0.3 : 0)
      return [...tones[lit + bayer(x, y) * 0.16 > 0.72 ? 1 : lit + bayer(x, y) * 0.16 > 0.24 ? 2 : 3], ...n]
    }
  }
  // 彩虹泡泡：五種顏色繞著中心排開
  const rainbow = (x, y) => {
    const turn = (Math.atan2(y - 13.5, x - 13.5) / (Math.PI * 2) + 1.35) % 1
    return hex(COLORS[[0, 1, 3, 2, 4][Math.floor(turn * 5)]].ramp[x + y < 22 ? 1 : 2])
  }
  COLORS.forEach((c, i) => {
    const top = hex(c.ramp[0])
    const low = hex(c.ramp[3])
    add(`b${i}`, 28, 28, ball(28, c.ramp, (x, y) => (mark(MARKS[`b${i}`], x, y, 28) ? (y < 14 ? top : hex(c.ramp[1])) : mark(MARKS[`b${i}`], x - 1, y - 1, 28) ? low : i === 5 ? rainbow(x, y) : null)))
  })
  const crack = (x, y) => (Math.abs(x - 14 - Math.sin(y * 0.9) * 2.4) < 0.8 && y > 8 && y < 23) || (y > 13 && y < 20 && Math.abs(x - y - 1) < 0.8)
  add('stone', 28, 28, ball(28, STONE_RAMP, (x, y) => (crack(x, y) ? hex(STONE_RAMP[3]) : null)))
  add('mini', 14, 14, ball(14, STONE_RAMP))
  for (const k of ['bolt', 'bomb', 'ink', 'ice']) {
    add(k, 20, 20, (x, y) => {
      const d = Math.hypot(x - 9.5, y - 9.5)
      if (d > 10) return null
      if (d > 8.8) return INK
      return mark(MARKS[k], x, y, 20) ? MARK_COLOR[k] : k === 'ink' ? [235, 220, 255] : [48, 26, 84]
    })
  }
  add('dot', 4, 4, () => [255, 255, 255])
  add('splat', 60, 60, (x, y) => {
    const a = Math.atan2(y - 30, x - 30)
    const r = 17 + Math.sin(a * 5) * 5 + Math.sin(a * 9 + 1) * 4
    const d = Math.hypot(x - 30, y - 30)
    return d > r ? null : Math.hypot(x - 24, y - 23) < 4 ? [120, 90, 190] : d > r - 2 ? [60, 34, 110] : [28, 14, 58]
  })
  add('frost', 64, 58, (x, y) => {
    const e = Math.min(x, y, 63 - x, 57 - y) + (Math.min(x, 63 - x) + Math.min(y, 57 - y) < 12 ? -6 : 0)
    if (e < 0) return null
    if (e < 2) return [230, 252, 255]
    if ((x + y) % 23 < 3) return [240, 255, 255]
    return (x + y) % 2 ? null : [120, 206, 250]
  })
  // 場地內側的深色底板；石框是另一張圖
  add('frame', 226, 400, (x, y) => {
    const g = 1 - y / 400
    // 很淡的石磚：上緣與左緣微亮，縫隙微暗；少數磚面刻有菱形符文
    const row = Math.floor(y / 26)
    const bx = x + (row % 2) * 28
    const u = bx % 56
    const v = y % 26
    const id = Math.floor(bx / 56) * 7 + row * 5
    const rune = id % 11 === 3 && Math.abs(Math.abs(u - 28) + Math.abs(v - 13) - 6) < 1
    const n = bayer(x, y) * 5 + (u === 0 || v === 0 ? -7 : u === 1 || v === 1 ? 6 : 0) + (id % 3) * 2 + (rune ? 16 : 0)
    return [22 + g * 14 + n, 16 + g * 12 + n, 48 + g * 34 + n]
  }, 0)

  const tex = (data) => {
    const c = document.createElement('canvas')
    c.width = W
    c.height = H
    c.getContext('2d').putImageData(new ImageData(data, W, H), 0, 0)
    return stage.prepare(new THREE.CanvasTexture(c))
  }
  return { map: tex(color), normal: tex(normal), w: W, h: H, anims }
}
