// 案件的邏輯：嫌疑人的特徵、線索、誰還有嫌疑。純函式，不碰畫面與時間。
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
export const TOPIC = Object.fromEntries(TOPICS.map((t) => [t.id, t]))
const alibi = (i) => ({ id: `alibi${i}`, group: 'alibi', icon: 'place', yes: `是 ${i + 1} 號`, no: `不是 ${i + 1} 號`, test: (l, k) => k === i, level: 1 })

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

// 還有嫌疑的人。
// me 為 0 或 1：那位玩家知道的一切（自己哪幾句造假）；me 為 -1：任何人都看得到的資訊
export function openSet(c, me = -1) {
  const out = []
  for (let i = 0; i < COUNT; i += 1) if (possible(c, me, i)) out.push(i)
  return out
}

export function possible(c, me, i) {
  if (c.cleared.includes(i)) return false
  if (c.facts.some((f) => !fits(c.list, f, i))) return false
  return c.clues.every((side, p) => {
    let wrong = 0
    for (const clue of side) {
      const lie = !fits(c.list, clue, i)
      if ((p === me || clue.open) && lie !== clue.lie) return false
      if (lie) wrong += 1
    }
    return !c.counted || wrong === side.filter((x) => x.lie).length
  })
}

// 每回合給一位玩家三個不同種類的問題。
// 盡量不讓他光靠自己的情報就鎖定兇手，一定要判讀對手的話才行；偶爾例外，免得被反推
export const FLOOR = [8, 6, 5, 4]
export function offer(c, p, round, level, rnd, avoid = []) {
  const used = new Set([...c.clues.flat().map((x) => x.topic.id), ...avoid])
  const own = openSet(c, p)
  const rate = (t) => {
    const yes = own.filter((i) => t.test(c.list, i))
    const keep = t.test(c.list, c.culprit) ? yes.length : own.length - yes.length
    // 自己早就知道答案的問題，仍然可以拿來騙對手
    if (keep === own.length || !keep) return 0.4 + rnd() * 0.4
    return keep >= FLOOR[round] || rnd() < 0.08 ? 0 : 1
  }
  const pool = shuffle(TOPICS.filter((t) => t.level <= level && !used.has(t.id)), rnd)
    // 新種類的線索一出現就常常碰到
    .map((t) => ({ t, k: rate(t) - (t.level === level && level > 1 ? 0.5 : 0) }))
    .sort((a, b) => a.k - b.k)
  const out = []
  for (const { t } of pool) {
    if (out.some((o) => o.group === t.group)) continue
    out.push(t)
    if (out.length === 3) break
  }
  return shuffle(out, rnd)
}

// 測謊結果公布後，補上一定是真的鑑識線索，直到公開資訊只剩一位符合
export function closeCase(c, level) {
  const added = []
  const push = (topic) => {
    const f = { topic, says: topic.test(c.list, c.culprit), lie: false }
    c.facts.push(f)
    added.push(f)
  }
  while (openSet(c).length > 1) {
    const now = openSet(c)
    const best = TOPICS.filter((t) => t.level <= level).map((t) => {
      const v = t.test(c.list, c.culprit)
      const left = now.filter((i) => t.test(c.list, i) === v).length
      // 單看這條線索剩越多人越好，才需要跟證詞一起推
      const wide = c.list.filter((_, i) => t.test(c.list, i) === v).length
      const asked = c.clues.flat().some((x) => x.topic === t) ? 6 : 0
      return { t, k: left * 100 + asked - wide, left }
    }).sort((a, b) => a.k - b.k)[0]
    if (best.left < now.length && added.length < 2) push(best.t)
    else push(alibi(now.find((i) => i !== c.culprit)))
  }
  return added
}

export function createCase(rnd) {
  return { list: createSuspects(rnd), culprit: Math.floor(rnd() * COUNT), clues: [[], []], facts: [], cleared: [], counted: false }
}
