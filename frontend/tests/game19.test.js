import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { ARENAS, createSim, DT, RULES, kosOf } from '../src/games/game19/sim.js'
import { createBot } from '../src/games/game19/bot.js'
import { clip, SWING } from '../src/games/game19/render/clips.js'
import { createFeel, frameOf } from '../src/games/game19/render/pose.js'
import { createStepper, STEP } from '../src/shared/arcade/loop.js'

const none = () => ({ x: 0, down: false, downPress: false, jump: false, jumpPress: false, attackPress: false, power: false, powerPress: false })
const press = (o) => ({ ...none(), ...o })

function ready(opts) {
  const sim = createSim(opts)
  sim.ready = 0
  sim.itemIn = 1e9
  sim.step([none(), none()])
  sim.events.length = 0
  return sim
}
function run(sim, seconds, a = none(), b = none()) {
  const events = []
  for (let i = 0; i < Math.round(seconds / DT); i += 1) {
    sim.step([a, b])
    // 「按下」只維持一步
    a = { ...a, attackPress: false, powerPress: false, jumpPress: false, downPress: false }
    b = { ...b, attackPress: false, powerPress: false, jumpPress: false, downPress: false }
    events.push(...sim.events.splice(0))
  }
  return events
}
function faceOff(sim, gap = 1.3) {
  const [a, b] = sim.fighters
  a.x = -gap / 2
  b.x = gap / 2
  return [a, b]
}

test('60、120、144、240Hz 螢幕跑出相同的移動與跳躍', () => {
  const travel = (hz) => {
    const sim = ready()
    const f = sim.fighters[0]
    let first = true
    let top = 0
    const stepper = createStepper(STEP, () => {
      sim.step([press({ x: 1, jump: true, jumpPress: first }), none()])
      first = false
      top = Math.max(top, f.y)
    })
    for (let i = 0; i < hz * 0.6; i += 1) stepper.advance(1 / hz)
    return [f.x, top]
  }
  const base = travel(60)
  for (const hz of [120, 144, 240]) {
    const r = travel(hz)
    assert.ok(Math.abs(r[0] - base[0]) < 0.1, `${hz}Hz 位移 ${r[0]} / ${base[0]}`)
    assert.ok(Math.abs(r[1] - base[1]) < 0.05, `${hz}Hz 跳躍高度`)
  }
})

test('傷害越高，被同一招打得越遠', () => {
  const launch = (damage) => {
    const sim = ready()
    const [, b] = faceOff(sim)
    b.damage = damage
    run(sim, 0.7, press({ power: true, powerPress: true }))
    return run(sim, 0.4).find((e) => e.type === 'hit').speed
  }
  assert.ok(launch(120) > launch(0) * 1.5)
})

test('連按三下形成三連擊', () => {
  const sim = ready()
  faceOff(sim)
  const ev = []
  for (let i = 0; i < 6; i += 1) ev.push(...run(sim, 0.12, press({ attackPress: true })))
  const hits = ev.filter((e) => e.type === 'hit')
  assert.deepEqual(hits.slice(0, 3).map((e) => e.source), ['jab1', 'jab2', 'jab3'])
  assert.equal(hits[2].combo, 3)
})

test('準時防禦是完美格擋並讓對手暈眩，太早則只是一般防禦', () => {
  let sim = ready()
  let [a, b] = faceOff(sim)
  let ev = run(sim, 0.4, press({ attackPress: true }), press({ down: true, downPress: true }))
  assert.ok(ev.some((e) => e.type === 'parry'))
  assert.equal(b.damage, 0)
  assert.equal(a.state, 'dizzy')

  sim = ready()
  ;[a, b] = faceOff(sim)
  run(sim, 0.4, none(), press({ down: true, downPress: true }))
  ev = run(sim, 0.4, press({ attackPress: true }), press({ down: true }))
  assert.ok(ev.some((e) => e.type === 'guard') && !ev.some((e) => e.type === 'parry'))
})

test('同時出拳會拚招，雙方都不受傷', () => {
  const sim = ready()
  const [a, b] = faceOff(sim)
  const ev = run(sim, 0.3, press({ attackPress: true }), press({ attackPress: true }))
  assert.ok(ev.some((e) => e.type === 'clash'))
  assert.equal(a.damage + b.damage, 0)
})

test('炸彈會被打向對手並爆炸', () => {
  const sim = ready()
  const [a, b] = sim.fighters
  a.x = -4
  b.x = 2
  sim.bombs.push({ id: 1, x: -2.9, y: 0.6, px: 0, py: 0, vx: 0, vy: 0, r: 0.5, owner: -1, fuse: 9, hot: 0 })
  const ev = run(sim, 1, press({ attackPress: true }))
  assert.ok(ev.some((e) => e.type === 'bombHit'))
  assert.ok(ev.some((e) => e.type === 'hit' && e.id === 1 && e.source === 'bomb'))
  assert.equal(a.damage, 0)
})

test('掉出場外少一條命，三條用完就結束', () => {
  const sim = ready()
  for (let n = 0; n < RULES.stocks; n += 1) {
    sim.fighters[1].x = 17
    sim.fighters[1].lastHitBy = 0
    run(sim, 1.5)
  }
  assert.equal(sim.phase, 'over')
  assert.equal(sim.winner, 0)
  assert.equal(kosOf(sim, 0), 3)
})

test('時間到平手進入驟死戰', () => {
  const sim = ready()
  sim.left = 0.05
  const ev = run(sim, 0.2)
  assert.ok(ev.some((e) => e.type === 'sudden'))
  assert.equal(sim.phase, 'fight')
  assert.ok(sim.fighters.every((f) => f.damage >= 100 && f.stocks === 1))
})

test('從場外可用二段跳加空中重拳回到島上', () => {
  const sim = ready()
  const f = sim.fighters[0]
  Object.assign(f, { x: -11, y: -1.5, ground: null, vy: 0 })
  run(sim, 0.35, press({ x: 1, jump: true, jumpPress: true }))
  run(sim, 0.1, press({ x: 1, power: true, powerPress: true }))
  run(sim, 1.2, press({ x: 1 }))
  assert.ok(f.ground, `停在 ${f.x}, ${f.y}`)
  assert.equal(f.stats.falls, 0)
})

test('島邊：站在草皮上不會掉，踩空就會掉，過程沒有瞬移', () => {
  const sim = ready()
  const f = sim.fighters[1]
  f.x = 7.55
  run(sim, 0.5)
  assert.ok(f.ground, '草皮上應站得住')
  f.x = 7
  let last = f.x
  let fell = false
  for (let i = 0; i < 60; i += 1) {
    sim.step([none(), press({ x: 1 })])
    assert.ok(Math.abs(f.x - last) < 0.12, `瞬移 ${last} → ${f.x}`)
    last = f.x
    fell ||= !f.ground
  }
  assert.ok(fell)
})

test('掉到島邊會抓住邊緣，往內推爬回、按下放手', () => {
  for (const [input, up] of [[press({ x: -1 }), true], [press({ down: true, downPress: true }), false]]) {
    const sim = ready()
    const f = sim.fighters[1]
    Object.assign(f, { x: 7.9, y: -0.3, ground: null })
    run(sim, 0.4)
    assert.equal(f.state, 'hang')
    run(sim, 0.5, none(), input)
    assert.equal(!!f.ground, up)
  }
})

test('掉出場外後站在雲朵上登場，按方向才下來，能量保留', () => {
  const sim = ready()
  const f = sim.fighters[1]
  f.gauge = 60
  f.y = -10
  f.ground = null
  const ev = run(sim, 1.9)
  assert.ok(ev.find((e) => e.type === 'ko').fell)
  assert.equal(f.state, 'perch')
  assert.equal(f.gauge, 60)
  run(sim, 1, none(), press({ x: -1 }))
  assert.notEqual(f.state, 'perch')
})

test('傷害會累積能量，沒集滿不能放必殺技', () => {
  const sim = ready()
  const [a, b] = faceOff(sim)
  run(sim, 0.4, press({ attackPress: true }))
  assert.ok(a.gauge > 0 && b.gauge > 0)
  const ev = run(sim, 0.4, press({ attackPress: true, powerPress: true }))
  assert.ok(!ev.some((e) => e.type === 'super'))
})

test('兩位玩家的必殺技傷害相同，落空時沒有傷害', () => {
  const dealt = [0, 1].map((id) => {
    const sim = ready()
    const pair = faceOff(sim, 3)
    pair[id].gauge = 100
    const go = press({ attackPress: true, powerPress: true })
    const ev = run(sim, 3, id === 0 ? go : none(), id === 1 ? go : none())
    assert.ok(ev.some((e) => e.type === 'hit' && e.source === 'super'), `玩家 ${id + 1} 必殺技應命中`)
    assert.equal(pair[id].stats.supers, 1)
    return ev.filter((e) => e.type === 'superTick').length * 1.6 + 12
  })
  assert.ok(Math.abs(dealt[0] - dealt[1]) <= 3.3, `${dealt}`)
  const sim = ready()
  const [a, b] = faceOff(sim, 3)
  a.gauge = 100
  a.facing = -1
  run(sim, 2.5, press({ attackPress: true, powerPress: true }))
  assert.equal(b.damage, 0)
})

test('必殺技可用完美格擋化解', () => {
  const sim = ready()
  const [a, b] = faceOff(sim, 3)
  a.gauge = 100
  // 前 0.02 秒觸發，再等演出與前搖結束才防禦
  const ev = run(sim, 0.02, press({ attackPress: true, powerPress: true }))
  while (!(a.state === 'super' && a.t > 0.12)) ev.push(...run(sim, 1 / 120))
  ev.push(...run(sim, 0.5, none(), press({ down: true, downPress: true })))
  assert.ok(ev.some((e) => e.type === 'parry'))
  assert.equal(b.damage, 0)
  assert.equal(a.state, 'dizzy')
})

test('判定：貼身打得到、超出拳頭打不到、背後打不到', () => {
  const lands = (gap, facing = 1) => {
    const sim = ready()
    const [a] = faceOff(sim, gap)
    a.facing = facing
    // 只看單發：對手不動
    return run(sim, 0.25, press({ attackPress: true })).some((e) => e.type === 'hit')
  }
  assert.ok(lands(0.5))
  assert.ok(lands(1.6))
  assert.ok(!lands(2.6))
  assert.ok(!lands(1.3, -1))
})

test('上勾拳與地面衝擊波', () => {
  let sim = ready()
  let [, b] = faceOff(sim, 1.2)
  let ev = run(sim, 0.35, press({ attackPress: true, down: true }))
  assert.ok(ev.some((e) => e.type === 'hit' && e.source === 'upper'))
  assert.ok(b.vy > 5 && Math.abs(b.vx) < 3)
  sim = ready()
  faceOff(sim, 4)
  ev = run(sim, 0.8, press({ powerPress: true, down: true }))
  assert.ok(ev.some((e) => e.type === 'hit' && e.source === 'wave'))
})

const tap = (sim, x, id = 0) => {
  const go = (o) => (id === 0 ? [press(o), none()] : [none(), press(o)])
  return [...run(sim, 0.05, ...go({ x })), ...run(sim, 0.05), ...run(sim, 0.05, ...go({ x }))]
}

test('點兩下方向在地上衝刺，按住或慢慢點不會', () => {
  let sim = ready()
  assert.ok(tap(sim, 1).some((e) => e.type === 'dash' && !e.air))
  sim = ready()
  assert.ok(!run(sim, 0.6, press({ x: 1 })).some((e) => e.type === 'dash'))
  sim = ready()
  const ev = [...run(sim, 0.05, press({ x: 1 })), ...run(sim, 0.4), ...run(sim, 0.05, press({ x: 1 }))]
  assert.ok(!ev.some((e) => e.type === 'dash'))
})

test('地上衝刺會在島邊停住', () => {
  const sim = ready()
  const f = sim.fighters[0]
  f.x = 6.2
  tap(sim, 1)
  run(sim, 0.4)
  assert.ok(f.ground && f.x > 7)
})

test('衝刺中攻擊是衝刺斬', () => {
  const sim = ready()
  faceOff(sim, 3.4)
  tap(sim, 1)
  assert.ok(run(sim, 0.4, press({ x: 1, attackPress: true })).some((e) => e.type === 'hit' && e.source === 'dashHit'))
})

test('空中閃避途中打不到，落地前只能用一次', () => {
  const sim = ready()
  const f = sim.fighters[0]
  Object.assign(f, { x: 0, y: 6, ground: null, jumps: 0 })
  assert.ok(tap(sim, 1).some((e) => e.type === 'dash' && e.air))
  assert.ok(f.safe > 0)
  run(sim, 0.35)
  assert.ok(!f.ground)
  assert.ok(!tap(sim, -1).some((e) => e.type === 'dash'))
})

test('抓人能破防禦，方向決定丟去哪裡', () => {
  const grab = (hold) => {
    const sim = ready({ arena: 0 })
    const [, b] = faceOff(sim)
    const guard = press({ down: true, downPress: true })
    const ev = run(sim, 0.2, press({ attackPress: true, powerPress: true }), guard)
    ev.push(...run(sim, 0.45, press(hold), press({ down: true })))
    assert.ok(ev.some((e) => e.type === 'throw'), JSON.stringify(hold))
    return b
  }
  assert.ok(grab({ x: 1 }).vx > 4)
  assert.ok(grab({ x: -1 }).vx < -4)
  const up = grab({ jump: true })
  assert.ok(up.vy > 5 && Math.abs(up.vx) < 3)
})

test('被抓的瞬間按攻擊可以掙脫，暈眩時不行；抓空有破綻', () => {
  const go = (dizzy) => {
    const sim = ready()
    const [a, b] = faceOff(sim)
    if (dizzy) Object.assign(b, { state: 'dizzy', t: 0, stun: 2 })
    const ev = []
    ev.push(...run(sim, 0.01, press({ attackPress: true, powerPress: true })))
    while (a.state !== 'throw') ev.push(...run(sim, DT))
    ev.push(...run(sim, 0.7, none(), press({ attackPress: true })))
    return ev
  }
  assert.ok(go(false).some((e) => e.type === 'throwBreak'))
  assert.ok(go(true).some((e) => e.type === 'throw'))
  const sim = ready()
  faceOff(sim, 4)
  run(sim, 0.2, press({ attackPress: true, powerPress: true }))
  assert.equal(sim.fighters[0].state, 'attack')
})

test('能量滿時同時按仍是必殺技', () => {
  const sim = ready()
  const [a] = faceOff(sim)
  a.gauge = 100
  assert.ok(run(sim, 0.1, press({ attackPress: true, powerPress: true })).some((e) => e.type === 'super'))
})

test('致命一擊：預告之後真的會飛出場', () => {
  let s = 3
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647
  let told = 0
  let right = 0
  for (let i = 0; i < 40; i += 1) {
    const sim = createSim({ seed: i })
    const bots = [createBot(0, { rnd }), createBot(1, { rnd })]
    const at = [null, null]
    while (sim.phase !== 'over') {
      sim.step([bots[0](sim), bots[1](sim)])
      for (const e of sim.events.splice(0)) {
        if (e.type === 'fatal') { told += 1; at[e.id] = sim.time }
        if (e.type === 'ko' && at[e.id] !== null) { if (sim.time - at[e.id] < 1) right += 1; at[e.id] = null }
      }
    }
  }
  assert.ok(told > 40 && right / told > 0.9, `${right} / ${told}`)
})

test('三種戰場：平台不會重疊，也都跳得上去', () => {
  ARENAS.forEach((a, arena) => {
    const sim = ready({ arena })
    for (let i = 0; i < 120 * 30; i += 1) {
      sim.step([none(), none()])
      const p = sim.platforms.slice(1)
      p.forEach((q, j) => p.slice(j + 1).forEach((r) => {
        assert.ok(Math.abs(q.x - r.x) > q.half + r.half - 0.2 || Math.abs(q.y - r.y) > 1.6, `${a.name} 平台重疊`)
      }))
      // 二段跳可以上升 5.3 公尺
      for (const q of p) assert.ok(q.y - 5 < Math.max(0, ...p.filter((r) => r !== q && r.y < q.y).map((r) => r.y)))
    }
  })
})

test('100 場電腦對戰都能正常結束，勝率沒有偏向任何一方', () => {
  let s = 7
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647
  const wins = [0, 0, 0]
  for (let i = 0; i < 100; i += 1) {
    const sim = createSim({ seed: i + 1 })
    const bots = [createBot(0, { rnd }), createBot(1, { rnd })]
    let n = 0
    while (sim.phase !== 'over') {
      sim.step([bots[0](sim), bots[1](sim)])
      sim.events.length = 0
      for (const f of sim.fighters) assert.ok(Number.isFinite(f.x + f.y + f.vx + f.vy))
      assert.ok((n += 1) < 120 * 300, '對戰超過 300 秒')
    }
    wins[sim.winner + 1] += 1
  }
  assert.ok(wins[1] > 32 && wins[2] > 32, `勝場 ${wins}`)
})

test('搖桿在臨界值附近抖動不會變成連點衝刺', () => {
  const sim = ready()
  const ev = []
  for (let i = 0; i < 60; i += 1) ev.push(...run(sim, DT * 3, press({ x: i % 2 ? 0.45 : 0.55 })))
  assert.ok(!ev.some((e) => e.type === 'dash'))
})

const atlas = [1, 2].map((n) => JSON.parse(readFileSync(new URL(`../src/games/game19/render/p${n}.json`, import.meta.url))).anims)

test('電腦對戰的每一刻都對得到圖集裡的格子', () => {
  const seen = [new Set(), new Set()]
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    let s = seed
    const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
    const sim = createSim({ seed })
    const bots = [createBot(0, { rnd, level: 0.8 }), createBot(1, { rnd, level: 0.8 })]
    const feels = [createFeel(), createFeel()]
    for (let i = 0; i < 90 / DT && sim.phase !== 'over'; i += 1) {
      if (i % 1200 === 0) for (const f of sim.fighters) f.gauge = 100
      sim.step(bots.map((b) => b(sim)))
      for (const e of sim.events.splice(0)) if (['land', 'flip', 'parry'].includes(e.type)) feels[e.id][e.type] = 0; else if (e.type === 'jump' && e.air) feels[e.id].flip = 0; else if (e.type === 'guard') feels[e.id].block = 0
      for (const f of sim.fighters) {
        if (f.out || f.respawn > 0) continue
        feels[f.id].step(f, DT)
        const [name, k] = frameOf(f, sim.time, feels[f.id], { cine: sim.cine > 0 && sim.cineId === f.id })
        assert.ok(atlas[f.id][name], `沒有動作 ${name}（${f.state} ${f.move}）`)
        assert.ok(Number.isInteger(k), `${name} 第 ${k} 格`)
        // 一次性動作不可以超出格數而繞回開頭
        if (!LOOPS.has(name)) assert.ok(k >= 0 && k < atlas[f.id][name].length, `${name} 第 ${k} 格`)
        seen[f.id].add(name)
      }
    }
  }
  // 兩位合起來要播過大部分動作，免得對格寫好了卻永遠走不到
  for (const n of ['idle', 'run', 'runIn', 'turn', 'jump', 'apex', 'fall', 'flip', 'land', 'jab1', 'jab2', 'smash', 'dashHit', 'hurt', 'fly', 'down', 'dash', 'cast', 'beam', 'rush', 'lift', 'toss']) assert.ok(seen[0].has(n) || seen[1].has(n), `沒有播到 ${n}`)
})
const LOOPS = new Set(['idle', 'run', 'fall', 'roll', 'teeter', 'charge', 'guard', 'fly', 'caught', 'hang', 'dizzy', 'dash', 'cast', 'beam', 'win'])

test('三段連擊直接接招，每招都播到伸到最長的那一格', () => {
  const sim = ready()
  const [a] = faceOff(sim, 6)
  const feel = createFeel()
  const shown = []
  for (let i = 0; i < 130; i += 1) {
    sim.step([press({ attackPress: i % 8 === 0 }), none()])
    feel.step(a, DT)
    const f = frameOf(a, sim.time, feel).join()
    if (f !== shown.at(-1)) shown.push(f)
  }
  const at = (f) => { assert.ok(shown.includes(f), `缺 ${f}：${shown.join(' ')}`); return shown.indexOf(f) }
  assert.ok(at('jab1,3') < at('link,0') && at('link,1') < at('jab2,3') && at('jab2,3') < at('link,2') && at('link,3') < at('jab3,4'))
  assert.ok(!shown.slice(at('jab1,0'), at('jab3,4')).some((f) => f.startsWith('idle')))
})

test('跑步放開會煞車，反方向推會先轉身', () => {
  const sim = ready()
  const a = sim.fighters[0]
  const feel = createFeel()
  const show = (seconds, x) => { const o = new Set(); for (let i = 0; i < seconds / DT; i += 1) { sim.step([press({ x }), none()]); feel.step(a, DT); o.add(frameOf(a, sim.time, feel)[0]) } return [...o] }
  a.x = a.px = -6
  assert.deepEqual(show(0.4, 1), ['idle', 'runIn', 'run'])
  assert.deepEqual(show(0.4, -1), ['turn', 'runIn', 'run'])
  assert.deepEqual(show(0.5, 0), ['skid', 'idle'])
})

test('共用圖集的其他遊戲要用的動作與格數都在', () => {
  for (const id of [0, 1]) {
    for (const n of Object.keys(SWING)) assert.equal(atlas[id][n].length, SWING[n][0] + 2 + SWING[n][1], n)
    for (const n of ['jab1', 'jab3', 'upper', 'smash', 'hurt', 'gut', 'guard', 'fly', 'down', 'flip', 'land', 'stand', 'win', 'dizzy', 'caught', 'charge', 'run', id ? 'cast' : 'rush', id ? 'beam' : 'dash']) {
      for (let t = 0; t < 0.6; t += 0.01) { const [name, k] = clip(n, t, 0.6, 0.1); assert.ok(atlas[id][name] && Number.isInteger(k), n); if (!LOOPS.has(name)) assert.ok(k < Math.max(atlas[id][name].length, name === 'rush' ? 99 : 0), `${name} ${k}`) }
    }
  }
})
