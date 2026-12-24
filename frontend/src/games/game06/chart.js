// 曲目與譜面：由種子決定曲子，旋律、和弦與音符共用同一份資料，所以打擊聲就是主旋律。
import { createRandom } from '../../shared/arcade/core.js'
import { parseChords, parseTune, SONGS } from './songs.js'

export const LANES = 4
export { SONGS }

// window 是判定寬度倍率、guard 是受傷倍率。輕鬆是給新手的讓分，同樣準度下會佔優勢
// 每位玩家各自選難度：少一點或多一點音符，但段落與對決完全相同，所以能一起打
export const LEVELS = [
  { name: '輕鬆', window: 1.6, guard: 0.55 },
  { name: '標準', window: 1, guard: 1 },
  { name: '狂熱', window: 1, guard: 1 }
]
export const BOTH = 2 // writer／answerer 為 2 代表兩人同時
export const has = (who, id) => who === id || who === BOTH

// 段落：前奏、合奏、出題對決、變奏、出題對決、最終樂章
export const SECTIONS = [
  { kind: 'intro', bars: 2, level: 0 },
  { kind: 'verse', bars: 8, level: 1 },
  { kind: 'call', bars: 8, level: 1 },
  { kind: 'bridge', bars: 8, level: 2 },
  { kind: 'call', bars: 8, level: 2 },
  { kind: 'finale', bars: 8, level: 3 }
]

// 每小節 16 格的節奏型
const RHYTHM = {
  1: [[0, 4, 8, 12], [0, 4, 8, 10, 12], [0, 6, 8, 12], [0, 4, 6, 8, 12]],
  2: [[0, 4, 6, 8, 12, 14], [0, 3, 6, 8, 12], [0, 2, 4, 8, 10, 12], [0, 6, 8, 10, 14]],
  3: [[0, 2, 4, 6, 8, 10, 12, 14], [0, 3, 6, 8, 10, 12, 14], [0, 2, 4, 6, 8, 11, 14], [0, 3, 4, 6, 8, 10, 12, 14]]
}
// 對決小節：最後一拍留給金色音符
const DUEL_RHYTHM = { 1: [0, 4, 8], 2: [0, 4, 6, 8], 3: [0, 2, 4, 6, 8] }

// 某小節某一格正在響的和弦
export function chordAt(chart, bar, step = 0) {
  const list = chart.harmony[Math.min(bar, chart.harmony.length - 1)]
  return list[Math.min(list.length - 1, Math.floor((step / chart.steps) * list.length))]
}
export function lanePitch(chart, bar, lane, step = 0) {
  const { root, minor } = chordAt(chart, bar, step)
  const tone = root + [0, minor ? 3 : 4, 7, 12][lane]
  const { key, scale } = chart.song
  if (!scale || step % 4 === 0) return tone
  // 弱拍用上方的音階鄰音，讓旋律會走動
  let up = tone - key + 1
  while (!scale.includes(((up % 12) + 12) % 12)) up += 1
  return key + up
}
// 音符的音高：有原曲旋律就用旋律，否則用和弦音。打擊聲會高八度，所以先降八度
const tonePitch = (chart, bar, lane, step) => {
  const n = chart.tune.get(bar * chart.steps + step)
  return n ? n.midi - 12 : lanePitch(chart, bar, lane, step)
}

// 從原曲旋律挑出要打的音：先挑重拍與長音，再依段落疏密補上弱拍
function pickOnsets(tune, level, tight, steps) {
  const gap = level === 1 && !tight ? 3 : 2
  const most = Math.round(([0, 5, 6, 8][level] * steps) / 16)
  const weight = (n) => (n.s % 4 === 0 ? 0 : n.s % 2 === 0 ? 10 : 20) - Math.min(n.len, 8)
  const out = []
  for (const n of [...tune].sort((a, b) => weight(a) - weight(b) || a.s - b.s)) {
    if (out.length < most && out.every((o) => Math.abs(o.s - n.s) >= gap)) out.push(n)
  }
  return out.sort((a, b) => a.s - b.s)
}

export function buildChart(seed, choice = -1) {
  const rnd = createRandom(seed ^ 0x51ed270b)
  const roll = Math.floor(rnd() * SONGS.length)
  const song = SONGS[choice < 0 ? roll : choice]
  const beat = 60 / song.bpm
  const beats = song.beats ?? 4
  const steps = beats * 4
  const bar = beat * beats
  const step = beat / 4
  const bars = []
  const notes = []
  const harmony = []
  const tune = new Map() // 原曲旋律：全曲第幾格 → { s, len, midi }
  const chart = { song, beat, beats, bar, step, steps, bars, notes, harmony, tune }
  const pick = (a) => a[Math.floor(rnd() * a.length)]

  function phrase(level, rhythm) {
    let lane = Math.floor(rnd() * LANES)
    let last = -9
    return rhythm.map((s) => {
      const from = lane
      if (!(s - last >= 4 && rnd() < 0.2)) {
        while (lane === from) lane = Math.max(0, Math.min(LANES - 1, from + pick([-2, -1, -1, 1, 1, 2])))
      }
      last = s
      const n = { s, lane, len: 0 }
      // 最終樂章在重拍加上雙押
      if (level === 3 && s % 8 === 0) n.also = (lane + 2) % LANES
      return n
    })
  }
  // 找一個後面有空檔的音符改成長按
  function addHold(list) {
    const room = list.filter((n) => n.s <= 10 && !list.some((o) => o !== n && o.s >= n.s && o.s <= n.s + 6 && (o.lane === n.lane || o.also === n.lane)))
    if (room.length) pick(room).len = 4
  }

  // 原曲段落：旋律高低對應軌道左右，同一個音留在同一軌
  function follow(n, info, i, level) {
    const at = (k) => [...tune.values()].filter((o) => o.s >= k * steps && o.s < (k + 1) * steps).map((o) => ({ ...o, s: o.s - k * steps }))
    const gold = steps - 4
    const stop = info.duel ? gold - 4 : info.roll ? 2 : steps - 2
    const list = pickOnsets(at(n).filter((o) => o.s <= stop), level, song.tight, steps)
    const pair = n - (i % 2)
    const heights = [...new Set([...at(pair), ...at(pair + 1)].map((o) => o.midi))].sort((a, b) => a - b)
    const spread = heights.length < 3 ? 2 : LANES
    let last = null
    let again = 0
    const mine = []
    const busy = (lane, s, end) => mine.some((o) => o.lane === lane && s < o.s + o.len + 2 && end + 2 > o.s)
    for (const o of list) {
      let lane = Math.floor((heights.indexOf(o.midi) * spread) / heights.length) + (spread === 2 ? 1 : 0)
      const quick = last && o.s - last.s <= 2
      again = quick && last.lane === lane ? again + 1 : 0
      // 快速音不要一直擠在同一軌
      if (again && (o.midi !== last.midi || again > 1)) { lane = o.midi < last.midi ? lane - 1 : lane + 1; if (lane < 0 || lane >= LANES) lane = o.midi < last.midi ? 1 : 2; again = 0 }
      const next = list.find((x) => x.s > o.s)
      const room = Math.min(o.len, (next ? next.s : stop + 2) - o.s, 8) - 2
      const m = { s: o.s, lane, len: o.len >= 6 && room >= 4 ? room : 0 }
      if (busy(lane, m.s, m.s + m.len)) { const free = [0, 1, 2, 3].find((l) => !busy(l, m.s, m.s + m.len)); if (free === undefined) continue; m.lane = free }
      mine.push(m)
      last = { ...o, lane: m.lane }
    }
    // 長音或休止時跟著伴奏打拍子，手不會閒著
    for (let s = 0; s <= stop && mine.length < 3; s += 4) {
      if (mine.some((o) => Math.abs(o.s - s) < 3)) continue
      const free = [1, 2, 0, 3].filter((l) => !busy(l, s, s))
      if (free.length) mine.push({ s, lane: free[Math.floor(rnd() * Math.min(2, free.length))], len: 0 })
    }
    for (const o of [...mine]) {
      if (level === 3 && o.s % 8 === 0) { const lane = (o.lane + 2) % LANES; if (!busy(lane, o.s, o.s)) { mine.push({ s: o.s, lane, len: 0, big: true }); o.big = true } }
      if (o.s === 0 && i % 4 === 0) o.big = true
    }
    for (const o of mine) notes.push({ t: n * bar + o.s * step, bar: n, step: o.s, lane: o.lane, len: o.len * step, duel: false, big: !!o.big, pitch: tonePitch(chart, n, o.lane, o.s) })
  }

  // 先把整首的和弦與旋律排好
  for (const sec of SECTIONS) {
    const start = harmony.length * steps
    const part = song[sec.kind] ?? song.verse
    const chords = part ? parseChords(part.chords) : song.chords.map(([root, minor]) => [{ root: song.key + root, minor: !!minor }])
    for (let i = 0; i < sec.bars; i += 1) harmony.push(chords[(part ? i : harmony.length) % chords.length])
    if (!part) continue
    // 出題段落把主旋律輕輕奏在後面，歌不會斷掉
    const soft = sec.kind === 'call'
    for (const o of parseTune(part.tune, steps, part.shift)) tune.set(start + o.s, { ...o, s: start + o.s, soft })
    if (soft) continue
    if (part.pickup) {
      const lead = parseTune(part.pickup, steps, part.shift, false)
      for (let k = start - lead.length16; k < start; k += 1) tune.delete(k)
      for (const o of lead) tune.set(start - lead.length16 + o.s, { ...o, s: start - lead.length16 + o.s })
    }
  }

  for (const sec of SECTIONS) {
    const first = bars.length
    const a = sec.level && phrase(sec.level, pick(RHYTHM[sec.level]))
    const b = sec.level && phrase(sec.level, pick(RHYTHM[sec.level]))
    for (let i = 0; i < sec.bars; i += 1) {
      const n = bars.length
      const info = { kind: sec.kind, first: n === first, local: i, writer: -1, answerer: -1, duel: false, mash: 0, final: false, roll: false }
      bars.push(info)
      if (sec.kind === 'intro') continue
      if (sec.kind === 'call') {
        // 四小節一輪：1 出題、2 接招、2 出題、1 接招
        // 第二次出題對決改成兩人同時出題、同時接招
        const who = sec.level === 2 ? BOTH : i % 4 < 2 ? 0 : 1
        if (i % 2 === 0) info.writer = who
        else info.answerer = who === BOTH ? BOTH : 1 - who
        continue
      }
      // 變奏中段兩小節是力拼連打，沒有音符
      if (sec.kind === 'bridge' && (i === 3 || i === 4)) { info.mash = i - 2; continue }
      info.duel = i % 4 === 3
      info.final = info.duel && sec.kind === 'finale' && i === sec.bars - 1
      // 連打音符：第一拍之後盡量多敲，一秒七下就滿分
      info.roll = !info.duel && ((sec.kind === 'bridge' && i === 6) || (sec.kind === 'finale' && i === 2))
      const gold = steps - 4
      if (info.duel) notes.push({ t: n * bar + gold * step, bar: n, step: gold, lane: -1, len: 0, duel: true, final: info.final, pitch: song.verse ? tonePitch(chart, n, 3, gold) : lanePitch(chart, n, 3) + 12 })
      if (info.roll) notes.push({ t: n * bar + 4 * step, bar: n, step: 4, lane: -1, len: (steps - 6) * step, duel: false, roll: true, need: Math.round((steps - 6) * step * 7), pitch: lanePitch(chart, n, 0) })
      if (song.verse) { follow(n, info, i, sec.level); continue }
      // 主題反覆出現，玩家記得住；第二句的結尾換成新樂句
      const src = info.duel ? phrase(sec.level, DUEL_RHYTHM[sec.level]) : i === 5 ? phrase(sec.level, pick(RHYTHM[sec.level])) : i % 2 ? b : a
      const list = src.filter((o) => !info.roll || o.s <= 2).map((o) => ({ ...o }))
      if (sec.level >= 2 && !info.duel && !info.roll && i % 2 === 0) addHold(list)
      for (const o of list) {
        for (const lane of o.also === undefined ? [o.lane] : [o.lane, o.also]) {
          notes.push({ t: n * bar + o.s * step, bar: n, step: o.s, lane, len: lane === o.lane ? o.len * step : 0, duel: false, big: o.also !== undefined || (o.s === 0 && i % 4 === 0), pitch: lanePitch(chart, n, lane, o.s) })
        }
      }
    }
  }
  notes.sort((x, y) => x.t - y.t || x.lane - y.lane)
  // 原創曲的旋律就是音符本身
  if (!song.verse) {
    const line = notes.filter((n) => !n.roll)
    for (const n of line) {
      const s = n.bar * steps + n.step
      const later = line.find((o) => o.bar * steps + o.step > s)
      if (!tune.has(s)) tune.set(s, { s, midi: n.pitch + 12, len: Math.min(6, later ? later.bar * steps + later.step - s : 4) })
    }
    // 出題與連打的小節沒有音符，輕輕重奏合奏的旋律
    const verse = bars.findIndex((b) => b.kind === 'verse')
    bars.forEach((b, k) => {
      if (b.kind === 'intro' || line.some((n) => n.bar === k)) return
      for (let i = 0; i < steps; i += 1) {
        const o = tune.get((verse + (b.local % 8)) * steps + i)
        if (o) tune.set(k * steps + i, { ...o, s: k * steps + i, soft: true })
      }
    })
  }
  chart.total = bars.length * bar
  return chart
}

// 依難度調整音符：輕鬆只留正拍單音，狂熱在空檔補上音符
export function arrange(chart, level, seed) {
  if (level === 1) return chart.notes
  if (level === 0) {
    const seen = new Set()
    return chart.notes.filter((n) => {
      if (n.duel || n.roll) return true
      const key = `${n.bar}:${n.step}`
      if (n.step % 4 !== 0 || seen.has(key)) return false
      seen.add(key)
      return true
    })
  }
  const rnd = createRandom(seed ^ 0x2f6e2b1)
  const out = [...chart.notes]
  for (let bar = 0; bar < chart.bars.length; bar += 1) {
    const mine = chart.notes.filter((n) => n.bar === bar)
    if (!mine.length) continue
    const end = mine.some((n) => n.roll) ? 1 : mine.some((n) => n.duel) ? chart.steps - 6 : chart.steps - 1
    for (let s = 2; s <= end; s += 2) {
      if (mine.some((n) => Math.abs(n.step - s) < 2) || rnd() > 0.6) continue
      const t = bar * chart.bar + s * chart.step
      const free = [0, 1, 2, 3].filter((l) => !out.some((n) => n.lane === l && n.t < t + chart.step * 2.5 && n.t + n.len > t - chart.step * 2.5))
      if (!free.length) continue
      const lane = free[Math.floor(rnd() * free.length)]
      out.push({ t, bar, step: s, lane, len: 0, duel: false, pitch: tonePitch(chart, bar, lane, s) })
    }
  }
  // 原曲有連續的十六分音符時，在拍點後面接一顆，變成「咚咚咚」的三連段
  if (chart.song.verse && chart.step > 0.1) {
    for (const o of chart.tune.values()) {
      if (o.soft || o.s % 8 !== 1 || !chart.tune.has(o.s - 1) || !chart.tune.has(o.s + 1)) continue
      const bar = Math.floor(o.s / chart.steps)
      const s = o.s % chart.steps
      const near = (d) => out.find((n) => n.bar === bar && n.step === s + d && !n.duel && !n.roll)
      if (chart.bars[bar].roll || !near(-1) || !near(1)) continue
      const t = o.s * chart.step
      const lane = [0, 1, 2, 3].find((l) => !out.some((n) => (n.lane === l || n.roll) && n.t < t + chart.step * 2.5 && n.t + n.len > t - chart.step * 2.5))
      if (lane !== undefined) out.push({ t, bar, step: s, lane, len: 0, duel: false, pitch: o.midi - 12 })
    }
  }
  return out.sort((a, b) => a.t - b.t || a.lane - b.lane)
}
