<template>
  <div v-show="on" class="buzz" :class="{ mobile: isTouch }">
    <div ref="box" class="tube" :class="{ stuck }" />
    <div class="say" :class="[tone]" aria-live="polite"><small>{{ top }}</small><b>{{ main }}</b><span v-if="hint">{{ hint }}</span></div>
    <!-- 聽歌時能做的兩件事。手機的按鍵上直接寫，不用再列 -->
    <ol v-if="plans.length && !isTouch" class="plans">
      <li v-for="p in plans" :key="p.id" :class="`k${p.id + 1}`">
        <span :class="{ on: p.bet }"><kbd>{{ p.keys[1] }}</kbd>{{ p.bet ? '已經加碼！' : '加碼：選對傷害加倍' }}</span>
        <span :class="{ on: p.jam, off: !p.jam && p.charge < 100 }"><kbd>{{ p.keys[3] }}</kbd>{{ p.jam ? '準備干擾！' : p.charge < 100 ? `干擾：能量 ${p.charge}%` : '干擾：對手晚點才能選' }}</span>
      </li>
    </ol>
    <!-- 手機的選項直接寫在按鍵上 -->
    <ol v-if="cards.length && !isTouch" class="cards">
      <li v-for="c in cards" :key="c.text" :class="{ good: c.good, dim: c.dim }">
        <span class="caps"><kbd v-for="cap in c.caps" :key="cap.text" :class="[`k${cap.id + 1}`, { lock: cap.lock }]">{{ cap.text }}</kbd></span>
        <b>{{ c.text }}</b>
        <i v-for="w in c.wrong" :key="w" :class="`k${w + 1}`">{{ NAME[w] }}✗</i>
      </li>
    </ol>
  </div>
</template>

<script setup>
// 影片放在點唱機的螢幕上，提示和四個選項寫在影片下面，不蓋住影片。
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { isTouch } from '@/shared/touch/device'
import { createTube } from './youtube'

const props = defineProps({ getSim: { type: Function, required: true }, muted: { type: Function, required: true } })
const box = ref(null)
const on = ref(false)
const stuck = ref(false)
const top = ref('')
const main = ref('')
const hint = ref('')
const tone = ref('')
const plan = ref('')
const plans = computed(() => (plan.value ? JSON.parse(plan.value) : []))
const quiz = ref('') // 選項的內容，字串沒變就不重畫
let tube = null
let timer = 0

const KEYS = [['A', 'W', 'D', 'S'], ['←', '↑', '→', '↓']]
const NAME = ref(['紅', '藍'])
const ORDER = [0, 1, 3, 2] // 由左到右排成左、上、下、右，和鍵盤上的位置一樣
const cards = computed(() => {
  if (!quiz.value) return []
  const { list, right, told, solo, bad, lock } = JSON.parse(quiz.value)
  return ORDER.map((k) => ({ text: list[k], good: told && k === right, dim: told ? k !== right : solo && bad[0] >= 0, caps: (solo ? [0] : [0, 1]).map((id) => ({ id, text: KEYS[solo ? 1 : id][k], lock: lock[id] })), wrong: [0, 1].filter((i) => bad[i] === k) }))
})
function draw() {
  const sim = props.getSim()
  // 暫停選單打開時整塊收起來，不然會蓋住選單
  const live = !!box.value?.closest('.brawl')?.classList.contains('live')
  on.value = !!sim?.tube && sim.phase !== 'over' && live
  if (!on.value) return
  if (!sim.song) { top.value = ''; main.value = '準備開唱'; hint.value = ''; tone.value = ''; quiz.value = ''; plan.value = ''; return }
  const { mode, best, solo, song, card, players } = sim
  const who = (i) => (solo ? ['你', '電腦'] : ['紅方', '藍方'])[i]
  NAME.value = solo ? ['你', '電腦'] : ['紅', '藍']
  quiz.value = card ? JSON.stringify({ ...card, told: mode === 'told', solo, bad: players.map((p) => p.bad), lock: [0, 1].map(sim.locked) }) : ''
  // 電腦的能量也列出來，才看得到它會不會干擾
  plan.value = mode === 'listen' ? JSON.stringify(players.map(({ id, bet, jam, charge }) => ({ id, bet, jam, charge, keys: solo && id ? ['', '電腦', '', '電腦'] : KEYS[solo ? 1 : id] }))) : ''
  // 載入時讓玩家點得到影片：略過廣告，或在自動播放被擋住時自己按播放
  const { ad } = sim.media
  const blocked = mode === 'load' && !ad && sim.modeT > 5 && !sim.media.playing
  stuck.value = mode === 'load'
  // 點過影片後鍵盤會留在影片裡，開始聽歌時把鍵盤還給遊戲
  if (mode !== 'load' && box.value?.contains(document.activeElement)) { document.activeElement.blur(); window.focus() }
  top.value = `第 ${sim.n} 首 / 共 ${sim.rounds} 首${sim.n >= sim.rounds ? '，傷害加倍' : ''}　${song.title}　${song.by}`
  const shut = [0, 1].filter(sim.locked)
  const bets = players.filter((p) => p.bet).map((p) => who(p.id))
  const [, foe] = players
  const out = players.findIndex((p) => p.bad >= 0)
  tone.value = mode === 'pick' ? 'hot' : mode === 'told' && best >= 0 ? `p${best + 1}` : ''
  ;[main.value, hint.value] = {
    load: sim.media.failed && sim.media.seq === sim.want.seq ? ['這首暫時放不出來', '馬上換下一首'] : ad ? ['先播一段 YouTube 廣告', '可以點影片上的「略過」'] : blocked ? ['點一下影片開始播放', '瀏覽器擋住了自動播放'] : ['影片載入中', '如果有廣告，等它播完就會開始'],
    listen: ['仔細聽', props.muted() ? '現在是靜音，先打開聲音才聽得到歌' : isTouch && foe.jam ? '電腦準備干擾你！' : isTouch && foe.bet ? '電腦加碼了！' : '音樂一停，馬上選下一句'],
    pick: [card?.tail ? '下一句的結尾是？' : '下一句是什麼？', shut.length === 2 ? '互相干擾，兩個人都要等一下' : shut.length ? `${who(shut[0])}被干擾，等一下才能選` : out < 0 ? (bets.length ? `${bets.join('和')}加碼了，選對傷害加倍` : '每人只能選一次') : solo && !out ? '你選錯了，看電腦會不會' : `${who(out)}選錯了，換${who(1 - out)}的機會`],
    told: [best >= 0 ? `${who(best)}選對了！` : players.every((p) => p.bad >= 0) ? '兩個人都選錯了' : '沒有人選對', isTouch && card ? `答案是「${card.list[card.right]}」` : '']
  }[mode] ?? ['', '']
}
onMounted(() => {
  tube = createTube(box.value, props.getSim, { muted: props.muted })
  timer = setInterval(draw, 60)
})
onBeforeUnmount(() => { clearInterval(timer); tube?.dispose() })
</script>

<style scoped>
.buzz { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: flex-start; padding-top: 17.5cqh; gap: 1.4cqh; pointer-events: none; }
/* YouTube 規定播放器至少要 200×200 */
.tube { height: max(200px, 46cqh); aspect-ratio: 16 / 9; background: #0c0720; border: 4px solid #ffc83a; box-shadow: 0 0 0 4px #120a24; }
.tube :deep(iframe) { display: block; width: 100%; height: 100%; border: 0; pointer-events: none; }
.tube.stuck, .tube.stuck :deep(iframe) { pointer-events: auto; }
.say { display: grid; justify-items: center; gap: 0.3cqh; min-width: 56cqh; padding: 1.2cqh 3cqh; background: #1d0f3c; border: 3px solid #120a24; box-shadow: inset 0 0 0 2px #7a56c8; color: #fff4e0; text-align: center; line-height: 1.25; }
.say small { font-size: max(12px, 2.4cqh); color: #c8b4f0; }
.say b { font-size: max(18px, 4.8cqh); font-weight: 900; }
.say span { font-size: max(13px, 2.7cqh); font-weight: 700; color: #ffe27a; }
.say.hot { background: #ffc83a; color: #120a24; }
.say.hot :is(small, span) { color: #3a2050; }
.say.p1 { background: #8a1f36; }
.say.p2 { background: #1d4f96; }
.plans { display: grid; grid-template-columns: repeat(2, auto); gap: 1.4cqh; margin: 0; padding: 0; list-style: none; }
.plans li { display: grid; gap: 0.8cqh; padding: 1.2cqh; border: 3px solid #120a24; color: #fff; font-size: max(13px, 2.5cqh); font-weight: 900; white-space: nowrap; }
.plans span { display: flex; align-items: center; gap: 0.6em; padding: 0.35em 0.7em; background: rgb(18 10 36 / 0.55); }
.plans kbd { min-width: 1.7em; padding: 0 0.3em; border: 2px solid #120a24; background: #fff4e0; color: #120a24; font: inherit; text-align: center; }
.plans .off { color: #d9cdf0; }
.plans .off kbd { background: #a99cc4; }
.plans .on { background: #ffc83a; color: #120a24; }
.plans .k1 { background: #b32a44; }
.plans .k2 { background: #1d4f96; }
.cards { display: grid; grid-template-columns: repeat(4, minmax(24cqh, auto)); gap: 1.4cqh; margin: 0; padding: 0; list-style: none; }
.cards li { position: relative; display: flex; align-items: center; justify-content: center; gap: 1.2cqh; padding: 1.5cqh 1.8cqh; background: #fff4e0; border: 3px solid #120a24; box-shadow: inset 0 0 0 2px #ffc83a; color: #120a24; white-space: nowrap; }
.cards b { font-size: max(18px, 4.2cqh); font-weight: 900; }
.caps { display: grid; gap: 3px; }
.cards kbd { min-width: 1.6em; padding: 0 0.3em; border: 2px solid #120a24; background: #1d4f96; color: #fff; font: 900 max(12px, 2.2cqh) / 1.35 inherit; font-family: inherit; text-align: center; }
.cards .k1 { background: #b32a44; }
.cards .k2 { background: #1d4f96; }
.cards kbd.lock { background: #5b5566; color: #b8b0c8; text-decoration: line-through; }
.cards i { position: absolute; top: -1.4cqh; right: 0.6cqh; padding: 0 0.5em; border: 2px solid #120a24; color: #fff; font: 900 max(12px, 2.2cqh) / 1.35 inherit; font-family: inherit; font-style: normal; }
.cards i + i { right: auto; left: 0.6cqh; }
.cards .dim { filter: brightness(0.5); }
.cards .good { background: #ffc83a; box-shadow: inset 0 0 0 3px #fff; }
.mobile { padding-top: 64px; gap: 4px; }
.mobile .tube { height: 200px; border-width: 2px; box-shadow: none; }
.mobile .say { padding: 3px 16px; min-width: 0; gap: 0; }
</style>
