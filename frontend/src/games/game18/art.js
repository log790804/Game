// 拔槍對決的所有美術：帽子、槍、會生氣的子彈、招牌與西部小鎮。
// 只負責「畫」，不含任何動作或規則；想換畫風只需要改這個檔案。
import { cel, mixHex, rgba, stroke } from '@/shared/arcade2d/paint'
import { FONT } from '@/shared/arcade2d/fx'

export const TEAM = [
  { main: '#ff5f93', light: '#ffb4cd', line: '#7d1f4b' },
  { main: '#3f9dff', light: '#a9dbff', line: '#17306f' }
]
const GOLD = { fill: ['#fff2a8', '#ffc83c', '#e88a1e'], line: '#8a4a12' }
const WOOD = { fill: ['#e0a062', '#b8743f'], line: '#5a2f28' }

// ---- 角色配件 ----  原點在帽簷中央
export function drawHat(x, id) {
  const c = id === 0
    ? { fill: ['#ff9a7c', '#e8485f', '#b52a55'], line: '#5f1535', shade: 'rgba(120,16,64,.4)' }
    : { fill: ['#7a8fd8', '#4358a8', '#2c3a7c'], line: '#161f4e', shade: 'rgba(16,20,80,.42)' }
  cel(x, 'M -124 -6 C -112 -34 -80 -14 -50 -14 L 52 -14 C 84 -14 112 -36 126 -8 C 118 24 62 32 0 32 C -62 32 -116 24 -124 -6 Z', { fill: c.fill, y: [-24, 34], line: c.line, lw: 4.5, dark: [['M -130 12 Q 0 26 130 8 L 130 50 L -130 50 Z', c.shade]], light: [['M -108 -10 Q -84 -20 -52 -8 Q -84 -4 -108 -2 Z', 'rgba(255,255,255,.4)']] })
  cel(x, 'M -58 2 C -66 -52 -54 -96 -30 -92 Q -4 -78 24 -95 C 52 -100 66 -52 60 2 Q 0 16 -58 2 Z', { fill: c.fill, y: [-98, 6], line: c.line, lw: 4.5, dark: [['M 26 -110 Q 34 -50 20 20 L 80 20 L 80 -110 Z', c.shade], ['M -14 -88 Q -4 -62 6 -86 Z', c.shade]], light: [['M -46 -70 Q -40 -88 -24 -82 Q -38 -60 -40 -30 Q -52 -44 -46 -70 Z', 'rgba(255,255,255,.42)']] })
  cel(x, 'M -60 -24 Q 0 -8 61 -24 L 60 2 Q 0 17 -58 2 Z', { fill: id === 0 ? ['#fff3c0', '#ffc94a'] : ['#d9f3ff', '#6fcbff'], y: [-22, 10], line: c.line, lw: 3.4 })
  if (id === 0) {
    for (let i = 0; i < 5; i += 1) { const a = i * 1.257 - 1.57; cel(x, `M ${30 + Math.cos(a) * 11 - 9} ${-10 + Math.sin(a) * 11} a 9 9 0 1 0 18 0 a 9 9 0 1 0 -18 0 Z`, { fill: ['#ffffff', '#ffd3e0'], y: [-30, 10], line: '#a03a62', lw: 2.4 }) }
    cel(x, 'M 24 -10 a 6 6 0 1 0 12 0 a 6 6 0 1 0 -12 0 Z', { ...GOLD, y: [-16, -4], lw: 2 })
  } else {
    let d = ''
    for (let i = 0; i < 10; i += 1) { const a = (i * Math.PI) / 5 - 1.571; const r = i % 2 ? 9 : 20; d += `${i ? 'L' : 'M'} ${24 + Math.cos(a) * r} ${-12 + Math.sin(a) * r} ` }
    cel(x, `${d}Z`, { ...GOLD, y: [-32, 8], lw: 2.8 })
    cel(x, 'M -40 -8 C -84 -30 -92 -76 -74 -104 C -52 -84 -32 -48 -30 -10 Z', { fill: ['#e4fbff', '#6fcbff', '#2f7fe0'], y: [-104, -8], line: '#17306f', lw: 3.4 })
    stroke(x, 'M -72 -92 Q -62 -50 -36 -14', 'rgba(23,48,111,.5)', 2.4)
  }
}

// 左輪：原點在握把，往 +x 是槍口
export function drawGun(x, id) {
  const c = TEAM[id]
  cel(x, 'M -16 -8 L 12 -8 Q 10 12 4 34 Q -10 42 -24 34 Q -14 12 -16 -8 Z', { fill: ['#d08a55', '#8a4d30'], y: [-8, 38], line: '#3f1f18', lw: 4, light: [['M -10 -4 Q -8 14 -15 30 L -9 32 Q -2 14 -2 -4 Z', 'rgba(255,225,180,.5)']] })
  stroke(x, 'M 12 2 Q 30 8 30 -10', '#4a3a66', 5)
  cel(x, 'M -20 -34 Q -28 -36 -26 -44 L -12 -38 L 104 -38 L 104 -16 L 34 -14 L 32 -6 L -18 -6 Q -24 -20 -20 -34 Z', { fill: ['#ffffff', '#c9d2f2', '#8b95c9'], y: [-38, -6], line: '#38305e', lw: 4, dark: [['M -30 -18 L 110 -24 L 110 0 L -30 0 Z', 'rgba(80,80,160,.35)']] })
  cel(x, 'M 0 -42 L 34 -42 Q 40 -26 34 -8 L 0 -8 Q -6 -26 0 -42 Z', { fill: [c.light, c.main], y: [-42, -8], line: c.line, lw: 3.6 })
  stroke(x, 'M 2 -31 L 34 -31 M 2 -19 L 34 -19', rgba(c.line, 0.65), 3)
  cel(x, 'M 88 -44 L 108 -44 L 108 -12 L 88 -12 Z', { ...GOLD, y: [-44, -12], lw: 3 })
}
export function drawHolster(x) {
  cel(x, 'M -20 -16 L 20 -14 L 14 28 Q 2 38 -11 28 Z', { ...WOOD, y: [-16, 32], lw: 3.6, light: [['M -14 -10 L -8 24 L -4 26 L -6 -10 Z', 'rgba(255,230,180,.45)']] })
  stroke(x, 'M -13 -7 L 13 -5 L 9 23 M -13 -7 L -7 23', '#ffe0a0', 2)
}

// 子彈有表情：普通是隊伍色、黃金子彈更大更兇
export function drawBullet(x, kind) {
  const c = kind === 2 ? { fill: ['#fff7c0', '#ffc62e', '#e07a14'], line: '#7d3b0c' } : { fill: [TEAM[kind].light, TEAM[kind].main, mixHex(TEAM[kind].main, TEAM[kind].line, 0.45)], line: TEAM[kind].line }
  cel(x, 'M -46 -26 L 6 -26 C 34 -26 52 -12 58 0 C 52 12 34 26 6 26 L -46 26 Z', { fill: c.fill, y: [-26, 26], line: c.line, lw: 5, dark: [['M -50 8 Q 10 14 60 0 L 60 40 L -50 40 Z', rgba(c.line, 0.35)]], light: [['M -38 -19 L 6 -19 Q 26 -18 38 -9 Q 10 -13 -38 -11 Z', 'rgba(255,255,255,.75)']] })
  cel(x, 'M -58 -28 L -38 -28 L -38 28 L -58 28 Z', { ...GOLD, y: [-28, 28], lw: 4 })
  for (const px of [6, 32]) {
    x.fillStyle = '#fff'; x.beginPath(); x.ellipse(px, -2, 9, 11, 0, 0, 7); x.fill()
    x.fillStyle = '#3a1838'; x.beginPath(); x.ellipse(px + 3, 0, 4.6, 6.4, 0, 0, 7); x.fill()
  }
  stroke(x, 'M -6 -16 L 14 -9 M 44 -14 L 26 -9', '#3a1838', 5)
  stroke(x, 'M 14 16 Q 20 10 28 15', '#3a1838', 4)
}

// ---- 訊號招牌 ----
export function drawSign(x, text, style) {
  const s = { real: [['#fff6b8', '#ffc83c', '#f08a24'], '#7a3010', '#d3203a'], red: [['#ff9d86', '#e0454a', '#a82848'], '#54122c', '#fff3d0'] }[style]
  stroke(x, 'M -190 -96 L -170 -330 M 190 -96 L 170 -330', '#5a2f28', 20)
  stroke(x, 'M -190 -96 L -170 -330 M 190 -96 L 170 -330', '#d9a368', 11)
  cel(x, 'M -304 -96 L -262 -106 L -40 -99 L 60 -107 L 300 -97 L 312 -60 L 300 -10 L 310 60 L 298 100 L 90 94 L -30 104 L -298 97 L -312 40 L -298 -20 Z', { ...WOOD, y: [-106, 104], lw: 8, inner: () => { for (const y of [-34, 34]) stroke(x, `M -320 ${y} Q 0 ${y + 6} 320 ${y - 2}`, 'rgba(90,47,40,.6)', 5); for (let i = 0; i < 26; i += 1) stroke(x, `M ${-300 + ((i * 97) % 580)} ${-88 + ((i * 53) % 180)} q 26 4 ${40 + ((i * 31) % 50)} 0`, 'rgba(90,47,40,.25)', 3) } })
  cel(x, 'M -274 -74 L 274 -76 L 282 74 L -278 78 Z', { fill: s[0], y: [-76, 78], line: s[1], lw: 5, light: [['M -264 -66 L 264 -68 L 262 -40 Q 0 -30 -264 -38 Z', 'rgba(255,255,255,.4)']] })
  for (const [px, py] of [[-290, -84], [290, -84], [-290, 86], [290, 86]]) cel(x, `M ${px - 9} ${py} a 9 9 0 1 0 18 0 a 9 9 0 1 0 -18 0 Z`, { ...GOLD, y: [py - 9, py + 9], lw: 3 })
  x.font = `900 132px ${FONT}`
  x.textAlign = 'center'
  x.textBaseline = 'middle'
  x.lineWidth = 26; x.strokeStyle = s[1]; x.strokeText(text, 22, 6)
  x.lineWidth = 11; x.strokeStyle = '#fff'; x.strokeText(text, 22, 2)
  x.fillStyle = s[2]
  x.fillText(text, 22, 2)
}
export function drawRays(x) {
  for (let i = 0; i < 16; i += 1) {
    const a = (i * Math.PI) / 8
    const g = x.createRadialGradient(0, 0, 40, 0, 0, 400)
    g.addColorStop(0, 'rgba(255,240,150,.95)'); g.addColorStop(1, 'rgba(255,190,60,0)')
    x.fillStyle = g
    x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(a - 0.1) * 400, Math.sin(a - 0.1) * 400); x.lineTo(Math.cos(a + 0.1) * 400, Math.sin(a + 0.1) * 400); x.fill()
  }
}

// ---- 干擾 ----
export function drawTumbleweed(x) {
  x.fillStyle = 'rgba(150,96,44,.5)'
  x.beginPath(); x.arc(0, 0, 76, 0, 7); x.fill()
  for (const [c, w, o] of [['#6b3d22', 8, 0], ['#b8793c', 5, 2], ['#ecc078', 3, 4]]) {
    for (let i = 0; i < 17; i += 1) {
      const a = i * 2.4 + o
      const r = 34 + ((i * 17) % 44)
      x.strokeStyle = c; x.lineWidth = w
      x.beginPath(); x.ellipse(Math.cos(a) * 14, Math.sin(a) * 14, r, r * (0.35 + ((i * 7) % 5) * 0.12), a, 0, 4.6); x.stroke()
    }
  }
}
export function drawCrow(x, up) {
  const c = { fill: ['#7a6aa8', '#3d3262'], line: '#1f1838' }
  cel(x, 'M -40 6 L -96 -4 L -84 14 L -98 28 L -36 24 Z', { ...c, y: [-10, 30], lw: 4 })
  cel(x, 'M -48 10 C -40 -26 14 -34 40 -30 C 66 -36 80 -14 70 2 C 50 36 -20 44 -48 10 Z', { ...c, y: [-34, 38], lw: 4.5 })
  cel(x, 'M 68 -18 L 104 -8 L 68 2 Z', { ...GOLD, y: [-18, 4], lw: 3.4 })
  x.fillStyle = '#fff'; x.beginPath(); x.arc(54, -14, 10, 0, 7); x.fill()
  x.fillStyle = '#1f1838'; x.beginPath(); x.arc(57, -13, 5, 0, 7); x.fill()
  cel(x, up ? 'M -24 -6 C -52 -56 -44 -100 -22 -112 C 0 -92 26 -50 20 -4 Z' : 'M -24 0 C -48 30 -44 70 -30 86 C 2 72 24 36 20 2 Z', { ...c, y: up ? [-112, 0] : [0, 86], lw: 4.5 })
}

// ---- 觀眾 ----  原點在下緣，會躲進掩體後面
export function drawFan(x, kind) {
  const [a, b, line] = [['#ffd9a0', '#e89a54', '#6b3a24'], ['#ffffff', '#d9cfe8', '#5e4a78'], ['#d9a878', '#96603f', '#4a2a20'], ['#c9f0a8', '#6fb868', '#28563c']][kind]
  const fur = { fill: [a, b], line }
  if (kind === 1) for (const s of [-1, 1]) cel(x, `M ${s * 16} -92 C ${s * 10} -150 ${s * 44} -156 ${s * 40} -86 Z`, { ...fur, y: [-150, -86], lw: 4, light: [[`M ${s * 22} -96 C ${s * 20} -134 ${s * 36} -138 ${s * 33} -92 Z`, '#ffb4c6']] })
  else if (kind === 3) cel(x, 'M -6 -98 L -14 -128 L 0 -118 L 10 -134 L 12 -98 Z', { fill: ['#ffb4d0', '#ff6f9c'], y: [-134, -98], line: '#8a2a50', lw: 3 })
  else for (const s of [-1, 1]) cel(x, kind === 0 ? `M ${s * 20} -88 L ${s * 46} -128 L ${s * 56} -70 Z` : `M ${s * 38 - 18} -90 a 18 18 0 1 0 36 0 a 18 18 0 1 0 -36 0 Z`, { ...fur, y: [-128, -70], lw: 4 })
  cel(x, 'M -58 0 C -70 -70 -44 -106 0 -106 C 44 -106 70 -70 58 0 Z', { ...fur, y: [-106, 0], lw: 4.5, dark: [['M 30 -110 Q 52 -50 34 10 L 80 10 L 80 -110 Z', rgba(line, 0.2)]] })
  x.fillStyle = 'rgba(255,110,120,.45)'
  for (const s of [-1, 1]) { x.beginPath(); x.ellipse(s * 38, -44, 10, 6, 0, 0, 7); x.fill() }
  for (const s of [-1, 1]) { x.fillStyle = '#3a1838'; x.beginPath(); x.ellipse(s * 21, -60, 7, 10, 0, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(s * 21 - 2, -64, 3, 0, 7); x.fill() }
  stroke(x, 'M -7 -44 Q 0 -36 7 -44', line, 3.4)
  cel(x, 'M -52 -22 Q 0 -6 52 -22 L 56 0 L -56 0 Z', { fill: ['#ff7a5c', '#d1453f'], y: [-22, 0], line: '#7a1f2c', lw: 3.4 })
}

// ---- 場景 ----
export function drawSky(x) {
  const g = x.createLinearGradient(0, 0, 0, 512)
  ;[['#3f8fe0', 0], ['#79c0ee', 0.26], ['#c9e6e4', 0.45], ['#ffe6b4', 0.6], ['#ffc78a', 0.74], ['#ffb07c', 1]].forEach(([c, a]) => g.addColorStop(a, c))
  x.fillStyle = g
  x.fillRect(0, 0, 64, 512)
}
export function drawMesas(x, n) {
  const mesa = (cx, base, w, h, tones) => {
    const d = `M ${cx - w} ${base} Q ${cx - w * 0.72} ${base - h * 0.3} ${cx - w * 0.62} ${base - h * 0.55} L ${cx - w * 0.56} ${base - h * 0.95} Q ${cx - w * 0.3} ${base - h * 1.05} ${cx} ${base - h} Q ${cx + w * 0.34} ${base - h * 1.04} ${cx + w * 0.52} ${base - h * 0.93} L ${cx + w * 0.6} ${base - h * 0.5} Q ${cx + w * 0.74} ${base - h * 0.26} ${cx + w} ${base} Z`
    cel(x, d, { fill: tones, y: [base - h, base], inner: () => {
      for (let i = 0; i < 7; i += 1) { x.fillStyle = i % 2 ? 'rgba(255,235,190,.2)' : 'rgba(150,60,80,.13)'; x.fillRect(cx - w, base - h + i * h * 0.13 + n.R(-4, 4), w * 2, h * 0.055) }
      x.fillStyle = 'rgba(130,50,90,.2)'
      x.fill(new Path2D(`M ${cx + w * 0.18} ${base - h * 1.1} Q ${cx + w * 0.1} ${base - h * 0.5} ${cx + w * 0.3} ${base} L ${cx + w} ${base} L ${cx + w} ${base - h * 1.1} Z`))
      for (let i = 0; i < 12; i += 1) stroke(x, `M ${cx + n.R(-w * 0.55, w * 0.55)} ${base - h * n.R(0.5, 0.95)} q ${n.R(-6, 6)} ${h * 0.14} 0 ${h * 0.3}`, 'rgba(140,55,80,.18)', n.R(2, 6))
    } })
  }
  mesa(-1180, 420, 420, 420, ['#e9b9a8', '#f3cfb0'])
  mesa(1240, 420, 380, 470, ['#e9b9a8', '#f3cfb0'])
  mesa(-420, 430, 330, 260, ['#e6a893', '#f3c9a6'])
  mesa(560, 430, 420, 330, ['#e6a893', '#f3c9a6'])
  cel(x, 'M -1800 500 L -1800 380 Q -1200 300 -640 372 Q 0 420 620 356 Q 1240 300 1800 384 L 1800 500 Z', { fill: ['#eebb8a', '#f6d6a0'], y: [310, 480] })
  // 地平線霧氣
  const g = x.createLinearGradient(0, 240, 0, 470)
  g.addColorStop(0, 'rgba(255,226,176,0)'); g.addColorStop(1, 'rgba(255,226,176,.85)')
  x.globalCompositeOperation = 'source-atop'
  x.fillStyle = g
  x.fillRect(-1800, 240, 3600, 260)
}

function planks(x, x0, y0, w, h, tones, line) {
  cel(x, `M ${x0} ${y0} h ${w} v ${h} h ${-w} Z`, { fill: tones, y: [y0, y0 + h], line, lw: 6, inner: () => {
    for (let y = y0 + 26; y < y0 + h; y += 26) { stroke(x, `M ${x0} ${y} h ${w}`, rgba(line, 0.35), 3); stroke(x, `M ${x0} ${y + 4} h ${w}`, 'rgba(255,245,210,.22)', 2.4) }
    x.fillStyle = rgba(line, 0.2)
    x.fillRect(x0 + w * 0.84, y0, w * 0.2, h)
  } })
}
function windowAt(x, px, py, w, h) {
  cel(x, `M ${px - w / 2} ${py} h ${w} v ${h} h ${-w} Z`, { fill: ['#8a4f6a', '#ffcf6a', '#ffe9a0'], y: [py - h * 0.4, py + h], line: '#5a2f28', lw: 6 })
  stroke(x, `M ${px} ${py} v ${h} M ${px - w / 2} ${py + h / 2} h ${w}`, '#f0c890', 6)
  cel(x, `M ${px - w / 2 - 9} ${py + h} h ${w + 18} v 13 h ${-w - 18} Z`, { ...WOOD, y: [py + h, py + h + 13], lw: 4 })
}
function building(x, n, { x: bx, w, h, tones, line, name, roof, swing }) {
  x.save()
  x.translate(bx, 0)
  planks(x, -w / 2, -h, w, h, tones, line)
  // 階梯狀假立面
  const t = w * 0.5
  cel(x, `M ${-w / 2 - 14} ${-h + 6} L ${-w / 2 - 14} ${-h - 44} L ${-t * 0.62} ${-h - 44} Q ${-t * 0.58} ${-h - 122} 0 ${-h - 128} Q ${t * 0.58} ${-h - 122} ${t * 0.62} ${-h - 44} L ${w / 2 + 14} ${-h - 44} L ${w / 2 + 14} ${-h + 6} Z`, { fill: [mixHex(roof, '#fff2c0', 0.45), roof], y: [-h - 128, -h + 6], line, lw: 6, light: [[`M ${-w / 2 - 14} ${-h - 44} h ${w + 28} v 10 h ${-w - 28} Z`, 'rgba(255,255,255,.4)']] })
  if (name) {
    x.font = `900 66px ${FONT}`
    x.textAlign = 'center'; x.textBaseline = 'middle'
    x.lineWidth = 14; x.strokeStyle = line; x.strokeText(name, 0, -h - 58)
    x.fillStyle = '#fff3cf'; x.fillText(name, 0, -h - 58)
  }
  windowAt(x, -w * 0.29, -h + 60, w * 0.19, 92)
  windowAt(x, w * 0.29, -h + 60, w * 0.19, 92)
  // 遮雨棚
  const ay = -250
  cel(x, `M ${-w / 2 - 34} ${ay + 34} L ${-w / 2 + 10} ${ay - 34} L ${w / 2 - 10} ${ay - 34} L ${w / 2 + 34} ${ay + 34} Z`, { fill: ['#fff1d0', '#f0c890'], y: [ay - 34, ay + 34], line, lw: 6, inner: () => { for (let i = -6; i < 7; i += 2) { x.fillStyle = roof; x.fill(new Path2D(`M ${i * w * 0.08} ${ay - 40} h ${w * 0.08} l ${i * 3 + 8} 90 h ${-w * 0.09} Z`)) } } })
  // 門
  cel(x, 'M -58 0 L -58 -176 Q 0 -206 58 -176 L 58 0 Z', { fill: ['#5a2c3c', '#8a4a44'], y: [-200, 0], line, lw: 6 })
  if (swing) for (const s of [-1, 1]) cel(x, `M ${s * 4} -34 L ${s * 4} -136 Q ${s * 30} -124 ${s * 56} -146 L ${s * 56} -34 Z`, { ...WOOD, y: [-146, -34], lw: 5, inner: () => { for (let y = -120; y < -40; y += 17) stroke(x, `M ${s * 12} ${y} h ${s * 36}`, 'rgba(90,47,40,.5)', 4) } })
  for (const s of [-1, 1]) cel(x, `M ${s * (w / 2 + 12) - 9} 4 L ${s * (w / 2 + 12) - 9} ${ay + 30} h 18 L ${s * (w / 2 + 12) + 9} 4 Z`, { ...WOOD, y: [ay, 0], lw: 5 })
  planks(x, -w / 2 - 34, -18, w + 68, 26, ['#e0a868', '#a8683c'], '#5a2f28')
  x.restore()
}
export function drawTown(x, n) {
  // 水塔與風車
  const legs = (px, w, h) => { for (const s of [-1, 1]) stroke(x, `M ${px + s * w} 0 L ${px + s * w * 0.6} ${-h}`, '#5a2f28', 20); for (const s of [-1, 1]) stroke(x, `M ${px + s * w} 0 L ${px + s * w * 0.6} ${-h}`, '#c98650', 11); stroke(x, `M ${px - w} -20 L ${px + w * 0.7} ${-h * 0.8} M ${px + w} -20 L ${px - w * 0.7} ${-h * 0.8}`, '#9a5f3c', 7) }
  legs(-760, 78, 420)
  cel(x, 'M -860 -640 L -660 -640 L -672 -420 L -848 -420 Z', { fill: ['#e8a868', '#b06c44'], y: [-640, -420], line: '#5a2f28', lw: 6, inner: () => { for (let i = -850; i < -660; i += 24) stroke(x, `M ${i} -650 v 240`, 'rgba(90,47,40,.35)', 3) }, dark: [['M -716 -650 h 80 v 240 h -80 Z', 'rgba(90,40,60,.22)']] })
  for (const y of [-610, -458]) stroke(x, `M -858 ${y} h 196`, '#7d6a8f', 9)
  cel(x, 'M -880 -636 L -760 -740 L -640 -636 Z', { fill: ['#ff9d78', '#d1504f'], y: [-740, -636], line: '#6b2030', lw: 6 })
  legs(745, 58, 560)
  building(x, n, { x: -1420, w: 620, h: 500, tones: ['#ffd9a0', '#e8a468'], line: '#6b3a34', name: '小熊酒館', roof: '#e0605a', swing: true })
  building(x, n, { x: 1130, w: 470, h: 440, tones: ['#c9e8e0', '#86bcc0'], line: '#3f5868', name: '警長室', roof: '#4f86c0' })
  building(x, n, { x: 1660, w: 500, h: 540, tones: ['#ffe9b8', '#e9b872'], line: '#6b4634', name: '金庫', roof: '#e8983c' })
  // 往地面淡成塵霧
  const g = x.createLinearGradient(0, -700, 0, 20)
  g.addColorStop(0, 'rgba(255,220,170,.36)'); g.addColorStop(0.6, 'rgba(255,220,170,.16)'); g.addColorStop(1, 'rgba(255,214,160,.42)')
  x.globalCompositeOperation = 'source-atop'
  x.fillStyle = g
  x.fillRect(-2000, -900, 4000, 940)
}
export function drawWindmill(x) {
  for (let i = 0; i < 10; i += 1) {
    x.save(); x.rotate((i * Math.PI) / 5)
    cel(x, 'M 14 -6 L 116 -24 L 122 16 L 14 8 Z', { fill: ['#fff3da', '#e2b48a'], y: [-24, 16], line: '#6b3a34', lw: 4 })
    x.restore()
  }
  cel(x, 'M -17 0 a 17 17 0 1 0 34 0 a 17 17 0 1 0 -34 0 Z', { fill: ['#ff9d78', '#d1504f'], y: [-17, 17], line: '#6b2030', lw: 4 })
}
export function drawGround(x, n) {
  const { R } = n
  cel(x, 'M -2200 0 Q -1100 -20 0 -6 Q 1100 -20 2200 0 L 2200 1100 L -2200 1100 Z', { fill: ['#ffdf9e', '#f6bd74', '#dd9058', '#b56848'], y: [-10, 1000], inner: () => {
    for (let i = 0; i < 200; i += 1) {
      const py = 1000 * n.rnd() ** 1.5
      x.fillStyle = n.pick(['rgba(255,244,200,.28)', 'rgba(170,80,70,.12)', 'rgba(255,214,140,.3)'])
      x.beginPath(); x.ellipse(R(-2100, 2100), py + 8, R(50, 190) * (0.6 + py / 700), R(4, 9) * (0.6 + py / 500), 0, 0, 7); x.fill()
    }
    for (const y of [120, 176]) { stroke(x, `M -2200 ${y + 16} Q 0 ${y - 18} 2200 ${y + 16}`, 'rgba(160,80,66,.28)', 20); stroke(x, `M -2200 ${y + 27} Q 0 ${y - 7} 2200 ${y + 27}`, 'rgba(255,240,196,.45)', 5) }
  } })
  for (let i = 0; i < 80; i += 1) {
    const py = 20 + 700 * n.rnd()
    const r = R(6, 17) * (0.6 + py / 500)
    const px = R(-2100, 2100)
    cel(x, `M ${px - r} ${py} Q ${px - r * 0.8} ${py - r} ${px} ${py - r * 0.95} Q ${px + r} ${py - r * 0.7} ${px + r} ${py} Q ${px} ${py + r * 0.4} ${px - r} ${py} Z`, { fill: ['#f7dcb4', '#bf8a74'], y: [py - r, py], line: 'rgba(120,60,56,.65)', lw: 2.4 })
  }
  for (let i = 0; i < 34; i += 1) n.tuft(x, R(-2100, 2100), n.rnd() < 0.6 ? R(2, 40) : R(260, 640), R(26, 52), ['#8a7a3c', '#c4a94c', '#f0dc7c'], 6)
}
export function drawCactus(x, n) {
  const arm = (d) => { stroke(x, d, '#1f5a48', 66); stroke(x, d, '#3f9a62', 54); stroke(x, d, '#6cc472', 34); stroke(x, d, '#a5e07c', 9) }
  arm('M -92 -210 Q -92 -150 -10 -150')
  arm('M 86 -270 Q 88 -196 10 -196')
  stroke(x, 'M 0 10 L 0 -330', '#1f5a48', 98); stroke(x, 'M 0 10 L 0 -330', '#3f9a62', 86); stroke(x, 'M -7 10 L -7 -328', '#6cc472', 56); stroke(x, 'M -22 6 L -22 -324', '#a5e07c', 10); stroke(x, 'M 14 6 L 14 -324', 'rgba(31,90,72,.5)', 6)
  for (let y = -310; y < 0; y += 44) for (const px of [-36, 2, 34]) stroke(x, `M ${px} ${y} l -7 -8 M ${px} ${y} l 7 -8`, '#fff3cf', 3)
  for (const [px, py] of [[-4, -374], [-94, -238], [88, -300]]) n.flower(x, px, py, 24, '#ff7aa8')
  n.tuft(x, -50, 14, 60, ['#8a7a3c', '#c4a94c', '#f0dc7c'], 7)
  n.tuft(x, 60, 14, 48, ['#8a7a3c', '#c4a94c', '#f0dc7c'], 7)
}
export function drawBarrel(x) {
  cel(x, 'M -62 0 Q -84 -76 -62 -152 L 62 -152 Q 84 -76 62 0 Q 0 14 -62 0 Z', { fill: ['#e6a566', '#b06a40', '#8a4a38'], y: [-152, 8], line: '#4e2628', lw: 6, inner: () => { for (const px of [-36, -10, 18, 42]) stroke(x, `M ${px} -152 Q ${px * 1.3} -76 ${px} 6`, 'rgba(78,38,40,.45)', 4) }, light: [['M -52 -150 Q -70 -76 -52 0 L -38 0 Q -54 -76 -38 -150 Z', 'rgba(255,240,200,.4)']] })
  for (const y of [-122, -32]) { stroke(x, `M -72 ${y} Q 0 ${y + 13} 72 ${y}`, '#4a3f66', 17); stroke(x, `M -70 ${y - 2} Q 0 ${y + 11} 70 ${y - 2}`, '#a9a2cc', 8) }
  cel(x, 'M -62 -152 Q 0 -134 62 -152 Q 0 -172 -62 -152 Z', { fill: ['#f6c98a', '#c98650'], y: [-168, -138], line: '#4e2628', lw: 5 })
}
export function drawCrates(x) {
  const box = (px, py, s) => { planks(x, px, py - s, s, s, ['#f0bd7c', '#bf7c48'], '#5a2f28'); stroke(x, `M ${px + 6} ${py - 6} L ${px + s - 6} ${py - s + 6}`, '#5a2f28', 20); stroke(x, `M ${px + 6} ${py - 6} L ${px + s - 6} ${py - s + 6}`, '#e0a062', 11) }
  box(-120, 4, 130); box(16, 4, 104); box(-66, -126, 92)
}
// 懸賞單：雙倍懸賞回合從天上飄下來
export function drawPoster(x) {
  cel(x, 'M -40 -52 L 42 -50 L 38 54 L -42 50 Z', { fill: ['#fff1c8', '#e8c288'], y: [-52, 54], line: '#7a4a30', lw: 4 })
  x.font = `900 26px ${FONT}`; x.textAlign = 'center'; x.fillStyle = '#8a3020'; x.fillText('懸賞', 0, -22)
  cel(x, 'M -20 12 a 20 20 0 1 0 40 0 a 20 20 0 1 0 -40 0 Z', { ...GOLD, y: [-8, 32], lw: 3 })
}
export function drawCoin(x) {
  cel(x, 'M -30 0 a 30 30 0 1 0 60 0 a 30 30 0 1 0 -60 0 Z', { ...GOLD, y: [-30, 30], lw: 5, light: [['M -20 -12 Q -10 -24 8 -20 Q -10 -14 -16 2 Z', '#fff']] })
  cel(x, 'M -7 -15 h 14 v 30 h -14 Z', { fill: '#e88a1e' })
}
