// 暫代圖。正式畫風定案後，整個 render 資料夾都可以換掉：
// 規則只透過 createScene 的 event / frame / resize / reset / dispose 與畫面溝通。
function mixHex(a, b, k) {
  const [p, q] = [a, b].map((h) => parseInt(h.slice(1), 16))
  return `#${[16, 8, 0].map((n) => Math.round(((p >> n) & 255) * (1 - k) + ((q >> n) & 255) * k).toString(16).padStart(2, '0')).join('')}`
}

export const CELL = 40
export const INK = '#3a2440'
export const TEAM = [
  { main: '#ff6b9b', light: '#ffb3cc', dark: '#d63a75', belly: '#ffe3ec', line: '#7a1f4a' },
  { main: '#3f9dff', light: '#93cbff', dark: '#2270cf', belly: '#e0f1ff', line: '#173a78' }
]
const TAU = Math.PI * 2

// 描邊用同色系的深色，底色由上到下三段明暗
const edge = (fill) => (typeof fill === 'string' && fill[0] === '#' && fill.length === 7 ? mixHex(fill, '#30102c', 0.7) : INK)
function shade(c, fill, top = -20, bottom = 20) {
  if (typeof fill !== 'string' || fill[0] !== '#' || fill.length !== 7) return fill
  const g = c.createLinearGradient(0, top, 0, bottom)
  g.addColorStop(0, mixHex(fill, '#fff6d8', 0.42))
  g.addColorStop(0.45, fill)
  g.addColorStop(1, mixHex(fill, '#6a1040', 0.28))
  return g
}

export function blob(c, x, y, r, fill, line = 3) {
  c.beginPath()
  c.arc(x, y, r, 0, TAU)
  c.fillStyle = fill
  c.fill()
  if (line) { c.lineWidth = line; c.strokeStyle = edge(fill); c.stroke() }
}
function oval(c, x, y, rx, ry, fill, rot = 0) {
  c.beginPath()
  c.ellipse(x, y, rx, ry, rot, 0, TAU)
  c.fillStyle = fill
  c.fill()
}
function shape(c, fill, draw, line = 3) {
  c.beginPath()
  draw(c)
  c.closePath()
  if (line) { c.lineWidth = line * 1.8; c.lineJoin = 'round'; c.strokeStyle = edge(fill); c.stroke() }
  c.fillStyle = line ? shade(c, fill) : fill
  c.fill()
}
export function star(c, r, inner = 0.45, points = 5) {
  for (let i = 0; i < points * 2; i += 1) {
    const a = (i / (points * 2)) * TAU - Math.PI / 2
    const q = i % 2 ? r * inner : r
    c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q)
  }
}
export function outlined(c, text, x, y, size, fill, line = size * 0.28) {
  c.font = `900 ${size}px 'Noto Sans TC','Microsoft JhengHei','PingFang TC',system-ui,sans-serif`
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.lineJoin = 'round'
  c.lineWidth = line
  c.strokeStyle = INK
  c.strokeText(text, x, y)
  c.fillStyle = fill
  c.fillText(text, x, y)
}

// ---------- 食物與道具（原點在格子中央） ----------
function leaf(c, x, y, rot) {
  c.save()
  c.translate(x, y)
  c.rotate(rot)
  shape(c, '#6cc75a', () => { c.moveTo(0, 0); c.quadraticCurveTo(6, -8, 14, -2); c.quadraticCurveTo(7, 5, 0, 0) }, 2.5)
  c.restore()
}
const shine = (c, x, y, r) => oval(c, x, y, r, r * 0.6, 'rgba(255,255,255,.75)', -0.6)

const FRUIT = [
  (c, g) => { // 蘋果
    shape(c, g ? '#ffc933' : '#f4483f', () => { c.moveTo(0, -7); c.bezierCurveTo(8, -15, 19, -7, 15, 5); c.bezierCurveTo(12, 15, 5, 16, 0, 13); c.bezierCurveTo(-5, 16, -12, 15, -15, 5); c.bezierCurveTo(-19, -7, -8, -15, 0, -7) })
    c.beginPath(); c.moveTo(0, -7); c.quadraticCurveTo(0, -14, 4, -17); c.lineWidth = 3.5; c.strokeStyle = INK; c.stroke()
    leaf(c, 2, -12, -0.2)
    shine(c, -7, -2, 4.5)
  },
  (c) => { // 橘子
    blob(c, 0, 1, 14, '#ff9d2e')
    oval(c, 3, 6, 9, 6, 'rgba(230,100,10,.28)')
    leaf(c, 0, -12, -0.4); leaf(c, 0, -12, Math.PI + 0.4)
    shine(c, -6, -4, 4.5)
  },
  (c) => { // 草莓
    shape(c, '#ff4f79', () => { c.moveTo(0, 17); c.bezierCurveTo(-10, 12, -18, 0, -12, -8); c.bezierCurveTo(-6, -13, 6, -13, 12, -8); c.bezierCurveTo(18, 0, 10, 12, 0, 17) })
    for (const [x, y] of [[-6, -1], [5, -2], [0, 5], [-5, 8], [7, 5]]) oval(c, x, y, 1.4, 2.2, '#ffe39a')
    shape(c, '#6cc75a', () => { c.moveTo(-11, -9); c.lineTo(-4, -8); c.lineTo(0, -3); c.lineTo(4, -8); c.lineTo(11, -9); c.lineTo(4, -14); c.lineTo(0, -18); c.lineTo(-4, -14) }, 2.5)
  }
]
export function drawFood(c, f, time) {
  const bob = Math.sin(time * 3.4 + f.id) * 2
  oval(c, 0, 16, 11, 4, 'rgba(40,30,60,.22)')
  if (f.kind === 'gold') {
    c.save()
    c.rotate(time * 0.8)
    c.fillStyle = 'rgba(255,236,140,.55)'
    c.beginPath(); star(c, 30, 0.42, 8); c.fill()
    c.restore()
    c.translate(0, bob)
    c.scale(1.2, 1.2)
    FRUIT[0](c, true)
  } else if (f.kind === 'scrap') {
    const t = TEAM[f.owner]
    const squash = 1 + Math.sin(time * 7 + f.id) * 0.07
    if (f.ttl < 2.5) c.globalAlpha *= 0.45 + 0.55 * Math.abs(Math.sin(time * 9))
    c.scale(squash, 2 - squash)
    blob(c, 0, 3, 11.5, t.main)
    oval(c, 0, 8, 7, 4, t.dark)
    shine(c, -4, -2, 4)
  } else {
    c.translate(0, bob)
    FRUIT[f.look](c)
  }
}
export function drawItem(c, it, time) {
  const bob = Math.sin(time * 2.6 + it.id) * 3
  oval(c, 0, 18, 13, 4.5, 'rgba(40,30,60,.22)')
  if (it.ttl < 3) c.globalAlpha *= 0.4 + 0.6 * Math.abs(Math.sin(time * 8))
  c.translate(0, bob - 2)
  const g = c.createRadialGradient(-6, -8, 2, 0, 0, 21)
  g.addColorStop(0, '#ffffff')
  g.addColorStop(1, { magnet: '#ffc2c2', storm: '#cdbcff', shield: '#a9ecff' }[it.kind])
  blob(c, 0, 0, 20, g)
  if (it.kind === 'magnet') {
    c.save(); c.rotate(0.5)
    c.lineCap = 'butt'
    for (const [w, col] of [[14, INK], [8, '#ef3f4f']]) { c.lineWidth = w; c.strokeStyle = col; c.beginPath(); c.arc(0, 1, 8, 0, Math.PI, false); c.lineTo(-8, -8); c.moveTo(8, 1); c.lineTo(8, -8); c.stroke() }
    c.fillStyle = '#fff'; c.fillRect(-12, -10, 8, 5); c.fillRect(4, -10, 8, 5)
    c.restore()
  } else if (it.kind === 'storm') bolt(c, 0.85)
  else shape(c, '#36b6e8', () => { c.moveTo(0, -12); c.lineTo(11, -8); c.quadraticCurveTo(11, 7, 0, 13); c.quadraticCurveTo(-11, 7, -11, -8) })
  shine(c, -10, -11, 4.5)
}
function bolt(c, k) {
  shape(c, '#ffd93b', () => { c.moveTo(4 * k, -15 * k); c.lineTo(-9 * k, 3 * k); c.lineTo(-1 * k, 3 * k); c.lineTo(-5 * k, 15 * k); c.lineTo(10 * k, -4 * k); c.lineTo(2 * k, -4 * k) })
}
export function drawBomb(c, b, time) {
  const moving = !!b.dir
  oval(c, 0, 17, 14, 5, 'rgba(40,30,60,.28)')
  c.save()
  if (moving) c.rotate(time * 14 * (b.dir.x || b.dir.y))
  blob(c, 0, 0, 16, '#574a76')
  oval(c, -5, -6, 5, 3.5, 'rgba(255,255,255,.55)', -0.6)
  shape(c, '#8b7bb0', () => { c.rect(-5, -21, 10, 7) })
  c.beginPath(); c.moveTo(0, -21); c.quadraticCurveTo(3, -28, 9, -26); c.lineWidth = 3; c.strokeStyle = '#d9a866'; c.stroke()
  c.translate(9, -26); c.rotate(time * 9)
  c.fillStyle = '#ffd93b'; c.beginPath(); star(c, 6 + Math.sin(time * 30) * 2, 0.4, 4); c.fill()
  c.restore()
  if (!moving) { blob(c, -5, 2, 2.6, '#fff', 0); blob(c, 5, 2, 2.6, '#fff', 0); c.beginPath(); c.arc(0, 6, 3, 0.2, Math.PI - 0.2); c.lineWidth = 2; c.strokeStyle = '#fff'; c.stroke() }
}
export function drawCloud(c, time, k) {
  c.save()
  c.scale(k, k)
  shape(c, '#7d6ba8', () => { c.arc(-20, 0, 14, Math.PI * 0.5, Math.PI * 1.4); c.arc(-4, -12, 17, Math.PI, Math.PI * 1.9); c.arc(18, -3, 15, Math.PI * 1.4, Math.PI * 0.5) })
  c.translate(0, 0)
  for (const x of [-8, 8]) { c.beginPath(); c.moveTo(x - 5 * Math.sign(x) - 1, -8); c.lineTo(x + 3 * Math.sign(x), -5); c.lineWidth = 3; c.strokeStyle = INK; c.stroke(); blob(c, x, 0, 2.6, INK, 0) }
  c.translate(0, 22 + Math.sin(time * 24) * 2)
  bolt(c, 0.55)
  c.restore()
}

// ---------- 蛇頭：朝右繪製，由呼叫端旋轉／翻面 ----------
export function drawHead(c, s, mood, time, flip) {
  const t = TEAM[s.id]
  const gold = mood === 'guard'
  const rage = s.rage > 0
  const main = gold ? '#ffd24a' : rage ? '#ff8a2a' : t.main
  const light = gold ? '#fff1b0' : rage ? '#ffd76a' : t.light
  const open = mood === 'bite' ? 1 : mood === 'eat' ? 0.6 : 0
  c.save()
  c.scale(1, flip)

  // 角色配件：玩家 1 蝴蝶結與長睫毛，玩家 2 尖瀏海；變身後兩人都長出龍角
  if (rage) {
    for (const y of [-1, 1]) shape(c, '#fff3cf', () => { c.moveTo(-6, y * 14); c.quadraticCurveTo(-18, y * 24, -30, y * 20); c.quadraticCurveTo(-20, y * 14, -15, y * 7) })
  }
  // 下顎
  if (open) {
    c.save(); c.rotate(0.38 * open)
    shape(c, light, () => { c.moveTo(-6, 4); c.quadraticCurveTo(14, 6, 28, 7); c.quadraticCurveTo(26, 20, 4, 21) })
    c.restore()
    shape(c, '#8c1f45', () => { c.moveTo(2, 2); c.lineTo(28, 4 - open * 6); c.lineTo(25, 6 + open * 12); c.lineTo(4, 14) }, 0)
    oval(c, 12, 9 + open * 2, 8, 4, '#ff7d9c', 0.3)
  }
  c.save()
  c.rotate(-0.22 * open)
  shape(c, main, () => { c.moveTo(-20, 0); c.bezierCurveTo(-22, -24, 6, -27, 18, -17); c.bezierCurveTo(31, -10, 32, 6, 24, open ? 6 : 14); c.bezierCurveTo(12, open ? 8 : 24, -18, open ? 14 : 24, -20, 0) })
  c.save()
  c.clip()
  oval(c, 2, -19, 20, 8, light)
  if (!open) oval(c, 14, 16, 16, 7, t.belly)
  c.restore()
  if (open) for (const x of [15, 24]) shape(c, '#fff', () => { c.moveTo(x - 4, 5); c.lineTo(x + 3, 4); c.lineTo(x, 13) }, 2)
  oval(c, 27, -4, 1.6, 2.2, INK)

  // 眼睛
  const ex = 8
  const ey = -7
  if (mood === 'dizzy') {
    c.lineWidth = 3; c.strokeStyle = INK; c.beginPath()
    for (let a = 0; a < 11; a += 0.4) c.lineTo(ex + Math.cos(a + time * 9) * a * 0.75, ey + Math.sin(a + time * 9) * a * 0.75)
    c.stroke()
  } else if (mood === 'guard') {
    c.lineWidth = 3.5; c.strokeStyle = INK; c.beginPath(); c.moveTo(ex - 7, ey - 3); c.lineTo(ex + 3, ey + 1); c.lineTo(ex - 7, ey + 5); c.stroke()
  } else {
    const blink = (time + s.id * 1.3) % 3.1 < 0.12 ? 0.12 : 1
    c.save(); c.translate(ex, ey); c.scale(1, blink)
    oval(c, 0, 0, 8.5, 10, INK)
    oval(c, 0.6, 0.5, 6.6, 8, '#fff')
    oval(c, 2.4, 1.5, 4.6, 6.2, rage ? '#d3241c' : t.dark)
    oval(c, 2.8, 2, 2.6, 3.8, INK)
    oval(c, 1, -2.4, 2.1, 2.6, '#fff')
    c.restore()
    if (mood === 'bite' || rage) { c.lineWidth = 4; c.strokeStyle = INK; c.beginPath(); c.moveTo(ex - 9, ey - 13); c.lineTo(ex + 9, ey - 7); c.stroke() }
    else if (s.id === 0) { c.lineWidth = 2.5; c.strokeStyle = INK; c.beginPath(); c.moveTo(ex - 7, ey - 6); c.lineTo(ex - 12, ey - 9); c.moveTo(ex - 8, ey - 2); c.lineTo(ex - 13, ey - 3); c.stroke() }
  }
  oval(c, 3, 6, 5, 3, 'rgba(255,90,120,.5)')
  if (!open && mood === 'normal') { c.lineWidth = 2.5; c.strokeStyle = INK; c.beginPath(); c.arc(20, 5, 5, 0.5, 2.2); c.stroke() }

  if (!rage) {
    if (s.id === 0) {
      c.save(); c.translate(-10, -19); c.rotate(-0.3)
      for (const d of [-1, 1]) shape(c, '#ffd24a', () => { c.moveTo(0, 0); c.quadraticCurveTo(d * 6, -11, d * 15, -8); c.quadraticCurveTo(d * 17, 4, d * 13, 8); c.quadraticCurveTo(d * 6, 7, 0, 0) }, 2.5)
      blob(c, 0, 0, 4, '#ff9d2e', 2.5)
      c.restore()
    } else {
      shape(c, '#2457b8', () => { c.moveTo(6, -21); c.lineTo(-2, -32); c.lineTo(-7, -23); c.lineTo(-17, -29); c.lineTo(-15, -18); c.lineTo(-26, -17); c.lineTo(-18, -8); c.quadraticCurveTo(-8, -18, 6, -21) }, 3)
    }
  }
  c.restore()
  c.restore()
}
export function drawCrown(c, time) {
  c.save()
  c.translate(0, Math.sin(time * 4) * 2)
  shape(c, '#ffd24a', () => { c.moveTo(-12, 7); c.lineTo(-14, -8); c.lineTo(-6, -1); c.lineTo(0, -11); c.lineTo(6, -1); c.lineTo(14, -8); c.lineTo(12, 7) })
  blob(c, 0, 3, 2.4, '#f4483f', 0)
  c.restore()
}

// ---------- 場地 ----------
const hash = (x, y, n = 0) => { const v = Math.sin(x * 127.1 + y * 311.7 + n * 74.7) * 43758.5453; return v - Math.floor(v) }
const FIELD = [['#3f5a50', '#3a544a'], ['#5a5346', '#544d41'], ['#46506a', '#404a63']]
export function paintField(c, map, W, H, view) {
  c.fillStyle = '#26303c'
  c.fillRect(view.x, view.y, view.w, view.h)
  c.fillStyle = '#8fa3b5'
  c.fillRect(-6, -6, W * CELL + 12, H * CELL + 12)
  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      c.fillStyle = FIELD[map][(x + y) % 2]
      c.fillRect(x * CELL, y * CELL, CELL, CELL)
    }
  }
}
export function drawRock(c) {
  shape(c, '#9aa3b5', () => { c.rect(-17, -17, 34, 34) })
}
export function drawPortal(c, time, color) {
  oval(c, 0, 5, 24, 18, 'rgba(40,30,60,.3)')
  blob(c, 0, 0, 20, '#a9744d')
  blob(c, 0, 0, 14.5, color)
  c.save(); c.rotate(-time * 2.4)
  c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineCap = 'round'
  for (let k = 0; k < 3; k += 1) { c.rotate(TAU / 3); c.beginPath(); c.arc(5, 0, 7, 0.4, 2.3); c.stroke() }
  c.restore()
}
export function drawThorn(c, x, y, k) {
  const n = hash(x, y, 3)
  c.fillStyle = `rgba(92,48,112,${0.62 * k})`
  c.fillRect(-CELL / 2, -CELL / 2, CELL, CELL)
  c.save()
  c.scale(k, k)
  c.rotate(n * TAU)
  for (let i = 0; i < 6; i += 1) { c.rotate(TAU / 6); shape(c, '#c9568e', () => { c.moveTo(-5, -8); c.lineTo(0, -21 - n * 3); c.lineTo(5, -8) }, 2.5) }
  blob(c, 0, 0, 11, '#8d4a9b')
  oval(c, -3, -4, 4, 2.6, '#c493d0', -0.5)
  c.restore()
}
