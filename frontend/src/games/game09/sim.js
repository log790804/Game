// 打地鼠對戰規則。純資料、不碰畫面，固定每步 1/120 秒，所以可以直接用 node 測試，
// 也不會因為螢幕更新率不同而變快或變慢。
import { createRandom, DT } from '../../shared/arcade/core.js'

export { DT }

export const RULES = {
  seconds: 60,
  frenzyAt: 12, // 剩幾秒進入狂熱時間
  kingAt: [17, 36], // 開打後第幾秒出現地鼠王
  bombAt: [7, 12, 26, 31, 47, 52],
  kingHp: 12,
  kingSeconds: 8,
  kingBonus: 80,
  recover: 0.2, // 揮空後的硬直
  stun: 1.1,
  bombDamage: 40,
  bombReward: 30,
  chickPenalty: 20,
  gaugeFull: 100,
  prankFlight: 0.85,
  maxRally: 9
}

export const PRANKS = ['mud', 'chicks', 'rush']
const POINTS = { normal: 10, gold: 30, helmet: 25 }
const GAUGE = { normal: 8, gold: 14, helmet: 13 }

export const tierOf = (combo) => (combo >= 20 ? 3 : combo >= 10 ? 2 : combo >= 5 ? 1 : 0)
export const MULT = [1, 1.5, 2, 3]

function makeSide(id, seed) {
  return {
    id,
    rng: createRandom(seed), // 兩邊同一個種子：地鼠的種類與節奏完全一樣，只比手速
    score: 0,
    combo: 0,
    gauge: 0,
    nextPrank: PRANKS[0],
    recover: 0,
    stun: 0,
    rush: 0,
    spawnIn: 0.25,
    holes: Array.from({ length: 9 }, () => ({ mole: null, mud: 0, grace: 0 })),
    stats: { hits: 0, perfect: 0, maxCombo: 0, returned: 0, whiffs: 0, chicks: 0, pranks: 0, king: 0 }
  }
}

export function createSim({ seed = 1, seconds = RULES.seconds } = {}) {
  const rng = createRandom(seed ^ 0x9e3779b9)
  const sides = [makeSide(0, seed), makeSide(1, seed)]
  let uid = 1
  let bombSide = rng() < 0.5 ? 0 : 1
  const bombAt = [...RULES.bombAt]
  const kingAt = [...RULES.kingAt]

  const sim = {
    phase: 'ready',
    ready: 3,
    time: 0,
    left: seconds,
    frenzy: false,
    sides,
    bombs: [],
    pranks: [],
    king: null,
    sudden: null,
    winner: -1,
    events: [],
    step
  }
  const emit = (type, data) => sim.events.push({ type, ...data })
  const pick = (list, r) => list[Math.min(list.length - 1, Math.floor(r * list.length))]

  const bombIn = (id, hole) => sim.bombs.find((b) => b.side === id && b.hole === hole)
  const isFree = (s, i) => !s.holes[i].mole && !bombIn(s.id, i)
  const freeHoles = (s) => s.holes.map((_, i) => i).filter((i) => isFree(s, i))

  function addScore(s, n) {
    s.score = Math.max(0, s.score + n)
  }
  function addGauge(s, n) {
    if (s.gauge >= RULES.gaugeFull) return
    // 落後的一方集氣稍快，讓比賽有翻盤機會
    const behind = sides[1 - s.id].score - s.score
    s.gauge = Math.min(RULES.gaugeFull, s.gauge + n * (behind > 80 ? 1.25 : 1))
    if (s.gauge >= RULES.gaugeFull) emit('gaugeFull', { id: s.id })
  }

  function putMole(s, i, type, life) {
    s.holes[i].mole = { uid: uid++, type, life, age: 0, hp: type === 'helmet' ? 2 : 1, state: 'up', t: 0 }
    emit('pop', { id: s.id, hole: i, kind: type })
  }
  function hideMoles(s) {
    s.holes.forEach((h) => {
      if (h.mole?.state === 'up') { h.mole.state = 'hide'; h.mole.t = 0; h.grace = 0.25 }
    })
  }

  function spawn(s, dt) {
    s.spawnIn -= dt
    if (s.spawnIn > 0) return
    const p = Math.min(1, sim.time / seconds)
    const [a, b, c, d] = [s.rng(), s.rng(), s.rng(), s.rng()]
    s.spawnIn = sim.frenzy ? 0.24 + a * 0.16 : 0.66 - p * 0.2 + a * 0.22
    const helmet = sim.time > 9 ? 0.15 : 0
    const chick = sim.frenzy ? 0.08 : 0.15
    const type = b < chick ? 'chick' : b < chick + 0.11 ? 'gold' : b < chick + 0.11 + helmet ? 'helmet' : 'normal'
    const free = freeHoles(s)
    if (!free.length) return
    const life = (1.35 - p * 0.45 + c * 0.25) * (type === 'gold' ? 0.72 : type === 'helmet' ? 1.25 : 1)
    putMole(s, pick(free, d), type, life)
  }

  function resetCombo(s) {
    if (s.combo >= 5) emit('comboBreak', { id: s.id, combo: s.combo })
    s.combo = 0
  }

  function whiff(s, hole) {
    s.recover = RULES.recover
    s.stats.whiffs += 1
    s.combo = Math.floor(s.combo / 2)
    emit('whiff', { id: s.id, hole })
  }

  function hitMole(s, hole) {
    const h = s.holes[hole]
    const m = h.mole
    if (m.type === 'chick') {
      m.state = 'hit'
      m.t = 0
      h.grace = 0.35
      addScore(s, -RULES.chickPenalty)
      resetCombo(s)
      s.stats.chicks += 1
      emit('chick', { id: s.id, hole, points: -RULES.chickPenalty })
      return
    }
    m.hp -= 1
    if (m.hp > 0) {
      // 安全帽被敲飛，地鼠還在，要再補一槌
      m.age = Math.min(m.age, m.life - 0.55)
      addGauge(s, 3)
      emit('helmet', { id: s.id, hole })
      return
    }
    const perfect = m.type !== 'helmet' && m.age <= 0.42
    m.state = 'hit'
    m.t = 0
    h.grace = 0.35
    s.combo += 1
    s.stats.hits += 1
    s.stats.maxCombo = Math.max(s.stats.maxCombo, s.combo)
    if (perfect) s.stats.perfect += 1
    const tier = tierOf(s.combo)
    const points = Math.round(POINTS[m.type] * MULT[tier] * (perfect ? 1.5 : 1) * (sim.frenzy ? 2 : 1))
    addScore(s, points)
    addGauge(s, GAUGE[m.type] + (perfect ? 3 : 0))
    emit('hit', { id: s.id, hole, kind: m.type, points, perfect, combo: s.combo, tier })
    if (s.combo === 5 || s.combo === 10 || s.combo === 20) emit('tier', { id: s.id, tier })
  }

  // 炸彈：敲中就飛到對面，每來回一次引信就更短
  function launchBomb(b, from) {
    const to = 1 - from
    const s = sides[to]
    const free = freeHoles(s).filter((i) => !s.holes[i].mud)
    const hole = pick(free.length ? free : s.holes.map((_, i) => i).filter((i) => !bombIn(to, i)), rng())
    const m = s.holes[hole].mole
    if (m) { m.state = 'hide'; m.t = 0; s.holes[hole].grace = 0.25 }
    b.fromHole = b.hole
    b.from = from
    b.side = to
    b.hole = hole
    b.rally += 1
    b.air = b.flight = Math.max(0.42, 0.62 - b.rally * 0.03)
  }
  const fuseOf = (rally) => Math.max(0.42, 1.9 * 0.84 ** rally)

  function explode(b) {
    const s = sides[b.side]
    const other = sides[1 - b.side]
    addScore(s, -RULES.bombDamage)
    if (b.rally > 0) addScore(other, RULES.bombReward)
    s.stun = RULES.stun
    s.recover = 0
    resetCombo(s)
    hideMoles(s)
    b.dead = true
    emit('boom', { id: s.id, hole: b.hole, rally: b.rally, points: -RULES.bombDamage, reward: b.rally > 0 ? RULES.bombReward : 0 })
  }

  function useSkill(s) {
    if (s.gauge < RULES.gaugeFull || s.stun > 0 || sim.king || sim.sudden) return
    const incoming = sim.pranks.find((p) => p.to === s.id)
    s.gauge = 0
    s.stats.pranks += 1
    if (incoming) {
      incoming.to = 1 - s.id
      incoming.t = 0
      incoming.reflect += 1
      emit('reflect', { id: s.id, kind: incoming.kind })
      return
    }
    const kind = s.nextPrank
    s.nextPrank = PRANKS[(PRANKS.indexOf(kind) + 1) % PRANKS.length]
    sim.pranks.push({ uid: uid++, kind, to: 1 - s.id, t: 0, reflect: 0 })
    emit('prank', { id: s.id, kind })
  }

  function landPrank(p) {
    const s = sides[p.to]
    emit('prankLand', { id: p.to, kind: p.kind })
    if (p.kind === 'rush') { s.rush = 4.5; return }
    const order = s.holes.map((_, i) => ({ i, r: rng() })).sort((a, b) => a.r - b.r).map((o) => o.i)
    if (p.kind === 'mud') order.slice(0, 4).forEach((i) => { s.holes[i].mud = 6 })
    else order.filter((i) => isFree(s, i)).slice(0, 4).forEach((i) => putMole(s, i, 'chick', 1.7))
  }

  function startKing() {
    sides.forEach((s) => { hideMoles(s); s.holes.forEach((h) => { h.mud = 0 }); s.rush = 0 })
    sim.king = { state: 'intro', t: 1.5, hole: 4, hp: RULES.kingHp, left: RULES.kingSeconds, hits: [0, 0], show: 0 }
    emit('king', {})
  }
  function moveKing() {
    const k = sim.king
    let next = Math.floor(rng() * 8)
    if (next >= k.hole) next += 1
    k.hole = next
    k.state = 'up'
    k.show += 1
    k.t = Math.max(0.8, 1.25 - k.show * 0.04)
    emit('kingPop', { hole: next })
  }
  function endKing() {
    const { hits } = sim.king
    const w = hits[0] === hits[1] ? -1 : hits[0] > hits[1] ? 0 : 1
    if (w >= 0) {
      addScore(sides[w], RULES.kingBonus)
      addGauge(sides[w], 30)
    }
    sim.king = null
    sides.forEach((s) => { s.spawnIn = 0.7 })
    emit('kingEnd', { winner: w, hits: [...hits], points: RULES.kingBonus })
  }

  function stepKing(presses) {
    const k = sim.king
    k.t -= DT
    if (k.state === 'intro') {
      if (k.t <= 0) moveKing()
      return
    }
    k.left -= DT
    if (k.state === 'up') {
      // 兩邊同一步敲中就都算，不讓玩家 1 因為先處理而佔便宜
      const hitters = [0, 1].filter((id) => presses[id].includes(k.hole))
      presses.forEach((list, id) => {
        if (list.length && !hitters.includes(id)) whiff(sides[id], list[0])
      })
      if (hitters.length) {
        k.hp -= 1
        hitters.forEach((id) => {
          k.hits[id] += 1
          sides[id].stats.king += 1
          addScore(sides[id], 20)
        })
        emit('kingHit', { ids: hitters, hole: k.hole, points: 20, hp: k.hp })
        k.state = 'gap'
        k.t = 0.34
      } else if (k.t <= 0) {
        k.state = 'gap'
        k.t = 0.28
        emit('kingMiss', { hole: k.hole })
      }
    } else if (k.t <= 0) {
      if (k.hp <= 0 || k.left <= 0) endKing()
      else moveKing()
    }
  }

  function stepSudden(presses) {
    const d = sim.sudden
    d.t -= DT
    if (d.state === 'wait') {
      presses.forEach((list, id) => { if (list.length) { whiff(sides[id], list[0]); sides[id].recover = 0.5 } })
      if (d.t <= 0) {
        d.state = 'up'
        d.t = 3
        d.hole = Math.floor(rng() * 9)
        emit('suddenPop', { hole: d.hole })
      }
      return
    }
    const hitters = [0, 1].filter((id) => presses[id].includes(d.hole))
    presses.forEach((list, id) => { if (list.length && !hitters.includes(id)) { whiff(sides[id], list[0]); sides[id].recover = 0.5 } })
    if (hitters.length === 1) {
      addScore(sides[hitters[0]], 1)
      emit('suddenHit', { id: hitters[0], hole: d.hole })
      finish()
    } else if (hitters.length === 2 || d.t <= 0) {
      d.round += 1
      if (d.round >= 6) finish()
      else { d.state = 'wait'; d.t = 0.8 + rng() * 1.4; emit('suddenAgain', {}) }
    }
  }

  function finish() {
    const [a, b] = sides
    sim.winner = a.score === b.score ? -1 : a.score > b.score ? 0 : 1
    sim.phase = 'over'
    emit('over', { winner: sim.winner })
  }

  function stepSide(s, dt, list) {
    const speed = s.rush > 0 ? 1.7 : 1
    s.rush = Math.max(0, s.rush - dt)
    for (const h of s.holes) {
      h.grace = Math.max(0, h.grace - dt)
      if (h.mud > 0) h.mud = Math.max(0, h.mud - dt)
    }
    for (const hole of list) {
      if (s.recover > 0 || s.stun > 0) break
      const h = s.holes[hole]
      const b = bombIn(s.id, hole)
      if (h.mud > 0) {
        h.mud = 0
        h.grace = 0.15
        emit('wipe', { id: s.id, hole })
      } else if (b) {
        // 還在空中的炸彈也能提早打回去，時機抓得準就是「截擊」
        if (b.air > 0.16) { whiff(s, hole); continue }
        const smash = b.air > 0
        s.stats.returned += 1
        addGauge(s, 10)
        launchBomb(b, s.id)
        emit('bombHit', { id: s.id, hole, rally: b.rally, smash, toHole: b.hole })
      } else if (h.mole?.state === 'up') hitMole(s, hole)
      else if (h.grace <= 0) whiff(s, hole)
    }
    for (const h of s.holes) {
      const m = h.mole
      if (!m) continue
      if (m.state === 'up') {
        m.age += dt * speed
        if (m.age >= m.life) { m.state = 'hide'; m.t = 0; h.grace = 0.15 }
      } else {
        m.t += dt
        if (m.t >= (m.state === 'hit' ? 0.42 : 0.14)) h.mole = null
      }
    }
  }

  function step(inputs) {
    if (sim.phase === 'over') return
    if (sim.phase === 'ready') {
      const before = Math.ceil(sim.ready)
      sim.ready -= DT
      const now = Math.ceil(sim.ready)
      if (sim.ready <= 0) { sim.phase = 'play'; emit('go', {}) }
      else if (now !== before) emit('count', { n: now })
      return
    }
    const presses = sides.map((s, id) => {
      s.recover = Math.max(0, s.recover - DT)
      const wasStunned = s.stun > 0
      s.stun = Math.max(0, s.stun - DT)
      if (wasStunned && s.stun === 0) emit('awake', { id })
      return s.recover > 0 || s.stun > 0 ? [] : inputs[id].holes ?? []
    })

    if (sim.sudden) {
      stepMolesOnly()
      stepSudden(presses)
      return
    }
    if (sim.king) {
      stepMolesOnly()
      stepKing(presses)
      return // 搶地鼠王時比賽時間暫停
    }

    sim.time += DT
    const second = Math.ceil(sim.left)
    sim.left = Math.max(0, seconds - sim.time)
    if (sim.left <= 5 && sim.left > 0 && Math.ceil(sim.left) !== second) emit('hurry', {})
    if (!sim.frenzy && sim.left <= RULES.frenzyAt) { sim.frenzy = true; emit('frenzy', {}) }

    // 地鼠王要等場上的炸彈和搗蛋招式結束才登場
    const kingDue = kingAt.length && sim.time >= kingAt[0]
    if (kingDue && !sim.bombs.length && !sim.pranks.length) {
      kingAt.shift()
      startKing()
      return
    }

    if (!kingDue) sides.forEach((s, id) => { if (inputs[id].skill) useSkill(s) })
    sides.forEach((s, id) => stepSide(s, DT, presses[id]))
    if (!kingDue) sides.forEach((s) => spawn(s, DT))

    if (!kingDue && bombAt.length && sim.time >= bombAt[0]) {
      const free = freeHoles(sides[bombSide]).filter((i) => !sides[bombSide].holes[i].mud)
      if (free.length) {
        bombAt.shift()
        const b = { uid: uid++, side: bombSide, hole: pick(free, rng()), from: -1, fromHole: -1, rally: 0, air: 0, flight: 0, fuse: 2.1, fuseMax: 2.1 }
        sim.bombs.push(b)
        emit('bomb', { id: b.side, hole: b.hole })
        bombSide = 1 - bombSide
      }
    }
    for (const b of sim.bombs) {
      if (b.air > 0) {
        b.air -= DT
        if (b.air <= 0) {
          b.air = 0
          b.fuse = b.fuseMax = fuseOf(b.rally)
          emit('bombLand', { id: b.side, hole: b.hole, rally: b.rally })
          if (b.rally >= RULES.maxRally) explode(b)
        }
      } else {
        const beat = Math.ceil((b.fuse / b.fuseMax) * 5)
        b.fuse -= DT
        if (b.fuse > 0 && Math.ceil((b.fuse / b.fuseMax) * 5) !== beat) emit('fuse', { id: b.side, k: 1 - b.fuse / b.fuseMax })
        if (b.fuse <= 0) explode(b)
      }
    }
    sim.bombs = sim.bombs.filter((b) => !b.dead)
    for (const p of sim.pranks) {
      p.t += DT
      if (p.t >= RULES.prankFlight) { p.done = true; landPrank(p) }
    }
    sim.pranks = sim.pranks.filter((p) => !p.done)

    if (sim.left <= 0) {
      if (sides[0].score === sides[1].score) {
        sides.forEach((s) => { hideMoles(s); s.holes.forEach((h) => { h.mud = 0 }); s.stun = 0 })
        sim.bombs = []
        sim.pranks = []
        sim.sudden = { state: 'wait', t: 2, hole: -1, round: 0 }
        emit('sudden', {})
      } else finish()
    }
  }

  function stepMolesOnly() {
    sides.forEach((s) => stepSide(s, DT, []))
  }

  return sim
}
