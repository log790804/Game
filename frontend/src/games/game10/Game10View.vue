<template>
  <ArcadeGame :game="game" class="game10" />
</template>

<script setup>
import { keyFor } from '@/shared/arcade/solo'
import ArcadeGame from '@/shared/arcade/ArcadeGame.vue'
import { createSim, dangerOf, QUESTS, RULES, SKILLS } from './sim'
import { createBot } from './bot'
import { createScene } from './render/scene'
import { playSfx } from './sfx'
import { assetUrl } from '@/utils/assetUrl'
import { isTouch } from '@/shared/touch/device'

const SKILL_KEY = ['H', '/']

const game = {
  id: 'game10',
  title: '俄羅斯方塊對戰',
  theme: { pixel: true, page: '#241640', chip: '#3d2a6e' },
  portraits: [1, 2].map((i) => assetUrl(`/assets/G19/pixel/face${i}.png`)),
  heading: '把對手的場地塞爆',
  blurb: `消行送出垃圾行，用絕招干擾對手。先贏 ${RULES.wins} 局獲勝。`,
  goText: '開始！',
  overText: 'K.O.！',
  keys: [
    { left: ['KeyA'], right: ['KeyD'], down: ['KeyS'], cw: ['KeyW'], ccw: ['KeyQ'], drop: ['KeyF', 'Space'], hold: ['KeyG'], skill: ['KeyH'] },
    { left: ['ArrowLeft'], right: ['ArrowRight'], down: ['ArrowDown'], cw: ['ArrowUp'], ccw: ['KeyM', 'Numpad3'], drop: ['Comma', 'Numpad0'], hold: ['Period', 'Numpad1'], skill: ['Slash', 'Numpad2'] }
  ],
  keyNames: [
    { left: 'A', right: 'D', down: 'S', cw: 'W', ccw: 'Q', drop: 'F', hold: 'G', skill: 'H' },
    { left: '←', right: '→', down: '↓', cw: '↑', ccw: 'M', drop: ',', hold: '.', skill: '/' }
  ],
  pad: { cw: [1], ccw: [0], drop: [12], hold: [4, 5], skill: [2, 3] },
  controls: [
    ['left right', '移動，按住會連續移動'],
    ['down', '加速落下'],
    ['cw', '順時針旋轉'],
    ['ccw', '逆時針旋轉'],
    ['drop', '瞬間落到底'],
    ['hold', '保留方塊，之後再換回來'],
    ['skill', '能量滿時放絕招']
  ],
  solo: {
    goal: '把橫排填滿就會消除，並送垃圾給電腦',
    keys: { left: 'left', right: 'right', down: 'down', cw: 'up s', ccw: 'a', drop: 'space', hold: 'f', skill: 'd' },
    controls: [
      ['left right', '移動，按住會連續移動'],
      ['down', '加速落下'],
      ['up', '順時針旋轉'],
      ['space', '瞬間落到底'],
      ['a', '逆時針旋轉'],
      ['s', '順時針旋轉'],
      ['d', '能量滿時放絕招'],
      ['f', '保留方塊，之後再換回來']
    ]
  },
  tips: [
    '一次消 2、3、4 行會送出 1、2、4 行垃圾。連續消行和連續消 4 行都會再加成。',
    '場地旁的預告條：黃色還在路上，紅色會在你下次落子沒消行時頂上來。',
    '消行會先抵銷預告條，只消一行也能擋一行。全部擋掉還有剩，反擊會多送 1 行。',
    `中央會不定時出現爭奪任務，例如「${QUESTS.lines.text}」。先完成的人送出 ${RULES.questSend} 行垃圾，還會補充能量。`,
    '絕招飛過來時消一行就能打回去，每來回一次要多消一行，也可以用自己的絕招抵銷。',
    `五種絕招：${Object.values(SKILLS).map((s) => s.name).join('、')}。地裂清掉自己最下面 4 行，其他四種都是干擾對手。`,
    'T 方塊靠最後一下旋轉塞進縫裡再消行，攻擊力會加倍。',
    `最後 ${RULES.frenzy} 秒每次消行都多送 1 行，時間到之後地板會不斷上升。`
  ],
  touch: {
    stick: 'keys',
    help: [['◀ ▶', '移動，按住會連續移動'], ['▼', '加速落下'], ['旋轉', '順時針轉一格'], ['直落', '瞬間落到底'], ['保留', '留著方塊，之後再換回來'], ['絕招', '能量滿時出現，干擾對手']],
    buttons: [
      { keys: ['cw'], text: '旋轉' },
      { keys: ['drop'], text: '直落' },
      { keys: ['hold'], text: '保留' },
      { keys: ['skill'], text: (sim, i) => SKILLS[sim.sides[i].skill].name, super: true }
    ]
  },
  createSim,
  createBot,
  createView: createScene,
  hud: (sim) => ({
    clock: sim.tide ? '驟死' : Math.ceil(sim.left),
    hurry: sim.frenzy,
    plates: sim.sides.map((s, i) => ({
      value: s.stats.sent, unit: '攻', heat: dangerOf(s) * 150, gauge: Math.floor(s.gauge), ready: [isTouch ? '' : keyFor(i, SKILL_KEY, 'D'), SKILLS[s.skill].name].filter(Boolean).join('：'), pips: s.wins, pipsMax: RULES.wins
    }))
  }),
  result: (sim) => {
    const [a, b] = sim.sides
    const row = (label, k) => ({ label, a: a.stats[k], b: b.stats[k] })
    return {
      scores: [a.wins, b.wins],
      rows: [
        { label: '贏得局數', a: a.wins, b: b.wins }, row('送出垃圾行', 'sent'), row('消除行數', 'lines'), row('最長連消', 'combo'),
        row('四行與 T 旋轉', 'big'), row('搶到任務', 'quests'), row('反擊', 'counters'), row('絕招', 'skills')
      ]
    }
  },
  onEvent(e, ctx) {
    playSfx(e, ctx)
    const { say, slowMo, rumble, audio } = ctx
    switch (e.type) {
      case 'lock': if (e.dropped) rumble(e.id, 0.15, 40); break
      case 'clear': rumble(e.id, 0.2 + e.rows.length * 0.15, 80 + e.rows.length * 40); break
      case 'rise': rumble(e.id, 0.6, 200); break
      case 'quest': if (!isTouch) say(`爭奪！${e.text}`, 'small', 1100); break
      case 'questWin': rumble(e.id, 0.4, 160); break
      case 'danger': audio.setHot(ctx.sim.frenzy || ctx.sim.sides.some((s) => s.danger)); break
      case 'skillHit': rumble(e.id, 0.8, 260); break
      case 'frenzy': say('狂熱時間！', 'hot', 1300); audio.setHot(true); break
      case 'tide': say('地板上升！', 'hot', 1300); break
      case 'round': audio.setHot(false); say(`第 ${e.round} 局`, 'start', 1000); break
      case 'ko':
        rumble(e.id, 1, 500)
        slowMo(0.3, e.last ? 1.2 : 0.7)
        if (!e.last) say(e.draw ? '同時堆爆！重來一局' : '堆爆！', 'lost', 1500)
        break
      default:
    }
  }
}
</script>

<style scoped>
/* 手機：盤面佔滿整個高度，名牌縮小、時間和暫停移到左上，不蓋住盤面 */
.game10.phone :deep(.plate) { width: 168px; padding: 4px 6px; grid-template-columns: 36px 1fr auto; gap: 1px 6px; }
.game10.phone :deep(.plate-2) { grid-template-columns: auto 1fr 36px; }
.game10.phone :deep(.portrait) { width: 36px; height: 36px; }
.game10.phone :deep(.pct) { font-size: 22px; }
.game10.phone :deep(.clock) { top: 72px; left: calc(64px + env(safe-area-inset-left)); transform: none; font-size: 26px; }
.game10.phone :deep(.pause) { top: 64px; left: calc(10px + env(safe-area-inset-left)); }
</style>
