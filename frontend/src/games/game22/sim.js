// 找不同對戰：兩人各看自己的一組圖，題目完全相同，先找到的人搶走那一處。純規則，沒有畫面相依。
import { createCore, DT, clamp } from '../../shared/arcade/core.js'
import { createDecoy, createPuzzle, inBox, moveDiff, PH, PW, SCENE_KEYS } from './puzzle.js'

export const RULES = {
  diffs: 9, need: 5, wins: 3, hold: 2, fly: 0.6, hintAfter: 15, hintFor: 9, open: 0.9, end: 3.4,
  pick: 8, // 選規則的時間
  brief: 2.2, // 蓋著圖說明規則的時間
  near: 1.5, duel: 2.4, // 別人圈到後這段時間內也圈同一處，就用狂按決定歸誰；狂按多久
  gift: 7, run: 9 // 干擾大戰每幾秒送一張卡；調皮鬼每幾秒跑一處
}
// 第二張圖起，上一張輸的人從兩條規則裡挑一條
export const TWISTS = {
  night: { name: '停電夜', tip: '整張圖都是暗的，只有放大鏡會亮', icon: 'card_dark' },
  mirror: { name: '鏡中世界', tip: '第二張圖從頭到尾左右相反', icon: 'card_mirror' },
  party: { name: '干擾大戰', tip: '開場兩張卡，而且一直送新的卡', icon: 'rule_party' },
  shift: { name: '調皮鬼', tip: '沒被找到的不同會偷偷換地方', icon: 'rule_shift' },
  gold: { name: '黃金圖', tip: '有一處是黃金，找到算兩處', icon: 'rule_gold' }
}
export const CARDS = {
  fog: { name: '起霧', time: 10, tip: '移動放大鏡擦掉霧' },
  dark: { name: '熄燈', time: 7, tip: '只看得到放大鏡旁邊' },
  mirror: { name: '左右顛倒', time: 7, tip: '有一張圖左右相反了' },
  mosaic: { name: '馬賽克', time: 6, tip: '東西變模糊了' },
  decoy: { name: '假的不同', time: 14, tip: '有一處是假的，別上當' },
  peek: { name: '靈光', time: 6, tip: '只有你看得到的提示光圈', self: true } // 用在自己身上
}
const KEYS = Object.keys(CARDS)
export const FOG = { w: 30, h: 14, cell: 16 }

const player = (id) => ({
  id, x: PW * (id ? 0.6 : 0.4), y: PH / 2, hold: 0, stun: 0, wrong: 0, finds: 0, wins: 0, cards: [], chain: 0, foundAt: -9,
  fx: { fog: 0, dark: 0, mirror: 0, mosaic: 0, decoy: 0, peek: 0 }, fog: new Float32Array(FOG.w * FOG.h), decoy: null, peek: null,
  stats: { finds: 0, misses: 0, casts: 0, fooled: 0, fast: 0, duels: 0 }
})

export function createSim({ seed = 1, touch = false } = {}) {
  const sim = createCore({ seed }, { players: [player(0), player(1)], mode: 'wait', t: 0, round: 0, quiet: 0, hint: null, flights: [], puzzle: null, tick: 0, taker: -1, twist: '', pick: null, duel: null, final: false, every: 0 })
  const { rnd } = sim
  const reach = touch ? 12 : 7 // 點在道具外面幾個像素內也算

  // 場景先洗牌，一場比賽不會重複
  const scenes = [...SCENE_KEYS]
  for (let i = scenes.length - 1; i > 0; i -= 1) { const j = Math.floor(rnd() * (i + 1)); [scenes[i], scenes[j]] = [scenes[j], scenes[i]] }

  // 規則也先洗牌，同一場不會重複出現
  const twists = Object.keys(TWISTS)
  for (let i = twists.length - 1; i > 0; i -= 1) { const j = Math.floor(rnd() * (i + 1)); [twists[i], twists[j]] = [twists[j], twists[i]] }

  const setMode = (mode) => { sim.mode = mode; sim.t = 0 }

  function deal() {
    sim.puzzle = createPuzzle(rnd, scenes[sim.round % scenes.length], sim.round, RULES.diffs)
    sim.quiet = 0
    sim.hint = null
    sim.taker = -1
    sim.flights = []
    sim.duel = null
    sim.every = 0
    sim.final = sim.players.every((p) => p.wins === RULES.wins - 1)
    if (sim.twist === 'gold') sim.puzzle.diffs[Math.floor(rnd() * RULES.diffs)].gold = true
    for (const p of sim.players) {
      Object.assign(p, { finds: 0, stun: 0, wrong: 0, chain: 0, foundAt: -9, decoy: null, peek: null, x: PW * (p.id ? 0.6 : 0.4), y: PH / 2, hold: 0 })
      for (const k of KEYS) p.fx[k] = 0
      p.fog.fill(0)
    }
    setMode('wait')
  }

  function giveCard(p) {
    if (p.cards.length >= RULES.hold) return
    const list = KEYS.filter((k) => !p.cards.includes(k) && !(k === 'dark' && sim.twist === 'night') && !(k === 'mirror' && sim.twist === 'mirror'))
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
    const worth = d.gold ? 2 : 1
    d.by = p.id
    d.at = sim.time
    p.finds += worth
    p.stats.finds += 1
    p.wrong = 0
    p.chain = sim.time - p.foundAt < 6 ? p.chain + 1 : 1
    p.foundAt = sim.time
    const took = Math.round(sim.quiet * 10) / 10
    if (!p.stats.fast || took < p.stats.fast) p.stats.fast = took
    sim.quiet = 0
    sim.hint = null
    for (const q of sim.players) if (q.peek && sim.puzzle.diffs[q.peek.i] === d) { q.peek = null; q.fx.peek = 0 }
    const won = p.finds >= RULES.need
    sim.emit('find', { id: p.id, x: d.x, y: d.y, n: Math.min(p.finds, RULES.need), chain: p.chain, kind: d.kind, won, gold: !!d.gold })
    if (won) take(p)
    else giveCard(p)
  }

  function take(p) {
    p.wins += 1
    sim.taker = p.id
    sim.flights = []
    for (const q of sim.players) { for (const k of KEYS) q.fx[k] = 0; q.fog.fill(0); q.decoy = null; q.peek = null; q.stun = 0 }
    const last = p.wins >= RULES.wins
    setMode('end')
    sim.emit('take', { id: p.id, wins: p.wins, last })
    if (last) sim.finish(p.id)
  }

  // 兩人幾乎同時圈到同一處：其他東西全部暫停，狂按圈選鍵決定歸誰
  function startDuel(d, first) {
    d.fought = true
    sim.duel = { d, first, n: [0, 0], x: d.x, y: d.y }
    setMode('duel')
    sim.emit('duel', { x: d.x, y: d.y })
  }
  function endDuel() {
    const { d, first, n } = sim.duel
    const id = n[0] === n[1] ? first : n[0] > n[1] ? 0 : 1
    const p = sim.players[id]
    sim.duel = null
    setMode('hunt')
    p.stats.duels += 1
    sim.emit('duelEnd', { id, x: d.x, y: d.y, stolen: id !== first })
    if (id === first) return
    const loser = sim.players[first]
    const worth = d.gold ? 2 : 1
    loser.finds -= worth
    loser.stats.finds -= 1
    d.by = id
    p.finds += worth
    p.stats.finds += 1
    if (p.finds >= RULES.need) take(p)
    else giveCard(p)
  }

  function press(p) {
    if (fogAt(p, p.x, p.y) > 0.5) { wipe(p, p.x, p.y, 58); sim.emit('wipe', { id: p.id, x: p.x, y: p.y }); return }
    // 範圍重疊時算離得最近的那一處
    const near = sim.puzzle.diffs.filter((d) => inBox(d.box, p.x, p.y, reach)).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))
    const d = near.find((q) => q.by < 0)
    if (d) { found(p, d); return }
    const late = near.find((q) => q.by === 1 - p.id && !q.fought && sim.time - q.at < RULES.near)
    if (late) { startDuel(late, 1 - p.id); return }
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
    if (card === 'peek') {
      const left = sim.puzzle.diffs.map((_, i) => i).filter((i) => sim.puzzle.diffs[i].by < 0)
      const a = rnd() * Math.PI * 2
      const i = left[Math.floor(rnd() * left.length)]
      const d = sim.puzzle.diffs[i]
      p.peek = { i, x: d.x + Math.cos(a) * 26, y: d.y + Math.sin(a) * 18, r: 52 }
      p.fx.peek = CARDS.peek.time
      sim.emit('peek', { id: p.id, x: p.peek.x, y: p.peek.y })
      return
    }
    sim.flights.push({ by: p.id, card, t: 0 })
    sim.emit('cast', { id: p.id, card })
  }

  function strike(foe, card) {
    if (card === 'decoy') {
      foe.decoy = createDecoy(rnd, sim.puzzle, sim.players[1 - foe.id]) // 出現在出招的人放大鏡附近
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

  // 上一張輸的人選規則：上下（或左右）換，圈選鍵確定；滑鼠與手指直接點那一張
  function choose(inp) {
    const { pick } = sim
    const to = inp.aim ? inp.aim.side : inp.y > 0.5 || inp.x < -0.5 ? 0 : inp.y < -0.5 || inp.x > 0.5 ? 1 : pick.at
    if (to !== undefined && to !== pick.at) { pick.at = to; sim.emit('pickMove', { id: pick.id, at: to }) }
    if (!(inp.attackPress && sim.t > 0.5) && sim.t < RULES.pick) return
    sim.twist = pick.offers[pick.at]
    twists.splice(twists.indexOf(sim.twist), 1)
    twists.push(twists.shift()) // 沒被選的那條往後排，下次換新的
    sim.pick = null
    sim.round += 1
    sim.emit('picked', { id: pick.id, twist: sim.twist })
    deal()
    giveCard(sim.players[pick.id]) // 上一張輸的人先拿一張卡
    if (sim.twist === 'party' || sim.final) for (const p of sim.players) while (p.cards.length < RULES.hold) giveCard(p)
  }

  // 規則在找的時候造成的變化
  function twist() {
    sim.every += DT
    if (sim.twist === 'party' && sim.every >= RULES.gift) { sim.every = 0; sim.players.forEach(giveCard) }
    if (sim.twist === 'shift' && sim.every >= RULES.run) {
      sim.every = 0
      const busy = [sim.hint?.i, ...sim.players.map((p) => p.peek?.i)]
      const left = sim.puzzle.diffs.map((_, i) => i).filter((i) => sim.puzzle.diffs[i].by < 0 && !busy.includes(i))
      if (left.length && moveDiff(rnd, sim.puzzle, left[Math.floor(rnd() * left.length)], sim.players.map((p) => p.decoy).filter(Boolean))) sim.emit('shift')
    }
  }

  sim.after = () => { sim.t += DT }
  sim.update = (inputs) => {
    sim.t += DT
    sim.tick += 1
    if (inputs[0].mouse) sim.emit('mouse')
    if (sim.mode === 'wait') { if (sim.t >= (sim.round ? RULES.brief : 0.05)) { setMode('open'); sim.emit('open', { n: sim.round + 1, title: sim.puzzle.title, twist: sim.twist, final: sim.final }) } return }
    if (sim.mode === 'open') { if (sim.t >= RULES.open) { setMode('hunt'); sim.emit('hunt') } return }
    if (sim.mode === 'end') {
      if (sim.t < RULES.end) return
      sim.pick = { id: 1 - sim.taker, offers: twists.slice(0, 2), at: 0 }
      setMode('pick')
      sim.emit('pick', { id: sim.pick.id })
      return
    }
    if (sim.mode === 'pick') { choose(inputs[sim.pick.id]); return }
    if (sim.mode === 'duel') {
      const { n } = sim.duel
      inputs.forEach((inp, id) => { if (inp.attackPress) { n[id] += 1; sim.emit('duelHit', { id }) } })
      if (sim.t >= RULES.duel) endDuel()
      return
    }
    twist()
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
      for (const k of KEYS) if (p.fx[k] > 0) { p.fx[k] = Math.max(0, p.fx[k] - DT); if (!p.fx[k]) { if (k === 'decoy') p.decoy = null; if (k === 'peek') p.peek = null; sim.emit('fade', { id, card: k }) } }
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
