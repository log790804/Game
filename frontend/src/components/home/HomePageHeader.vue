<template>
  <header class="lobby-header">
    <HomeTitle :variant="variant" />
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
import HomeTitle from './HomeTitle.vue'

defineProps({ mode: { type: String, default: 'normal' } })
defineEmits(['change'])

const modes = [
  { id: 'normal', title: '一般對戰', text: '玩家 1 對玩家 2，自己選遊戲' },
  { id: 'team', title: '紅藍競賽', text: '兩隊隨機抽人、抽遊戲' }
]
// 選款用：網址加 ?title=duel、neon、line 預覽，選定後移除
const variant = new URLSearchParams(location.search).get('title') ?? 'duel'
document.querySelector('link[rel=icon]').href = assetUrl(`/assets/HOME/title/${variant}-icon.png`)
</script>

<style scoped>
.lobby-header { display: flex; align-items: center; gap: 18px; }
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

@media (max-width: 1000px) {
  .lobby-header { flex-wrap: wrap; justify-content: center; }
  .modes { width: 100%; margin: 6px; }
  .mode { padding: 10px 12px; }
}
</style>
