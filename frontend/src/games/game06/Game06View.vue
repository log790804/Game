<template>
  <ArcadeGame :game="game" />
</template>

<script setup>
import { onBeforeUnmount } from 'vue'
import ArcadeGame from '@/shared/arcade/ArcadeGame.vue'
import { assetUrl } from '@/utils/assetUrl'
import { createSim, JAMS } from './sim'
import { createBot } from './bot'
import { createMusic } from './music'
import { createRhythmInput } from './input'
import { createScene } from './render/scene'

// 兩位玩家的軌道都在鍵盤中排，同時按多鍵時較不會漏鍵
const keys = [
  { l0: ['KeyA'], l1: ['KeyS'], l2: ['KeyD'], l3: ['KeyF'], skill: ['KeyW', 'KeyE'] },
  { l0: ['KeyJ'], l1: ['KeyK'], l2: ['KeyL'], l3: ['Semicolon'], skill: ['KeyI', 'KeyO'] }
]
const SKILL_KEYS = ['干擾 W', '干擾 I']

const music = createMusic()
onBeforeUnmount(music.dispose)
let shell = null // 開始對戰後才會拿到，用來讀取靜音狀態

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
    ['lanes', '音符落到光圈時按下'],
    ['skill', '能量滿時干擾對手']
  ],
  tips: [
    '長條音符要按住，到尾端再放開。亂按會拉低這個小節的評價。',
    '金色長音符按哪一軌都可以，兩人比誰更接近拍點，贏的人直接出手。',
    '「出題對決」時，你按下的節奏會在一小節後飛到對手軌道。踩準八分拍的音符會變成強化音符，漏接更痛。',
    '接題時一個都不漏就能反擊，全部完美傷害更高。',
    '能量滿了可以立刻干擾對手，也可以留著：被干擾時再放，會把干擾彈回去。'
  ],
  createSim,
  createBot,
  createInput: createRhythmInput,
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
    const left = Math.max(0, Math.ceil(sim.chart.total - Math.max(0, sim.song)))
    return {
      clock: left,
      hurry: sim.chart.bars[sim.bar]?.kind === 'finale',
      plates: sim.players.map((p, i) => ({ value: Math.ceil(p.hp), hp: p.hp, hpMax: 100, heat: (100 - p.hp) * 1.5, gauge: Math.floor(p.gauge), ready: p.jam ? '反彈！' : SKILL_KEYS[i] }))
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
      case 'judge': music.note(e.id, e.pitch, e.grade, e.len); break
      case 'write': music.note(e.id, e.pitch ?? 69, e.charged ? 'perfect' : 'good'); break
      case 'duelHit': music.note(e.id, e.pitch, e.grade, 0.5); break
      case 'miss': case 'holdBreak': music.slip(e.id); break
      case 'section':
        if (e.kind === 'intro') say(`♪ ${ctx.sim.chart.song.name}`, 'small', 2200)
        if (e.kind === 'call') say('出題對決！', 'hot', 1300)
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
