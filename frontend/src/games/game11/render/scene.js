// 坦克大戰的畫面：地面 → 痕跡 → 依前後排序的方塊與坦克 → 砲彈 → 特效 → 前景。
import { COLS, FIELD_H, FIELD_W, ROWS, TILE } from '../maps.js'
import { DASH_CD, RULES } from '../sim.js'
import { createFx, glowSprite, makeCanvas, starPath } from './fx'
import { artReady, drawBarrel, drawBase, drawCrate, drawMine, drawTank, drawTile, drawWater, ITEM_COLORS, loadArt, paintGround, TEAMS, THEMES } from './art'

export const VIEW_W = 1280
export const VIEW_H = 720
const OX = (VIEW_W - FIELD_W) / 2
const OY = 80
export const HEART = 100 // 一格血顯示為 100 點傷害
const WORDS = { charged: '轟！', pierce: '貫！', ram: '撞！', mine: '炸！', barrel: '炸！', meteor: '隕！' }
const lerp = (a, b, k) => a + (b - a) * k
const turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k
const TAU = Math.PI * 2

export function createScene(_, canvas, { calm = false, sim: first } = {}) {
  const ctx = canvas.getContext('2d', { alpha: false })
  const fx = createFx()
  const cam = { x: VIEW_W / 2, y: VIEW_H / 2, z: 1, shake: 0, fx: 0, fy: 0, focus: 0 }
  let ratio = 1
  let sim = first
  let now = 0
  let ground = null
  let decals = null
  let theme = null
  let painted = null
  let poses = []
  let trails = new Map()
  let rustle = new Map()
  let bricks = new Map()
  let baseHit = [9, 9]
  let baseShown = [100, 100]
  let tint = null
  let dirty = true
  let decalFade = 0

  const newPose = () => ({ hull: 0, squash: 0, sq: 0, kick: 0, flash: 0, dust: 0, ghost: 0, pop: 1 })

  function setup() {
    painted = sim.level
    painted.grid0 = [...sim.grid]
    theme = THEMES[painted.theme]
    poses = sim.tanks.map((t) => ({ ...newPose(), hull: t.dir }))
    trails = new Map()
    rustle = new Map()
    bricks = new Map()
    baseHit = [9, 9]
    baseShown = [100, 100]
    fx.clear()
    decals = makeCanvas(FIELD_W, FIELD_H)
    dirty = true
  }

  function repaint() {
    dirty = !artReady() // 圖片還沒載完就下一幀再畫一次
    const k = Math.min(2, Math.max(0.5, ratio))
    ground = makeCanvas(VIEW_W * k, VIEW_H * k)
    const g = ground.getContext('2d')
    g.scale(k, k)
    paintGround(g, painted, VIEW_W, VIEW_H, OX, OY)
  }

  const shake = (v) => { cam.shake = Math.min(1, cam.shake + v * (calm ? 0.25 : 1)) }
  // 對戰中不推近鏡頭，免得把另一位玩家推出畫面；只有基地被毀時才用
  const look = (x, y, s) => { if (!calm) { cam.fx = x; cam.fy = y; cam.focus = s } }

  function scorch(x, y, r) {
    const g = decals.getContext('2d')
    g.fillStyle = 'rgba(50,28,50,.4)'
    g.beginPath()
    for (let i = 0; i < 18; i += 1) {
      const a = (i / 18) * TAU
      const k = r * (i % 2 ? 0.95 : 0.62) * (0.85 + Math.random() * 0.3)
      g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k * 0.82)
    }
    g.fill()
  }

  function event(e, s) {
    if (s !== sim || s.level !== painted) { sim = s; setup() }
    const pose = poses[e.id]
    const team = TEAMS[e.id]
    switch (e.type) {
      case 'fire': {
        const big = e.kind === 'charged' || e.kind === 'pierce'
        pose.kick = big ? 1.5 : 1
        pose.sq = big ? 3.6 : 1.9
        fx.muzzle(e.x, e.y, e.ang, big ? 38 : 24, team.glow)
        if (big) { shake(0.22); fx.ring(e.x, e.y - 12, 60, '#fff', { life: 0.22, width: 7 }) } else shake(0.05)
        break
      }
      case 'charged':
        fx.ring(e.x, e.y - 12, 52, '#ffe98a', { life: 0.3, width: 8 })
        fx.stars(e.x, e.y - 14, 7, '#fff3a8', '#b0701a', { v: 170, size: 6, life: 0.35 })
        break
      case 'dash':
        pose.sq = 3
        fx.ring(e.x, e.y, 46, team.light, { flat: 0.7, width: 8, layer: 0 })
        fx.dust(e.x, e.y + 8, 9, theme.dust, { ang: e.ang + Math.PI, spread: 0.8, v: 230, size: 13, life: 0.5 })
        break
      case 'hit': {
        const crit = e.hp >= 2 || e.kill
        pose.flash = 0.1
        pose.sq = -4
        fx.burst(e.x, e.y - 12, crit ? 62 : 42, '#ffd24a', '#e2502e', 0.2)
        fx.glow(e.x, e.y - 12, crit ? 130 : 85, '#ffb040', 0.25)
        fx.sparks(e.x, e.y - 12, crit ? 18 : 11, '#fff0a0', { ang: e.ang, spread: 0.9, v: crit ? 620 : 430, size: 5 })
        fx.chunks(e.x, e.y - 8, crit ? 7 : 4, [team.main, team.light, team.ink], { ang: e.ang, spread: 1.1, size: 9 })
        fx.number(e.x, e.y - 50, e.hp * HEART, 1 - e.id, crit)
        if (WORDS[e.kind] && !e.kill) fx.word(WORDS[e.kind], e.x + (e.x > FIELD_W - 90 ? -50 : 50), e.y - 44, 32, 3)
        shake(crit ? 0.42 : 0.24)
        break
      }
      case 'kill':
        fx.boom(e.x, e.y - 6, 84)
        fx.chunks(e.x, e.y, 14, [team.main, team.light, team.ink], { v: 300, size: 15 })
        fx.chunks(e.x, e.y, 6, ['#6d5a80', '#a593b8', '#33264a'], { v: 260, size: 13 })
        fx.stars(e.x, e.y - 10, 10, '#ffd24a', '#94501a', { v: 360, size: 12, life: 0.8 })
        fx.word('擊毀！', e.x, Math.max(30, e.y - 66), 44, 3)
        scorch(e.x, e.y, 54)
        shake(0.75)
        break
      case 'baseHit':
        baseHit[e.id] = 0
        fx.number(e.x, e.y - 40, e.n, 1 - e.id, e.n >= 8)
        fx.sparks(e.x, e.y - 12, 8, team.light, { v: 300 })
        fx.chunks(e.x, e.y - 10, 3, ['#e9d9f5', '#fff', '#5a3f70'], { size: 9 })
        shake(e.n >= 8 ? 0.3 : 0.12)
        break
      case 'baseDown':
        for (let i = 0; i < 6; i += 1) fx.boom(e.x + (Math.random() - 0.5) * 90, e.y + (Math.random() - 0.5) * 70, 50 + Math.random() * 50)
        fx.ring(e.x, e.y, 420, TEAMS[e.id].glow, { life: 0.9, width: 26 })
        fx.ring(e.x, e.y, 260, '#fff', { life: 0.6, width: 18 })
        fx.chunks(e.x, e.y, 26, [TEAMS[e.id].main, TEAMS[e.id].light, TEAMS[e.id].ink], { v: 460, size: 17 })
        fx.stars(e.x, e.y, 18, '#ffd24a', '#94501a', { v: 540, size: 15, life: 1.1 })
        scorch(e.x, e.y, 90)
        shake(1)
        look(e.x, e.y, 2.2)
        break
      case 'boom':
        fx.boom(e.x, e.y, e.r)
        if (e.kind === 'barrel') fx.chunks(e.x, e.y, 9, ['#ee5253', '#ff9a90', '#6a1a28'], { v: 280, size: 13 })
        if (e.kind === 'meteor') fx.stars(e.x, e.y, 7, TEAMS[e.by].light, TEAMS[e.by].ink, { v: 300, size: 10 })
        scorch(e.x, e.y, e.r * 0.62)
        shake(e.kind === 'meteor' ? 0.2 : 0.42)
        break
      case 'brick': {
        const set = [theme.brick[0], theme.brick[1], theme.brick[2]]
        bricks.set(e.r * COLS + e.c, 0.16)
        fx.chunks(e.x, e.y - 8, e.gone ? 10 : 4, set, { size: e.gone ? 14 : 9, v: e.gone ? 190 : 130 })
        fx.dust(e.x, e.y, e.gone ? 6 : 2, theme.dust, { size: e.gone ? 15 : 9, v: 70 })
        break
      }
      case 'smash': shake(0.16); break
      case 'bounce':
        fx.sparks(e.x, e.y - 10, 7, '#ffffff', { ang: e.ang, spread: 0.9, v: 340 })
        fx.ring(e.x, e.y - 10, 22, '#ffffff', { life: 0.18, width: 5 })
        break
      case 'shotEnd':
        if (e.why === 'fade') fx.dust(e.x, e.y - 10, 2, '#e9dfee', { size: 7, v: 30 })
        else if (e.why !== 'tank' && e.why !== 'base') {
          fx.burst(e.x, e.y - 10, e.kind === 'charged' ? 34 : 18, '#ffe08a', '#e2702e', 0.14)
          fx.sparks(e.x, e.y - 10, 5, '#ffe08a', { ang: e.ang + Math.PI, spread: 1, v: 260 })
        }
        break
      case 'shotClash':
        fx.burst(e.x, e.y - 10, 34, '#ffffff', '#ffb43a', 0.18)
        fx.ring(e.x, e.y - 10, 54, '#fff3c4', { width: 8 })
        fx.sparks(e.x, e.y - 10, 14, '#fff3a8', { v: 420 })
        fx.word('抵銷', e.x, e.y - 42, 22)
        break
      case 'deflect':
        fx.burst(e.x, e.y - 10, 52, team.light, team.main, 0.2)
        fx.ring(e.x, e.y - 10, 86, '#ffffff', { width: 12 })
        fx.sparks(e.x, e.y - 10, 18, '#ffffff', { ang: e.ang, spread: 0.6, v: 720, size: 5 })
        fx.word('反彈！', e.x, e.y - 58, 34, e.id)
        shake(0.3)
        break
      case 'ram':
        fx.burst(e.x, e.y - 10, 58, '#ffffff', '#ff8a3c', 0.2)
        fx.dust(e.x, e.y, 10, theme.dust, { v: 200, size: 14 })
        break
      case 'clash':
        fx.burst(e.x, e.y - 10, 76, '#ffffff', '#ffb43a', 0.24)
        fx.ring(e.x, e.y, 120, '#fff3c4', { width: 16, flat: 0.8 })
        fx.sparks(e.x, e.y - 10, 26, '#ffe08a', { v: 700, size: 5 })
        fx.word('硬碰硬！', e.x, e.y - 60, 38, 2)
        shake(0.6)
        break
      case 'slam':
        fx.dust(e.x, e.y, 8, theme.dust, { v: 160, size: 13 })
        fx.stars(e.x, e.y - 16, 5, '#ffd24a', '#94501a', { size: 8 })
        shake(0.15 + e.k * 0.2)
        break
      case 'shieldBreak':
        fx.ring(e.x, e.y - 10, 62, '#9fecff', { width: 12 })
        for (let i = 0; i < 12; i += 1) fx.add({ kind: 'star', x: e.x, y: e.y - 10, vx: Math.cos(i * 0.52) * 280, vy: Math.sin(i * 0.52) * 280, drag: 3, spin: 8, size: 9, inner: 0.3, points: 3, color: '#c4f4ff', line: '#2a7fa8', life: 0.5, layer: 2 })
        fx.word('擋下！', e.x, e.y - 52, 28, 1)
        break
      case 'blocked': fx.ring(e.x, e.y - 10, 30, '#ffffff', { life: 0.2 }); break
      case 'drop': fx.ring(e.x, e.y, 60, ITEM_COLORS[e.kind], { life: 0.6, flat: 0.8, layer: 0 }); break
      case 'land':
        fx.dust(e.x, e.y + 8, 9, theme.dust, { v: 130, size: 12 })
        shake(0.08)
        break
      case 'take': {
        const c = ITEM_COLORS[e.kind]
        fx.ring(e.x, e.y - 8, 66, c, { width: 11 })
        fx.glow(e.x, e.y - 8, 100, c, 0.35)
        fx.stars(e.x, e.y - 8, 10, c, '#5a3420', { v: 230 })
        fx.word({ triple: '散彈', pierce: '貫通砲', homing: '追蹤彈', mine: '地雷', shield: '護盾', repair: '維修' }[e.kind], e.x, e.y - 52, 28, e.id)
        pose.sq = 3
        break
      }
      case 'repair':
        fx.ring(e.x, e.y, 110, '#ffe98a', { width: 14 })
        fx.stars(e.x, e.y - 10, 14, '#ffe98a', '#94501a', { v: 260 })
        if (e.n > 0) fx.number(e.x, e.y - 50, `+${e.n}`, 2, false)
        break
      case 'respawn':
        pose.pop = 0
        pose.hull = sim.tanks[e.id].dir
        fx.ring(e.x, e.y, 80, team.light, { life: 0.5, flat: 0.8 })
        fx.glow(e.x, e.y - 20, 120, team.glow, 0.5)
        fx.stars(e.x, e.y - 10, 9, team.light, team.ink, { v: 200 })
        break
      case 'super':
        tint = { t: 1.9, color: team.deep }
        fx.ring(e.x, e.y - 10, 240, team.glow, { life: 0.6, width: 24 })
        fx.ring(e.x, e.y - 10, 130, '#fff', { life: 0.4, width: 14 })
        fx.glow(e.x, e.y - 10, 260, team.glow, 0.6)
        fx.stars(e.x, e.y - 10, 16, '#fff', team.main, { v: 420, size: 13, life: 0.8 })
        for (let i = 0; i < 6; i += 1) {
          const pts = [[0, 0]]
          for (let k = 1; k < 6; k += 1) pts.push([(Math.random() - 0.5) * 26 + Math.cos(i) * k * 9, -k * 46])
          fx.add({ kind: 'bolt', x: e.x + (i - 2.5) * 14, y: e.y - 20, pts, size: 9, color: team.glow, life: 0.3 + i * 0.05, layer: 2 })
        }
        shake(0.6)
        break
      case 'gaugeFull':
        fx.ring(e.x, e.y - 8, 70, '#ffd24a', { width: 11 })
        fx.stars(e.x, e.y - 8, 10, '#ffd24a', '#94501a')
        break
      default:
    }
  }

  // ---- 每一幀 ----
  function updatePoses(dt) {
    sim.tanks.forEach((t, i) => {
      const p = poses[i]
      const k = 1 - Math.exp(-dt * 22)
      p.hull = turn(p.hull, t.dir, k)
      const sp = Math.hypot(t.vx, t.vy)
      p.kick = Math.max(0, p.kick - dt * 6.5)
      p.flash -= dt
      // 彈簧：開火、受擊與起步都會擠壓回彈
      p.sq += (-p.squash * 420 - p.sq * 17) * dt
      p.squash = Math.max(-0.13, Math.min(0.13, p.squash + p.sq * dt))
      const cx = Math.cos(t.dir)
      p.pop = Math.min(1, p.pop + dt * 4)
      if (!t.alive) return
      const c = Math.floor(t.x / TILE)
      const r = Math.floor(t.y / TILE)
      if (sim.grid[r * COLS + c] === '*' && sp > 40) rustle.set(r * COLS + c, 0.3)
      // 履帶印與揚塵
      p.dust += sp * dt
      if (p.dust > 11 && sp > 30) {
        p.dust = 0
        const g = decals.getContext('2d')
        g.save()
        g.translate(t.x, t.y + 4)
        g.rotate(p.hull)
        g.fillStyle = 'rgba(70,40,60,.17)'
        for (const y of [-19, 13]) for (const x of [-9, -3]) g.fillRect(x, y, 3.4, 8)
        g.restore()
        if (Math.random() < 0.5 || t.dash > 0) fx.dust(t.x - cx * 22, t.y + 8 - Math.sin(t.dir) * 18, 1, theme.dust, { ang: t.dir + Math.PI, spread: 0.6, v: 46, size: t.dash > 0 ? 12 : 6.5, life: 0.42 })
      }
      p.ghost -= dt
      if (t.dash > 0 && p.ghost <= 0) {
        p.ghost = 0.028
        fx.add({ kind: 'glow', x: t.x, y: t.y - 8, size: 40, color: TEAMS[i].glow, life: 0.24, layer: 0 })
      }
      if (t.charging && t.charge > 0.1 && Math.random() < dt * 40) {
        const a = Math.random() * TAU
        const m = { x: t.x + Math.cos(t.dir) * 30, y: t.y + Math.sin(t.dir) * 30 }
        fx.add({ kind: 'spark', x: m.x + Math.cos(a) * 38, y: m.y + Math.sin(a) * 38, vx: -Math.cos(a) * 170, vy: -Math.sin(a) * 170, size: 4, color: t.charge >= 1 ? '#fff3a8' : TEAMS[i].glow, life: 0.22, layer: 2 })
      }
    })
    baseHit = baseHit.map((v) => v + dt)
    baseShown = baseShown.map((v, i) => lerp(v, sim.bases[i].hp, 1 - Math.exp(-dt * 5)))
    for (const m of [rustle, bricks]) for (const [k, v] of m) { if (v - dt <= 0) m.delete(k); else m.set(k, v - dt) }
    decalFade += dt
    if (decalFade > 0.7) {
      decalFade = 0
      const g = decals.getContext('2d')
      g.globalCompositeOperation = 'destination-out'
      g.fillStyle = 'rgba(0,0,0,.055)'
      g.fillRect(0, 0, FIELD_W, FIELD_H)
      g.globalCompositeOperation = 'source-over'
    }
  }

  function tank(g, t, x, y) {
    const p = poses[t.id]
    const team = TEAMS[t.id]
    const v = { ...t, x, y }
    g.save()
    if (p.pop < 1) {
      const s = 0.4 + 0.6 * (1 - (1 - p.pop) ** 3) + Math.sin(p.pop * Math.PI) * 0.22
      g.translate(x, y)
      g.scale(s, s)
      g.translate(-x, -y)
    }
    if (t.safe > 0 && Math.floor(now * 14) % 2) g.globalAlpha = 0.55
    if (t.stun > 0) v.x += Math.sin(now * 60) * 1.6
    if (t.charge > 0) { v.x += (Math.random() - 0.5) * t.charge * 2.2; v.y += (Math.random() - 0.5) * t.charge * 2.2 }
    drawTank(g, v, { ...p, flash: p.flash > 0 })
    g.restore()

    if (t.stun > 0) {
      for (let i = 0; i < 3; i += 1) {
        const a = now * 7 + i * 2.1
        g.fillStyle = '#ffd24a'
        starPath(g, x + Math.cos(a) * 25, y - 26 + Math.sin(a) * 7, 7)
        g.fill()
      }
    }
    if (t.gauge >= 100 || t.charge > 0) {
      const r = t.gauge >= 100 ? 52 : 26 + t.charge * 22
      const mx = t.charge > 0 ? x + Math.cos(t.dir) * 31 : x
      const my = t.charge > 0 ? y + Math.sin(t.dir) * 31 : y - 6
      g.save()
      g.globalCompositeOperation = 'lighter'
      g.globalAlpha = t.charge >= 1 ? 0.75 + Math.sin(now * 40) * 0.25 : 0.32 + Math.sin(now * 9) * 0.12
      g.drawImage(glowSprite(t.charge > 0 ? team.glow : '#ffd24a'), mx - r, my - r, r * 2, r * 2)
      g.restore()
    }
    if (t.shield > 0) {
      g.save()
      g.translate(x, y - 10)
      if (t.shield > 2.5 || Math.floor(now * 8) % 2) {
        g.globalAlpha = 0.3
        g.fillStyle = '#9fecff'
        g.beginPath(); g.ellipse(0, 0, 37, 36, 0, 0, TAU); g.fill()
        g.globalAlpha = 1
        g.strokeStyle = '#2a7fa8'
        g.lineWidth = 5
        g.stroke()
        g.strokeStyle = '#d8f8ff'
        g.lineWidth = 2.5
        g.stroke()
        g.lineWidth = 5
        g.lineCap = 'round'
        g.strokeStyle = '#fff'
        g.beginPath(); g.arc(0, 0, 28, 3.5, 4.3); g.stroke()
      }
      g.restore()
    }
  }

  // 血量、彈藥、衝刺冷卻：跟著坦克走，眼睛不必離開戰場
  function status(g, t, x, y) {
    const team = TEAMS[t.id]
    const w = 46
    const top = y < 50 ? y + 34 : y - 50
    g.save()
    g.translate(x - w / 2, top)
    g.fillStyle = team.ink
    g.beginPath(); g.roundRect(-2.5, -2.5, w + 5, 13, 6); g.fill()
    for (let i = 0; i < RULES.hearts; i += 1) {
      const q = w / RULES.hearts
      g.fillStyle = i < t.hearts ? (t.hearts === 1 && Math.floor(now * 7) % 2 ? '#fff' : team.main) : '#6d5a80'
      g.beginPath(); g.roundRect(i * q + 0.8, 0, q - 1.6, 8, 2.5); g.fill()
      if (i < t.hearts) { g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(i * q + 2.5, 1.4, q - 5, 2) }
    }
    if (t.dashCd > 0) {
      g.fillStyle = team.ink
      g.beginPath(); g.roundRect(5, 11, w - 10, 5.5, 2.5); g.fill()
      g.fillStyle = '#fff3a8'
      g.fillRect(7, 12.6, (w - 14) * (1 - t.dashCd / DASH_CD), 2.4)
    }
    if (t.weapon) {
      g.fillStyle = ITEM_COLORS[t.weapon]
      g.strokeStyle = team.ink
      g.lineWidth = 2
      for (let i = 0; i < t.ammo; i += 1) { g.beginPath(); g.arc(w / 2 + (i - (t.ammo - 1) / 2) * 11, -9, 4.2, 0, TAU); g.fill(); g.stroke() }
    }
    g.restore()
  }

  function shots(g, alpha, dt) {
    const alive = new Set()
    for (const s of sim.shots) {
      alive.add(s.id)
      const x = lerp(s.px ?? s.x, s.x, alpha)
      const y = lerp(s.py ?? s.y, s.y, alpha)
      const team = TEAMS[s.owner]
      const tr = trails.get(s.id) ?? []
      if (dt > 0) tr.push([x, y])
      if (tr.length > (s.kind === 'pierce' ? 16 : 10)) tr.shift()
      trails.set(s.id, tr)
      const big = s.kind === 'charged' || s.bonus > 0
      const r = s.r * (big ? 1.25 : 1.15)
      // 影子讓砲彈看起來飛在半空
      g.fillStyle = 'rgba(40,20,60,.22)'
      g.beginPath(); g.ellipse(x, y + 7, r, r * 0.6, 0, 0, TAU); g.fill()
      g.save()
      g.translate(0, -12)
      g.lineCap = 'round'
      g.globalCompositeOperation = 'lighter'
      for (let i = 1; i < tr.length; i += 1) {
        const u = i / tr.length
        g.globalAlpha = u * 0.6
        g.strokeStyle = s.kind === 'pierce' ? '#c98bff' : big ? '#ffc04a' : team.glow
        g.lineWidth = r * 2 * u
        g.beginPath(); g.moveTo(tr[i - 1][0], tr[i - 1][1]); g.lineTo(tr[i][0], tr[i][1]); g.stroke()
      }
      g.globalAlpha = 0.8
      const q = r * (big ? 3.6 : 2.7)
      g.drawImage(glowSprite(s.kind === 'pierce' ? '#b06cff' : big ? '#ffb040' : team.glow), x - q, y - q, q * 2, q * 2)
      g.restore()
      g.save()
      g.translate(x, y - 12)
      g.rotate(Math.atan2(s.vy, s.vx))
      const long = s.kind === 'pierce' ? 2.4 : s.kind === 'homing' ? 1.7 : 1.35
      g.fillStyle = team.ink
      g.beginPath(); g.ellipse(0, 0, r * long + 2.4, r + 2.4, 0, 0, TAU); g.fill()
      g.fillStyle = s.kind === 'pierce' ? '#e6ccff' : team.main
      g.beginPath(); g.ellipse(0, 0, r * long, r, 0, 0, TAU); g.fill()
      if (s.kind === 'homing') { g.fillStyle = '#fff'; g.fillRect(-r * 0.3, -r, r * 0.6, r * 2) }
      g.fillStyle = '#fffbe0'
      g.beginPath(); g.ellipse(r * 0.3, -r * 0.2, r * long * 0.5, r * 0.45, 0, 0, TAU); g.fill()
      g.restore()
      if (dt > 0 && s.kind === 'homing' && Math.random() < 0.6) fx.dust(x, y - 12, 1, '#efe6f4', { size: 6, v: 14, life: 0.5 })
      if (dt > 0 && big && Math.random() < 0.7) fx.sparks(x, y - 12, 1, '#ffd24a', { ang: Math.atan2(-s.vy, -s.vx), spread: 0.6, v: 160 })
    }
    for (const id of trails.keys()) if (!alive.has(id)) trails.delete(id)
  }

  function meteors(g) {
    for (const m of sim.meteors) {
      if (m.wait > 0) continue
      const team = TEAMS[m.owner]
      const u = 1 - m.fall / 0.85
      g.save()
      g.translate(m.x, m.y)
      g.globalAlpha = 0.25 + u * 0.2
      g.fillStyle = '#ff4a3c'
      g.beginPath(); g.ellipse(0, 0, 60 * u, 52 * u, 0, 0, TAU); g.fill()
      g.globalAlpha = 1
      g.strokeStyle = '#fff'
      g.lineWidth = 6
      g.beginPath(); g.ellipse(0, 0, 60, 52, 0, 0, TAU); g.stroke()
      g.strokeStyle = '#ff3d4a'
      g.lineWidth = 3.4
      g.stroke()
      g.beginPath(); for (let i = 0; i < 4; i += 1) { const a = i * TAU / 4 + now * 2; g.moveTo(Math.cos(a) * 14, Math.sin(a) * 12); g.lineTo(Math.cos(a) * 42, Math.sin(a) * 36) } g.stroke()
      g.restore()
      const h = m.fall / 0.85
      const x = m.x - h * 220
      const y = m.y - h * 640
      g.save()
      g.translate(x, y)
      g.rotate(1.24)
      g.globalCompositeOperation = 'lighter'
      const q = 60
      g.drawImage(glowSprite(team.glow), -q, -q, q * 2, q * 2)
      g.globalCompositeOperation = 'source-over'
      for (const [w, l, c] of [[20, 150, team.main], [13, 110, '#ffb43a'], [7, 70, '#fffbe0']]) { g.fillStyle = c; g.globalAlpha = 0.85; g.beginPath(); g.moveTo(0, -w); g.quadraticCurveTo(-l * 0.5, -w * 0.6, -l, Math.sin(now * 40) * 5); g.quadraticCurveTo(-l * 0.5, w * 0.6, 0, w); g.fill() }
      g.globalAlpha = 1
      g.fillStyle = team.ink; g.beginPath(); g.arc(0, 0, 18, 0, TAU); g.fill()
      g.fillStyle = team.main; g.beginPath(); g.arc(0, 0, 15, 0, TAU); g.fill()
      g.fillStyle = team.light; g.beginPath(); g.arc(3, -4, 9, 0, TAU); g.fill()
      g.fillStyle = '#fff'; g.beginPath(); g.arc(6, -6, 4, 0, TAU); g.fill()
      g.restore()
    }
  }

  function frame(s, dt, alpha, real) {
    if (s !== sim || s.level !== painted) { sim = s; setup() }
    if (dirty) repaint()
    now += dt
    updatePoses(dt)
    fx.update(dt)
    cam.shake = Math.max(0, cam.shake - real * 1.9)
    cam.focus -= real
    const near = cam.focus > 0
    const k = 1 - Math.exp(-real * (near ? 9 : 4))
    cam.z = lerp(cam.z, near ? 1.16 : 1, k)
    // 只有放大時才移動鏡頭，而且不會拍到場外
    const mx = VIEW_W / 2 - VIEW_W / 2 / cam.z
    const my = VIEW_H / 2 - VIEW_H / 2 / cam.z
    const cl = (v, m, c) => Math.max(c - m, Math.min(c + m, v))
    cam.x = cl(lerp(cam.x, near ? cam.fx + OX : VIEW_W / 2, k), mx, VIEW_W / 2)
    cam.y = cl(lerp(cam.y, near ? cam.fy + OY : VIEW_H / 2, k), my, VIEW_H / 2)

    const g = ctx
    const q = cam.shake * cam.shake * 17
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.fillStyle = theme.edge
    g.fillRect(0, 0, canvas.width, canvas.height)
    const sc = ratio * cam.z * (1 + cam.shake * cam.shake * 0.02)
    g.setTransform(sc, 0, 0, sc, canvas.width / 2 - (cam.x + Math.sin(now * 91) * q) * sc, canvas.height / 2 - (cam.y + Math.cos(now * 77) * q) * sc)
    g.drawImage(ground, 0, 0, VIEW_W, VIEW_H)
    g.translate(OX, OY)
    g.imageSmoothingEnabled = false
    drawWater(g, painted, now)
    g.drawImage(decals, 0, 0)
    for (const m of sim.mines) drawMine(g, m, now)
    fx.draw(g, 0)

    // 依畫面前後排序，坦克才會正確地被牆擋住
    const items = []
    for (let i = 0; i < sim.grid.length; i += 1) {
      const ch = sim.grid[i]
      if (ch !== '#' && ch !== 'S' && ch !== '*') continue
      const c = i % COLS
      const r = (i - c) / COLS
      items.push([ch === '*' ? (r + 1) * TILE + 8 : (r + 1) * TILE - 16, () => {
        let x = c * TILE
        const y = r * TILE
        const jolt = bricks.get(i)
        if (jolt) x += Math.sin(jolt * 90) * jolt * 18
        if (ch === '*' && rustle.get(i)) x += Math.sin(now * 45) * 2
        drawTile(g, ch, x, y, ch === '#' && sim.brick[i] < 2)
      }])
    }
    for (const b of sim.barrels) items.push([b.y + 10, () => drawBarrel(g, b, now)])
    for (const b of sim.bases) items.push([b.y + 14, () => drawBase(g, b, baseHit[b.id])])
    for (const c of sim.crates) items.push([c.fall > 0 ? 9e3 : c.y + 10, () => drawCrate(g, c, now)])
    const at = sim.tanks.map((t) => [lerp(t.px ?? t.x, t.x, alpha), lerp(t.py ?? t.y, t.y, alpha)])
    sim.tanks.forEach((t, i) => { if (t.alive) items.push([at[i][1] + 6, () => tank(g, t, ...at[i])]) })
    items.sort((a, b) => a[0] - b[0])
    for (const it of items) it[1]()

    shots(g, alpha, dt)
    fx.draw(g, 1)
    meteors(g)
    for (const b of sim.bases) baseBar(g, b)
    sim.tanks.forEach((t, i) => { if (t.alive && !t.hidden) status(g, t, ...at[i]) })
    fx.draw(g, 2)
    fx.draw(g, 3)

    // 必殺技的色調
    g.setTransform(1, 0, 0, 1, 0, 0)
    if (tint) {
      tint.t -= dt
      g.globalAlpha = Math.min(0.3, Math.max(0, tint.t * 0.4))
      g.fillStyle = tint.color
      g.globalCompositeOperation = 'multiply'
      g.fillRect(0, 0, canvas.width, canvas.height)
      g.globalCompositeOperation = 'source-over'
      g.globalAlpha = 1
      if (tint.t <= 0) tint = null
    }
  }

  function baseBar(g, b) {
    const w = 62
    const low = baseShown[b.id] > b.hp + 0.5
    g.save()
    g.translate(Math.max(4, Math.min(FIELD_W - w - 4, b.x - w / 2)), b.y + 27)
    g.fillStyle = TEAMS[b.id].ink
    g.beginPath(); g.roundRect(-3, -3, w + 6, 14, 6); g.fill()
    g.fillStyle = '#6d5a80'
    g.fillRect(0, 0, w, 8)
    if (low) { g.fillStyle = '#fff'; g.fillRect(0, 0, (w * baseShown[b.id]) / 100, 8) }
    g.fillStyle = b.hp < 35 && Math.floor(now * 6) % 2 ? '#ffd24a' : TEAMS[b.id].main
    g.fillRect(0, 0, (w * b.hp) / 100, 8)
    g.fillStyle = 'rgba(255,255,255,.45)'
    g.fillRect(0, 1.2, (w * b.hp) / 100, 2.2)
    g.restore()
  }

  loadArt()
  setup()
  return {
    event,
    frame,
    reset(s) { sim = s; setup() },
    resize(w, h, dpr) {
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      ratio = Math.min(canvas.width / VIEW_W, canvas.height / VIEW_H)
      dirty = true
    },
    dispose() { fx.clear(); trails.clear() },
    fx
  }
}
