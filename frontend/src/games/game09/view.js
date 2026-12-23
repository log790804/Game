// 把模擬狀態畫成畫面，並把事件轉成特效。不影響勝負。
import { RULES, tierOf } from './sim.js'
import {
  INK, TEAM, clipHole, drawBomb, drawChick, drawField, drawHammer, drawHoleBack, drawHoleFront,
  drawKeycap, drawLand, drawMole, drawMud, drawPaws, drawSky, star
} from './art.js'
import { createFx } from './fx.js'

export const W = 1600
export const H = 900
const CX = [410, 1190]
const ROWS = [{ y: 404, k: 0.8, dx: 194 }, { y: 580, k: 0.92, dx: 212 }, { y: 772, k: 1.06, dx: 232 }]
export const LABELS = [['Q', 'W', 'E', 'A', 'S', 'D', 'Z', 'X', 'C'], ['U', 'I', 'O', 'J', 'K', 'L', 'M', ',', '.']]
const PRANK_LOOK = { mud: ['#8f6048', '#5b3630'], chicks: ['#ffe36b', '#ff9a3c'], rush: ['#c79bff', '#7b4be0'] }
const SPLASH = { bonk: ['#fffbe0', '#ffc21f'], gold: ['#fff59a', '#ff9416'], bad: ['#ffc2c2', '#ff3b50'], cool: ['#e2fbff', '#38bdf5'] }

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v))
const backOut = (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2

export function holePos(id, i) {
  const r = ROWS[Math.floor(i / 3)]
  return { x: CX[id] + ((i % 3) - 1) * r.dx, y: r.y, k: r.k }
}
export function holeAt(x, y) {
  let best = null
  for (const id of [0, 1]) for (let i = 0; i < 9; i += 1) {
    const p = holePos(id, i)
    const d = Math.hypot((x - p.x) / 100, (y - (p.y - 30 * p.k)) / 85) / p.k
    if (d < 1 && (!best || d < best.d)) best = { id, hole: i, d }
  }
  return best
}

export function createView(canvas, { calm = false } = {}) {
  const c = canvas.getContext('2d')
  const sky = document.createElement('canvas')
  const land = document.createElement('canvas')
  const fx = createFx(calm)
  let scale = 1
  let left = 0 // 舞台比例不是 16:9 時的置中位移
  let top = 0
  let time = 0
  let king = null // 地鼠王被敲或躲回去的收尾動畫
  let quake = 0
  const sides = [0, 1].map((id) => ({
    id, shake: 0, flash: 0, trail: 0,
    ham: { ...holePos(id, 4), hole: 4, t: 9, lift: 62 },
    press: new Array(9).fill(9),
    dent: new Array(9).fill(9)
  }))

  function swing(id, hole, lift) {
    const h = sides[id].ham
    Object.assign(h, holePos(id, hole), { hole, t: 0, lift })
    sides[id].press[hole] = 0
    sides[id].dent[hole] = 0
  }
  const shake = (id, v) => { if (!calm) sides[id].shake = Math.min(1, sides[id].shake + v) }

  function event(e) {
    const p = e.hole !== undefined && e.id !== undefined ? holePos(e.id, e.hole) : null
    const head = p && { x: p.x, y: p.y - 66 * p.k }
    switch (e.type) {
      case 'pop':
        fx.spray('dot', p.x, p.y, 4, { a: [-2.7, -0.45], v: [120, 290], g: 1300, life: [0.25, 0.4], size: [4, 8], color: ['#a9683f', '#dc9f6c'] })
        break
      case 'hit': {
        swing(e.id, e.hole, 62)
        const gold = e.kind === 'gold'
        const power = 1 + e.tier * 0.16 + (gold ? 0.3 : 0)
        const cols = gold ? ['#ffd23a', '#fff6b0', '#ff9f1c'] : e.tier >= 2 ? ['#ff8a3c', '#ffe066', '#fff'] : ['#ffe066', '#fff', TEAM[e.id].light]
        fx.impact(head.x, head.y, p.k, power, cols)
        if (gold) fx.coins(head.x, head.y, 9)
        shake(e.id, 0.2 + e.tier * 0.06 + (gold ? 0.12 : 0))
        fx.text(`+${e.points}`, p.x, p.y - 150 * p.k, { size: (gold ? 66 : 50) + e.tier * 7, fill: gold ? SPLASH.gold : e.tier >= 2 ? ['#ffef8a', '#ff5a2c'] : SPLASH.bonk })
        if (e.perfect) fx.text('快槌！', p.x, p.y - 205 * p.k, { size: 34, fill: SPLASH.cool, delay: 0.05 })
        else if (gold || Math.random() < 0.35) fx.text(['咚！', '砰！', '叩！'][Math.floor(Math.random() * 3)], p.x + (Math.random() < 0.5 ? -86 : 86) * p.k, p.y - 88 * p.k, { size: 38, life: 0.45, tilt: Math.random() * 0.5 - 0.25, fill: ['#fff', '#ff8fb0'] })
        break
      }
      case 'helmet':
        swing(e.id, e.hole, 92)
        fx.impact(head.x, head.y - 30 * p.k, p.k, 0.7, ['#cfe9ff', '#fff', '#8fd0ff'])
        fx.add('helmet', head.x, head.y - 40 * p.k, { vx: e.id ? 330 : -330, vy: -720, g: 1700, spin: e.id ? 11 : -11, life: 1 })
        fx.text('鏘！', p.x, p.y - 165 * p.k, { size: 42, life: 0.5, fill: SPLASH.cool })
        shake(e.id, 0.16)
        break
      case 'chick':
        swing(e.id, e.hole, 56)
        fx.spray('paper', head.x, head.y, 16, { v: [140, 480], g: 300, drag: 2.6, life: [0.7, 1.3], size: [9, 16], spin: [-6, 6], color: ['#fff7a8', '#ffd84a'] })
        fx.text(`${e.points}`, p.x, p.y - 150 * p.k, { size: 58, fill: SPLASH.bad })
        fx.text('打錯了！', p.x, p.y - 206 * p.k, { size: 34, fill: SPLASH.bad, delay: 0.05 })
        shake(e.id, 0.3)
        sides[e.id].flash = 0.3
        break
      case 'whiff':
        swing(e.id, e.hole, 4)
        fx.spray('puff', p.x, p.y, 6, { a: [-3, -0.1], v: [80, 210], drag: 4, life: [0.25, 0.42], size: [16, 28], color: '#e9cfa8' })
        fx.text('揮空', p.x, p.y - 74 * p.k, { size: 30, life: 0.45, fill: ['#fff', '#c9bccb'] })
        break
      case 'wipe':
        swing(e.id, e.hole, 26)
        fx.spray('dot', p.x, p.y - 20, 18, { v: [180, 560], g: 1400, life: [0.35, 0.65], size: [7, 16], color: PRANK_LOOK.mud })
        break
      case 'tier':
        fx.text(['', '連擊加溫！', '火力全開！', '極限連打！'][e.tier], CX[e.id], 330, { size: 50 + e.tier * 8, life: 1.1, fill: [['#fff', '#ffd23a'], ['#fff', '#ffd23a'], ['#ffef8a', '#ff5a2c'], ['#ffe0ff', '#c04bff']][e.tier] })
        break
      case 'bomb':
        fx.text('炸彈！', p.x, p.y - 140 * p.k, { size: 40, fill: SPLASH.bad })
        break
      case 'bombHit':
        swing(e.id, e.hole, 40)
        fx.impact(p.x, p.y - 46 * p.k, p.k, 1.35, ['#ffb02e', '#fff2a0', '#ff5a4a'])
        shake(e.id, 0.42)
        fx.text(e.smash ? '截擊！' : e.rally > 2 ? `來回 ${e.rally}！` : '打回去！', p.x, p.y - 160 * p.k, { size: 44 + Math.min(5, e.rally) * 4, fill: ['#ffef8a', '#ff5a2c'] })
        break
      case 'bombLand': shake(e.id, 0.12); fx.ring(p.x, p.y, 110 * p.k, '#ff5a4a', 0.3); break
      case 'boom':
        fx.explode(p.x, p.y - 40)
        sides[e.id].flash = calm ? 0.2 : 0.75
        shake(e.id, 1)
        quake = calm ? 0 : 0.55
        fx.text(`${e.points}`, p.x, p.y - 150, { size: 84, life: 1.2, fill: SPLASH.bad })
        if (e.reward) fx.text(`+${e.reward}`, CX[1 - e.id], 560, { size: 66, life: 1.1, fill: SPLASH.bonk })
        break
      case 'gaugeFull': fx.ring(CX[e.id], 580, 380, TEAM[e.id].main, 0.5, 24); break
      case 'prank':
        fx.text(`${{ mud: '泥巴彈', chicks: '小雞大軍', rush: '加速藥水' }[e.kind]}來襲！`, CX[1 - e.id], 318, { size: 52, life: 0.95, fill: SPLASH.bad })
        break
      case 'reflect':
        fx.ring(CX[e.id], 560, 320, '#bff4ff', 0.45, 40)
        fx.text('反彈！', CX[e.id], 470, { size: 88, life: 1, fill: SPLASH.cool })
        shake(e.id, 0.3)
        break
      case 'prankLand': {
        const x = CX[e.id]
        const [a, b] = PRANK_LOOK[e.kind]
        fx.ring(x, 580, 340, a, 0.45, 34)
        fx.spray(e.kind === 'mud' ? 'dot' : 'star', x, 560, 30, { v: [260, 900], g: 900, life: [0.4, 0.9], size: [10, 24], spin: [-8, 8], color: [a, b] })
        fx.text({ mud: '泥巴彈！', chicks: '小雞大軍！', rush: '加速藥水！' }[e.kind], x, 480, { size: 70, life: 1.1, fill: ['#fff', a] })
        shake(e.id, 0.5)
        break
      }
      case 'king': king = null; quake = calm ? 0 : 0.5; break
      case 'kingPop': king = null; break
      case 'kingHit':
        for (const id of [0, 1]) {
          const q = holePos(id, e.hole)
          if (!e.ids.includes(id)) continue
          swing(id, e.hole, 84)
          fx.impact(q.x, q.y - 90 * q.k, q.k, 1.7, ['#c79bff', '#ffe066', '#fff'])
          fx.text(`+${e.points}`, q.x, q.y - 200 * q.k, { size: 68, fill: ['#fff', '#c04bff'] })
          shake(id, 0.55)
        }
        king = { hole: e.hole, t: 0, ids: e.ids }
        break
      case 'kingMiss': king = { hole: e.hole, t: 0, ids: [] }; break
      case 'kingEnd':
        king = null
        if (e.winner >= 0) {
          fx.add('crown', CX[e.winner], 700, { vy: -900, g: 900, size: 2.6, life: 1.8 })
          fx.confetti(CX[e.winner], 640, 60)
          fx.text(`+${e.points}`, CX[e.winner], 520, { size: 96, life: 1.4, fill: SPLASH.gold })
        }
        break
      case 'suddenHit': { swing(e.id, e.hole, 62); fx.explode(p.x, p.y - 60); fx.coins(p.x, p.y - 60, 24); quake = calm ? 0 : 0.6; break }
      case 'frenzy': quake = calm ? 0 : 0.3; fx.confetti(CX[0], 900, 40); fx.confetti(CX[1], 900, 40); break
      case 'over':
        for (const id of e.winner < 0 ? [0, 1] : [e.winner]) { fx.confetti(CX[id], 760, 90); fx.confetti(CX[id], 500, 50) }
        break
      default:
    }
  }

  /* ---------- 每一格 ---------- */

  function creature(pos, type, { up, squash = 0, mood, uid = 0, hp = 1, k = 1, look = 0, front = true }) {
    const s = pos.k * k
    c.save()
    c.translate(pos.x, pos.y)
    c.save()
    c.scale(pos.k, pos.k)
    clipHole(c)
    c.scale(k, k)
    c.translate(Math.sin(time * 3 + uid) * 2.5, (1 - up) * 158 + 6)
    // 壓扁時往外擠，回彈時拉長
    c.scale(1 + squash * 0.42 + Math.max(0, 1 - up) * -0.08, 1 - squash * 0.56 + Math.sin(time * 7 + uid) * 0.012)
    const blink = (time * 0.7 + uid * 0.37) % 2.4 < 0.07
    if (type === 'chick') drawChick(c, { mood, time: time + uid, blink })
    else drawMole(c, { type, mood, time: time + uid, look, blink, hp })
    c.restore()
    if (type === 'gold' && mood !== 'hit' && Math.sin(time * 9 + uid) > 0.5) star(c, Math.sin(uid + Math.floor(time * 3)) * 62 * s, -88 * s, 13 * s, '#fff', 0, time * 3, 4, 0.3)
    c.restore()
    return front && up > 0.85 && squash < 0.3 && type !== 'chick'
  }
  function hitPose(t) {
    // 前 0.07 秒壓到最扁並停住，這就是打擊的「頓」感
    const squash = t < 0.07 ? 1 : t < 0.2 ? 1 - ((t - 0.07) / 0.13) * 1.35 : -0.35 * (1 - (t - 0.2) / 0.22)
    return { squash, up: t < 0.24 ? 0.9 : 0.9 * (1 - ((t - 0.24) / 0.18) ** 2) }
  }
  function dizzy(x, y, k) {
    for (let i = 0; i < 4; i += 1) {
      const a = time * 6 + (i * Math.PI) / 2
      star(c, x + Math.cos(a) * 56 * k, y + Math.sin(a) * 16 * k, (11 + Math.sin(a) * 3) * k, '#ffe066', 3.5, a)
    }
  }

  function drawHoleSet(sim, s, i) {
    const v = sides[s.id]
    const pos = holePos(s.id, i)
    const h = s.holes[i]
    const dent = v.dent[i] < 0.14 ? Math.sin((v.dent[i] / 0.14) * Math.PI) * 6 : 0
    const at = (fn) => { c.save(); c.translate(pos.x, pos.y + dent); c.scale(pos.k, pos.k); fn(); c.restore() }
    at(() => drawHoleBack(c))
    let paws = null
    const m = h.mole
    if (m) {
      const uid = m.uid
      if (m.state === 'hit') {
        const pose = hitPose(m.t)
        creature(pos, m.type, { ...pose, mood: 'hit', uid, hp: 0 })
        if (m.t > 0.06 && m.type !== 'chick') dizzy(pos.x, pos.y - 104 * pos.k * pose.up, pos.k)
      } else {
        const left = m.life - m.age
        const up = m.state === 'hide' ? 1 - clamp(m.t / 0.14) : backOut(clamp(m.age / 0.16))
        const mood = left < 0.32 ? 'worry' : uid % 3 === 0 ? 'taunt' : 'idle'
        const jolt = m.type === 'helmet' && m.hp === 1 && v.dent[i] < 0.12 ? 0.7 : 0
        if (creature(pos, m.type, { up, squash: jolt, mood, uid, hp: m.hp, look: Math.sin(time * 2.2 + uid) })) paws = m.type
      }
    }
    // 地鼠王與驟死賽的黃金地鼠，兩邊同時出現
    const k = sim.king
    if (k?.state === 'up' && k.hole === i) { if (creature(pos, 'king', { up: backOut(clamp((1.25 - k.show * 0.04 - k.t + 0.02) / 0.12)), mood: 'taunt', k: 1.14 })) paws = 'king' }
    else if (king?.hole === i && king.t < 0.42) {
      const mine = king.ids.includes(s.id)
      if (mine) creature(pos, 'king', { ...hitPose(king.t), mood: 'hit', k: 1.14 })
      else creature(pos, 'king', { up: 1 - clamp((king.t - 0.05) / 0.16), mood: 'taunt', k: 1.14 })
    }
    if (sim.sudden?.state === 'up' && sim.sudden.hole === i) creature(pos, 'gold', { up: backOut(clamp((3 - sim.sudden.t) / 0.12)), mood: 'idle' })

    at(() => { drawHoleFront(c); if (paws) drawPaws(c, paws) })
    if (h.mud > 0) at(() => drawMud(c, clamp(h.mud / 0.4), i))
    const b = sim.bombs.find((q) => q.side === s.id && q.hole === i)
    if (b) at(() => drawBombSpot(b))
    at(() => drawKeycap(c, s.id, LABELS[s.id][i], v.press[i] < 0.12))
  }
  function drawBombSpot(b) {
    if (b.air > 0) {
      const t = b.air / b.flight
      c.lineWidth = 8; c.strokeStyle = '#ff4458'
      c.beginPath(); c.ellipse(0, 0, 66 + t * 130, (66 + t * 130) * 0.45, 0, 0, 7); c.stroke()
      c.globalAlpha = 0.35; c.fillStyle = '#ff4458'; c.beginPath(); c.ellipse(0, 0, 66, 30, 0, 0, 7); c.fill(); c.globalAlpha = 1
      return
    }
    const left = clamp(b.fuse / b.fuseMax)
    c.save(); c.translate(0, -44)
    drawBomb(c, { time, danger: 1 - left })
    c.lineWidth = 15; c.strokeStyle = INK; c.beginPath(); c.arc(0, 0, 70, 0, 7); c.stroke()
    c.lineWidth = 8; c.strokeStyle = left < 0.4 ? '#ff4458' : '#ffe066'
    c.beginPath(); c.arc(0, 0, 70, -Math.PI / 2, -Math.PI / 2 + left * Math.PI * 2); c.stroke()
    c.restore()
  }

  function drawHammerOf(s) {
    const v = sides[s.id]
    const h = v.ham
    const tier = tierOf(s.combo)
    // 0.035 秒揮下、停一下、再彈回來待命
    const a = h.t < 0.035 ? 0.7 * (1 - h.t / 0.035) : h.t < 0.1 ? 0 : 0.62 * backOut(clamp((h.t - 0.1) / 0.22))
    const rest = clamp((h.t - 0.1) / 0.22)
    c.save()
    c.translate(h.x, h.y - h.lift * h.k + (s.stun > 0 ? 40 : 0))
    c.scale(h.k * (s.id ? 1 : -1), h.k)
    c.translate(rest * 74, -rest * 30 + Math.sin(time * 4) * rest * 5)
    c.translate(128, -40); c.rotate(s.stun > 0 ? -0.5 : a); c.translate(-128, 40)
    if (h.t < 0.09) {
      // 揮槌殘影
      c.beginPath(); c.arc(128, -40, 160, Math.PI * 0.99, Math.PI * 1.3); c.lineWidth = 46 * (1 - h.t / 0.09); c.strokeStyle = 'rgba(255, 255, 255, 0.6)'; c.lineCap = 'butt'; c.stroke()
    }
    c.globalAlpha = rest > 0.9 ? 0.82 : 1
    drawHammer(c, s.id, tier, time)
    c.restore()
    if (s.stun > 0) dizzy(h.x, h.y - 90, 1.5)
    return tier
  }

  function frame(sim, dt) {
    time += dt
    fx.update(dt)
    if (king) king.t += dt
    quake = Math.max(0, quake - dt * 1.6)
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.drawImage(sky, 0, 0)
    c.drawImage(land, 0, 0)
    c.setTransform(scale, 0, 0, scale, left, top)
    if (sim.frenzy) {
      c.fillStyle = `rgba(255, 96, 60, ${0.15 + Math.sin(time * 6) * 0.03})`; c.fillRect(-W, -H, W * 3, H * 3)
      c.save(); c.translate(800, 250); c.rotate(calm ? 0 : time * 0.25); c.fillStyle = 'rgba(255, 238, 130, 0.13)'
      for (let i = 0; i < 12; i += 1) { c.rotate(Math.PI / 6); c.beginPath(); c.moveTo(0, 0); c.lineTo(1400, -130); c.lineTo(1400, 130); c.fill() }
      c.restore()
    }
    const q = quake * quake * 26
    c.translate(Math.sin(time * 71) * q, Math.sin(time * 87) * q)

    for (const s of sim.sides) {
      const v = sides[s.id]
      v.shake = Math.max(0, v.shake - dt * 3.4)
      v.flash = Math.max(0, v.flash - dt * 5)
      v.ham.t += dt
      for (let i = 0; i < 9; i += 1) { v.press[i] += dt; v.dent[i] += dt }
      const amp = v.shake * v.shake * 24
      c.save()
      c.translate(Math.sin(time * 83 + s.id) * amp, Math.sin(time * 97) * amp)
      const tier = tierOf(s.combo)
      if (tier && sim.phase === 'play') glow(s.id, tier)
      for (let i = 0; i < 9; i += 1) drawHoleSet(sim, s, i)
      if (s.rush > 0) wind(s.id)
      if (sim.phase !== 'ready') drawHammerOf(s)
      // 連擊火焰，用固定頻率發射，不受更新率影響
      v.trail += dt * tier * 16
      while (v.trail >= 1) {
        v.trail -= 1
        const h = v.ham
        fx.add('flame', h.x + (s.id ? 50 : -50) + (Math.random() - 0.5) * 60, h.y - h.lift - 70, { vy: -170, life: 0.42, size: 14 + tier * 6, color: tier === 3 ? `hsl(${(time * 400) % 360} 95% 68%)` : tier === 2 ? '#ff7a2e' : '#ffd24a' })
      }
      c.restore()
      if (v.flash > 0) { c.fillStyle = `rgba(255, 246, 220, ${v.flash})`; c.fillRect(s.id * 800, 0, 800, H) }
    }
    for (const b of sim.bombs) if (b.air > 0) flyBomb(b, dt)
    for (const p of sim.pranks) flyPrank(p, dt)
    fx.draw(c, 'fx')
    if (sim.king?.state === 'intro') kingIntro(1.5 - sim.king.t)
    fx.draw(c, 'text')
  }

  function glow(id, tier) {
    const x = CX[id]
    const g = c.createRadialGradient(x, 580, 180, x, 580, 440)
    const col = tier === 3 ? '192, 90, 255' : tier === 2 ? '255, 120, 40' : '255, 220, 80'
    g.addColorStop(0, `rgba(${col}, 0)`); g.addColorStop(0.8, `rgba(${col}, ${0.1 + tier * 0.05 + Math.sin(time * 8) * 0.04})`); g.addColorStop(1, `rgba(${col}, 0)`)
    c.fillStyle = g
    c.fillRect(id * 800, 240, 800, 660)
  }
  function wind(id) {
    c.strokeStyle = 'rgba(199, 155, 255, 0.75)'
    c.lineCap = 'round'
    for (let i = 0; i < 12; i += 1) {
      const x = ((i * 211 + time * 1500) % 900) - 100
      if (x < 0 || x > 640) continue
      c.lineWidth = 4 + (i % 3) * 3
      c.beginPath(); c.moveTo(id * 800 + x, 300 + i * 48); c.lineTo(id * 800 + x + 130, 300 + i * 48); c.stroke()
    }
  }
  function flyBomb(b, dt) {
    const a = holePos(b.from, b.fromHole)
    const z = holePos(b.side, b.hole)
    const t = 1 - b.air / b.flight
    const x = a.x + (z.x - a.x) * t
    const y = a.y + (z.y - a.y) * t - 44 - Math.sin(t * Math.PI) * 250
    if (dt) {
      fx.spray('puff', x, y, 1, { v: [10, 60], life: [0.3, 0.5], size: [16, 28], color: ['#fff', '#ffd9a0'] })
      if (b.rally > 2) fx.spray('fire', x, y, 1, { v: [10, 60], life: [0.2, 0.35], size: [26, 46], color: ['#ffb02e', '#ff6a3c'] })
    }
    c.save(); c.translate(x, y); c.scale(1.15, 1.15)
    drawBomb(c, { time, danger: Math.min(0.5, b.rally * 0.1), rot: (b.side ? 1 : -1) * t * 9 })
    c.restore()
  }
  function flyPrank(p, dt) {
    const t = clamp(p.t / RULES.prankFlight)
    const from = CX[1 - p.to]
    const x = from + (CX[p.to] - from) * t
    const y = 620 - Math.sin(t * Math.PI) * 330 - t * 40
    const [a, b] = PRANK_LOOK[p.kind]
    if (dt) fx.spray('star', x, y, 1, { v: [30, 150], life: [0.3, 0.5], size: [10, 20], spin: [-8, 8], color: [a, b, '#fff'] })
    c.save(); c.translate(x, y)
    const s = 1 + Math.sin(time * 26) * 0.08
    c.scale(s, s)
    c.beginPath(); c.arc(0, 0, 62, 0, 7); c.fillStyle = a; c.fill(); c.lineWidth = 7; c.strokeStyle = INK; c.stroke()
    c.scale(0.5, 0.5)
    prankIcon(p.kind)
    c.restore()
  }
  function prankIcon(kind) {
    if (kind === 'mud') { c.translate(0, 18); drawMud(c, 0.9, 2) }
    else if (kind === 'chicks') { c.translate(0, 38); drawChick(c, { time }) }
    else {
      c.beginPath(); c.moveTo(22, -86); c.lineTo(-46, 14); c.lineTo(-4, 14); c.lineTo(-22, 88); c.lineTo(50, -18); c.lineTo(8, -18); c.closePath()
      c.fillStyle = '#fff27a'; c.fill(); c.lineWidth = 9; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke()
    }
  }
  function kingIntro(t) {
    const show = clamp(t / 0.3) * clamp((1.5 - t) / 0.2)
    c.fillStyle = `rgba(45, 18, 62, ${show * 0.6})`; c.fillRect(-60, -60, W + 120, H + 120)
    const up = backOut(clamp(t / 0.4)) * clamp((1.5 - t) / 0.2)
    c.save(); c.translate(800, 860 + (1 - up) * 700); c.scale(4.3, 4.3 + Math.sin(time * 16) * 0.07)
    drawMole(c, { type: 'king', mood: 'taunt', time })
    c.restore()
  }

  return {
    event,
    frame,
    reset() { fx.clear(); king = null; sides.forEach((s) => { s.shake = 0; s.flash = 0; s.ham.t = 9 }) },
    resize(w, h, dpr) {
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      scale = Math.min(canvas.width / W, canvas.height / H)
      left = (canvas.width - W * scale) / 2
      top = (canvas.height - H * scale) / 2
      let b
      for (const [el, draw] of [[sky, drawSky], [land, drawLand]]) {
        el.width = canvas.width
        el.height = canvas.height
        b = el.getContext('2d')
        b.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0)
        draw(b)
      }
      b.setTransform(scale, 0, 0, scale, left, top)
      drawField(b)
    },
    // 觸控或滑鼠點洞口也能玩，平板上可以兩人同時點
    pick(clientX, clientY) {
      const r = canvas.getBoundingClientRect()
      const px = canvas.width / r.width
      return holeAt(((clientX - r.left) * px - left) / scale, ((clientY - r.top) * px - top) / scale)
    },
    dispose() { fx.clear() }
  }
}
