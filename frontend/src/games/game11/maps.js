// 地圖只寫左半邊加中線（13 欄），右半邊自動鏡射，所以兩邊永遠公平。
// . 空地　# 磚牆　S 鋼牆　~ 水　* 草叢　_ 冰面　O 油桶　B 基地　T 重生點　x 空投點
export const COLS = 25
export const ROWS = 13
export const TILE = 48
export const FIELD_W = COLS * TILE
export const FIELD_H = ROWS * TILE

export const MAPS = [
  {
    name: '綠野哨站', theme: 'meadow',
    rows: [
      '......**....x',
      '...#..**.#...',
      '...#.....#.O.',
      '..T#..S..#...',
      '...#..S....**',
      '###..##..S.**',
      '.B#S..O..S..x',
      '###..##..S.**',
      '...#..S....**',
      '..T#..S..#...',
      '...#.....#.O.',
      '...#..**.#...',
      '......**....x'
    ]
  },
  {
    name: '冰河渡口', theme: 'ice',
    rows: [
      '.....#..__~~~',
      '...S.#..__~~~',
      '.........___x',
      '..T#.##..____',
      '...#....S.~~~',
      '###..*....~~~',
      '.B#.S*.O.___x',
      '###..*....~~~',
      '...#....S.~~~',
      '..T#.##..____',
      '.........___x',
      '...S.#..__~~~',
      '.....#..__~~~'
    ]
  },
  {
    name: '赤砂油田', theme: 'desert',
    rows: [
      '....#...#....',
      '..#.#.O.#.**x',
      '..#.......**.',
      '..T..SS.#....',
      '....O...#..O.',
      '###..#.....SS',
      '.B#S.#..O...x',
      '###..#.....SS',
      '....O...#..O.',
      '..T..SS.#....',
      '..#.......**.',
      '..#.#.O.#.**x',
      '....#...#....'
    ]
  },
  {
    name: '月光遺跡', theme: 'night',
    rows: [
      '...#......#.x',
      '.#.#.##.*.#..',
      '.#....#.*...S',
      '..T.#...##..S',
      '.##.#.S......',
      '###...S.##.*.',
      '.B#.O.#..S.*x',
      '###...S.##.*.',
      '.##.#.S......',
      '..T.#...##..S',
      '.#....#.*...S',
      '.#.#.##.*.#..',
      '...#......#.x'
    ]
  }
]

const center = (c, r) => ({ x: (c + 0.5) * TILE, y: (r + 0.5) * TILE })

export function parseMap(index) {
  const def = MAPS[index]
  const cells = []
  const bases = []
  const spawns = [[], []]
  const drops = []
  const barrels = []
  def.rows.forEach((row, r) => {
    const full = row + [...row.slice(0, 12)].reverse().join('')
    ;[...full].forEach((ch, c) => {
      const side = c < 12 ? 0 : 1
      if (ch === 'B') bases[side] = { c, r, ...center(c, r) }
      if (ch === 'T') spawns[side].push(center(c, r))
      if (ch === 'x') drops.push(center(c, r))
      if (ch === 'O') barrels.push({ c, r, ...center(c, r) })
      cells.push('BTxO'.includes(ch) ? '.' : ch)
    })
  })
  return { name: def.name, theme: def.theme, cells, bases, spawns, drops, barrels }
}
