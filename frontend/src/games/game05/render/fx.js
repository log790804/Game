// 粒子、跳動數字、衝擊圈與畫面震動。所有運動都乘上經過時間，不受更新率影響。
import { W } from '../sim'
import { CELL, INK, TEAM, outlined, star } from './art'

const TAU = Math.PI * 2
const px = (v) => (v + 0.5) * CELL
const rand = (a, b) => a + Math.random() * (b - a)

const KO_TEXT = { bite: '一口吞掉！', crash: '撞暈出局！', bump: '撞頭出局！', bomb: '炸飛了！', zap: '電暈了！', parry: '反彈出局！' }

export function createFx({ calm }) {
  let list = []
  let shake = 0
  let flash = 0
  let flashColor = '#fff'
  let punch = 0
  let focus = null

  const add = (p) => { if (list.length < 700) list.push({ age: 0, vx: 0, vy: 0, g: 0, drag: 0, rot: 0, spin: 0, delay: 0, ...p }) }
  const jolt = (n) => { shake = Math.max(shake, calm ? 0 : n) }
  function light(color, k) { flashColor = color; flash = Math.max(flash, calm ? k * 0.4 : k) }

  function burst(x, y, n, { colors, speed = 300, size = 7, kind = 'dot', life = 0.55, g = 0, drag = 3.5, dir, spread = Math.PI }) {
    for (let i = 0; i < n; i += 1) {
      const a = dir === undefined ? rand(0, TAU) : dir + rand(-spread, spread)
      const v = speed * rand(0.35, 1)
      add({ kind, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g, drag, size: size * rand(0.6, 1.2), color: colors[i % colors.length], life: life * rand(0.6, 1.1), rot: rand(0, TAU), spin: rand(-9, 9) })
    }
  }
  const ring = (x, y, r, color, life = 0.35, w = 12) => add({ kind: 'ring', x, y, size: r, color, life, w })
  const text = (x, y, str, color, size = 28, life = 0.9, delay = 0) => add({ kind: 'text', x, y: Math.max(26, y), str, color, size, life, delay })

  // 數字一個一個彈出來的傷害字
  function damage(x, y, n, big) {
    const s = `-${n}`
    const size = big ? 54 : 40
    ;[...s].forEach((ch, i) => text(x + (i - (s.length - 1) / 2) * size * 0.58, y - 34, ch, big ? '#ffd24a' : '#ff6a3c', size, 1, i * 0.045))
  }

  function event(e) {
    const x = px(e.x ?? 0)
    const y = px(e.y ?? 0)
    const t = TEAM[e.id]
    switch (e.type) {
      case 'eat': {
        const c = e.kind === 'gold' ? ['#ffd24a', '#fff3b8'] : e.kind === 'scrap' ? [TEAM[e.owner].main, TEAM[e.owner].light] : ['#ff8a5c', '#fff3b8', '#8fdc6a']
        burst(x, y, e.kind === 'gold' ? 22 : 8, { colors: c, speed: e.kind === 'gold' ? 330 : 190, size: 6, kind: e.kind === 'gold' ? 'star' : 'dot', life: 0.45 })
        text(x, y - 26, `+${e.n}`, e.kind === 'gold' ? '#ffd24a' : '#b9f27c', e.kind === 'gold' ? 38 : 24, 0.6)
        if (e.kind === 'gold') ring(x, y, 60, '#ffe88a')
        break
      }
      case 'dash': burst(x, y, 8, { colors: ['#fff', t.light], speed: 170, size: 10, kind: 'puff', life: 0.4 }); ring(x, y, 34, '#fff', 0.22, 6); break
      case 'bite': {
        const big = e.neck || e.rage
        const a = Math.atan2(e.dy, e.dx)
        add({ kind: 'jaws', x, y, rot: a, size: big ? 62 : 46, color: t.main, life: 0.34 })
        burst(x, y, big ? 26 : 16, { colors: ['#fff', '#ffd24a', TEAM[e.target].light], speed: 480, size: 9, kind: 'star', life: 0.5 })
        burst(x, y, 10, { colors: ['#fff'], speed: 700, size: 16, kind: 'line', life: 0.22, dir: a, spread: 0.7 })
        ring(x, y, big ? 110 : 76, '#fff', 0.28, 16)
        jolt(big ? 15 : 9)
        punch = calm ? 0 : big ? 0.05 : 0.025
        text(x, y - 74, big ? '致命一咬！' : '咬斷！', t.light, big ? 40 : 30, 0.95)
        break
      }
      case 'lose': {
        const m = TEAM[e.id]
        e.cells.forEach((c, i) => burst(px(c.x), px(c.y), 4, { colors: [m.main, m.light, m.dark], speed: 230, size: 8, kind: 'jelly', g: 700, drag: 1.2, life: 0.6 + i * 0.02 }))
        damage(x, y, e.n, e.n >= 6)
        break
      }
      case 'crash': burst(x, y, 12, { colors: ['#fff', '#ffd24a'], speed: 260, size: 9, kind: 'star', life: 0.5 }); burst(x, y, 6, { colors: ['#e9dccb'], speed: 130, size: 13, kind: 'puff', life: 0.5 }); jolt(7); break
      case 'block': text(x, y - 74, '攔截！', TEAM[e.id].light, 32); break
      case 'bump': ring(x, y, 60, '#fff'); burst(x, y, 12, { colors: ['#ffd24a', '#fff'], speed: 280, size: 9, kind: 'star' }); text(x, y - 60, '撞頭！', '#fff', 30); jolt(8); break
      case 'clash': ring(x, y, 120, '#ffd24a', 0.4, 18); burst(x, y, 28, { colors: ['#fff', '#ffd24a', '#ff8a2a'], speed: 620, size: 18, kind: 'line', life: 0.3 }); text(x, y - 60, '拚招！', '#ffd24a', 42); jolt(13); light('#fff', 0.35); break
      case 'parry': ring(x, y, 95, '#ffe88a', 0.4, 14); burst(x, y, 20, { colors: ['#fff', '#ffe88a'], speed: 430, size: 11, kind: 'star', life: 0.6 }); text(x, y - 74, '完美防禦！', '#ffe88a', 34, 1); light('#fff3b8', 0.25); jolt(6); break
      case 'shieldPop': burst(x, y, 18, { colors: ['#a9ecff', '#fff'], speed: 330, size: 8, life: 0.5 }); ring(x, y, 60, '#a9ecff'); text(x, y - 50, '護盾擋下', '#a9ecff', 24); break
      case 'kick': burst(x, y, 8, { colors: ['#fff', '#ffd24a'], speed: 260, size: 9, kind: 'star', life: 0.35 }); ring(x, y, 42, '#fff', 0.2, 8); jolt(e.strong ? 5 : 2); break
      case 'boom':
        light('#fff1c4', 0.5); jolt(18); punch = calm ? 0 : 0.03
        ring(x, y, 95, '#fff', 0.3, 26); ring(x, y, 130, '#ff8a2a', 0.45, 14)
        burst(x, y, 18, { colors: ['#ff8a2a', '#ffd24a', '#fff3b8'], speed: 330, size: 24, kind: 'puff', life: 0.5 })
        burst(x, y, 12, { colors: ['#6d5a80', '#93809f'], speed: 210, size: 26, kind: 'puff', life: 0.85 })
        burst(x, y, 18, { colors: ['#ffd24a', '#fff'], speed: 700, size: 18, kind: 'line', life: 0.35 })
        break
      case 'zap': add({ kind: 'bolt', x, y, size: 1, color: '#fff7a8', life: 0.32, seed: Math.random() * 99 }); light('#d9ccff', 0.45); burst(x, y, 16, { colors: ['#ffd93b', '#fff'], speed: 420, size: 14, kind: 'line', life: 0.3 }); ring(x, y, 60, '#ffd93b'); jolt(9); break
      case 'item': burst(x, y, 14, { colors: ['#fff', '#ffd24a'], speed: 260, size: 8, kind: 'star' }); text(x, y - 46, { magnet: '吸吸磁鐵', shield: '泡泡護盾', storm: '落雷！' }[e.kind], '#fff', 28); break
      case 'spawn': case 'gold': ring(x, y, 46, e.type === 'gold' ? '#ffd24a' : '#fff', 0.4, 6); burst(x, y, 6, { colors: ['#fff'], speed: 120, size: 6, kind: 'star' }); break
      case 'warp': for (const p of [e.from, e]) burst(px(p.x), px(p.y), 9, { colors: ['#d9b8ff', '#fff'], speed: 200, size: 7, kind: 'star', life: 0.4 }); break
      case 'rage':
        light(t.light, 0.6); jolt(14); punch = calm ? 0 : 0.06
        ring(x, y, 190, '#ffd24a', 0.55, 24); ring(x, y, 120, '#fff', 0.4, 16)
        burst(x, y, 34, { colors: ['#ff8a2a', '#ffd24a', t.main], speed: 520, size: 14, kind: 'flame', life: 0.7 })
        break
      case 'ko':
        text(Math.max(130, Math.min(W * CELL - 130, x)), y - 64, KO_TEXT[e.how], t.light, 50, 1.5)
        focus = { x, y, t: 0.75 }
        light('#fff', 0.55); jolt(20)
        ring(x, y, 170, t.light, 0.5, 26); ring(x, y, 100, '#fff', 0.35, 18)
        burst(x, y, 40, { colors: [t.main, t.light, '#fff', '#ffd24a'], speed: 640, size: 12, kind: 'star', life: 0.9 })
        burst(x, y, 14, { colors: ['#fff', t.light], speed: 240, size: 26, kind: 'puff', life: 0.7 })
        add({ kind: 'ghost', x, y, vy: -60, size: 22, color: t.light, life: 1.4 })
        break
      case 'respawn': ring(x, y, 80, t.light, 0.45, 10); burst(x, y, 20, { colors: [t.light, '#fff'], speed: 260, size: 9, kind: 'star', life: 0.6 }); break
      case 'shrink': jolt(8); break
      default:
    }
  }

  // 連續特效：衝刺殘影與變身火焰
  let trail = 0
  function emitFrom(s, x, y, dt) {
    trail += dt
    if (trail < 1 / 90) return
    if (s.dash > 0) {
      add({ kind: 'line', x: x + rand(-14, 14), y: y + rand(-14, 14), vx: -s.dir.x * 260, vy: -s.dir.y * 260, drag: 3, size: 24, color: Math.random() < 0.5 ? '#fff' : TEAM[s.id].light, life: 0.22 })
    }
    if (s.rage > 0) {
      const c = s.cells[Math.floor(Math.random() * Math.min(s.cells.length, 12))]
      add({ kind: 'flame', x: px(c.x) + rand(-12, 12), y: px(c.y) + rand(-8, 8), vy: -90, vx: rand(-25, 25), drag: 1, size: rand(7, 14), color: ['#ff8a2a', '#ffd24a', '#ff5a3c'][Math.floor(rand(0, 3))], life: rand(0.25, 0.5), spin: 0 })
    }
  }

  function update(dt) {
    if (trail >= 1 / 90) trail = 0
    for (const p of list) {
      if (p.delay > 0) { p.delay -= dt; continue }
      p.age += dt
      const k = Math.exp(-p.drag * dt)
      p.vx *= k
      p.vy = p.vy * k + p.g * dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.rot += p.spin * dt
    }
    list = list.filter((p) => p.age < p.life)
    shake *= Math.exp(-9 * dt)
    flash *= Math.exp(-9 * dt)
    punch *= Math.exp(-7 * dt)
    if (focus && (focus.t -= dt) <= 0) focus = null
  }

  function draw(c) {
    for (const p of list) {
      if (p.delay > 0) continue
      const k = p.age / p.life
      const out = 1 - k
      c.save()
      c.translate(p.x, p.y)
      c.fillStyle = p.color
      c.strokeStyle = p.color
      switch (p.kind) {
        case 'dot': c.beginPath(); c.arc(0, 0, p.size * out, 0, TAU); c.fill(); break
        case 'puff': c.globalAlpha = Math.min(1, out * 1.6); c.beginPath(); c.arc(0, 0, p.size * (0.6 + k * 0.7), 0, TAU); c.fill(); break
        case 'jelly': c.rotate(p.rot); c.beginPath(); c.ellipse(0, 0, p.size * (1 - k * 0.6), p.size * 0.72 * (1 - k * 0.6), 0, 0, TAU); c.lineWidth = 4; c.strokeStyle = '#4a1c3c'; c.stroke(); c.fill(); break
        case 'star': c.rotate(p.rot); c.beginPath(); star(c, p.size * (0.4 + out * 0.9)); c.closePath(); c.lineWidth = 3.5; c.lineJoin = 'round'; c.strokeStyle = INK; c.stroke(); c.fill(); break
        case 'flame': c.globalAlpha = Math.min(1, out * 1.5); c.beginPath(); c.moveTo(0, -p.size * 1.7 * out); c.quadraticCurveTo(p.size, 0, 0, p.size * 0.8 * out); c.quadraticCurveTo(-p.size, 0, 0, -p.size * 1.7 * out); c.fill(); break
        case 'line': c.rotate(Math.atan2(p.vy, p.vx)); c.lineCap = 'round'; c.lineWidth = 5 * out; c.beginPath(); c.moveTo(-p.size * out, 0); c.lineTo(p.size * out, 0); c.stroke(); break
        case 'ring': c.globalAlpha = Math.min(1, out * 2); c.lineWidth = Math.max(0.5, p.w * out); c.beginPath(); c.arc(0, 0, p.size * (1 - out ** 3), 0, TAU); c.stroke(); break
        case 'text': {
          const pop = p.age < 0.09 ? 1.7 - (p.age / 0.09) * 0.75 : p.age < 0.16 ? 0.95 + ((p.age - 0.09) / 0.07) * 0.05 : 1
          c.globalAlpha = Math.min(1, out * 3)
          c.translate(0, -Math.min(1, k * 1.6) * 26)
          c.scale(pop, pop)
          outlined(c, p.str, 0, 0, p.size, p.color)
          break
        }
        case 'jaws': {
          // 上下顎合起來咬一口
          const gap = Math.max(0, 1 - k * 3.4) * p.size * 0.9
          c.rotate(p.rot)
          c.globalAlpha = Math.min(1, out * 2.4)
          c.lineWidth = 4; c.lineJoin = 'round'; c.strokeStyle = INK; c.fillStyle = '#fff'
          for (const d of [-1, 1]) {
            c.beginPath()
            const r = p.size
            c.moveTo(-r * 0.7, d * (gap + r * 0.55))
            for (let i = 0; i <= 4; i += 1) { c.lineTo(-r * 0.7 + (i * r * 1.4) / 4, d * (gap + r * 0.38)); if (i < 4) c.lineTo(-r * 0.7 + ((i + 0.5) * r * 1.4) / 4, d * (gap - r * 0.06)) }
            c.lineTo(r * 0.7, d * (gap + r * 0.55))
            c.closePath(); c.stroke(); c.fill()
          }
          break
        }
        case 'bolt': {
          c.globalAlpha = k < 0.35 || (k > 0.45 && k < 0.8) ? 1 : 0.3
          for (const [w, col] of [[20, INK], [13, '#ffd93b'], [5, '#fff']]) {
            c.lineWidth = w; c.strokeStyle = col; c.lineJoin = 'round'; c.beginPath(); c.moveTo(0, 0)
            for (let i = 1; i <= 7; i += 1) c.lineTo(Math.sin(p.seed + i * 2.7) * 30, -i * 90)
            c.stroke()
          }
          break
        }
        case 'ghost':
          c.translate(Math.sin(p.age * 6) * 8, 0)
          c.globalAlpha = Math.min(1, out * 2) * 0.9
          c.beginPath(); c.arc(0, 0, p.size, Math.PI, 0); c.lineTo(p.size, p.size)
          for (let i = 1; i <= 4; i += 1) c.lineTo(p.size - (i * p.size) / 2, p.size - (i % 2) * 9)
          c.closePath(); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 4; c.strokeStyle = INK; c.stroke()
          c.lineWidth = 3
          for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 8 - 4, -5); c.lineTo(s * 8 + 4, 3); c.moveTo(s * 8 + 4, -5); c.lineTo(s * 8 - 4, 3); c.stroke() }
          break
        default:
      }
      c.restore()
    }
  }

  // 蓋在整個畫面上的閃光與集中線
  function overlay(c, v) {
    if (focus && !calm) {
      const a = Math.min(1, focus.t * 3)
      c.save()
      c.translate(focus.x, focus.y)
      c.fillStyle = `rgba(58,36,64,${0.4 * a})`
      for (let i = 0; i < 36; i += 1) {
        const ang = (i / 36) * TAU + (i % 3) * 0.04
        const r = 130 + ((i * 37) % 60)
        c.beginPath(); c.moveTo(Math.cos(ang) * r, Math.sin(ang) * r)
        c.lineTo(Math.cos(ang - 0.05) * 1500, Math.sin(ang - 0.05) * 1500); c.lineTo(Math.cos(ang + 0.05) * 1500, Math.sin(ang + 0.05) * 1500); c.fill()
      }
      c.restore()
    }
    if (flash > 0.02) { c.save(); c.globalAlpha = flash; c.fillStyle = flashColor; c.fillRect(v.x - 40, v.y - 40, v.w + 80, v.h + 80); c.restore() }
  }

  return {
    event, emitFrom, update, draw, overlay, text,
    get shake() { return shake }, get punch() { return punch },
    clear() { list = []; shake = 0; flash = 0; punch = 0; focus = null }
  }
}
