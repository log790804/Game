// 接水果的畫面素材：水果、道具、籃子、果汁攤、場景與角色。
// 全部是暫代圖：新畫風定案後，替換 art.js、catcher.js、view.js 即可，不影響規則。
// 座標為像素（與 sim 相同）。
import { cel, stroke } from '@/shared/arcade2d/paint'
import { GROUND, W } from './sim'

export const TEAM = [
  { main: '#ff6f95', dark: '#c93a6c', light: '#ffc6d6', line: '#7d1f4b' },
  { main: '#4a9df5', dark: '#2a5fd0', light: '#bfe4ff', line: '#17306f' }
]
export const JUICE = { apple: '#ff5148', orange: '#ff9d2e', grape: '#a565ee', cherry: '#f0325e', peach: '#ff9f8a', golden: '#ffd23f', magnet: '#c58bff', freeze: '#9fe6ff', shield: '#ffe08a', bomb: '#8d7bc0' }
// 描邊用同色系的深色
const LINE = { apple: '#7a1430', orange: '#8f3d0c', grape: '#43206f', cherry: '#6e0a30', peach: '#a03350', golden: '#8f5210', bomb: '#1c1233', magnet: '#4a2590', freeze: '#1d5f94', shield: '#8f5210' }
let INK = '#5a2a1c'
const dot = (c, x, y, r, ry = r, rot = 0) => { c.beginPath(); c.ellipse(x, y, r, ry, rot, 0, Math.PI * 2) }

/* ---------- 水果與道具：以半徑 50 繪製 ---------- */
function shaded(c, path, [light, base, dark], shine = true) {
  path()
  const g = c.createRadialGradient(-18, -22, 4, 0, 0, 62)
  g.addColorStop(0, light)
  g.addColorStop(0.45, base)
  g.addColorStop(1, dark)
  c.fillStyle = g
  c.fill()
  c.save()
  path()
  c.clip()
  c.fillStyle = 'rgba(255,255,255,0.28)'
  dot(c, 20, 34, 34, 13, -0.6)
  c.fill()
  c.restore()
  path()
  c.lineWidth = 7
  c.strokeStyle = INK
  c.stroke()
  if (!shine) return
  c.fillStyle = 'rgba(255,255,255,0.9)'
  dot(c, -20, -20, 10, 6, -0.7)
  c.fill()
  dot(c, -30, -5, 3.5)
  c.fill()
}
function leaf(c, x, y, len, rot, color = '#5cc95a') {
  c.save()
  const INK = '#1d5a40'
  c.translate(x, y)
  c.rotate(rot)
  c.beginPath()
  c.moveTo(0, 0)
  c.quadraticCurveTo(len * 0.5, -len * 0.55, len, 0)
  c.quadraticCurveTo(len * 0.5, len * 0.4, 0, 0)
  c.fillStyle = color
  c.fill()
  c.lineWidth = 6
  c.strokeStyle = INK
  c.stroke()
  c.restore()
}
function stem(c, x0, y0, x1, y1, w = 7) {
  const INK = '#54261f'
  c.lineCap = 'round'
  for (const [lw, col] of [[w + 8, INK], [w, '#9a6236']]) {
    c.lineWidth = lw
    c.strokeStyle = col
    c.beginPath()
    c.moveTo(x0, y0)
    c.quadraticCurveTo((x0 + x1) / 2, y1, x1, y1)
    c.stroke()
  }
}
const heart = (c, k = 1) => () => {
  c.beginPath()
  c.moveTo(0, -32 * k)
  c.bezierCurveTo(22, -54, 54, -36, 48, 2)
  c.bezierCurveTo(44, 36, 20, 50, 0, 44)
  c.bezierCurveTo(-20, 50, -44, 36, -48, 2)
  c.bezierCurveTo(-54, -36, -22, -54, 0, -32 * k)
  c.closePath()
}
export const DRAW = {
  apple(c) {
    stem(c, 0, -30, 8, -56)
    leaf(c, 8, -46, 34, -0.35)
    shaded(c, heart(c), ['#ff9a86', '#ff4b45', '#c9213f'])
  },
  orange(c) {
    shaded(c, () => dot(c, 0, 2, 46), ['#ffd27a', '#ff9a26', '#e06a14'])
    c.fillStyle = 'rgba(190,80,10,0.45)'
    for (const [x, y] of [[14, 6], [24, -10], [4, 22], [-12, 18], [28, 14]]) { dot(c, x, y, 2.4); c.fill() }
    leaf(c, 0, -40, 32, -0.45)
    leaf(c, 0, -40, 26, -2.5, '#46ad4c')
  },
  grape(c) {
    stem(c, 0, -34, 6, -58)
    leaf(c, 2, -44, 32, -0.15)
    for (const [x, y] of [[0, 36], [-15, 17], [15, 17], [-29, -7], [0, -3], [29, -7], [-16, -26], [16, -26]]) {
      const g = c.createRadialGradient(x - 6, y - 7, 1, x, y, 20)
      g.addColorStop(0, '#e2bcff')
      g.addColorStop(0.5, '#a55ff0')
      g.addColorStop(1, '#6a33b8')
      dot(c, x, y, 17)
      c.lineWidth = 8
      c.strokeStyle = INK
      c.stroke()
      c.fillStyle = g
      c.fill()
      c.fillStyle = 'rgba(255,255,255,0.85)'
      dot(c, x - 6, y - 7, 4, 2.6, -0.6)
      c.fill()
    }
  },
  cherry(c) {
    stem(c, -22, 6, 10, -52, 6)
    stem(c, 24, 10, 10, -52, 6)
    leaf(c, 10, -50, 32, 0.15)
    for (const [x, y] of [[-22, 18], [24, 22]]) {
      c.save()
      c.translate(x, y)
      c.scale(0.55, 0.55)
      shaded(c, () => dot(c, 0, 0, 46), ['#ff8ba0', '#f22d57', '#a80f3d'])
      c.restore()
    }
  },
  peach(c) {
    leaf(c, 0, -36, 36, -0.5)
    leaf(c, 0, -36, 30, -2.6, '#46ad4c')
    shaded(c, heart(c, 1.1), ['#fff0d2', '#ffb59a', '#ff6f86'])
    c.strokeStyle = 'rgba(214,62,98,0.75)'
    c.lineWidth = 5
    c.beginPath()
    c.moveTo(2, -30)
    c.quadraticCurveTo(18, 4, 4, 34)
    c.stroke()
  },
  golden(c) {
    const g = c.createRadialGradient(0, 0, 20, 0, 0, 78)
    g.addColorStop(0, 'rgba(255,240,140,0.95)')
    g.addColorStop(1, 'rgba(255,220,90,0)')
    c.fillStyle = g
    dot(c, 0, 0, 78)
    c.fill()
    stem(c, 0, -30, 8, -56)
    leaf(c, 8, -46, 34, -0.35, '#ffe98a')
    shaded(c, heart(c), ['#fffbd0', '#ffcf33', '#e88f13'])
    star(c, 6, 8, 19, 9)
    c.fillStyle = '#fff7c9'
    c.fill()
  },
  bomb(c) {
    stem(c, 14, -28, 34, -52, 6)
    shaded(c, () => dot(c, 0, 6, 42), ['#7d7a9c', '#403b5c', '#1f1a35'])
    c.fillStyle = '#5b5678'
    c.strokeStyle = INK
    c.lineWidth = 6
    c.beginPath()
    c.roundRect(2, -46, 26, 16, 4)
    c.fill()
    c.stroke()
    // 骷髏臉，一眼就認得出危險
    c.fillStyle = '#fff5f0'
    dot(c, 0, 6, 20, 17)
    c.fill()
    c.fillRect(-10, 16, 20, 12)
    c.fillStyle = '#2a2342'
    dot(c, -8, 6, 5.5, 6.5)
    c.fill()
    dot(c, 8, 6, 5.5, 6.5)
    c.fill()
    c.fillRect(-4, 20, 2.5, 8)
    c.fillRect(3, 20, 2.5, 8)
  },
  magnet(c) {
    bubble(c, '#d9b0ff', '#8a4fe0')
    c.lineCap = 'butt'
    for (const [lw, a, b] of [[27, INK, INK], [16, '#ff5a5a', '#fff']]) {
      c.lineWidth = lw
      c.strokeStyle = a
      c.beginPath()
      c.moveTo(-17, 20 + (lw > 20 ? 5 : 0))
      c.lineTo(-17, -4)
      c.arc(0, -4, 17, Math.PI, 0)
      c.lineTo(17, 20 + (lw > 20 ? 5 : 0))
      c.stroke()
      c.strokeStyle = b
      c.beginPath()
      c.moveTo(-17, 20)
      c.lineTo(-17, 10)
      c.moveTo(17, 20)
      c.lineTo(17, 10)
      c.stroke()
    }
  },
  freeze(c) {
    bubble(c, '#d5f5ff', '#3fb4ee')
    c.lineCap = 'round'
    for (const [lw, col] of [[13, INK], [6, '#fff']]) {
      c.lineWidth = lw
      c.strokeStyle = col
      for (let i = 0; i < 6; i += 1) {
        c.save()
        c.rotate((i * Math.PI) / 3)
        c.beginPath()
        c.moveTo(0, 0)
        c.lineTo(0, -28)
        c.moveTo(-8, -26)
        c.lineTo(0, -17)
        c.lineTo(8, -26)
        c.stroke()
        c.restore()
      }
    }
  },
  shield(c) {
    bubble(c, '#fff0b8', '#f0a52c')
    c.beginPath()
    c.moveTo(0, -30)
    c.quadraticCurveTo(14, -20, 27, -20)
    c.quadraticCurveTo(28, 14, 0, 31)
    c.quadraticCurveTo(-28, 14, -27, -20)
    c.quadraticCurveTo(-14, -20, 0, -30)
    c.closePath()
    c.fillStyle = '#62d3a5'
    c.fill()
    c.lineWidth = 6
    c.strokeStyle = INK
    c.stroke()
    star(c, 0, -1, 14, 6)
    c.fillStyle = '#fff'
    c.fill()
  }
}
function bubble(c, a, b) {
  const g = c.createRadialGradient(-16, -18, 6, 0, 0, 52)
  g.addColorStop(0, '#fff')
  g.addColorStop(0.5, a)
  g.addColorStop(1, b)
  dot(c, 0, 0, 48)
  c.fillStyle = g
  c.fill()
  c.lineWidth = 7
  c.strokeStyle = INK
  c.stroke()
}
export function star(c, x, y, R, r, n = 5, rot = 0) {
  c.beginPath()
  for (let i = 0; i < n * 2; i += 1) {
    const a = rot + (i * Math.PI) / n - Math.PI / 2
    const k = i % 2 ? r : R
    c.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k)
  }
  c.closePath()
}


export function drawFruit(c, type) {
  INK = LINE[type]
  DRAW[type](c)
}

/* ---------- 籃子：原點在籃口中央 ---------- */
export function drawBasketBack(c) {
  cel(c, 'M -52 0 a 52 12 0 1 0 104 0 a 52 12 0 1 0 -104 0 Z', { fill: ['#6b3a24', '#a8683a'], y: [-12, 12], line: '#4e2a1c', lw: 3 })
}
export function drawBasketFront(c, id) {
  const t = TEAM[id]
  cel(c, 'M -52 0 Q 0 24 52 0 L 41 40 Q 0 56 -41 40 Z', {
    fill: ['#ffd88a', '#e3a052', '#b06a34'], y: [0, 52], line: '#54261f', lw: 3,
    inner: () => {
      for (let r = 0; r < 4; r += 1) for (let i = -6; i <= 6; i += 1) {
        const x = i * 10 + (r % 2 ? 5 : 0)
        const y = 14 + r * 11 - Math.abs(x) * 0.12
        c.fillStyle = 'rgba(110,55,25,.42)'
        c.beginPath(); c.roundRect(x - 4.4, y, 9, 7.5, 3); c.fill()
        c.fillStyle = 'rgba(255,236,170,.75)'
        c.beginPath(); c.roundRect(x - 4, y - 0.6, 7.6, 3, 2); c.fill()
      }
      c.fillStyle = 'rgba(80,30,30,.22)'
      c.fill(new Path2D('M 16 0 L 60 0 L 60 60 L 6 60 Z'))
    }
  })
  // 籃口滾邊用隊伍色，判定位置一目了然
  cel(c, 'M -56 -3 Q 0 20 56 -3 L 55 8 Q 0 32 -55 8 Z', { fill: [t.light, t.main, t.dark], y: [-3, 26], line: t.line, lw: 2.6 })
  // 蝴蝶結
  cel(c, 'M 0 22 Q -20 6 -23 20 Q -22 36 0 26 Q 22 36 23 20 Q 20 6 0 22 Z', { fill: [t.light, t.main], y: [8, 34], line: t.line, lw: 2.4 })
  dot(c, 0, 23, 5.5); c.fillStyle = t.dark; c.fill()
}

/* ---------- 果汁攤：原點在攤位底部中央 ---------- */
export function drawStall(c, id) {
  const t = TEAM[id]
  const wood = { fill: ['#f0b674', '#c98048', '#8e5030'], line: '#54261f', lw: 3 }
  for (const x of [-66, 55]) cel(c, `M ${x} 0 L ${x} -188 L ${x + 11} -188 L ${x + 11} 0 Z`, { ...wood, y: [-188, 0] })
  cel(c, 'M -72 0 L -74 -62 L 74 -62 L 72 0 Z', { ...wood, y: [-62, 0], inner: () => {
    for (const x of [-37, 0, 37]) stroke(c, `M ${x} -60 L ${x} 0`, 'rgba(84,38,31,.55)', 3)
    for (let i = 0; i < 12; i += 1) stroke(c, `M ${-68 + i * 12} ${-48 + (i * 17) % 40} q 8 -3 15 0`, 'rgba(255,226,170,.5)', 2)
    c.fillStyle = 'rgba(60,20,30,.3)'
    c.fillRect(-80, -62, 160, 11)
  } })
  // 招牌：一杯果汁
  cel(c, 'M -25 -48 h 50 q 6 0 6 6 v 28 q 0 6 -6 6 h -50 q -6 0 -6 -6 v -28 q 0 -6 6 -6 Z', { fill: [t.light, t.main], y: [-48, -8], line: t.line, lw: 2.6 })
  cel(c, 'M -11 -39 L 11 -39 L 8 -13 L -8 -13 Z', { fill: ['#fff', '#ffd98a', '#ff9d2e'], y: [-39, -13], line: '#8f3d0c', lw: 2 })
  stroke(c, 'M 3 -38 L 10 -47', '#fff', 3)
  cel(c, 'M -80 -76 h 160 q 5 0 5 6 v 6 q 0 5 -5 5 h -160 q -5 0 -5 -5 v -6 q 0 -6 5 -6 Z', { fill: ['#ffe2a8', '#d99a5c'], y: [-76, -59], line: '#54261f', lw: 3 })
}
export function drawAwning(c, id) {
  const t = TEAM[id]
  const n = 7
  for (let i = 0; i < n; i += 1) {
    const a = -66 + (i * 132) / n
    const b = -66 + ((i + 1) * 132) / n
    const p = -88 + (i * 176) / n
    const q = -88 + ((i + 1) * 176) / n
    cel(c, `M ${a} -224 L ${b} -224 L ${q} -182 Q ${q} -168 ${(p + q) / 2} -167 Q ${p} -168 ${p} -182 Z`, {
      fill: i % 2 ? ['#fff', '#fff6ea', '#e6cdd2'] : [t.light, t.main, t.dark], y: [-224, -165], line: t.line, lw: 2.6
    })
  }
  cel(c, 'M -70 -232 h 140 q 5 0 5 6 q 0 6 -5 6 h -140 q -5 0 -5 -6 q 0 -6 5 -6 Z', { fill: [t.light, t.dark], y: [-232, -220], line: t.line, lw: 2.6 })
}
export function drawJar(c) {
  c.fillStyle = 'rgba(255,255,255,.2)'
  const p = new Path2D('M -20 -66 L 20 -66 Q 27 -60 25 -50 L 25 -6 Q 24 0 17 0 L -17 0 Q -24 0 -25 -6 L -25 -50 Q -27 -60 -20 -66 Z')
  c.fill(p)
  c.strokeStyle = '#5f86a8'
  c.lineWidth = 3
  c.stroke(p)
  stroke(c, 'M -17 -50 L -17 -14', 'rgba(255,255,255,.9)', 5)
  stroke(c, 'M 16 -46 L 16 -34', 'rgba(255,255,255,.7)', 3)
  cel(c, 'M -24 -74 h 48 v 10 h -48 Z', { fill: ['#ffe08a', '#d98a26'], y: [-74, -64], line: '#6b3a12', lw: 2.4 })
}

/* ---------- 大西瓜：原點在底部中央，高 148 ---------- */
export function drawMelon(c, stage) {
  const body = 'M -78 -70 C -80 -122 -42 -148 0 -148 C 44 -148 80 -120 78 -70 C 78 -22 42 0 0 0 C -42 0 -78 -22 -78 -70 Z'
  cel(c, body, { fill: ['#c8f08a', '#5fc05a', '#23804c'], y: [-148, 0], line: '#114a36', lw: 4, inner: () => {
    for (const x of [-62, -34, 0, 34, 62]) stroke(c, `M ${x * 0.35} -150 Q ${x * 1.5 - 8} -110 ${x * 1.25 + 6} -76 Q ${x * 1.55 - 6} -36 ${x * 0.4} 2`, '#1c7046', 11)
    c.fillStyle = 'rgba(12,60,50,.28)'
    c.fill(new Path2D('M 30 -150 C 70 -90 50 -30 -30 0 L 90 10 L 90 -150 Z'))
    c.fillStyle = 'rgba(255,255,255,.55)'
    c.beginPath(); c.ellipse(-36, -116, 24, 10, -0.6, 0, 7); c.fill()
  } })
  stroke(c, 'M 0 -146 Q 6 -168 24 -166', '#114a36', 11)
  stroke(c, 'M 0 -146 Q 6 -168 24 -166', '#8fd65a', 5)
  // 越打越慘的表情
  for (const x of [-26, 28]) {
    if (stage > 1) stroke(c, x < 0 ? 'M -36 -88 L -18 -78 L -36 -68' : 'M 38 -88 L 20 -78 L 38 -68', '#12302a', 6)
    else { c.fillStyle = '#12302a'; dot(c, x, -78, 9, 12); c.fill(); c.fillStyle = '#fff'; dot(c, x - 3, -83, 3.6, 4.4); c.fill() }
    c.fillStyle = 'rgba(255,110,130,.55)'; dot(c, x + Math.sign(x) * 18, -60, 10, 6); c.fill()
  }
  cel(c, stage ? 'M -10 -54 Q 0 -66 12 -54 Q 12 -42 0 -42 Q -10 -42 -10 -54 Z' : 'M -12 -60 Q 0 -54 14 -60 Q 12 -42 0 -42 Q -10 -44 -12 -60 Z', { fill: '#c2304e', line: '#12302a', lw: 3 })
  const cracks = ['M -60 -100 L -40 -92 L -48 -74 L -30 -62', 'M 62 -104 L 44 -100 L 52 -84 L 36 -70 M -10 -146 L -4 -128 L -16 -116', 'M -58 -36 L -34 -40 L -28 -22 M 40 -26 L 50 -44 L 66 -42']
  for (let i = 0; i < stage; i += 1) { stroke(c, cracks[i], '#0f3d30', 7); stroke(c, cracks[i], '#ff7d86', 3.4) }
}
export function drawChute(c) {
  for (const x of [-92, -34, 34, 92]) stroke(c, `M ${x} -262 L ${x * 0.35} -140`, '#7a4a3a', 3)
  for (let i = 0; i < 6; i += 1) {
    const a = -108 + i * 36
    cel(c, `M ${a} -258 Q ${a * 0.9} -330 0 -356 Q ${(a + 36) * 0.9} -330 ${a + 36} -258 Q ${a + 18} -272 ${a} -258 Z`, { fill: i % 2 ? ['#fff', '#ffe9dc'] : ['#ffb6a6', '#ff6a5c'], y: [-356, -258], line: '#8a2f3c', lw: 3 })
  }
}

/* ---------- 暫代場景（1280×720 像素座標）：只求清楚，不代表最終畫風 ---------- */
export function drawBackdrop(c) {
  const sky = c.createLinearGradient(0, 0, 0, GROUND)
  sky.addColorStop(0, '#26355e')
  sky.addColorStop(1, '#5c83a6')
  c.fillStyle = sky
  c.fillRect(-60, -60, W + 120, 860)
  for (const [y, amp, color] of [[470, 60, '#4b7294'], [540, 40, '#3f6681']]) {
    c.fillStyle = color
    c.beginPath()
    c.moveTo(-60, 800)
    for (let x = -60; x <= W + 60; x += 20) c.lineTo(x, y - Math.sin(x / 170 + amp) * amp)
    c.lineTo(W + 60, 800)
    c.fill()
  }
}
export function drawGround(c) {
  c.fillStyle = '#39465f'
  c.fillRect(-60, GROUND, W + 120, 200)
  c.fillStyle = '#7fc37a'
  c.fillRect(-60, GROUND, W + 120, 14)
  c.fillStyle = '#4c8f64'
  c.fillRect(-60, GROUND + 14, W + 120, 6)
}
export function drawPlatform(c, p) {
  cel(c, `M ${-p.w / 2} 0 h ${p.w} v 16 q 0 6 -6 6 h ${12 - p.w} q -6 0 -6 -6 Z`, { fill: ['#7fc37a', '#4c8f64'], y: [0, 22], line: '#24443c', lw: 2 })
}
export function drawCanopy(c) {
  c.fillStyle = '#24505a'
  c.fillRect(-60, -60, W + 120, 118)
  for (let x = -40; x < W + 60; x += 64) { dot(c, x, 56, 40, 24); c.fill() }
}

/* ---------- 暫代角色：原點在腳底中央，面向右 ---------- */
export function drawBody(c, id) {
  const t = TEAM[id]
  cel(c, 'M -25 -92 Q -25 -112 0 -112 Q 25 -112 25 -92 L 25 -30 Q 25 -14 9 -14 L -9 -14 Q -25 -14 -25 -30 Z', { fill: [t.light, t.main, t.dark], y: [-112, -14], line: t.line, lw: 3 })
}
export function drawLimb(c, id) {
  const t = TEAM[id]
  cel(c, 'M -11 0 a 11 9 0 1 0 22 0 a 11 9 0 1 0 -22 0 Z', { fill: [t.main, t.dark], y: [-9, 9], line: t.line, lw: 3 })
}
export const FACES = ['idle', 'fight', 'happy', 'hurt']
export function drawFace(c, mood) {
  c.strokeStyle = c.fillStyle = '#231a38'
  c.lineWidth = 4
  for (const s of [-1, 1]) {
    const x = 6 + s * 9
    if (mood === 'idle') { dot(c, x, -84, 3.6, 6); c.fill() }
    if (mood === 'fight') { dot(c, x, -82, 3.6, 5); c.fill(); stroke(c, `M ${x - 6} ${-91 - s * 3} L ${x + 6} ${-91 + s * 3}`, '#231a38', 3.5) }
    if (mood === 'happy') stroke(c, `M ${x - 5} -82 Q ${x} -92 ${x + 5} -82`, '#231a38', 4)
    if (mood === 'hurt') stroke(c, `M ${x - 5} -89 L ${x + 5} -79 M ${x + 5} -89 L ${x - 5} -79`, '#231a38', 3.5)
  }
}
