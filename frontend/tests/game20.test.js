import test from 'node:test'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { createSim, DT, RULES } from '../src/games/game20/sim.js'
import { createBot } from '../src/games/game20/bot.js'
import { FIGHTER_IDS } from '../src/games/game20/moves.js'
import { frameOf } from '../src/games/game20/render/fighter.js'
import { createStepper, STEP } from '../src/shared/arcade/loop.js'
import { createRandom } from '../src/shared/arcade/core.js'

const F = { attackPress: true }
const G = { powerPress: true }

function ready({ gap = 90, ...opts } = {}) {
  const sim = createSim({ items: false, ...opts })
  while (sim.phase === 'ready') sim.step([{}, {}])
  sim.events.length = 0
  const [a, b] = sim.fighters
  a.x = -gap / 2
  b.x = gap / 2
  return { sim, a, b }
}
// script：{ 秒數: 輸入 }，只送出一步；hold 為整段都按住的輸入
function run(sim, seconds, p1 = {}, p2 = {}, hold = [{}, {}]) {
  const events = []
  const at = (s) => Object.fromEntries(Object.entries(s).map(([t, v]) => [Math.round(t / DT), v]))
  const [s1, s2] = [at(p1), at(p2)]
  for (let i = 0; i < Math.round(seconds / DT); i += 1) {
    sim.step([{ ...hold[0], ...s1[i] }, { ...hold[1], ...s2[i] }])
    events.push(...sim.events.splice(0))
  }
  return events
}
const types = (ev) => ev.map((e) => e.type)

test('60、120、144、240Hz 螢幕跑出相同的移動、跳躍與傷害', () => {
  const result = (hz) => {
    const { sim, a, b } = ready({ gap: 300 })
    let n = 0
    const stepper = createStepper(STEP, () => {
      if (n >= 240) return
      sim.step([{ x: 1, jumpPress: n === 60, powerPress: n === 100 }, {}])
      n += 1
    })
    for (let i = 0; i < hz * 2.2; i += 1) stepper.advance(1 / hz)
    assert.equal(n, 240)
    return [a.x, a.y, b.x, b.hp]
  }
  const base = result(120)
  assert.ok(base[3] < 100, '這段操作應該打得到人')
  for (const hz of [60, 144, 240]) assert.deepEqual(result(hz), base)
})

test('拳拳拳是三連段，最後一拳把人打飛', () => {
  const { sim, b } = ready()
  const ev = run(sim, 1, { 0: F, 0.2: F, 0.42: F })
  assert.deepEqual(ev.filter((e) => e.type === 'hit').map((e) => e.move), ['jab1', 'jab2', 'hook'])
  assert.ok(types(ev).includes('slam'))
  assert.ok(b.hp < 90)
})

test('防禦大幅減傷；一直擋會破防，破防後會暈眩', () => {
  const { sim, b } = ready()
  let ev = run(sim, 0.5, { 0.2: G }, {}, [{}, { down: true }])
  assert.ok(types(ev).includes('guard'))
  assert.ok(b.hp > 99 - 1)
  for (let i = 0; i < 14 && b.state !== 'dizzy'; i += 1) {
    sim.fighters[0].x = b.x - 90
    ev = run(sim, 0.5, { 0: G }, {}, [{}, { down: true }])
  }
  assert.equal(b.state, 'dizzy')
})

test('剛好在命中前按防禦是完美格擋：無傷，攻擊者僵住', () => {
  const second = ready()
  const ev2 = []
  for (let i = 0; i < 40; i += 1) {
    second.sim.step([i === 0 ? G : {}, { down: i >= 6, downPress: i === 6 }])
    ev2.push(...second.sim.events.splice(0))
  }
  assert.ok(types(ev2).includes('parry'))
  assert.equal(second.b.hp, 100)
  assert.equal(second.a.state, 'hit')
})

test('狂按防禦鍵不會變成一直完美格擋', () => {
  const { sim, b } = ready()
  const ev = []
  for (let i = 0; i < 480; i += 1) {
    if (i % 120 === 60) sim.fighters[0].x = b.x - 90
    sim.step([i % 120 === 70 ? G : {}, { down: i % 10 < 5, downPress: i % 10 === 0 }])
    ev.push(...sim.events.splice(0))
  }
  assert.ok(!types(ev).includes('parry'))
  assert.ok(types(ev).some((t) => t === 'guard' || t === 'hit'))
})

test('完美格擋會把電球打回去', () => {
  const { sim, a, b } = ready({ gap: 420, kinds: ['volt', 'flame'] })
  const ev = []
  for (let i = 0; i < 260; i += 1) {
    const near = sim.shots.some((s) => s.by === 0 && b.x - s.x < 95)
    const press = near && !b.tapped
    if (press) b.tapped = true
    sim.step([i === 0 ? { skillPress: true } : {}, { down: near, downPress: press }])
    ev.push(...sim.events.splice(0))
  }
  assert.ok(types(ev).includes('reflect'))
  assert.equal(b.hp, 100)
  assert.ok(a.hp < 100, '反彈的電球要打得到原本的人')
})

test('摔投能破解防禦，被抓的人及時同按拳腳可以拆招', () => {
  const both = { ...F, ...G }
  const one = ready({ gap: 60 })
  run(one.sim, 1, { 0.1: both }, {}, [{}, { down: true }])
  assert.ok(one.b.hp < 90)
  const two = ready({ gap: 60 })
  const ev = run(two.sim, 1, { 0.1: both }, { 0.25: both }, [{}, { down: true }])
  assert.ok(types(ev).includes('tech'))
  assert.equal(two.b.hp, 100)
})

test('拳和腳相差幾十毫秒按下，仍算摔投', () => {
  const { sim } = ready({ gap: 60 })
  assert.ok(types(run(sim, 0.3, { 0: F, 0.03: G })).includes('grab'))
})

test('重招互撞進入拚招，按得多的人獲勝；兩邊條件相同', () => {
  for (const winner of [0, 1]) {
    const { sim } = ready()
    const ev = []
    for (let i = 0; i < 400; i += 1) {
      const start = i === 0 ? G : {}
      const mash = i % 10 === 0 ? F : {}
      const slow = i % 24 === 0 ? F : {}
      sim.step([{ ...start, ...(sim.duel ? (winner ? slow : mash) : {}) }, { ...start, ...(sim.duel ? (winner ? mash : slow) : {}) }])
      ev.push(...sim.events.splice(0))
    }
    assert.ok(types(ev).includes('duel'))
    assert.equal(ev.find((e) => e.type === 'duelEnd').id, winner)
    assert.ok(sim.fighters[1 - winner].hp < 100)
  }
})

test('四種技能與奧義都打得到人，能量不足時放不出來', () => {
  for (const kind of FIGHTER_IDS) for (const down of [false, true]) {
    const { sim, a, b } = ready({ gap: 170, kinds: [kind, 'flame'] })
    a.gauge = 300
    run(sim, 3.5, { 0: { skillPress: true, down } })
    assert.ok(b.hp < (down ? 80 : 95), `${kind} ${down ? '奧義' : '技能'} 剩 ${b.hp}`)
    assert.ok(b.hp > 40, `${kind} 傷害過高`)
    a.gauge = 50
    assert.ok(types(run(sim, 0.4, { 0: { skillPress: true } })).includes('noGauge'))
  }
})

test('連段有傷害遞減，無法從滿血一路打到死', () => {
  const { sim, a, b } = ready()
  let best = 0
  for (let i = 0; i < 120 * 12; i += 1) {
    const press = i % 9 === 0
    a.gauge = 0
    sim.step([{ x: b.x > a.x ? 1 : -1, attackPress: press && i % 27 !== 0, powerPress: press && i % 27 === 0, down: b.state === 'air' }, {}])
    if (['hit', 'air'].includes(b.state)) best = Math.max(best, 100 - b.hp)
    else if (b.state === 'free' || b.state === 'rise') b.hp = 100
    sim.events.length = 0
  }
  assert.ok(best > 10 && best < 70, `單次連段 ${best}`)
})

test('同時倒下不算任何人贏，重打一局', () => {
  const { sim, a, b } = ready()
  a.hp = b.hp = 0
  const ev = run(sim, 0.1)
  assert.equal(ev.find((e) => e.type === 'ko').winner, -1)
  assert.deepEqual(sim.wins, [0, 0])
  run(sim, 4)
  assert.equal(sim.round, 2)
})

test('時間到比血量；同血量進入驟死，下一擊決勝', () => {
  const one = ready({ seconds: 1 })
  one.b.hp = 50
  assert.equal(run(one.sim, 1.2).find((e) => e.type === 'ko').winner, 0)
  const two = ready({ seconds: 1 })
  const ev = run(two.sim, 1.2)
  assert.ok(types(ev).includes('sudden'))
  assert.equal(run(two.sim, 0.6, { 0: F }).find((e) => e.type === 'ko').winner, 0)
})

test('選角：各自挑選，都確定後才開打', () => {
  const sim = createSim({ select: true, kinds: ['flame', 'volt'] })
  run(sim, 0.2, { 0: { x: 1 } }, { 0.1: { x: -1 } })
  assert.deepEqual(sim.kinds, ['wind', 'wind'])
  run(sim, 1, { 0: F })
  assert.equal(sim.phase, 'select')
  run(sim, 1, {}, { 0: F })
  assert.equal(sim.phase, 'ready')
  assert.equal(sim.fighters[0].kind, 'wind')
})

test('電腦對打：不會卡死、不出界，左右兩邊公平', () => {
  const wins = [0, 0]
  for (const [i, a] of FIGHTER_IDS.entries()) for (const [j, b] of FIGHTER_IDS.entries()) for (let g = 0; g < 8; g += 1) {
    const rnd = createRandom(g * 997 + i * 31 + j * 7 + 3)
    const sim = createSim({ seed: g + 1, kinds: [a, b] })
    const bots = [createBot(0, { rnd }), createBot(1, { rnd })]
    let n = 0
    for (; n < 120 * 600 && sim.phase !== 'over'; n += 1) {
      sim.step([bots[0](sim), bots[1](sim)])
      sim.events.length = 0
      for (const f of sim.fighters) assert.ok(Number.isFinite(f.x + f.y + f.hp + f.gauge) && Math.abs(f.x) <= RULES.wall + 1 && f.y >= 0)
    }
    assert.equal(sim.phase, 'over', `${a} 對 ${b} 沒有結束`)
    wins[sim.winner] += 1
  }
  assert.ok(Math.abs(wins[0] - wins[1]) < 34, `勝場 ${wins}`)
})

test('空中技能：四位角色都能命中，用一格能量，落地後恢復行動', () => {
  for (const kind of FIGHTER_IDS) {
    const { sim, a, b } = ready({ gap: kind === 'flame' ? 190 : 110, kinds: [kind, 'flame'] })
    a.gauge = 100
    const ev = run(sim, 1.8, { 0: { jumpPress: true }, 0.2: { skillPress: true } })
    const used = ev.filter((e) => e.type === 'airSkill')
    assert.equal(used.length, 1, kind)
    if (kind !== 'wind') assert.ok(b.hp < 100, `${kind} 應該打得到人`)
    assert.ok(a.ground && a.state === 'free' && a.armor === 0, kind)
  }
  // 旋風升空往上捲，用來接昇拳
  const { sim, a, b } = ready({ kinds: ['wind', 'flame'], gap: 80 })
  a.gauge = 100
  const ev = run(sim, 1.2, { 0: { attackPress: true, down: true }, 0.22: { skillPress: true } })
  assert.ok(ev.some((e) => e.type === 'hit' && e.move === 'airSkill'))
  assert.ok(b.hp < 90)
})

test('沒有能量時空中技能放不出來', () => {
  const { sim, a } = ready()
  a.gauge = 99
  const ev = types(run(sim, 0.5, { 0: { jumpPress: true }, 0.2: { skillPress: true } }))
  assert.ok(ev.includes('noGauge') && !ev.includes('airSkill'))
})

test('天雷鎖定施放當下的位置，走開就躲得掉', () => {
  const { sim, a, b } = ready({ kinds: ['volt', 'flame'], gap: 200 })
  a.gauge = 100
  run(sim, 1, { 0: { jumpPress: true }, 0.2: { skillPress: true } }, {}, [{}, { x: 1 }])
  assert.equal(b.hp, 100)
})

test('爆氣脫身：被連打時才能用，震開對手，每局一次', () => {
  const { sim, a, b } = ready()
  b.gauge = 300
  const ev = run(sim, 0.6, { 0: F, 0.2: F }, { 0.13: { skillPress: true } })
  assert.equal(ev.filter((e) => e.type === 'burst').length, 1)
  assert.ok(a.x < -80 && b.gauge < 260)
  assert.equal(b.burst, false)
  a.x = b.x - 80
  run(sim, 0.3)
  const again = run(sim, 0.5, { 0: F, 0.2: F }, { 0.13: { skillPress: true } })
  assert.ok(!types(again).includes('burst'))
})

test('被完美格擋而僵住、或正在吃奧義時不能爆氣', () => {
  const { sim, a } = ready()
  a.gauge = 300
  const ev = run(sim, 0.6, { 0: F, 0.35: { skillPress: true } }, { 0: { downPress: true, down: true } }, [{}, { down: true }])
  assert.ok(types(ev).includes('parry') && !types(ev).includes('burst'))
  const c = ready({ kinds: ['flame', 'volt'] })
  c.a.gauge = 300
  c.b.gauge = 100
  const press = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [1 + i * 0.05, { skillPress: true }]))
  assert.ok(!types(run(c.sim, 2, { 0: { down: true, downPress: true, skillPress: true } }, press)).includes('burst'))
})

test('炸彈：打向對手會爆，對手能打回來或完美格擋，越打越快', () => {
  const setup = () => { const r = ready({ gap: 400 }); r.sim.dropBomb(-120); r.sim.bomb.y = 0; return r }
  const one = setup()
  const ev = run(one.sim, 1.5, { 0: G })
  assert.ok(types(ev).includes('bombHit') && types(ev).includes('boom'))
  assert.ok(one.b.hp < 90 && one.a.hp === 100)
  assert.equal(one.a.stats.bombs, 1)

  const two = setup()
  let back = false
  let first = 0
  for (let i = 0; i < 240 && two.sim.bomb; i += 1) {
    const b = two.sim.bomb
    const swing = !back && b.by === 0 && two.b.x - b.x < 190
    if (swing) { back = true; first = Math.abs(b.vx) }
    two.sim.step([i === 0 ? G : {}, swing ? G : {}])
    if (b.by === 1) { assert.ok(b.vx < 0 && Math.abs(b.vx) > first); break }
  }
  assert.equal(two.sim.bomb?.by, 1)

  const three = setup()
  let down = false
  for (let i = 0; i < 240 && three.sim.bomb?.by !== 1; i += 1) {
    const near = three.sim.bomb && three.sim.bomb.by === 0 && three.b.x - three.sim.bomb.x < 95
    three.sim.step([i === 0 ? G : {}, near ? { down: true, downPress: !down } : {}])
    down ||= near
  }
  assert.equal(three.sim.bomb?.by, 1)
  assert.equal(three.b.hp, 100)
})

test('炸彈沒人碰也會在引信燒完時爆炸，兩人站得一樣近就一樣痛', () => {
  const { sim, a, b } = ready({ gap: 160, kinds: ['flame', 'flame'] })
  sim.dropBomb(0)
  run(sim, 9.5)
  assert.equal(sim.bomb, null)
  assert.ok(a.hp < 100)
  assert.equal(a.hp, b.hp)
})

test('抓人的一方被飛行道具打中時，被抓的人會放開，不會卡到時間結束', () => {
  const { sim, a, b } = ready({ gap: 60 })
  run(sim, 0.12, { 0: { attackPress: true, powerPress: true } })
  assert.equal(a.state, 'hold')
  assert.equal(b.state, 'grabbed')
  sim.shots.push({ by: 1, kind: 'orb', x: a.x, y: 62, dir: -1, speed: 0, r: 24, life: 1, hits: 1, wait: 0, gone: false, t: 0 })
  run(sim, 0.3)
  assert.notEqual(a.state, 'hold')
  assert.notEqual(b.state, 'grabbed')
})

test('百裂拳中途被打斷時，對手很快就能動', () => {
  const { sim, a, b } = ready({ gap: 100, kinds: ['flame', 'wind'] })
  a.gauge = RULES.gauge
  run(sim, 1.4, { 0: { skillPress: true, down: true } })
  assert.equal(a.stage, 1)
  sim.shots.push({ by: 1, kind: 'orb', x: a.x, y: 62, dir: -1, speed: 0, r: 24, life: 1, hits: 1, wait: 0, gone: false, t: 0 })
  run(sim, 0.7)
  assert.notEqual(a.state, 'ultimate')
  assert.equal(b.state, 'free')
})

test('分出勝負後，還沒收完的招式不再打人', () => {
  const { sim, a, b } = ready({ gap: 200, kinds: ['volt', 'flame'] })
  a.gauge = RULES.gauge
  b.hp = 6
  const ev = run(sim, 4, { 0: { skillPress: true, down: true } })
  const at = ev.findIndex((e) => e.type === 'ko')
  assert.ok(at > 0)
  assert.equal(ev.slice(at).filter((e) => e.type === 'hit').length, 0)
})

test('百裂拳打到一半時間到，會打完再判勝負', () => {
  const { sim, a, b } = ready({ gap: 100 })
  a.gauge = RULES.gauge
  a.hp = 50
  b.hp = 55
  run(sim, 1.3, { 0: { skillPress: true, down: true } })
  assert.equal(a.stage, 1)
  sim.left = 0.05
  const ev = run(sim, 2)
  assert.ok(types(ev).indexOf('ko') > ev.findIndex((e) => e.move === 'finish'))
  assert.equal(sim.roundWinner, 0)
})

test('奧義特寫時會擺聚氣動作，不會停在同一格或跳躍姿勢', () => {
  for (const kind of FIGHTER_IDS) {
    const { sim, a } = ready({ gap: 200, kinds: [kind, 'flame'] })
    a.gauge = RULES.gauge
    const seen = new Set()
    sim.step([{ skillPress: true, down: true }, {}])
    while (sim.cine) { seen.add(frameOf(a, sim, sim.time).join()); sim.step([{}, {}]) }
    assert.deepEqual([...seen].sort(), ['ultimate,0', 'ultimate,1', 'ultimate,2'], kind)
  }
})

test('流星腳落地後改用蹲下緩衝的動作', () => {
  const { sim, a } = ready({ gap: 500 })
  run(sim, 0.2, { 0: { jumpPress: true } })
  run(sim, 0.01, { 0: G })
  while (!a.ground) sim.step([{}, {}])
  assert.equal(a.state, 'attack')
  assert.equal(frameOf(a, sim, sim.time)[0], 'land')
})

test('技能、空中技能與奧義每一格都對得到圖，打中時也播完整', () => {
  for (const kind of FIGHTER_IDS) for (const team of [1, 2]) {
    const { anims } = JSON.parse(readFileSync(new URL(`../src/games/game20/render/${kind}-${team}.json`, import.meta.url)))
    for (const [state, name] of [['special', 'special'], ['airSkill', 'skyArt'], ['ultimate', 'ultimate']]) for (const gap of [70, 700]) {
      const { sim, a } = ready({ gap, kinds: [kind, 'flame'] })
      a.gauge = RULES.gauge
      if (state === 'airSkill') run(sim, 0.25, { 0: { jumpPress: true } })
      sim.step([{ skillPress: true, down: state === 'ultimate' }, {}])
      assert.equal(a.state, state, kind)
      const seen = new Set()
      while (a.state === state) {
        const [n, i] = frameOf(a, sim, sim.time)
        assert.equal(n, name)
        assert.ok(Number.isInteger(i) && i >= 0 && i < anims[name].length, `${kind} ${name} 第 ${i} 格`)
        seen.add(i)
        sim.step([{}, {}])
      }
      if (gap === 70 && state !== 'airSkill') assert.ok(seen.size >= anims[name].length * 0.8, `${kind} ${name} 只播了 ${seen.size} 格`)
    }
  }
})

test('連段由上一招的姿勢直接接到下一招', () => {
  const { sim, a } = ready({ gap: 70 })
  run(sim, 0.02, { 0: F })
  const f = { ...a, state: 'attack', move: 'jab2', t: 0 }
  assert.deepEqual(frameOf(f, sim, 0), ['jab2', 0])
  assert.deepEqual(frameOf(f, sim, 0, 0, { from: 'jab1' }), ['link', 0])
  assert.equal(frameOf({ ...f, t: 0.045 }, sim, 0, 0, { from: 'jab1' })[0], 'jab2')
})
