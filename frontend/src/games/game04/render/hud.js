// 分割畫面上的像素 HUD：道具欄、圈數、時速、小地圖、警告、花粉遮蔽與浮動文字。
import { RULES, ITEMS } from '../sim.js'
import { KARTS, TIERS, ITEM_COLORS, icon, word, pixels, TEXT_SCALE } from './look.js'
import { gapS } from '../track.js'

const INK = '#120a24'
const NAMES = Object.keys(ITEMS)

export function createHud() {
  const cv = pixels(2, 2, () => {})
  const g = cv.getContext('2d')
  const floats = []
  const splats = [[], []]
  let map = null
  let W = 2
  let H = 2

  const text = (t, x, y, color, size = 14, align = 0.5) => { const w = word(t, color, size); g.drawImage(w.c, Math.round(x - w.w * align), Math.round(y - w.h / 2), w.w, w.h) }
  const box = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)) }

  // 小地圖只在換賽道時重畫
  function drawMap(track) {
    const minX = Math.min(...track.x)
    const minZ = Math.min(...track.z)
    const k = 62 / Math.max(Math.max(...track.x) - minX, Math.max(...track.z) - minZ)
    const to = (x, z) => [6 + (x - minX) * k, 6 + (z - minZ) * k]
    const w = Math.ceil((Math.max(...track.x) - minX) * k) + 12
    const h = Math.ceil((Math.max(...track.z) - minZ) * k) + 12
    const c = pixels(w, h, (m) => {
      for (const [col, r] of [[INK, 4], ['#fff4e0', 2]]) {
        m.fillStyle = col
        for (let i = 0; i < track.n; i += 2) { const [x, y] = to(track.x[i], track.z[i]); m.fillRect(Math.round(x - r / 2), Math.round(y - r / 2), r, r) }
      }
      const [x, y] = to(track.x[0], track.z[0])
      m.fillStyle = '#ffc83a'
      m.fillRect(Math.round(x) - 1, Math.round(y) - 3, 2, 6)
    })
    map = { c, to, w, h, track }
  }

  function half(sim, i, x0, w, time, calm) {
    const k = sim.karts[i]
    const cx = x0 + w / 2
    const c = KARTS[i]
    // 速度線
    const rush = k.dash > 0 ? 1 : k.boost > 0 ? 0.6 : 0
    if (rush && !calm) {
      const frame = Math.floor(time * 24)
      g.fillStyle = k.dash > 0 ? c.light : '#fff4e0'
      for (let j = 0; j < 26 * rush; j += 1) {
        const a = ((j * 137.5 + frame * 53) % 360) / 57.3
        const r = 0.62 + ((j * 71 + frame * 37) % 100) / 260
        const len = 10 + ((j * 29) % 26)
        const dx = Math.cos(a)
        const dy = Math.sin(a)
        for (let q = 0; q < len; q += 2) {
          const px = cx + dx * (r * w * 0.6 + q)
          const py = H * 0.5 + dy * (r * H * 0.62 + q)
          if (px > x0 && px < x0 + w - 1) g.fillRect(px | 0, py | 0, 2, 1)
        }
      }
    }
    // 花粉遮蔽
    if (k.blind > 0) {
      const a = Math.min(1, k.blind / 0.8)
      for (const s of splats[i]) {
        const r = s.r * a
        for (const [col, m, o] of [['#c8641e', 1, 2], ['#ffb02a', 0.94, 0], ['#ffe27a', 0.5, -r * 0.25]]) {
          g.fillStyle = col
          const rr = r * m
          for (let y = -rr; y <= rr; y += 2) { const q = Math.sqrt(Math.max(0, rr * rr - y * y)); const l = Math.max(x0, x0 + s.x * w - q + o); const e = Math.min(x0 + w, x0 + s.x * w + q + o); if (e > l) g.fillRect(l | 0, (s.y * H + y + o + (1 - a) * 30) | 0, (e - l) | 0, 2) }
        }
      }
    }
    // 道具欄放在外側下角
    const S = 40
    const bx = i ? x0 + w - S - 10 : x0 + 10
    const by = H - S - 12
    const rolling = k.roll > 0
    const item = rolling ? NAMES[Math.floor(time * 16) % NAMES.length] : k.item
    box(INK, bx - 2, by - 2, S + 4, S + 4)
    box(item ? ITEM_COLORS[item] : '#6a4ab0', bx, by, S, S)
    box('#1e1238', bx + 2, by + 2, S - 4, S - 4)
    if (item) {
      g.drawImage(icon(item), bx + 7, by + 7 - (rolling ? 0 : Math.round(Math.abs(Math.sin(time * 5)) * 3)))
      if (!rolling) {
        text(ITEMS[item], i ? bx + S : bx, by - 13, ITEM_COLORS[item], 13, i ? 1 : 0)
        box('#ffe9c0', bx + S - 12, by + S - 13, 14, 14)
        text(i ? '.' : 'F', bx + S - 5, by + S - (i ? 9 : 6), INK, 10)
      }
    }
    // 圈數與時速
    const tx = i ? bx - 10 : bx + S + 10
    text(`${Math.min(RULES.laps, k.lap + 1)}/${RULES.laps} 圈`, tx, H - 40, '#fff4e0', 18, i ? 1 : 0)
    const speed = Math.round(Math.abs(k.v) * 4)
    text(`${speed} km/h`, tx, H - 19, rush ? '#ffc83a' : '#c8b8e8', 13, i ? 1 : 0)
    // 甩尾集氣
    if (k.drift) {
      const full = RULES.tiers[2]
      const bw = 64
      const by2 = H - 86
      const left = tx + (i ? -bw : 0)
      box(INK, left - 2, by2 - 2, bw + 4, 9)
      box('#3a2a5a', left, by2, bw, 5)
      box(k.tier ? TIERS[k.tier] : '#fff4e0', left, by2, Math.min(1, k.charge / full) * bw, 5)
      for (const t of RULES.tiers.slice(0, 2)) box(INK, left + (t / full) * bw, by2, 1, 5)
    }
    // 警告：追蹤甲蟲、互換、逆向
    const blink = Math.floor(time * 8) % 2
    const near = sim.beetles.filter((b) => b.target === i).map((b) => gapS(sim.track, b.s, k.s)).filter((v) => v > -2).sort((a, b) => a - b)[0]
    if (near !== undefined) {
      g.drawImage(icon('beetle'), Math.round(cx - 12), H - 58 - (blink ? 2 : 0))
      text(`${Math.max(0, Math.round(near))} 公尺`, cx, H - 26, blink ? '#ff5a5a' : '#ffe27a', 13)
    }
    if (sim.swap && blink) text('即將互換位置！', cx, H * 0.42, '#5affa8', 18)
    if (k.wrong > 0.6 && blink) text('方向錯了！', cx, H * 0.45, '#ff5a5a', 20)
    if (k.stick > 0) text('被蠶絲拉住！', cx, H * 0.72, '#f4fbff', 13)
  }

  return {
    canvas: cv,
    resize(w, h) { W = w; H = h; cv.width = w * TEXT_SCALE; cv.height = h * TEXT_SCALE; g.setTransform(TEXT_SCALE, 0, 0, TEXT_SCALE, 0, 0); g.imageSmoothingEnabled = false },
    // 浮動文字：只出現在該玩家的半邊，新的在下、舊的往上推，最多三行
    say(i, t, color, { size = 18, ms = 900 } = {}) {
      if (i > 1) return
      const mine = floats.filter((f) => f.i === i)
      if (mine.length > 2) floats.splice(floats.indexOf(mine[0]), 1)
      mine.forEach((f) => { f.row += 1 })
      floats.push({ i, t, color, size, row: 0, life: ms / 1000, max: ms / 1000 })
    },
    splat(i) {
      const h = (n) => { const v = Math.sin(n * 127.1 + i * 31.7) * 43758.5; return v - Math.floor(v) }
      splats[i] = Array.from({ length: 26 }, (_, j) => ({ x: 0.06 + h(j) * 0.88, y: 0.2 + h(j + 50) * 0.55, r: j < 8 ? 20 + h(j + 90) * 18 : 4 + h(j + 90) * 8 }))
    },
    reset() { floats.length = 0 },
    draw(sim, dt, time, calm, live) {
      g.clearRect(0, 0, W, H)
      if (map?.track !== sim.track) drawMap(sim.track)
      const hw = W / 2
      if (live) {
        half(sim, 0, 0, hw, time, calm)
        half(sim, 1, hw, hw, time, calm)
      }
      for (let j = floats.length - 1; j >= 0; j -= 1) {
        const f = floats[j]
        f.life -= dt
        if (f.life <= 0) { floats.splice(j, 1); continue }
        const pop = Math.max(0, f.life - f.max + 0.12) * 60
        text(f.t, hw * (f.i + 0.5), H * 0.42 - f.row * 24 + pop, f.color, f.size)
      }
      box(INK, hw - 2, 0, 4, H)
      if (live) {
        const mx = Math.round(hw - map.w / 2)
        const my = H - map.h - 6
        g.drawImage(map.c, mx, my)
        ;[...sim.karts].reverse().forEach((k) => {
          const [x, y] = map.to(k.x, k.z)
          const r = k.human ? 3 : 2
          box(INK, mx + x - r - 1, my + y - r - 1, r * 2 + 2, r * 2 + 2)
          box(KARTS[k.id].main, mx + x - r, my + y - r, r * 2, r * 2)
        })
      }
    }
  }
}
