// 每款遊戲模擬的共用骨架：倒數、頓幀、亂數、事件與結束判定。
// 純 JavaScript、沒有畫面相依，可直接用 Node 測試。
export const DT = 1 / 120
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
export const approach = (v, to, d) => (v < to ? Math.min(to, v + d) : Math.max(to, v - d))
export const damp = (v, rate) => v * Math.exp(-rate * DT)
export const BUFFER = 0.13

export function createRandom(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// update(inputs)：每 1/120 秒呼叫一次，只在倒數結束且非頓幀時執行
export function createCore({ seed = 1, ready = 2.4, seconds = 0 } = {}, extra = {}) {
  const sim = {
    time: 0, freeze: 0, phase: 'ready', ready, left: seconds, winner: -1, events: [], nextId: 1,
    rnd: createRandom(seed),
    ...extra
  }
  sim.emit = (type, data = {}) => { sim.events.push({ type, ...data }) }
  sim.hitstop = (t) => { sim.freeze = Math.max(sim.freeze, t) }
  sim.finish = (winner) => {
    if (sim.phase === 'over') return
    sim.phase = 'over'
    sim.winner = winner
    sim.emit('over', { winner })
  }
  // 頓幀期間的按下也要保留，才不會吃掉輸入
  const held = [{}, {}]
  const PRESS = ['downPress', 'jumpPress', 'attackPress', 'powerPress']
  sim.step = (inputs) => {
    sim.moving?.().forEach((o) => { o.px = o.x; o.py = o.y })
    if (sim.freeze > 0) {
      sim.freeze -= DT
      inputs.forEach((inp, i) => PRESS.forEach((k) => { if (inp[k]) held[i][k] = true }))
      return
    }
    const merged = inputs.map((inp, i) => {
      const m = { ...inp, ...held[i] }
      held[i] = {}
      return m
    })
    sim.time += DT
    if (sim.phase === 'ready') {
      const before = Math.ceil(sim.ready / 0.8)
      sim.ready -= DT
      const now = Math.ceil(sim.ready / 0.8)
      if (sim.ready <= 0) {
        sim.phase = 'fight'
        sim.emit('go')
      } else if (now !== before) sim.emit('count', { n: now })
      sim.idle?.()
      return
    }
    if (sim.phase === 'fight' && seconds && sim.left > 0) {
      sim.left = Math.max(0, sim.left - DT)
      if (sim.left === 0) sim.timeUp?.()
    }
    if (sim.phase === 'over') { sim.after?.(); return }
    sim.update(merged)
  }
  return sim
}

export const noInput = () => ({ x: 0, y: 0, down: false, downPress: false, jump: false, jumpPress: false, attack: false, attackPress: false, power: false, powerPress: false })

// 能量條：滿了發 gaugeFull 事件
export function gain(sim, p, amount) {
  if (p.gauge >= 100) return
  p.gauge = Math.min(100, p.gauge + amount)
  if (p.gauge >= 100) sim.emit('gaugeFull', { id: p.id, x: p.x, y: p.y })
}

// 同時按下攻擊＋重擊（容許 0.12 秒誤差）
export function chord(p, inp) {
  p.attackAge = inp.attackPress ? 0 : (p.attackAge ?? 9) + DT
  p.powerAge = inp.powerPress ? 0 : (p.powerAge ?? 9) + DT
  if (p.attackAge < 0.12 && p.powerAge < 0.12) {
    p.attackAge = p.powerAge = 9
    return true
  }
  return false
}
