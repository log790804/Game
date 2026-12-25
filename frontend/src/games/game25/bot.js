// 電腦對手：和玩家一樣用游標移動、合成、召喚。level 決定手速，以及肯不肯存到高階才派出去。
import { CELLS, COLS, FIELD, posOf, ROWS, twinOf } from './sim.js'
import { STAGES } from './beasts.js'
import { DT } from '../../shared/arcade/core.js'

const idle = () => ({ x: 0, y: 0, left: false, right: false, up: false, down: false, attack: false, power: false, leftPress: false, rightPress: false, upPress: false, downPress: false, attackPress: false, powerPress: false })

export function createBot(id, { level = 0.5, rnd = Math.random } = {}) {
  const skill = Math.max(0, Math.min(1, level))
  const step = 0.42 - skill * 0.3
  let wait = 0.6
  let plan = null
  let want = 2

  function choose(sim) {
    const p = sim.players[id]
    const home = (id ? 1 : -1) * FIELD.tower
    const cells = Array.from({ length: CELLS }, (_, i) => i).filter((i) => p.board[i])
    if (!cells.length) return null
    const [x, y] = posOf(p.at)
    const far = (i) => { const [a, b] = posOf(i); return Math.abs(a - x) + Math.abs(b - y) }
    const mine = sim.units.filter((u) => u.id === id)
    // 場上兩邊的戰力差距；敵人走過中線才算威脅
    const power = (list) => list.reduce((n, u) => n + 4.8 ** (u.stage - 1) * (0.4 + (0.6 * u.hp) / u.max), 0)
    const threat = power(sim.units.filter((u) => u.id !== id && Math.abs(u.x - home) < 5 + skill * 5))
    const danger = threat > power(mine) * (0.6 + skill * 0.5) && threat > 0
    const tough = [...cells].sort((a, b) => p.board[b].stage - p.board[a].stage || far(a) - far(b))
    const top = p.board[tough[0]].stage
    const pairs = cells.filter((i) => twinOf(p, i) >= 0).sort((a, b) => p.board[b].stage - p.board[a].stage || far(a) - far(b))
    // 前面沒有肉盾時，同階裡優先派防禦型
    const tank = tough.filter((i) => p.board[i].stage === top).find((i) => ['turtle', 'deer'].includes(p.board[i].kind))
    const best = tank !== undefined && !mine.some((u) => ['turtle', 'deer'].includes(u.kind)) ? tank : tough[0]
    // 被壓制時先看能不能合出更高階的；來不及才派現有最強的
    const up = pairs.length ? p.board[pairs[0]].stage + 1 : 0
    if (danger) return up > top || (up === top && skill > 0.4 && threat < 3) ? { i: pairs[0], act: 'attack' } : { i: best, act: 'power' }
    if (top >= want && !(skill > 0.4 && up > top)) { want = rnd() < 0.25 + skill * 0.6 ? STAGES : 2 + Math.round(rnd()); return { i: best, act: 'power' } }
    if (pairs.length) return { i: pairs[0], act: 'attack' }
    if (cells.length > 11) return { i: best, act: 'power' }
    return null
  }

  return (sim) => {
    const out = idle()
    if (sim.phase !== 'fight') return out
    wait -= DT
    if (wait > 0) return out
    wait = step * (0.7 + rnd() * 0.6)
    const p = sim.players[id]
    if (!plan || !p.board[plan.i] || (plan.act === 'attack' && twinOf(p, plan.i) < 0)) plan = choose(sim)
    if (!plan) return out
    const [x, y] = posOf(p.at)
    const [a, b] = posOf(plan.i)
    if (x !== a) out[(a - x + COLS) % COLS <= COLS / 2 ? 'rightPress' : 'leftPress'] = true
    else if (y !== b) out[(b - y + ROWS) % ROWS <= ROWS / 2 ? 'downPress' : 'upPress'] = true
    else { out[`${plan.act}Press`] = true; out[plan.act] = true; plan = null; wait += step }
    return out
  }
}
