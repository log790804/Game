import test from 'node:test'
import assert from 'node:assert/strict'
import { createSim, RULES } from '../src/games/game06/sim.js'
import { arrange, buildChart, SONGS } from '../src/games/game06/chart.js'
import { GROOVES } from '../src/games/game06/music.js'
import { INSTRUMENT_NAMES, renderRoom, renderTone } from '../src/games/game06/sampler.js'
import { createRhythmInput } from '../src/games/game06/input.js'
import { createBot } from '../src/games/game06/bot.js'
import { createStepper, STEP } from '../src/shared/arcade/loop.js'

function ready(seed = 1, choice = {}) {
  const sim = createSim({ seed })
  sim.choose(choice)
  sim.ready = 0
  sim.step([{}, {}])
  sim.events.length = 0
  return sim
}
// 依 decide(sim) 的輸入推進到指定樂曲時間，回傳期間所有事件
function until(sim, t, decide = () => [{}, {}]) {
  const events = []
  while (sim.song < t && sim.phase === 'fight') {
    sim.step(decide(sim))
    events.push(...sim.events.splice(0))
  }
  return events
}
// 完全準確的玩家；late 為固定誤差
const ace = (id, late = 0) => {
  const seen = new Set()
  return (sim) => {
    const o = {}
    for (const n of sim.players[id].notes) {
      if (n.t > sim.song + 0.1) break
      if (n.state === 'hold') o[`l${n.lane}`] = true
      if (n.state === 'wait' && !seen.has(n) && sim.song + STEP >= n.t + late) { seen.add(n); const l = n.duel ? 0 : n.lane; o[`l${l}`] = o[`l${l}Press`] = true }
    }
    return o
  }
}
const play = (seed, a, b) => {
  const sim = ready(seed)
  const events = until(sim, 1e9, (s) => [a(s), b(s)])
  return { sim, events }
}
const idle = () => ({})

test('每首曲子都會出現，譜面可以打得到', () => {
  const names = new Set()
  for (let seed = 1; seed <= 160; seed += 1) {
    const c = buildChart(seed)
    names.add(c.song.name)
    for (const n of c.notes) {
      const near = c.notes.filter((o) => o !== n && o.t >= n.t && o.t < n.t + 0.12)
      assert.ok(near.length <= 1, '同一瞬間最多兩個音符')
      const same = c.notes.find((o) => o !== n && o.lane === n.lane && o.t > n.t)
      if (same) assert.ok(same.t - (n.t + n.len) > 0.19, `同一軌間隔過短 ${seed}`)
    }
  }
  assert.equal(names.size, SONGS.length)
})

test('30、60、144、240Hz 螢幕的樂曲進度相同', () => {
  const at = (hz) => {
    const sim = ready()
    const s = createStepper(STEP, () => sim.step([{}, {}]))
    for (let i = 0; i < hz * 5; i += 1) s.advance(1 / hz)
    return sim.song
  }
  const base = at(60)
  for (const hz of [30, 144, 240]) assert.ok(Math.abs(at(hz) - base) < STEP * 1.5, `${hz}Hz`)
})

test('用按下的確切時間判定，低幀率也能打出完美', () => {
  const sim = ready()
  const n = sim.players[0].notes[0]
  until(sim, n.t - 0.06)
  const lead = n.t - (sim.song + STEP)
  sim.step([{ [`l${n.lane}Press`]: true, [`l${n.lane}At`]: Math.min(0.05, lead) }, {}])
  assert.equal(sim.events.find((e) => e.type === 'judge').grade, 'perfect')
})

test('準的人每小節出手，對方扣血', () => {
  const { sim, events } = play(3, ace(0), ace(1, 0.07))
  assert.equal(sim.winner, 0)
  assert.ok(events.some((e) => e.type === 'hit' && e.kind === 'strike' && e.id === 1))
  assert.ok(events.filter((e) => e.type === 'duel').every((e) => e.winner === 0))
})

test('一直亂按贏不過普通玩家', () => {
  let k = 0
  const mash = () => { k += 1; const o = {}; for (let l = 0; l < 4; l += 1) o[`l${l}Press`] = k % 10 === 0; return o }
  assert.equal(play(4, mash, ace(1, 0.07)).sim.winner, 1)
})

test('出題的音符一小節後落到對手軌道，漏接會受傷', () => {
  const sim = ready(2)
  const { bar, step, bars } = sim.chart
  const w = bars.findIndex((b) => b.writer === 0)
  // 先讓兩人都打準，活到出題段落
  const a = ace(0)
  const b = ace(1)
  until(sim, w * bar + step * 4 - STEP, (s) => [a(s), b(s)])
  sim.step([{ l2Press: true }, {}])
  const echo = sim.players[1].notes.find((n) => n.echo)
  assert.ok(Math.abs(echo.t - (w * bar + step * 4 + bar)) < 1e-6)
  assert.equal(echo.lane, 2)
  assert.ok(echo.charged)
  const hp = sim.players[1].hp
  const events = until(sim, echo.t + 0.3, (s) => [a(s), {}])
  assert.ok(events.some((e) => e.type === 'hit' && e.kind === 'echo'))
  assert.ok(sim.players[1].hp < hp)
})

test('出題者不按時會自動補題', () => {
  const sim = ready(2)
  const w = sim.chart.bars.findIndex((b) => b.writer === 0)
  const [a, b] = [ace(0), ace(1)]
  until(sim, (w + 1) * sim.chart.bar, (s) => [a(s), b(s)])
  assert.ok(sim.players[1].notes.filter((n) => n.echo).length >= 2)
})

test('干擾技需要滿能量，被干擾時可以反彈', () => {
  const sim = ready()
  until(sim, 1)
  sim.step([{ skillPress: true }, {}])
  assert.equal(sim.players[1].jam, null)
  sim.players.forEach((p) => { p.gauge = 100 })
  sim.step([{ skillPress: true }, {}])
  const { kind } = sim.players[1].jam
  sim.players[1].gauge = 100
  sim.step([{}, { skillPress: true }])
  assert.equal(sim.players[1].jam, null)
  assert.equal(sim.players[0].jam.kind, kind)
})

test('暫停後倒數期間樂曲不前進，也不會漏接', () => {
  const sim = ready()
  const n = sim.players[0].notes[0]
  until(sim, n.t - 0.05)
  const at = sim.song
  sim.pauseSong()
  const count = []
  for (let i = 0; i < Math.ceil(RULES.resume / STEP) + 1 && (i === 0 || sim.hold > 0); i += 1) { sim.step([{}, {}]); count.push(...sim.events.splice(0)) }
  assert.equal(sim.song, at)
  assert.deepEqual(count.map((e) => e.n), [3, 2, 1])
  sim.step([{}, {}])
  assert.ok(sim.song > at)
})

test('長按中途放開會中斷連擊', () => {
  let seed = 1
  while (!buildChart(seed).notes.some((n) => n.len && !n.roll)) seed += 1
  const sim = ready(seed)
  const n = sim.players[0].notes.find((o) => o.len && !o.roll)
  const [a, b] = [ace(0), ace(1)]
  until(sim, n.t + 0.1, (s) => [a(s), b(s)])
  assert.equal(n.state, 'hold')
  const events = until(sim, n.t + 0.2, (s) => [{}, b(s)])
  assert.ok(events.some((e) => e.type === 'holdBreak' && e.id === 0))
})

test('兩個電腦能打完整場，強的勝率明顯較高', () => {
  let wins = 0
  let kos = 0
  const N = 40
  for (let s = 1; s <= N; s += 1) {
    const { sim } = play(s, createBot(0, { level: 0.85, seed: s }), createBot(1, { level: 0.5, seed: s }))
    assert.equal(sim.phase, 'over')
    if (sim.winner === 0) wins += 1
    if (sim.song < sim.chart.total) kos += 1
  }
  let even = 0
  let short = 0
  for (let s = 1; s <= N; s += 1) {
    const { sim } = play(s, createBot(0, { level: 0.7, seed: s }), createBot(1, { level: 0.7, seed: s + 99 }))
    if (sim.winner === 0) even += 1
    if (sim.song < sim.chart.total) short += 1
  }
  console.log({ wins, kos, even, short, N })
  assert.ok(wins >= N * 0.85)
  assert.ok(even > N * 0.2 && even < N * 0.8)
})

test('兩邊都不按不會出錯，平手收場', () => {
  const { sim } = play(5, idle, idle)
  assert.equal(sim.phase, 'over')
})

test('開場各選各的：同一首歌，難度可以不同', () => {
  const sim = createSim({ seed: 3 })
  const tap = (i, l) => { const a = [{}, {}]; a[i][`l${l}Press`] = true; sim.step(a) }
  tap(0, 1); tap(0, 2); tap(1, 1); tap(1, 2)
  // 難度預設停在標準：玩家 1 往上到輕鬆，玩家 2 往下到狂熱
  tap(0, 0); tap(0, 2); tap(1, 1); tap(1, 2)
  while (sim.phase === 'pick') sim.step([{}, {}])
  assert.equal(sim.phase, 'ready')
  assert.equal(sim.chart.song.name, SONGS[1].name)
  assert.deepEqual(sim.players.map((p) => p.level), [0, 2])
  assert.ok(sim.players[0].notes.length < sim.players[1].notes.length)
  assert.equal(sim.players[0].notes.filter((n) => n.duel).length, sim.players[1].notes.filter((n) => n.duel).length)
})

test('沒人選歌時，時間到會自動開始', () => {
  const sim = createSim({ seed: 3 })
  for (let i = 0; i < (RULES.pick + 2) / STEP; i += 1) sim.step([{}, {}])
  assert.notEqual(sim.phase, 'pick')
})

test('三種難度的譜面都打得到', () => {
  for (let seed = 1; seed <= SONGS.length * 3; seed += 1) {
    const c = buildChart(seed, seed % SONGS.length)
    for (const level of [0, 1, 2]) {
      const list = arrange(c, level, seed)
      for (const n of list) {
        const next = list.find((o) => o !== n && o.lane === n.lane && o.t > n.t)
        if (next) assert.ok(next.t - (n.t + n.len) > 0.19, `難度 ${level} 同一軌間隔過短`)
        assert.ok(list.filter((o) => Math.abs(o.t - n.t) < 0.01).length <= 2)
      }
    }
  }
})

test('力拼連打：按得快的人推倒對手', () => {
  const sim = ready(2)
  const [a, b] = [ace(0), ace(1)]
  const w = sim.chart.bars.findIndex((x) => x.mash === 1)
  let k = 0
  const events = until(sim, (w + 2) * sim.chart.bar, (s) => {
    if (!s.mash) return [a(s), b(s)]
    k += 1
    return [{ l0Press: k % 12 === 0 }, { l1Press: k % 17 === 0 }]
  })
  assert.equal(events.find((e) => e.type === 'mashEnd').winner, 0)
  assert.ok(events.some((e) => e.type === 'hit' && e.kind === 'mash' && e.id === 1))
})

test('校正延遲後，穩定晚按的人也能打出完美且不會先被判漏接', () => {
  const sim = ready()
  sim.lag = 0.08
  const n = sim.players[0].notes[0]
  const events = until(sim, n.t + 0.15)
  assert.ok(!events.some((e) => e.type === 'miss'))
  // 實際按下的時刻比音符晚 80 毫秒，但到現在才送達
  sim.step([{ [`l${n.lane}Press`]: true, [`l${n.lane}At`]: n.t + 0.08 - sim.song - STEP }, {}])
  assert.equal(sim.events.find((e) => e.type === 'judge').grade, 'perfect')
})

test('讓分有效：新手選輕鬆，對上選狂熱的高手仍有機會贏', () => {
  let wins = 0
  for (let s = 1; s <= 30; s += 1) {
    const sim = ready(s, { levels: [0, 2] })
    const [a, b] = [createBot(0, { level: 0.5, seed: s }), createBot(1, { level: 0.8, seed: s + 50 })]
    until(sim, 1e9, (x) => [a(x), b(x)])
    if (sim.winner === 0) wins += 1
  }
  console.log({ easyWins: wins })
  assert.ok(wins >= 3 && wins <= 27)
})

test('古典曲的音符落在原曲旋律上，三拍子的小節長度正確', () => {
  SONGS.forEach((song, i) => {
    const c = buildChart(5, i)
    assert.ok(c.total > 50 && c.total < 100, `${song.name} 長度 ${c.total}`)
    assert.ok(Math.abs(c.bar - (60 / song.bpm) * (song.beats ?? 4)) < 1e-9)
    if (!song.verse) return
    const hits = c.notes.filter((n) => !n.roll && !n.duel)
    const on = hits.filter((n) => c.tune.get(n.bar * c.steps + n.step)?.midi - 12 === n.pitch)
    assert.ok(on.length / hits.length > 0.65, `${song.name} ${on.length}/${hits.length}`)
  })
})

test('連打音符：敲越多下越好，不敲也不算漏接', () => {
  const sim = ready(2, { song: 2 })
  const roll = sim.players[0].notes.find((n) => n.roll)
  sim.players.forEach((p) => { p.notes = p.notes.filter((n) => n.roll) })
  let k = 0
  const events = until(sim, roll.t + roll.len + 0.2, (s) => {
    k += 1
    return [s.song > roll.t && k % 12 === 0 ? { l1Press: true } : {}, {}]
  })
  const end = events.filter((e) => e.type === 'rollEnd')
  assert.ok(end[0].n >= roll.need && end[0].full, `${end[0].n}/${roll.need}`)
  assert.equal(end[1].n, 0)
  assert.ok(!events.some((e) => e.type === 'miss' && !e.echo))
})

test('主旋律從第一段到最後都沒有斷，出題段落也有伴奏旋律', () => {
  SONGS.forEach((song, i) => {
    const c = buildChart(5, i)
    c.bars.forEach((b, k) => {
      if (b.kind === 'intro') return
      // 長音可以跨小節，所以連續兩小節都沒有新的音才算斷掉
      const has = [...c.tune.keys()].some((s) => s >= k * c.steps && s < (k + 2) * c.steps)
      assert.ok(has, `${song.name} 第 ${k + 1} 小節沒有旋律`)
    })
  })
})

test('每首歌都有配器與節奏型，樂器音合成正常', () => {
  for (const song of SONGS) {
    assert.ok(GROOVES[song.groove], `${song.name} ${song.groove}`)
    for (const line of Object.values(GROOVES[song.groove])) assert.equal(line.length, (song.beats ?? 4) * 4, song.groove)
    for (const name of [song.lead, song.top, ...song.comp.map((c) => c[1])]) assert.ok(INSTRUMENT_NAMES.includes(name), `${song.name} ${name}`)
  }
  for (const name of INSTRUMENT_NAMES) {
    for (const chan of renderTone(name, 60)) {
      const peak = chan.reduce((m, v) => Math.max(m, Math.abs(v)), 0)
      assert.ok(peak > 0.05 && peak < 4, `${name} ${peak}`)
    }
  }
  // 殘響必須用裝置的取樣率，否則瀏覽器會拒絕
  assert.equal(renderRoom(48000)[0].length, 72000)
})

test('曲名不重複，狂熱譜面同一軌不會太擠', () => {
  assert.equal(new Set(SONGS.map((s) => s.name)).size, SONGS.length)
  SONGS.forEach((song, i) => {
    const notes = arrange(buildChart(5, i), 2, 5)
    for (let lane = 0; lane < 4; lane += 1) {
      const line = notes.filter((n) => n.lane === lane && !n.duel)
      line.forEach((n, k) => k && assert.ok(n.t - line[k - 1].t - line[k - 1].len > 0.09 && n.t - line[k - 1].t > 0.19, `${song.name} ${n.t}`))
    }
  })
})

test('選單能用 W 與方向鍵上下移動，單人雙人都可以', () => {
  const saved = [globalThis.window, globalThis.document]
  const open = (solo, lanes) => {
    const on = []
    globalThis.window = { addEventListener: (t, f) => t === 'keydown' && on.push(f), removeEventListener() {} }
    globalThis.document = { addEventListener() {}, removeEventListener() {} }
    const input = createRhythmInput(lanes, { solo: () => solo })
    const sim = createSim({ seed: 3 })
    sim.step([{}, {}])
    return { sim, press: (code) => { on.forEach((f) => f({ code, timeStamp: 0, preventDefault() {} })); sim.step(input.read()) } }
  }
  try {
    const lane = (a, b, c, d) => ({ l0: a, l1: b, l2: c, l3: d })
    const solo = open(true, [{ ...lane(['KeyA', 'ArrowLeft'], ['KeyS', 'ArrowDown'], ['KeyD', 'ArrowUp'], ['KeyF', 'ArrowRight']), skill: ['Space'] }, {}])
    const { pick } = solo.sim
    solo.press('KeyW'); assert.equal(pick.cur[0], SONGS.length - 1)
    solo.press('ArrowUp'); assert.equal(pick.cur[0], SONGS.length - 2)
    solo.press('KeyS'); solo.press('ArrowDown'); assert.equal(pick.cur[0], 0)
    solo.press('Space'); assert.equal(pick.step[0], 1)
    solo.press('KeyW'); assert.equal(pick.level[0], 0)
    solo.press('KeyD'); assert.equal(pick.step[0], 2)

    const duo = open(false, [{ ...lane(['KeyA'], ['KeyS'], ['KeyD'], ['KeyF']), skill: ['KeyW', 'KeyE'] }, { ...lane(['KeyJ'], ['KeyK'], ['KeyL'], ['Semicolon']), skill: ['KeyI', 'KeyO'] }])
    duo.press('KeyW'); duo.press('KeyI'); duo.press('ArrowUp')
    assert.deepEqual(duo.sim.pick.cur, [SONGS.length - 1, SONGS.length - 2])
  } finally { [globalThis.window, globalThis.document] = saved }
})
