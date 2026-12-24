// 操作提示與新手輔助。依目前的球況判斷「現在該做什麼」，給按鈕、頭上的提示和教學共用。
// 規則本身在 sim.js；沒開輔助時這裡只提供提示，不會改變任何判定。純 JavaScript，可用 Node 測試。
import { DT } from '../../shared/arcade/core.js'
import { BALL_R, COURT, moveBall, RULES } from './sim.js'

const { abs, max, min, sign } = Math
const RUN = 6.4
const LOOK = 1 / 60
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
// lead 補上人的反應時間
export function createAdvisor(id, lead = 0) {
  let at = -9
  let last = IDLE
  let from = null
  return (sim) => {
    if (from !== sim || sim.time < at || sim.time - at > 0.028) { from = sim; at = sim.time; last = advise(sim, id, lead) }
    return last
  }
}

// 輔助全開：玩家只要按一下（任何動作鍵、空白鍵、滑鼠或手機的大按鈕），代表「這一球我要打」。
// 之後由這裡負責跑位、挑動作、算準時機出手，所以早按或晚按都打得到。沒按的球只會用身體頂起來。
const KEEP = 4 // 提早按最多記住幾秒
const GRAVITY = 24
const LEAP = 12.6

// 現在起跳的話，之後會不會剛好在頭頂前方碰到球。回傳碰到的時間，打不到就回傳 -1
function leapHit(p, line) {
  for (const q of line) {
    if (q.t > 0.75) break
    if (q.t < 0.1) continue
    const y = LEAP * q.t - (GRAVITY / 2) * q.t * q.t
    if (y < 0) break
    // 起跳後還能在空中往球靠近一點
    const slip = min(1, q.t * 2.5)
    if (abs(q.x - p.x - p.dir * 0.35) < 0.35 + slip && sign(q.x) === -p.dir && q.y > 3.2 && q.y > y + 1.5 && q.y < y + 2.75) return q.t
  }
  return -1
}

export function createHelper(id) {
  let line = []
  let at = -9
  let want = 0
  let goal = null
  let block = 0
  let early = 9
  let hitting = false
  let faced = 0
  let heading = 0
  let turning = 0
  const h = { act: '', now: false, t: 9, x: null, got: false }

  function look(sim, p) {
    const { ball } = sim
    const foe = sim.players[1 - id]
    const own = (q) => sign(q.x) === -p.dir
    const end = line[line.length - 1]
    h.act = ''
    h.t = 9
    h.why = ''
    goal = -p.dir * 3.8
    if (sim.phase !== 'fight' || sim.mode === 'dead' || p.state === 'stun') return ''
    if (!own(end)) {
      const threat = !foe.ground && foe.vy > -3 && abs(ball.x) < 2.6 && abs(ball.x - foe.x) < 1.6 && ball.y > 3
      if (threat && p.ground && abs(p.x) < 3.4) { h.act = 'block'; h.why = 'block'; h.t = 0; return 'leap-block' }
      return ''
    }
    if (!p.ground) {
      goal = end.x - p.dir * 0.35
      for (const q of line) {
        if (q.t > 0.75) break
        const y = p.y + p.vy * q.t - (GRAVITY / 2) * q.t * q.t
        if (y < 0) break
        if (own(q) && q.y > y + 1 && q.y < y + 3.2 && abs(q.x - p.x) < 1.2 + q.t * 5) { goal = q.x - p.dir * 0.35; h.act = 'spike'; h.t = q.t; return 'spike' }
      }
      h.act = 'set'
      h.t = end.t
      return ''
    }
    const hot = ball.by === 1 - id && ball.kind !== 'free'
    const need = (q) => max(0, abs(q.x - p.x - p.dir * 0.35) - 0.4) / RUN
    // 高球跳起來殺，趕得上就先跑過去
    if (!hot && sim.touches < RULES.touches) {
      const now = leapHit(p, line)
      if (now >= 0) { goal = p.x; h.act = 'spike'; h.t = 0; return 'leap' }
      const high = line.find((q) => own(q) && q.vy < 0 && q.y < 4.7 && q.y > 3.9 && q.t > 0.34 && need(q) < q.t - 0.3 && abs(q.x) < 7)
      if (high) { goal = -p.dir * max(0.6, abs(high.x) + 0.35); h.act = 'spike'; h.t = max(0, high.t - 0.36); return 'wait' }
    }
    // 跑到得了就托，到不了就撲
    const low = line.find((q) => own(q) && q.y < 2.5 && (q.vy < 0 || hot)) ?? end
    const late = abs(end.x - p.x) - 1.1
    if (late > 0 && late / RUN > end.t) {
      goal = end.x
      h.act = 'dive'
      h.t = max(0, end.t - 0.4)
      return end.t < 0.5 ? 'dive' : 'wait'
    }
    goal = max(-COURT + 0.5, min(COURT - 0.5, low.x - p.dir * 0.2))
    h.act = 'set'
    h.t = low.t
    return low.t < 0.3 && abs(low.x - p.x) < 1.2 + low.t * 3 ? 'set' : 'wait'
  }

  const help = (sim, inp) => {
    const p = sim.players[id]
    p.easy = true
    if (sim.time - at > 0.024 || sim.time < at) { at = sim.time; line = path(sim) }
    const step = look(sim, p)
    const press = inp.smartPress || inp.jumpPress || inp.attackPress || inp.powerPress
    // 按鍵只代表「要打」，方向鍵與搖桿仍決定往哪裡打
    const out = { x: inp.x, y: inp.jump ? 0 : inp.y, down: inp.down, jump: false, attack: false, power: false }
    if (p.hitCd > 0 && !hitting) want = block = 0
    hitting = p.hitCd > 0
    if (press) { want = KEEP; early = h.t; if (step !== 'leap-block') block = 0 }
    want = max(0, want - DT)
    if (sim.mode === 'dead' || p.state === 'stun') want = block = 0
    // 打到球就算完成，下一球重新等玩家按
    if (p.ground && p.state === 'free') block = max(0, block - DT * 4)

    const free = p.state === 'free'
    if (want > 0 && free) {
      if (step === 'leap-block' && press) { out.jumpPress = true; block = 1 } else if (step === 'leap') {
        out.jumpPress = true
        // 圈快貼住球時才按，是準時：會打出更快的重砲
        p.sweet = early < 0.22
        if (p.gauge >= 100 && !p.armed) out.attackPress = out.powerPress = true
      } else if (step === 'spike') out.attackPress = true
      else if (step === 'set') out.powerPress = true
      else if (step === 'dive') { out.attackPress = true; out.x = sign(goal - p.x) || p.dir }
    }
    if (block > 0 && !p.ground && free) out.powerPress = true
    out.power = p.state === 'set' || p.state === 'block' || !!out.powerPress

    // 沒推方向時自己跑位；越接近越慢，不會左右抖
    if (abs(inp.x) < 0.25 && sim.phase === 'fight' && sim.mode !== 'dead') {
      const d = goal - p.x
      // 時間還夠時，要換方向先等目標站穩 0.12 秒，不會被兩個落點拉來拉去
      const side = abs(d) < (heading ? 0.06 : 0.16) ? 0 : sign(d)
      turning = side && side !== faced ? turning + DT : 0
      const calm = turning > 0 && turning < 0.12 && h.t > 0.4 && p.ground
      if (side && !calm) faced = side
      heading = calm ? 0 : side
      out.glide = heading ? max(-RUN, min(RUN, d * 9)) : 0
      // 沒指定角度時，往對手不在的地方打
      if (!p.ground && !inp.down && abs(inp.y) < 0.3) {
        const foe = abs(sim.players[1 - id].x)
        if (foe > 4.4) out.down = p.state === 'spike'
        else out.x = p.dir
      }
    }
    h.got = want > 0 || block > 0
    h.now = !!h.act && !h.got && p.hitCd <= 0
    h.x = goal
    return out
  }
  help.tip = h
  return help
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
// 輔助全開時按一下就做完整套動作
export const EASY = {
  spike: ['球飛過來了！', '會自動跳起來殺球'],
  set: ['球掉下來了！', '會把球往上托高'],
  dive: ['來不及跑了！', '會飛撲救球'],
  block: ['對手要殺球！', '會跳起來攔網']
}
export function createCoach(advice, learned, onLearn, any = false) {
  let calm = 0
  const skip = {} // 沒人按的，這一場不再停下來
  const c = {
    act: '', time: 0,
    // 回傳 true 代表這一步要停住
    hold(sim, inp) {
      if (c.act) {
        c.time += DT
        const key = ACTS[c.act].key
        const ok = inp.smartPress || (any && (inp.jumpPress || inp.attackPress || inp.powerPress)) || (key === 'both' ? inp.attackPress || inp.powerPress : inp[`${key}Press`])
        // 停太久就放行，不會卡住
        if (!(ok && c.time > 0.25) && c.time < 8) return true
        if (ok) { learned[c.act] = true; onLearn?.(c.act) } else skip[c.act] = true
        c.act = ''
        calm = 0.35
        return false
      }
      calm -= DT
      if (calm > 0 || sim.freeze > 0 || sim.phase !== 'fight') return false
      const a = advice(sim)
      // 輔助全開時燈很早就亮，等球近一點再停下來教
      if (!a.now || a.t > 0.35 || learned[a.act] || skip[a.act] || !LESSONS[a.act]) return false
      c.act = a.act
      c.time = 0
      return true
    }
  }
  return c
}
