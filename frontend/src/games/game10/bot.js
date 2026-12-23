// 電腦對手：先挑落點，再像人一樣一鍵一鍵操作。
import { createRandom, DT } from '../../shared/arcade/core.js'
import { COLS, ROWS, SHAPES, fits } from './sim.js'

function score(board, type, rot, x, y, greedy) {
  const b = board.map((r) => r.slice())
  for (const [cx, cy] of SHAPES[type][rot]) {
    if (y + cy < 0) return -1e9
    b[y + cy][x + cx] = type
  }
  const kept = b.filter((r) => !r.every(Boolean))
  const lines = ROWS - kept.length
  let total = 0
  let holes = 0
  let bumps = 0
  let prev = -1
  for (let c = 0; c < COLS; c += 1) {
    const top = kept.findIndex((r) => r[c])
    const h = top < 0 ? 0 : kept.length - top
    if (top >= 0) for (let r = top; r < kept.length; r += 1) if (!kept[r][c]) holes += 1
    if (prev >= 0) bumps += Math.abs(h - prev)
    prev = h
    total += h
  }
  return -0.51 * total - 0.9 * holes - 0.18 * bumps + 0.76 * lines + (lines > 1 ? lines * greedy : 0)
}

function best(board, type, greedy, noise) {
  let pick = null
  for (let rot = 0; rot < (type === 'O' ? 1 : 4); rot += 1) {
    for (let x = -2; x < COLS; x += 1) {
      let y = 1
      if (!fits(board, type, rot, x, y)) continue
      while (fits(board, type, rot, x, y + 1)) y += 1
      const v = score(board, type, rot, x, y, greedy) + noise()
      if (!pick || v > pick.v) pick = { rot, x, v }
    }
  }
  return pick
}

export function createBot(id, { level = 0.6, seed = 7 + id } = {}) {
  const rnd = createRandom(seed)
  let piece = null
  let plan = null
  let wait = 0
  let tries = 0
  let skillWait = 1.5
  let shot = null
  let guard = false
  return (sim) => {
    const s = sim.sides[id]
    const out = {}
    if (sim.phase !== 'fight' || sim.rest > 0) return out
    // 絕招：集滿後稍等再放；看到對方的絕招飛來，有機會用自己的抵銷
    const now = sim.shots.find((o) => o.to === id) ?? null
    if (now !== shot) { shot = now; guard = !!now && rnd() < level * 0.7 }
    if (s.gauge >= 100) {
      skillWait -= DT
      if ((guard && shot && shot.t < 0.6) || (skillWait <= 0 && (s.skill !== 'quake' || s.danger))) { out.skillPress = true; skillWait = 1 + rnd() * 3; guard = false }
    }
    if (!s.piece || s.clearT > 0) return out
    if (s.piece !== piece) {
      piece = s.piece
      tries = 0
      wait = 0.78 - level * 0.7 + rnd() * 0.12
      const blur = (1 - level) * 1.1 + (s.fog > 0 ? 2.5 : 0)
      const noise = () => (rnd() - 0.5) * blur
      plan = best(s.board, piece.type, level, noise)
      const other = s.hold ?? s.queue[0]
      if (!s.held && level > 0.4 && other !== piece.type) {
        const alt = best(s.board, other, level, noise)
        if (alt && (!plan || alt.v > plan.v + 0.6)) { out.holdPress = true; return out }
      }
    }
    // 領先時放慢、落後或對手快堆爆時加快，讓練習保持拉鋸
    const foe = sim.sides[1 - id]
    wait -= DT * (1 + 0.18 * (foe.wins - s.wins) + (s.danger ? 0.15 : 0))
    if (wait > 0) return out
    wait = 0.17 - level * 0.13
    tries += 1
    if (!plan || tries > 16) { out.dropPress = true; return out }
    // 顛倒時偶爾會按錯邊，和真人一樣
    const flip = s.mirror > 0 && rnd() > 0.3 + level * 0.3 ? -1 : 1
    const go = (d) => { if ((s.mirror > 0 ? -d : d) * flip < 0) out.leftPress = true; else out.rightPress = true }
    if (piece.rot !== plan.rot) { if ((plan.rot - piece.rot + 4) % 4 === 3) out.ccwPress = true; else out.cwPress = true } else if (piece.x !== plan.x) go(plan.x - piece.x)
    else out.dropPress = true
    return out
  }
}
