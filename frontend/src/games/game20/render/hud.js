// 血條、頭像、能量格與選角畫面，畫成貼圖後固定在鏡頭上方。
import { drawPortrait, lookOf } from './character.js'
import { FIGHTERS, FIGHTER_IDS } from '../moves.js'
import { RULES } from '../sim.js'
import { FONT } from '@/shared/arcade2d/fx'
import { cel, rgba } from '@/shared/arcade2d/paint'

const W = 1560
const H = 640
const TEAM = [{ c: '#ff5f93', d: '#a8245c', l: '#ffc4d8', line: '#4a1538' }, { c: '#3f9dff', d: '#1a57b8', l: '#bfe1ff', line: '#142c5c' }]

export function createHud(paint) {
  const tex = paint.texture(W, H, () => {}, { ox: W / 2, oy: 0, res: 1.25 })
  tex.generateMipmaps = false
  tex.minFilter = paint.THREE.LinearFilter
  const mesh = paint.sprite(tex, { unit: 100, order: 230 })
  const c = tex.image.getContext('2d')
  const slow = [100, 100]
  const jolt = [0, 0]
  let last = ''

  const text = (s, x, y, size, fill, line, align = 'left', w = 0.22) => {
    c.font = `900 ${size}px ${FONT}`
    c.textAlign = align
    c.textBaseline = 'middle'
    if (line) { c.lineWidth = size * w; c.strokeStyle = line; c.strokeText(s, x, y) }
    c.fillStyle = fill
    c.fillText(s, x, y)
  }
  const slant = (x, y, w, h, k = 10) => `M ${x + k} ${y} L ${x + w + k} ${y} L ${x + w} ${y + h} L ${x} ${y + h} Z`

  function side(f, i, sim, time) {
    const T = TEAM[i]
    const L = lookOf(f.kind, f.alt)
    c.save()
    if (i) c.scale(-1, 1)
    c.translate(-W / 2 + 14 + (jolt[i] ? Math.sin(time * 90) * 7 * jolt[i] : 0), 0)
    // 血條：先畫底，再畫慢慢追上的白條，最後是目前血量
    const x0 = 104
    const len = 520
    cel(c, slant(x0 - 8, 22, len + 16, 46, 14), { fill: T.line })
    cel(c, slant(x0, 28, len, 34, 10), { fill: ['#4d2a4a', '#6a3c5c'], y: [28, 62] })
    const bar = (v, fill) => { if (v > 0) cel(c, slant(x0 + len * (1 - v / 100), 28, len * v / 100, 34, 10), { fill, y: [28, 62] }) }
    bar(slow[i], '#fff3d0')
    bar(f.hp, f.hp > 25 ? [T.l, T.c, T.d] : Math.sin(time * 12) > 0 ? ['#fff0a0', '#ff9a3c', '#d8402c'] : ['#ffd0a0', '#ff5a3c', '#b02030'])
    c.save(); c.globalAlpha = 0.45; c.fillStyle = '#fff'; c.fillRect(x0 + len * (1 - f.hp / 100) + 10, 32, Math.max(0, len * f.hp / 100 - 8), 6); c.restore()
    // 防禦值
    cel(c, slant(x0 - 4, 74, 250, 16, 5), { fill: T.line })
    if (f.guard > 0) cel(c, slant(x0, 77, 242 * f.guard / 100, 10, 3), { fill: f.guard < 35 ? ['#ffb09a', '#f04a3a'] : ['#e9fff2', '#59d6a0'], y: [77, 87] })
    // 頭像
    cel(c, 'M 0 46 a 50 50 0 1 0 100 0 a 50 50 0 1 0 -100 0 Z', { fill: [T.l, T.c], y: [-4, 96], line: T.line, lw: 6 })
    c.save()
    c.beginPath(); c.arc(50, 46, 48, 0, 7); c.clip()
    c.translate(48, 54); c.scale(1.12, 1.12)
    const face = f.state === 'dizzy' ? 'dizzy' : f.hp <= 0 ? 'ko' : f.hurt > 0.4 ? 'hurt' : f.hp <= 25 ? 'tired' : sim.phase === 'ko' && sim.roundWinner === f.id ? 'happy' : 'fierce'
    drawPortrait(c, L, face)
    c.restore()
    // 勝場
    for (let k = 0; k < RULES.wins; k += 1) {
      c.save(); c.translate(x0 + len - 26 - k * 40, 92)
      c.beginPath()
      for (let j = 0; j < 10; j += 1) { const a = j * 0.6283 - 1.571; const r = j % 2 ? 7.5 : 16; c.lineTo(Math.cos(a) * r, Math.sin(a) * r) }
      c.closePath()
      c.lineWidth = 8; c.strokeStyle = T.line; c.stroke()
      c.fillStyle = k < sim.wins[i] ? '#ffd84a' : '#7a5a7c'; c.fill()
      c.restore()
    }
    c.restore()
    // 文字不能鏡像
    const sx = i ? 1 : -1
    text(FIGHTERS[f.kind].name, sx * (W / 2 - 14 - x0 - 258), 90, 24, '#fffaf0', T.line, i ? 'right' : 'left')
    if (f.chili > 0) text(`辣勁 ${Math.ceil(f.chili)}`, sx * (W / 2 - 14 - x0 - 344), 90, 22, '#ffcf5a', '#7a1a20', i ? 'right' : 'left')
  }

  // 能量格靠近頭像下方
  function gauge(f, i, time) {
    const T = TEAM[i]
    c.save()
    if (i) c.scale(-1, 1)
    c.translate(-W / 2 + 14, 0)
    const full = f.gauge >= RULES.gauge
    for (let k = 0; k < 3; k += 1) {
      const v = Math.max(0, Math.min(1, f.gauge / RULES.bar - k))
      const x = 20 + k * 92
      cel(c, slant(x - 4, 110, 88, 24, 8), { fill: T.line })
      cel(c, slant(x, 114, 80, 16, 5), { fill: '#5c4468' })
      if (v > 0) cel(c, slant(x, 114, 80 * v, 16, 5), { fill: full ? (Math.sin(time * 14 - k) > 0 ? ['#ffffff', '#ffe25a'] : ['#fff4a8', '#ffb02e']) : v >= 1 ? ['#fff6b8', '#ffc53a'] : ['#cdb6f4', '#8f6bd8'], y: [114, 130] })
    }
    c.restore()
    if (full) text(i ? '奧義 ↓ + /' : '奧義 S + H', (i ? 1 : -1) * (W / 2 - 26), 156, 26, '#ffe25a', '#6b1a3c', i ? 'right' : 'left')
  }

  function select(sim, time) {
    text('選擇你的鬥士', 0, 40, 50, '#fffaf0', '#4a1f45', 'center')
    const cw = 210
    FIGHTER_IDS.forEach((k, j) => {
      const D = FIGHTERS[k]
      const x = (j - 1.5) * (cw + 22)
      const on = [0, 1].filter((i) => sim.kinds[i] === k)
      c.save()
      c.translate(x, 100 - (on.length ? 8 + Math.sin(time * 5) * 3 : 0))
      const box = `M ${-cw / 2 + 18} 0 H ${cw / 2 - 18} Q ${cw / 2} 0 ${cw / 2} 18 V 192 Q ${cw / 2} 210 ${cw / 2 - 18} 210 H ${-cw / 2 + 18} Q ${-cw / 2} 210 ${-cw / 2} 192 V 18 Q ${-cw / 2} 0 ${-cw / 2 + 18} 0 Z`
      cel(c, box, { fill: ['#fffaf0', rgba(D.glow, 1), D.color], y: [0, 250], line: '#4a1f45', lw: 6 })
      on.forEach((i) => { c.lineWidth = on.length > 1 && i ? 5 : 12; c.strokeStyle = TEAM[i].c; c.stroke(new Path2D(box)) })
      c.save(); c.translate(-2, 92); c.scale(1.7, 1.7); drawPortrait(c, lookOf(k, false), on.length ? 'fierce' : 'calm'); c.restore()
      text(D.name, 0, 178, 34, '#fffaf0', '#4a1f45', 'center')
      on.forEach((i) => {
        const px = (i ? 1 : -1) * (cw / 2 - 26)
        cel(c, `M ${px - 32} -16 h 64 v 34 h -64 Z`, { fill: TEAM[i].c, line: TEAM[i].line, lw: 4 })
        text(sim.picks[i].ok ? '好！' : `${i + 1}P`, px, 2, 24, '#fff', TEAM[i].line, 'center')
      })
      c.restore()
    })
    for (const i of [0, 1]) {
      const D = FIGHTERS[sim.kinds[i]]
      const x = (i ? 1 : -1) * (W / 2 - 24)
      const al = i ? 'right' : 'left'
      const y = 350
      text(D.title, x, y, 34, TEAM[i].l, TEAM[i].line, al)
      text(`技能　${D.special}`, x, y + 40, 24, '#fffaf0', '#4a1f45', al)
      text(`奧義　${D.ultimate}`, x, y + 72, 24, '#ffe08a', '#4a1f45', al)
      text(D.tip, x, y + 104, 20, '#fffaf0', '#4a1f45', al)
      text(sim.picks[i].ok ? '準備完成' : i ? '← → 挑選　, 確定' : 'A D 挑選　F 確定', x, y + 140, 24, sim.picks[i].ok ? '#9cf0b0' : '#ffd84a', '#4a1f45', al)
    }
  }

  return {
    mesh,
    hurt(i, k) { jolt[i] = Math.min(1, 0.3 + k) },
    reset() { slow[0] = slow[1] = 100 },
    update(sim, dt, time) {
      let moving = false
      sim.fighters.forEach((f, i) => {
        jolt[i] = Math.max(0, jolt[i] - dt * 4)
        if (slow[i] < f.hp) slow[i] = f.hp
        else if (f.state !== 'hit' && f.state !== 'air' && slow[i] > f.hp) slow[i] = Math.max(f.hp, slow[i] - dt * 60)
        if (jolt[i] || f.gauge >= RULES.gauge || (f.hp <= 25 && f.hp > 0)) moving = true
      })
      // 內容沒變就不重畫，省下上傳貼圖的時間
      const key = sim.phase === 'select' || moving ? `${Math.floor(time * 30)}` : JSON.stringify([sim.wins, sim.phase, slow.map(Math.round), sim.fighters.map((f) => [f.kind, Math.round(f.hp * 2), Math.round(f.guard / 2), Math.round(f.gauge / 2), f.state === 'dizzy', f.hurt > 0.4, Math.ceil(f.chili)])])
      if (key === last) return
      last = key
      c.clearRect(-W, -10, W * 2, H + 20)
      if (sim.phase === 'select') select(sim, time)
      else sim.fighters.forEach((f, i) => { side(f, i, sim, time); gauge(f, i, time) })
      tex.needsUpdate = true
    }
  }
}
