// 雙塔大戰的規則：收入、出兵、互剋、天色加成、塔與兩種大招。沒有畫面相依，可直接用 Node 測試。
import { createCore, DT } from '../../shared/arcade/core.js'
import { COUNTER, ECONOMY, FIELD, GROUPS, MATCH, PHASES, REPEAT, TOWER, TROOPS, ULT } from './balance.js'

export { ECONOMY, FIELD, GROUPS, MATCH, PHASES, TOWER, TROOPS, ULT }
export const KIND = Object.fromEntries(TROOPS.map((t) => [t.id, t]))
export const SKY = Object.fromEntries(PHASES.list.map((p) => [p.id, p]))
export const FRONT = FIELD.towerX.map((x, i) => x + (i ? -1 : 1) * FIELD.towerHalf) // 塔的正面，攻擊距離量到這裡
const { abs, ceil, floor, max, min, round } = Math

// a 組打 b 組的傷害倍率
export const versus = (a, b) => (GROUPS[a].beats === b ? COUNTER.strong : GROUPS[b].beats === a ? COUNTER.weak : COUNTER.same)
export const boosted = (sim, id) => SKY[sim.sky.id].boost.includes(id)
export const hpRate = (p) => p.hp / p.hpMax
// 打對方時的好壞：1 剋、-1 被剋或打不到、0 普通
export const matchup = (mine, foe) => {
  if (foe.air && !mine.hitsAir) return -1
  const v = versus(mine.group, foe.group)
  return v > 1 ? 1 : v < 1 ? -1 : 0
}
// 最靠近自己塔的敵人，也就是現在最該處理的那一隻
export const frontFoe = (sim, side) => sim.units.reduce((best, u) => (u.side !== side && (!best || abs(u.x - FRONT[side]) < abs(best.x - FRONT[side])) ? u : best), null)
export const troopsOf = (sim, side) => sim.units.filter((u) => u.side === side)

// 下一級的升級資料；已經滿級就是 undefined
export const nextUp = (p, what) => (what === 'tower' ? TOWER.levels[p.towerLv + 1] : ECONOMY.income[p.incomeLv + 1])
export const incomeOf = (sim, p) => ECONOMY.income[p.incomeLv].income * (sim.rush ? MATCH.rushIncome : 1) * (p.cheer ? ECONOMY.cheerMul : 1)

// 現在不能做這件事的原因；可以做就是空字串
export function whyNot(sim, p, order) {
  if (order.deploy !== undefined) {
    const t = TROOPS[order.deploy]
    if (p.cds[t.id] > 0) return 'cd'
    if (p.money < t.cost) return 'money'
    return troopsOf(sim, p.id).length >= FIELD.maxTroops ? 'full' : ''
  }
  if (order.upgrade) {
    const n = nextUp(p, order.upgrade)
    return !n ? 'max' : p.money < n.cost ? 'money' : ''
  }
  return p.ult > 0 ? 'ult' : ''
}

export function createSim({ seed = 1, solo = false } = {}) {
  const player = (id) => ({
    id, money: ECONOMY.start, incomeLv: 0, towerLv: 0, hp: TOWER.levels[0].hp, hpMax: TOWER.levels[0].hp,
    cds: Object.fromEntries(TROOPS.map((t) => [t.id, 0])), ult: ULT.startCd, ultMax: ULT.startCd,
    cursor: 0, rep: 0, hold: { tower: 0, income: 0 }, building: 0, reload: 0, cheer: false,
    soup: 0, treatIn: 0, // 兩種大招的預備時間
    stats: { kills: 0, sent: 0, bounty: 0, soups: 0, treats: 0, strong: 0, upgrades: 0, damage: 0, kinds: {} }
  })
  const sim = createCore({ seed, seconds: MATCH.limit }, {
    players: [player(0), player(1)], units: [], shots: [], waves: [], solo, rush: false, cease: false, clock: 0,
    sky: { id: PHASES.first, next: '', left: 0, warned: false }
  })
  const { emit, rnd } = sim

  // ---- 天色：抽籤袋，不會連續兩次相同 ----
  let bag = []
  function draw(last) {
    if (!bag.length) {
      bag = [...PHASES.bag]
      for (let i = bag.length - 1; i > 0; i -= 1) { const j = floor(rnd() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]] }
      if (bag[0] === last) bag.push(bag.shift())
    }
    return bag.shift()
  }
  const span = () => PHASES.duration[0] + rnd() * (PHASES.duration[1] - PHASES.duration[0])
  sim.sky.next = draw(sim.sky.id)
  sim.sky.left = span()
  function updateSky() {
    const { sky } = sim
    sky.left -= DT
    if (!sky.warned && sky.left <= PHASES.warn) { sky.warned = true; emit('warn', { next: sky.next }) }
    if (sky.left > 0) return
    Object.assign(sky, { id: sky.next, left: span(), warned: false })
    sky.next = draw(sky.id)
    emit('sky', { id: sky.id })
  }

  // ---- 玩家的命令 ----
  function deploy(p, slot) {
    const t = TROOPS[slot]
    const mul = TOWER.levels[p.towerLv].troopMul
    p.money -= t.cost
    p.cds[t.id] = t.cd
    p.stats.sent += 1
    p.stats.kinds[t.id] = (p.stats.kinds[t.id] ?? 0) + 1
    const x = FIELD.spawnX[p.id]
    const u = {
      id: sim.nextId++, side: p.id, dir: p.id ? -1 : 1, kind: t.id, t, x, y: 0, px: x, py: 0,
      hp: t.hp * mul, max: t.hp * mul, dmg: t.dmg * mul, heal: (t.heal ?? 0) * mul,
      cd: 0, wind: 0, act: 'walk', aim: null, kb: 0, kv: 0, treat: 0, slow: 0, age: 0, hurt: 9
    }
    sim.units.push(u)
    emit('deploy', { id: p.id, kind: t.id, unit: u.id, x })
  }
  function upgrade(p, what) {
    const n = nextUp(p, what)
    p.money -= n.cost
    p.stats.upgrades += 1
    if (what === 'income') p.incomeLv += 1
    else {
      // 多出來的血量直接補上；冷卻也依新的等級縮短
      p.hp += n.hp - p.hpMax
      p.hpMax = n.hp
      p.ult = max(0, p.ult - (ULT.cd[p.towerLv] - ULT.cd[p.towerLv + 1]))
      p.towerLv += 1
      p.building = TOWER.upgradeTime
    }
    emit('upgrade', { id: p.id, what, lv: n.lv })
  }
  function ult(p, kind) {
    p.ult = p.ultMax = ULT.cd[p.towerLv]
    if (kind === 'soup') { p.soup = ULT.soup.telegraph; p.stats.soups += 1 } else { p.treatIn = ULT.treat.telegraph; p.stats.treats += 1 }
    emit(`${kind}Start`, { id: p.id })
  }
  // quiet：按住連續出兵時，錢不夠不用一直提醒
  sim.order = (id, o, quiet = false) => {
    const p = sim.players[id]
    const why = whyNot(sim, p, o)
    if (why) { if (!quiet) emit('deny', { id, why, ...o }); return false }
    if (o.deploy !== undefined) { p.cursor = o.deploy; deploy(p, o.deploy) } else if (o.upgrade) upgrade(p, o.upgrade)
    else ult(p, o.ult)
    return true
  }
  function control(p, inp) {
    if (inp.order) sim.order(p.id, inp.order)
    const step = (inp.rightPress ? 1 : 0) - (inp.leftPress ? 1 : 0)
    const move = (d) => { p.cursor = (p.cursor + d + TROOPS.length) % TROOPS.length; emit('select', { id: p.id }) }
    if (step) { move(step); p.rep = REPEAT.delay } else if (inp.left !== inp.right && (inp.left || inp.right)) {
      p.rep -= DT
      if (p.rep <= 0) { p.rep += REPEAT.every; move(inp.right ? 1 : -1) }
    }
    if (inp.attackPress) sim.order(p.id, { deploy: p.cursor })
    else if (inp.attack) sim.order(p.id, { deploy: p.cursor }, true)
    // 升級要按住一下，避免誤按；升完要放開才能再升
    for (const [what, key] of [['tower', 'up'], ['income', 'down']]) {
      if (!inp[key]) { p.hold[what] = 0; continue }
      if (p.hold[what] < 0) continue
      p.hold[what] += DT
      if (p.hold[what] < ECONOMY.holdUpgrade) continue
      p.hold[what] = -1
      sim.order(p.id, { upgrade: what })
    }
    if (inp.powerPress) sim.order(p.id, { ult: 'soup' })
    if (inp.skillPress) sim.order(p.id, { ult: 'treat' })
  }

  // ---- 傷害：同一步的傷害先收集再一起結算，左右才公平 ----
  let hits = []
  const hurt = (target, dmg, by, o = {}) => hits.push({ target, dmg, by, ...o })
  const tower = (side) => sim.players[side]
  function settle() {
    for (const { target: u, dmg, by, side, mul = 1, soup } of hits) {
      if (u.hpMax) {
        const d = dmg * (sim.rush ? MATCH.rushTowerTaken : 1)
        u.hp -= d
        tower(1 - u.id).stats.damage += d
        emit('towerHit', { id: u.id, dmg: d, kind: by?.kind })
        continue
      }
      if (u.hp <= 0) continue
      const was = u.hp
      const d = dmg * (u.treat > 0 ? ULT.treat.dmgTaken : 1)
      u.hp -= d
      u.hurt = 0
      if (mul > 1) tower(side).stats.strong += 1
      emit('hit', { unit: u.id, id: side, x: u.x, kind: u.kind, by: by?.kind ?? (soup ? 'soup' : 'tower'), dmg: d, strong: mul > 1, weak: mul < 1 })
      if (u.hp <= 0) {
        const q = tower(side)
        const pay = min(ECONOMY.max - q.money, u.t.bounty * (by ? ECONOMY.bountyTroop : ECONOMY.bountyTower))
        q.money += pay
        q.stats.kills += 1
        q.stats.bounty += pay
        emit('die', { unit: u.id, id: u.side, x: u.x, kind: u.kind, pay: round(pay), by: by ? 'troop' : soup ? 'soup' : 'tower' })
      } else if (u.t.kbs && u.treat <= 0 && !soup) {
        const part = u.max / (u.t.kbs + 1)
        if (ceil(u.hp / part) < ceil(was / part)) knock(u, u.t.kbDist)
      }
    }
    hits = []
    sim.units = sim.units.filter((u) => u.hp > 0)
  }
  function knock(u, dist) {
    Object.assign(u, { kb: FIELD.kbTime, kv: dist / FIELD.kbTime, wind: 0, act: 'kb', aim: null })
    emit('knock', { unit: u.id, x: u.x })
  }
  const shoot = (o) => sim.shots.push({ id: sim.nextId++, px: o.x, py: 0, y: 0, life: 0, ...o })
  function updateShots() {
    sim.shots = sim.shots.filter((s) => {
      s.life += DT
      const tx = s.target.hpMax ? FRONT[s.target.id] : s.target.x
      if (!s.target.hpMax && s.target.hp <= 0) return false
      const d = tx - s.x
      const go = s.speed * DT
      if (abs(d) > go) { s.x += Math.sign(d) * go; return true }
      if (s.heal) mend(s.target, s.heal)
      else hurt(s.target, s.dmg, s.by, { side: s.side, mul: s.mul })
      return false
    })
  }
  function mend(u, amount) {
    const got = min(u.max - u.hp, amount)
    if (got <= 0) return
    u.hp += got
    emit('heal', { unit: u.id, id: u.side, x: u.x, amount: got })
  }

  // ---- 塔 ----
  function updateTower(p) {
    const n = TROOPS.length
    for (let i = 0; i < n; i += 1) p.cds[TROOPS[i].id] = max(0, p.cds[TROOPS[i].id] - DT)
    const behind = hpRate(p) < hpRate(tower(1 - p.id)) - ECONOMY.cheerGap
    if (behind !== p.cheer) { p.cheer = behind; if (behind) emit('cheer', { id: p.id }) }
    p.money = min(ECONOMY.max, p.money + incomeOf(sim, p) * DT)
    if (p.ult > 0) { p.ult -= DT; if (p.ult <= 0) { p.ult = 0; emit('ultReady', { id: p.id }) } }
    if (p.building > 0) { p.building -= DT; if (p.building <= 0) emit('built', { id: p.id }) }
    p.reload = max(0, p.reload - DT)
    if (p.soup > 0) {
      p.soup -= DT
      if (p.soup <= 0) { sim.waves.push({ side: p.id, lv: p.towerLv, x: FIELD.towerX[p.id], hit: new Set() }); emit('soup', { id: p.id }) }
    }
    if (p.treatIn > 0) {
      p.treatIn -= DT
      if (p.treatIn <= 0) {
        for (const u of troopsOf(sim, p.id)) { u.treat = ULT.treat.time[p.towerLv]; mend(u, u.max * ULT.treat.heal[p.towerLv]) }
        emit('treat', { id: p.id })
      }
    }
    if (sim.cease || p.building > 0 || p.reload > 0) return
    let best = null
    let near = TOWER.range
    for (const u of sim.units) if (u.side !== p.id) { const d = abs(u.x - FRONT[p.id]); if (d <= near) { near = d; best = u } }
    if (!best) return
    p.reload = TOWER.period
    shoot({ side: p.id, x: FRONT[p.id], target: best, dmg: TOWER.levels[p.towerLv].dmg, speed: TOWER.shotSpeed, kind: 'tower' })
    emit('towerShot', { id: p.id })
  }
  function updateWaves() {
    sim.waves = sim.waves.filter((w) => {
      const dir = w.side ? -1 : 1
      w.x += dir * ULT.soup.waveSpeed * DT
      for (const u of sim.units) {
        if (u.side === w.side || w.hit.has(u.id) || (w.x - u.x) * dir < 0) continue
        w.hit.add(u.id)
        hurt(u, ULT.soup.dmg[w.lv], null, { side: w.side, soup: true })
        if (u.treat > 0) { emit('block', { unit: u.id, x: u.x, id: u.side }); continue }
        knock(u, ULT.soup.knock[w.lv])
        if (ULT.soup.slow[w.lv]) u.slow = ULT.soup.slowTime
      }
      return w.x > -2 && w.x < FIELD.width + 2
    })
  }

  // ---- 士兵 ----
  function strike(u, foe, wall, friend) {
    const { t } = u
    const up = boosted(sim, u.kind)
    const dmg = u.dmg * (up ? PHASES.boost.dmg : 1)
    const enemy = tower(1 - u.side)
    if (t.blast) {
      for (const e of sim.units) if (e.side !== u.side && !e.t.air && abs(e.at - u.at) <= t.blast) { const mul = versus(t.group, e.t.group); hurt(e, dmg * mul, u, { side: u.side, mul }) }
      if (wall <= t.blast) hurt(enemy, dmg * t.towerMul, u)
      u.hp = 0
      emit('boom', { unit: u.id, id: u.side, x: u.x })
      return
    }
    if (friend) { shoot({ side: u.side, x: u.x, target: friend, heal: u.heal * (up ? PHASES.boost.heal : 1), speed: t.shotSpeed, kind: 'pearl' }); return }
    const target = foe ?? (wall <= t.range + 0.1 ? enemy : null)
    if (!target) return
    const mul = foe ? versus(t.group, foe.t.group) : t.towerMul
    if (t.shotSpeed) shoot({ side: u.side, x: u.x, target, dmg: dmg * mul, mul: foe ? mul : 1, by: u, speed: t.shotSpeed, kind: u.kind })
    else hurt(target, dmg * mul, u, { side: u.side, mul: foe ? mul : 1 })
    emit('swing', { unit: u.id, id: u.side, kind: u.kind, x: u.x })
  }
  function updateUnit(u) {
    const { t, dir } = u
    u.age += DT
    u.hurt += DT
    u.cd -= DT
    u.treat = max(0, u.treat - DT)
    u.slow = max(0, u.slow - DT)
    if (u.kb > 0) {
      u.kb -= DT
      u.x = max(FIELD.spawnX[0], min(FIELD.spawnX[1], u.x - dir * u.kv * DT))
      return
    }
    let foe = null
    let near = 1e9
    for (const e of sim.units) {
      if (e.side === u.side || (e.t.air && !t.hitsAir)) continue
      const d = (e.at - u.at) * dir
      if (d > -0.8 && d < near) { near = d; foe = e }
    }
    const wall = abs(FRONT[1 - u.side] - u.at)
    let friend = null
    if (t.heal) {
      let low = 0.999
      for (const e of sim.units) if (e.side === u.side && e !== u && abs(e.at - u.at) <= t.range && e.hp / e.max < low) { low = e.hp / e.max; friend = e }
    }
    const reach = near <= t.range ? foe : null
    if (u.wind > 0) {
      u.wind -= DT
      if (u.wind <= 0) strike(u, near <= t.range + 0.6 ? foe : null, wall, friend)
      return
    }
    const busy = reach || wall <= t.range
    if ((busy || friend) && u.cd <= 0) {
      u.wind = t.windup
      u.cd = t.period
      u.act = 'atk'
      u.aim = friend ? 'heal' : reach ? 'foe' : 'tower'
      emit('wind', { unit: u.id, kind: u.kind, x: u.x })
      return
    }
    let go = !busy
    if (go && t.heal) {
      // 跟在最前面的隊友後方，不要自己衝到前線
      let lead = null
      for (const e of sim.units) if (e.side === u.side && !e.t.heal && (lead === null || e.at * dir > lead)) lead = e.at * dir
      if (lead !== null && u.at * dir >= lead - t.followGap) go = false
    }
    const after = t.period - t.windup - u.cd // 出手後的收招動作要演完
    if (go) {
      u.act = 'walk'
      u.x += dir * t.speed * (boosted(sim, u.kind) ? PHASES.boost.speed : 1) * (sim.rush ? MATCH.rushSpeed : 1) * (u.treat > 0 ? ULT.treat.speed : 1) * (u.slow > 0 ? 1 - ULT.soup.slow[2] : 1) * DT
    } else if (u.act !== 'atk' || u.cd < -0.05) u.act = u.act === 'atk' && after < 0.4 ? 'atk' : 'idle'
  }

  sim.moving = () => [...sim.units, ...sim.shots]
  sim.update = (inputs) => {
    sim.clock = MATCH.limit - sim.left
    if (!sim.rush && sim.clock >= MATCH.rushAt) { sim.rush = true; emit('rush') }
    if (!sim.cease && sim.clock >= MATCH.ceaseAt) { sim.cease = true; emit('cease') }
    updateSky()
    sim.players.forEach((p, i) => control(p, inputs[i]))
    sim.players.forEach(updateTower)
    updateWaves()
    updateShots()
    // 大家都看這一步開始時的位置，先算後算才不會有差
    for (const u of sim.units) u.at = u.x
    sim.units.forEach(updateUnit)
    settle()
    const down = sim.players.map((p) => p.hp <= 0)
    if (!down[0] && !down[1]) return
    sim.players.forEach((p) => { p.hp = max(0, p.hp) })
    sim.players.forEach((p) => { if (p.hp <= 0) emit('fall', { id: p.id }) })
    sim.finish(down[0] && down[1] ? -1 : down[0] ? 1 : 0)
  }
  // 時間到：先比塔的剩餘血量百分比，再比擊倒數
  sim.timeUp = () => {
    const [a, b] = sim.players
    const d = round(hpRate(a) * 100) - round(hpRate(b) * 100) || a.stats.kills - b.stats.kills
    sim.finish(d > 0 ? 0 : d < 0 ? 1 : -1)
  }
  return sim
}
