<template>
  <div class="title" :class="variant">
    <template v-if="variant === 'duel'">
      <i class="hero p1" :style="bg('duel-p1')" />
      <div class="center">
        <img class="logo" :src="url('duel-logo')" alt="Game Factory">
        <h1>雙人對戰遊戲廳</h1>
      </div>
      <i class="hero p2" :style="bg('duel-p2')" />
    </template>

    <template v-else-if="variant === 'neon'">
      <div class="sign">
        <img class="logo" :src="url('neon-0')" alt="Game Factory">
        <img class="logo blink" :src="url('neon-1')" alt="">
      </div>
      <h1>雙人對戰遊戲廳</h1>
    </template>

    <template v-else>
      <div class="belt">
        <img class="logo" :src="url('line-logo')" alt="Game Factory">
        <i class="worker p1" :style="bg('line-p1')" />
        <i class="worker p2" :style="bg('line-p2')" />
      </div>
      <h1>雙人對戰遊戲廳</h1>
    </template>
  </div>
</template>

<script setup>
import { assetUrl } from '@/utils/assetUrl'

// 圖片由 art/pixel/home_titles.py 產生
defineProps({ variant: { type: String, default: 'duel' } })

const url = name => assetUrl(`/assets/HOME/title/${name}.png`)
const bg = name => ({ backgroundImage: `url("${url(name)}")` })
</script>

<style scoped>
.title { flex: none; }
.title img, .title i { display: block; image-rendering: pixelated; }
h1 { font: 900 20px/1.3 var(--display); letter-spacing: 0.06em; text-align: center; text-shadow: 0 3px 0 var(--ink); }

/* 騎士對死神 */
.duel { display: flex; align-items: center; }
.hero { flex: none; height: 109px; background-repeat: no-repeat; }
.hero.p1 { width: 83px; animation: idle-p1 1.3s steps(8) infinite; }
.hero.p2 { width: 82px; animation: idle-p2 1.3s steps(8) infinite; }
.duel h1 { margin-top: 1px; }
@keyframes idle-p1 { to { background-position-x: -664px; } }
@keyframes idle-p2 { to { background-position-x: -656px; } }

/* 霓虹招牌：兩張圖交替，燈泡輪流亮 */
.sign { position: relative; }
.blink { position: absolute; inset: 0; animation: blink 1.6s steps(1) infinite; }
.neon h1 { margin-top: 4px; }
@keyframes blink { 50% { opacity: 0; } }

/* 遊戲工廠 */
.belt { position: relative; }
.worker { position: absolute; bottom: 33px; background-repeat: no-repeat; }
.worker.p1 { left: 54px; width: 44px; height: 63px; animation: push-p1 0.9s steps(2) infinite; }
.worker.p2 { right: 54px; width: 41px; height: 66px; animation: push-p2 0.9s steps(2) infinite; }
.line h1 { margin-top: 3px; }
@keyframes push-p1 { to { background-position-x: -88px; } }
@keyframes push-p2 { to { background-position-x: -82px; } }

@media (prefers-reduced-motion: reduce) { .title * { animation: none; } }
@media (max-width: 460px) { .title { zoom: 0.8; } }
</style>
