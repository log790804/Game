// 暫代畫面：畫風尚未定案，這裡只用基本圖形呈現規則與打擊回饋，不依賴任何美術元件。
// 換畫風時只要換掉這個檔案，介面為 createView(_, canvas, { calm }) → { event, frame, resize, reset, dispose }。
import { BUMPERS, R, RINK } from './sim.js'

const COLOR = ['#ff5f7e', '#3fa9ff']
const GOLD = '#ffc94a'
const FIRE = '#ff7a2c'
const ITEM = { multi: ['#ff9a4a', '×3'], big: ['#ffc94a', '大'], wall: ['#4fd1a0', '牆'] }
const VIEW = [27.6, 14.4] // 一定完整可見的範圍（公尺）
const KMH = 5 // 場上速度換算成顯示用的時速
const TAU = Math.PI * 2
const { w: W, h: H, goal: G } = RINK
const lerp = (o, a) => [o.px + (o.x - o.px) * a, o.py + (o.y - o.py) * a]
const rand = (a, b) => a + Math.random() * (b - a)

export function createView(_, canvas, { calm = false } = {}) {
  const c = canvas.getContext('2d')
  let scale = 1
  let time = 0
  let trauma = 0
  let emitT = 0
  let parts = []
  let rings = []
  let texts = []
  let glow = [0, 0]
  let white = [0, 0]
  let posts = [0, 0]

  const shake = (k) => { trauma = Math.min(1, trauma + k * (calm ? 0.25 : 1)) }
  const ring = (x, y, size, color, life = 0.3) => rings.push({ x, y, size, color, life, max: life })
  const text = (str, x, y, size, color, life = 0.8) => texts.push({ str, x, y, size, color, life, max: life })
  function sparks(x, y, n, color, { angle = 0, spread = Math.PI, speed = 10, size = 0.1 } = {}) {
    for (let i = 0; i < n; i += 1) {
      const a = angle + rand(-spread, spread)
      const v = rand(0.3, 1) * speed
      const life = rand(0.2, 0.5)
      parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, size: size * rand(0.6, 1.3), color: i % 3 ? color : '#ffffff', life, max: life })
    }
  }

  function event(e) {
    const col = COLOR[e.id]
    switch (e.type) {
      case 'hit':
        sparks(e.x, e.y, 4 + Math.round(e.k * 22), col, { angle: e.angle, spread: 0.9, speed: 8 + e.k * 16 })
        ring(e.x, e.y, 0.8 + e.k * 1.6, '#ffffff', 0.22)
        if (e.k > 0.5) text(Math.round(e.speed * KMH), e.x, e.y + 1.1, 0.9, col, 0.6)
        white[e.id] = Math.max(white[e.id], e.k)
        shake(e.k * (e.dash ? 0.45 : 0.25))
        break
      case 'perfect': ring(e.x, e.y, 3, GOLD, 0.4); sparks(e.x, e.y, 26, GOLD, { angle: e.angle, spread: 0.4, speed: 30 }); text(e.fire ? '火球反擊！' : '完美！', e.x, e.y + 2, 1.3, GOLD); shake(0.5); break
      case 'wall': sparks(e.x, e.y, Math.round(e.k * 9), '#cfeaff', { speed: 7 }); if (e.k > 0.4) shake(0.07); break
      case 'bumper': posts[e.i] = 1; ring(e.x, e.y, 1.8, '#b79cff'); shake(0.12); break
      case 'dash': ring(e.x, e.y, 1.3, col, 0.2); break
      case 'catch': ring(e.x, e.y, 1.4, col, 0.25); break
      case 'steal': ring(e.x, e.y, 2, col); text('搶到！', e.x, e.y + 1.6, 1.1, col); shake(0.3); break
      case 'check': white[1 - e.id] = 1; ring(e.x, e.y, 2.6, col); sparks(e.x, e.y, 24, col, { speed: 18 }); text('撞開！', e.x, e.y + 1.7, 1.2, col); shake(0.55); break
      case 'clash': ring(e.x, e.y, 3.4, GOLD, 0.4); sparks(e.x, e.y, 34, GOLD, { speed: 22 }); text('拚招！', e.x, e.y + 1.8, 1.3, GOLD); shake(0.7); break
      case 'shot': sparks(e.x, e.y, 12, col, { angle: Math.atan2(e.dy, e.dx), spread: 0.4, speed: 22 }); ring(e.x, e.y, 1.2 + e.k, '#ffffff'); shake(0.12 + e.k * 0.2); break
      case 'super': ring(e.x, e.y, 4, FIRE, 0.6); sparks(e.x, e.y, 30, FIRE, { speed: 14, size: 0.15 }); break
      case 'fire': ring(e.x, e.y, 3, FIRE, 0.4); sparks(e.x, e.y, 30, FIRE, { speed: 22, size: 0.15 }); shake(0.55); break
      case 'smashed': white[e.id] = 1; ring(e.x, e.y, 3.6, FIRE, 0.4); sparks(e.x, e.y, 44, FIRE, { speed: 20, size: 0.16 }); text('好燙！', e.x, e.y + 1.8, 1.2, FIRE); shake(0.7); break
      case 'block': ring(e.x, e.y, 2.4, ITEM.wall[0]); sparks(e.x, e.y, 18, ITEM.wall[0], { speed: 14 }); text('擋下！', e.x * 0.84, e.y + 1.5, 1.1, ITEM.wall[0]); shake(0.35); break
      case 'pickup': ring(e.x, e.y, 2.2, ITEM[e.kind][0], 0.4); text({ multi: '三球！', big: '巨大！', wall: '護牆！' }[e.kind], e.x, e.y + 1.5, 1.1, ITEM[e.kind][0]); break
      case 'nudge': ring(e.x, e.y, 1.4, '#ffffff'); break
      case 'gaugeFull': ring(e.x, e.y, 2.2, GOLD, 0.5); break
      case 'frenzy': ring(0, 0, 13, GOLD, 0.7); shake(0.5); break
      case 'goal': glow[1 - e.id] = 1; ring(e.x, e.y, 7, col, 0.6); sparks(e.x, e.y, 80, col, { angle: e.x > 0 ? Math.PI : 0, spread: 1.2, speed: 32, size: 0.18 }); shake(1); break
      default:
    }
  }

  const disc = (x, y, r, fill, line, lw = 0.08) => {
    c.beginPath(); c.arc(x, y, r, 0, TAU)
    if (fill) { c.fillStyle = fill; c.fill() }
    if (line) { c.strokeStyle = line; c.lineWidth = lw; c.stroke() }
  }
  const line = (x0, y0, x1, y1, color, lw) => { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.strokeStyle = color; c.lineWidth = lw; c.stroke() }
  // 座標 y 向上，文字要翻正
  function label(str, x, y, size, color) {
    c.save()
    c.translate(x, y)
    c.scale(1, -1)
    c.font = `900 ${size}px "Noto Sans TC","Microsoft JhengHei","PingFang TC",sans-serif`
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.lineJoin = 'round'
    c.lineWidth = size * 0.2
    c.strokeStyle = '#101722'
    c.strokeText(str, 0, 0)
    c.fillStyle = color
    c.fillText(str, 0, 0)
    c.restore()
  }

  function table(sim) {
    c.fillStyle = '#2b3546'
    c.fillRect(-W - 0.7, -H - 0.7, W * 2 + 1.4, H * 2 + 1.4)
    c.fillStyle = '#182231'
    c.fillRect(-W, -H, W * 2, H * 2)
    COLOR.forEach((col, i) => {
      const s = i ? 1 : -1
      c.globalAlpha = 0.1 + glow[i] * 0.4
      c.fillStyle = col
      c.fillRect(i ? 0 : -W, -H, W, H * 2)
      c.globalAlpha = 0.6
      c.save()
      c.beginPath(); c.rect(-W, -H, W * 2, H * 2); c.clip()
      disc(s * W, 0, G * 1.32, null, col, 0.07)
      c.restore()
      c.globalAlpha = 1
      c.fillStyle = '#080c13'
      c.fillRect(s < 0 ? -W - 0.7 : W, -G, 0.7, G * 2)
      for (const v of [-1, 1]) line(s * (W + 0.1), v * G, s * (W + 0.1), v * H, col, 0.2)
      if (sim.players[i].wall > 0) line(s * W, -G, s * W, G, ITEM.wall[0], sim.players[i].wall > 1 ? 0.36 : 0.18)
    })
    line(0, -H, 0, H, 'rgba(255,255,255,.35)', 0.07)
    disc(0, 0, 1.7, null, 'rgba(255,255,255,.35)', 0.07)
    BUMPERS.forEach((b, i) => disc(b.x, b.y, R.bumper * (1 + posts[i] * 0.25), posts[i] > 0.05 ? '#e6dcff' : '#8d6fe0', '#d9ccff'))
    for (const it of sim.items) {
      if (it.life < 2 && Math.sin(time * 20) < 0) continue
      disc(it.x, it.y, 0.65, ITEM[it.kind][0], '#ffffff')
      label(ITEM[it.kind][1], it.x, it.y, 0.6, '#ffffff')
    }
  }

  function player(p, a) {
    const [x, y] = lerp(p, a)
    const col = COLOR[p.id]
    const warn = p.big > 0 && p.big < 1.5 && Math.sin(time * 25) > 0
    const r = R.mallet * (p.big > 0 && !warn ? 1.45 : 1)
    if (p.reach > 0 || p.hold) disc(x, y, p.hold ? r + 0.3 : r + 1.1 - ((time * 3) % 1) * 0.7, null, col)
    if (p.hold) {
      const ang = Math.atan2(p.aimY ?? 0, p.aimX ?? 1)
      for (let k = 0; k < 6; k += 1) {
        const d = r + 1.4 + k * 0.6
        disc(x + Math.cos(ang) * d, y + Math.sin(ang) * d, 0.16, k / 6 < Math.min(1, p.holdT / 0.7) ? '#ffffff' : 'rgba(255,255,255,.25)')
      }
    }
    const sx = p.stun > 0 ? Math.sin(time * 60) * 0.07 : 0
    disc(x + sx, y, r - 0.05, col, p.fire ? FIRE : p.gauge >= 100 ? GOLD : '#ffffff', p.fire || p.gauge >= 100 ? 0.17 : 0.09)
    disc(x + sx, y, r * 0.48, 'rgba(0,0,0,.3)', 'rgba(255,255,255,.5)', 0.05)
    if (white[p.id] > 0.02) { c.globalAlpha = white[p.id]; disc(x + sx, y, r, '#ffffff'); c.globalAlpha = 1 }
  }

  return {
    event,
    reset() {
      parts = []; rings = []; texts = []
      glow = [0, 0]; white = [0, 0]; posts = [0, 0]
      trauma = 0
    },
    resize(w, h, ratio) {
      canvas.width = Math.round(w * ratio)
      canvas.height = Math.round(h * ratio)
      scale = Math.min(canvas.width / VIEW[0], canvas.height / VIEW[1])
    },
    frame(sim, dt, alpha, real = dt) {
      time += dt
      const a = sim.freeze > 0 ? 1 : alpha
      trauma = Math.max(0, trauma - real * 1.9)
      const fade = (v, rate) => v.map((k) => Math.max(0, k - dt * rate))
      glow = fade(glow, 1.1); white = fade(white, 5); posts = fade(posts, 5)
      // 拖尾以固定頻率產生，不受更新率影響
      emitT += sim.freeze > 0 ? 0 : dt
      while (emitT > 1 / 60) {
        emitT -= 1 / 60
        const trail = (o, size, color, life) => parts.push({ x: o.x, y: o.y, vx: 0, vy: 0, size, color, life, max: life })
        for (const q of sim.pucks) {
          if (q.fire > 0) { trail(q, R.puck * 1.2, FIRE, 0.35); sparks(q.x, q.y, 1, GOLD, { speed: 5 }) }
          else if (Math.hypot(q.vx, q.vy) > 9) trail(q, R.puck * 0.8, q.by < 0 ? '#ffffff' : COLOR[q.by], 0.22)
        }
        for (const p of sim.players) if (p.dash > 0) trail(p, R.mallet * 0.9, COLOR[p.id], 0.2)
      }

      c.setTransform(1, 0, 0, 1, 0, 0)
      c.fillStyle = '#0e141e'
      c.fillRect(0, 0, canvas.width, canvas.height)
      const k = trauma ** 2 * 0.32
      const n = performance.now() / 1000
      c.setTransform(scale, 0, 0, -scale, canvas.width / 2 + Math.sin(n * 71) * k * scale, canvas.height / 2 + Math.sin(n * 83 + 2) * k * scale)
      table(sim)

      const alive = (list) => list.filter((o) => { o.life -= dt; return o.life > 0 })
      parts = alive(parts); rings = alive(rings); texts = alive(texts)
      const drag = Math.exp(-3 * dt)
      for (const p of parts) {
        p.x += p.vx * dt; p.y += p.vy * dt
        p.vx *= drag; p.vy *= drag
        const u = p.life / p.max
        c.globalAlpha = u * (p.size > 0.3 ? 0.4 : 1)
        disc(p.x, p.y, p.size * (0.4 + u * 0.6), p.color)
      }
      c.globalAlpha = 1
      sim.players.forEach((p) => player(p, a))
      for (const q of sim.pucks) {
        const [x, y] = lerp(q, a)
        const drop = Math.max(0, sim.serve) / 0.8
        disc(x, y, R.puck * (1 + drop * 0.8), q.fire > 0 ? FIRE : '#f4f7fb', q.fire > 0 ? GOLD : q.by < 0 ? '#8a97a8' : COLOR[q.by], 0.12)
      }
      for (const r of rings) {
        const u = 1 - r.life / r.max
        c.globalAlpha = 1 - u
        disc(r.x, r.y, 0.2 + r.size * (1 - (1 - u) ** 3), null, r.color, 0.16 * (1 - u) + 0.03)
      }
      for (const t of texts) {
        const u = 1 - t.life / t.max
        c.globalAlpha = Math.min(1, (1 - u) * 3)
        // 文字不超出畫面上緣
        label(t.str, t.x, Math.min(6.3, t.y + u * 0.6), t.size * (u < 0.12 ? 1.6 - u * 5 : 1), t.color)
      }
      c.globalAlpha = 1
    },
    dispose() {}
  }
}
