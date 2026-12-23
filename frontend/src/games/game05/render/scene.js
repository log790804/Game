import { DT, H, MAPS, RULES, W, lengthOf } from '../sim'
import { CELL, INK, TEAM, blob, drawBomb, drawCloud, drawCrown, drawFood, drawHead, drawItem, drawPortal, drawRock, drawThorn, paintField } from './art'
import { createFx } from './fx'

const TAU = Math.PI * 2
// 舞台範圍為 16:9：左右放計分板，上方放倒數時間
const VIEW_H = H * CELL + 86
const VIEW_W = (VIEW_H * 16) / 9
export const VIEW = { x: (W * CELL - VIEW_W) / 2, y: -70, w: VIEW_W, h: VIEW_H }
const PORTAL = ['#8f6bff', '#ff8a5c']

export function createScene(_three, canvas, { calm = false } = {}) {
  const c = canvas.getContext('2d')
  const back = document.createElement('canvas')
  const fx = createFx({ calm })
  let k = 1
  let painted = ''
  let time = 0
  let grown = 0 // 荊棘長出來的動畫
  let lastBorder = 0
  const looks = [0, 1].map(() => ({ bulges: [], mouth: 0, flip: 1, jolt: 0 }))

  function resize(w, h, ratio) {
    canvas.width = Math.round(w * ratio)
    canvas.height = Math.round(h * ratio)
    k = Math.min(canvas.width / VIEW.w, canvas.height / VIEW.h)
    painted = ''
  }
  function toWorld(ctx, extra = 1, sx = 0, sy = 0) {
    ctx.setTransform(k * extra, 0, 0, k * extra, canvas.width / 2 + sx * k, canvas.height / 2 + sy * k)
    ctx.translate(-(VIEW.x + VIEW.w / 2), -(VIEW.y + VIEW.h / 2))
  }
  function paint(sim) {
    const key = `${sim.map}|${canvas.width}x${canvas.height}`
    if (painted === key) return
    painted = key
    back.width = canvas.width
    back.height = canvas.height
    const b = back.getContext('2d')
    toWorld(b)
    const pad = Math.max(0, canvas.width / k - VIEW.w, canvas.height / k - VIEW.h)
    paintField(b, sim.map, W, H, { x: VIEW.x - pad, y: VIEW.y - pad, w: VIEW.w + pad * 2, h: VIEW.h + pad * 2 })
    for (const [x, y] of MAPS[sim.map].rocks) at(b, x, y, () => drawRock(b, x, y))
  }
  function at(ctx, x, y, draw) {
    ctx.save()
    ctx.translate((x + 0.5) * CELL, (y + 0.5) * CELL)
    draw()
    ctx.restore()
  }

  // 把格子串成平滑的身體。穿過樹洞時分成兩截
  function trace(sim, s, alpha) {
    const moving = s.stun <= 0 && sim.phase === 'play' && !s.brink
    const t = Math.min(1, s.t + (moving ? alpha * DT * sim.speedOf(s) : 0))
    const mix = (a, b) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })
    const near = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) <= 1
    const cells = s.cells
    const chunks = [[]]
    let warped = 1
    if (cells.length > 1 && !near(cells[0], cells[1])) {
      warped = t
      chunks[0].push(cells[0])
      chunks.push([mix(cells[1], sim.portalAt(cells[0].x, cells[0].y) ?? cells[1])])
    } else chunks[0].push(cells.length > 1 ? mix(cells[1], cells[0]) : cells[0])
    for (let i = 1; i < cells.length; i += 1) {
      if (i > 1 && !near(cells[i - 1], cells[i])) {
        chunks[chunks.length - 1].push(cells[i - 1])
        chunks.push([sim.portalAt(cells[i - 1].x, cells[i - 1].y) ?? cells[i]])
      }
      chunks[chunks.length - 1].push(cells[i])
    }
    const last = cells[cells.length - 1]
    if (near(s.tail, last)) {
      // 尾巴從上一格慢慢收進來
      chunks[chunks.length - 1].push({ x: s.tail.x + (last.x - s.tail.x) * t, y: s.tail.y + (last.y - s.tail.y) * t })
    }
    const dots = []
    let base = 0
    for (const pts of chunks) {
      const lens = [0]
      for (let i = 1; i < pts.length; i += 1) lens.push(lens[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y))
      const total = lens[lens.length - 1]
      const sample = (u) => {
        const v = Math.max(0, Math.min(total, u))
        let i = 1
        while (i < lens.length - 1 && lens[i] < v) i += 1
        if (pts.length < 2) return pts[0]
        const f = (v - lens[i - 1]) / (lens[i] - lens[i - 1] || 1)
        return { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * f, y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * f }
      }
      for (let u = 0; u <= total + 0.001; u += 0.16) {
        const r = Math.min(0.32, u, total - u)
        const a = sample(u - r)
        const b = sample(u)
        const d = sample(u + r)
        dots.push({ x: ((a.x + 2 * b.x + d.x) / 4 + 0.5) * CELL, y: ((a.y + 2 * b.y + d.y) / 4 + 0.5) * CELL, u: base + u })
      }
      base += total
    }
    return { dots, length: base, warped }
  }

  function drawSnake(sim, s, body) {
    const team = TEAM[s.id]
    const look = looks[s.id]
    const { dots, length } = body
    const gold = s.guard > 0
    const rage = s.rage > 0
    const radius = (d) => {
      const taper = Math.min(1, 0.42 + (length - d.u) * 0.26)
      let r = 14.5 * taper
      for (const b of look.bulges) r += 5 * Math.exp(-((d.u - b) ** 2) * 2.2)
      return r + (rage ? 2.5 : 0)
    }
    const pass = (extra, color, pick = () => true, dx = 0, dy = 0, scale = 1) => {
      c.beginPath()
      for (const d of dots) {
        if (!pick(d)) continue
        const r = (radius(d) + extra) * scale
        c.moveTo(d.x + dx + r, d.y + dy)
        c.arc(d.x + dx, d.y + dy, r, 0, TAU)
      }
      c.fillStyle = color
      c.fill()
    }
    const alpha = s.inv > 0 && s.stun <= 0 && Math.floor(time * 14) % 2 ? 0.5 : 1
    c.save()
    c.globalAlpha = 0.22
    pass(1, INK, undefined, 0, 8)
    c.globalAlpha = alpha
    if (rage) { c.globalAlpha = 0.45; pass(10 + Math.sin(time * 22) * 2, '#ffb02e'); c.globalAlpha = 1 }
    if (s.gauge >= 100 && !rage) { c.globalAlpha = 0.5 + 0.3 * Math.sin(time * 9); pass(7, '#ffd24a'); c.globalAlpha = alpha }
    pass(3.2, gold ? '#7a4a10' : rage ? '#7d1f1a' : team.line)
    const [main, light, dark] = gold ? ['#ffc933', '#fff3b8', '#e29b18'] : rage ? ['#ff8a2a', '#ffd76a', '#e0501c'] : [team.main, team.light, team.dark]
    pass(0, dark)
    pass(-0.5, main, undefined, 0, -2, 0.93)
    pass(0, light, (d) => ((d.u + 0.35) % 1.6) < 0.5 && d.u > 0.8, 0, -2, 0.86)
    c.globalAlpha = alpha * 0.6
    pass(0, '#fff', (d) => d.u % 0.8 < 0.34, -4, -7, 0.22)
    if (gold) {
      c.globalAlpha = 0.9
      const sweep = (1 - s.guard / RULES.guard) * (length + 2)
      pass(1, '#fff', (d) => Math.abs(d.u - sweep) < 0.7)
    }
    c.restore()
    return alpha
  }

  function moodOf(s) {
    if (s.stun > 0) return 'dizzy'
    if (s.guard > 0) return 'guard'
    if (s.dash > 0) return 'bite'
    if (looks[s.id].mouth > 0) return 'eat'
    return 'normal'
  }

  function drawFace(sim, s, body, alpha, leader) {
    const look = looks[s.id]
    const h = body.dots[0]
    c.save()
    c.translate(h.x, h.y)
    const size = (s.rage > 0 ? 1.45 : s.dash > 0 ? 1.3 : 1.16) * (0.3 + 0.7 * body.warped) * (1 + look.jolt * 0.35)
    c.save()
    if (s.dir.x) look.flip = s.dir.x
    // 左右移動時正面朝上，不會倒過來
    c.rotate(Math.atan2(s.dir.y, s.dir.x))
    c.scale(size, size)
    c.globalAlpha = alpha
    drawHead(c, s, moodOf(s), time, look.flip)
    c.restore()
    if (s.shield) {
      c.lineWidth = 3; c.strokeStyle = '#fff'; c.beginPath(); c.arc(0, 0, 34, 0, TAU); c.stroke()
    }
    if (s.magnet > 0) {
      c.strokeStyle = '#ef3f4f'; c.lineWidth = 3
      for (let i = 0; i < 3; i += 1) {
        const r = 1 - ((time * 1.3 + i / 3) % 1)
        c.globalAlpha = (1 - r) * 0.7 * Math.min(1, s.magnet)
        c.beginPath(); c.arc(0, 0, 26 + r * 140, 0, TAU); c.stroke()
      }
      c.globalAlpha = 1
    }
    if (s.stun > 0) {
      for (let i = 0; i < 3; i += 1) { const a = time * 6 + (i * TAU) / 3; blob(c, Math.cos(a) * 26, -30 + Math.sin(a) * 8, 5, '#ffd24a', 2.5) }
    } else if (leader) { c.translate(0, s.dir.y < 0 ? -44 : -42); drawCrown(c, time) }
    c.restore()
  }

  function thorns(sim) {
    if (sim.border !== lastBorder) { lastBorder = sim.border; grown = sim.border ? 0 : 1 }
    if (sim.warn > 0) {
      c.fillStyle = `rgba(255,50,90,${0.2 + 0.25 * Math.abs(Math.sin(time * 7))})`
      eachEdge(sim.border, (x, y) => c.fillRect(x * CELL, y * CELL, CELL, CELL))
    }
    for (let b = 0; b < sim.border; b += 1) {
      const g = b === sim.border - 1 ? Math.min(1, grown) : 1
      const size = g < 1 ? 1 + 2.4 * (g - 1) ** 3 + 1.4 * (g - 1) ** 2 : 1
      eachEdge(b, (x, y) => at(c, x, y, () => drawThorn(c, x, y, Math.max(0.01, size))))
    }
  }
  function eachEdge(b, fn) {
    for (let x = b; x < W - b; x += 1) { fn(x, b); fn(x, H - 1 - b) }
    for (let y = b + 1; y < H - 1 - b; y += 1) { fn(b, y); fn(W - 1 - b, y) }
  }

  function frame(sim, dt, alpha, real) {
    time += dt
    grown += dt * 3
    fx.update(real)
    for (const l of looks) {
      l.bulges = l.bulges.map((b) => b + dt * 15).filter((b) => b < 40)
      l.mouth = Math.max(0, l.mouth - dt)
      l.jolt *= Math.exp(-10 * real)
    }
    paint(sim)
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.fillStyle = '#26303c'
    c.fillRect(0, 0, canvas.width, canvas.height)
    const a = time * 91
    const sx = Math.sin(a) * fx.shake
    const sy = Math.cos(a * 1.31) * fx.shake
    // 先放大一點點，震動時才不會露出邊緣
    toWorld(c, 1 + fx.punch, sx, sy)
    c.drawImage(back, VIEW.x - (canvas.width / k - VIEW.w) / 2, VIEW.y - (canvas.height / k - VIEW.h) / 2, canvas.width / k, canvas.height / k)

    thorns(sim)
    MAPS[sim.map].portals.forEach((pair, i) => pair.forEach(([x, y]) => at(c, x, y, () => drawPortal(c, time, PORTAL[i]))))
    for (const f of sim.food) at(c, f.px ?? f.x, f.py ?? f.y, () => drawFood(c, f, time))
    for (const it of sim.items) at(c, it.x, it.y, () => drawItem(c, it, time))
    for (const b of sim.bombs) {
      const slide = b.dir ? Math.min(1, b.t) : 0
      at(c, b.x + (b.dir?.x ?? 0) * slide, b.y + (b.dir?.y ?? 0) * slide, () => drawBomb(c, b, time))
    }

    const score = sim.snakes.map((s) => s.lives * 1000 + (s.alive ? lengthOf(s) : 0))
    const order = sim.snakes.filter((s) => s.alive).map((s) => ({ s, body: trace(sim, s, alpha) }))
    for (const o of order) o.alpha = drawSnake(sim, o.s, o.body)
    for (const o of order) {
      drawFace(sim, o.s, o.body, o.alpha, score[o.s.id] > score[1 - o.s.id])
      fx.emitFrom(o.s, o.body.dots[0].x, o.body.dots[0].y, dt)
    }
    for (const z of sim.storms) {
      const s = sim.snakes[z.target]
      if (!s.alive) continue
      const p = s.cells[Math.min(s.cells.length - 1, 3)]
      at(c, p.x, p.y, () => {
        c.strokeStyle = '#ffd93b'; c.lineWidth = 4; c.setLineDash([8, 7]); c.beginPath(); c.arc(0, 0, 20 + z.t * 26, 0, TAU); c.stroke(); c.setLineDash([])
        c.translate(0, -62)
        drawCloud(c, time, Math.min(1, (1 - z.t) * 6))
      })
    }
    fx.draw(c)
    fx.overlay(c, VIEW)
  }

  return {
    resize,
    frame,
    event(e) {
      fx.event(e)
      if (e.type === 'eat') { looks[e.id].bulges.push(0.4); looks[e.id].mouth = 0.14; looks[e.id].jolt = 0.6 }
      if (e.type === 'lose') looks[e.id].jolt = 1
      if (e.type === 'bite') looks[e.id].mouth = 0.3
    },
    dispose() {},
    reset() { fx.clear(); looks.forEach((l) => { l.bulges = []; l.mouth = 0 }); lastBorder = 0; grown = 1 }
  }
}
