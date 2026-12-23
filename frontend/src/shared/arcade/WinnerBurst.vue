<script setup>
// 單局分出勝負時的慶祝：橫幅、煙火與彩帶，疊在遊戲畫面上，不影響底下的勝利動作
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { createCelebration } from '@/shared/pixel/celebrate'

const props = defineProps({
  winner: { type: Number, required: true },
  name: { type: String, required: true },
  portrait: { type: String, default: '' }
})
const canvasRef = ref(null)
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
let show = null
onMounted(() => { if (!calm) show = createCelebration(canvasRef.value, { winner: props.winner }) })
onBeforeUnmount(() => show?.dispose())
</script>

<template>
  <div class="burst" :class="`by-${winner + 1}`" aria-hidden="true">
    <div class="banner">
      <img v-if="portrait" :src="portrait" alt="">
      <b>{{ name }}</b>
      <strong><span v-for="(c, i) in '獲勝！'" :key="i" :style="{ '--i': i }">{{ c }}</span></strong>
    </div>
    <canvas ref="canvasRef" />
  </div>
</template>

<style scoped>
.burst { position: absolute; inset: 0; overflow: hidden; pointer-events: none; --c: var(--p1); --d: #dc4450; }
.by-2 { --c: var(--p2); --d: #3790ea; }
canvas { position: absolute; inset: 0; width: 100%; height: 100%; image-rendering: pixelated; }
.banner {
  position: absolute; left: 0; right: 0; top: 34%; height: 25cqh; display: flex; align-items: center; justify-content: center; gap: 3cqh;
  background: repeating-linear-gradient(90deg, var(--c) 0 4cqh, var(--d) 4cqh 8cqh); background-size: 8cqh 100%;
  border-block: 1cqh solid var(--gold); box-shadow: 0 -0.8cqh 0 var(--ink), 0 0.8cqh 0 var(--ink);
  font-family: 'Arial Black', 'Noto Sans TC', 'Microsoft JhengHei', sans-serif; font-weight: 900; line-height: 1; white-space: nowrap; color: var(--paper);
  animation: open 0.25s steps(5) backwards, stripes 0.5s steps(4) infinite, close 0.22s 2.1s steps(5) forwards;
}
.banner img { width: 21cqh; height: 21cqh; object-fit: cover; image-rendering: pixelated; background: var(--ink); border: 0.6cqh solid var(--gold); animation: from-left 0.3s 0.1s steps(6) backwards; }
.by-2 .banner img { order: 3; animation-name: from-right; }
.banner :is(b, strong) { -webkit-text-stroke: 2.2cqh var(--ink); paint-order: stroke fill; text-shadow: 0 1cqh 0 var(--ink); }
.banner b { font-size: 10cqh; animation: from-left 0.3s 0.15s steps(6) backwards; }
.banner strong { display: flex; font-size: 15cqh; color: var(--gold); }
.banner span { animation: slam 0.28s calc(0.35s + var(--i) * 0.12s) steps(6) backwards; }
@keyframes open { from { transform: scaleY(0); } }
@keyframes close { to { transform: scaleY(0); visibility: hidden; } }
@keyframes stripes { to { background-position-x: 8cqh; } }
@keyframes from-left { from { transform: translateX(-110cqw); } }
@keyframes from-right { from { transform: translateX(110cqw); } }
@keyframes slam { from { transform: scale(3.4); opacity: 0; } 70% { transform: scale(0.88); } }
@media (prefers-reduced-motion: reduce) { .banner { animation: close 0.01s 2.1s forwards; } .banner * { animation: none; } }
</style>
