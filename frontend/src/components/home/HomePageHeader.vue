<template>
  <header class="lobby-header">
    <img class="mascot" :src="images.mascot" alt="">
    <div>
      <img class="logo" :src="images.logo" alt="Game Factory">
      <h1>雙人對戰遊戲廳</h1>
    </div>
    <nav class="modes" aria-label="遊玩模式">
      <button
        v-for="m in modes"
        :key="m.id"
        type="button"
        class="mode"
        :class="{ on: mode === m.id }"
        :aria-pressed="mode === m.id"
        @click="$emit('change', m.id)"
      >
        <b>{{ m.title }}</b>
        <span>{{ m.text }}</span>
      </button>
    </nav>
  </header>
</template>

<script setup>
import { assetUrl } from '@/utils/assetUrl'

defineProps({ mode: { type: String, default: 'normal' } })
defineEmits(['change'])

const modes = [
  { id: 'normal', title: '一般對戰', text: '玩家 1 對玩家 2，自己選遊戲' },
  { id: 'team', title: '紅藍競賽', text: '兩隊隨機抽人、抽遊戲' }
]
const images = {
  mascot: assetUrl('/assets/HOME/home-mascot-pixel-girl.png'),
  logo: assetUrl('/assets/HOME/logo-game-factory-pixel.png')
}
</script>

<style scoped>
.lobby-header { display: flex; align-items: center; gap: 18px; }
.mascot { width: 96px; image-rendering: pixelated; animation: mascot-bob 4.5s steps(6) infinite; }
.logo { display: block; width: 188px; image-rendering: pixelated; }
h1 { margin-top: 2px; font: 900 20px/1.3 var(--display); letter-spacing: 0.06em; text-shadow: 0 3px 0 var(--ink); }
.modes { margin-left: auto; display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
.mode {
  display: grid; gap: 3px; padding: 13px 22px; text-align: left; color: var(--dim); background: var(--panel);
  border: 3px solid var(--ink); box-shadow: 0 0 0 3px var(--line), 0 0 0 6px var(--ink);
}
.mode b { font: 900 20px/1.2 var(--display); color: var(--paper); }
.mode span { font-size: 14px; }
.mode:hover:not(.on) { background: #2c1c50; }
.mode.on { background: var(--gold); color: #4a3208; box-shadow: 0 0 0 3px #fff0b8, 0 0 0 6px var(--ink); }
.mode.on b { color: var(--ink); }

@keyframes mascot-bob { 50% { transform: translateY(-6px); } }
@media (prefers-reduced-motion: reduce) { .mascot { animation: none; } }
@media (max-width: 860px) {
  .lobby-header { flex-wrap: wrap; }
  .modes { width: 100%; margin: 6px; }
  .mode { padding: 10px 12px; }
  .mascot { width: 70px; }
}
</style>
