<script setup>
// 兩邊的大比分，一般對戰與紅藍競賽共用
defineProps({
  names: { type: Array, required: true },
  scores: { type: Array, required: true }
})
</script>

<template>
  <div class="strip">
    <div class="side is-red" :class="{ lead: scores[0] > scores[1] }">
      <span>{{ names[0] }}</span><b :key="scores[0]">{{ scores[0] }}</b>
    </div>
    <div class="mid"><slot /></div>
    <div class="side is-blue" :class="{ lead: scores[1] > scores[0] }">
      <b :key="scores[1]">{{ scores[1] }}</b><span>{{ names[1] }}</span>
    </div>
  </div>
</template>

<style scoped>
.strip { display: grid; grid-template-columns: 1fr minmax(300px, 1.1fr) 1fr; }
.side { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 14px 26px; background: var(--deep); }
.side span { font: 900 24px/1.2 var(--display); color: var(--team); }
.side b { font: 900 60px/1 var(--display); font-variant-numeric: tabular-nums; animation: score-pop 0.3s steps(4); }
.side.lead b { color: var(--gold); }
.mid { display: grid; justify-items: center; align-content: center; gap: 8px; padding: 14px 20px; text-align: center; }
@keyframes score-pop { from { transform: scale(1.5); } }
@media (prefers-reduced-motion: reduce) { .side b { animation: none; } }
@media (max-width: 860px) {
  .strip { grid-template-columns: 1fr 1fr; }
  .mid { grid-column: 1 / -1; grid-row: 2; }
  .side { padding: 12px 16px; }
  .side b { font-size: 44px; }
}
</style>
