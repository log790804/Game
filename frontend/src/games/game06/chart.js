// 曲目與譜面：由種子決定曲子，旋律、和弦與音符共用同一份資料，所以打擊聲就是主旋律。
import { createRandom } from '../../shared/arcade/core.js'

export const LANES = 4
// chords：[根音（與主音的半音差）, 是否小三和弦]
export const SONGS = [
  { name: '月夜疾走', bpm: 128, key: 57, scale: [0, 2, 3, 5, 7, 8, 10], chords: [[0, 1], [8, 0], [3, 0], [10, 0]], bass: 'gallop' },
  { name: '霓虹王座', bpm: 138, key: 62, scale: [0, 2, 3, 5, 7, 8, 10], chords: [[0, 1], [8, 0], [10, 0], [7, 1]], bass: 'offbeat' },
  { name: '星屑進行曲', bpm: 120, key: 60, scale: [0, 2, 4, 5, 7, 9, 11], chords: [[0, 0], [7, 0], [9, 1], [5, 0]], bass: 'walk' }
]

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

export function lanePitch(song, bar, lane, weak = false) {
  const [root, minor] = song.chords[bar % 4]
  const tone = root + [0, minor ? 3 : 4, 7, 12][lane]
  if (!weak) return song.key + tone
  // 弱拍用上方的音階鄰音，讓旋律會走動
  let up = tone + 1
  while (!song.scale.includes(((up % 12) + 12) % 12)) up += 1
  return song.key + up
}

export function buildChart(seed) {
  const rnd = createRandom(seed ^ 0x51ed270b)
  const song = SONGS[Math.floor(rnd() * SONGS.length)]
  const beat = 60 / song.bpm
  const bar = beat * 4
  const step = beat / 4
  const bars = []
  const notes = []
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

  for (const sec of SECTIONS) {
    const first = bars.length
    const a = sec.level && phrase(sec.level, pick(RHYTHM[sec.level]))
    const b = sec.level && phrase(sec.level, pick(RHYTHM[sec.level]))
    for (let i = 0; i < sec.bars; i += 1) {
      const n = bars.length
      const info = { kind: sec.kind, first: n === first, local: i, writer: -1, answerer: -1, duel: false }
      bars.push(info)
      if (sec.kind === 'intro') continue
      if (sec.kind === 'call') {
        // 四小節一輪：1 出題、2 接招、2 出題、1 接招
        const who = i % 4 < 2 ? 0 : 1
        if (i % 2 === 0) info.writer = who
        else info.answerer = 1 - who
        continue
      }
      info.duel = i % 4 === 3
      // 主題反覆出現，玩家記得住；第二句的結尾換成新樂句
      const src = info.duel ? phrase(sec.level, DUEL_RHYTHM[sec.level]) : i === 5 ? phrase(sec.level, pick(RHYTHM[sec.level])) : i % 2 ? b : a
      const list = src.map((o) => ({ ...o }))
      if (sec.level >= 2 && !info.duel && i % 2 === 0) addHold(list)
      for (const o of list) {
        for (const lane of o.also === undefined ? [o.lane] : [o.lane, o.also]) {
          notes.push({ t: n * bar + o.s * step, bar: n, step: o.s, lane, len: lane === o.lane ? o.len * step : 0, duel: false, pitch: lanePitch(song, n, lane, o.s % 4 !== 0) })
        }
      }
      if (info.duel) notes.push({ t: n * bar + 12 * step, bar: n, step: 12, lane: -1, len: 0, duel: true, pitch: lanePitch(song, n, 3) + 12 })
    }
  }
  notes.sort((x, y) => x.t - y.t || x.lane - y.lane)
  return { song, beat, bar, step, bars, notes, total: bars.length * bar }
}
