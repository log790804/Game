// 成語接龍炸彈的畫面：上方卷軸是目前的成語，中間四塊木牌是選項，兩側的人把炸彈丟來丟去。
import { assetUrl } from '@/utils/assetUrl'
import { keyFor, play } from '@/shared/arcade/solo'
import { createPixelFx } from '@/shared/pixel/fx'
import { createSpriteKit } from '@/shared/pixel/sprite'
import { createPixelStage } from '@/shared/pixel/stage'
import { isTouch } from '@/shared/touch/device'
import { BOMB_Y, GROUND, SCROLL, STAND, TILE, tilePos, VIEW, WIDE } from '../layout'
import { RULES } from '../sim'
import { createBomb } from './fuse'
import { createThrower } from './thrower'
import { createWords } from './words'

const art = (n) => assetUrl(`/assets/G27/pixel/${n}.png`)
const TINT = ['#ff4a5a', '#3f9dff']
const RAMP = ['fire', 'ice']
const KEYS = [['A', 'W', 'D', 'S'], ['◀', '▲', '▶', '▼']] // 細箭頭縮成像素會斷，用實心三角形
const INK = '#2a1640'
const RED = '#d8203a'
const m = (px) => px / 40
const { PI } = Math

export function createScene(THREE, canvas, { calm = false } = {}) {
  const stage = createPixelStage(THREE, canvas, { calm, minView: 400, bloom: 0.4 })
  const kit = createSpriteKit(stage)
  const fx = createPixelFx(stage)
  const words = createWords(stage)
  const { label } = words

  const yard = kit.image(art('yard'), 1040, 470, { z: -20, normal: true }).at(0, 0)
  const paper = kit.image(art('scroll'), 440, 132, { z: 4, normal: true }).at(m(SCROLL.x), m(SCROLL.y))
  const bomb = createBomb(THREE, stage, kit.image(art('bomb'), 60, 68, { z: 19, normal: true }))
  const actors = [0, 1].map((i) => createThrower(kit, i))
  const tiles = [0, 1, 2, 3].map(() => ({ s: kit.image(art('tile'), 148, 48, { z: 14, normal: true }), text: words.row(16, 4), keys: [label(17), label(17)], pop: 0, good: 0, shake: 0 }))
  const head = label(6)
  const main = words.row(6, 4)
  const foot = words.row(6, 5)
  const states = [label(20), label(20)]

  let clock = 0
  let pop = 0
  let ticks = 0
  let holdT = 0
  const waiting = []
  const soon = (t, fn) => waiting.push({ t, fn })
  const chest = (id) => [actors[id].x, actors[id].y]
  const seat = (id) => [m((id ? 1 : -1) * STAND), m(BOMB_Y)]

  // ---- 卷軸 ----
  function scroll(sim) {
    const { x, y, w } = SCROLL
    if (!sim.from || sim.phase === 'over') { head.hide(); main.hide(); foot.hide(); return }
    const boomed = sim.mode === 'boom'
    const flat = (text, color = INK) => ({ text, color, ink: null })
    head.set(boomed ? '正確答案' : sim.mode === 'intro' ? `第 ${sim.round} 回合` : sim.big ? `接了 ${sim.n} 個，炸到少兩顆心！` : sim.n ? `接了 ${sim.n} 個，滿 ${RULES.big} 個變大炸彈` : '從這個成語開始', x, y + 36, { size: 14, color: sim.big && !boomed ? RED : '#7a4a3a', ink: null })
    const text = boomed ? sim.answer : sim.from.text
    main.set([...text].map((c, i) => {
      const hot = boomed ? i === 0 : i === 3
      return { ...flat(c, hot ? RED : INK), lift: hot ? Math.round(Math.sin(Math.min(1, pop) * PI) * 6) : 0 }
    }), x, y + 3, { size: 46, gap: 8, max: w })
    if (boomed) foot.set([flat(`接「${sim.need}」的是這一個`, '#5a3a4a')], x, y - 34, { size: 17, max: w })
    else foot.set([flat('選「', '#5a3a4a'), flat(sim.need, RED), flat('」開頭、沒有錯字的成語', '#5a3a4a')], x, y - 34, { size: 17, gap: 0, max: w })
  }

  // ---- 選項木牌 ----
  function board(sim, dt) {
    const live = sim.mode === 'hold' && sim.phase === 'fight'
    const boomed = sim.mode === 'boom' && sim.phase === 'fight'
    const me = sim.players[sim.holder]
    tiles.forEach((t, k) => {
      t.pop = Math.max(0, t.pop - dt * 6)
      t.good = Math.max(0, t.good - dt * 3)
      t.shake = Math.max(0, t.shake - dt * 3)
      const c = sim.card?.[k]
      if (isTouch || !c || sim.phase === 'over') { t.s.show(false); t.text.hide(); t.keys.forEach((l) => l.hide()); return }
      const [px, py] = tilePos(k)
      const x = px + Math.round(Math.sin(clock * 60) * t.shake * 5)
      const bad = live && me.bad.includes(k)
      const s = 1 + Math.sin(t.pop * PI) * 0.1
      t.s.show(true).at(m(x), m(py))
      t.s.u.scale.value.set(s, s)
      const lum = t.good > 0 || (boomed && c.ok) ? 1 : !live && !boomed ? 0.5 : bad || boomed ? 0.45 : 1
      const tint = live ? (sim.holder ? [0.86, 0.95, 1.06] : [1.06, 0.92, 0.88]) : [1, 1, 1]
      t.s.u.mul.value.set(...tint.map((v) => v * lum))
      t.s.flash(t.good > 0 ? '#ffe27a' : '#ff3a3a', t.good > 0 ? t.good * 0.7 : t.shake * 0.5)
      if (live || boomed) {
        const blot = sim.blot(k)
        t.text.set([...c.text].map((ch, i) => {
          const wrong = boomed && !c.ok && (c.typo ? c.typo.at === i : i === 0)
          return i === blot ? { text: '■', color: '#1a1030', ink: null } : { text: ch, color: wrong ? '#ff2a3a' : bad ? '#5a4a60' : INK, ink: null }
        }), x, py, { size: 24, gap: 1, max: TILE.w })
      } else t.text.hide()
      t.keys.forEach((l, i) => {
        const cap = live ? keyFor(i, KEYS, KEYS[1])[k] : ''
        if (cap) l.set(cap, x + (i ? 63 : -63), py, { size: play.solo ? 15 : i ? 13 : 14, color: TINT[i] })
        else l.hide()
      })
    })
  }

  function status(sim, id) {
    const p = sim.players[id]
    const mine = sim.holder === id
    const user = !(play.solo || isTouch) || id === 0
    let text = ''
    let color = '#fff4e0'
    if (sim.phase === 'fight' && sim.mode === 'hold') {
      const full = p.gauge >= 100 && user && !isTouch
      const cap = keyFor(id, ['F', '.'], 'D')
      if (mine) { if (full && sim.fuse < 4) { text = `按 ${cap} 踢回去！`; color = '#ffe27a' } else if (p.ink > 0) { text = '被潑墨了！'; color = '#d9a0ff' } else if (user && holdT < 1.2) text = '換你接！' } else if (full) { text = `按 ${cap} 潑墨`; color = '#d9a0ff' } else if (sim.kicked) text = ''
      else if (p.sniped > 0) { text = '搶答成功！'; color = '#ffe27a' } else if (p.sniped < 0) { text = '搶錯了'; color = '#ff9a9a' } else if (user) { text = '可以搶答'; color = '#c8b8e8' }
    }
    // 拿炸彈的人頭上是炸彈，字放在腳邊
    if (text) states[id].set(text, (id ? 1 : -1) * STAND, mine ? GROUND - 8 : GROUND + 110, { size: 15, color })
    else states[id].hide()
  }

  function explode(id, last, big) {
    const [x, y] = seat(id)
    stage.flash(last ? 0.9 : 0.65, '#fff0c0')
    stage.shake(last ? 0.95 : 0.7)
    stage.split(2)
    stage.light(x, y, '#ffb04a', 9, 2, 0.5)
    if (big) { fx.ring(x, y, 7, 'fire', { life: 0.7, thick: 10 }); fx.star(x, y, 5.5, 'gold', { n: 26, life: 0.45 }) }
    fx.star(x, y, 3.4, 'fire', { n: 20, life: 0.34 })
    fx.glow(x, y, 4.6, 'fire', { life: 0.45 })
    fx.ring(x, y, 4.4, 'gold', { life: 0.5, thick: 8 })
    soon(0.08, () => fx.ring(x, y, 3, 'fire', { life: 0.45, thick: 5 }))
    fx.sparks(x, y, 70, 'fire', { speed: 17, life: 0.8, g: 12, size: 3 })
    for (let i = 0; i < 14; i += 1) soon(i * 0.02, () => fx.puff(x + fx.R(-1.2, 1.2), y + fx.R(-1, 1), fx.R(0.5, 1.1), i % 3 ? 'dust' : 'fire', { life: fx.R(0.5, 1) }))
    fx.text(big ? '轟！！' : '砰！', x, y + 0.6, { size: big ? 58 : 44, vy: 1.6, g: 1, life: 1, top: '#fffbe0', bottom: '#ff5a2a' })
    // 炸開的紅紙屑
    for (let i = 0; i < 40; i += 1) fx.dot({ x: x + fx.R(-0.4, 0.4), y, vx: fx.R(-7, 7), vy: fx.R(2, 11), g: 9, drag: 1.4, sway: 9, life: fx.R(1, 2.2), size: 3, ramp: i % 3 ? ['#ff8a7a', '#ff4a5a', '#d8203a', '#8a1a3a'] : 'gold', glow: 0, ground: m(GROUND) })
  }

  return {
    stage,
    ready: stage.loaded(),
    resize(w, h, ratio) {
      stage.resize(w, h, ratio)
      const view = Math.max(VIEW, (WIDE * h) / w)
      stage.look(0, 0, view, 20)
      Object.assign(stage.cam, { x: 0, y: 0, view })
    },
    reset() { actors.forEach((a) => a.reset()); waiting.length = 0; pop = 0 },
    event(e, sim) {
      const { id } = e
      switch (e.type) {
        case 'round': pop = 1; fx.sparks(m(SCROLL.x), m(SCROLL.y), 16, 'gold', { speed: 7, life: 0.5 }); break
        case 'hold': {
          holdT = 0
          actors[id].catch()
          const [x, y] = seat(id)
          fx.ring(x, y, 1, RAMP[id], { life: 0.25, thick: 3 })
          // 說明這一手的引信為什麼變短或變長
          if (e.cut) fx.text('引信變短！', x, y + 1.7, { size: 17, vy: 0.9, g: 0.6, life: 1, top: '#ffe8c0', bottom: '#ff5a2a' })
          else if (e.aid) fx.text('落後加時！', x, y + 1.7, { size: 17, vy: 0.9, g: 0.6, life: 1, top: '#eaffea', bottom: '#5ad07a' })
          break
        }
        case 'link': {
          pop = 1.6
          tiles[e.k].pop = tiles[e.k].good = 1
          actors[id].play('toss')
          const [tx, ty] = isTouch ? chest(id) : tilePos(e.k).map(m)
          fx.ring(tx, ty, 1.6, 'gold', { life: 0.3, thick: 3, squash: 0.5 })
          fx.sparks(tx, ty, 16, 'gold', { angle: PI / 2, spread: 0.9, speed: 9, life: 0.4 })
          // 選中的字飛上卷軸
          for (let i = 0; i < 10; i += 1) soon(i * 0.014, () => fx.glow(tx + (m(SCROLL.x) - tx) * (i / 9), ty + (m(SCROLL.y) - ty) * (i / 9), 0.6, 'gold', { life: 0.2, power: 0.8 }))
          if (e.quick) fx.text('神速！', actors[id].x, actors[id].y + 1.5, { size: 21, vy: 1.8, g: 2, life: 0.8 })
          stage.shake(0.08)
          break
        }
        case 'big': {
          pop = 1.6
          stage.flash(0.3, '#ff6a3a')
          stage.shake(0.35)
          fx.ring(m(SCROLL.x), m(SCROLL.y), 4, 'fire', { life: 0.5, thick: 6 })
          fx.text('大炸彈！炸到少兩顆心', m(SCROLL.x), m(SCROLL.y - 78), { size: 24, vy: 0.4, g: 0.2, life: 1.3, top: '#ffe8c0', bottom: '#ff3a2a' })
          break
        }
        case 'kick': {
          const [x, y] = seat(id)
          actors[id].play('toss')
          fx.star(x, y, 2.4, RAMP[id], { n: 16, life: 0.3 })
          fx.ring(x, y, 2.2, 'gold', { life: 0.35, thick: 5 })
          fx.sparks(x, y, 34, 'gold', { angle: id ? PI : 0, spread: 0.7, speed: 15, life: 0.45 })
          fx.text(e.late ? '驚險踢回！' : '踢回去！', x, y + 1.2, { size: 32, vy: 1.4, g: 1, life: 1 })
          stage.shake(0.35)
          break
        }
        case 'fresh': fx.text('接不下去，換一題！', m(SCROLL.x), m(SCROLL.y - 100), { size: 18, vy: 0.5, g: 0.3, life: 1.2 }); break
        case 'wrong': {
          tiles[e.k].shake = 1
          actors[id].hit(0.15)
          actors[id].play('oops')
          const [x, y] = isTouch ? chest(id) : tilePos(e.k).map(m)
          fx.text(e.typo ? '有錯字！' : '接不上！', x, y + 0.6, { size: 17, vy: 1.6, g: 1, life: 0.8, top: '#ffd0d0', bottom: '#ff4a5a' })
          const [bx, by] = seat(id)
          fx.sparks(bx, by + 1, 22, 'fire', { speed: 9, life: 0.4 })
          break
        }
        case 'snipe': {
          const [x, y] = chest(id)
          if (!e.ok) { fx.puff(x, y + 0.8, 0.6, 'dust', { life: 0.5 }); actors[id].hit(0.05); break }
          const [bx, by] = seat(1 - id)
          actors[id].play('cast')
          fx.bolt(x, y + 0.6, bx, by + 1, TINT[id], { w: 3, life: 0.26 })
          fx.sparks(bx, by + 1, 30, 'fire', { speed: 11, life: 0.5 })
          fx.text('引信燒掉一截！', bx, by + 1.9, { size: 15, vy: 1.2, g: 1, life: 0.9, top: '#ffe8c0', bottom: '#ff7a2a' })
          stage.shake(0.15)
          break
        }
        case 'ink': {
          const [x, y] = chest(id)
          actors[id].play('cast')
          fx.star(x, y, 1.8, 'violet', { n: 12, life: 0.3 })
          for (let k = 0; k < 4; k += 1) soon(0.05 + k * 0.04, () => splat(k))
          stage.shake(0.2)
          break
        }
        case 'noSkill': fx.text('能量不足', actors[id].x, actors[id].y + 1.4, { size: 13, life: 0.5, bottom: '#a8a0c8' }); break
        case 'gaugeFull': { const [x, y] = chest(id); fx.ring(x, y, 2, 'gold', { life: 0.5 }); fx.sparks(x, y, 18, 'gold', { speed: 8, life: 0.5, g: 4 }); break }
        case 'boom':
          explode(id, e.last, e.big)
          actors[id].hit(1)
          actors[id].burn()
          actors[id].play(e.last ? 'out' : 'boom')
          pop = 1
          if (!e.last) soon(0.5, () => fx.text(e.big ? '少兩顆心' : '少一顆心', actors[id].x, m(GROUND) + 2.2, { size: 20, vy: 1.4, g: 1, life: 1.1, top: '#ffe0e0', bottom: '#ff4a5a' }))
          break
        case 'over':
          if (e.winner >= 0) soon(0.5, () => actors[e.winner].play('win'))
          for (let i = 0; i < 6; i += 1) soon(0.4 + i * 0.3, () => { const x = fx.R(-7, 7); const y = fx.R(0, 4); const c = fx.pick(['gold', 'fire', 'ice', 'violet']); fx.star(x, y, 1.2, c, { n: 12 }); fx.sparks(x, y, 26, c, { speed: 8, life: 0.8, g: 8 }) })
          break
        default:
      }
    },
    frame(sim, dt, alpha, real) {
      clock += dt
      holdT += dt
      pop = Math.max(0, pop - dt * 3)
      for (let i = waiting.length - 1; i >= 0; i -= 1) {
        waiting[i].t -= dt
        if (waiting[i].t <= 0) waiting.splice(i, 1)[0].fn()
      }
      const { holder, mode } = sim
      const hold = mode === 'hold' && sim.phase === 'fight'
      const danger = hold ? Math.max(0, 1 - sim.fuse / 4) : 0
      // ---- 炸彈 ----
      if (sim.phase !== 'fight' || mode === 'boom' || mode === 'wait') bomb.hide()
      else {
        const next = sim.kicked || sim.fuseFor(holder)
        let [x, y] = seat(holder)
        let left = hold ? sim.fuse : next
        let rot = 0
        const base = sim.big ? 1.32 : 1
        let size = base
        if (mode === 'pass') {
          const u = Math.min(1, sim.modeT / 0.62)
          const [x0, y0] = seat(1 - holder)
          x = x0 + (x - x0) * u
          y = y0 + Math.sin(u * PI) * 1.5
          rot = (holder ? -1 : 1) * u * PI * 2
        } else if (mode === 'intro') {
          // 從天上掉到這回合先接的人手上
          const u = Math.min(1, sim.modeT / 0.7)
          y += (1 - u * u) * 5
        } else {
          size = base + danger * 0.16 * (0.5 + 0.5 * Math.sin(clock * (10 + danger * 26)))
          rot = Math.sin(clock * 40) * 0.05 * danger
          y += Math.sin(clock * 5) * 0.04
        }
        const [sx, sy] = bomb.set(x, y, left, { rot, size, heat: Math.max(sim.big ? 0.3 + 0.2 * Math.sin(clock * 6) : 0, danger * (0.5 + 0.5 * Math.sin(clock * (10 + danger * 26)))) })
        ticks += dt * (26 + danger * 50)
        for (; ticks > 1; ticks -= 1) fx.sparks(sx, sy, 1, 'fire', { speed: 4 + danger * 4, life: 0.24, g: 6 })
        fx.glow(sx, sy, 0.34 + danger * 0.24, 'fire', { life: 0.05 })
        stage.light(sx, sy, '#ffb04a', 3 + danger * 2, 0.8 + danger * 0.8)
      }
      const pulse = 0.5 + 0.5 * Math.sin(clock * 9)
      yard.u.mul.value.set(0.92 + danger * 0.35 * pulse, 0.92 - danger * 0.25, 0.96 - danger * 0.25)
      paper.u.mul.value.set(1, 1, 1).multiplyScalar(0.94 + Math.min(1, pop) * 0.1)
      stage.light(actors[0].x, actors[0].y + 1.2, '#ff8a6a', 4, holder === 0 && hold ? 1 : 0.55)
      stage.light(actors[1].x, actors[1].y + 1.2, '#6ab0ff', 4, holder === 1 && hold ? 1 : 0.55)
      if (dt > 0 && Math.random() < dt * 7) fx.dot({ x: fx.R(-9, 9), y: fx.R(-4, 5), vx: fx.R(-0.3, 0.3), vy: fx.R(0.1, 0.5), sway: 2, life: fx.R(1, 2.4), size: 1.6, ramp: 'gold', glow: 0.8 })
      actors.forEach((a, i) => a.update(sim.players[i], hold && holder === i ? 0.25 + danger * 0.75 : 0, clock, dt))
      scroll(sim)
      board(sim, dt)
      status(sim, 0)
      status(sim, 1)
      fx.update(dt)
      stage.render(dt, real)
    },
    dispose: stage.dispose
  }

  function splat(k) {
    const [x, y] = isTouch ? [fx.R(-4, 4), fx.R(-2, 1)] : tilePos(k).map(m)
    fx.puff(x, y, 0.8, ['#6a4a9a', '#3a2466', '#241444', '#120a24'], { life: 0.5 })
    fx.sparks(x, y, 12, ['#8a6ac8', '#4a2a86', '#241444', '#120a24'], { speed: 7, life: 0.5, g: 10, size: 3 })
  }
}
