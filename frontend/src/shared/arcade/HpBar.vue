<template>
  <div class="hp" :class="[flip && 'flip', low && 'low', blink]" role="meter" aria-label="血量" aria-valuemin="0" :aria-valuemax="max" :aria-valuenow="Math.max(0, Math.ceil(value))">
    <i class="lost" :style="{ transform: `scaleX(${k})` }" />
    <i class="now" :style="{ transform: `scaleX(${k})` }" />
    <b v-for="n in cells - 1" :key="n" :style="{ left: `${(n / cells) * 100}%` }" />
  </div>
</template>

<script setup>
// 血條分兩層：上層快速滑到目前血量；下層是剛失去的一段，先閃白、停住，再緩緩收掉。
// 連續挨打時停留會重新計時，看得出這一輪總共扣了多少。
import { computed, ref, watch } from 'vue'

const props = defineProps({ value: { type: Number, required: true }, max: { type: Number, required: true }, cells: { type: Number, default: 4 }, flip: Boolean })
const k = computed(() => Math.max(0, Math.min(1, props.value / props.max)))
const low = computed(() => k.value > 0 && k.value <= 0.25)
// 兩個名稱輪流用，連續扣血時閃白動畫才會重播
const blink = ref('')
watch(() => props.value, (v, old) => { if (v < old) blink.value = blink.value === 'cut-a' ? 'cut-b' : 'cut-a' })
</script>

<style scoped>
.hp { position: relative; width: 25cqh; height: 3cqh; border: 0.5cqh solid var(--ink); background: #3a1c44; overflow: hidden; }
.hp i { position: absolute; inset: 0; transform-origin: left; }
.hp.flip i { transform-origin: right; }
.now { background: linear-gradient(#fff 0 18%, var(--c) 18% 68%, color-mix(in srgb, var(--c), #000 38%) 68%); transition: transform 0.16s cubic-bezier(0.2, 0.8, 0.3, 1); }
.lost { background: linear-gradient(#fff0b0 0 18%, #ffb23a 18% 68%, #c8641e 68%); transition: transform 0.6s cubic-bezier(0.5, 0, 0.3, 1) 0.4s; }
.hp b { position: absolute; top: 0; bottom: 0; width: 0.3cqh; margin-left: -0.15cqh; background: rgb(18 10 36 / 0.5); }
.cut-a .lost { animation: cut-a 0.26s ease-out; }
.cut-b .lost { animation: cut-b 0.26s ease-out; }
.low .now { animation: low 0.4s infinite alternate; }
@keyframes cut-a { 0%, 35% { filter: brightness(9) saturate(0); } }
@keyframes cut-b { 0%, 35% { filter: brightness(9) saturate(0); } }
@keyframes low { to { filter: brightness(1.5) saturate(1.3); } }
@media (prefers-reduced-motion: reduce) { .lost, .low .now { animation: none !important; } }
</style>
