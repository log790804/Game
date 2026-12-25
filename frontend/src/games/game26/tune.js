// 記譜與自編曲。旋律記法和節奏大師相同：音名＋八度／長度（單位是十六分音符，省略時沿用前一個音），r 為休止。
import { createRandom } from '../../shared/arcade/core.js'

const NAMES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
const MARK = { '#': 1, b: -1 }

// 回傳 [{ s: 第幾格開始, len, midi }]，總格數放在 total
export function parseTune(text) {
  const notes = []
  let s = 0
  let len = 4
  for (const token of text.trim().split(/\s+/)) {
    const m = /^(?:([A-G])([#b]?)(\d)|r)(?:\/(\d+))?$/.exec(token)
    if (!m) throw new Error(`看不懂的音符 ${token}`)
    if (m[4]) len = Number(m[4])
    if (m[1]) notes.push({ s, len, midi: 12 * (Number(m[3]) + 1) + NAMES[m[1]] + (MARK[m[2]] ?? 0) })
    s += len
  }
  return { notes, total: s }
}

// 歌詞用空格分開，每一段是一個選字單位；「-」代表前一個字多唱一個音。
// 一個英文字有好幾個音節時寫成「twin·kle」，每個音節各唱一個音，畫面上會接成一個字；
// 「Si··lent」代表中間多唱一個音。
export function joinWords(words, tune) {
  const units = []
  let n = 0
  for (const token of words.trim().split(/\s+/)) {
    if (token === '-') { units[units.length - 1].notes.push(tune.notes[n]); n += 1; continue }
    const beats = token.split('·')
    units.push({ text: beats.join(''), notes: beats.map((_, i) => tune.notes[n + i]) })
    n += beats.length
  }
  if (n !== tune.notes.length) throw new Error(`字和音對不上：${words}（${n} 個字、${tune.notes.length} 個音）`)
  return units
}

// ---- 古詩詞與童謠的自編旋律 ----
// 五聲音階，每句固定節奏；第二句沿用第一句的走向，四句分別落在 5、2、6、1，聽起來有起承轉合。
const SCALE = [0, 2, 4, 7, 9]
const pitch = (key, k) => key + SCALE[((k % 5) + 5) % 5] + 12 * Math.floor(k / 5)
const RHYTHM = { 3: [4, 4, 8], 4: [4, 4, 4, 8], 5: [4, 4, 4, 4, 8], 6: [4, 4, 4, 4, 4, 8], 7: [4, 4, 4, 4, 4, 4, 8], 8: [2, 2, 4, 2, 2, 4, 4, 8], 9: [2, 2, 4, 2, 2, 4, 4, 4, 8] }
const CADENCE = [3, 1, 4, 0]

export function composeTune(lines, seed, { key = 62 } = {}) {
  const rnd = createRandom(seed * 7919 + 17)
  const shape = Array.from({ length: 9 }, () => [-1, 1, 1, 2, -2, 0][(rnd() * 6) | 0])
  return lines.map((count, i) => {
    const lens = RHYTHM[count] ?? Array.from({ length: count }, (_, k) => (k === count - 1 ? 8 : 4))
    const end = i === lines.length - 1 ? 0 : CADENCE[i % 4]
    let at = [2, 3, 5, 4][i % 4]
    let s = 0
    const notes = lens.map((len, k) => {
      if (k) at = Math.max(-1, Math.min(7, at + (i % 4 === 2 ? -shape[k] : shape[k])))
      const left = lens.length - 1 - k
      // 句尾慢慢靠向落音，不會突然大跳
      if (left < 2 && Math.abs(at - end) > left + 1) at = end + Math.sign(at - end) * (left + 1)
      const note = { s, len, midi: pitch(key, left ? at : end) }
      s += len
      return note
    })
    return { notes, total: s }
  })
}
