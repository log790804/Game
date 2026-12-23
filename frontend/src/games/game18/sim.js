// 拔槍對決的規則。純邏輯、固定步長、可用種子重現，不碰畫面與聲音。
//
// 一回合：對峙（可做假動作騙人）→「開槍！」→ 即時槍戰（閃子彈、反擊、子彈相撞）→ 先中彈者扣血。
import { BUFFER, createRandom, DT } from '../../shared/arcade/core.js'

export { DT }

export const RULES = {
  hp: 6,
  chambers: 6,
  feints: 2,
  gaugeMax: 100,
  tooFast: 0.1, // 訊號後 0.1 秒內出手不可能是反應，視為偷跑
  firstFlight: 0.42, // 第一槍的子彈飛行秒數
  flight: 0.52,
  minFlight: 0.24,
  heat: 0.9, // 每多一槍，子彈就再快一點，僵局一定會結束
  cool: 0.62,
  reload: 1.3,
  jam: 1.25,
  dodge: 0.27,
  recover: 0.3,
  perfect: 0.12, // 子彈到達前這段時間內才閃，算完美閃避
  goldLife: 1.1,
  clashGap: 0.05, // 兩槍相差在這段時間內（幾乎同時），子彈會在中間相撞
  clashTime: 1.9,
  clashPush: 0.085,
  hurry: 2.4,
  brink: 0.17, // 致命子彈剩這段時間就打到時，進入生死瞬間（每人每場一次）
  regret: 0.3 // 中彈後這段時間內才按，算慢了一步
}

// 長得很像「開槍！」的假招牌
export const FAKE_SIGNS = ['開飯！', '開會！', '開心！', '開門！', '開燈！', '開薪！']
export const TWISTS = { night: '黑夜對決', dust: '沙塵暴', bounty: '雙倍懸賞', code: '暗號對決', lone: '一發入魂' }

const freshDuelist = (id) => ({
  id,
  hp: RULES.hp,
  gauge: 0,
  ammo: RULES.chambers,
  feints: RULES.feints,
  act: 'idle', // idle | feint | shoot | dodge | recover | hit
  t: 0,
  cool: 0,
  reloading: false,
  jam: 0,
  gold: 0,
  evaded: false,
  feintAgo: 9,
  drew: false,
  wantFire: 0, // 按得太早時先記住，能動作的瞬間立刻執行
  wantDodge: 0,
  duckAt: 0,
  why: '', // 這回合為什麼中彈：early | late | slow
  brinked: false,
  last: 0, // 這回合的拔槍秒數，給畫面顯示
  stats: { best: 0, shots: 0, dodges: 0, perfects: 0, fouls: 0, baits: 0, clashes: 0 }
})

export function createSim({ seed = 1 } = {}) {
  const rnd = createRandom(seed)
  const between = (a, b) => a + rnd() * (b - a)

  const sim = {
    phase: 'intro', // intro | stand | live | clash | hit | over
    t: 0,
    time: 0,
    round: 0,
    twist: '',
    code: '開槍！', // 這回合真正的訊號
    final: false, // 兩人都剩兩滴血以下
    streak: { id: -1, n: 0 }, // 連續打中對手的回合數
    goAt: 0,
    cues: [],
    sign: null, // 目前亮著的招牌 { text, real, t }
    duel: [freshDuelist(0), freshDuelist(1)],
    bullets: [],
    heat: 0,
    quiet: 0,
    foul: -1,
    clash: null,
    winner: -1,
    beat: 0,
    beatIn: 0,
    events: [],
    step
  }
  let uid = 0
  const emit = (type, data = {}) => sim.events.push({ type, ...data })
  const enter = (phase) => { sim.phase = phase; sim.t = 0; sim.beat = 0; sim.beatIn = phase === 'stand' ? 0.3 : 0 }

  function beginRound(replay = false) {
    if (!replay) {
      sim.round += 1
      const list = Object.keys(TWISTS).filter((k) => k !== sim.twist)
      sim.twist = sim.round > 1 && rnd() < 0.55 ? list[Math.floor(rnd() * list.length)] : ''
      sim.code = sim.twist === 'code' ? FAKE_SIGNS[Math.floor(rnd() * FAKE_SIGNS.length)] : '開槍！'
      sim.final = sim.duel.every((p) => p.hp <= 2)
    }
    enter('intro')
    sim.bullets = []
    sim.sign = null
    sim.clash = null
    sim.heat = 0
    sim.quiet = 0
    sim.foul = -1
    sim.duel.forEach((p) => Object.assign(p, { ammo: sim.twist === 'lone' ? 1 : RULES.chambers, feints: RULES.feints, act: 'idle', t: 0, cool: 0, reloading: false, jam: 0, gold: 0, evaded: false, feintAgo: 9, drew: false, wantFire: 0, wantDodge: 0, why: '', last: 0 }))
    planCues()
    emit('round', { n: sim.round, twist: sim.twist, final: sim.final, replay })
  }

  function planCues() {
    sim.goAt = between(1.7, 5.2)
    sim.cues = []
    // 干擾彼此至少隔 0.75 秒，也不會緊貼真正的訊號
    let at = between(0.6, 1.6)
    while (at < sim.goAt - 0.7) {
      const r = rnd()
      // 暗號對決時，「開槍！」反而是最常出現的陷阱
      const fakes = FAKE_SIGNS.filter((s) => s !== sim.code)
      const text = sim.twist === 'code' && rnd() < 0.6 ? '開槍！' : fakes[Math.floor(rnd() * fakes.length)]
      // 前兩回合的假招牌是紅色，之後改成和真的一樣的顏色
      if (r < 0.55) sim.cues.push({ at, kind: 'sign', text, tricky: sim.round > 2 || sim.twist === 'code' })
      else sim.cues.push({ at, kind: r < 0.8 ? 'weed' : 'crow' })
      at += between(0.75, 1.9)
    }
  }

  const addGauge = (p, v) => {
    const before = p.gauge
    p.gauge = Math.min(RULES.gaugeMax, p.gauge + v)
    if (before < RULES.gaugeMax && p.gauge >= RULES.gaugeMax) emit('gaugeFull', { id: p.id })
  }

  function goLive(foul = -1) {
    enter('live')
    sim.foul = foul
    sim.quiet = 0
    if (foul < 0) {
      sim.sign = { text: sim.code, real: true, t: 0 }
      emit('draw')
    } else sim.sign = null
  }

  // 偷跑：自己卡彈，對手拿到一發黃金子彈
  function foul(p) {
    const o = sim.duel[1 - p.id]
    const baited = o.feintAgo < 0.7
    p.jam = RULES.jam
    p.act = 'idle'
    p.stats.fouls += 1
    o.gold = 9
    o.act = 'idle'
    if (baited) { o.stats.baits += 1; addGauge(o, 35) } else addGauge(o, 12)
    if (sim.phase === 'stand') goLive(p.id)
    else sim.foul = p.id
    emit('foul', { id: p.id, baited })
  }

  const canDodge = (p) => p.act === 'idle' || (p.act === 'shoot' && p.t > 0.18)
  const canShoot = (p) => p.cool <= 0 && p.jam <= 0 && p.ammo > 0 && (p.act === 'idle' || (p.act === 'dodge' && p.evaded))

  function shoot(p) {
    const isSuper = p.gauge >= RULES.gaugeMax
    const gold = p.gold > 0
    const opener = sim.heat === 0
    let dur = opener ? RULES.firstFlight : RULES.flight * RULES.heat ** (sim.heat - 1)
    if (gold) dur *= 0.86
    dur = Math.max(RULES.minFlight, dur)
    const dmg = Math.min(3, 1 + (gold ? 1 : 0) + (isSuper ? 1 : 0) + (sim.twist === 'bounty' || sim.twist === 'lone' ? 1 : 0))
    // 神射三連發的間隔刻意不規則，對手要跟著節奏連閃三次
    const delays = isSuper ? [0, 0.36, 0.86] : [0]
    delays.forEach((d) => {
      sim.bullets.push({ uid: uid += 1, from: p.id, t: -d, dur, dmg, gold, super: isSuper, firedAt: sim.time + d, launched: false })
    })
    if (isSuper) { p.gauge = 0; emit('super', { id: p.id }) }
    p.gold = 0
    p.ammo -= 1
    p.cool = isSuper ? 1.5 : RULES.cool
    p.act = 'shoot'
    p.t = 0
    p.evaded = false
    p.wantFire = 0
    p.stats.shots += 1
    sim.heat += 1
    sim.quiet = 0
    // 只有正常訊號後的第一槍才有「拔槍時間」
    let reaction = 0
    let behind = 0
    if (sim.foul < 0 && !p.drew) {
      reaction = sim.t
      p.drew = true
      p.last = reaction
      const o = sim.duel[1 - p.id]
      if (o.last) behind = reaction - o.last
      if (!p.stats.best || reaction < p.stats.best) p.stats.best = reaction
      if (reaction < 0.24) addGauge(p, 14)
    }
    emit('fire', { id: p.id, opener, reaction, behind, gold, super: isSuper })
    if (p.ammo === 0) { p.reloading = true; p.cool = RULES.reload; emit('reload', { id: p.id }) }
  }

  function hit(p, b) {
    const by = 1 - p.id
    // 告訴玩家怎麼輸的：太早翻身、還沒站穩，或根本來不及（之後才按）
    const early = !b.clash && (p.act === 'recover' || p.act === 'dodge')
    p.why = early ? 'early' : ''
    p.regret = !early && !b.clash && p.jam <= 0
    sim.streak = { id: by, n: sim.streak.id === by ? sim.streak.n + 1 : 1 }
    p.hp = Math.max(0, p.hp - b.dmg)
    p.act = 'hit'
    p.t = 0
    addGauge(p, 26)
    sim.bullets = []
    sim.sign = null
    emit('hit', { id: p.id, by, dmg: b.dmg, gold: b.gold, super: b.super, ko: p.hp === 0, why: p.why, early: early ? Math.max(0.001, sim.time - p.duckAt - RULES.dodge) : 0, streak: sim.streak.n })
    enter('hit')
  }

  function dodged(p, b) {
    const perfect = p.t <= RULES.perfect
    p.evaded = true
    p.stats.dodges += 1
    p.cool = Math.min(p.cool, 0)
    if (perfect) {
      p.stats.perfects += 1
      p.gold = RULES.goldLife
    }
    addGauge(p, perfect ? 26 : 12)
    const clutch = b.dmg >= p.hp && b.brink
    emit('dodge', { id: p.id, perfect, super: b.super, clutch })
  }

  function stepDuelist(p) {
    p.t += DT
    p.cool = Math.max(0, p.cool - DT)
    p.jam = Math.max(0, p.jam - DT)
    p.gold = Math.max(0, p.gold - DT)
    p.feintAgo += DT
    p.wantFire = Math.max(0, p.wantFire - DT)
    p.wantDodge = Math.max(0, p.wantDodge - DT)
    if (p.reloading && p.cool === 0) { p.reloading = false; p.ammo = RULES.chambers; emit('reloaded', { id: p.id }) }
    if (p.act === 'feint' && p.t >= 0.34) p.act = 'idle'
    if (p.act === 'shoot' && p.t >= 0.34) p.act = 'idle'
    if (p.act === 'dodge' && p.t >= RULES.dodge) {
      // 閃成功就沒有硬直，可以立刻再閃或反擊
      p.act = p.evaded ? 'idle' : 'recover'
      p.t = 0
      p.evaded = false
    }
    if (p.act === 'recover' && p.t >= RULES.recover) p.act = 'idle'
  }

  function startDodge(p) {
    p.drew = true // 先閃再開的槍是反擊，不算拔槍時間
    p.act = 'dodge'
    p.t = 0
    p.wantDodge = 0
    p.duckAt = sim.time
    p.evaded = false
    emit('duck', { id: p.id })
  }

  function stepStand(inputs) {
    while (sim.cues.length && sim.t >= sim.cues[0].at) {
      const c = sim.cues.shift()
      if (c.kind === 'sign') sim.sign = { text: c.text, real: false, tricky: c.tricky, t: 0 }
      emit('decoy', { kind: c.kind, text: c.text })
    }
    const early = sim.duel.filter((p) => inputs[p.id].attackPress && p.act !== 'feint')
    if (early.length === 2) {
      emit('bothFoul')
      early.forEach((p) => { p.stats.fouls += 1 })
      beginRound(true)
      return
    }
    if (early.length === 1) { foul(early[0]); return }
    sim.duel.forEach((p) => {
      if (inputs[p.id].powerPress && p.act === 'idle' && p.feints > 0) {
        p.feints -= 1
        p.act = 'feint'
        p.t = 0
        p.feintAgo = 0
        emit('feint', { id: p.id })
      }
    })
    if (sim.t >= sim.goAt) {
      goLive()
    }
  }

  function stepLive(inputs) {
    if (sim.foul < 0 && sim.t < RULES.tooFast) {
      const early = sim.duel.filter((p) => inputs[p.id].attackPress && p.act !== 'feint')
      if (early.length === 2) { emit('bothFoul'); beginRound(true); return }
      if (early.length === 1) foul(early[0])
    } else {
      // 先判斷再執行，同一步出手的兩人完全公平
      const ready = sim.duel.map((p) => canShoot(p))
      sim.duel.forEach((p) => {
        const press = inputs[p.id].attackPress
        if (!press && !p.wantFire) return
        if (ready[p.id]) shoot(p)
        else if (press) {
          p.wantFire = BUFFER
          if (p.jam > BUFFER || p.reloading) emit('click', { id: p.id })
        }
      })
    }
    sim.duel.forEach((p) => {
      const press = inputs[p.id].powerPress
      if (!press && !p.wantDodge) return
      if (canDodge(p)) startDodge(p)
      else if (press) p.wantDodge = BUFFER
    })

    for (const b of sim.bullets) {
      b.t += DT
      if (!b.launched && b.t >= 0) {
        b.launched = true
        if (b.super) emit('volley', { id: b.from })
      }
    }
    if (meet()) return
    for (const b of sim.bullets) {
      const p = sim.duel[1 - b.from]
      if (b.launched && !p.brinked && b.dmg >= p.hp && b.dur - b.t <= RULES.brink) {
        p.brinked = true
        b.brink = true
        emit('brink', { id: p.id })
      }
    }

    const landed = sim.bullets.filter((b) => b.t >= b.dur).sort((a, b) => (b.t - b.dur) - (a.t - a.dur))
    for (const b of landed) {
      const p = sim.duel[1 - b.from]
      b.done = true
      if (p.act === 'dodge' && p.t <= RULES.dodge) dodged(p, b)
      else { hit(p, b); return }
    }
    sim.bullets = sim.bullets.filter((b) => !b.done)

    sim.quiet += DT
    if (sim.quiet > RULES.hurry && !sim.bullets.length) {
      sim.quiet = 0
      sim.heat += 2
      emit('hurry')
    }
  }

  // 幾乎同時開槍的兩顆子彈會在半路相撞
  function meet() {
    for (const a of sim.bullets) {
      if (a.from !== 0 || !a.launched) continue
      const b = sim.bullets.find((o) => o.from === 1 && o.launched && Math.abs(o.firedAt - a.firedAt) <= RULES.clashGap && a.t / a.dur + o.t / o.dur >= 1)
      if (!b) continue
      const at = a.t / a.dur
      if (a.super || b.super) {
        sim.bullets = sim.bullets.filter((o) => o !== a && o !== b)
        emit('deflect', { at })
        return false
      }
      sim.bullets = []
      sim.sign = null
      sim.clash = { push: 0, at, dmg: Math.max(a.dmg, b.dmg), gold: a.gold || b.gold }
      sim.duel.forEach((p) => { p.act = 'shoot'; p.t = 0 })
      enter('clash')
      emit('clash', { at })
      return true
    }
    return false
  }

  // 拚彈：push > 0 代表玩家 1 的子彈正在往玩家 2 推
  function stepClash(inputs) {
    const c = sim.clash
    // 剛撞上的瞬間先讓兩人看清楚
    if (sim.t > 0.25) {
      sim.duel.forEach((p) => {
        if (!inputs[p.id].attackPress) return
        c.push += (p.id === 0 ? 1 : -1) * RULES.clashPush
        emit('mash', { id: p.id, push: c.push })
      })
    }
    if (Math.abs(c.push) < 0.999 && sim.t < RULES.clashTime) return
    if (Math.abs(c.push) < 0.01) {
      sim.clash = null
      sim.heat += 1
      sim.quiet = 0
      sim.duel.forEach((p) => { p.act = 'idle'; p.cool = 0.25 })
      enter('live')
      sim.foul = 2 // 拚彈後重新開打，不再計算偷跑與拔槍時間
      emit('clashDraw')
      return
    }
    const w = c.push > 0 ? 0 : 1
    sim.duel[w].stats.clashes += 1
    addGauge(sim.duel[w], 15)
    sim.clash = null
    emit('clashWin', { id: w })
    hit(sim.duel[1 - w], { dmg: c.dmg, gold: c.gold, super: false, clash: true })
  }

  function step(inputs) {
    sim.t += DT
    sim.time += DT
    if (sim.phase === 'over') return
    sim.duel.forEach(stepDuelist)
    if (sim.sign) {
      sim.sign.t += DT
      if (sim.sign.t > (sim.sign.hint ? 1.35 : sim.sign.real ? 0.75 : 0.5)) sim.sign = null
    }
    // 配樂節拍也由規則發出，暫停與慢動作時會自動跟著停頓
    if (sim.phase === 'stand' || sim.phase === 'live' || sim.phase === 'clash') {
      sim.beatIn -= DT
      if (sim.beatIn <= 0) {
        const calm = sim.phase === 'stand'
        sim.beatIn += calm ? Math.max(0.5, 0.95 - sim.t * 0.09) : 0.14
        emit('beat', { n: sim.beat, calm })
        sim.beat += 1
      }
    }
    if (sim.phase === 'intro') {
      // 暗號對決：開場先亮出這回合的真訊號
      if (sim.twist === 'code' && !sim.sign && sim.t < 1) sim.sign = { text: sim.code, hint: true, tricky: true, t: 0 }
      if (sim.t >= (sim.round === 1 ? 2.3 : sim.twist === 'code' ? 1.9 : 1.25)) { enter('stand'); emit('stand') }
    } else if (sim.phase === 'stand') stepStand(inputs)
    else if (sim.phase === 'live') stepLive(inputs)
    else if (sim.phase === 'clash') stepClash(inputs)
    else if (sim.phase === 'hit') {
      const dead = sim.duel.find((p) => p.hp === 0)
      const p = sim.duel.find((q) => q.act === 'hit')
      const { attackPress, powerPress } = inputs[p.id]
      if (p.regret && sim.t < RULES.regret && (attackPress || powerPress)) {
        p.regret = false
        p.why = powerPress ? 'late' : 'slow'
        emit('regret', { id: p.id, why: p.why })
      }
      if (dead && sim.t >= 2) {
        sim.winner = 1 - dead.id
        enter('over')
        emit('over', { winner: sim.winner })
      } else if (!dead && sim.t >= 1.9) beginRound()
    }
  }

  beginRound()
  return sim
}
