<template>
  <ArcadeGame ref="shell" class="game26" :class="{ touch: isTouch }" :game="game" />
  <Teleport v-if="stage" :to="stage"><BuzzStage :get-sim="() => current" :muted="quiet" /></Teleport>
</template>

<script setup>
import { onMounted, ref, shallowRef } from 'vue'
import ArcadeGame from '@/shared/arcade/ArcadeGame.vue'
import { isTouch } from '@/shared/touch/device'
import { assetUrl } from '@/utils/assetUrl'
import { createBot } from './bot'
import BuzzStage from './BuzzStage.vue'
import { POP } from './pop'
import { createScene } from './render/scene'
import { createSim, DIRS, lower, RULES } from './sim'

const shell = ref(null)
const stage = shallowRef(null)
let current = null
const quiet = () => { try { return localStorage.getItem('arcade.muted') === '1' } catch { return false } }
onMounted(() => { stage.value = shell.value.$el.querySelector('.stage .host').parentElement })
// 記下放過的題目，下次先出沒放過的
const PLAYED = 'game26.played'
const loadPlayed = () => { try { const v = JSON.parse(localStorage.getItem(PLAYED)); return Array.isArray(v) ? v : [] } catch { return [] } }
function savePlayed(key) {
  try { localStorage.setItem(PLAYED, JSON.stringify([...loadPlayed().filter((k) => k !== key), key].slice(-300))) } catch { /* 存不下就算了 */ }
}
// 選單背後的示範畫面沒有 solo 這個欄位，不能自己播影片
function build(o) {
  current = createSim({ ...o, tube: 'solo' in o, played: loadPlayed() })
  return current
}

// 手機在聽歌時，中間兩顆按鍵變成加碼和干擾
const plan = (d, p) => ({ up: p.bet ? '已加碼' : '加碼', down: p.jam ? '已干擾' : p.charge < 100 ? `干擾 ${p.charge}%` : '干擾' })[d] ?? ''

const game = {
  id: 'game26',
  title: '接歌對決',
  theme: { pixel: true, page: '#1d0f3c', chip: '#5a2f88' },
  portraits: [1, 2].map((i) => assetUrl(`/assets/G19/pixel/face${i}.png`)),
  heading: '音樂停了，下一句是什麼？',
  blurb: '流行歌唱到一半停下來，馬上跳出四個選項。先選對下一句的人攻擊，選錯扣自己！會唱的歌可以加碼，被打到就能干擾回去。',
  goText: '開唱！',
  gaugeName: '干擾能量',
  overText: '演唱結束！',
  ownMusic: true,
  keys: [
    { left: ['KeyA'], right: ['KeyD'], down: ['KeyS'], up: ['KeyW'] },
    { left: ['ArrowLeft'], right: ['ArrowRight'], down: ['ArrowDown'], up: ['ArrowUp'] }
  ],
  keyNames: [{ move: 'W A S D', up: 'W', down: 'S' }, { move: '↑ ↓ ← →', up: '↑', down: '↓' }],
  pad: { up: [12, 3], down: [13, 0], left: [14, 2], right: [15, 1] },
  controls: [['move', '選下一句，每題只能選一次'], ['up', '聽歌時加碼'], ['down', '能量滿時干擾對手']],
  solo: {
    goal: '音樂停下後，比電腦先選對下一句',
    keys: { left: 'left', right: 'right', up: 'up', down: 'down' },
    controls: [['left up right down', '選下一句，每題只能選一次'], ['up', '聽歌時加碼：選對傷害加倍'], ['down', '能量滿時，聽歌時干擾電腦']],
    note: '沒把握就別加碼，也可以等電腦先答錯。'
  },
  tips: [
    `先選對的人讓對手扣 ${RULES.right} 到 ${RULES.right + RULES.quick} 滴血，越快選對越痛。`,
    `選錯自己扣 ${RULES.wrong} 滴血，這題也不能再選，對手可以慢慢想。`,
    `會唱的歌，趁還在放的時候加碼：選對傷害加倍，沒選對自己多扣 ${RULES.stake} 滴。`,
    `被對手打到，能量就會滿，下一首可以干擾他：音樂停下後他要多等 ${RULES.lock} 秒才能選。`,
    `停下後有 ${RULES.answer} 秒可以選。兩個人都選錯或時間到，就公布答案換下一首。`,
    '選項只寫下一句的前幾個字。先在心裡把歌接著唱下去，再找對得上的選項。',
    '錯的選項和真的歌詞很像，看到熟的字別急著按。',
    `一共 ${POP.length} 首華語流行歌，每場抽 ${RULES.rounds} 首，歌曲由 YouTube 播放，需要網路。`,
    '最後一首傷害加倍，落後很多也能翻盤。'
  ],
  createSim: build,
  createBot,
  createView: createScene,
  touch: {
    blurb: '流行歌唱到一半停下來，馬上跳出四個選項。比電腦先點對下一句！',
    goal: '音樂停下後，搶先點對下一句',
    layout: 'lanes',
    help: [['四個選項', '音樂一停就會出現，點你覺得對的下一句'], ['加碼', '歌還在放時點，選對傷害加倍，沒選對多扣血'], ['干擾', '被打到就能用一次，對手晚點才能選']],
    buttons: ['left', 'up', 'down', 'right'].map((d) => {
      const k = DIRS.indexOf(d)
      return {
        keys: [d],
        text: (sim, i) => (!sim.card ? plan(d, sim.players[i]) : sim.locked(i) ? '干擾中' : sim.players[i].bad === k ? '✗' : sim.card.list[k]),
        show: (sim) => !!sim.card || (sim.mode === 'listen' && !!plan(d, sim.players[0])),
        lit: (sim, i) => (sim.card ? sim.mode === 'told' && sim.card.right === k : (d === 'up' && sim.players[i].bet) || (d === 'down' && sim.players[i].jam))
      }
    })
  },
  hud: (sim) => ({
    clock: sim.phase === 'fight' && sim.mode === 'pick' ? Math.ceil(Math.max(0, sim.left)) : '',
    hurry: sim.left <= 4,
    plates: sim.players.map((p) => ({ value: p.hp, heat: (RULES.hp - p.hp) * 1.2, hp: p.hp, hpMax: RULES.hp, gauge: p.charge, ready: '可以干擾' }))
  }),
  result: (sim) => {
    const [a, b] = sim.players
    const [x, y] = [a, b].map((p) => p.stats.fast)
    if (sim.fails >= RULES.fails) return { scores: [a.hp, b.hp], rows: [{ label: '連不上 YouTube，歌放不出來', a: '', b: '' }] }
    const time = (t) => (t ? `${t.toFixed(1)} 秒` : '沒有')
    return {
      scores: [a.hp, b.hp],
      rows: [
        { label: '剩餘血量', a: a.hp, b: b.hp },
        { label: '搶先答對', a: a.stats.right, b: b.stats.right },
        { label: '加碼成功', a: `${a.stats.hits} / ${a.stats.bets}`, b: `${b.stats.hits} / ${b.stats.bets}` },
        // 選錯次數和秒數都是越少越好
        { label: '選錯', a: a.stats.wrong, b: b.stats.wrong, best: lower(a.stats.wrong, b.stats.wrong) },
        { label: '最快答對', a: time(x), b: time(y), best: lower(x || Infinity, y || Infinity) }
      ]
    }
  },
  // 歌曲的聲音來自影片，這裡只加提示音；字幕不能蓋在影片上
  onEvent(e, { say, sfx: s, audio: { tone, hiss }, slowMo, rumble }) {
    switch (e.type) {
      case 'stop':
        if (current?.tube) savePlayed(e.key)
        // 唱盤急停
        tone({ f: 520, to: 60, t: 0.35, type: 'sawtooth', v: 0.14 })
        s.go()
        break
      case 'bet': for (const [i, f] of [440, 660, 880].entries()) tone({ f, to: f, t: 0.09, type: 'square', v: 0.07, at: i * 0.07 }); break
      case 'jam': tone({ f: 900, to: 200, t: 0.3, type: 'square', v: 0.08 }); hiss({ t: 0.25, v: 0.2, f: 3000, to: 600 }); break
      case 'empty': tone({ f: 200, to: 160, t: 0.12, type: 'square', v: 0.06 }); break
      case 'right': s.win(); break
      case 'wrong': tone({ f: 170, to: 120, t: 0.22, type: 'sawtooth', v: 0.14 }); rumble(e.id, 0.4, 120); break
      case 'hit':
        if (e.why === 'self') { s.guardBreak(); break }
        s.bigSwing()
        for (const at of [0.2, 0.3]) { tone({ f: 150, to: 40, t: 0.3, v: 0.6, at }); hiss({ t: 0.25, v: 0.4, f: 1600, to: 200, at }) }
        if (e.last) { s.ko(); slowMo(0.35, 0.6) } else if (e.n >= 18) slowMo(0.5, 0.25)
        rumble(e.id, Math.min(1, 0.4 + e.n / 30), 280)
        break
      case 'draw': s.fall(); break
      case 'offline': say('連不上 YouTube', 'small', 2600); break
      default:
    }
  }
}
</script>

<style scoped>
/* 手機按鍵上就是選項，字要大 */
.game26 :deep(.lanes button.lit) { color: #120a24; background: #ffc83a; }
.game26 :deep(.lanes :is(.b1, .b2, .b3, .b4)) { font-size: 19px; line-height: 1.2; }
/* 按鍵和提示都寫在影片下面了，開場的說明條會蓋住它們，所以不顯示 */
.game26 :deep(:is(.duo-basics, .basics)) { display: none; }
</style>
