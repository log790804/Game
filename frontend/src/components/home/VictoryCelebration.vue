<template>
  <div class="victory" :class="winner" role="dialog" aria-modal="true" aria-label="總結算">
    <canvas ref="canvasRef" aria-hidden="true" />
    <h2 :aria-label="title"><span v-for="(c, i) in title" :key="i" aria-hidden="true" :style="{ '--i': i }">{{ c === ' ' ? '\u00a0' : c }}</span></h2>
    <div class="info">
      <p class="score"><b class="p1">{{ names[0] }}</b><strong>{{ scores[0] }}</strong><i>比</i><strong>{{ scores[1] }}</strong><b class="p2">{{ names[1] }}</b></p>
      <p v-if="star" class="star">最佳隊員 <b>{{ star.name }}</b>{{ star.wins }} 勝</p>
      <ul v-if="members.length"><li v-for="(m, i) in members" :key="i" :style="{ '--i': i }">{{ m }}</li></ul>
      <div class="actions">
        <button ref="actionRef" type="button" class="px-btn primary big" @click="$emit('action')">{{ action }}</button>
        <button v-if="closable" type="button" class="px-btn" @click="$emit('close')">先看看結果</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { createCelebration, playFanfare } from '@/shared/pixel/celebrate'
import { createAudio } from '@/shared/arcade/audio'

const props = defineProps({
  winner: { type: String, default: 'draw' },
  names: { type: Array, required: true },
  scores: { type: Array, required: true },
  action: { type: String, required: true },
  closable: { type: Boolean, default: true },
  star: { type: Object, default: null }, // { name, wins }
  members: { type: Array, default: () => [] }
})
const emit = defineEmits(['action', 'close'])

const canvasRef = ref(null)
const actionRef = ref(null)
const side = { p1: 0, p2: 1 }[props.winner] ?? -1
const title = computed(() => (side < 0 ? '兩邊平手' : `${props.names[side]} 獲勝`))
const audio = createAudio()
let show = null
const onKey = (e) => { if (e.key === 'Escape') emit('close') }

onMounted(() => {
  actionRef.value.focus({ preventScroll: true })
  window.addEventListener('keydown', onKey)
  show = createCelebration(canvasRef.value, { winner: side, podium: true, calm: matchMedia('(prefers-reduced-motion: reduce)').matches })
  audio.unlock()
  playFanfare(audio, true)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey)
  show?.dispose()
  audio.dispose()
})
</script>

<style scoped>
.victory { position: fixed; inset: 0; z-index: 1000; overflow: hidden; background: var(--ink); --team: var(--gold); }
.victory.p1 { --team: var(--red); }
.victory.p2 { --team: var(--blue); }
canvas { position: absolute; inset: 0; width: 100%; height: 100%; image-rendering: pixelated; }
h2 {
  position: absolute; top: 3vh; left: 0; right: 0; display: flex; justify-content: center; font: 900 min(14vh, 13vw)/1.15 var(--display); color: var(--gold);
  -webkit-text-stroke: 0.16em var(--ink); paint-order: stroke fill; text-shadow: 0 0.07em 0 var(--ink);
}
/* 標題在冠軍落地後逐字砸下，之後輪流閃亮 */
h2 span { animation: slam 0.32s calc(1.05s + var(--i) * 0.11s) steps(6) backwards, shine 2.4s calc(2.2s + var(--i) * 0.12s) steps(1) infinite; }
.info { position: absolute; left: 0; right: 0; bottom: 2.6vh; display: grid; justify-items: center; gap: 1.5vh; padding: 0 16px; text-align: center; animation: rise 0.4s 1.9s steps(6) backwards; }
.score { display: flex; align-items: center; gap: 0.5em; padding: 0.1em 0.7em; font: 900 min(5vh, 34px)/1.3 var(--display); background: var(--ink); border: 3px solid var(--team); }
.score strong { font-size: 1.4em; line-height: 1.1; }
.score i { font-style: normal; font-size: 0.6em; color: var(--dim); }
.score .p1 { color: var(--red); }
.score .p2 { color: var(--blue); }
.star { padding: 2px 14px; font: 900 min(2.6vh, 20px)/1.5 var(--display); color: var(--ink); background: var(--gold); }
.star b { margin: 0 0.5em; font-size: 1.2em; }
ul { list-style: none; display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; max-width: 900px; }
li { padding: 2px 12px; font: 900 16px/1.5 var(--display); color: var(--ink); background: var(--team); border: 3px solid var(--ink); animation: slam 0.25s calc(2.4s + var(--i) * 0.09s) steps(5) backwards; }
.actions { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 16px; }
@media (max-height: 760px) { ul { display: none; } .actions .px-btn { padding-block: 9px; font-size: 17px; } }
@keyframes slam { from { transform: scale(3.4); opacity: 0; } 70% { transform: scale(0.88); } }
@keyframes shine { 0%, 7% { color: #fff; transform: translateY(-0.06em); } 8% { color: var(--gold); transform: none; } }
@keyframes rise { from { transform: translateY(110%); } }
@media (prefers-reduced-motion: reduce) { h2 span, .info, li { animation: none; } }
</style>
