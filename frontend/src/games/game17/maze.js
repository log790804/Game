// 迷宮資料：13×7 格，中心點對稱，兩位玩家走的路完全公平。
// 座標單位為公尺，原點在正中央，y 向上。通道寬 1 公尺，牆厚 0.6 公尺。
export const COLS = 13
export const ROWS = 7
export const PITCH = 1.6
export const WALL = 0.6
export const LANE = PITCH - WALL
export const DIRS = { right: [1, 0], left: [-1, 0], up: [0, 1], down: [0, -1] }
export const OPPOSITE = { right: 'left', left: 'right', up: 'down', down: 'up' }

export const cellX = (c) => (c - (COLS - 1) / 2) * PITCH
export const cellY = (r) => (r - (ROWS - 1) / 2) * PITCH
export const colOf = (x) => Math.max(0, Math.min(COLS - 1, Math.round(x / PITCH + (COLS - 1) / 2)))
export const rowOf = (y) => Math.max(0, Math.min(ROWS - 1, Math.round(y / PITCH + (ROWS - 1) / 2)))
export const cellId = (c, r) => r * COLS + c
export const mirrorCell = (id) => COLS * ROWS - 1 - id

export function createMaze(rnd) {
  const edges = []
  const byKey = new Map()
  // vertical：直牆，隔開左右兩格；否則為橫牆，隔開上下兩格
  const add = (vertical, c, r) => {
    const e = {
      id: edges.length, vertical, c, r, closed: true, crack: false, warn: 0, owner: -1, left: 0,
      x: cellX(c) + (vertical ? PITCH / 2 : 0), y: cellY(r) + (vertical ? 0 : PITCH / 2),
      hx: vertical ? WALL / 2 : LANE / 2, hy: vertical ? LANE / 2 : WALL / 2,
      a: cellId(c, r), b: vertical ? cellId(c + 1, r) : cellId(c, r + 1)
    }
    edges.push(e)
    byKey.set(`${vertical ? 'v' : 'h'}${c},${r}`, e)
  }
  for (let r = 0; r < ROWS; r += 1) for (let c = 0; c < COLS - 1; c += 1) add(true, c, r)
  for (let r = 0; r < ROWS - 1; r += 1) for (let c = 0; c < COLS; c += 1) add(false, c, r)

  const maze = {
    edges, portals: [], shards: [],
    mirror: (e) => (e.vertical ? byKey.get(`v${COLS - 2 - e.c},${ROWS - 1 - e.r}`) : byKey.get(`h${COLS - 1 - e.c},${ROWS - 2 - e.r}`)),
    // 某格往某方向的牆；最外圈回傳 null（永遠不能通過）
    edge(c, r, dir) {
      if (dir === 'right') return byKey.get(`v${c},${r}`) ?? null
      if (dir === 'left') return byKey.get(`v${c - 1},${r}`) ?? null
      if (dir === 'up') return byKey.get(`h${c},${r}`) ?? null
      return byKey.get(`h${c},${r - 1}`) ?? null
    },
    open(c, r, dir) {
      const e = maze.edge(c, r, dir)
      return !!e && !e.closed
    },
    // 從 from 走到每一格的成本。wallCost 為打破裂牆或石牆的額外成本，ghost 為可穿過所有牆
    distances(from, { wallCost = Infinity, ghost = false } = {}) {
      const dist = new Float64Array(COLS * ROWS).fill(Infinity)
      dist[from] = 0
      const queue = [from]
      while (queue.length) {
        let k = 0
        for (let i = 1; i < queue.length; i += 1) if (dist[queue[i]] < dist[queue[k]]) k = i
        const id = queue.splice(k, 1)[0]
        const c = id % COLS
        const r = Math.floor(id / COLS)
        const visit = (to, cost) => {
          if (dist[id] + cost < dist[to] - 1e-9) { dist[to] = dist[id] + cost; queue.push(to) }
        }
        for (const dir in DIRS) {
          const e = maze.edge(c, r, dir)
          if (!e) continue
          const cost = !e.closed || ghost ? 1 : e.crack || e.owner >= 0 ? 1 + wallCost : Infinity
          if (cost < Infinity) visit(e.a === id ? e.b : e.a, cost)
        }
        const p = maze.portals.indexOf(id)
        if (p >= 0) visit(maze.portals[1 - p], 0.2)
      }
      return dist
    },
    connected: () => maze.distances(0).every((d) => d < Infinity)
  }

  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i -= 1) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }
  const pairs = shuffle(edges.filter((e) => e.id <= maze.mirror(e).id))
  const openPair = (e) => { e.closed = false; maze.mirror(e).closed = false }

  // 成對打通，先連成一片，再把死路打開，形成可以繞圈追逐的路線
  const parent = Array.from({ length: COLS * ROWS }, (_, i) => i)
  const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])))
  for (const e of pairs) {
    if (find(e.a) === find(e.b)) continue
    openPair(e)
    for (const k of [e, maze.mirror(e)]) parent[find(k.a)] = find(k.b)
  }
  const exits = (id) => Object.keys(DIRS).filter((d) => maze.open(id % COLS, Math.floor(id / COLS), d))
  for (const id of shuffle(Array.from({ length: COLS * ROWS }, (_, i) => i))) {
    if (exits(id).length > 1) continue
    const c = id % COLS
    const r = Math.floor(id / COLS)
    const shut = Object.keys(DIRS).filter((d) => maze.edge(c, r, d)?.closed)
    if (shut.length) openPair(maze.edge(c, r, shut[Math.floor(rnd() * shut.length)]))
  }
  // 中央鑰匙房與兩側終點至少有兩個出入口
  const start = cellId(0, (ROWS - 1) / 2)
  const centre = cellId((COLS - 1) / 2, (ROWS - 1) / 2)
  for (const id of [start, centre]) {
    for (const d of shuffle(Object.keys(DIRS))) {
      if (exits(id).length > 1) break
      const e = maze.edge(id % COLS, Math.floor(id / COLS), d)
      if (e?.closed) openPair(e)
    }
  }
  // 有裂痕的牆：一擊就碎，是捷徑
  shuffle(pairs.filter((e) => e.closed)).slice(0, 5).forEach((e) => { e.crack = true; maze.mirror(e).crack = true })

  // 一對傳送陣，上下各一
  const pc = 2 + Math.floor(rnd() * (COLS - 4))
  maze.portals.push(cellId(pc, ROWS - 1), mirrorCell(cellId(pc, ROWS - 1)))

  const reserved = new Set([start, mirrorCell(start), centre, ...maze.portals])
  shuffle(Array.from({ length: centre }, (_, i) => i).filter((i) => !reserved.has(i))).slice(0, 13)
    .forEach((i) => [i, mirrorCell(i)].forEach((id) => maze.shards.push({ cell: id, x: cellX(id % COLS), y: cellY(Math.floor(id / COLS)), wait: 0 })))
  return maze
}
