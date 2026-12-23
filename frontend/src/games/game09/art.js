// 打地鼠的全部造型，都是原創向量圖，用 Canvas 直接畫；目前是暫代圖，新畫風還沒定案。
// 換畫風或圖檔時只需要替換這個檔案，規則、手感與特效時機都不受影響。
export const INK = '#4a2a35'
export const TEAM = [
  { main: '#ff5f93', dark: '#d63a72', light: '#ffb3cd' },
  { main: '#3f9dff', dark: '#1f6fd0', light: '#b3d8ff' }
]
const TAU = Math.PI * 2

// 描邊用同色系的深色，畫每種造型前先切換
let line = INK
const EDGE = { normal: '#5a2c26', helmet: '#4f2a30', gold: '#8f4a10', king: '#3f1f63', chick: '#96500f' }
function paint(c, fill, lw = 5, stroke = line) {
  if (fill) { c.fillStyle = fill; c.fill() }
  if (lw) { c.strokeStyle = stroke; c.lineWidth = lw; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke() }
}
function oval(c, x, y, rx, ry, fill, lw = 0, rot = 0) {
  c.beginPath()
  c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot, 0, TAU)
  paint(c, fill, lw)
}
function grad(c, y0, y1, ...stops) {
  const g = c.createLinearGradient(0, y0, 0, y1)
  stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s))
  return g
}
export function star(c, x, y, r, fill, lw = 0, rot = 0, points = 5, inner = 0.48) {
  c.beginPath()
  for (let i = 0; i < points * 2; i += 1) {
    const a = rot - Math.PI / 2 + (i * Math.PI) / points
    const k = i % 2 ? r * inner : r
    c.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k)
  }
  c.closePath()
  paint(c, fill, lw)
}

/* ---------- 地鼠 ---------- */

const FUR = {
  normal: ['#d99a62', '#b87443', '#8d5231'],
  helmet: ['#c08a72', '#9a6250', '#74443a'],
  gold: ['#fff0a0', '#ffc933', '#e08e12'],
  king: ['#b58ae0', '#8a5cc0', '#5f3b93']
}

function bodyPath(c) {
  c.beginPath()
  c.moveTo(-55, 30)
  c.bezierCurveTo(-62, -30, -60, -112, -14, -121)
  // 頭頂翹起的呆毛
  c.quadraticCurveTo(-14, -136, -3, -141)
  c.quadraticCurveTo(-3, -131, 3, -126)
  c.quadraticCurveTo(9, -136, 19, -137)
  c.quadraticCurveTo(14, -128, 16, -121)
  c.bezierCurveTo(60, -112, 62, -30, 55, 30)
  c.closePath()
}

function eyes(c, mood, look, blink) {
  if (mood === 'hit') {
    // 痛到擠成 > <
    c.beginPath()
    for (const s of [-1, 1]) {
      c.moveTo(s * 32, -88); c.lineTo(s * 15, -79); c.lineTo(s * 32, -69)
    }
    paint(c, null, 6)
    return
  }
  if (blink) {
    c.beginPath()
    for (const s of [-1, 1]) { c.moveTo(s * 32, -78); c.quadraticCurveTo(s * 23, -71, s * 14, -78) }
    paint(c, null, 5)
    return
  }
  for (const s of [-1, 1]) {
    oval(c, s * 23, -80, 11.5, 15, '#38202c')
    oval(c, s * 23 + look * 2, -73, 7.5, 6.5, '#8a4f3c')
    oval(c, s * 23 - 3 + look * 3, -86, 4.8, 5.6, '#fff')
    oval(c, s * 23 + 4 + look * 2, -73, 2.4, 2.6, '#fff')
  }
  c.beginPath()
  if (mood === 'worry') { c.moveTo(-36, -100); c.lineTo(-20, -106); c.moveTo(36, -100); c.lineTo(20, -106) }
  else { c.moveTo(-36, -104); c.quadraticCurveTo(-26, -109, -17, -102); c.moveTo(36, -104); c.quadraticCurveTo(26, -109, 17, -102) }
  paint(c, null, 4.5)
}

// mood: idle | taunt | worry | hit
export function drawMole(c, { type = 'normal', mood = 'idle', time = 0, look = 0, blink = false, hp = 1 }) {
  const fur = FUR[type]
  line = EDGE[type]
  for (const s of [-1, 1]) {
    oval(c, s * 43, -103, 14, 15, fur[1], 5)
    oval(c, s * 43, -102, 7, 8, '#ff9fae')
  }
  if (type === 'king') {
    c.beginPath()
    c.moveTo(-50, -52); c.quadraticCurveTo(-88, 0, -74, 34); c.lineTo(74, 34); c.quadraticCurveTo(88, 0, 50, -52); c.closePath()
    paint(c, grad(c, -50, 30, '#ff5a5f', '#b9243f'))
  }
  bodyPath(c)
  c.save()
  c.fillStyle = grad(c, -130, 30, ...fur)
  c.fill()
  c.clip()
  // 右側陰影與左上受光
  oval(c, 62, -40, 34, 90, 'rgba(70, 25, 45, 0.17)')
  oval(c, -30, -108, 24, 12, 'rgba(255, 255, 255, 0.38)', 0, -0.5)
  oval(c, 0, 4, 35, 42, type === 'gold' ? '#fff9d6' : '#fbe3c0')
  c.beginPath()
  for (const s of [-1, 1]) for (let i = 0; i < 2; i += 1) {
    c.moveTo(s * 55, -34 + i * 15); c.lineTo(s * 45, -30 + i * 15)
  }
  paint(c, null, 3.5, 'rgba(74, 42, 53, 0.45)')
  c.restore()
  bodyPath(c)
  paint(c, null, 5.5)

  // 口鼻
  oval(c, -12, -53, 17, 13, '#fff1d8')
  oval(c, 12, -53, 17, 13, '#fff1d8')
  oval(c, -40, -58, 9, 6, 'rgba(255, 95, 110, 0.5)')
  oval(c, 40, -58, 9, 6, 'rgba(255, 95, 110, 0.5)')
  if (mood === 'hit') {
    oval(c, 0, -37, 11, 9, '#8c2f43', 4)
    oval(c, 5, -31, 7, 9, '#ff8b98', 3.5, 0.3)
  } else if (mood === 'taunt') {
    c.beginPath(); c.moveTo(-15, -46); c.quadraticCurveTo(0, -28, 15, -46); c.closePath()
    paint(c, '#8c2f43', 4)
    c.beginPath(); c.ellipse(2, -35 + Math.sin(time * 18) * 2, 7, 11, 0, 0, TAU)
    paint(c, '#ff8b98', 3.5)
  } else if (mood === 'worry') {
    oval(c, 0, -39, 6, 7, '#8c2f43', 4)
  } else {
    c.beginPath(); c.rect(-8, -45, 16, 13); paint(c, '#fff', 3.5)
    c.beginPath(); c.moveTo(0, -45); c.lineTo(0, -33); c.moveTo(-15, -46); c.quadraticCurveTo(-7, -39, 0, -46); c.quadraticCurveTo(7, -39, 15, -46)
    paint(c, null, 4)
  }
  oval(c, 0, -62, 12, 9, '#ff7d92', 4.5)
  oval(c, -4, -65, 4, 2.4, 'rgba(255, 255, 255, 0.85)')
  c.beginPath()
  for (const s of [-1, 1]) { c.moveTo(s * 33, -52); c.lineTo(s * 56, -56); c.moveTo(s * 33, -46); c.lineTo(s * 55, -43) }
  paint(c, null, 2.6, 'rgba(74, 42, 53, 0.7)')
  eyes(c, mood, look, blink)

  if (type === 'helmet' && hp > 1) drawHelmet(c, 0, -106)
  if (type === 'gold') {
    star(c, 0, -139, 21, '#fff27a', 5, Math.sin(time * 5) * 0.2)
    oval(c, -5, -145, 4, 3, '#fff')
  }
  if (type === 'king') {
    drawCrown(c, 0, -122 + (mood === 'hit' ? -14 : 0), 1, Math.sin(time * 4) * 0.05)
    c.beginPath()
    c.moveTo(0, -50); c.bezierCurveTo(-14, -60, -32, -52, -44, -62); c.bezierCurveTo(-42, -42, -16, -34, 0, -45)
    c.bezierCurveTo(16, -34, 42, -42, 44, -62); c.bezierCurveTo(32, -52, 14, -60, 0, -50)
    paint(c, '#fff3e0', 4)
    oval(c, 0, -62, 12, 9, '#ff7d92', 4.5)
  }
  line = INK
}

export function drawPaws(c, type) {
  const fur = FUR[type]
  line = EDGE[type]
  for (const s of [-1, 1]) {
    oval(c, s * 42, 12, 16, 12, fur[1], 5)
    c.beginPath()
    c.moveTo(s * 42 - 5, 14); c.lineTo(s * 42 - 5, 21); c.moveTo(s * 42 + 5, 14); c.lineTo(s * 42 + 5, 21)
    paint(c, null, 3)
  }
  line = INK
}

export function drawHelmet(c, x, y, rot = 0) {
  c.save()
  c.translate(x, y)
  c.rotate(rot)
  c.beginPath(); c.moveTo(-50, 4); c.bezierCurveTo(-48, -50, 48, -50, 50, 4); c.closePath()
  paint(c, grad(c, -40, 6, '#ffe169', '#f5a81c'))
  c.beginPath(); c.moveTo(-11, 2); c.lineTo(-9, -39); c.quadraticCurveTo(0, -44, 9, -39); c.lineTo(11, 2); c.closePath()
  paint(c, '#fff0a8', 4)
  c.beginPath(); c.moveTo(-60, 3); c.quadraticCurveTo(0, -9, 60, 3); c.quadraticCurveTo(62, 13, 52, 13); c.quadraticCurveTo(0, 3, -52, 13); c.quadraticCurveTo(-62, 13, -60, 3)
  paint(c, '#f5a81c')
  oval(c, -29, -20, 5, 9, 'rgba(255, 255, 255, 0.8)', 0, 0.5)
  c.restore()
}

export function drawCrown(c, x, y, k = 1, rot = 0) {
  c.save()
  c.translate(x, y)
  c.rotate(rot)
  c.scale(k, k)
  c.beginPath()
  c.moveTo(-34, 6); c.lineTo(-42, -32); c.lineTo(-20, -14); c.lineTo(0, -44); c.lineTo(20, -14); c.lineTo(42, -32); c.lineTo(34, 6)
  c.quadraticCurveTo(0, 14, -34, 6)
  c.closePath()
  paint(c, grad(c, -40, 10, '#fff39a', '#ffb81f'))
  oval(c, 0, -46, 6, 6, '#ff5f6d', 4)
  oval(c, -42, -34, 5, 5, '#5fd0ff', 4)
  oval(c, 42, -34, 5, 5, '#5fd0ff', 4)
  oval(c, 0, -6, 7, 6, '#ff5f6d', 3.5)
  oval(c, -20, -5, 4, 4, '#7be08c', 3)
  oval(c, 20, -5, 4, 4, '#7be08c', 3)
  c.restore()
}

// 不能打的小雞
export function drawChick(c, { mood = 'idle', time = 0, blink = false }) {
  line = EDGE.chick
  const flap = mood === 'hit' ? 1.1 : Math.sin(time * 14) * 0.25
  for (const s of [-1, 1]) {
    c.save(); c.translate(s * 44, -44); c.rotate(s * (-0.5 - flap))
    oval(c, s * 8, 6, 13, 21, '#ffd84a', 5)
    c.restore()
  }
  c.beginPath()
  c.moveTo(-46, 30); c.bezierCurveTo(-62, -40, -48, -104, -8, -106)
  c.quadraticCurveTo(-12, -122, -2, -126); c.quadraticCurveTo(0, -116, 3, -112); c.quadraticCurveTo(10, -122, 18, -118); c.quadraticCurveTo(12, -110, 12, -105)
  c.bezierCurveTo(50, -102, 62, -40, 46, 30); c.closePath()
  paint(c, grad(c, -110, 20, '#fff7a8', '#ffd84a', '#f7b52c'), 5.5)
  oval(c, -24, -88, 16, 8, 'rgba(255, 255, 255, 0.6)', 0, -0.5)
  if (mood === 'hit') {
    c.beginPath()
    for (const s of [-1, 1]) { c.moveTo(s * 32, -80); c.lineTo(s * 16, -72); c.lineTo(s * 32, -63) }
    paint(c, null, 5.5)
    for (const s of [-1, 1]) oval(c, s * 40, -48, 6, 10, '#8fdcff', 3)
  } else if (blink) {
    c.beginPath()
    for (const s of [-1, 1]) { c.moveTo(s * 31, -72); c.quadraticCurveTo(s * 23, -66, s * 15, -72) }
    paint(c, null, 5)
  } else {
    for (const s of [-1, 1]) { oval(c, s * 23, -72, 8, 10, '#38202c'); oval(c, s * 23 - 2.5, -76, 3.4, 3.8, '#fff') }
  }
  oval(c, -38, -57, 8, 5.5, 'rgba(255, 120, 90, 0.55)')
  oval(c, 38, -57, 8, 5.5, 'rgba(255, 120, 90, 0.55)')
  c.beginPath(); c.moveTo(-13, -60); c.quadraticCurveTo(0, -70, 13, -60); c.quadraticCurveTo(0, mood === 'hit' ? -36 : -46, -13, -60)
  paint(c, '#ff9a3c', 4.5)
  // 紅色圍巾上的禁止記號，讓人一眼看懂不能打
  c.beginPath(); c.moveTo(-50, -32); c.quadraticCurveTo(0, -16, 50, -32); c.lineTo(51, -17); c.quadraticCurveTo(0, 0, -51, -17); c.closePath()
  paint(c, '#ff5a5f', 4.5)
  oval(c, 0, -14, 14, 14, '#fff', 4.5)
  c.beginPath(); c.moveTo(-6, -20); c.lineTo(6, -8); c.moveTo(6, -20); c.lineTo(-6, -8)
  paint(c, null, 5, '#e8313c')
  line = INK
}

export function drawBomb(c, { time = 0, danger = 0, rot = 0 }) {
  c.save()
  c.rotate(rot)
  const p = 1 + Math.sin(time * (14 + danger * 36)) * 0.05 * (1 + danger)
  c.scale(p, p)
  c.beginPath(); c.moveTo(12, -44); c.quadraticCurveTo(20, -72, 40, -62)
  paint(c, null, 12); paint(c, null, 6, '#e9c08a')
  const g = c.createRadialGradient(-16, -18, 4, 0, 0, 52)
  const hot = danger > 0.55 && Math.sin(time * 40) > 0
  g.addColorStop(0, hot ? '#ffb0a0' : '#8d86b8')
  g.addColorStop(0.5, hot ? '#ff5a4a' : '#4d4775')
  g.addColorStop(1, hot ? '#b81f2e' : '#2b2745')
  c.beginPath(); c.arc(0, 0, 47, 0, TAU); paint(c, g, 6)
  c.beginPath(); c.rect(2, -56, 22, 14); paint(c, '#77709e', 5)
  oval(c, -20, -22, 10, 6, 'rgba(255, 255, 255, 0.85)', 0, -0.7)
  for (const s of [-1, 1]) {
    oval(c, s * 15, 2, 8, 10, '#fff')
    oval(c, s * 13, 4, 4, 5.5, '#2b1522')
  }
  c.beginPath(); c.moveTo(-28, -12); c.lineTo(-8, -5); c.moveTo(28, -12); c.lineTo(8, -5)
  paint(c, null, 5.5, '#1c1730')
  c.beginPath(); c.moveTo(-14, 24); c.quadraticCurveTo(0, 14, 14, 24); paint(c, null, 5, '#fff')
  star(c, 42, -63, 17 + Math.sin(time * 50) * 5, '#ffdf4a', 0, time * 9, 6)
  star(c, 42, -63, 8, '#fff', 0, -time * 9, 6)
  c.restore()
}

/* ---------- 木槌 ---------- */

// 原點在槌頭敲擊面的中心；握把往外下方延伸
export function drawHammer(c, id, tier, time) {
  const t = TEAM[id]
  c.beginPath(); c.moveTo(6, -46); c.lineTo(128, -40)
  paint(c, null, 24); paint(c, null, 14, '#e2a45f')
  c.beginPath(); c.moveTo(92, -42); c.lineTo(126, -40)
  paint(c, null, 14, t.dark)
  c.beginPath(); c.roundRect(-36, -92, 72, 92, 16)
  const g = c.createLinearGradient(-36, 0, 36, 0)
  g.addColorStop(0, t.light); g.addColorStop(0.35, t.main); g.addColorStop(1, t.dark)
  paint(c, g, 6)
  for (const y of [-92, -20]) {
    c.beginPath(); c.roundRect(-42, y, 84, 20, 9)
    paint(c, tier >= 3 ? `hsl(${(time * 420) % 360} 95% 70%)` : tier === 2 ? '#ffb02e' : '#ffe08a', 5.5)
  }
  star(c, 0, -46, 17, '#fff6c9', 4.5)
  oval(c, -25, -58, 4, 11, 'rgba(255, 255, 255, 0.75)')
}

/* ---------- 洞口 ---------- */

export function drawHoleBack(c) {
  oval(c, 0, 16, 104, 50, 'rgba(30, 70, 40, 0.28)')
  c.beginPath()
  c.moveTo(-98, 18); c.bezierCurveTo(-96, -24, -52, -40, 0, -38); c.bezierCurveTo(52, -40, 96, -24, 98, 18); c.closePath()
  paint(c, grad(c, -40, 20, '#c98a5a', '#a8663f'), 5.5)
  oval(c, -58, -14, 8, 5, '#e0a878', 0, -0.5)
  oval(c, 66, -8, 6, 4, '#e0a878', 0, 0.5)
  oval(c, 0, 0, 72, 27, grad(c, -27, 27, '#2c1524', '#5b3038'), 5)
}
export function clipHole(c) {
  c.beginPath()
  c.moveTo(-170, -420); c.lineTo(170, -420); c.lineTo(170, 0); c.lineTo(70, 0)
  c.ellipse(0, 0, 70, 25, 0, 0, Math.PI)
  c.lineTo(-170, 0)
  c.closePath()
  c.clip()
}
export function drawHoleFront(c) {
  c.beginPath()
  c.moveTo(-98, 14)
  c.quadraticCurveTo(-90, 0, -71, 2)
  c.ellipse(0, 0, 71, 27, 0, Math.PI, 0, true)
  c.quadraticCurveTo(90, 0, 98, 14)
  c.bezierCurveTo(98, 46, 52, 62, 0, 62); c.bezierCurveTo(-52, 62, -98, 46, -98, 14)
  c.closePath()
  paint(c, grad(c, 0, 62, '#dc9f6c', '#a9683f'), 5.5)
  oval(c, -72, 24, 10, 6, '#f0bd8c', 0, 0.5)
  oval(c, 78, 26, 7, 5, '#8d5231', 0, -0.4)
  oval(c, 56, 42, 9, 5, '#8d5231', 0, -0.3)
}
export function drawKeycap(c, id, label, pressed) {
  const t = TEAM[id]
  c.save()
  c.translate(0, 46 + (pressed ? 5 : 0))
  c.beginPath(); c.roundRect(-23, -19, 46, pressed ? 40 : 45, 11); paint(c, t.dark, 5)
  c.beginPath(); c.roundRect(-23, -19, 46, 37, 11); paint(c, pressed ? t.light : '#fffaf0', 5)
  c.fillStyle = pressed ? INK : t.dark
  c.font = '900 27px "Noto Sans TC", "Microsoft JhengHei", system-ui, sans-serif'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillText(label, 0, 1)
  c.restore()
}
export function drawMud(c, k, seed) {
  c.save()
  const s = 0.4 + 0.6 * k
  c.scale(s, s)
  c.beginPath()
  const n = 11
  for (let i = 0; i <= n; i += 1) {
    const a = (i / n) * TAU
    const wob = 1 + 0.22 * Math.sin((i % n) * 2.7 + seed)
    const x = Math.cos(a) * 86 * wob
    const y = -22 + Math.sin(a) * 52 * wob
    if (i) c.quadraticCurveTo(Math.cos(a - 0.29) * 104, -22 + Math.sin(a - 0.29) * 64, x, y)
    else c.moveTo(x, y)
  }
  c.closePath()
  paint(c, grad(c, -80, 40, '#8f6048', '#5b3630'), 6)
  oval(c, -34, -44, 18, 8, 'rgba(255, 235, 210, 0.55)', 0, -0.4)
  oval(c, 24, -8, 10, 6, 'rgba(60, 25, 30, 0.4)')
  oval(c, 38, -38, 6, 5, 'rgba(255, 235, 210, 0.4)')
  c.restore()
}

/* ---------- 背景（暫代，畫風定案後整段換掉） ---------- */

export function drawSky(c) {
  c.fillStyle = grad(c, 0, 300, '#4a86b8', '#9cc8d8')
  c.fillRect(0, 0, 1600, 900)
}
export function drawLand(c) {
  c.fillStyle = grad(c, 250, 900, '#6fa35c', '#477a46')
  c.fillRect(0, 256, 1600, 644)
}
export function drawField(c) {
  for (const id of [0, 1]) {
    const x = id ? 1190 : 410
    c.beginPath(); c.moveTo(x - 296, 306); c.lineTo(x + 296, 306); c.lineTo(x + 366, 876); c.lineTo(x - 366, 876); c.closePath()
    paint(c, '#86b86c', 7, TEAM[id].main)
  }
  c.beginPath(); c.moveTo(800, 270); c.lineTo(800, 900); paint(c, null, 10, '#7a4a35')
}
