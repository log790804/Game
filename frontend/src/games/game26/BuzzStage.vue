<template>
  <div v-show="on" class="buzz" :class="{ mobile: isTouch }">
    <div ref="box" class="tube" :class="{ stuck }" />
    <div class="say" :class="[tone]" aria-live="polite"><small>{{ top }}</small><b>{{ main }}</b><span>{{ hint }}</span></div>
  </div>
</template>

<script setup>
// 流行歌搶答：影片放在點唱機的螢幕上，提示寫在影片下面，不蓋住影片。
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { isTouch } from '@/shared/touch/device'
import { createTube } from './youtube'

const props = defineProps({ getSim: { type: Function, required: true }, muted: { type: Function, required: true }, titles: { type: Object, required: true } })
const box = ref(null)
const on = ref(false)
const stuck = ref(false)
const top = ref('')
const main = ref('')
const hint = ref('')
const tone = ref('')
let tube = null
let timer = 0

const NAME = ['紅方', '藍方']
function draw() {
  const sim = props.getSim()
  on.value = !!sim?.buzz && sim.phase !== 'over'
  if (!on.value) return
  if (!sim.song) { top.value = ''; main.value = '準備開唱'; hint.value = ''; tone.value = ''; return }
  const { mode, by, solo, song } = sim
  const who = (i) => (solo ? ['你', '電腦'][i] : NAME[i])
  const press = isTouch ? '點「搶答」' : solo ? '按空白鍵或任一方向鍵' : '紅方按 F、藍方按「.」，方向鍵也可以'
  // 載入時讓玩家點得到影片：略過廣告，或在自動播放被擋住時自己按播放
  const { ad } = sim.media
  const blocked = mode === 'load' && !ad && sim.modeT > 5 && !sim.media.playing
  stuck.value = mode === 'load'
  // 點過影片後鍵盤會留在影片裡，開始聽歌時把鍵盤還給遊戲
  if (mode !== 'load' && box.value?.contains(document.activeElement)) { document.activeElement.blur(); window.focus() }
  top.value = `第 ${sim.n} 首 / 共 ${sim.rounds} 首${sim.n >= sim.rounds ? '，傷害加倍' : ''}　${song.title || props.titles[song.id] || '自選歌曲'}${song.by ? `　${song.by}` : ''}`
  tone.value = by >= 0 && mode !== 'told' ? `p${by + 1}` : mode === 'buzz' ? 'hot' : ''
  const judge = solo ? '你' : by >= 0 ? NAME[1 - by] : ''
  const keys = isTouch ? '' : solo || by === 1 ? (solo ? '← 唱錯　→ 唱對' : 'A 唱錯　D 唱對') : '← 唱錯　→ 唱對'
  const T = {
    load: ad ? ['先播一段 YouTube 廣告', '可以點影片上的「略過」'] : blocked ? ['點一下影片開始播放', '瀏覽器擋住了自動播放'] : ['影片載入中', '如果有廣告，等它播完就會開始'],
    listen: [sim.again ? (song.stop ? '再聽一次' : '再聽一段') : '仔細聽', '音樂一停就搶答'],
    buzz: ['下一句是什麼？搶！', press],
    sing: [`${who(by)}搶到了，開口唱！`, sim.auto() ? '電腦正在唱' : isTouch ? '唱完點「唱完了」' : '唱完再按一次搶答鍵'],
    check: sim.auto() ? ['放原唱對答案', '電腦等結果'] : [`${judge}來判定，唱對了嗎？`, keys || '點「唱對」或「唱錯」'],
    told: [sim.verdict === null ? '沒人得分，下一首' : sim.verdict ? `${who(by)}唱對了！` : `${who(by)}唱錯了！`, '']
  }[mode] ?? ['', '']
  ;[main.value, hint.value] = T
}
onMounted(() => {
  tube = createTube(box.value, props.getSim, { muted: props.muted, onTitle: (id, t) => { props.titles[id] ??= t } })
  timer = setInterval(draw, 60)
})
onBeforeUnmount(() => { clearInterval(timer); tube?.dispose() })
</script>

<style scoped>
.buzz { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: flex-start; padding-top: 18.5cqh; gap: 1.6cqh; pointer-events: none; }
/* YouTube 規定播放器至少要 200×200 */
.tube { height: max(200px, 50cqh); aspect-ratio: 16 / 9; background: #0c0720; border: 4px solid #ffc83a; box-shadow: 0 0 0 4px #120a24; }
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
.mobile { padding-top: 64px; gap: 4px; }
.mobile .tube { height: 200px; border-width: 2px; box-shadow: none; }
.mobile .say { padding: 3px 16px; min-width: 0; gap: 0; }
</style>
