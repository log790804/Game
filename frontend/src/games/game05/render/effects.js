// 把規則事件轉成像素特效、鏡頭與光源。座標已由 at() 換成公尺（y 向上）。
import { RULES } from '../sim'

export const RAMP = ['fire', 'ice']
export const LIGHT = ['#ff9a5a', '#7fe0ff']
export const TINT = ['#ff4a5a', '#3f9dff']
const JELLY = [['#ffd0c0', '#ff5a5a', '#c81e30', '#5a0f28'], ['#e0fbff', '#6fc8ff', '#2f78e0', '#1a2a7a']]
const FRUIT = [['#ffe0d0', '#ff5a5a', '#d01e3a', '#6a1030'], ['#f4ffd0', '#b8f04a', '#6ab82c', '#2a6a30'], ['#f4e0ff', '#c07aff', '#7a2ae0', '#3a1a80']]
const KO_TEXT = { bite: '一口吞掉！', crash: '撞暈出局！', bump: '撞頭出局！', bomb: '炸飛了！', zap: '電暈了！', net: '一網打盡！', parry: '反彈出局！' }
const ITEM_TEXT = { magnet: '吸力磁鐵', shield: '守護之盾', storm: '落雷！' }
const { PI, atan2, sin, cos } = Math
const BLUE = { top: '#e8fbff', bottom: '#6fd0ff' }
const RED = { top: '#ffe0c0', bottom: '#ff7a4a' }
const GOLD = { top: '#fffbe0', bottom: '#ffc02a' }
const INK = '#160c28'

export function createEffects(stage, fx, at) {
  const team = (id) => (id ? BLUE : RED)
  // 文字不超出場地左右與上緣，並避開剛跳出來的字
  let recent = []
  function say(str, x, y, size, style, life = 0.9) {
    const now = stage.time
    recent = recent.filter((r) => now - r.at < 0.7 && r.at <= now)
    const px = Math.max(-7.4, Math.min(7.4, x))
    const w = (str.length * size) / stage.ppm / 2
    const h = size / stage.ppm
    let py = Math.min(4.4, y)
    const hit = () => recent.find((r) => Math.abs(r.x - px) < r.w + w && Math.abs(r.y - py) < (r.h + h) * 0.6)
    const step = py > 1.5 ? -0.3 : 0.3
    for (let i = 0; i < 14 && hit(); i += 1) py += step
    recent.push({ x: px, y: py, w, h, at: now })
    fx.text(str, px, py, { size, life, vy: 2.4, g: 3.4, ink: INK, ...style })
  }
  // 地面吃光較強，把光源調弱以免洗白
  const glow = (x, y, r, ramp, o = {}) => fx.glow(x, y, r, ramp, { ...o, light: (o.light ?? 1) * 0.5 })
  const burst = (x, y, n, ramp, o = {}) => fx.sparks(x, y, n, ramp, { g: 0, speed: 8, ...o })

  // 上下兩排獠牙合起來：兩道對撞的刀光
  function jaws(x, y, a, r, ramp) {
    const d = (a * 180) / PI
    fx.slash(x - cos(a) * 0.4, y - sin(a) * 0.4, { from: d + 130, to: d - 6, r, width: r * 0.42, ramp, life: 0.26 })
    fx.slash(x - cos(a) * 0.4, y - sin(a) * 0.4, { from: d - 130, to: d + 6, r, width: r * 0.42, ramp, life: 0.26 })
  }

  const on = {
    eat(e, x, y) {
      const gold = e.kind === 'gold'
      const ramp = gold ? 'gold' : e.kind === 'scrap' ? JELLY[e.owner] : FRUIT[(e.look ?? e.n) % 3]
      burst(x, y, gold ? 26 : 9, ramp, { speed: gold ? 9 : 5, life: 0.4 })
      fx.star(x, y, gold ? 1.1 : 0.5, gold ? 'gold' : 'white', { n: 8, life: 0.18 })
      if (!e.net) say(`+${e.n}`, x, y + 0.5, gold ? 28 : 18, gold ? GOLD : { top: '#f4ffd0', bottom: '#8fe04a' }, 0.6)
      if (gold) { fx.ring(x, y, 1.6, 'gold', { thick: 5 }); glow(x, y, 2.4, 'gold', { life: 0.5 }) } else glow(x, y, 0.9, RAMP[e.id], { life: 0.2, power: 0.5 })
    },
    net(e, x, y) {
      const r = RAMP[e.id]
      for (const c of e.inside) {
        const [cx, cy] = at(c.x, c.y)
        const late = Math.hypot(cx - x, cy - y) * 0.04
        for (let k = 0; k < (e.inside.length > 30 ? 1 : 3); k += 1) fx.dot({ x: cx + fx.R(-0.4, 0.4), y: cy + fx.R(-0.3, 0.3), vy: fx.R(2, 5), g: 3, life: fx.R(0.3, 0.6) + late, size: fx.pick([2, 3, 4]), streak: 0.03, ramp: r })
      }
      const size = Math.min(4, 1 + Math.sqrt(e.inside.length) * 0.45)
      fx.ring(x, y, size, r, { squash: 0.8, thick: 6 }); fx.gather(x, y, 'gold', size, 18); glow(x, y, size + 1, r, { life: 0.45, light: 1.4 })
      stage.shake(e.caught ? 0.8 : 0.3)
      if (e.caught) { stage.flash(0.45, LIGHT[e.id]); stage.split(5); stage.focus(x * 0.6, y * 0.6, 0.45, 0.78); fx.star(x, y, 2.4, r, { n: 18, life: 0.3 }) }
      say(e.caught ? '圍困！' : e.n > 0 ? `收網 +${e.n}` : '收網', x, y + 1, e.caught ? 36 : e.n > 2 ? 30 : 22, e.caught || e.n > 2 ? GOLD : team(e.id))
    },
    drop(e, x, y) { fx.ring(x, y, 1.4, 'gold', { squash: 0.8 }); say('金果要來了', x, y + 0.9, 18, GOLD, 1.1) },
    dash(e, x, y) {
      fx.ring(x, y, 0.9, RAMP[e.id], { life: 0.24, squash: 0.8 })
      fx.dust(x, y - 0.2, 6, 0.8)
      glow(x, y, 1.6, RAMP[e.id], { life: 0.25 })
    },
    bite(e, x, y) {
      const big = e.neck || e.rage
      const a = atan2(-e.dy, e.dx)
      jaws(x, y, a, big ? 1.9 : 1.35, RAMP[e.id])
      fx.star(x, y, big ? 2.1 : 1.4, RAMP[e.id], { n: big ? 16 : 12 })
      fx.ring(x, y, big ? 3 : 2, 'white', { squash: 0.8, thick: big ? 7 : 5 })
      burst(x, y, big ? 44 : 26, RAMP[e.id], { angle: a, spread: 0.9, speed: big ? 19 : 14, size: 3 })
      burst(x, y, 14, JELLY[e.target], { speed: 8, size: 4, streak: 0, life: 0.5 })
      glow(x, y, big ? 4.2 : 2.8, RAMP[e.id], { life: 0.35, light: 1.5 })
      stage.shake(big ? 0.85 : 0.55)
      stage.split(big ? 5 : 2.5)
      if (big) { stage.flash(0.4, LIGHT[e.id]); stage.focus(x * 0.5, y * 0.5, 0.3, 0.84) }
      say(big ? '致命一咬！' : '咬斷！', x, y + 1.7, big ? 34 : 24, team(e.id))
    },
    lose(e, x, y) {
      e.cells.forEach((c, i) => {
        const [cx, cy] = at(c.x, c.y)
        for (let k = 0; k < 5; k += 1) fx.dot({ x: cx, y: cy + 0.2, vx: fx.R(-3.5, 3.5), vy: fx.R(1, 5), g: 13, ground: cy - 0.1, size: fx.pick([2, 3, 5]), life: fx.R(0.4, 0.8), ramp: JELLY[e.id], glow: 0 })
        fx.puff(cx, cy + 0.1, 0.24, JELLY[e.id], { delay: i * 0.015, life: 0.3 })
      })
      say(`-${e.n}`, x, y + 0.7, e.n >= 6 ? 46 : 34, e.n >= 6 ? GOLD : { top: '#ffffff', bottom: '#ff5a4a' }, 1)
    },
    crash(e, x, y) { fx.star(x, y, 1, 'gold', { n: 8 }); burst(x, y, 14, 'gold'); fx.dust(x, y - 0.1, 8, 1); stage.shake(0.45) },
    block(e, x, y) { say('攔截！', x, y + 1.6, 26, team(e.id)) },
    bump(e, x, y) { fx.star(x, y, 1.3, 'white'); fx.ring(x, y, 1.6, 'gold'); burst(x, y, 18, 'gold', { speed: 10 }); stage.shake(0.5); say('撞頭！', x, y + 1.2, 24, GOLD) },
    clash(e, x, y) {
      fx.star(x, y, 2.4, 'gold', { n: 18, life: 0.28 }); fx.ring(x, y, 3.4, 'fire', { thick: 7 }); fx.ring(x, y, 2.4, 'ice', { thick: 6, delay: 0.05 })
      burst(x, y, 26, 'fire', { angle: PI, spread: 1.2, speed: 18, size: 3 }); burst(x, y, 26, 'ice', { spread: 1.2, speed: 18, size: 3 })
      glow(x, y, 4, 'gold', { life: 0.4, light: 1.5 }); stage.flash(0.45); stage.shake(0.8); stage.split(5); stage.focus(x * 0.6, y * 0.6, 0.35, 0.8)
      say('拚招！', x, y + 1.6, 36, GOLD)
    },
    guard(e, x, y) { fx.ring(x, y, 0.9, 'gold', { life: 0.25 }); glow(x, y, 1.5, 'gold', { life: 0.3 }) },
    parry(e, x, y) {
      fx.star(x, y, 1.7, 'gold', { n: 10 }); fx.ring(x, y, 2.6, 'gold', { thick: 6 }); burst(x, y, 30, 'gold', { speed: 14, size: 3 })
      glow(x, y, 3.2, 'gold', { life: 0.45, light: 1.4 }); stage.flash(0.35, '#fff3c0'); stage.shake(0.5); stage.focus(x * 0.5, y * 0.5, 0.4, 0.84)
      say('完美防禦！', x, y + 1.6, 30, GOLD, 1)
    },
    bounce(e, x, y) { burst(x, y, 10, 'gold') },
    shieldPop(e, x, y) { burst(x, y, 26, 'ice', { speed: 10, size: 3 }); fx.ring(x, y, 1.6, 'ice'); say('護盾擋下', x, y + 1.1, 20, BLUE) },
    kick(e, x, y) { fx.star(x, y, 0.9, 'white', { n: 8, life: 0.16 }); fx.dust(x, y - 0.1, 5, 0.9); stage.shake(e.strong ? 0.3 : 0.15) },
    boom(e, x, y) {
      stage.flash(0.5, '#ffe0a0'); stage.shake(1); stage.split(4)
      fx.star(x, y, 2.6, 'fire', { n: 18, life: 0.3 }); fx.ring(x, y, 3.2, 'fire', { thick: 9, squash: 0.8 }); fx.ring(x, y, 4.2, 'gold', { thick: 4, squash: 0.8, delay: 0.07 })
      burst(x, y, 50, 'fire', { speed: 20, size: 3, life: 0.45 })
      for (let i = 0; i < 14; i += 1) { const a = fx.R(0, fx.TAU); const d = fx.R(0.2, 1.3); fx.puff(x + cos(a) * d, y + sin(a) * d * 0.8, fx.R(0.3, 0.6), i < 7 ? 'fire' : 'dust', { life: fx.R(0.35, 0.8), delay: i * 0.018, vy: 1.4 }) }
      glow(x, y, 5.5, 'fire', { life: 0.6, light: 2 })
    },
    zap(e, x, y) {
      for (let i = 0; i < 3; i += 1) fx.bolt(x + fx.R(-1.2, 1.2), y + 9, x, y, i ? '#b89aff' : '#ffffff', { w: i ? 3 : 6, life: 0.24 + i * 0.05 })
      stage.flash(0.5, '#d8c8ff'); stage.shake(0.7); stage.split(4)
      fx.star(x, y, 1.7, 'violet', { n: 14 }); fx.ring(x, y, 2.2, 'violet', { squash: 0.8, thick: 6 }); burst(x, y, 30, 'violet', { speed: 14, size: 3 }); fx.crack(x, y - 0.1, 3, 'violet'); glow(x, y, 4, 'violet', { life: 0.5, light: 1.8 })
    },
    item(e, x, y) { burst(x, y, 20, 'gold'); fx.ring(x, y, 1.4, 'white'); glow(x, y, 1.8, 'gold', { life: 0.35 }); say(ITEM_TEXT[e.kind], x, y + 1.1, 22, GOLD) },
    spawn(e, x, y) { fx.ring(x, y, 0.8, 'white', { life: 0.35, squash: 0.8, thick: 3 }); burst(x, y, 6, 'white', { speed: 4 }) },
    gold(e, x, y) { fx.ring(x, y, 1.5, 'gold', { squash: 0.8 }); burst(x, y, 18, 'gold'); fx.bolt(x, y + 8, x, y, '#ffe27a', { w: 4, life: 0.25 }); glow(x, y, 2.4, 'gold', { life: 0.6 }) },
    warp(e, x, y) {
      const [ax, ay] = at(e.from.x, e.from.y)
      for (const [px, py] of [[ax, ay], [x, y]]) { burst(px, py, 16, 'violet', { speed: 7 }); fx.ring(px, py, 1.1, 'violet', { squash: 0.8 }); glow(px, py, 1.8, 'violet', { life: 0.4 }) }
    },
    gaugeFull(e, x, y) { fx.ring(x, y, 1.6, 'gold', { thick: 5 }); fx.gather(x, y, 'gold', 1.8, 22); glow(x, y, 2, 'gold', { life: 0.5 }) },
    rage(e, x, y) {
      const r = RAMP[e.id]
      stage.focus(x, y, 0.6, 0.55); stage.flash(0.6, LIGHT[e.id]); stage.shake(0.9); stage.split(6)
      fx.star(x, y, 2.8, r, { n: 20, life: 0.35 })
      for (let i = 0; i < 3; i += 1) fx.ring(x, y, 2.4 + i * 1.5, i % 2 ? 'gold' : r, { thick: 8 - i * 2, delay: i * 0.07, squash: 0.8, life: 0.5 })
      for (let i = 0; i < 6; i += 1) { const a = (i / 6) * fx.TAU; fx.bolt(x, y, x + cos(a) * 3.4, y + sin(a) * 2.7, LIGHT[e.id], { w: 4, life: 0.3 }) }
      burst(x, y, 60, r, { speed: 18, size: 4, life: 0.6 }); fx.crack(x, y - 0.2, 5, r, 0.9); glow(x, y, 6, r, { life: 0.8, light: 2 })
    },
    rageEnd(e, x, y) { fx.dust(x, y, 10, 1) },
    ko(e, x, y) {
      const r = RAMP[e.id]
      stage.focus(x * 0.8, y * 0.8, e.last ? 1.1 : 0.5, e.last ? 0.55 : 0.75); stage.flash(0.75); stage.shake(1); stage.split(7)
      fx.star(x, y, 3.2, r, { n: 22, life: 0.4 }); fx.ring(x, y, 4.6, 'white', { thick: 9, squash: 0.8, life: 0.5 }); fx.ring(x, y, 3, r, { thick: 8, squash: 0.8, delay: 0.06, life: 0.5 })
      burst(x, y, 80, r, { speed: 22, size: 4, life: 0.7 }); fx.pillar(x, y, 7, 2, PI / 2, r, 0.7); fx.crack(x, y - 0.1, 5, r, 0.9); glow(x, y, 7, r, { life: 0.9, light: 2.2 })
      for (let i = 0; i < 12; i += 1) fx.puff(x + fx.R(-1.2, 1.2), y + fx.R(-0.8, 0.8), fx.R(0.25, 0.55), 'dust', { delay: 0.05 + i * 0.02, life: 0.7, vy: 1.2 })
      say(KO_TEXT[e.how] ?? '出局！', x * 0.8, y + 1.9, 34, team(1 - e.id), 1.5)
    },
    respawn(e, x, y) { fx.pillar(x, y, 6, 1.4, PI / 2, RAMP[e.id], 0.55); fx.ring(x, y, 2, RAMP[e.id], { squash: 0.8, thick: 5 }); burst(x, y, 26, RAMP[e.id], { speed: 9 }); glow(x, y, 3, RAMP[e.id], { life: 0.6 }) },
    shrink() { stage.shake(0.6) }
  }

  // 連續特效：依時間累積，數量與更新率無關
  const debt = { dash: 0, flame: 0, dizzy: 0, magnet: 0, cloud: 0, guard: 0 }
  const every = (k, dt, rate, fn) => { debt[k] += dt * rate; while (debt[k] >= 1) { debt[k] -= 1; fn() } }
  function aura(s, dots, dt) {
    const h = dots[0]
    const ramp = RAMP[s.id]
    if (s.dash > 0) every('dash', dt, 110, () => fx.dot({ x: h.x + fx.R(-0.35, 0.35), y: h.y + fx.R(-0.1, 0.5), vx: -s.dir.x * 7, vy: s.dir.y * 6, drag: 3, life: 0.24, size: 3, streak: 0.05, ramp }))
    if (s.rage > 0) every('flame', dt, 130, () => { const d = fx.pick(dots); fx.dot({ x: d.x + fx.R(-0.35, 0.35), y: d.y + fx.R(0, 0.5), vx: fx.R(-0.5, 0.5), vy: fx.R(1.5, 3.5), g: -3, life: fx.R(0.25, 0.55), size: fx.pick([3, 4, 6]), ramp: Math.random() < 0.3 ? 'gold' : ramp }) })
    if (s.stun > 0) every('dizzy', dt, 26, () => { const a = stage.time * 7 + fx.pick([0, 2.1, 4.2]); fx.dot({ x: h.x + cos(a) * 0.62, y: h.y + 0.95 + sin(a) * 0.2, life: 0.2, size: 4, ramp: 'gold' }) })
    if (s.magnet > 0) every('magnet', dt, 60, () => fx.gather(h.x, h.y + 0.2, 'fire', 3, 1))
    if (s.guard > 0) every('guard', dt, 90, () => { const d = fx.pick(dots); fx.dot({ x: d.x + fx.R(-0.35, 0.35), y: d.y + fx.R(0, 0.5), vy: 1, life: 0.25, size: 2, ramp: 'gold' }) })
  }
  function cloud(x, y, t, dt) {
    every('cloud', dt, 46, () => {
      fx.puff(x + fx.R(-0.8, 0.8), y + 2.5 + fx.R(-0.2, 0.25), fx.R(0.28, 0.5), ['#a890e0', '#6a52b0', '#40307a', '#241a50'], { life: 0.4, vy: 0.1 })
      if (Math.random() < 0.12 + t * 0.2) fx.bolt(x + fx.R(-0.7, 0.7), y + 2.6, x + fx.R(-0.7, 0.7), y + 2, '#fff3a0', { w: 2, life: 0.08 })
    })
  }
  const guardLeft = (s) => s.guard / RULES.guard
  return { aura, cloud, guardLeft, event(e) { const [x, y] = at(e.x ?? 9.5, e.y ?? 6.5); on[e.type]?.(e, x, y + 0.15) } }
}
