<template>
  <ArcadeGame :game="game" class="game08" />
</template>

<script setup>
import ArcadeGame from '@/shared/arcade/ArcadeGame.vue'
import { assetUrl } from '@/utils/assetUrl'
import { createBot } from './bot'
import { createSim, GROUND, multOf, RULES } from './sim'
import { play } from './sounds'
import { createView } from './view'

const RUMBLE = { boom: [0.9, 320], dash: [0.7, 200], shot: [0.4, 120], stomp: [0.5, 140] }

let told = false // 每場只解說一次點單

const game = {
  id: 'game08',
  title: '接水果大作戰',
  heading: '搶水果，送回自己的果汁攤',
  blurb: `接到的水果要送回自己的攤位才算分。一次送 5 顆分數 ×2，送 10 顆 ×3，但貪心就容易被撞翻。`,
  goText: '開搶！',
  overText: '時間到！',
  theme: { pixel: true, page: '#1c1444', chip: '#4a3a86' },
  portraits: [1, 2].map((i) => assetUrl(`/assets/G08/pixel/face${i}.png`)),
  controls: [
    ['left right', '移動，用籃子接水果'],
    ['up', '跳躍，踩對手的頭能偷走 2 顆'],
    ['attack', '衝撞，把對手籃子撞翻'],
    ['power', '丟出最上面的水果或炸彈'],
    ['down', '地面上：抱緊籃子擋衝撞。平台上：跳下去']
  ],
  duoGoal: '接水果，再走回自己顏色的攤位交貨才算分',
  solo: {
    goal: '接水果，再走回左邊的紅色攤位交貨才算分',
    strip: { bottom: '14cqh' }, // 開場按鍵列避開畫面上的資訊
    keys: { left: 'left', right: 'right', jump: 'space up', down: 'down', attack: 'a', power: 's' },
    controls: [
      ['left right', '移動，用籃子接水果'],
      ['down', '地面上：抱緊籃子擋衝撞。平台上：跳下去'],
      ['space', '跳躍，踩對手的頭能偷走 2 顆'],
      ['a', '衝撞，把對手籃子撞翻'],
      ['s', '丟出最上面的水果或炸彈']
    ]
  },
  tips: [
    '中央木牌是點單：先送回 3 顆指定水果的人，多拿 120 分。看對手的燈號，在他送到之前撞翻他。',
    '對手衝過來時按「下」抱緊籃子，會把他彈開，換他掉水果。抱著時接不到水果，也擋不住踩頭和丟擲。',
    '籃子越滿走得越慢。衝撞落空會煞車一下，別亂衝。被撞出來的水果兩個人都可以再接。',
    '接到炸彈別慌，馬上丟給對手。對手也可以接住再丟回來，引線會越來越短。',
    '大西瓜落地後，用衝撞、踩踏或丟水果打破它，會噴出一大堆水果。',
    '最後 20 秒是狂熱果雨，送回攤位的分數加倍。時間到時還在籃子裡的水果不算分。'
  ],
  touch: {
    stick: 'x',
    help: [['左邊滑動', '移動，用籃子接水果'], ['跳', '踩對手的頭能偷走 2 顆'], ['衝撞', '把對手的籃子撞翻'], ['抱緊', '擋下衝撞；在平台上是跳下去'], ['丟出', '丟最上面的水果或炸彈']],
    buttons: [
      { keys: ['jump'], text: '跳' },
      { keys: ['attack'], text: '衝撞' },
      { keys: ['down'], text: (sim, i) => (sim.cats[i].ground && sim.cats[i].y < GROUND - 1 ? '跳下' : '抱緊') },
      { keys: ['power'], text: '丟出', show: (sim, i) => sim.cats[i].basket.length > 0 || !!sim.cats[i].bomb, lit: (sim, i) => !!sim.cats[i].bomb }
    ]
  },
  createSim,
  createBot,
  createView,
  hud: (sim) => ({
    clock: sim.sudden ? '驟死' : Math.ceil(sim.left),
    hurry: sim.frenzy,
    plates: sim.cats.map((c) => {
      const n = c.basket.length
      return {
        value: c.score,
        gauge: (n / RULES.capacity) * 100,
        note: n ? `${n} / ${RULES.capacity} 顆　×${multOf(n) * (sim.frenzy ? 2 : 1)}` : '籃子是空的'
      }
    })
  }),
  gaugeName: '籃子裝載量',
  result: (sim) => {
    const [a, b] = sim.cats
    const row = (label, k) => ({ label, a: a.stats[k], b: b.stats[k] })
    return {
      scores: [a.score, b.score],
      rows: [
        { label: '總分', a: a.score, b: b.score },
        row('接到水果', 'caught'),
        row('單次最高', 'best'),
        row('打掉對手', 'knocked'),
        row('擋下衝撞', 'guards'),
        row('完成點單', 'orders')
      ]
    }
  },
  onEvent(e, ctx) {
    play(e, ctx)
    const { say, audio, slowMo, rumble } = ctx
    switch (e.type) {
      case 'hurt': rumble(e.id, ...RUMBLE[e.how]); break
      case 'clash': rumble(0, 0.6, 150); rumble(1, 0.6, 150); break
      case 'guard': rumble(e.id, 0.4, 120); rumble(e.by, 0.9, 260); break
      case 'order': if (!told) { told = true; say('點單來了！送回 3 顆就加分', 'small', 1800) } break
      case 'count': told = false; break
      case 'gotBomb': rumble(e.id, 0.5, 260); break
      case 'melon': say('大西瓜來了！', 'small', 1300); break
      case 'melonBurst': slowMo(0.4, 0.35); break
      case 'banked': if (e.mult > 2) slowMo(0.5, 0.25); break
      case 'frenzy': say('狂熱果雨 分數加倍！', 'small', 1700); audio.setHot(true); ctx.sfx.go(); break
      case 'sudden': say('驟死戰！搶下黃金果', 'small', 1800); ctx.sfx.go(); break
      case 'final': slowMo(0.25, 1); break
      default:
    }
  }
}
</script>

<style scoped>
/* 計分牌放在畫面底部的泥土層，不擋住枝頭上即將掉落的水果 */
.game08 :deep(.plate) { top: auto; bottom: 1cqh; width: 60cqh; padding: 0.6cqh 1cqh; grid-template-columns: 9cqh 1fr auto; gap: 0.3cqh 1.2cqh; }
.game08 :deep(.plate-2) { grid-template-columns: auto 1fr 9cqh; }
.game08 :deep(.portrait) { width: 9cqh; height: 9cqh; }
.game08 :deep(.plate-name) { font-size: 2.3cqh; }
.game08 :deep(.pct) { font-size: 7.4cqh; }
.game08 :deep(.gauge), .game08 :deep(.gauge.full) { height: 2cqh; }
.game08 :deep(.note) { font-size: 2.5cqh; min-height: 1.1em; }
/* 手機：底部留給搖桿和按鍵，計分牌移到上方兩角 */
.game08.phone :deep(.plate) { top: 6px; bottom: auto; width: 176px; padding: 4px 8px; grid-template-columns: 34px 1fr auto; gap: 1px 7px; }
.game08.phone :deep(.plate-2) { grid-template-columns: auto 1fr 34px; }
.game08.phone :deep(.portrait) { width: 34px; height: 34px; }
.game08.phone :deep(.pct) { font-size: 24px; }
.game08.phone :deep(.plate-name) { font-size: 12px; }
.game08.phone :deep(.note) { font-size: 11px; white-space: nowrap; }
</style>
