// 兩位主角的造型圖。座標單位為設計單位（200 = 1 公尺），面向右方，y 向下。
import { cel, locks, mixHex, rgba, stroke } from './paint'

const SKIN = { fill: ['#fff0e0', '#ffdcc2'], line: '#a0584a', shade: '#f6b99a' }
const GOLD = { fill: ['#ffeea0', '#ffc23c', '#e88a1e'], line: '#8a4a12' }

export const LOOKS = [
  {
    hair: { top: '#ffb3c8', mid: '#ff7ea3', low: '#e2487d', line: '#7d1f4b', glow: '#ffe3ea' },
    eye: ['#7a1f52', '#e0447f', '#ffb0c4'],
    cloth: { a: ['#ffffff', '#ffeef0'], shade: '#e9b9cb', trim: '#ff6f95', trimDark: '#c93a6c', line: '#8a3357' },
    dark: ['#8a4a63', '#6a3350'], darkLine: '#4a1f38',
    cape: ['#ff8fae', '#d93f74'], capeLine: '#7d1f4b',
    boot: ['#b9674a', '#8a4433'], bootLine: '#54261f',
    glow: '#ff86ac'
  },
  {
    hair: { top: '#8fd4ff', mid: '#4a9df5', low: '#2a5fd0', line: '#17306f', glow: '#e0f5ff' },
    eye: ['#152c6b', '#2f7fe0', '#9fe0ff'],
    cloth: { a: ['#4a72d8', '#2f4fae'], shade: '#233a86', trim: '#ffd35a', trimDark: '#d08a1e', line: '#152453' },
    dark: ['#f7f3ea', '#d9cfc4'], darkLine: '#5a4c58',
    cape: ['#58c4ff', '#2a6ad8'], capeLine: '#17306f',
    boot: ['#6b5a7d', '#453a5c'], bootLine: '#251d38',
    glow: '#6cc4ff'
  }
]

// ---- 頭 ----
const FACE = 'M -60 -14 C -63 22 -44 52 -6 58 C 30 61 58 40 61 6 C 64 -44 34 -70 -2 -70 C -42 -70 -58 -46 -60 -14 Z'
export function drawHead(x) {
  // 耳朵
  cel(x, 'M -46 -2 C -66 -12 -76 6 -64 20 C -58 28 -48 26 -42 20 Z', { ...SKIN, y: [-10, 30], lw: 3.5, dark: [['M -48 4 C -60 0 -64 10 -56 18 C -50 20 -46 16 -46 12 Z', SKIN.shade]] })
  cel(x, FACE, { ...SKIN, y: [-40, 60], lw: 4, dark: [
    // 瀏海在額頭上的影子、下巴與後臉暗部
    ['M -80 -80 L 80 -80 L 80 -26 C 40 -14 -10 -16 -40 0 L -80 20 Z', 'rgba(240,160,130,.55)'],
    ['M -64 -10 C -60 40 -30 62 6 62 C -20 48 -40 30 -44 -10 Z', 'rgba(240,160,130,.6)']
  ] })
  const blush = (cx, cy, r) => {
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, r)
    g.addColorStop(0, 'rgba(255,110,120,.6)')
    g.addColorStop(1, 'rgba(255,110,120,0)')
    x.fillStyle = g
    x.fillRect(cx - r, cy - r, r * 2, r * 2)
  }
  blush(-16, 32, 17)
  blush(50, 30, 13)
}

const LASH = '#3a1a2c'
function openEye(x, look, cx, cy, w, h, { angry = false, wide = false } = {}) {
  x.save()
  x.translate(cx, cy)
  if (wide) h *= 1.12
  const p = new Path2D(`M ${-w} ${-h * 0.25} C ${-w} ${-h * 1.05} ${w} ${-h * 1.05} ${w} ${-h * 0.2} C ${w} ${h * 0.7} ${w * 0.55} ${h} 0 ${h} C ${-w * 0.6} ${h} ${-w} ${h * 0.6} ${-w} ${-h * 0.25} Z`)
  x.fillStyle = '#fff'
  x.fill(p)
  x.save()
  x.clip(p)
  const g = x.createLinearGradient(0, -h * 0.8, 0, h)
  g.addColorStop(0, look.eye[0])
  g.addColorStop(0.45, look.eye[1])
  g.addColorStop(1, look.eye[2])
  x.fillStyle = g
  x.beginPath()
  x.ellipse(w * 0.14, 0, w * (wide ? 0.62 : 0.82), h * (wide ? 0.72 : 0.96), 0, 0, 7)
  x.fill()
  x.fillStyle = look.eye[0]
  x.beginPath()
  x.ellipse(w * 0.18, -h * 0.05, w * 0.36, h * 0.44, 0, 0, 7)
  x.fill()
  x.fillStyle = 'rgba(40,10,40,.3)'
  x.fillRect(-w, -h, w * 2, h * 0.5)
  x.restore()
  x.fillStyle = '#fff'
  x.beginPath()
  x.ellipse(-w * 0.24, -h * 0.38, w * 0.34, h * 0.24, -0.3, 0, 7)
  x.ellipse(w * 0.44, h * 0.42, w * 0.17, h * 0.12, 0, 0, 7)
  x.fill()
  // 上睫毛
  const up = angry ? h * 0.34 : 0
  x.fillStyle = LASH
  x.fill(new Path2D(`M ${-w * 1.42} ${-h * 0.22 - up * 0.7} C ${-w * 1.1} ${-h * 1.2} ${w * 1.05} ${-h * 1.24 + up} ${w * 1.2} ${-h * 0.2 + up} C ${w * 0.9} ${-h * 0.72 + up} ${-w * 0.7} ${-h * 0.78} ${-w * 0.95} ${-h * 0.24} Z`))
  stroke(x, `M ${-w * 0.55} ${h * 0.98} Q 0 ${h * 1.12} ${w * 0.55} ${h * 0.96}`, rgba(LASH, 0.5), 2)
  x.restore()
}
const brow = (x, look, a, b, t = 5) => stroke(x, `M ${a[0]} ${a[1]} Q ${(a[0] + b[0]) / 2} ${Math.min(a[1], b[1]) - 3} ${b[0]} ${b[1]}`, look.hair.line, t)

// 表情：每一種都是獨立圖層，切換時只改顯示
export const FACES = {
  idle(x, l) {
    openEye(x, l, 1, 6, 12.5, 21)
    openEye(x, l, 42, 6, 10.5, 20.5)
    stroke(x, 'M 18 35 Q 23 39 29 35', '#a5413f', 3.2)
  },
  blink(x) {
    stroke(x, 'M -11 9 Q 1 17 13 9', LASH, 4.5)
    stroke(x, 'M 32 9 Q 41 16 50 9', LASH, 4.5)
    stroke(x, 'M 18 35 Q 23 39 29 35', '#a5413f', 3.2)
  },
  fight(x, l) {
    openEye(x, l, 1, 8, 12.5, 18, { angry: true })
    openEye(x, l, 42, 8, 10.5, 17.5, { angry: true })
    brow(x, l, [-12, -20], [14, -11])
    brow(x, l, [54, -20], [32, -11])
    cel(x, 'M 14 32 Q 24 27 33 32 Q 32 46 23 46 Q 14 45 14 32 Z', { fill: '#8f2438', line: '#6b1a2c', lw: 1.6, light: [['M 14 38 Q 24 34 34 38 L 34 50 L 14 50 Z', '#ff8b8b']] })
  },
  charge(x, l) {
    openEye(x, l, 2, 6, 10.5, 15, { angry: true })
    openEye(x, l, 41, 6, 9, 14.5, { angry: true })
    brow(x, l, [-12, -19], [14, -9], 6)
    brow(x, l, [54, -19], [32, -9], 6)
    cel(x, 'M 12 33 Q 24 30 35 33 L 34 41 Q 24 43 13 41 Z', { fill: '#fff', line: '#7a2a35', lw: 2 })
    stroke(x, 'M 20 32 L 20 42 M 27 32 L 27 42', '#c98f8f', 1.6)
  },
  hurt(x, l) {
    stroke(x, 'M -12 -4 L 9 7 L -12 17', LASH, 5.5)
    stroke(x, 'M 54 -4 L 34 7 L 54 17', LASH, 5.5)
    brow(x, l, [-14, -14], [10, -20], 4)
    cel(x, 'M 12 34 Q 23 24 35 33 Q 36 50 24 50 Q 12 50 12 34 Z', { fill: '#7c1c30', line: '#5e1426', lw: 1.8, light: [['M 12 43 Q 24 37 36 43 L 36 52 L 12 52 Z', '#ff8b8b']] })
    cel(x, 'M -20 14 C -28 26 -26 32 -20 32 C -14 32 -13 25 -20 14 Z', { fill: ['#e8fbff', '#8fd6ff'], y: [14, 32], line: '#4a90c8', lw: 1.6 })
  },
  dizzy(x) {
    for (const [cx, r] of [[1, 13], [42, 11.5]]) {
      let d = ''
      for (let a = 0; a < 15; a += 0.4) d += `${a ? 'L' : 'M'} ${cx + Math.cos(a) * (r * a) / 15} ${6 + Math.sin(a) * (r * a) / 15} `
      stroke(x, d, LASH, 3.4)
    }
    stroke(x, 'M 10 40 Q 15 33 20 39 T 30 39 T 38 38', '#7a2a35', 3.6)
  },
  happy(x) {
    stroke(x, 'M -12 10 Q 1 -11 14 10', LASH, 5)
    stroke(x, 'M 31 10 Q 41 -9 52 10', LASH, 5)
    cel(x, 'M 9 28 Q 24 33 38 27 Q 37 50 23 50 Q 10 49 9 28 Z', { fill: '#8f2438', line: '#6b1a2c', lw: 1.8, light: [['M 9 40 Q 24 34 40 40 L 40 54 L 9 54 Z', '#ff8b8b'], ['M 8 26 Q 24 34 40 25 L 39 32 Q 24 37 9 33 Z', '#fff']] })
  }
}

function strands(x, look, list) {
  for (const d of list) stroke(x, d, rgba(look.hair.line, 0.42), 2.6)
}
function shine(x, d, look) {
  x.fillStyle = rgba(look.hair.glow, 0.85)
  x.fill(new Path2D(d))
}

export function drawBackHair(x, id) {
  const l = LOOKS[id]
  const h = l.hair
  if (id === 0) {
    // 長髮往身後飄，分成大髮束
    const d = `M 34 -76 C -20 -108 -88 -80 -92 -10 ${locks([[-92, -10], [-128, 40], [-96, 36], [-132, 92], [-88, 74], [-104, 128], [-62, 92], [-58, 138], [-34, 88], [-14, 112], [-8, 60]], 0.16)} L 40 20 Z`
    cel(x, d, { fill: [h.mid, h.low, mixHex(h.low, h.line, 0.35)], y: [-80, 130], line: h.line, lw: 4.5 })
    strands(x, l, ['M -78 -10 Q -84 40 -108 76', 'M -62 10 Q -64 60 -84 104', 'M -42 20 Q -42 80 -52 118', 'M -88 -4 Q -96 20 -112 34'])
    x.fillStyle = rgba(h.top, 0.55)
    x.fill(new Path2D('M -84 2 Q -92 40 -118 78 Q -92 52 -78 22 Z'))
    x.fill(new Path2D('M -60 22 Q -62 70 -58 120 Q -50 80 -48 30 Z'))
  } else {
    const d = `M 40 -70 C 0 -100 -60 -90 -74 -50 ${locks([[-74, -50], [-120, -62], [-84, -22], [-128, -6], [-84, 6], [-112, 40], [-70, 30], [-78, 66], [-44, 48], [-30, 72], [-10, 50]], 0.12)} L 40 20 Z`
    cel(x, d, { fill: [h.mid, h.low, mixHex(h.low, h.line, 0.4)], y: [-80, 70], line: h.line, lw: 4.5 })
    strands(x, l, ['M -60 -30 Q -90 -36 -108 -56', 'M -64 -8 Q -92 -8 -116 -6', 'M -60 14 Q -80 24 -102 36'])
  }
}

export function drawFrontHair(x, id) {
  const l = LOOKS[id]
  const h = l.hair
  const style = { fill: [h.top, h.mid, h.mid, h.low], y: [-96, 40], line: h.line, lw: 4.5 }
  if (id === 0) {
    // 呆毛
    cel(x, 'M -14 -84 C -30 -120 6 -136 26 -118 C 6 -120 -2 -106 6 -84 Z', { ...style, lw: 4 })
    const d = `M -66 40 C -92 -20 -78 -96 -4 -98 C 50 -98 76 -56 70 6 ${locks([[70, 6], [62, 30], [57, -24], [46, -14], [36, -38], [21, -12], [8, -40], [-10, -6], [-22, -34], [-32, 14], [-42, -14], [-46, 62], [-66, 40]], 0.06)} Z`
    cel(x, d, { ...style, dark: [
      ['M 60 -40 Q 74 0 62 30 L 80 30 L 80 -50 Z', rgba(h.low, 0.7)],
      ['M -84 -30 Q -72 20 -46 62 L -90 70 Z', rgba(h.low, 0.6)]
    ] })
    strands(x, l, ['M -6 -90 Q 26 -70 36 -30', 'M -14 -90 Q 0 -66 8 -34', 'M -22 -88 Q -26 -60 -22 -30', 'M -34 -84 Q -52 -56 -42 -14', 'M 8 -90 Q 52 -72 56 -14'])
    shine(x, 'M -62 -44 Q -50 -58 -42 -50 L -38 -62 Q -22 -70 -16 -56 L -8 -68 Q 8 -72 12 -56 L 20 -66 Q 38 -64 44 -44 Q 30 -54 22 -48 L 12 -44 Q 2 -58 -8 -50 L -16 -44 Q -28 -54 -38 -44 L -46 -36 Q -54 -44 -62 -30 Z', l)
    // 蝴蝶結
    x.save()
    x.translate(-40, -80)
    x.rotate(-0.55)
    const bow = { fill: ['#fff6da', '#ffd35a'], y: [-24, 24], line: '#94501a', lw: 3.5 }
    cel(x, 'M 0 0 C -18 -34 -52 -34 -46 -6 C -44 20 -20 18 0 0 Z', { ...bow, dark: [['M 0 0 Q -20 -4 -30 -14 L -26 14 Z', 'rgba(232,138,30,.45)']] })
    cel(x, 'M 0 0 C 14 -34 46 -36 44 -8 C 42 18 20 18 0 0 Z', { ...bow, dark: [['M 0 0 Q 18 -4 28 -14 L 24 14 Z', 'rgba(232,138,30,.45)']] })
    cel(x, 'M -9 -9 Q 0 -14 9 -9 Q 13 0 9 9 Q 0 13 -9 9 Q -13 0 -9 -9 Z', { fill: ['#ff9db9', '#ff5f8c'], y: [-10, 10], line: '#8a2a50', lw: 3 })
    x.restore()
  } else {
    const d = `M -60 26 C -84 -10 -84 -50 -62 -74 ${locks([[-62, -74], [-70, -112], [-34, -92], [-22, -132], [4, -98], [32, -128], [40, -88], [78, -96], [66, -52]], -0.1)} C 78 -30 74 -6 68 10 ${locks([[68, 10], [60, 22], [55, -26], [42, -12], [28, -36], [16, -12], [2, -38], [-14, -4], [-26, -30], [-38, 16], [-46, -8], [-52, 44], [-60, 26]], 0.05)} Z`
    cel(x, d, { ...style, y: [-125, 40], dark: [['M 58 -50 Q 72 -10 60 22 L 86 20 L 86 -60 Z', rgba(h.low, 0.7)], ['M -84 -40 Q -70 10 -52 44 L -90 50 Z', rgba(h.low, 0.6)]] })
    strands(x, l, ['M -10 -84 Q 20 -66 28 -30', 'M -16 -84 Q -8 -60 2 -32', 'M -26 -82 Q -32 -56 -26 -26', 'M 4 -86 Q 46 -72 54 -18', 'M -20 -86 Q -24 -108 -22 -126', 'M 14 -88 Q 26 -104 30 -122'])
    shine(x, 'M -66 -36 Q -54 -54 -44 -44 L -38 -56 Q -22 -62 -16 -48 L -8 -60 Q 8 -64 14 -48 L 24 -58 Q 42 -56 50 -34 Q 34 -46 24 -40 L 14 -36 Q 4 -50 -8 -42 L -16 -36 Q -28 -46 -38 -36 L -46 -28 Q -56 -36 -66 -22 Z', l)
    // 護目鏡
    stroke(x, 'M -76 -52 Q -10 -82 70 -56', '#3a2436', 17)
    stroke(x, 'M -76 -52 Q -10 -82 70 -56', '#9a6a4a', 10)
    for (const [cx, cy, r] of [[-2, -69, 21], [42, -66, 19]]) {
      const o = (k) => `M ${cx - r * k} ${cy} a ${r * k} ${r * k * 0.9} 0 1 0 ${r * 2 * k} 0 a ${r * k} ${r * k * 0.9} 0 1 0 ${-r * 2 * k} 0 Z`
      cel(x, o(1), { ...GOLD, y: [cy - r, cy + r], lw: 3.5 })
      cel(x, o(0.7), { fill: ['#7a3a10', '#ff9a3c', '#ffe08a'], y: [cy - r, cy + r], line: '#8a4a12', lw: 1.5, light: [[`M ${cx - r * 0.5} ${cy - 2} Q ${cx - r * 0.3} ${cy - r * 0.6} ${cx + r * 0.2} ${cy - r * 0.55} L ${cx - r * 0.1} ${cy - 1} Z`, 'rgba(255,255,255,.85)']] })
    }
  }
}

// ---- 身體 ----  原點在腰部中央
export function drawTorso(x, id) {
  const l = LOOKS[id]
  const c = l.cloth
  if (id === 0) {
    // 短裙洋裝
    cel(x, 'M -26 -6 C -40 14 -52 34 -56 44 Q -44 54 -34 47 Q -20 58 -6 50 Q 10 58 22 49 Q 36 55 50 44 C 44 28 34 10 25 -6 Z', { fill: ['#ff9db6', '#f0588a'], y: [-6, 54], line: c.line, lw: 4, dark: [['M -30 -4 Q -44 24 -40 60 L -26 60 Q -28 24 -18 -4 Z M 0 -4 Q -4 26 4 60 L 14 60 Q 8 24 8 -4 Z M 26 0 Q 36 24 36 60 L 60 60 L 40 0 Z', rgba('#b52a62', 0.42)]], light: [['M -70 40 Q 0 62 70 38 L 70 60 L -70 62 Z', '#fff']] })
    stroke(x, 'M -54 37 Q 0 53 48 36', '#c93a6c', 2.4)
    cel(x, 'M -26 -44 C -34 -28 -30 -10 -28 2 Q 0 11 27 2 C 30 -14 32 -32 24 -44 Q 0 -52 -26 -44 Z', { fill: c.a, y: [-46, 6], line: c.line, lw: 4, dark: [['M -40 -50 L -14 -50 Q -22 -20 -16 12 L -40 12 Z', rgba(c.shade, 0.8)]] })
    // 胸前荷葉邊與寶石
    cel(x, 'M -18 -46 Q 4 -28 26 -44 Q 30 -30 16 -22 Q 4 -14 -6 -22 Q -20 -28 -18 -46 Z', { fill: ['#ff9db6', '#ff6f95'], y: [-46, -18], line: c.trimDark, lw: 2.5 })
    cel(x, 'M 5 -32 L 13 -23 L 5 -12 L -3 -23 Z', { ...GOLD, y: [-32, -12], lw: 2.5, light: [['M 5 -30 L 9 -23 L 5 -22 L 0 -24 Z', '#fff']] })
    cel(x, 'M -30 -5 Q 0 6 29 -5 L 29 6 Q 0 17 -30 6 Z', { fill: ['#a8603f', '#7a3d2c'], y: [-4, 14], line: '#4c241c', lw: 2.6 })
    cel(x, 'M 1 -2 h 14 v 14 h -14 Z', { ...GOLD, y: [-2, 12], lw: 2.4, light: [['M 5 2 h 6 v 6 h -6 Z', '#a8603f']] })
  } else {
    cel(x, 'M -26 -4 C -34 12 -36 26 -34 34 Q -18 42 0 38 Q 18 42 34 33 C 36 20 32 6 26 -4 Z', { fill: l.dark, y: [-4, 40], line: l.darkLine, lw: 4, dark: [['M -40 -4 L -20 -4 Q -28 20 -18 44 L -44 44 Z M -3 10 Q -5 30 -2 44 L 4 44 L 3 10 Z', 'rgba(120,96,120,.4)']] })
    // 長外套
    cel(x, 'M -28 -45 C -38 -20 -46 20 -56 46 Q -40 56 -22 46 L -14 6 L 14 6 L 26 42 Q 42 46 50 36 C 42 10 36 -22 25 -45 Q 0 -53 -28 -45 Z', { fill: c.a, y: [-46, 50], line: c.line, lw: 4, dark: [['M -60 60 L -34 -50 L -16 -50 Q -28 0 -36 60 Z', rgba(c.shade, 0.75)]] })
    stroke(x, 'M -52 41 Q -38 48 -24 41 L -16 6 M 16 6 L 28 37 Q 40 40 47 33', c.trim, 4.5)
    cel(x, 'M -10 -48 L 6 -20 L 24 -46 Q 6 -52 -10 -48 Z', { fill: ['#fff', '#dfe6f7'], y: [-48, -20], line: c.line, lw: 2.5 })
    cel(x, 'M 6 -36 L 13 -20 L 6 -2 L -1 -20 Z', { fill: ['#ff9a5a', '#e2502e'], y: [-36, -2], line: '#7a2416', lw: 2.4 })
    cel(x, 'M -29 -4 Q 0 6 28 -4 L 28 7 Q 0 17 -29 7 Z', { fill: ['#8a5a3c', '#5e3826'], y: [-4, 14], line: '#38200f', lw: 2.6 })
    cel(x, 'M -1 -1 h 15 v 13 h -15 Z', { ...GOLD, y: [-1, 12], lw: 2.4 })
  }
  // 脖子
}

// 手臂：原點在肩膀，往 +x 伸直，長度 56
export function drawArm(x, id, back) {
  const l = LOOKS[id]
  const c = l.cloth
  cel(x, 'M 14 -9 Q 40 -11 58 -9 L 58 9 Q 40 11 14 10 Z', { ...SKIN, y: [-10, 10], lw: 3.6, dark: [['M 10 3 L 60 3 L 60 14 L 10 14 Z', SKIN.shade]] })
  const sleeve = id === 0
    ? 'M -14 -8 Q -10 -22 8 -20 Q 26 -20 29 -6 Q 31 8 24 15 Q 4 22 -10 12 Q -17 4 -14 -8 Z'
    : 'M -13 -10 Q -4 -18 12 -15 L 40 -15 Q 46 0 40 15 L 8 15 Q -10 14 -14 4 Z'
  cel(x, sleeve, { fill: id === 0 ? c.a : c.a, y: [-20, 16], line: c.line, lw: 3.8, dark: [['M -20 4 L 50 5 L 50 24 L -20 24 Z', rgba(c.shade, 0.75)]] })
  if (id === 0) stroke(x, 'M 25 -14 Q 31 0 24 13', c.trim, 5)
  else stroke(x, 'M 38 -13 Q 42 0 38 13', c.trim, 5)
  if (back) { x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(70,30,90,.26)'; x.fillRect(-60, -60, 160, 120) }
}
// 手：原點在手腕
export function drawHand(x, id, back) {
  const l = LOOKS[id]
  cel(x, 'M -7 -12 Q 10 -18 21 -10 Q 28 0 21 11 Q 8 18 -7 12 Z', { ...SKIN, y: [-14, 14], lw: 3.6, dark: [['M -10 5 Q 10 10 28 4 L 28 20 L -10 20 Z', SKIN.shade]] })
  stroke(x, 'M 14 -3 L 22 -3 M 14 4 L 21 4', rgba(SKIN.line, 0.6), 2)
  cel(x, 'M -13 -13 Q -4 -17 3 -14 L 4 14 Q -4 17 -13 13 Z', { ...(id === 0 ? { fill: l.boot, line: l.bootLine } : { fill: ['#a86f4c', '#74452c'], line: '#3d2113' }), y: [-15, 15], lw: 3.4 })
  stroke(x, 'M -1 -12 L 0 12', '#ffd35a', 3)
  if (back) { x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(70,30,90,.26)'; x.fillRect(-60, -60, 120, 120) }
}
// 腿：原點在髖部，往下 40
export function drawLeg(x, id, back) {
  const l = LOOKS[id]
  if (id === 0) cel(x, 'M -12 -6 L 12 -6 Q 12 22 10 44 L -10 44 Q -13 20 -12 -6 Z', { ...SKIN, y: [-6, 44], lw: 3.6, dark: [['M -14 -8 L -3 -8 L -4 46 L -14 46 Z', SKIN.shade]] })
  else cel(x, 'M -14 -8 L 14 -8 Q 15 20 11 44 L -11 44 Q -15 20 -14 -8 Z', { fill: l.dark, y: [-8, 44], line: l.darkLine, lw: 3.6, dark: [['M -16 -10 L -4 -10 L -4 46 L -16 46 Z', 'rgba(120,96,120,.4)']] })
  if (back) { x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(70,30,90,.28)'; x.fillRect(-60, -60, 120, 160) }
}
// 靴子：原點在腳踝
export function drawBoot(x, id, back) {
  const l = LOOKS[id]
  cel(x, 'M -14 -24 Q 0 -29 13 -24 L 13 -5 Q 34 -3 35 12 Q 35 20 26 20 L -12 20 Q -19 18 -17 6 Z', { fill: l.boot, y: [-26, 20], line: l.bootLine, lw: 3.8, dark: [['M -20 -30 L -5 -30 L -6 8 Q 10 14 40 12 L 40 26 L -20 26 Z', rgba(l.bootLine, 0.4)]], light: [['M 14 -1 Q 26 0 29 6 Q 20 5 14 4 Z', 'rgba(255,255,255,.4)']] })
  cel(x, 'M -17 -30 Q 0 -36 16 -30 L 16 -19 Q 0 -14 -17 -19 Z', { fill: id === 0 ? ['#fff', '#ffe0e6'] : ['#ffe08a', '#e8a030'], y: [-34, -16], line: l.bootLine, lw: 3.2 })
  stroke(x, 'M -13 16 L 30 16', rgba(l.bootLine, 0.7), 3)
  if (back) { x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(60,24,80,.28)'; x.fillRect(-60, -60, 120, 120) }
}

// 圍巾：三節，原點在各節前端，往 -x 延伸 44
export function drawScarf(x, id, i) {
  const l = LOOKS[id]
  const w = 15 - i * 1.5
  cel(x, i === 2 ? `M 6 ${-w} Q -22 ${-w - 6} -50 ${-w - 2} L -38 0 L -54 ${w + 3} Q -22 ${w + 4} 6 ${w} Z` : `M 6 ${-w} Q -22 ${-w - 5} -48 ${-w + 1} L -48 ${w - 1} Q -22 ${w + 5} 6 ${w} Z`, { fill: l.cape, y: [-18, 18], line: l.capeLine, lw: 3.6, dark: [[`M 10 3 Q -20 9 -60 4 L -60 30 L 10 30 Z`, rgba(l.capeLine, 0.3)]] })
  if (i === 2) stroke(x, `M -38 ${-w - 2} L -28 0 L -40 ${w}`, '#ffe08a', 4)
}
export function drawCollar(x, id) {
  const l = LOOKS[id]
  cel(x, 'M -30 -10 Q 0 6 28 -10 Q 36 4 26 13 Q 0 26 -28 13 Q -38 4 -30 -10 Z', { fill: l.cape, y: [-14, 20], line: l.capeLine, lw: 3.8, dark: [['M -40 8 Q 0 26 40 6 L 40 30 L -40 30 Z', rgba(l.capeLine, 0.32)]], light: [['M -24 -4 Q 0 8 24 -5 Q 0 3 -24 -4 Z', 'rgba(255,255,255,.55)']] })
}

// 武器：原點在握把，往 +x 延伸
export function drawWeapon(x, id) {
  if (id === 0) {
    // 薔薇闊劍
    cel(x, 'M 26 -15 L 116 -19 Q 148 -16 168 0 Q 148 16 116 19 L 26 15 Z', { fill: ['#ffffff', '#dfe9ff', '#a9b8ea'], y: [-20, 20], line: '#4b3f7a', lw: 4, dark: [['M 20 1 L 170 1 L 170 30 L 20 30 Z', 'rgba(130,140,215,.5)']], light: [['M 34 -9 L 118 -12 Q 134 -11 146 -5 L 34 -4 Z', 'rgba(255,255,255,.95)']] })
    cel(x, 'M 36 -4 L 122 -4 L 132 0 L 122 4 L 36 4 Z', { fill: ['#ff9dbb', '#ff5f93'], y: [-4, 4], line: '#b03368', lw: 1.8 })
    cel(x, 'M 14 -34 Q 26 -24 30 -10 L 30 10 Q 26 24 14 34 Q 10 20 16 10 L 16 -10 Q 10 -20 14 -34 Z', { ...GOLD, y: [-34, 34], lw: 3.6 })
    cel(x, 'M -26 -6 L 16 -6 L 16 6 L -26 6 Z', { fill: ['#c8577d', '#8c2f55'], y: [-6, 6], line: '#4e1734', lw: 3.4 })
    cel(x, 'M -40 0 a 9 9 0 1 0 18 0 a 9 9 0 1 0 -18 0 Z', { ...GOLD, y: [-9, 9], lw: 3 })
    cel(x, 'M 22 -9 L 32 0 L 22 9 L 12 0 Z', { fill: ['#ffc2d6', '#ff3f7c'], y: [-9, 9], line: '#8a1f4a', lw: 2.4, light: [['M 21 -6 L 25 -1 L 18 0 Z', '#fff']] })
  } else {
    // 星晶法杖
    cel(x, 'M -52 -6 L 96 -7 L 96 7 L -52 6 Z', { fill: ['#c98b58', '#8a5230'], y: [-7, 7], line: '#43230f', lw: 3.6, light: [['M -50 -4 L 96 -5 L 96 -2 L -50 -1 Z', 'rgba(255,230,180,.6)']] })
    cel(x, 'M -60 0 a 9 9 0 1 0 18 0 a 9 9 0 1 0 -18 0 Z', { ...GOLD, y: [-9, 9], lw: 3 })
    cel(x, 'M 88 -10 L 104 -14 C 110 -42 140 -46 164 -30 C 144 -30 128 -22 124 -8 L 124 8 C 128 22 144 30 164 30 C 140 46 110 42 104 14 L 88 10 Z', { ...GOLD, y: [-42, 42], lw: 3.8 })
    const g = x.createRadialGradient(146, 0, 2, 146, 0, 40)
    g.addColorStop(0, 'rgba(150,230,255,.9)')
    g.addColorStop(1, 'rgba(90,180,255,0)')
    x.fillStyle = g
    x.fillRect(100, -44, 90, 88)
    cel(x, 'M 122 0 L 142 -20 L 172 0 L 142 20 Z', { fill: ['#e6fbff', '#6fd0ff', '#2f7ff0'], y: [-20, 20], line: '#1c4a9c', lw: 3.4, light: [['M 128 -1 L 142 -15 L 146 -1 Z', 'rgba(255,255,255,.9)']], dark: [['M 122 1 L 172 1 L 142 22 Z', 'rgba(30,80,200,.35)']] })
  }
}
