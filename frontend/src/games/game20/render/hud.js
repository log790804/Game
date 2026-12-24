// 像素介面：血條、防禦值、能量格、勝場、選角與拚招條。
// 畫在疊在舞台上的低解析畫布，放大倍率固定為整數，字才會銳利。
import { isTouch } from '@/shared/touch/device'
import { keyFor, withKey } from '@/shared/arcade/solo'
import { FIGHTERS, FIGHTER_IDS } from '../moves.js'
import { RULES } from '../sim.js'

const INK = '#120a24'
const CREAM = '#fff4e0'
const TEAM = [
  { c: '#ff4a5a', l: '#ffb0a0', d: '#a5143a' },
  { c: '#3f9dff', l: '#b8e4ff', d: '#1c4aa8' }
]

export function createHud(canvas, cast) {
  const el = document.createElement('canvas')
  el.setAttribute('aria-hidden', 'true')
  el.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;image-rendering:pixelated;pointer-events:none'
  canvas.after(el)
  const c = el.getContext('2d')
  let W = 640
  let H = 360
  let last = ''
  let inset = 0 // 手機瀏海要讓開的寬度
  // 血條分三層：now 快速滑到目前血量，slow 是剛失去的一段，停一下再緩緩收掉；hit 是那一段剛被打掉時的閃白
  const now = [100, 100]
  const slow = [100, 100]
  const wait = [0, 0]
  const hit = [0, 0]
  const seen = [100, 100]
  const jolt = [0, 0]

  // ---- 硬邊像素字，附 1 像素描邊 ----
  const glyphs = new Map()
  function glyph(s, size, color, shade) {
    const key = `${s}|${size}|${color}|${shade}`
    if (glyphs.has(key)) return glyphs.get(key)
    if (glyphs.size > 260) glyphs.delete(glyphs.keys().next().value)
    const g = document.createElement('canvas')
    const x = g.getContext('2d', { willReadFrequently: true })
    const font = `${size < 18 ? 500 : 900} ${size}px "Noto Sans TC","Microsoft JhengHei","PingFang TC",sans-serif`
    x.font = font
    const w = Math.ceil(x.measureText(s).width) + 4
    const h = Math.ceil(size * 1.25) + 4
    g.width = w
    g.height = h
    x.font = font
    x.textBaseline = 'middle'
    x.fillText(s, 2, h / 2)
    const a = x.getImageData(0, 0, w, h).data
    const on = (i, j) => i >= 0 && j >= 0 && i < w && j < h && a[(j * w + i) * 4 + 3] > (size < 18 ? 112 : 125)
    x.clearRect(0, 0, w, h)
    for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) {
      if (on(i, j)) x.fillStyle = j < h * 0.52 ? color : shade
      else if (on(i - 1, j) || on(i + 1, j) || on(i, j - 1) || on(i, j + 1) || on(i - 1, j - 1) || on(i + 1, j - 1)) x.fillStyle = INK
      else continue
      x.fillRect(i, j, 1, 1)
    }
    glyphs.set(key, g)
    return g
  }
  // align：0 靠左、1 靠右、0.5 置中；y 為文字中線
  const text = (s, x, y, size, color = CREAM, align = 0, shade = color) => {
    const g = glyph(s, size, color, shade)
    c.drawImage(g, Math.round(x - g.width * align), Math.round(y - g.height / 2))
    return g.width
  }
  const rect = (x, y, w, h, color) => { if (w > 0 && h > 0) { c.fillStyle = color; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)) } }
  // 三階色條：亮邊、主色、暗部
  const bar = (x, y, w, h, [l, m, d]) => { rect(x, y, w, h, m); rect(x, y, w, Math.max(1, h * 0.2), l); rect(x, y + h - Math.max(1, Math.round(h * 0.3)), w, Math.max(1, Math.round(h * 0.3)), d) }
  // 從圖集畫一格，等比例、最近點取樣
  const figure = ({ sheet, picture }, name, i, x, y, flip, clip) => {
    const list = sheet.anims[name]
    const f = list[i % list.length]
    c.save()
    if (clip) { c.beginPath(); c.rect(...clip); c.clip() }
    c.translate(Math.round(x), Math.round(y))
    if (flip < 0) c.scale(-1, 1)
    c.imageSmoothingEnabled = false
    c.drawImage(picture, f[0], f[1], f[2], f[3], f[4], -f[5], f[2], f[3])
    c.restore()
  }

  function side(f, i, sim, time) {
    const T = TEAM[i]
    const m = i ? -1 : 1
    const ox = Math.round((i ? W - 8 - inset : 8 + inset) + (jolt[i] ? Math.sin(time * 90) * 4 * jolt[i] : 0))
    const len = Math.round(W / 2 - 92 - inset)
    // 由畫面外側往中央排：頭像、血條
    const box = (x, y, w, h, color) => rect(i ? ox - x - w : ox + x, y, w, h, color)
    const strip = (x, y, w, h, ramp) => bar(i ? ox - x - w : ox + x, y, w, h, ramp)
    box(0, 8, 40, 40, INK); box(1, 9, 38, 38, T.c); box(3, 11, 34, 34, '#241640')
    c.save()
    c.translate(i ? ox - 3 : ox + 3, 11)
    if (i) c.scale(-1, 1)
    c.drawImage(cast[f.kind][i].face, 0, 0)
    c.restore()
    // 血條貼近中央的一端固定，扣血往中央縮
    box(43, 10, len + 4, 18, INK); box(44, 11, len + 2, 16, '#fff4e0'); box(45, 12, len, 14, '#3a1c44')
    const hp = (v) => Math.ceil((len * Math.max(0, v)) / 100)
    const low = f.hp <= 25
    strip(45 + len - hp(slow[i]), 12, hp(slow[i]), 14, hit[i] > 0.4 ? ['#ffffff', '#ffffff', '#ffe9c0'] : ['#ffe9a0', '#ff9a3a', '#c8461e'])
    strip(45 + len - hp(now[i]), 12, hp(now[i]), 14, low && Math.sin(time * 12) > 0 ? ['#ffffff', '#ffc83a', '#ff7a2a'] : low ? ['#ffd45a', '#ff5a2a', '#a5143a'] : [T.l, T.c, T.d])
    // 刻度與扣血的邊緣亮線
    for (let q = 1; q < 4; q += 1) box(45 + Math.round((len * q) / 4), 12, 1, 14, 'rgba(18,10,36,.45)')
    if (now[i] - f.hp > 0.4 || hit[i] > 0) box(45 + len - hp(now[i]) - 1, 10, 3, 18, '#ffffff')
    // 名字與防禦值
    const n = FIGHTERS[f.kind].name
    text(n, i ? ox - 45 : ox + 45, 39, 16, CREAM, i)
    const gx = 84
    box(gx, 33, 102, 7, INK); box(gx + 1, 34, 100, 5, '#3a2a5a')
    strip(gx + 1, 34, Math.round(f.guard), 5, f.guard < 35 ? ['#ffd0a0', '#ff5a3a', '#a5143a'] : ['#e8fff0', '#5fe0a0', '#2a8a7a'])
    // 勝場：菱形寶石
    for (let k = 0; k < RULES.wins; k += 1) {
      const on = k < sim.wins[i]
      const cx = (i ? ox - 1 : ox) + m * (45 + len - 8 - k * 16)
      for (let j = -5; j <= 5; j += 1) { const w = 5 - Math.abs(j); rect(cx - w - 1, 37 + j, w * 2 + 3, 1, INK); if (w > 0) rect(cx - w, 37 + j, w * 2 + 1, 1, on ? (j < -1 ? '#fffbe0' : j < 2 ? '#ffd45a' : '#ff9a2a') : '#4a3a6a') }
    }
    if (f.chili > 0) text(`辣勁 ${Math.ceil(f.chili)}`, i ? ox - (isTouch ? 56 : 2) : ox + 2, isTouch ? 84 : 60, 16, '#ffd45a', i, '#ff7a2a')

    // 能量三格放在畫面下方兩角
    const full = f.gauge >= RULES.gauge
    const y = isTouch ? 56 : H - 18 // 手機下方是按鍵，能量移到血條下
    for (let k = 0; k < 3; k += 1) {
      const v = Math.max(0, Math.min(1, f.gauge / RULES.bar - k))
      const x = k * 46
      box(x, y, 44, 11, INK); box(x + 1, y + 1, 42, 9, '#3a2a5a')
      strip(x + 1, y + 1, Math.round(42 * v), 9, full ? (Math.sin(time * 14 - k) > 0 ? ['#ffffff', '#fff0a0', '#ffc83a'] : ['#fffbe0', '#ffc83a', '#ff8a2a']) : v >= 1 ? ['#fffbe0', '#ffc83a', '#c8641e'] : ['#d9c0ff', '#8a5ce0', '#4a2a9a'])
    }
    // 爆氣每局一次：還沒用時亮著
    const can = sim.canBurst(f)
    box(140, y - 9, 24, 21, INK); box(141, y - 8, 22, 19, !f.burst ? '#2a2044' : can && Math.sin(time * 30) > 0 ? '#ffffff' : '#ff7a2a')
    text('爆', i ? ox - 152 : ox + 152, y + 1, 16, f.burst ? '#fffbe0' : '#6a5a8a', 0.5)
    // 提示字墊半透明深色底，不受地面花紋干擾
    if (f.gauge >= RULES.bar && !isTouch) {
      const label = withKey(can ? '爆氣脫身' : full ? '奧義' : '技能', i, full && !can ? ['S + H', '下 + /'] : ['H', '/'], full && !can ? '下 + D' : 'D')
      const size = can ? 20 : full ? 17 : 16
      const w = glyph(label, size, CREAM, CREAM).width + 6
      c.globalAlpha = 0.72
      box(-2, y - 23, w, 21, INK)
      c.globalAlpha = 1
      text(label, i ? ox - 1 : ox + 1, y - 12, size, full || can ? '#fffbe0' : CREAM, i, can ? '#ff7a2a' : full ? '#ffc83a' : CREAM)
    }
  }

  let cards = null
  function select(sim, time) {
    text('選擇你的鬥士', W / 2, 22, 26, '#fffbe0', 0.5, '#ffc83a')
    const cw = 92
    const top = 44
    // 畫面偏矮時縮短卡片，角色名才不會壓到下方的按鍵提示
    const ch = Math.max(84, Math.min(124, H - 206))
    cards = { top, h: ch + 24, w: cw + 10 }
    FIGHTER_IDS.forEach((k, j) => {
      const D = FIGHTERS[k]
      const cx = Math.round(W / 2 + (j - 1.5) * (cw + 10))
      const on = [0, 1].filter((i) => sim.kinds[i] === k)
      const x = cx - cw / 2
      rect(x - 3, top - 3, cw + 6, ch + 6, INK)
      if (on.length) { rect(x - 2, top - 2, cw + 4, ch + 4, TEAM[on[0]].c); if (on[1]) rect(cx, top - 2, cw / 2 + 2, ch + 4, TEAM[1].c) }
      rect(x, top, cw, ch, on.length ? '#3a2468' : '#1e1440')
      // 角色色的地台光
      for (let q = 0; q < 6; q += 1) { c.globalAlpha = 0.1 + q * 0.05; rect(x, top + ch - 40 + q * 4, cw, 4, D.color) }
      c.globalAlpha = 1
      const team = on.length ? on[0] : 0
      const busy = on.length && sim.picks[on[0]].ok
      figure(cast[k][team], busy ? 'win' : 'idle', Math.floor(time * (on.length ? 9 : 0)), cx - 4, top + ch - 6, 1, [x, top, cw, ch])
      text(D.name, cx, top + ch + 14, 18, on.length ? '#fffbe0' : '#b8a8d8', 0.5)
      on.forEach((i) => {
        const w = 26
        const lx = i ? x + cw - w : x
        rect(lx, top, w, 15, TEAM[i].c)
        text(sim.picks[i].ok ? '好' : `${i + 1}P`, lx + w / 2, top + 7, 13, '#ffffff', 0.5)
      })
    })
    const pw = isTouch ? 280 : Math.min(280, W / 2 - 12)
    // 手機只顯示自己的介紹，放中間，兩側留給手指
    for (const i of isTouch ? [0] : [0, 1]) {
      const D = FIGHTERS[sim.kinds[i]]
      const x = isTouch ? Math.round((W - pw) / 2) : i ? W - 8 - pw : 8
      const y = H - 118
      rect(x, y, pw, 110, INK); rect(x + 1, y + 1, pw - 2, 108, TEAM[i].c); rect(x + 3, y + 3, pw - 6, 104, '#1a1038')
      // 半身像放在面板內側，面向對手
      c.save()
      c.beginPath(); c.rect(x + 3, y + 3, pw - 6, 104); c.clip()
      c.translate(i ? x + 3 : x + pw - 3, y - 2)
      if (!i) c.translate(-96, 0)
      if (i) { c.translate(96, 0); c.scale(-1, 1) }
      c.drawImage(cast[sim.kinds[i]][i].bust, 0, 0)
      c.restore()
      const tx = i ? x + pw - 10 : x + 10
      text(`${D.name}　${D.title}`, tx, y + 17, 18, TEAM[i].l, i)
      text(`技能　${D.special}`, tx, y + 38, 16, CREAM, i)
      text(`空中　${D.air}`, tx, y + 57, 16, CREAM, i)
      text(`奧義　${D.ultimate}`, tx, y + 76, 16, '#ffd45a', i)
      text(D.tip, tx, y + 95, 16, '#c8b8e8', i)
      const ok = sim.picks[i].ok
      if (ok || Math.sin(time * 6) > -0.5) text(ok ? '準備完成' : keyFor(i, ['A D 挑選　F 確定', '方向鍵挑選　, 確定'], '← → 挑選　A 確定') || (isTouch ? '點角色卡挑選，再按確定' : '挑選中'), i ? x + pw : x, y - 12, 16, ok ? '#8ff0a8' : '#fffbe0', i)
    }
  }

  function tug(sim, time) {
    const [a, b] = sim.fighters
    const k = Math.max(0.06, Math.min(0.94, 0.5 + (a.mash - b.mash) / 20))
    const left = a.x < b.x ? k : 1 - k
    const [L, R] = a.x < b.x ? TEAM : [TEAM[1], TEAM[0]]
    const w = 200
    const x = W / 2 - w / 2
    const y = 84 + (Math.floor(time * 30) % 2)
    rect(x - 2, y - 2, w + 4, 16, INK); rect(x - 1, y - 1, w + 2, 14, '#fff4e0')
    bar(x, y, Math.round(w * left), 12, [L.l, L.c, L.d]); bar(x + Math.round(w * left), y, w - Math.round(w * left), 12, [R.l, R.c, R.d])
    rect(x + w * left - 1, y - 4, 3, 20, '#ffffff')
  }

  return {
    el,
    hurt(i, k) { jolt[i] = Math.min(1, 0.3 + k) },
    reset() { for (const i of [0, 1]) { now[i] = slow[i] = seen[i] = 100; wait[i] = hit[i] = 0 } last = '' },
    resize(w, h, ratio) {
      const k = Math.max(1, Math.round((h * ratio) / 360))
      W = el.width = Math.ceil((w * ratio) / k)
      H = el.height = Math.ceil((h * ratio) / k)
      last = ''
      if (isTouch) {
        const probe = document.createElement('i')
        probe.style.cssText = 'position:fixed;visibility:hidden;padding-left:max(env(safe-area-inset-left,0px),env(safe-area-inset-right,0px))'
        document.body.append(probe)
        inset = Math.round(((parseFloat(getComputedStyle(probe).paddingLeft) || 0) * ratio) / k)
        probe.remove()
      }
    },
    cardAt(clientX, clientY) {
      if (!cards) return ''
      const b = el.getBoundingClientRect()
      const x = ((clientX - b.left) / b.width) * W
      const y = ((clientY - b.top) / b.height) * H
      if (y < cards.top - 6 || y > cards.top + cards.h) return ''
      return FIGHTER_IDS[Math.floor((x - W / 2) / cards.w + 2)] ?? ''
    },
    update(sim, dt, time) {
      let live = sim.phase === 'select' || !!sim.duel
      sim.fighters.forEach((f, i) => {
        jolt[i] = Math.max(0, jolt[i] - dt * 4)
        hit[i] = Math.max(0, hit[i] - dt * 6)
        if (f.hp < seen[i] - 0.01) { hit[i] = 1; wait[i] = 0.4 }
        seen[i] = f.hp
        now[i] += (f.hp - now[i]) * (1 - Math.exp(-dt * 16))
        if (Math.abs(now[i] - f.hp) < 0.15) now[i] = f.hp
        // 連段期間先累積，讓人看清楚這一輪總共扣了多少
        if (f.state !== 'hit' && f.state !== 'air' || f.hp <= 0) wait[i] -= dt
        if (wait[i] <= 0) slow[i] -= Math.max(14, (slow[i] - now[i]) * 5) * dt
        slow[i] = Math.max(now[i], slow[i])
        if (now[i] !== f.hp || slow[i] > now[i] || hit[i]) live = true
        if (jolt[i] || sim.canBurst(f) || f.gauge >= RULES.gauge || (f.hp <= 25 && f.hp > 0)) live = true
      })
      // 沒有變化就不重畫
      const key = live ? `${Math.floor(time * 60)}${dt === 0}` : JSON.stringify([sim.wins, sim.phase, slow.map(Math.round), sim.fighters.map((f) => [f.kind, Math.round(f.hp * 2), Math.round(f.guard), Math.round(f.gauge), Math.ceil(f.chili), f.burst])])
      if (key === last) return
      last = key
      c.clearRect(0, 0, W, H)
      cards = null
      if (sim.phase === 'select') { select(sim, time); return }
      sim.fighters.forEach((f, i) => side(f, i, sim, time))
      if (sim.duel) tug(sim, time)
    },
    dispose() { el.remove(); glyphs.clear() }
  }
}
