// 曲目。古典曲都是公有領域作品，旋律依原曲主題自行記譜、簡化並重新編排，沒有使用任何錄音、MIDI 或現成樂譜檔。
// 記譜：音名＋八度／長度（單位是十六分音符，省略時沿用前一個音），r 為休止，~ 為延續前一個音，| 為小節線。

const NAMES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
const MARK = { '#': 1, b: -1 }

// 回傳 [{ s: 從段落開頭算起的格數, len, midi }]；每小節長度不對會直接報錯
export function parseTune(text, steps, shift = 0, check = true) {
  const out = []
  let s = 0
  let len = 4
  text.split('|').forEach((bar, i) => {
    for (const token of bar.trim().split(/\s+/)) {
      const m = /^(?:([A-G])([#b]?)(\d)|r|~)(?:\/(\d+))?$/.exec(token)
      if (!m) throw new Error(`看不懂的音符 ${token}`)
      if (m[4]) len = Number(m[4])
      if (m[1]) out.push({ s, len, midi: 12 * (Number(m[3]) + 1) + NAMES[m[1]] + (MARK[m[2]] ?? 0) + shift })
      else if (token[0] === '~') out[out.length - 1].len += len
      s += len
    }
    if (check && s !== (i + 1) * steps) throw new Error(`第 ${i + 1} 小節長度不對：${s - i * steps}`)
  })
  out.length16 = s
  return out
}
// 'D A|Bm' → 每小節的和弦 [{ root, minor }]
export function parseChords(text) {
  return text.split('|').map((bar) => bar.trim().split(/\s+/).map((c) => {
    const m = /^([A-G])([#b]?)(m?)$/.exec(c)
    if (!m) throw new Error(`看不懂的和弦 ${c}`)
    const pc = (NAMES[m[1]] + (MARK[m[2]] ?? 0) + 12) % 12
    return { root: 55 + ((pc - 7 + 12) % 12), minor: m[3] === 'm' }
  }))
}
const bars = (...a) => a.join('|')
const twice = (t) => bars(t, t)

// ---- 卡農 ----
const canonChords = 'D A|Bm F#m|G D|G A'
const canonRun = [
  'A5/4 F#5/2 G5 A5/4 F#5/2 G5|A5/2 A4 B4 C#5 D5 E5 F#5 G5',
  'F#5/4 D5/2 E5 F#5/4 F#4/2 G4|A4/2 B4 A4 G4 A4 F#4 G4 A4',
  'G4/4 B4/2 A4 G4/4 F#4/2 E4|F#4/2 E4 D4 E4 F#4 G4 A4 B4',
  'G4/4 B4/2 A4 B4/4 C#5/2 D5|A4/2 B4 C#5 D5 E5 F#5 G5 A5'
]

// ---- 春 ----
const spring = {
  call: 'G#5/2 G#5 G#5 F#5/1 E5 B5/6 B5/1 A5',
  close: 'G#5/2 A5/1 B5 A5/2 G#5 F#5/6 E5/2',
  dance: 'B5/2 A5/1 G#5 A5/2 B5 C#6 B5/4 E5/2',
  fall: 'C#6/2 B5 A5 G#5 F#5/6 E5/2'
}
const springA = bars(spring.call, spring.call, spring.close, spring.call, spring.call, spring.close)

// ---- 快樂頌 ----
const ode = {
  a: 'F#4/4 F#4 G4 A4|A4/4 G4 F#4 E4|D4/4 D4 E4 F#4|F#4/6 E4/2 E4/8',
  b: 'F#4/4 F#4 G4 A4|A4/4 G4 F#4 E4|D4/4 D4 E4 F#4|E4/6 D4/2 D4/8',
  mid: 'E4/4 E4 F#4 D4|E4/4 F#4/2 G4 F#4/4 D4|E4/4 F#4/2 G4 F#4/4 E4|D4/4 E4 A3 F#4',
  last: '~/4 F#4 G4 A4|A4/4 G4 F#4 E4|D4/4 D4 E4 F#4|E4/6 D4/2 D4/8'
}

// ---- 給愛麗絲（原曲 3/8，兩小節併成一個三拍小節）----
const elise = {
  a: 'E5/1 D#5 E5 B4 D5 C5 A4/2 r/1 C4 E4 A4',
  b: 'B4/2 r/1 E4 G#4 B4 C5/2 r/1 E4 E5 D#5',
  c: 'B4/2 r/1 E4 C5 B4 A4/4 E5/1 D#5',
  d: 'B4/2 r/1 E4 C5 B4 A4/2 r/1 B4 C5 D5',
  e: 'E5/3 G4/1 F5 E5 D5/3 F4/1 E5 D5',
  f: 'C5/3 E4/1 D5 C5 B4/2 r/1 E4 E5 r',
  g: 'r/1 E5 E6 r/2 D#5/1 E5 r/2 D#5/1 E5 D#5',
  z: 'B4/2 r/1 E4 C5 B4 A4/6'
}
const eliseA = bars(elise.a, elise.b, elise.a, elise.c, elise.a, elise.b, elise.a, elise.z)

// ---- 土耳其進行曲（原曲 2/4，兩小節併成一小節）----
const turk = {
  a: 'C5/4 D5/1 C5 B4 C5 E5/4 F5/1 E5 D#5 E5|B5/1 A5 G#5 A5 B5 A5 G#5 A5 C6/4 A5/2 C6',
  b: 'B5/2 A5 G5 A5 B5 A5 G5 A5|B5/2 A5 G5 F#5 E5/4 B4/1 A4 G#4 A4',
  c: 'G5/2 G5 A5/1 G5 F5 E5 D5/4 E5/2 F5|G5/2 G5 A5/1 G5 F5 E5 D5/4 C5/2 D5',
  d: 'E5/2 E5 F5/1 E5 D5 C5 B4/4 C5/2 D5|E5/2 E5 F5/1 E5 D5 C5 B4/4 B4/1 A4 G#4 A4',
  e: 'C5/4 D5/1 C5 B4 C5 E5/4 F5/1 E5 D#5 E5|B5/1 A5 G#5 A5 B5 A5 G#5 A5 C6/4 A5/2 B5',
  f: 'C6/2 B5 A5 G#5 A5 E5 F5 D5|C5/4 B4 A4/8',
  g: 'C#6/4 A5/2 B5 C#6 B5 A5 G#5|F#5/2 G#5 A5 B5 G#5 E5 A5 B5',
  h: 'C#6/4 A5/2 B5 C#6 B5 A5 G#5|F#5/2 B5 G#5 E5 A5/4 A5/2 B5',
  i: 'C#6/4 A5/2 B5 C#6 B5 A5 G#5|F#5/2 B5 G#5 E5 A5/8'
}

// ---- 小夜曲 ----
const night = {
  a: 'G5/4 r/2 D5 G5/4 r/2 D5|G5/2 D5 G5 B5 D6/4 r|C6/4 r/2 A5 C6/4 r/2 A5|C6/2 A5 F#5 A5 D5/4 r',
  up: 'D5/4 r/2 A4 D5/4 r/2 A4|D5/2 A4 D5 F#5 A5/4 r|G5/4 r/2 E5 G5/4 r/2 E5|G5/2 E5 C#5 E5 A4/4 r',
  b: 'G5/4 G5/6 B5/2 A5 G5|G5/2 F#5 F#5/6 A5/2 C6 F#5',
  c: 'A5/2 G5 G5/6 B5/2 A5 G5'
}

// ---- 天鵝湖 ----
const swan = 'F#5/8 B4/2 C#5 D5 E5|F#5/6 D5/2 F#5/6 D5/2|F#5/6 B4/2 D5 B4 G4 D5'
const swanA = bars(swan, 'B4/10 E5/2 D5 C#5', swan, 'B4/16')

// ---- 命運 ----
const fate = {
  a: 'r/2 G4 G4 G4 Eb4/8|r/2 F4 F4 F4 D4/8|r/2 G4 G4 G4 Eb4 Ab4 Ab4 Ab4|G4/2 Eb5 Eb5 Eb5 C5/8',
  b: 'r/2 G4 G4 G4 D4 Ab4 Ab4 Ab4|G4/2 F5 F5 F5 D5/8|r/2 G5 G5 F5 Eb5 G5 G5 F5',
  horn: 'r/2 Bb4 Bb4 Bb4 Eb5/8|F5/8 Bb4',
  song: 'Bb4/4 Eb5 D5 Eb5|F5/4 C5 C5 Bb4'
}

// ---- 威廉泰爾 ----
const tell = {
  a: 'B4/2 B4/1 B4 B4/2 B4/1 B4 E5/2 F#5 G#5 B4/1 B4|B4/2 B4/1 B4 E5/2 G#5/1 G#5 F#5/2 D#5 B4 B4/1 B4',
  b: 'B4/2 B4/1 B4 B4/2 B4/1 B4 E5/2 F#5 G#5 E5/1 G#5|B5/5 A5/1 G#5 F#5 E5/2 G#5 E5 B4/1 B4'
}
const tellA = twice(bars(tell.a, tell.b))

// ---- 康康舞曲 ----
const cancan = 'D5/8 E5/2 G5 F#5 E5|A5/4 A5 A5/2 B5 F#5 G5|E5/4 E5 E5/2 G5 F#5 E5'
const cancanA = bars(cancan, 'D5/2 D6 C#6 B5 A5 G5 F#5 E5', cancan, 'D5/2 A5 E5 F#5 D5/8')

// ---- 山魔王的宮殿 ----
const king = {
  a: 'B3/2 C#4 D4 E4 F#4 D4 F#4/4|F4/2 C#4 F4/4 E4/2 C4 E4/4|B3/2 C#4 D4 E4 F#4 D4 F#4 B4|A4/2 F#4 D4 F#4 A4/8',
  b: 'F#4/2 G#4 A#4 B4 C#5 A#4 C#5/4|D5/2 A#4 D5/4 C#5/2 A#4 C#5/4|F#4/2 G#4 A#4 B4 C#5 A#4 C#5/4|D5/2 A#4 D5/4 C#5/8'
}

// ---- 大黃蜂的飛行 ----
const bee = {
  fall: 'E6/1 D#6 D6 C#6 D6 C#6 C6 B5 C6 B5 Bb5 A5 Ab5 G5 F#5 F5|E5/1 D#5 D5 C#5 D5 C#5 C5 B4 C5 B4 Bb4 A4 Ab4 G4 F#4 F4',
  a: 'E5/1 D#5 D5 C#5 C5 F5 E5 D#5 E5 D#5 D5 C#5 C5 C#5 D5 D#5',
  b: 'A5/1 G#5 G5 F#5 F5 Bb5 A5 G#5 A5 G#5 G5 F#5 F5 F#5 G5 G#5',
  rise: 'E5/1 F5 F#5 G5 G#5 A5 Bb5 B5 C6 C#6 D6 Eb6 E6/4'
}

// verse 合奏、bridge 變奏、finale 最終樂章，各八小節；出題對決用合奏的和弦
export const SONGS = [
  {
    name: '卡農', by: '帕海貝爾', bpm: 116, bass: 'walk', lead: 'strings',
    verse: { chords: twice(canonChords), tune: 'F#5/8 E5|D5/8 C#5|B4/8 A4|B4/8 C#5|D5/4 F#5 A5 G5|F#5/4 D5 F#5 E5|D5/4 B4 D5 A5|G5/4 B5 A5 G5' },
    bridge: { chords: twice(canonChords), tune: bars(...canonRun) },
    finale: { chords: twice(canonChords), tune: bars('D5/2 C#5 D5 D4 C#4 A4 E4 F#4|D4/2 D5 C#5 B4 C#5 F#5 A5 B5|G5/2 F#5 E5 G5 F#5 E5 D5 C#5|B4/2 A4 G4 F#4 E4 G4 F#4 E4', canonRun[0], canonRun[3]) }
  },
  {
    name: '四季・春', by: '韋瓦第', bpm: 108, bass: 'walk', lead: 'strings',
    verse: { pickup: 'E5/2', chords: 'E|E|A B|E|E|A B|E A|A E', tune: bars(springA, spring.dance, spring.fall) },
    bridge: { pickup: 'E5/2', chords: 'E A|E A|A E|E A|E A|A E|A B|E', tune: bars(spring.dance, spring.dance, spring.fall, spring.dance, spring.dance, spring.fall, 'C#6/2 B5 A5 G#5 F#5/8', 'E5/14 r/2') },
    finale: { pickup: 'E5/2', chords: 'E|E|A B|E|E|A B|A B|E', tune: bars(springA, spring.fall, 'E5/16') }
  },
  {
    name: '快樂頌', by: '貝多芬', bpm: 132, bass: 'walk', lead: 'brass',
    verse: { chords: 'D|A|D|D A|D|A|D|A D', tune: bars(ode.a, ode.b), shift: 12 },
    bridge: { chords: 'A D|A D|A D|A|D|A|D|A D', tune: bars(ode.mid, ode.last), shift: 12 },
    finale: { chords: 'D|A|D|D A|D|A|D|A D', tune: bars(ode.a, ode.b), shift: 12 }
  },
  {
    name: '給愛麗絲', by: '貝多芬', bpm: 100, beats: 3, bass: 'waltz', lead: 'pluck',
    verse: { pickup: 'E5/1 D#5', chords: 'E Am|E Am|E Am|E Am|E Am|E Am|E Am|E Am', tune: eliseA },
    bridge: { chords: 'E Am|C G|Am E|E|E Am|E Am|E Am|E Am', tune: bars(elise.d, elise.e, elise.f, elise.g, elise.a, elise.b, elise.a, elise.z) },
    finale: { pickup: 'E5/1 D#5', chords: 'E Am|E Am|E Am|E Am|E Am|E Am|E Am|E Am', tune: eliseA }
  },
  {
    name: '小夜曲', by: '莫札特', bpm: 132, bass: 'offbeat', lead: 'strings',
    verse: { chords: 'G|G|D|D|G|D|G|D', tune: bars(night.a, night.b, night.c, 'G5/2 F#5 F#5/6 A5/2 C6 F#5') },
    bridge: { chords: 'D|D|A|A|G|D|G|D', tune: bars(night.up, night.b, night.c, 'G5/2 F#5 F#5/6 A5/2 C6 F#5') },
    finale: { chords: 'G|G|D|D|G|D|G|D G', tune: bars(night.a, night.b, night.c, 'G5/2 F#5 A5 F#5 G5/8') }
  },
  {
    name: '藍色多瑙河', by: '小約翰史特勞斯', bpm: 138, beats: 3, bass: 'waltz', lead: 'strings',
    verse: { pickup: 'D4/4', chords: 'D|D|D|D|D|A|A|A', tune: 'D4/4 F#4 A4|A4/8 A5/4|A5/4 r F#5|F#5/4 r D4|D4/4 F#4 A4|A4/8 A5/4|A5/4 r G5|G5/4 r r' },
    bridge: { pickup: 'C#4/4', chords: 'A|A|A|A|A|A|D|D', tune: 'C#4/4 E4 B4|B4/8 B5/4|B5/4 r G5|G5/4 r C#4|C#4/4 E4 B4|B4/8 B5/4|B5/4 r F#5|F#5/4 r r' },
    finale: { pickup: 'D4/4', chords: 'D|D|D|D|D|A|A|D', tune: 'D4/4 F#4 A4|D5/8 D6/4|D6/4 r A5|A5/4 r r|F#5/8 D5/4|F#4/8 E4/4|B4/8 A4/4|D5/12' }
  },
  {
    name: '天鵝湖', by: '柴可夫斯基', bpm: 112, bass: 'gallop', lead: 'strings',
    verse: { chords: 'Bm|Bm|G|Em Bm|Bm|Bm|G|Bm', tune: swanA },
    bridge: { chords: 'Bm|Bm|G|Em Bm|Bm|Bm|G|Bm', tune: swanA, shift: -12 },
    finale: { chords: 'Bm|Bm|G|Em Bm|Bm|Bm|G|Bm', tune: swanA }
  },
  {
    name: '土耳其進行曲', by: '莫札特', bpm: 126, bass: 'offbeat', lead: 'pluck',
    verse: { pickup: 'B4/1 A4 G#4 A4', chords: 'Am|Am|Em|Em|Am|Am|Em|Em', tune: twice(bars(turk.a, turk.b)) },
    bridge: { pickup: 'E5/2 F5', chords: 'C G|C G|Am E|Am E|Am|Am|F E|E Am', tune: bars(turk.c, turk.d, turk.e, turk.f) },
    finale: { pickup: 'A5/2 B5', chords: 'A|D E|A|E A|A|D E|A|E A', tune: bars(turk.g, turk.h, turk.g, turk.i) }
  },
  {
    name: '命運交響曲', by: '貝多芬', bpm: 144, bass: 'gallop', lead: 'brass', tight: true,
    verse: { chords: 'Cm|G|Cm|Cm|G|G|Cm G|Cm', tune: bars(fate.a, fate.b, 'Eb5/2 G5 G5 F5 Eb5/4 C5') },
    bridge: { chords: 'Eb|Bb|Eb|Bb Eb|Eb|Bb Eb|Eb|Bb Eb', tune: bars(fate.horn, fate.song, fate.song, fate.song) },
    finale: { chords: 'Cm|G|Cm|Cm|G|G|Cm G|G Cm', tune: bars(fate.a, fate.b, 'Eb5/2 G5 F5 D5 C5/8') }
  },
  {
    name: '威廉泰爾序曲', by: '羅西尼', bpm: 144, bass: 'gallop', lead: 'brass', tight: true,
    verse: { pickup: 'B4/1 B4', chords: 'E|E B|E|B E|E|E B|E|B E', tune: tellA },
    bridge: { pickup: 'B4/1 B4', chords: 'E|E B|E|B E|E|E B|E|B E', tune: tellA, shift: -12 },
    finale: { pickup: 'B4/1 B4', chords: 'E|E B|E|B E|E|E B|E|B E', tune: tellA }
  },
  {
    name: '康康舞曲', by: '奧芬巴哈', bpm: 144, bass: 'offbeat', lead: 'brass', tight: true,
    verse: { chords: 'D A|D|A|D A|D A|D|A|A D', tune: cancanA },
    bridge: { chords: 'D A|D|A|D A|D A|D|A|A D', tune: cancanA, shift: -12 },
    finale: { chords: 'D A|D|A|D A|D A|D|A|A D', tune: cancanA }
  },
  {
    name: '山魔王的宮殿', by: '葛利格', bpm: 138, bass: 'offbeat', lead: 'pluck', tight: true,
    verse: { chords: 'Bm|F C|Bm|D|F#|F#|F#|F#', tune: bars(king.a, king.b) },
    bridge: { chords: 'Bm|F C|Bm|D|F#|F#|F#|F#', tune: bars(king.a, king.b), shift: 12 },
    finale: { chords: 'Bm|F C|Bm|D|Bm|F C|Bm|F# Bm', tune: bars(king.a, 'B3/2 C#4 D4 E4 F#4 D4 F#4/4|F4/2 C#4 F4/4 E4/2 C4 E4/4|B3/2 C#4 D4 E4 F#4 D4 F#4 B4|A4/2 F#4 A4 F#4 B4/8'), shift: 12 }
  },
  {
    name: '大黃蜂的飛行', by: '林姆斯基高沙可夫', bpm: 140, bass: 'gallop', lead: 'pluck',
    verse: { chords: 'Am|Am|Am|Am|Dm|Dm|Am|Am', tune: bars(bee.fall, bee.a, bee.a, bee.b, bee.b, bee.a, bee.a) },
    bridge: { chords: 'Am|Am|Dm|Dm|Am|Am|Am|Am', tune: bars(bee.a, bee.a, bee.b, bee.b, bee.a, bee.a, bee.fall) },
    finale: { chords: 'Am|Am|Am|Am|Dm|Dm|Am|Am', tune: bars(bee.fall, bee.a, bee.a, bee.b, bee.b, bee.a, bee.rise) }
  },
  // 原創曲：chords 為 [根音（與主音的半音差）, 是否小三和弦]，旋律由種子決定
  { name: '月夜疾走', by: '原創', bpm: 128, key: 57, scale: [0, 2, 3, 5, 7, 8, 10], chords: [[0, 1], [8, 0], [3, 0], [10, 0]], bass: 'gallop' },
  { name: '霓虹王座', by: '原創', bpm: 138, key: 62, scale: [0, 2, 3, 5, 7, 8, 10], chords: [[0, 1], [8, 0], [10, 0], [7, 1]], bass: 'offbeat' },
  { name: '星屑進行曲', by: '原創', bpm: 120, key: 60, scale: [0, 2, 4, 5, 7, 9, 11], chords: [[0, 0], [7, 0], [9, 1], [5, 0]], bass: 'walk' }
]
