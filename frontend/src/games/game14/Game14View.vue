<template>
  <ArcadeGame :game="game" class="game14" />
</template>

<script setup>
import { withKey } from '@/shared/arcade/solo'
import ArcadeGame from '@/shared/arcade/ArcadeGame.vue'
import { assetUrl } from '@/utils/assetUrl'
import { isTouch } from '@/shared/touch/device'
import { createAimInput } from './aim'
import { createBot } from './bot'
import { createSim, RULES } from './sim'
import { play } from './sounds'
import { createView } from './render/view'

const ITEM_TEXT = { ink: '潑墨！', ice: '冰凍！' }
const pendingOf = (b) => b.pending.reduce((n, p) => n + p.n, 0)

let canvas = null
let view = null

const game = {
  id: 'game14',
  title: '泡泡龍對戰',
  theme: { pixel: true, page: '#1c1438', chip: '#3d2a6e' },
  plates: 'sides',
  portraits: [1, 2].map((i) => assetUrl(`/assets/G14/pixel/face${i}.png`)),
  heading: '消得越漂亮，對手越慘',
  blurb: `三顆同色就會破裂。一次消越多、掉越多，就有越多石頭砸向對手。先贏 ${RULES.wins} 回合獲勝。`,
  goText: '開打！',
  overText: '分出勝負！',
  gaugeName: '龍息能量',
  controls: [
    ['left right', '瞄準：輕點微調，按住加速'],
    ['up', '發射（攻擊鍵也可以）'],
    ['down', '交換手上和下一顆泡泡'],
    ['power', '能量過半：震碎自己的石頭；全滿：噴出龍息']
  ],
  solo: {
    keys: { left: 'left', right: 'right', jump: 'up', down: 'down s', attack: 'space a', power: 'd' },
    controls: [
      ['left right', '瞄準：輕點微調，按住加速'],
      ['down', '交換手上和下一顆泡泡'],
      ['space a', '發射'],
      ['s', '交換手上和下一顆泡泡'],
      ['d', '能量過半：震碎自己的石頭；全滿：噴出龍息']
    ]
  },
  tips: [
    '瞄準時，發亮的泡泡會破裂，泛金的會跟著掉落。先撞牆再消除，多送 1 顆石頭。',
    '每連續消除三次，下一顆會變成彩虹泡泡，能接上任何顏色。',
    '能量過半可以震地自保，留到全滿則能噴龍息進攻，只能選一種。',
    '第二回合起場地規則會改變：搗蛋派對、寶石雨、四色連鎖或急速。',
    '打斷上方的連接點，下面懸空的泡泡會整串掉落，送出的石頭最多。',
    '中間通道堆著要砸向你的石頭，落下前先消泡泡就能抵銷。',
    '搗蛋球出現時，朝中間的牆射，泡泡會穿出石框把它撞向對手那一側。倒數結束時，球在誰那邊，誰就被炸。',
    '消掉帶標記的泡泡有額外效果：閃電清一排、炸彈炸一圈、墨水遮住對手的輔助線、冰塊凍住對手。',
    `泡泡越過紅線後有 ${RULES.grace} 秒可以搶救，來不及就輸掉這一回合。`
  ],
  createSim,
  // 電腦對手調弱：實際表現約為調整前的八成
  createBot: (id, o) => createBot(id, { ...o, level: o.level * 0.72 }),
  createView(three, el, opts) {
    canvas = el
    view = createView(three, el, opts)
    return view
  },
  createInput: isTouch ? createAimInput(() => canvas, (x, y) => view.at(x, y)) : undefined,
  touch: {
    blurb: `手指拖曳瞄準，放開發射，三顆同色就會破裂。先贏 ${RULES.wins} 回合獲勝。`,
    help: [['拖曳瞄準', '在自己場地指哪瞄哪，放開發射'], ['場外滑動', '左右微調角度，點一下就發射'], ['取消', '從場地拖到砲台下方再放開'], ['交換', '換成下一顆泡泡'], ['震地龍息', '能量過半可震碎石頭，全滿噴龍息']],
    buttons: [
      { keys: ['down'], text: '交換' },
      { keys: ['power'], text: (sim, i) => (sim.boards[i].gauge >= 100 ? '龍息' : '震地'), show: (sim, i) => sim.boards[i].gauge >= RULES.quakeCost, lit: () => true }
    ]
  },
  hud: (sim) => ({
    clock: sim.hurry ? '加速' : Math.ceil(RULES.hurryAt - sim.elapsed),
    hurry: sim.hurry,
    plates: sim.boards.map((b, i) => ({
      value: b.stats.sent,
      unit: '攻擊',
      gauge: Math.floor(b.gauge),
      ready: isTouch ? '龍息' : withKey('龍息', i, ['G', '/'], 'D'),
      pips: b.wins,
      pipsMax: RULES.wins,
      note: b.ice > 0 ? '結冰了' : pendingOf(b) ? `石頭來襲 ${pendingOf(b)}` : b.combo > 1 ? `連消 ${b.combo}` : b.gauge >= RULES.quakeCost && b.gauge < 100 ? isTouch ? '可震地' : withKey('震地', i, ['G', '/'], 'D') : ''
    }))
  }),
  result: (sim) => {
    const [a, b] = sim.boards
    const row = (label, k) => ({ label, a: a.stats[k], b: b.stats[k] })
    return {
      scores: [a.wins, b.wins],
      rows: [
        { label: '贏得回合', a: a.wins, b: b.wins },
        row('送出石頭', 'sent'),
        row('抵銷石頭', 'cancelled'),
        row('擊落泡泡', 'dropped'),
        row('最長連消', 'combo'),
        row('反彈消除', 'banks'),
        row('撞到搗蛋球', 'orbs')
      ]
    }
  },
  onEvent(e, ctx) {
    play(e, ctx)
    const { say, audio, slowMo, rumble, combo, cutin, sfx, sim } = ctx
    switch (e.type) {
      case 'shoot': if (e.fire) { cutin(e.id, e.id ? '蒼藍龍息' : '烈焰龍息'); rumble(e.id, 0.8, 300) } break
      case 'pop': if (e.combo > 1) combo(e.id, e.combo, '連消'); break
      case 'rain': rumble(e.id, 0.3 + e.n * 0.1, 160); break
      case 'item': if (ITEM_TEXT[e.item]) { say(ITEM_TEXT[e.item], 'small', 800); rumble(1 - e.id, 0.5, 200) } break
      case 'quake': rumble(e.id, 0.6, 220); break
      case 'orb': say('搗蛋球！撞向對手', 'small', 1200); break
      case 'orbBurst': rumble(0, 0.5, 200); rumble(1, 0.5, 200); break
      case 'allClear': say('全部清空！', 'hot', 1100); break
      case 'danger': say('危險！', 'lost', 900); rumble(e.id, 0.7, 400); break
      case 'hurry': say('加速！', 'hot', 1100); audio.setHot(true); sfx.go(); break
      case 'roundEnd':
        slowMo(0.3, 0.9)
        audio.setHot(false)
        if (!e.final) say(e.winner < 0 ? '同時爆滿，重來！' : `${sim.boards.map((b) => b.wins).join(' : ')}`, 'start', 2000)
        break
      case 'roundStart': say(e.n > 1 ? sim.mode.name : `第 ${e.n} 回合`, 'start', 1400); sfx.go(); break
      default:
    }
  }
}
</script>

<style scoped>
/* 計分牌放在場地外側的窄欄，不擋住泡泡 */
.game14 :deep(.plate) {
  top: 46%; bottom: auto; width: 23cqh; padding: 1.4cqh 1cqh; justify-items: center; gap: 1cqh;
  grid-template: 'name' auto 'face' auto 'pct' auto 'gauge' auto 'lives' auto 'note' auto / 1fr;
}
.game14 :deep(.plate-1) { left: 1cqh; }
.game14 :deep(.plate-2) { right: 1cqh; }
.game14 :deep(.pct) { text-align: center; font-size: 8.4cqh; min-width: 0; }
.game14 :deep(.pct small) { display: block; margin: 0.4cqh 0 0; font-size: 2.4cqh; letter-spacing: 0.2em; }
.game14 :deep(.plate-name) { font-size: 2.6cqh; }
.game14 :deep(.portrait) { width: 15cqh; height: 15cqh; }
.game14 :deep(.gauge) { width: 100%; }
.game14 :deep(.gauge:not(.full))::after { content: ''; position: absolute; inset: 0 auto 0 50%; width: 0.4cqh; margin-left: -0.2cqh; background: #fff; opacity: 0.7; }
.game14 :deep(.lives i) { width: 2.8cqh; height: 2.8cqh; }
.game14 :deep(.note) { grid-area: note; font-size: 2.3cqh; white-space: nowrap; }
.game14 :deep(.clock) { font-size: 5cqh; --w: 1cqh; }
.game14 :deep(:is(.callout.small, .callout.lost)) { font-size: 6cqh; --w: 1.2cqh; }
.game14 :deep(.combo) { top: 12cqh; font-size: 5cqh; }
.game14 :deep(.combo-1) { left: 1.5%; }
.game14 :deep(.combo-2) { right: 1.5%; }
/* 手機：右下角留給按鍵，對手的牌子往上移並縮小 */
.game14.phone :deep(.plate) { top: 6px; transform: none; width: 78px; padding: 4px; gap: 3px; }
.game14.phone :deep(.plate-1) { left: calc(4px + var(--safe-left)); }
.game14.phone :deep(.plate-2) { right: calc(4px + env(safe-area-inset-right)); }
.game14.phone :deep(.portrait) { width: 34px; height: 34px; }
.game14.phone :deep(.pct) { font-size: 22px; }
.game14.phone :deep(.plate-2 .note) { display: none; }
.game14.phone :deep(.pause) { top: 6px; left: auto; right: calc(88px + env(safe-area-inset-right)); }
.game14.phone :deep(.combo) { top: 150px; font-size: 18px; }
.game14.phone :deep(.combo-1) { left: calc(8px + var(--safe-left)); }
.game14.phone :deep(.combo-2) { right: calc(100px + env(safe-area-inset-right)); }
/* 第二顆疊在上方，不蓋到對手場地 */
.game14.phone :deep(.solo .b2) { --x: 29px; --y: 118px; }
</style>
