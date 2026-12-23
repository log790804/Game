// 五子棋盤面判讀：純函式，規則與電腦對手共用。盤面是長度 225 的陣列，0 空、1 玩家 1、2 玩家 2。
export const N = 15
export const DIRS = [[0, 1], [1, 0], [1, 1], [1, -1]]
export const at = (r, c) => r * N + c
export const inside = (r, c) => r >= 0 && c >= 0 && r < N && c < N

// 通過 i 的四個方向中，五顆以上相連的那一條；沒有就回傳 null
export function fiveAt(b, i, who) {
  const r = (i / N) | 0
  const c = i % N
  for (const [dr, dc] of DIRS) {
    const line = [i]
    for (const s of [1, -1]) {
      for (let k = 1; ; k += 1) {
        const y = r + dr * k * s
        const x = c + dc * k * s
        if (!inside(y, x) || b[at(y, x)] !== who) break
        s > 0 ? line.push(at(y, x)) : line.unshift(at(y, x))
      }
    }
    if (line.length >= 5) return line
  }
  return null
}

// 單一方向：通過 i 的這條線上，再下一手就成五的空點
function fivesIn(b, i, who, [dr, dc]) {
  const r = (i / N) | 0
  const c = i % N
  const out = []
  for (let s = -4; s <= 4; s += 1) {
    const y = r + dr * s
    const x = c + dc * s
    if (!s || !inside(y, x) || b[at(y, x)]) continue
    let n = 1
    let hit = false
    for (const g of [1, -1]) {
      for (let k = 1; k < 6; k += 1) {
        const v = y + dr * k * g
        const u = x + dc * k * g
        if (!inside(v, u) || b[at(v, u)] !== who) break
        if (at(v, u) === i) hit = true
        n += 1
      }
    }
    if (n >= 5 && hit) out.push(at(y, x))
  }
  return out
}

// 下在 i 之後形成的棋型。盤面上 i 必須已經是 who 的棋子。
// four：下一手成五的點；open 表示有兩個以上；three：再一手就成活四
export function shapesAt(b, i, who) {
  const out = []
  const r = (i / N) | 0
  const c = i % N
  for (const d of DIRS) {
    const wins = fivesIn(b, i, who, d)
    if (wins.length) { out.push({ kind: wins.length > 1 ? 'open4' : 'four', wins, cells: chain(b, i, who, d) }); continue }
    for (let s = -4; s <= 4; s += 1) {
      const y = r + d[0] * s
      const x = c + d[1] * s
      if (!s || !inside(y, x) || b[at(y, x)]) continue
      b[at(y, x)] = who
      // 補上這一子後，原本的 i 仍在同一條活四裡才算
      const w = fivesIn(b, i, who, d)
      b[at(y, x)] = 0
      if (w.length > 1) { out.push({ kind: 'three', wins: [at(y, x)], cells: chain(b, i, who, d) }); break }
    }
  }
  return out
}

// 同一方向、相隔四格以內的同色棋子，用來畫連線
function chain(b, i, who, [dr, dc]) {
  const r = (i / N) | 0
  const c = i % N
  const out = [i]
  for (const s of [1, -1]) {
    let gap = 0
    for (let k = 1; k < 5; k += 1) {
      const y = r + dr * k * s
      const x = c + dc * k * s
      if (!inside(y, x)) break
      const v = b[at(y, x)]
      if (v === who) s > 0 ? out.push(at(y, x)) : out.unshift(at(y, x))
      else if (v || (gap += 1) > 1) break
    }
  }
  return out
}

// who 現在下哪些點會直接成五
export function winningCells(b, who) {
  const out = []
  for (let i = 0; i < N * N; i += 1) {
    if (b[i]) continue
    b[i] = who
    if (fiveAt(b, i, who)) out.push(i)
    b[i] = 0
  }
  return out
}
