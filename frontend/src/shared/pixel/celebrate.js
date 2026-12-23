// 像素風慶祝動畫：放射光芒、頒獎台、冠軍登場、獎盃、煙火與彩帶。
// 畫在低解析的 2D 畫布上再銳利放大；不依賴 Three.js，大廳與遊戲內都能用。
import { assetUrl } from '@/utils/assetUrl'
import p1 from '@/games/game19/render/p1.json'
import p2 from '@/games/game19/render/p2.json'

const HEROES = [p1, p2]
// 色階由亮到暗
const TEAM = [
  { rays: [[70, 16, 48], [128, 26, 54], [206, 58, 52]], ramp: ['#ffffff', '#ffd0b0', '#ff5a5a', '#a01c44'] },
  { rays: [[16, 30, 84], [24, 66, 142], [46, 130, 214]], ramp: ['#ffffff', '#b8ecff', '#4aa8ff', '#1c4aa8'] },
  { rays: [[48, 28, 92], [92, 54, 150], [196, 130, 56]], ramp: ['#ffffff', '#fff0a0', '#ffc83a', '#b8641c'] }
]
const RAMPS = [TEAM[0].ramp, TEAM[1].ramp, TEAM[2].ramp, ['#ffffff', '#d8ffb0', '#5fe08a', '#1c7a5a'], ['#ffffff', '#ffc8f0', '#e070ff', '#7030b0']]
const CONFETTI = [['#ff5a5a', '#a01c44'], ['#4aa8ff', '#1c4aa8'], ['#ffc83a', '#b8641c'], ['#5fe08a', '#1c7a5a'], ['#fff4e0', '#b9a8dc'], ['#e070ff', '#7030b0']]
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16)

// 獎盃：每個字元一個像素
const CUP_COLORS = { k: '#120a24', w: '#ffffff', y: '#ffe78a', g: '#ffc83a', o: '#d8842a', b: '#8a4a1c', r: '#ff5a5a' }
const CUP = [
  '....kkkkkkkkkkkkkkkk....',
  '...kwyyyyyyyyyyyyygok...',
  '...kkkkkkkkkkkkkkkkkk...',
  '.kkkgwyyyyggggggggookkk.',
  'kgyokgwyyyggggggggokygok',
  'kgkkkgwyyygggrggggokkkgk',
  'kgk.kgwyygggrrrgggok.kgk',
  'kgk.kgwyygrrrrrrrgok.kgk',
  'kgokkgwyyggrrrrrggokkgok',
  '.kgokgwyyggrrrrrggokgok.',
  '..kgkkgwyygrrgrrgokkgk..',
  '...kkkgwyyggggggookkk...',
  '.....kkgwyggggookk......',
  '......kkgwyggookk.......',
  '........kgwyook.........',
  '.........kwyok..........',
  '.........kwyok..........',
  '........kgwyook.........',
  '.......kkkkkkkkk........',
  '......kbwyggoobbk.......',
  '......kbbbbbbbbbk.......',
  '.....kkkkkkkkkkkkk......'
]
const CUP_X = 81 // 獎盃放在兩側台階的中央
export const IMPACT = 0.95 // 冠軍落地的時間（秒），標題與音效以此對齊

const R = (a, b) => a + Math.random() * (b - a)
const pick = (list) => list[Math.floor(Math.random() * list.length)]

function drawCup(size) {
  const c = document.createElement('canvas')
  c.width = CUP[0].length * size
  c.height = CUP.length * size
  const g = c.getContext('2d')
  CUP.forEach((row, y) => [...row].forEach((k, x) => { if (CUP_COLORS[k]) { g.fillStyle = CUP_COLORS[k]; g.fillRect(x * size, y * size, size, size) } }))
  return c
}

// winner：0 紅、1 藍、-1 平手。podium：完整頒獎台；沒有時只疊加煙火與彩帶，底下的遊戲畫面看得到。
export function createCelebration(canvas, { winner = -1, podium = false, calm = false } = {}) {
  const g = canvas.getContext('2d')
  const team = TEAM[winner < 0 ? 2 : winner]
  const parts = []
  const shells = []
  const cup = podium ? drawCup(2) : null
  const heroes = podium ? (winner < 0 ? [0, 1] : [winner]).map((id) => {
    const img = new Image()
    img.src = assetUrl(`/assets/G19/pixel/p${id + 1}.png`)
    return { id, img, anims: HEROES[id].anims }
  }) : []
  const impact = podium ? IMPACT : 0
  let w = 0
  let h = 0
  let t = 0
  let raf = 0
  let last = 0
  let shake = 0
  let flash = 0
  let landed = false
  let trophy = false
  let nextShell = impact + 0.5
  let nextCannon = impact + 3.2
  let field = null // 每個像素的角度與距離，畫光芒用
  let pixels = null

  function resize() {
    const cw = canvas.clientWidth
    const ch = canvas.clientHeight
    if (!cw || !ch) return
    const scale = Math.max(1, Math.round(ch / 300))
    w = Math.ceil(cw / scale)
    h = Math.ceil(ch / scale)
    canvas.width = w
    canvas.height = h
    g.imageSmoothingEnabled = false
    if (podium) {
      pixels = g.createImageData(w, h)
      field = { a: new Float32Array(w * h), r: new Float32Array(w * h) }
      const cy = h * 0.46
      for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
        const i = y * w + x
        field.a[i] = Math.atan2(y - cy, x - w / 2) / (Math.PI * 2) + 0.5
        field.r[i] = Math.hypot(x - w / 2, y - cy) / h
      }
    }
    if (calm) paint(0)
  }

  // kind：spark 火花、confetti 彩帶、coin 金幣、glint 閃光、dust 塵土
  function add(kind, x, y, vx, vy, life, o) {
    if (parts.length < 1500) parts.push({ kind, x, y, vx, vy, life, max: life, g: 60, drag: 1, size: 1, ...o })
  }

  function burst(x, y, ramp, shape = pick(['ball', 'ball', 'ring', 'star', 'willow'])) {
    const n = shape === 'willow' ? 84 : 110
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * Math.PI * 2
      let v = 150 * Math.sqrt(R(0.03, 1))
      if (shape === 'ring') v = i % 3 ? 150 : 70
      if (shape === 'star') v = 70 + 90 * Math.abs(((i / n) * 5 % 1) * 2 - 1)
      if (shape === 'willow') v = R(45, 130)
      add('spark', x, y, Math.cos(a) * v, Math.sin(a) * v, shape === 'willow' ? R(1.5, 2.2) : R(0.8, 1.4), { ramp, g: shape === 'willow' ? 55 : 34, drag: 1.5, size: i % 3 ? 2 : 3, trail: true })
    }
    add('glint', x, y, 0, 0, 0.3, { g: 0, size: 20 })
  }

  function cannon(side, n) {
    for (let i = 0; i < n; i += 1) {
      const a = R(0.75, 1.35)
      const v = R(0.75, 1.65) * h
      add('confetti', side ? w + 2 : -2, h * 0.92, Math.cos(a) * v * (side ? -1 : 1), -Math.sin(a) * v, R(3.2, 5.5), { color: pick(CONFETTI), g: 150, drag: 1.7, size: R(3, 6) | 0, spin: R(5, 12), phase: R(0, 6) })
    }
  }

  function land() {
    landed = true
    shake = podium ? 7 : 0
    flash = podium ? 1 : 0
    cannon(0, 90)
    cannon(1, 90)
    const top = h * 0.68
    if (podium) for (let i = 0; i < 46; i += 1) add('dust', w / 2 + R(-20, 20), top, R(-120, 120), R(-40, -4), R(0.4, 0.9), { g: 20, drag: 3, size: R(2, 6) | 0 })
    burst(w * 0.2, h * 0.28, team.ramp, 'ball')
    burst(w * 0.8, h * 0.28, team.ramp, 'ball')
  }

  function award() {
    trophy = true
    flash = 0.45
    for (let i = 0; i < 60; i += 1) add('coin', w / 2 + (i % 2 ? CUP_X : -CUP_X) + R(-10, 10), h * 0.68 - 10, R(-75, 75), R(-210, -90), R(1.6, 2.4), { g: 230, drag: 0.3, phase: R(0, 4) })
  }

  function update(dt) {
    t += dt
    shake = Math.max(0, shake - dt * 14)
    flash = Math.max(0, flash - dt * 3.2)
    if (!landed && t >= impact) land()
    if (podium && !trophy && t >= impact + 0.95) award()
    if (t > nextShell) {
      // 開頭連發，之後穩定施放
      nextShell = t + (t < impact + 3 ? R(0.12, 0.26) : R(0.28, 0.6))
      const x = Math.random() < 0.5 ? R(0.06, 0.36) : R(0.64, 0.94)
      shells.push({ x: x * w, y: h * (podium ? 0.95 : 1), to: h * R(0.12, 0.42), v: h * R(0.95, 1.25), ramp: Math.random() < 0.45 ? team.ramp : pick(RAMPS) })
    }
    if (t > nextCannon) { nextCannon = t + 3.4; cannon(0, 60); cannon(1, 60) }
    if (landed && Math.random() < dt * 26) add('confetti', R(0, w), -4, R(-10, 10), R(20, 40), 7, { color: pick(CONFETTI), g: 16, drag: 0.6, size: R(3, 5) | 0, spin: R(4, 9), phase: R(0, 6) })
    if (trophy && Math.random() < dt * 9) add('glint', w / 2 + pick([-CUP_X, 0, CUP_X]) + R(-24, 24), h * 0.68 - R(-20, 60), 0, 0, 0.45, { g: 0, size: R(2, 5) | 0 })
    for (let i = shells.length - 1; i >= 0; i -= 1) {
      const s = shells[i]
      s.y -= s.v * dt
      s.v *= Math.exp(-0.7 * dt)
      add('spark', s.x + R(-0.5, 0.5), s.y + 2, R(-5, 5), R(10, 30), 0.35, { ramp: s.ramp, g: 20, drag: 1 })
      if (s.y <= s.to || s.v < h * 0.25) { burst(s.x, s.y, s.ramp); shells.splice(i, 1) }
    }
    for (let i = parts.length - 1; i >= 0; i -= 1) {
      const p = parts[i]
      p.life -= dt
      const k = Math.exp(-p.drag * dt)
      p.vx *= k
      p.vy = p.vy * k + p.g * dt
      p.x += p.vx * dt + (p.kind === 'confetti' ? Math.sin(t * 3 + p.phase) * 14 * dt : 0)
      p.y += p.vy * dt
      if (p.life <= 0 || p.y > h + 8) parts.splice(i, 1)
    }
  }

  // 光芒從落地點往外掃開，邊緣用抖動網點而不是漸層
  function drawRays() {
    const d = pixels.data
    const open = calm ? 9 : Math.max(0, t - impact) * 2.6
    const wait = calm ? 1 : Math.min(1, t / impact)
    const spin = calm ? 0 : t * 0.035
    const [dark, mid, light] = team.rays
    for (let i = 0, y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1, i += 1) {
      const r = field.r[i]
      const n = BAYER[(y & 3) * 4 + (x & 3)]
      let c = null
      if (r < open) {
        if (open < 1.6 && r > open - 0.05) c = [255, 244, 224]
        else {
          const ray = ((field.a[i] + spin) * 20) % 1 < 0.5
          const glow = 1 - r / 0.62
          c = ray ? (glow > n * 0.9 ? light : mid) : (glow - 0.25 > n * 0.8 ? mid : dark)
          if (r > 0.55 && (r - 0.55) * 1.5 > n) c = ray ? dark : [18, 10, 36]
        }
      } else {
        // 登場前：兩盞探照燈交叉找人
        const px = x - w / 2
        const s = Math.cos(wait * Math.PI * 1.5) * w * 0.3
        const beam = Math.min(Math.abs(px - s * (y / h) - (1 - y / h) * -w * 0.2), Math.abs(px + s * (y / h) - (1 - y / h) * w * 0.2))
        c = beam < 6 + y * 0.09 && 0.75 > n ? mid : [18, 10, 36]
      }
      const j = i * 4
      d[j] = c[0]; d[j + 1] = c[1]; d[j + 2] = c[2]; d[j + 3] = 255
    }
    g.putImageData(pixels, 0, 0)
  }

  function box(x, y, bw, bh, c) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(bw), Math.round(bh)) }

  function drawPodium(top) {
    const cx = w / 2
    const step = (x, y, bw) => {
      box(x - 2, y - 2, bw + 4, h, '#120a24')
      box(x, y, bw, h, '#2c1c50')
      box(x, y, bw, 7, '#ffc83a')
      box(x, y, bw, 2, '#fff0b8')
      box(x, y + 7, bw, 2, '#8a4a1c')
      for (let k = 14; k < bw - 6; k += 22) box(x + k, y + 9, 2, h, '#241544')
    }
    step(cx - 118, top + 30, 74)
    step(cx + 44, top + 30, 74)
    step(cx - 52, top, 104)
  }

  function drawHero(o, i, top) {
    if (!o.img.complete || !o.img.naturalWidth) return
    const fall = calm ? 1 : Math.min(1, Math.max(0, (t - 0.45) / (impact - 0.45)))
    if (!fall) return
    const since = t - impact
    const name = calm || since > 0.22 ? 'win' : since > 0 && o.anims.land ? 'land' : 'fall'
    const list = o.anims[name]
    // 著地動作剛好在 0.22 秒內播完一次，其他動作循環
    const n = calm ? list.length - 1 : name === 'land' ? Math.floor((since / 0.22) * list.length) : Math.floor((name === 'win' ? since - 0.22 : t) * 9)
    const f = list[n % list.length]
    const dir = heroes.length > 1 && i ? -1 : 1
    const x = Math.round(w / 2 + (heroes.length > 1 ? (i ? 30 : -30) : 0))
    const y = Math.round(top - (1 - fall * fall) * (h + 40))
    // 落下時的光柱
    if (fall < 1) { box(x - 12, 0, 24, y, team.ramp[2]); box(x - 6, 0, 12, y, team.ramp[1]) }
    g.save()
    g.translate(x, y)
    g.scale(dir, 1)
    g.drawImage(o.img, f[0], f[1], f[2], f[3], f[4], -f[5], f[2], f[3])
    g.restore()
  }

  function drawCupAt(top) {
    const k = calm ? 1 : Math.min(1, (t - impact - 0.35) / 0.6)
    if (k <= 0) return
    const y = Math.round(top + 30 - cup.height + 2 - (1 - k * k) * h * 0.8)
    for (const dx of [-CUP_X, CUP_X]) {
      const x = Math.round(w / 2 + dx - cup.width / 2)
      g.drawImage(cup, x, y)
      // 金屬反光掃過
      const s = Math.floor((t % 2.2) * 40)
      if (k === 1 && s < 26) for (let r = 3; r < 13; r += 1) { const c = s - (r >> 1); if (c > 5 && c < 17 && CUP[r][c] !== 'k') box(x + c * 2, y + r * 2, 4, 2, '#ffffff') }
    }
  }

  function drawParts() {
    for (const p of parts) {
      const k = p.life / p.max
      const x = Math.round(p.x)
      const y = Math.round(p.y)
      if (p.kind === 'spark') {
        const c = p.ramp[k > 0.88 ? 0 : k > 0.7 ? 1 : k > 0.3 ? 2 : 3]
        if (p.trail && k > 0.25) box(x - p.vx * 0.05, y - p.vy * 0.05, 1, 1, p.ramp[2])
        if (k > 0.2 || (Math.floor(t * 24) + x) % 2) box(x, y, p.size, p.size, c)
      } else if (p.kind === 'confetti') {
        const turn = Math.sin(t * p.spin + p.phase)
        box(x, y, p.size, Math.max(1, Math.abs(turn) * p.size * 1.3), p.color[turn > 0 ? 0 : 1])
      } else if (p.kind === 'coin') {
        const half = [3, 2, 1, 2][Math.floor(t * 12 + p.phase) % 4]
        box(x - half - 1, y - 4, half * 2 + 2, 8, '#120a24')
        box(x - half, y - 3, half * 2, 6, '#ffc83a')
        box(x - half, y - 3, 1, 6, '#fff0b8')
      } else if (p.kind === 'glint') {
        const l = Math.round(p.size * Math.sin(k * Math.PI))
        box(x - l, y, l * 2 + 1, 1, '#ffffff')
        box(x, y - l, 1, l * 2 + 1, '#ffffff')
      } else {
        const s = Math.ceil(p.size * k)
        box(x - s / 2, y - s / 2, s, s, k > 0.5 ? '#fff4e0' : '#b9a8dc')
      }
    }
  }

  function paint(dt) {
    if (!w) return
    if (!podium) g.clearRect(0, 0, w, h)
    if (podium) {
      drawRays()
      const top = Math.round(h * 0.68)
      const rise = calm ? 1 : Math.min(1, t / 0.4)
      const dx = shake ? Math.round(R(-shake, shake)) : 0
      const dy = shake ? Math.round(R(-shake, shake)) : 0
      g.save()
      g.translate(dx, dy)
      const cur = top + Math.round((1 - rise) ** 2 * h * 0.4)
      drawPodium(cur)
      heroes.forEach((o, i) => drawHero(o, i, top))
      drawCupAt(top)
      g.restore()
    }
    if (dt || !calm) drawParts()
    if (flash > 0.05) {
      // 閃白用網點，不蓋半透明
      g.fillStyle = '#fff4e0'
      for (let y = 0; y < h; y += 2) for (let x = (y >> 1) % 2; x < w; x += 2) if (flash > BAYER[((y >> 1) & 3) * 4 + ((x >> 1) & 3)]) g.fillRect(x, y, 2, 2)
    }
  }

  function frame(now) {
    raf = requestAnimationFrame(frame)
    const dt = Math.min(0.05, (now - last) / 1000)
    // 約 40 格就夠，留效能給底下的遊戲畫面
    if (dt < 0.02) return
    last = now
    update(dt)
    paint(dt)
  }

  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  resize()
  if (calm) heroes.forEach((o) => { o.img.onload = () => paint(0) })
  else { last = performance.now(); raf = requestAnimationFrame(frame) }

  return {
    dispose() {
      cancelAnimationFrame(raf)
      observer.disconnect()
    }
  }
}

// 冠軍號角。final 為完整版：鼓聲鋪陳到落地，再接號角與煙火聲
export function playFanfare(audio, final = false) {
  const at0 = final ? IMPACT : 0
  const { tone, hiss } = audio
  if (final) for (let i = 0; i < 16; i += 1) hiss({ t: 0.07, v: 0.1 + i * 0.018, f: 420, to: 240, at: i * (at0 / 16) })
  tone({ f: 130, to: 32, t: 0.7, v: 0.8, at: at0 })
  hiss({ t: 1.3, v: 0.4, f: 6500, to: 2200, at: at0, type: 'highpass' })
  const brass = (f, at, t) => { tone({ f, t, type: 'sawtooth', v: 0.1, at: at0 + at }); tone({ f: f * 1.005, t, type: 'square', v: 0.05, at: at0 + at }) }
  // 短短短長，接上行到主和弦
  ;[[0, 0.13], [0.15, 0.13], [0.3, 0.13]].forEach(([at, t]) => [392, 523, 659].forEach((f) => brass(f, at, t)))
  ;[523, 659, 784].forEach((f) => brass(f, 0.45, 0.42))
  ;[466, 587, 698].forEach((f) => brass(f, 0.85, 0.2))
  ;[523, 587, 784].forEach((f) => brass(f, 1.05, 0.2))
  ;[523, 659, 784, 1046].forEach((f) => brass(f, 1.27, final ? 1.6 : 1))
  ;[1046, 1318, 1568, 2093, 2637].forEach((f, i) => tone({ f, t: 0.3, type: 'triangle', v: 0.12, at: at0 + 1.3 + i * 0.07 }))
  for (let i = 0; i < (final ? 7 : 3); i += 1) {
    const at = at0 + 0.9 + i * R(0.4, 0.6)
    tone({ f: 700, to: 1500, t: 0.3, type: 'sine', v: 0.04, at: at - 0.3 })
    hiss({ t: 0.5, v: 0.26, f: 1500, to: 120, type: 'lowpass', at })
    hiss({ t: 0.6, v: 0.08, f: 6000, at: at + 0.12 })
  }
}
