<template>
  <ArcadeGame :game="game" class="game06" />
</template>

<script setup>
import { onBeforeUnmount } from 'vue'
import { withKey } from '@/shared/arcade/solo'
import ArcadeGame from '@/shared/arcade/ArcadeGame.vue'
import { assetUrl } from '@/utils/assetUrl'
import { createSim as createRules, JAMS } from './sim'
import { createBot } from './bot'
import { LEVELS, SONGS } from './chart'
import { createMusic } from './music'
import { createRhythmInput } from './input'
import { createScene } from './render/scene'

// 兩位玩家的軌道都在鍵盤中排，同時按多鍵時較不會漏鍵
const keys = [
  { l0: ['KeyA'], l1: ['KeyS'], l2: ['KeyD'], l3: ['KeyF'], skill: ['KeyW', 'KeyE'] },
  { l0: ['KeyJ'], l1: ['KeyK'], l2: ['KeyL'], l3: ['Semicolon'], skill: ['KeyI', 'KeyO'] }
]

const plates = (sim) => sim.players.map((p, i) => ({ value: Math.ceil(p.hp), hp: p.hp, hpMax: 100, heat: (100 - p.hp) * 1.5, gauge: Math.floor(p.gauge), ready: p.jam ? '反彈！' : withKey('干擾', i, ['W', 'I'], '空白鍵') }))

const music = createMusic()
// 鍵盤與觸控在按下時已經響過，這裡只補電腦和手把的鼓聲
const hitSound = (e, v = 0.7) => { if (!e.exact) music.tap(e.id, e.lane, v) }
onBeforeUnmount(music.dispose)
let shell = null // 開始對戰後才會拿到，用來讀取靜音狀態

// 自動校正延遲：兩人都習慣性偏快或偏慢時，多半是喇叭或螢幕延遲，慢慢把判定移過去
const LAG_KEY = 'game06.lag'
let lag = 0
try { lag = Math.max(-0.08, Math.min(0.08, Number(localStorage.getItem(LAG_KEY)) || 0)) } catch { /* 無法存取時從零開始 */ }
let drift = [null, null]
function calibrate(e, sim) {
  // 電腦玩家沒有確切按鍵時間，不列入
  if (!e.exact) return
  const d = (drift[e.id] ??= { avg: 0, n: 0 })
  d.n += 1
  d.avg += (e.err - d.avg) / Math.min(d.n, 16)
  const list = drift.filter(Boolean)
  if (list.some((x) => x.n < 12)) return
  const same = list.every((x) => Math.sign(x.avg) === Math.sign(list[0].avg))
  if (!same) return
  const shift = Math.sign(list[0].avg) * Math.min(...list.map((x) => Math.abs(x.avg))) * 0.12
  lag = Math.max(-0.08, Math.min(0.08, lag + shift))
  list.forEach((x) => { x.avg -= shift })
  sim.lag = lag
}
function saveLag() {
  try { localStorage.setItem(LAG_KEY, lag.toFixed(4)) } catch { /* 忽略 */ }
}
function createSim(options) {
  const sim = createRules(options)
  sim.lag = lag
  return sim
}

const game = {
  id: 'game06',
  title: '節奏大師對戰',
  theme: { pixel: true, page: '#1c1238', chip: '#3d2a6e' },
  portraits: [1, 2].map((i) => assetUrl(`/assets/G19/pixel/face${i}.png`)),
  heading: '踩準節拍，打倒對手',
  blurb: '每小節比誰更準，準的人就在重拍上出手。先把對手體力打光，或撐到曲終時體力較高的人獲勝。',
  goText: '音樂，起！',
  overText: '演奏結束！',
  gaugeName: '干擾技能量',
  ownMusic: true,
  keys,
  keyNames: [
    { lanes: 'A S D F', skill: 'W' },
    { lanes: 'J K L ;', skill: 'I' }
  ],
  pad: { l0: [14], l1: [15], l2: [2], l3: [1], skill: [4, 5, 6, 7] },
  controls: [
    ['lanes', '音符落到光圈時按下；選歌時依序是上一首、下一首、選定、隨機'],
    ['skill', '能量滿時干擾對手']
  ],
  solo: {
    strip: { maxWidth: '50%' }, // 開場按鍵列避開畫面上的資訊
    keys: { l0: 'a left', l1: 's down', l2: 'd up', l3: 'f right', skill: 'space' },
    controls: [
      ['a s d f', '由左到右四條軌道，音符落到光圈時按下'],
      ['left down up right', '同樣四條軌道，兩隻手可以輪流按'],
      ['space', '能量滿時干擾對手'],
      ['a s d f', '選歌：上一首、下一首、選定、隨機']
    ]
  },
  tips: [
    `收錄卡農、四季・春、小星星、茉莉花等 ${SONGS.length} 首曲子，音符就跟著主旋律走。翻到哪首就會試聽哪首，星星越多越難。`,
    '大顆的音符能量加成。寬版的金色長條是連打音符，什麼鍵都行，在它結束前敲越多下越好。',
    '開場先選歌，再各選各的難度。輕鬆的音符少、判定寬、受傷也輕，新手和高手也能一起打；狂熱的音符最多，留給想挑戰的人。',
    '長條音符要按住，到尾端再放開。亂按會拉低這個小節的評價。',
    '金色長音符按哪一軌都可以，兩人比誰更接近拍點，贏的人直接出手。',
    '「出題對決」時，你按下的節奏會在一小節後飛到對手軌道。踩準八分拍的音符會變成強化音符，漏接更痛。',
    '接題時一個都不漏就能反擊，全部完美傷害更高。',
    '「力拼連打」時什麼鍵都能按，按得越快越能把光束推向對手。全曲最後一顆金色音符是決勝一擊，傷害加倍。',
    '準度會自動配合喇叭和螢幕的延遲，看到「快了」「慢了」就跟著微調。',
    '能量滿了可以立刻干擾對手，也可以留著：被干擾時再放，會把干擾彈回去。'
  ],
  touch: {
    layout: 'lanes',
    help: [['四個色塊', '左右拇指各管兩軌，音符落到光圈時按'], ['長條', '按住，到尾端再放開'], ['金色長音符', '按哪一塊都可以'], ['干擾', '能量滿時出現，擾亂對手']],
    buttons: [
      ...[0, 1, 2, 3].map((l) => ({ keys: [`l${l}`], text: (sim, i) => (sim.phase !== 'pick' ? '' : [['上首', '下首', '選定', '隨機'][l], [...LEVELS.map((v) => v.name), '重選'][l], ''][sim.pick.step[i]]) })),
      { keys: ['skill'], text: '干擾', super: true }
    ]
  },
  createSim,
  // 電腦對手調弱：實際表現約為調整前的八成
  createBot: (id, o) => createBot(id, { ...o, level: o.level * 0.73 }),
  createInput: (bindings, options) => createRhythmInput(bindings, options, (id, key) => {
    const sim = shell?.sim
    if (key[0] === 'l' && sim?.phase === 'fight' && !(sim.hold > 0)) music.tap(id, Number(key[1]))
  }),
  createView(THREE, canvas, options) {
    const view = createScene(THREE, canvas, options)
    const { frame } = view
    view.frame = (sim, dt, alpha, real) => {
      const time = frame(sim, dt, alpha, real)
      music.sync(sim, time, shell?.audio.muted)
    }
    return view
  },
  hud: (sim) => {
    if (sim.phase === 'pick') return { clock: Math.max(0, Math.ceil(sim.pick.left)), hurry: sim.pick.left < 5, plates: plates(sim) }
    const left = Math.max(0, Math.ceil(sim.chart.total - Math.max(0, sim.song)))
    return {
      clock: left,
      hurry: sim.chart.bars[sim.bar]?.kind === 'finale',
      plates: plates(sim)
    }
  },
  result: (sim) => {
    const [a, b] = sim.players
    const row = (label, f) => ({ label, a: f(a), b: f(b) })
    return {
      scores: [Math.ceil(a.hp), Math.ceil(b.hp)],
      rows: [
        row('剩餘體力', (p) => Math.ceil(p.hp)),
        row('演奏分數', (p) => p.score),
        row('完美', (p) => p.stats.perfect),
        row('最長連擊', (p) => p.stats.maxCombo),
        row('金色對決', (p) => p.stats.duels)
      ]
    }
  },
  onPause(ctx) {
    ctx.sim.pauseSong()
    music.stop()
  },
  onEvent(e, ctx) {
    const { say, sfx: s, rumble, cutin } = ctx
    shell = ctx
    switch (e.type) {
      // 新的一場：倒數時先備妥音訊，開始後才會出聲
      case 'count': music.start(ctx.sim); break
      case 'resume':
        if (e.n === 3) music.start(ctx.sim)
        say(String(e.n), 'count', 450)
        s.tick()
        break
      case 'pickOpen': drift = [null, null]; music.start(ctx.sim); say('選歌！', 'start', 1000); break
      case 'pick': music.tick(); break
      case 'picked': s.go(); say(`${e.split ? '抽中' : '♪'} ${e.song}`, 'small', 1200); break
      case 'mashSoon': say('力拼！', 'hot', 700); break
      case 'mashStart': say('連打！', 'start', 600); s.go(); break
      case 'mash': hitSound(e); music.mash(e.id, ctx.sim.mash?.tug ?? 0); break
      case 'mashEnd': s.boom(); break
      case 'finalSoon': say('決勝一擊！', 'hot', 1200); break
      case 'over': saveLag(); break
      case 'stray': hitSound(e, 0.5); break
      case 'roll': hitSound(e); break
      case 'rollEnd': if (e.full) s.full(); break
      case 'judge': calibrate(e, ctx.sim); hitSound(e); music.accent(e.id, e.big, e.grade); if (e.echo) music.note(e.id, e.pitch); break
      case 'write': if (!e.auto) { hitSound(e); music.note(e.id, e.pitch, e.charged ? 1 : 0.7) } break
      case 'duelHit': hitSound(e); music.accent(e.id, true, e.grade); break
      case 'miss': case 'holdBreak': music.slip(e.id); break
      case 'section':
        if (e.kind === 'intro') say(`♪ ${ctx.sim.chart.song.name}`, 'small', 2200)
        if (e.kind === 'call') say(ctx.sim.chart.bars[ctx.sim.bar].writer === 2 ? '同時出題！' : '出題對決！', 'hot', 1300)
        if (e.kind === 'bridge') say('變奏！', 'hot', 1100)
        if (e.kind === 'finale') { say('最終樂章！', 'hot', 1500); s.go() }
        break
      case 'windup': s.swing(); break
      case 'hit':
        s.hit(e.k)
        rumble(e.id, 0.3 + e.k * 0.6, 90 + e.k * 200)
        if (e.last) { music.stop(); s.ko() }
        break
      case 'clash': s.clash(); break
      case 'duel': if (e.winner >= 0) s.parry(); break
      case 'reflect': if (e.flawless) s.full(); break
      case 'skill': s.superStart(); cutin(e.id, e.bounced ? `反彈${JAMS[e.kind]}！` : `${JAMS[e.kind]}干擾！`); break
      case 'gaugeFull': s.full(); break
      default:
    }
  }
}
</script>

<style scoped>
/* 手機：大字放在決鬥台上方，不蓋住落下的音符 */
.game06.phone :deep(.callout) { padding: 0 0 26cqh 46%; font-size: 9cqh; --w: 1.6cqh; }
.game06.phone :deep(.callout.count) { font-size: 18cqh; }
.game06.phone :deep(.cutin) { left: 50%; bottom: 40%; font-size: 8cqh; --w: 1.4cqh; }
</style>
