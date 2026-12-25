// 節奏大師的規則：判定、連擊、小節對攻、出題對決、金色對決音符與干擾技。
// 時間單位為秒，song 為樂曲時間；沒有任何畫面與聲音相依。
import { createCore, DT, gain } from '../../shared/arcade/core.js'
import { arrange, BOTH, buildChart, has, lanePitch, LANES, LEVELS, SONGS } from './chart.js'

export const WINDOW = { perfect: 0.045, great: 0.085, good: 0.12 }
const WIDEST = Math.max(...LEVELS.map((l) => l.window))
export const RULES = { hp: 100, approach: 1.5, resume: 1.5, jamBars: 2, maxWrite: 8, pick: 40, tug: 16 }
export const JAMS = { fog: '濃霧', sway: '亂流', rush: '疾落' }
const POINTS = { perfect: 3, great: 2, good: 1 }
const SCORE = { perfect: 100, great: 70, good: 40 }
const CHARGE = { perfect: 1.7, great: 1.2, good: 0.7 }

const newPlayer = (id) => ({
  id, level: 1, x: 0, y: 0, hp: RULES.hp, gauge: 0, combo: 0, score: 0, jam: null, down: [false, false, false, false],
  notes: [], bars: {},
  stats: { perfect: 0, great: 0, good: 0, miss: 0, maxCombo: 0, duels: 0, dealt: 0 }
})

export function createSim({ seed = 1 } = {}) {
  let chart = buildChart(seed)
  const sim = createCore({ seed }, {
    chart, song: -0.3, hold: 0, players: [newPlayer(0), newPlayer(1)], bar: -1, beat: -1, settled: -1, fill: [0, 0],
    lag: 0, // 喇叭與螢幕延遲的校正量（秒），只套用在附有確切時間的按鍵
    mash: null, // 力拼連打：{ tug: -1~1，正值代表玩家 1 佔優 }
    phase: 'pick', pick: { left: RULES.pick, time: 0, from: 0, done: 0, step: [0, 0], cur: [0, 0], song: [-1, -1], level: [1, 1] }
  })
  const windowOf = (p) => LEVELS[p.level].window
  const late = () => Math.max(0, sim.lag)

  // ---- 開場選歌與難度 ----
  sim.choose = ({ song = -1, levels = [1, 1] } = {}) => {
    chart = buildChart(seed, song)
    sim.chart = chart
    sim.players.forEach((p, i) => {
      p.level = levels[i]
      p.notes = arrange(chart, p.level, seed).map((n) => ({ ...n, state: 'wait' }))
    })
    sim.phase = 'ready'
  }
  sim.choose()
  sim.phase = 'pick'

  function pickStep(inputs) {
    const k = sim.pick
    if (k.time === 0) { sim.chart = chart = buildChart(seed, 0); sim.emit('pickOpen') }
    k.time += DT
    if (k.done > 0) {
      k.done -= DT
      if (k.done <= 0) {
        sim.choose({ song: k.final, levels: k.level })
        sim.emit('count', { n: 3 })
      }
      return
    }
    k.left -= DT
    inputs.forEach((inp, i) => {
      // 兩頁都是上下排列的清單：往上、往下、選定，第四鍵是隨機或回去重選
      const l = inp.upPress ? 0 : inp.downPress ? 1 : inp.okPress ? 2 : [0, 1, 2, 3].find((n) => inp[`l${n}Press`])
      if (l !== undefined && k.step[i] < 2) {
        if (k.step[i] === 0) {
          // 翻到哪首就試聽哪首
          if (l < 2) k.cur[i] = (k.cur[i] + (l ? 1 : -1) + SONGS.length) % SONGS.length
          else { k.song[i] = l === 2 ? k.cur[i] : -1; k.step[i] = 1 }
          if (l < 3 && chart.song !== SONGS[k.cur[i]]) { sim.chart = chart = buildChart(seed, k.cur[i]); k.from = k.time }
        } else if (l < 2) k.level[i] = (k.level[i] + (l ? 1 : -1) + LEVELS.length) % LEVELS.length
        else k.step[i] = l === 2 ? 2 : 0
        sim.emit('pick', { id: i, step: k.step[i], lane: l })
      }
    })
    if (k.left <= 0 || (k.step[0] === 2 && k.step[1] === 2)) {
      const votes = k.song.filter((s, i) => s >= 0 && k.step[i] > 0)
      const split = votes.length === 2 && votes[0] !== votes[1]
      k.final = votes.length ? votes[Math.floor(sim.rnd() * votes.length)] : Math.floor(sim.rnd() * SONGS.length)
      k.step = [2, 2]
      k.done = 1.3
      sim.emit('picked', { song: SONGS[k.final].name, split })
    }
  }
  const run = sim.step
  sim.step = (inputs) => (sim.phase === 'pick' ? pickStep(inputs) : run(inputs))

  const queue = []
  const later = (at, fn) => queue.push({ at, fn })
  const barOf = (t) => Math.floor((t + 1e-6) / chart.bar)
  const heat = () => (chart.bars[Math.min(chart.bars.length - 1, Math.max(0, sim.bar))].kind === 'finale' ? 1.4 : 1)
  const tally = (p, n) => (p.bars[n] ??= { pts: 0, max: 0, miss: 0, perfect: 0, count: 0 })

  // 切回視窗後先倒數再接著演奏，樂曲時間在倒數期間不前進
  sim.pauseSong = () => { if (sim.phase === 'fight') sim.hold = RULES.resume }

  function hurt(id, amount, kind, k = Math.min(1, amount / 16)) {
    if (sim.phase !== 'fight') return
    const p = sim.players[id]
    const foe = sim.players[1 - id]
    const dmg = Math.round(amount * heat() * LEVELS[p.level].guard * 10) / 10
    p.hp = Math.max(0, p.hp - dmg)
    foe.stats.dealt += dmg
    gain(sim, p, dmg * 0.8)
    sim.emit('hit', { id, by: 1 - id, dmg, kind, k, last: p.hp <= 0 })
    if (p.hp <= 0) sim.finish(1 - id)
  }

  // 角色在下一個重拍出手，打擊永遠落在拍點上
  function strike(by, amount, at) {
    later(at - 0.2, () => sim.emit('windup', { by, k: Math.min(1, amount / 16) }))
    later(at, () => hurt(1 - by, amount, 'strike'))
  }

  function drop(p, n, lane = n.lane) {
    n.state = 'done'
    p.combo = 0
    p.stats.miss += 1
    const b = tally(p, n.bar)
    b.count += 1
    b.max += POINTS.perfect
    b.miss += 1
    sim.emit('miss', { id: p.id, lane, echo: !!n.echo })
    if (n.echo) hurt(p.id, n.charged ? 2.5 : 1.5, 'echo', 0.2)
  }

  function score(p, n, err) {
    const e = Math.abs(err) / windowOf(p)
    const grade = e <= WINDOW.perfect ? 'perfect' : e <= WINDOW.great ? 'great' : 'good'
    p.combo += 1
    p.stats[grade] += 1
    p.stats.maxCombo = Math.max(p.stats.maxCombo, p.combo)
    p.score += Math.round(SCORE[grade] * (1 + Math.min(p.combo, 50) / 50))
    gain(sim, p, CHARGE[grade] * (n.big ? 1.5 : 1))
    const b = tally(p, n.bar)
    b.count += 1
    b.max += POINTS.perfect
    b.pts += POINTS[grade]
    if (grade === 'perfect') b.perfect += 1
    return grade
  }

  function press(p, lane, when) {
    const exact = when !== undefined
    const t = sim.song + (exact ? when - sim.lag : 0)
    const info = chart.bars[barOf(t + chart.step)]
    if (sim.mash) { pull(p, lane, exact); return }
    if (info && has(info.writer, p.id)) { write(p, lane, t, exact); return }
    const reach = WINDOW.good * windowOf(p)
    let best = null
    let gap = reach
    for (const n of p.notes) {
      if (n.t - t > reach) break
      if (n.state !== 'wait' || n.roll || (n.lane !== lane && !n.duel)) continue
      const d = Math.abs(n.t - t)
      if (d <= gap) { gap = d; best = n }
    }
    if (!best) {
      const roll = p.notes.find((n) => n.roll && n.state === 'wait' && t > n.t - 0.08 && t < n.t + n.len + 0.05)
      if (roll) {
        roll.hits = (roll.hits ?? 0) + 1
        p.score += 40
        gain(sim, p, 0.5)
        sim.emit('roll', { id: p.id, lane, exact, n: roll.hits, full: roll.hits >= roll.need, pitch: lanePitch(chart, roll.bar, lane) })
        return
      }
      // 亂按會拉低這個小節的評價
      const now = barOf(t)
      if (chart.bars[now] && !chart.bars[now].mash && (has(chart.bars[now].answerer, p.id) || !['intro', 'call'].includes(chart.bars[now].kind))) tally(p, now).pts -= 1
      sim.emit('stray', { id: p.id, lane, exact })
      return
    }
    const err = t - best.t
    if (best.duel) {
      best.state = 'done'
      best.err = Math.abs(err)
      sim.emit('duelHit', { id: p.id, lane, pitch: best.pitch, grade: score(p, best, err), err, exact })
      return
    }
    const grade = score(p, best, err)
    best.state = best.len ? 'hold' : 'done'
    best.grade = grade
    sim.emit('judge', { id: p.id, lane, grade, err, exact, big: best.big, echo: !!best.echo, pitch: best.pitch, len: best.len, combo: p.combo })
  }

  // 出題：對齊最近的八分音符，一小節後落到對手面前；踩得準就變成強化音符
  function write(p, lane, t, exact) {
    const grid = chart.step * 2
    const slot = Math.round(t / grid)
    const at = slot * grid
    const n = barOf(at)
    if (!chart.bars[n] || !has(chart.bars[n].writer, p.id)) return
    const charged = Math.abs(t - at) <= WINDOW.perfect
    if (put(p, lane, at, n, charged)) sim.emit('write', { id: p.id, lane, charged, exact, pitch: lanePitch(chart, n, lane), t: at + chart.bar })
    else sim.emit('stray', { id: p.id, lane, exact })
  }
  function put(p, lane, at, n, charged) {
    const foe = sim.players[1 - p.id]
    const mine = foe.notes.filter((o) => o.echo && o.bar === n + 1)
    const t = at + chart.bar
    if (mine.length >= RULES.maxWrite || mine.some((o) => o.lane === lane && Math.abs(o.t - t) < 0.01)) return false
    foe.notes.push({ t, bar: n + 1, step: Math.round((at - n * chart.bar) / chart.step), lane, len: 0, duel: false, echo: true, charged, born: sim.song, pitch: lanePitch(chart, n + 1, lane), state: 'wait' })
    foe.notes.sort((a, b) => a.t - b.t)
    return true
  }
  // 出題者按太少時自動補上，對手不會白等
  function autofill(p) {
    const info = chart.bars[sim.bar]
    if (!info || !has(info.writer, p.id)) return
    const inBar = sim.song - sim.bar * chart.bar
    const slot = Math.floor(inBar / (chart.step * 2))
    if (slot <= sim.fill[p.id]) return
    sim.fill[p.id] = slot
    const foe = sim.players[1 - p.id]
    const count = foe.notes.filter((o) => o.echo && o.bar === sim.bar + 1).length
    const left = chart.steps / 2 - slot
    if (left <= 3 && count < 5 - left) {
      const lane = Math.floor(sim.rnd() * LANES)
      if (put(p, lane, sim.bar * chart.bar + slot * chart.step * 2, sim.bar, false)) sim.emit('write', { id: p.id, lane, charged: false, auto: true })
    }
  }

  // ---- 力拼連打：兩道光束互推，先推到底或時間到時佔優的人獲勝 ----
  function pull(p, lane, exact) {
    sim.mash.tug += (p.id ? -1 : 1) / RULES.tug
    sim.mash.count[p.id] += 1
    sim.emit('mash', { id: p.id, lane, exact })
    if (Math.abs(sim.mash.tug) >= 1) endMash()
  }
  function endMash() {
    const { tug } = sim.mash
    sim.mash = null
    sim.mashed = true
    if (Math.abs(tug) < 0.04) { sim.emit('mashEnd', { winner: -1 }); sim.emit('clash'); return }
    const winner = tug > 0 ? 0 : 1
    sim.emit('mashEnd', { winner })
    gain(sim, sim.players[winner], 8)
    hurt(1 - winner, 5 + Math.min(1, Math.abs(tug)) * 6, 'mash', 0.8)
  }
  function mashing(n) {
    const info = chart.bars[n]
    if (info?.mash === 1 && !sim.mash && !sim.mashed && sim.song >= n * chart.bar + chart.beat * 1.5) {
      sim.mash = { tug: 0, count: [0, 0] }
      sim.emit('mashStart')
    } else if (sim.mash && info?.mash === 2 && sim.song >= (n + 1) * chart.bar - chart.beat) endMash()
  }

  // 每小節結算一次：這小節打得比較準的人出手
  function settle(n) {
    const info = chart.bars[n]
    const at = (n + 1) * chart.bar + chart.beat
    if (info.mash) return
    if (info.answerer === BOTH) {
      // 兩人都接招：只有一人全接下才由那個人反擊，都全接下就互拼
      const clean = sim.players.map((p) => { const b = tally(p, n); return b.count > 0 && !b.miss })
      if (clean[0] && clean[1]) {
        later(at - 0.2, () => sim.emit('windup', { by: 2, k: 0.3 }))
        later(at, () => { sim.emit('clash'); sim.players.forEach((p) => gain(sim, p, 5)) })
      } else if (clean[0] || clean[1]) {
        const id = clean[0] ? 0 : 1
        sim.emit('reflect', { id, flawless: false })
        strike(id, 6, at)
      }
      return
    }
    if (info.answerer >= 0) {
      const b = tally(sim.players[info.answerer], n)
      if (b.count && !b.miss) {
        const flawless = b.perfect === b.count
        sim.emit('reflect', { id: info.answerer, flawless })
        strike(info.answerer, flawless ? 8 : 5, at)
      }
      return
    }
    if (info.kind === 'intro' || info.kind === 'call') return
    const [a, b] = sim.players.map((p) => { const s = tally(p, n); return s.max ? Math.max(0, s.pts) / s.max : 0 })
    const diff = a - b
    if (Math.abs(diff) < 0.035) {
      if (a > 0.3) {
        later(at - 0.2, () => sim.emit('windup', { by: 2, k: 0.3 }))
        later(at, () => { sim.emit('clash'); sim.players.forEach((p) => gain(sim, p, 3)) })
      }
      return
    }
    const by = diff > 0 ? 0 : 1
    strike(by, (1.2 + Math.abs(diff) * 7) * (1 + Math.min(sim.players[by].combo, 60) / 150), at)
  }

  function duels() {
    const [a, b] = sim.players
    for (const n of a.notes) {
      if (!n.duel || n.judged || n.t > sim.song) continue
      const m = b.notes.find((o) => o.duel && o.t === n.t)
      if (n.state === 'wait' || m.state === 'wait') { if (sim.song - n.t <= WINDOW.good * WIDEST + late() + 0.02) continue }
      n.judged = true
      const ea = n.err ?? 9
      const eb = m.err ?? 9
      if (ea === 9 && eb === 9) continue
      const winner = Math.abs(ea - eb) < 0.003 ? -1 : ea < eb ? 0 : 1
      sim.emit('duel', { winner, final: n.final, ms: [ea, eb].map((v) => (v === 9 ? null : Math.round(v * 1000))) })
      if (winner < 0) { sim.emit('clash'); continue }
      sim.players[winner].stats.duels += 1
      gain(sim, sim.players[winner], 10)
      // 全曲最後一顆是決勝一擊，傷害加倍
      hurt(1 - winner, (Math.max(ea, eb) === 9 ? 8 : 5) * (n.final ? 2 : 1), n.final ? 'final' : 'duel', n.final ? 1 : 0.7)
    }
  }

  // 干擾技：遮蔽或擾亂對手的軌道；被干擾時若能量也滿，可以反彈回去
  function skill(p) {
    if (p.gauge < 100) { sim.emit('noSkill', { id: p.id }); return }
    p.gauge = 0
    const foe = sim.players[1 - p.id]
    const until = sim.song + RULES.jamBars * chart.bar
    const bounced = !!p.jam
    const kind = bounced ? p.jam.kind : Object.keys(JAMS)[Math.floor(sim.rnd() * 3)]
    p.jam = null
    foe.jam = { kind, from: sim.song, until }
    sim.emit('skill', { id: p.id, kind, bounced })
    hurt(foe.id, bounced ? 8 : 4, 'skill', 0.8)
  }

  sim.update = (inputs) => {
    if (sim.hold > 0) {
      const before = Math.ceil(sim.hold / 0.5)
      if (sim.hold === RULES.resume) sim.emit('resume', { n: before })
      sim.hold = Math.max(0, sim.hold - DT)
      const now = Math.ceil(sim.hold / 0.5)
      if (now !== before && now > 0) sim.emit('resume', { n: now })
      // 倒數時按住的長音不算放開
      return
    }
    sim.song += DT

    const beat = Math.floor(sim.song / chart.beat)
    if (beat !== sim.beat && beat >= 0) { sim.beat = beat; sim.emit('beat', { n: beat }) }
    const n = barOf(sim.song)
    if (n !== sim.bar && n >= 0 && n < chart.bars.length) {
      sim.bar = n
      sim.fill = [0, 0]
      const info = chart.bars[n]
      if (info.first) sim.emit('section', { kind: info.kind })
      if (info.kind === 'call') sim.emit('turn', { writer: info.writer, answerer: info.answerer })
      if (info.mash === 1) sim.emit('mashSoon')
      if (info.final) sim.emit('finalSoon')
    }
    sim.players.forEach(autofill)
    mashing(n)

    inputs.forEach((inp, i) => {
      const p = sim.players[i]
      for (let l = 0; l < LANES; l += 1) {
        p.down[l] = !!inp[`l${l}`]
        if (inp[`l${l}Press`] && sim.phase === 'fight') press(p, l, inp[`l${l}At`])
      }
      if (inp.skillPress && sim.phase === 'fight') skill(p)
      if (p.jam && sim.song > p.jam.until) { p.jam = null; sim.emit('jamEnd', { id: i }) }
    })

    for (const p of sim.players) {
      for (const o of p.notes) {
        if (o.t > sim.song) break
        if (o.roll) {
          if (o.state !== 'wait' || sim.song < o.t + o.len + 0.06 + late()) continue
          o.state = 'done'
          // 敲滿就是滿分，敲得多的人在這小節佔優
          const b = tally(p, o.bar)
          b.max += 4
          b.pts += Math.min(1, (o.hits ?? 0) / o.need) * 4
          sim.emit('rollEnd', { id: p.id, n: o.hits ?? 0, full: (o.hits ?? 0) >= o.need })
          continue
        }
        if (o.state === 'wait' && sim.song - o.t > WINDOW.good * windowOf(p) + late() + 0.017) drop(p, o)
        else if (o.state === 'hold') {
          const end = o.t + o.len
          if (sim.song >= end || (!p.down[o.lane] && end - sim.song < 0.12)) {
            o.state = 'done'
            const b = tally(p, o.bar)
            b.max += 2
            b.pts += 2
            p.score += 120
            gain(sim, p, 2)
            sim.emit('holdEnd', { id: p.id, lane: o.lane })
          } else if (!p.down[o.lane] && sim.song - o.t > 0.05) {
            o.state = 'done'
            tally(p, o.bar).max += 2
            p.combo = 0
            sim.emit('holdBreak', { id: p.id, lane: o.lane })
          }
        }
      }
    }
    duels()

    const due = barOf(sim.song - WINDOW.good * WIDEST - late() - 0.03) - 1
    if (due > sim.settled && due < chart.bars.length) { sim.settled = due; if (due >= 0) settle(due) }
    for (let i = 0; i < queue.length; i += 1) {
      if (queue[i].at > sim.song) continue
      const [job] = queue.splice(i, 1)
      i -= 1
      if (sim.phase === 'fight') job.fn()
    }

    if (sim.phase === 'fight' && sim.song > chart.total + chart.beat + 0.4) {
      const [a, b] = sim.players
      const d = Math.round(a.hp) - Math.round(b.hp) || a.score - b.score
      sim.finish(d > 0 ? 0 : d < 0 ? 1 : -1)
    }
  }
  return sim
}
