// 找不同對戰：兩人各看自己的一組圖，題目完全相同，先找到的人搶走那一處。純規則，沒有畫面相依。
import { createCore, DT, clamp } from '../../shared/arcade/core.js'
import { createDecoy, createPuzzle, inBox, PH, PW, SCENE_KEYS } from './puzzle.js'

export const RULES = { diffs: 5, need: 3, wins: 3, hold: 2, fly: 0.6, hintAfter: 15, hintFor: 9, open: 0.9, end: 3.4 }
export const CARDS = {
  fog: { name: '起霧', time: 10, tip: '移動放大鏡擦掉霧' },
  dark: { name: '熄燈', time: 7, tip: '只看得到放大鏡旁邊' },
  mirror: { name: '左右顛倒', time: 7, tip: '有一張圖左右相反了' },
  mosaic: { name: '馬賽克', time: 6, tip: '東西變模糊了' },
  decoy: { name: '假的不同', time: 14, tip: '有一處是假的，別上當' }
}
const KEYS = Object.keys(CARDS)
export const FOG = { w: 30, h: 14, cell: 16 }

const player = (id) => ({
  id, x: PW * (id ? 0.6 : 0.4), y: PH / 2, hold: 0, stun: 0, wrong: 0, finds: 0, wins: 0, cards: [], chain: 0, foundAt: -9,
  fx: { fog: 0, dark: 0, mirror: 0, mosaic: 0, decoy: 0 }, fog: new Float32Array(FOG.w * FOG.h), decoy: null,
  stats: { finds: 0, misses: 0, casts: 0, fooled: 0, fast: 0 }
})

export function createSim({ seed = 1, touch = false } = {}) {
  const sim = createCore({ seed }, { players: [player(0), player(1)], mode: 'wait', t: 0, round: 0, quiet: 0, hint: null, flights: [], puzzle: null, tick: 0, taker: -1 })
  const { rnd } = sim
  const reach = touch ? 12 : 7 // 點在道具外面幾個像素內也算

  // 場景先洗牌，一場比賽不會重複
  const scenes = [...SCENE_KEYS]
  for (let i = scenes.length - 1; i > 0; i -= 1) { const j = Math.floor(rnd() * (i + 1)); [scenes[i], scenes[j]] = [scenes[j], scenes[i]] }

  const setMode = (mode) => { sim.mode = mode; sim.t = 0 }

  function deal() {
    sim.puzzle = createPuzzle(rnd, scenes[sim.round % scenes.length], sim.round, RULES.diffs)
    sim.quiet = 0
    sim.hint = null
    sim.taker = -1
    sim.flights = []
    for (const p of sim.players) {
      Object.assign(p, { finds: 0, stun: 0, wrong: 0, chain: 0, foundAt: -9, decoy: null, x: PW * (p.id ? 0.6 : 0.4), y: PH / 2, hold: 0 })
      for (const k of KEYS) p.fx[k] = 0
      p.fog.fill(0)
    }
    setMode('wait')
  }

  function giveCard(p) {
    if (p.cards.length >= RULES.hold) return
    const list = KEYS.filter((k) => !p.cards.includes(k))
    const card = list[Math.floor(rnd() * list.length)]
    p.cards.push(card)
    sim.emit('card', { id: p.id, card })
  }

  function wipe(p, x, y, r) {
    for (let j = 0; j < FOG.h; j += 1) for (let i = 0; i < FOG.w; i += 1) {
      const d = Math.hypot((i + 0.5) * FOG.cell - x, (j + 0.5) * FOG.cell - y)
      if (d < r) p.fog[j * FOG.w + i] = Math.min(p.fog[j * FOG.w + i], d < r * 0.65 ? 0 : 0.4)
    }
  }
  const fogAt = (p, x, y) => p.fog[clamp(Math.floor(y / FOG.cell), 0, FOG.h - 1) * FOG.w + clamp(Math.floor(x / FOG.cell), 0, FOG.w - 1)]

  function found(p, d) {
    d.by = p.id
    p.finds += 1
    p.stats.finds += 1
    p.wrong = 0
    p.chain = sim.time - p.foundAt < 6 ? p.chain + 1 : 1
    p.foundAt = sim.time
    const took = Math.round(sim.quiet * 10) / 10
    if (!p.stats.fast || took < p.stats.fast) p.stats.fast = took
    sim.quiet = 0
    sim.hint = null
    const won = p.finds >= RULES.need
    sim.emit('find', { id: p.id, x: d.x, y: d.y, n: p.finds, chain: p.chain, kind: d.kind, won })
    if (won) take(p)
    else giveCard(p)
  }

  function take(p) {
    p.wins += 1
    sim.taker = p.id
    sim.flights = []
    for (const q of sim.players) { for (const k of KEYS) q.fx[k] = 0; q.fog.fill(0); q.decoy = null; q.stun = 0 }
    const last = p.wins >= RULES.wins
    setMode('end')
    sim.emit('take', { id: p.id, wins: p.wins, last })
    if (last) sim.finish(p.id)
  }

  function press(p) {
    if (fogAt(p, p.x, p.y) > 0.5) { wipe(p, p.x, p.y, 58); sim.emit('wipe', { id: p.id, x: p.x, y: p.y }); return }
    // 範圍重疊時算離得最近的那一處
    const near = sim.puzzle.diffs.filter((d) => inBox(d.box, p.x, p.y, reach)).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))
    const d = near.find((q) => q.by < 0)
    if (d) { found(p, d); return }
    if (near.length) { sim.emit('again', { id: p.id }); return } // 已經被圈走的地方不算點錯
    const fooled = p.decoy && inBox(p.decoy.box, p.x, p.y, reach)
    p.wrong += 1
    p.chain = 0
    p.stun = fooled ? 2.4 : Math.min(2.8, 1.2 + p.wrong * 0.4)
    p.stats.misses += 1
    if (fooled) { p.stats.fooled += 1; p.decoy = null; p.fx.decoy = 0 }
    sim.emit('miss', { id: p.id, x: p.x, y: p.y, fooled: !!fooled })
  }

  function cast(p) {
    const card = p.cards.shift()
    if (!card) { sim.emit('empty', { id: p.id }); return }
    p.stats.casts += 1
    // 對方的干擾正飛過來時丟出去，兩張卡在空中抵銷
    const k = sim.flights.findIndex((f) => f.by !== p.id)
    if (k >= 0) { const [f] = sim.flights.splice(k, 1); sim.emit('clash', { id: p.id, k: f.t / RULES.fly }); return }
    sim.flights.push({ by: p.id, card, t: 0 })
    sim.emit('cast', { id: p.id, card })
  }

  function strike(foe, card) {
    if (card === 'decoy') {
      foe.decoy = createDecoy(rnd, sim.puzzle)
      if (!foe.decoy) card = 'fog'
    }
    foe.fx[card] = CARDS[card].time
    if (card === 'fog') foe.fog.fill(1)
    sim.emit('strike', { id: foe.id, card })
  }

  function move(p, inp) {
    if (inp.aim) {
      const [x, y] = [clamp(inp.aim.x, 0, PW), clamp(inp.aim.y, 0, PH)]
      if (p.fx.fog > 0) { const n = Math.ceil(Math.hypot(x - p.x, y - p.y) / 14); for (let i = 1; i <= n; i += 1) wipe(p, p.x + ((x - p.x) * i) / n, p.y + ((y - p.y) * i) / n, 26) }
      p.x = x
      p.y = y
      return
    }
    const len = Math.hypot(inp.x, inp.y)
    if (!len) { p.hold = 0; return }
    // 輕點走一小步，按住越走越快
    p.hold += DT
    const v = (100 + 350 * Math.min(1, p.hold / 0.38) ** 1.4) * Math.min(1, len)
    p.x = clamp(p.x + (inp.x / len) * v * DT, 0, PW)
    p.y = clamp(p.y - (inp.y / len) * v * DT, 0, PH)
    if (p.fx.fog > 0) wipe(p, p.x, p.y, 30)
  }

  sim.after = () => { sim.t += DT }
  sim.update = (inputs) => {
    sim.t += DT
    sim.tick += 1
    if (inputs[0].mouse) sim.emit('mouse')
    if (sim.mode === 'wait') { if (sim.t >= (sim.round ? 0.7 : 0.05)) { setMode('open'); sim.emit('open', { n: sim.round + 1, title: sim.puzzle.title }) } return }
    if (sim.mode === 'open') { if (sim.t >= RULES.open) { setMode('hunt'); sim.emit('hunt') } return }
    if (sim.mode === 'end') {
      if (sim.t < RULES.end) return
      const loser = sim.players[1 - sim.taker]
      sim.round += 1
      deal()
      giveCard(loser) // 上一張輸的人先拿一張卡
      return
    }
    sim.quiet += DT
    if (!sim.hint && sim.quiet > RULES.hintAfter) {
      const left = sim.puzzle.diffs.map((d, i) => i).filter((i) => sim.puzzle.diffs[i].by < 0)
      const a = rnd() * Math.PI * 2
      sim.hint = { i: left[Math.floor(rnd() * left.length)], t: 0, ax: Math.cos(a) * 0.75, ay: Math.sin(a) * 0.75, x: 0, y: 0, r: 0 }
      sim.emit('hint')
    }
    if (sim.hint) {
      // 光圈越縮越小，一開始不在正中央，免得直接點圓心
      const h = sim.hint
      const d = sim.puzzle.diffs[h.i]
      h.t = Math.min(1, h.t + DT / RULES.hintFor)
      h.r = 118 - 90 * h.t
      h.x = d.x + h.ax * (h.r - 28)
      h.y = d.y + h.ay * (h.r - 28) * 0.6
    }
    for (const f of [...sim.flights]) {
      f.t += DT
      if (f.t >= RULES.fly) { sim.flights.splice(sim.flights.indexOf(f), 1); strike(sim.players[1 - f.by], f.card) }
    }
    // 兩人同一瞬間按下時，輪流讓一邊先算
    const order = sim.tick % 2 ? [0, 1] : [1, 0]
    for (const id of order) {
      if (sim.mode !== 'hunt') break
      const p = sim.players[id]
      const inp = inputs[id]
      for (const k of KEYS) if (p.fx[k] > 0) { p.fx[k] = Math.max(0, p.fx[k] - DT); if (!p.fx[k]) { if (k === 'decoy') p.decoy = null; sim.emit('fade', { id, card: k }) } }
      if (p.fx.fog < 1.5) for (let i = 0; i < p.fog.length; i += 1) p.fog[i] = Math.min(p.fog[i], p.fx.fog / 1.5)
      if (inp.powerPress) cast(p)
      if (p.stun > 0) { p.stun = Math.max(0, p.stun - DT); if (!p.stun) sim.emit('wake', { id }); continue }
      move(p, inp)
      if (inp.attackPress) press(p)
    }
  }
  deal()
  return sim
}
