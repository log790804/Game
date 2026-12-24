// 系統出題：嫌疑人的特徵、八句證詞、誰還有嫌疑。純函式，不碰畫面與時間。
export const COLS = 6
export const COUNT = 12
export const SPECIES = ['貓', '兔', '熊', '狐狸']
export const COATS = ['紫衣', '綠衣', '黃衣']
export const ITEMS = ['雨傘', '書', '提燈']
export const WEAR = [['hat', '帽子', '戴帽'], ['glass', '眼鏡', '戴眼鏡'], ['scarf', '圍巾', '圍圍巾']]

const topic = (id, group, icon, yes, no, test, level = 1) => ({ id, group, icon, yes, no, test, level })
const beside = (list, i, key) => (i % COLS > 0 && !!list[i - 1][key]) || (i % COLS < COLS - 1 && !!list[i + 1][key])

// 每條線索都有正反兩種說法；test(全部嫌疑人, 第幾位) 判斷那個人符不符合「正」的說法
export const TOPICS = [
  ...SPECIES.map((n, k) => topic(`sp${k}`, 'sp', `sp${k}`, `是${n}`, `不是${n}`, (l, i) => l[i].sp === k)),
  topic('hat', 'hat', 'hat', '有戴帽子', '沒戴帽子', (l, i) => !!l[i].hat),
  topic('glass', 'glass', 'glass', '有戴眼鏡', '沒戴眼鏡', (l, i) => !!l[i].glass),
  topic('scarf', 'scarf', 'scarf', '有圍圍巾', '沒圍圍巾', (l, i) => !!l[i].scarf),
  ...COATS.map((n, k) => topic(`coat${k}`, 'coat', `coat${k}`, `穿${n}`, `不是穿${n}`, (l, i) => l[i].coat === k)),
  ...ITEMS.map((n, k) => topic(`item${k}`, 'item', `item${k}`, `拿著${n}`, `沒拿${n}`, (l, i) => l[i].item === k)),
  topic('row', 'place', 'place', '站在上排', '站在下排', (l, i) => i < COLS),
  topic('half', 'place', 'place', '在左半邊', '在右半邊', (l, i) => i % COLS < COLS / 2),
  ...WEAR.map(([k, , verb]) => topic(`by-${k}`, 'beside', k, `隔壁有人${verb}`, `隔壁沒人${verb}`, (l, i) => beside(l, i, k), 2)),
  ...[[0, 1], [0, 2], [1, 2]].map(([a, b]) => {
    const [ka, na] = WEAR[a]
    const [kb, nb] = WEAR[b]
    return topic(`or-${ka}-${kb}`, 'or', ka, `有${na}或${nb}`, `${na}${nb}都沒有`, (l, i) => !!(l[i][ka] || l[i][kb]), 3)
  })
]
// 談論前面某一句證詞的證詞：「第 3 句是假話」
const about = (clue, n) => ({ id: `on${n}`, group: 'meta', icon: 'meta', about: n, yes: `第 ${n} 句是假話`, no: `第 ${n} 句是真話`, test: (l, i) => !fits(l, clue, i), level: 3 })

export const sayText = (clue) => (clue.says ? clue.topic.yes : clue.topic.no)
export const truthText = (clue) => (clue.says !== clue.lie ? clue.topic.yes : clue.topic.no)
// 假如第 i 位是兇手，這句話是不是真的
export const fits = (list, clue, i) => clue.topic.test(list, i) === clue.says

export function shuffle(list, rnd) {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rnd() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// 12 位嫌疑人：四種動物各三位，配件數量接近一半，沒有兩個人完全相同
export function createSuspects(rnd) {
  for (;;) {
    const some = () => { const n = 5 + Math.floor(rnd() * 3); return shuffle(Array.from({ length: COUNT }, (_, i) => (i < n ? 1 : 0)), rnd) }
    const thirds = () => shuffle(Array.from({ length: COUNT }, (_, i) => i % 3), rnd)
    const sp = shuffle(Array.from({ length: COUNT }, (_, i) => i % 4), rnd)
    const [hat, glass, scarf, coat, item] = [some(), some(), some(), thirds(), thirds()]
    const seen = [0, 0, 0, 0]
    const list = sp.map((s, i) => ({ sp: s, fur: seen[s]++, hat: hat[i], glass: glass[i], scarf: scarf[i], coat: coat[i], item: item[i] }))
    if (new Set(list.map((s) => [s.sp, s.hat, s.glass, s.scarf, s.coat, s.item].join())).size === COUNT) return list
  }
}

// 目前公開的資訊下還有嫌疑的人。每句真假不明，但「總共有幾句假話」一開始就公布
export function openSet(c) {
  const out = []
  for (let i = 0; i < COUNT; i += 1) if (possible(c, i)) out.push(i)
  return out
}

// 假如第 i 位是兇手，已公開的證詞裡有幾句是假話；和公開資訊矛盾時回傳 -1
export function lieCount(c, i) {
  if (c.cleared.includes(i)) return -1
  let n = 0
  for (const clue of c.clues) {
    const lie = !fits(c.list, clue, i)
    if (clue.open && lie !== clue.lie) return -1
    if (lie) n += 1
  }
  return n
}

export function possible(c, i) {
  const n = lieCount(c, i)
  return n >= 0 && n <= c.lies && c.lies - n <= CLUES - c.clues.length
}

export const CLUES = 8
export const SAY = 2 // 每回合公開幾句

function testify(list, culprit, level, lies, rnd) {
  const bad = shuffle(Array.from({ length: CLUES }, (_, k) => k < lies), rnd)
  const pool = shuffle(TOPICS.filter((t) => t.level <= level), rnd)
  // 複雜的線索不能整案都沒有，也不能太多
  const hard = pool.filter((t) => t.level > 1).slice(0, level > 1 ? 2 : 0)
  const talk = level > 2 ? 3 + Math.floor(rnd() * 5) : -1
  const topics = shuffle([...hard, ...pool.filter((t) => t.level === 1).slice(0, CLUES - hard.length)], rnd)
  const all = []
  for (let k = 0; k < CLUES; k += 1) {
    const n = Math.floor(rnd() * k)
    const topic = k === talk ? about(all[n], n + 1) : topics[k]
    all.push({ topic, lie: bad[k], says: topic.test(list, culprit) !== bad[k], open: false })
  }
  return all
}

// 出一題：八句證詞全部公開後，假話句數剛好對得上的只有兇手一人；
// 而且前面幾回合不會太早就只剩一個人，要賭還是要等由玩家決定
export function createCase(rnd, { level = 1, lies = 2 } = {}) {
  for (let tries = 0; ; tries += 1) {
    const list = createSuspects(rnd)
    const culprit = Math.floor(rnd() * COUNT)
    const all = testify(list, culprit, level, lies, rnd)
    const left = (n) => openSet({ list, lies, cleared: [], clues: all.slice(0, n) }).length
    if (left(CLUES) !== 1 || left(4) < 5) continue
    const late = left(6)
    if (late < 2 && rnd() > 0.2) continue
    if (late > 5 && tries < 400) continue
    return { list, culprit, lies, all, clues: [], cleared: [] }
  }
}

// 公開資訊推得出來的：每位嫌疑人是兇手的機率。還沒公開的證詞越多，剩下的假話藏法就越多種
export function chances(c) {
  const choose = (n, k) => { let v = 1; for (let i = 0; i < k; i += 1) v = (v * (n - i)) / (i + 1); return v }
  const rest = CLUES - c.clues.length
  const w = Array.from({ length: COUNT }, (_, i) => (possible(c, i) ? choose(rest, c.lies - lieCount(c, i)) : 0))
  const sum = w.reduce((a, b) => a + b, 0) || 1
  return w.map((v) => v / sum)
}
