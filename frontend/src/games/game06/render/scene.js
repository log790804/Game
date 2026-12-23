// 節奏大師的畫面組合：把模擬事件轉成軌道閃光、角色動作、特效與鏡頭。
import { createPixelStage } from '@/shared/pixel/stage'
import { createSpriteKit } from '@/shared/pixel/sprite'
import { createPixelFx } from '@/shared/pixel/fx'
import { createLanes, HIT, LANE_RAMPS, TOP } from './lanes'
import { createLabels } from './label'
import { createPerformer, HOME, REACH } from './performer'
import { createWorld, GROUND } from './world'
import { JAMS } from '../sim'
import { STEP } from '@/shared/arcade/loop'

const VIEW = 440
const RAMP = ['fire', 'ice']
const TINT = ['#ff4a5a', '#3f9dff']
const KEYS = [['A', 'S', 'D', 'F'], ['J', 'K', 'L', ';']]
const GRADE = {
  perfect: { text: '完美', top: '#fffbe0', bottom: '#ffc83a' }, great: { text: '很好', top: '#e8ffff', bottom: '#4fd8ff' },
  good: { text: '普通', top: '#ffffff', bottom: '#a8a0c8' }, miss: { text: '漏接', top: '#ffd0d0', bottom: '#ff4a5a' }
}
const { PI } = Math

export function createScene(THREE, canvas, { calm = false } = {}) {
  const stage = createPixelStage(THREE, canvas, { calm, minView: 400, bloom: 0.5 })
  const kit = createSpriteKit(stage)
  const fx = createPixelFx(stage)
  const label = createLabels(stage)
  const world = createWorld(kit, stage, fx)
  const lanes = [0, 1].map((i) => createLanes(stage, i, TINT[i]))
  const actors = [0, 1].map((i) => createPerformer(kit, stage, i))
  const tags = [0, 1].map((i) => ({
    grade: label(33), combo: label(31), turn: label(32), keys: KEYS[i].map((k) => label(38).set(k, { size: 14, top: '#ffffff', bottom: '#d8c8ff' }))
  }))
  const chest = GROUND + 1
  let clock = 0
  let heldT = 0
  const waiting = [] // 延後觸發的特效
  const soon = (t, fn) => waiting.push({ t, fn })
  const mid = (id) => lanes[id].cx

  // 每次命中：光圈爆閃、上噴火花與打光
  function pop(id, lane, grade, gold = false) {
    const x = lane < 0 ? mid(id) : lanes[id].x(lane)
    const c = gold ? 'gold' : LANE_RAMPS[lane]
    const k = { perfect: 1, great: 0.75, good: 0.5 }[grade]
    lanes[id].flash(gold ? -1 : lane, 0.6 + k * 0.4)
    fx.star(x, HIT, 0.55 + k * 0.45, c, { n: 8, life: 0.16 })
    fx.ring(x, HIT, 0.6 + k * 0.5, c, { life: 0.24, thick: 3, squash: 0.6 })
    fx.sparks(x, HIT, Math.round(5 + k * 9), c, { angle: PI / 2, spread: 0.7, speed: 7 + k * 5, life: 0.35, g: 18 })
    if (grade === 'perfect') fx.glow(x, HIT, 1.1, c, { life: 0.18, power: 0.6, light: 0 })
  }
  const showGrade = (id, g) => tags[id].grade.set(GRADE[g].text, { size: 17, ...GRADE[g], life: 0.45 })
  function showCombo(sim, id) {
    const { combo } = sim.players[id]
    if (combo < 5) { tags[id].combo.hide(); return }
    const hot = combo >= 40
    tags[id].combo.set(String(combo), { size: combo >= 100 ? 30 : 34, top: hot ? '#fffbe0' : '#ffffff', bottom: hot ? '#ff8a2a' : id ? '#5fb8ff' : '#ff8a9a', life: 1.4 })
  }

  const api = {
    stage, lanes, actors,
    ready: stage.loaded(),
    resize(w, h, ratio) {
      stage.resize(w, h, ratio)
      const view = Math.max(VIEW, Math.min(500, (720 * h) / w))
      const half = ((view * w) / h / 2) / stage.ppm
      const x = Math.max(lanes[0].W / 2, Math.min(half, 12) - lanes[0].W / 2 - 0.2)
      lanes[0].group.position.x = stage.snap(-x)
      lanes[1].group.position.x = stage.snap(x)
      stage.look(0, 0, view, 20)
      Object.assign(stage.cam, { x: 0, y: 0, view })
    },
    reset() {
      actors.forEach((a) => a.reset())
      waiting.length = 0
      tags.forEach((t) => { t.grade.hide(); t.combo.hide(); t.turn.hide() })
    },
    event(e, sim) {
      const { id } = e
      switch (e.type) {
        case 'judge':
          pop(id, e.lane, e.grade)
          showGrade(id, e.grade)
          showCombo(sim, id)
          actors[id].hop(e.grade === 'perfect' ? 0.7 : 0.35)
          if (e.combo % 25 === 0) {
            fx.text(`${e.combo} 連擊！`, mid(id), 0.4, { size: 24, vy: 2, g: 2, life: 1 })
            fx.ring(mid(id), 0, 2.6, 'gold', { life: 0.5, thick: 6 })
            fx.sparks(mid(id), 0, 30, 'gold', { speed: 9, life: 0.6 })
            actors[id].leap()
            world.cheer(1)
          }
          break
        case 'stray': lanes[id].flash(e.lane, 0.35); break
        case 'miss': case 'holdBreak':
          showGrade(id, 'miss')
          tags[id].combo.hide()
          if (e.lane >= 0) fx.puff(lanes[id].x(e.lane), HIT, 0.25, 'dust', { vy: -0.6 })
          break
        case 'holdEnd': pop(id, e.lane, 'perfect'); showGrade(id, 'perfect'); break
        // 出題：音符化為光彈飛向對手軌道頂端
        case 'write': {
          const x0 = lanes[id].x(e.lane)
          const x1 = lanes[1 - id].x(e.lane)
          const c = e.charged ? 'gold' : LANE_RAMPS[e.lane]
          pop(id, e.lane, e.charged ? 'perfect' : 'good')
          for (let i = 0; i < 16; i += 1) soon(i * 0.018, () => {
            const u = i / 15
            const x = x0 + (x1 - x0) * u
            const y = HIT + (TOP - HIT) * u + Math.sin(u * PI) * 1.2
            fx.glow(x, y, e.charged ? 0.8 : 0.55, c, { life: 0.22, power: 1, light: 0.4 })
            fx.sparks(x, y, 3, c, { speed: 3, life: 0.3, g: 3 })
            if (i === 15) fx.star(x, y - 0.1, 0.9, c, { n: 8 })
          })
          actors[id].hop(1)
          if (e.auto) fx.text('自動補題', x0, HIT + 0.9, { size: 12, life: 0.6 })
          break
        }
        case 'turn':
          tags[e.writer >= 0 ? e.writer : e.answerer].turn.set(e.writer >= 0 ? '換你出題！' : '接招！', { size: 21, top: '#ffffff', bottom: e.writer >= 0 ? '#ffc83a' : '#ff5a6a', life: sim.chart.bar - 0.1 })
          break
        case 'section': if (e.kind === 'finale') { stage.flash(0.5, '#ffb060'); stage.shake(0.4); world.cheer(2); actors.forEach((a) => a.leap()) } break
        case 'duelHit': pop(id, -1, e.grade, true); showGrade(id, e.grade); showCombo(sim, id); break
        case 'duel':
          e.ms.forEach((ms, i) => fx.text(ms === null ? '沒按到' : `差 ${ms}`, mid(i), HIT + 1.7, { size: 16, vy: 1.2, g: 1, life: 1.1, bottom: i === e.winner ? '#ffc83a' : '#9a90b8' }))
          if (e.winner >= 0) {
            const w = e.winner
            fx.text('對決勝利！', mid(w), HIT + 2.6, { size: 21, vy: 1.4, g: 1, life: 1.1 })
            actors[w].play('slash', { move: 'upper', to: (w ? -1 : 1) * (HOME - REACH - 0.4) })
            fx.bolt(mid(w), HIT, 0, chest + 2.5, '#fff0a0', { w: 3, life: 0.2 })
            fx.bolt(0, chest + 2.5, (w ? -1 : 1) * HOME, chest, '#fff0a0', { w: 3, life: 0.25 })
          }
          break
        case 'reflect': fx.text(e.flawless ? '全部完美！反擊' : '全部接下！反擊', mid(id), HIT + 2.4, { size: 18, vy: 1.4, g: 1, life: 1.1, bottom: e.flawless ? '#ffc83a' : '#5fe6ff' }); world.cheer(1); break
        case 'windup':
          for (const w of e.by === 2 ? [0, 1] : [e.by]) {
            const dir = w ? -1 : 1
            actors[w].play('dash', { to: e.by === 2 ? -dir * 0.65 : dir * (HOME - REACH) })
            fx.dust(actors[w].x, GROUND, 6, 1)
          }
          break
        case 'clash':
          fx.star(0, chest, 1.8, 'white', { n: 16, life: 0.28 })
          fx.ring(0, chest, 2.8, 'violet', { life: 0.4 })
          fx.sparks(0, chest, 18, 'fire', { angle: PI, spread: 1, speed: 13 })
          fx.sparks(0, chest, 18, 'ice', { angle: 0, spread: 1, speed: 13 })
          fx.glow(0, chest, 3, 'gold', { life: 0.3, light: 1.4 })
          fx.text('平分秋色！', 0, chest + 1.8, { size: 20, vy: 1.6, g: 2, top: '#ffffff', bottom: '#d9a0ff' })
          actors.forEach((a, i) => a.play('slash', { move: 'jab1', to: (i ? 1 : -1) * 0.65 }))
          stage.shake(0.3)
          break
        case 'hit': {
          const a = actors[id]
          const c = RAMP[e.by]
          const dir = id ? 1 : -1
          const x = a.x
          const big = e.k > 0.4 || e.last
          a.flash(e.k)
          a.play(e.last ? 'down' : big ? 'fly' : 'hurt', { k: 0.3 + e.k })
          if (e.kind === 'strike') {
            actors[e.by].play('slash', { move: big ? 'smash' : 'jab3', to: dir * (HOME - REACH) })
            fx.slash(x - dir * 0.7, chest, { from: big ? 140 : 172, to: -40, r: big ? 2.2 : 1.8, width: big ? 1 : 0.7, ramp: c, life: 0.26, facing: dir, squash: 0.9 })
          }
          if (e.kind === 'echo') {
            // 沒接到的題目直接炸在身上
            fx.bolt(mid(id), HIT + 0.4, x, chest, id ? '#ffd45a' : '#c8f4ff', { w: 2, life: 0.16 })
          }
          fx.star(x, chest, 0.8 + e.k * 1.4, c, { n: big ? 14 : 9, life: 0.2 })
          fx.sparks(x, chest, 12 + Math.round(e.k * 24), c, { angle: dir > 0 ? 0.3 : PI - 0.3, spread: 0.8, speed: 11 + e.k * 10 })
          fx.glow(x, chest, 1.8 + e.k * 2, c, { life: 0.28, light: 1 })
          if (big) fx.ring(x, chest, 2.4 + e.k, c, { life: 0.35, thick: 5 })
          fx.text(String(Math.max(1, Math.round(e.dmg))), x + dir * 0.3, chest + 1.1, { size: 18 + Math.round(e.k * 14), vx: dir, vy: 4, g: 9, life: 0.8, top: '#fffbe0', bottom: big ? '#ff5a3a' : '#ffb02a' })
          stage.shake(e.last ? 0.7 : 0.12 + e.k * 0.35)
          if (big) { stage.split(1.4); world.cheer(0.8) }
          if (e.last) {
            stage.flash(0.7)
            fx.ring(x, chest, 6, 'white', { life: 0.6, thick: 9 })
            fx.sparks(x, chest, 60, c, { speed: 18, life: 0.9, size: 3 })
          }
          break
        }
        case 'gaugeFull': {
          const { x } = actors[id]
          fx.ring(x, chest, 2.2, 'gold', { life: 0.5 })
          fx.sparks(x, chest, 24, 'gold', { speed: 8, life: 0.6, g: 4 })
          break
        }
        case 'noSkill': fx.text('能量不足', mid(id), HIT + 1.6, { size: 13, life: 0.5, bottom: '#a8a0c8' }); break
        case 'skill': {
          const foe = 1 - id
          const { x } = actors[id]
          const c = RAMP[id]
          actors[id].play('cast')
          fx.star(x, chest, 2.4, c, { n: 16, life: 0.4 })
          fx.ring(x, chest, 4, c, { life: 0.5, thick: 7 })
          for (let i = 0; i < 6; i += 1) {
            soon(i * 0.03, () => fx.bolt(x, chest + 1, lanes[foe].x(i % 4), TOP - i * 0.9, id ? '#c8f4ff' : '#ffd45a', { w: 3, life: 0.3 }))
            soon(0.05 + i * 0.05, () => fx.puff(mid(foe) + fx.R(-1.8, 1.8), TOP - i * 0.7, 0.7, 'violet', { life: 0.6 }))
          }
          tags[foe].turn.set(`${JAMS[e.kind]}！`, { size: 21, top: '#ffffff', bottom: '#d08aff', life: 1.2 })
          if (e.bounced) fx.text('反彈！', x, chest + 2, { size: 26, vy: 2, g: 2 })
          stage.flash(0.35, TINT[id])
          stage.shake(0.35)
          world.cheer(1)
          break
        }
        case 'jamEnd': fx.sparks(mid(id), 1, 24, 'violet', { speed: 8 }); break
        case 'over':
          if (e.winner >= 0) { actors[e.winner].play('win'); if (sim.players[1 - e.winner].hp > 0) actors[1 - e.winner].play('down') }
          for (let i = 0; i < 6; i += 1) soon(0.25 + i * 0.3, () => { const x = fx.R(-5, 5); const y = fx.R(0.5, 3.5); const c = fx.pick(['gold', 'fire', 'ice', 'violet']); fx.star(x, y, 1.3, c, { n: 14 }); fx.sparks(x, y, 34, c, { speed: 9, life: 0.9, g: 8 }) })
          world.cheer(2)
          break
        default:
      }
    },
    // 回傳內插後的樂曲時間，配樂用同一個時間對齊
    frame(sim, dt, alpha, real) {
      clock += dt
      const time = sim.song + (sim.hold > 0 || sim.phase !== 'fight' ? 0 : alpha * STEP)
      for (let i = waiting.length - 1; i >= 0; i -= 1) {
        waiting[i].t -= dt
        if (waiting[i].t <= 0) waiting.splice(i, 1)[0].fn()
      }
      world.update(sim, time, dt, clock)
      heldT -= dt
      sim.players.forEach((p, i) => {
        lanes[i].update(sim, time, dt, clock)
        actors[i].update(sim, time, dt, clock, GROUND)
        const t = tags[i]
        const cx = lanes[i].cx
        t.grade.update(cx, HIT + 0.85, dt)
        t.combo.update(cx, 1.5, dt)
        t.turn.update(cx, -0.4, dt)
        t.keys.forEach((k, l) => k.update(lanes[i].x(l), HIT - 0.68, dt))
        if (heldT <= 0 && dt > 0) for (const n of p.notes) if (n.state === 'hold') fx.sparks(lanes[i].x(n.lane), HIT, 3, LANE_RAMPS[n.lane], { angle: PI / 2, spread: 0.5, speed: 8, life: 0.3 })
      })
      if (heldT <= 0) heldT = 0.04
      fx.update(dt)
      stage.render(dt, real)
      return time
    },
    dispose: stage.dispose
  }
  return api
}
