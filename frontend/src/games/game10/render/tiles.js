// 方塊、圖示與數字的像素圖，由程式逐點畫出。
export const CELL = 16
// 每種方塊四階色：亮邊、主色、暗面、描邊
export const COLORS = {
  I: ['#c8fbff', '#35c8e8', '#1b7fb0', '#0d3a5c'], O: ['#fff6b8', '#ffc83a', '#c9801e', '#5c3110'], T: ['#f0c8ff', '#b05cf0', '#6f2fb0', '#341458'],
  S: ['#d4ffb0', '#58cf52', '#2a8748', '#0f3d30'], Z: ['#ffc8c0', '#f04a5c', '#a82448', '#4c0f2c'], J: ['#c0d8ff', '#4a7cf4', '#2b48b4', '#131f5c'],
  L: ['#ffdcae', '#ff8a34', '#b8501c', '#541f10'], G: ['#b4aac8', '#7a6e94', '#50466c', '#2a2240']
}
// 每種方塊不同的刻紋，色弱也能分辨
const MARKS = {
  I: ['.##.', '.##.', '.##.', '.##.'], O: ['####', '#..#', '#..#', '####'], T: ['####', '.##.', '.##.', '....'], S: ['..##', '.##.', '##..', '....'],
  Z: ['##..', '.##.', '..##', '....'], J: ['..##', '..##', '#.##', '####'], L: ['##..', '##..', '##.#', '####'], G: ['#..#', '.##.', '.##.', '#..#']
}
const ICONS = {
  quake: ['..#..#..', '.##.##..', '.#..#...', '########', '..#..#..', '.##...#.', '.#....##', '#......#'],
  fog: ['...###..', '..#####.', '.#######', '########', '........', '.######.', '........', '..#####.'],
  mirror: ['..#..#..', '.##..##.', '###..###', '########', '########', '###..###', '.##..##.', '..#..#..'],
  heavy: ['...##...', '...##...', '...##...', '########', '.######.', '..####..', '...##...', '########'],
  junk: ['.##.....', '..##....', '...##...', '........', '....##..', '...##...', '..##....', '........']
}
export const SKILL_COLOR = { quake: '#ffb04a', fog: '#b8c4e8', mirror: '#d08cff', heavy: '#ff6a5a', junk: '#7ae08a' }
const DIGITS = ['###|#.#|#.#|#.#|###', '.#.|##.|.#.|.#.|###', '###|..#|###|#..|###', '###|..#|.##|..#|###', '#.#|#.#|###|..#|..#', '###|#..|###|..#|###', '###|#..|###|#.#|###', '###|..#|.#.|.#.|.#.', '###|#.#|###|#.#|###', '###|#.#|###|..#|###'].map((d) => d.split('|'))

const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')] }
const dots = (x, rows, px, py, s = 1) => rows.forEach((r, j) => [...r].forEach((k, i) => { if (k === '#') x.fillRect(px + i * s, py + j * s, s, s) }))

export function createTiles() {
  const block = (type, n) => {
    const [c, x] = sheet(n, n)
    const [hi, mid, low, ink] = COLORS[type]
    const box = (k, a, b, w, h) => { x.fillStyle = k; x.fillRect(a, b, w, h) }
    box(ink, 0, 0, n, n)
    box(mid, 1, 1, n - 2, n - 2)
    if (n < 12) { box(hi, 1, 1, n - 2, 1); box(hi, 1, 1, 1, n - 2); box(low, 1, n - 3, n - 2, 2); return c }
    box(hi, 1, 1, n - 2, 2); box(hi, 1, 1, 2, n - 2)
    box(low, 1, n - 3, n - 2, 2); box(low, n - 3, 2, 2, n - 3)
    box(mid, 1, n - 3, 1, 1); box(mid, n - 2, 1, 1, 1)
    x.fillStyle = low; dots(x, MARKS[type], 6, 6 + 1)
    x.fillStyle = hi; dots(x, MARKS[type], 6, 6)
    box('#ffffff', 3, 3, 2, 1); box('#ffffff', 3, 4, 1, 1)
    return c
  }
  const make = (n) => Object.fromEntries(Object.keys(COLORS).map((t) => [t, block(t, n)]))
  // 硬邊像素字，畫一次後重複使用
  const words = new Map()
  const word = (str, size, color) => {
    const key = `${str}|${size}|${color}`
    if (words.has(key)) return words.get(key)
    const [c, x] = sheet(size * str.length + 6, size + 6)
    const font = `900 ${size}px "Noto Sans TC","Microsoft JhengHei","PingFang TC",sans-serif`
    x.font = font
    c.width = Math.ceil(x.measureText(str).width) + 4
    x.font = font
    x.textBaseline = 'middle'
    x.fillStyle = color
    x.fillText(str, 2, c.height / 2 + 1)
    const img = x.getImageData(0, 0, c.width, c.height)
    for (let i = 3; i < img.data.length; i += 4) img.data[i] = img.data[i] > 110 ? 255 : 0
    x.putImageData(img, 0, 0)
    words.set(key, c)
    return c
  }
  return {
    word,
    big: make(CELL), small: make(9),
    icon(x, name, px, py, s, color) { x.fillStyle = '#120a24'; dots(x, ICONS[name], px + s, py + s, s); x.fillStyle = color; dots(x, ICONS[name], px, py, s) },
    number(x, n, cx, py, s, color) {
      const str = String(n)
      let px = Math.round(cx - (str.length * 4 - 1) * s / 2)
      for (const d of str) { x.fillStyle = '#120a24'; x.fillRect(px - 1, py - 1, 3 * s + 2, 5 * s + 2); px += 4 * s }
      px -= str.length * 4 * s
      for (const d of str) { x.fillStyle = color; dots(x, DIGITS[+d], px, py, s); px += 4 * s }
    }
  }
}
export { sheet }
