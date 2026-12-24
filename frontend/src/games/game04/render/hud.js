// 分割畫面上的像素 HUD：道具欄、圈數、時速、小地圖、警告、花粉遮蔽與浮動文字。
import { keyFor } from '@/shared/arcade/solo'
import { RULES, ITEMS } from '../sim.js'
import { KARTS, TIERS, ITEM_COLORS, icon, word, pixels, TEXT_SCALE } from './look.js'
import { gapS } from '../track.js'
import { isTouch } from '@/shared/touch/device'

const KEY = (i) => keyFor(i, ['G', '/'], '空白鍵')

const INK = '#120a24'
const NAMES = Object.keys(ITEMS)

// panes 為 1 時是單人：整個畫面只有一位玩家。手機的左右下角要留給拇指
export function createHud(panes = 2) {
  let solo = panes === 1
  const cv = pixels(2, 2, () => {})
  const g = cv.getContext('2d')
  const floats = []
  const splats = [[], []]
  const banners = [null, null]
  let map = null
  let W = 2
  let H = 2
  let safe = 0

  const text = (t, x, y, color, size = 14, align = 0.5) => { const w = word(t, color, size); g.drawImage(w.c, Math.round(x - w.w * align), Math.round(y - w.h / 2), w.w, w.h); return w.w }
  const box = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)) }

  const clamp01 = (v) => Math.max(0, Math.min(1, v))
  // 時機條：由右往左縮短，縮到亮色區內就是正確時機
  const bar = (cx, y, w, v, zone, color) => {
    const x = cx - w / 2
    box(INK, x - 2, y - 2, w + 4, 11)
    box('#3a2a5a', x, y, w, 7)
    box('#2f8a5c', x, y, w * zone, 7)
    box(color, x + clamp01(v) * w - 2, y - 3, 5, 13)
  }

  // 小地圖只在換賽道時重畫
  function drawMap(track) {
    const minX = Math.min(...track.x)
    const minZ = Math.min(...track.z)
    const k = 84 / Math.max(Math.max(...track.x) - minX, Math.max(...track.z) - minZ)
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
        const r = s.r * a * (solo ? 1.5 : 1)
        for (const [col, m, o] of [['#c8641e', 1, 2], ['#ffb02a', 0.94, 0], ['#ffe27a', 0.5, -r * 0.25]]) {
          g.fillStyle = col
          const rr = r * m
          for (let y = -rr; y <= rr; y += 2) { const q = Math.sqrt(Math.max(0, rr * rr - y * y)); const l = Math.max(x0, x0 + s.x * w - q + o); const e = Math.min(x0 + w, x0 + s.x * w + q + o); if (e > l) g.fillRect(l | 0, (s.y * H + y + o + (1 - a) * 30) | 0, (e - l) | 0, 2) }
        }
      }
    }
    const slot = !(solo && isTouch)
    // 道具欄放在外側下角；手機的道具直接畫在按鍵上
    const S = 60
    const bx = i ? x0 + w - S - 10 : x0 + 10
    const by = H - S - 12
    const rolling = k.roll > 0
    const item = rolling ? NAMES[Math.floor(time * 16) % NAMES.length] : k.item
    if (slot) {
      box(INK, bx - 2, by - 2, S + 4, S + 4)
      box(item ? ITEM_COLORS[item] : '#6a4ab0', bx, by, S, S)
      box('#1e1238', bx + 2, by + 2, S - 4, S - 4)
    }
    if (item && slot) {
      g.drawImage(icon(item), bx + 5, by + 5 - (rolling ? 0 : Math.round(Math.abs(Math.sin(time * 5)) * 4)), 50, 50)
      if (!rolling) {
        text(ITEMS[item], i ? bx + S : bx, by - 13, ITEM_COLORS[item], 16, i ? 1 : 0)
        box('#ffe9c0', bx + S - 15, by + S - 16, 18, 18)
        text(keyFor(i, ['F', '.'], 'A'), bx + S - 6, by + S - (i ? 11 : 7), '#ffffff', 13)
      }
    }
    // 圈數與時速。手機排成車子下方的一行
    const tx = solo ? cx : i ? bx - 10 : bx + S + 10
    const side = solo ? 0.5 : i ? 1 : 0
    const row = solo ? H - 32 : 0
    text(`${Math.min(RULES.laps, k.lap + 1)}/${RULES.laps} 圈`, solo ? cx - 92 : tx, row || H - 40, '#fff4e0', 18, side)
    const speed = Math.round(Math.abs(k.v) * 4)
    text(`${speed} km/h`, tx, row || H - 19, rush ? '#ffc83a' : '#c8b8e8', solo ? 15 : 13, side)
    const blink = Math.floor(time * 8) % 2
    // 與對手的距離；最後一段改成倒數終點
    const gap = k.total - sim.karts[1 - i].total
    const togo = RULES.laps * sim.track.len - k.total
    if (sim.finalLap && togo < RULES.sprint) text(`終點 ${Math.max(0, Math.ceil(togo))} 公尺`, solo ? cx + 100 : tx, row || H - 62, blink ? '#ffffff' : '#ffc83a', solo ? 15 : 17, side)
    else if (Math.abs(gap) > 2 && k.spin <= 0) text(`${gap > 0 ? '領先' : '落後'} ${Math.round(Math.abs(gap))} 公尺`, solo ? cx + 100 : tx, row || H - 60, gap > 0 ? '#5affa8' : '#ff9a7a', solo ? 15 : 13, side)
    // 連甩還剩多少時間可以接
    const bw = solo ? 150 : 64
    const left = tx - bw * side
    const by2 = solo ? H - 60 : H - 86
    if (k.chain && !k.drift) { box(INK, left - 2, by2 - 2, bw + 4, 7); box(TIERS[Math.min(3, k.chain)], left, by2, (k.chainT / 2.4) * bw, 3) }
    // 甩尾集氣
    if (k.drift) {
      const full = RULES.tiers[2]
      const th = solo ? 9 : 5
      box(INK, left - 2, by2 - 2, bw + 4, th + 4)
      box('#3a2a5a', left, by2, bw, th)
      box(k.tier ? TIERS[k.tier] : '#fff4e0', left, by2, Math.min(1, k.charge / full) * bw, th)
      for (const t of RULES.tiers.slice(0, 2)) box(INK, left + (t / full) * bw, by2, solo ? 2 : 1, th)
    }
    // 警告：追蹤甲蟲、互換、逆向
    const near = sim.beetles.filter((b) => b.target === i).map((b) => gapS(sim.track, b.s, k.s)).filter((v) => v > -2).sort((a, b) => a - b)[0]
    // 手機畫面矮，打滑時先只顯示回正提示，兩種提示才不會疊在一起
    if (near !== undefined && !(solo && k.spin > 0)) {
      const my = H * 0.6 - (solo ? 24 : 0)
      g.drawImage(icon('beetle'), Math.round(cx - 25), my - (blink ? 4 : 0), 50, 50)
      // 依接近速度算出剩下幾秒，提示在對的時間小跳
      const left = (near - 2) / Math.max(6, 48 - k.v)
      const now = left < RULES.dodge && !k.ramped
      if (now) text(isTouch ? '跳！按「甩尾」' : `跳！按 ${KEY(i)}`, cx, my + 60, blink ? '#ffffff' : '#ffc83a', 26)
      else text(`甲蟲 ${Math.max(0, Math.round(near))} 公尺`, cx, my + 58, blink ? '#ff5a5a' : '#ffe27a', 16)
      bar(cx, my + 80, 100, clamp01(left / 1.6), RULES.dodge / 1.6, now ? '#ffc83a' : '#d86aff')
    }
    // 打滑：指針進入綠色區就按甩尾回正
    if (k.spin > 0 && !k.fumble) {
      const now = k.spin <= RULES.recover && !k.air
      text(now ? isTouch ? '按「甩尾」回正！' : `按 ${KEY(i)} 回正！` : '準備回正…', cx, H * 0.75, now ? '#5affa8' : '#c8b8e8', now ? 24 : 16)
      bar(cx, H * 0.75 + 22, 100, k.spin / RULES.spin, RULES.recover / RULES.spin, now ? '#5affa8' : '#fff4e0')
    }
    if (sim.swap && blink) text('即將互換位置！', cx, H * 0.42, '#5affa8', 18)
    if (k.wrong > 0.6 && blink) text('方向錯了！', cx, H * 0.45, '#ff5a5a', 20)
    if (k.stick > 0) text('被蠶絲拉住！', cx, H * 0.72, '#f4fbff', 13)
  }

  return {
    canvas: cv,
    setPanes(n) { panes = n; solo = n === 1 },
    resize(w, h, inset = 0) { W = w; H = h; safe = inset; cv.width = w * TEXT_SCALE; cv.height = h * TEXT_SCALE; g.setTransform(TEXT_SCALE, 0, 0, TEXT_SCALE, 0, 0); g.imageSmoothingEnabled = false },
    // 浮動文字：只出現在該玩家的半邊，新的在下、舊的往上推，最多兩行
    say(i, t, color, { size = 18, ms = 900, mark = '' } = {}) {
      if (i >= panes) return
      const mine = floats.filter((f) => f.i === i)
      if (mine.length > 1) floats.splice(floats.indexOf(mine[0]), 1)
      mine.forEach((f) => { f.row = 1 })
      floats.push({ i, t, color, size, mark, row: 0, life: ms / 1000, max: ms / 1000 })
    },
    // 中招橫幅：從外側滑入，附上道具圖示
    banner(i, name, t, color) { if (i < panes) banners[i] = { name, t, color, life: 1.25 } },
    splat(i) {
      const h = (n) => { const v = Math.sin(n * 127.1 + i * 31.7) * 43758.5; return v - Math.floor(v) }
      splats[i] = Array.from({ length: 26 }, (_, j) => ({ x: 0.06 + h(j) * 0.88, y: 0.2 + h(j + 50) * 0.55, r: j < 8 ? 20 + h(j + 90) * 18 : 4 + h(j + 90) * 8 }))
    },
    reset() { floats.length = 0; banners.fill(null) },
    draw(sim, dt, time, calm, live) {
      g.clearRect(0, 0, W, H)
      if (map?.track !== sim.track) drawMap(sim.track)
      const hw = W / panes
      if (live) for (let i = 0; i < panes; i += 1) half(sim, i, hw * i, hw, time, calm)
      for (let j = floats.length - 1; j >= 0; j -= 1) {
        const f = floats[j]
        f.life -= dt
        if (f.life <= 0) { floats.splice(j, 1); continue }
        const pop = Math.max(0, f.life - f.max + 0.12) * 60
        const y = H * 0.44 - f.row * 28 + pop
        const w = text(f.t, hw * (f.i + 0.5) + (f.mark ? 17 : 0), y, f.color, f.size)
        if (f.mark) g.drawImage(icon(f.mark), Math.round(hw * (f.i + 0.5) - w / 2 - 17), Math.round(y - 17), 32, 32)
      }
      banners.forEach((b, i) => {
        if (!b) return
        b.life -= dt
        if (b.life <= 0) { banners[i] = null; return }
        const slide = Math.max(0, (b.life - 1.1) / 0.15) ** 2 + Math.max(0, (0.15 - b.life) / 0.15) ** 2
        // 手機的橫幅只佔中間一段，不擋住兩側的按鍵與地圖
        const wide = solo ? Math.min(420, W * 0.5) : hw
        const from = hw * (i + 0.5) - wide / 2
        const x = from + (i ? 1 : -1) * slide * wide
        const y = Math.round(H * (solo ? 0.2 : 0.195))
        const a = Math.max(from, x)
        const w = Math.min(from + wide, x + wide) - a
        if (w <= 0) return
        box(INK, a, y, w, 50)
        box(b.color, a, y + 2, w, 3)
        box(b.color, a, y + 45, w, 3)
        if (slide > 0.05) return
        const tw = word(b.t, b.color, 25).w
        const left = hw * (i + 0.5) - (tw + 56) / 2
        if (b.name) g.drawImage(icon(b.name), Math.round(left), y, 50, 50)
        text(b.t, left + 56, y + 25, b.color, 25, 0)
      })
      if (!solo) box(INK, hw - 2, 0, 4, H)
      // 貼身對決時中線竄過電光
      if (live && sim.duel && !solo) {
        const f = calm ? 0 : Math.floor(time * 20)
        for (let y = 0; y < H; y += 6) { const o = ((y * 13 + f * 29) % 7) - 3; box(KARTS[(y / 6 + f) % 2 | 0].main, hw - 4 + o, y, 8, 6); box('#fff6c8', hw - 1 + o, y, 3, 6) }
      }
      if (live) {
        const mx = Math.round(solo ? safe + 10 : hw - map.w / 2)
        const my = solo ? Math.round(Math.max(64, H * 0.2)) : H - map.h - 6
        g.drawImage(map.c, mx, my)
        ;[...sim.karts].reverse().forEach((k) => {
          const [x, y] = map.to(k.x, k.z)
          const r = k.human ? 4 : 3
          box(INK, mx + x - r - 1, my + y - r - 1, r * 2 + 2, r * 2 + 2)
          box(KARTS[k.id].main, mx + x - r, my + y - r, r * 2, r * 2)
        })
      }
    }
  }
}
