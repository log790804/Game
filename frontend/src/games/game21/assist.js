// 操作提示與新手輔助。依目前的球況判斷「現在該做什麼」，給按鈕、頭上的提示和教學共用。
// 規則本身在 sim.js；沒開輔助時這裡只提供提示，不會改變任何判定。純 JavaScript，可用 Node 測試。
import { DT } from '../../shared/arcade/core.js'
import { BALL_R, COURT, moveBall, RULES } from './sim.js'

const { abs, max, min, sign } = Math
const RUN = 6.4
const LOOK = 1 / 60
export const LEAD = 0.55 // 輔助全開時，提早這麼久就亮起來，先按也算數
export const WAIT = 0.75 // 按太早時，最多幫玩家記住幾秒
const IDLE = { act: '', now: false, go: false, t: 9, x: 0 }

// 每個動作的名稱與電腦版按鍵；空中的攔網與托球是同一個鍵
export const ACTS = {
  jump: { text: '跳', key: 'jump' },
  spike: { text: '殺球', key: 'attack' },
  set: { text: '托球', key: 'power' },
  dive: { text: '撲球', key: 'attack' },
  block: { text: '攔網', key: 'power' },
  arm: { text: '必殺', key: 'both' }
}

// 球接下來的路線：每 1/60 秒一點，到落地為止
function path(sim) {
  const b = { x: sim.ball.x, y: sim.ball.y, vx: sim.ball.vx, vy: sim.ball.vy }
  const wait = sim.mode === 'serve' ? max(0, sim.wait) : 0
  const list = []
  for (let t = wait; t < 3.4 && b.y > BALL_R; t += LOOK) {
    list.push({ x: b.x, y: b.y, vy: b.vy, t })
    moveBall(b, LOOK * sim.pace)
  }
  list.push({ x: b.x, y: BALL_R, vy: b.vy, t: wait + list.length * LOOK })
  return list
}

// 回傳 { act, now, go, t, x }：該做的動作、要不要提示玩家按、是不是最佳時機、還有幾秒、該站的位置（null 代表不用移動）
// lead 是提示比最佳時機早多久出現
export function advise(sim, id, lead = 0) {
  const a = judge(sim, id)
  return { ...a, now: a.go || (!!a.act && a.t < lead) }
}

function judge(sim, id) {
  const p = sim.players[id]
  const foe = sim.players[1 - id]
  const { ball } = sim
  if (sim.phase !== 'fight' || sim.mode === 'dead' || p.state === 'stun') return IDLE
  const line = path(sim)
  const end = line[line.length - 1]
  const mine = sign(end.x) === -p.dir
  const hot = ball.by === 1 - id && ball.kind !== 'free'
  const own = (q) => sign(q.x) === -p.dir

  if (!p.ground) {
    const reach = (q, x) => abs(q.x - x - p.dir * 0.2) < 1.15
    if (hot && ball.vx * p.dir < 0) {
      const q = line.find((k) => reach(k, p.x) && k.y > p.y + 0.9 && k.y < p.y + 3.4)
      return q ? { act: 'block', go: q.t < 0.3, t: q.t, x: null } : IDLE
    }
    if (hot && abs(ball.x) < 3 && abs(p.x) < 3) return { act: 'block', go: true, t: 0, x: null }
    // 之後半秒內搆得到的第一點
    for (const q of line) {
      if (q.t > 0.7) break
      const y = p.y + p.vy * q.t - 12 * q.t * q.t
      if (y < -0.2) break
      if (own(q) && reach(q, p.x + p.vx * q.t * 0.5) && q.y > y + 0.9 && q.y < y + 3) return { act: 'spike', go: q.t < 0.14, t: q.t, x: q.x - p.dir * 0.35 }
    }
    if (!foe.ground && abs(p.x) < 2.8 && abs(ball.x) < 2.6 && !own(ball)) return { act: 'block', go: true, t: 0, x: null }
    return mine ? { ...IDLE, x: end.x - p.dir * 0.3 } : IDLE
  }

  if (!mine) {
    // 對手在網前跳起來要殺球：跟著跳起來攔
    const threat = !foe.ground && foe.vy > -3 && abs(ball.x) < 2.6 && abs(ball.x - foe.x) < 1.6 && ball.y > 3
    if (threat && abs(p.x) < 3.4) return { act: 'jump', go: true, t: 0, x: -p.dir * 1.2, why: 'block' }
    if (p.gauge >= 100 && !p.armed && sim.mode === 'rally') return { act: 'arm', go: true, t: 0, x: -p.dir * 4 }
    return { ...IDLE, x: -p.dir * 3.8 }
  }

  const need = (x) => max(0, abs(x - p.x) - 0.9) / RUN
  // 高球：找跳起來剛好打得到的時刻，提前約 0.3 秒起跳
  const high = !hot && sim.touches < RULES.touches && line.find((q) => own(q) && q.vy < 0 && q.y < 4.7 && q.y > 3.9 && abs(q.x) < 6.2)
  if (high && high.t > 0.1 && need(high.x) < high.t) {
    const x = max(0.6, abs(high.x) + 0.4) * -p.dir
    const wait = high.t - 0.36
    return { act: 'jump', go: wait <= 0 && abs(p.x - x) < 1.3, t: max(0, wait), x }
  }
  // 低球：到得了就托，到不了就撲
  const low = line.find((q) => own(q) && q.y < 2.5 && (q.vy < 0 || hot)) ?? end
  const spot = max(-COURT + 0.5, min(COURT - 0.5, low.x - p.dir * 0.2))
  const far = abs(end.x - p.x)
  if (need(end.x) > end.t + 0.04 && far > 1.3) return { act: 'dive', go: end.t < 0.5 && far < 1.4 + 9 * min(0.5, end.t + 0.05), t: max(0, end.t - 0.4), x: end.x }
  return { act: 'set', go: low.t < 0.16 && abs(low.x - p.x) < 1.35, t: low.t, x: spot }
}

// 每一步都算太浪費，隔幾步更新一次就夠
export function createAdvisor(id, lead = 0) {
  let at = -9
  let last = IDLE
  let from = null
  return (sim) => {
    if (from !== sim || sim.time < at || sim.time - at > 0.028) { from = sim; at = sim.time; last = advise(sim, id, lead) }
    return last
  }
}

// 把輔助併進玩家的輸入。
// 動作鍵（smart）：自動做現在該做的事，按早了會等到時機到。assist：沒推方向時自動跑到球下面。
export function createHelper(id, { assist = true } = {}) {
  const advice = createAdvisor(id, assist ? LEAD : 0)
  let want = 0
  let hold = 0
  let kind = ''
  return (sim, inp) => {
    const p = sim.players[id]
    const a = advice(sim)
    const out = { ...inp }
    p.easy = assist
    if (assist && abs(inp.x) < 0.25 && a.x !== null && a.act !== 'dive' && p.state !== 'dive') {
      const d = a.x - p.x
      if (sim.phase === 'fight' && sim.mode !== 'dead' && abs(d) > (abs(p.vx) > 1 ? 0.12 : 0.3)) out.x = sign(d)
      out.auto = true
    }
    if (inp.smartPress) want = WAIT
    want = max(0, want - DT)
    hold = max(0, hold - DT)
    const busy = p.state !== 'free'
    if (want > 0 && !busy && (a.go || a.act === 'spike' || (a.act === 'set' && a.t < 0.3) || (a.act === 'jump' && want < DT * 2))) {
      want = 0
      kind = a.act
      if (kind === 'jump') out.jumpPress = true
      if (kind === 'spike') out.attackPress = true
      if (kind === 'arm') out.attackPress = out.powerPress = true
      // 撲球一定要給方向，不然球在身邊時會變成托球
      if (kind === 'dive') { out.attackPress = true; out.x = sign(a.x - p.x) || p.dir }
      if (kind === 'set' || kind === 'block') { out.powerPress = true; hold = 0.7 }
    }
    if (hold > 0 && (p.state === 'set' || p.state === 'block' || out.powerPress)) out.power = true
    else hold = 0
    return out
  }
}

// 第一次遇到每種時機時讓畫面停下來，教玩家按哪個鍵；按對了才繼續
export const LESSONS = {
  jump: ['球飛高了！', '跳起來準備殺球'],
  spike: ['就是現在！', '用力殺過去'],
  set: ['球掉下來了！', '把球往上托高'],
  dive: ['來不及跑了！', '飛撲把球救起來'],
  block: ['對手要殺球！', '伸手把球擋回去'],
  arm: ['能量滿了！', '蓄勢，下一球變必殺']
}
export function createCoach(id, learned, onLearn) {
  const advice = createAdvisor(id)
  let calm = 0
  const c = {
    act: '', time: 0,
    // 回傳 true 代表這一步要停住
    hold(sim, inp) {
      if (c.act) {
        c.time += DT
        const key = ACTS[c.act].key
        const ok = inp.smartPress || (key === 'both' ? inp.attackPress || inp.powerPress : inp[`${key}Press`])
        // 停太久就放行，不會卡住
        if (!(ok && c.time > 0.25) && c.time < 12) return true
        if (ok) { learned[c.act] = true; onLearn?.(c.act) }
        c.act = ''
        calm = 0.35
        return false
      }
      calm -= DT
      if (calm > 0 || sim.freeze > 0 || sim.phase !== 'fight') return false
      const a = advice(sim)
      if (!a.now || learned[a.act] || !LESSONS[a.act]) return false
      c.act = a.act
      c.time = 0
      return true
    }
  }
  return c
}
