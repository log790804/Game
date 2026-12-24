<template>
  <div class="title">
    <i class="hero p1" :style="images.p1" />
    <div>
      <img class="logo" :src="images.logo" alt="Game Factory">
      <h1>雙人對戰遊戲廳</h1>
    </div>
    <i class="hero p2" :style="images.p2" />
  </div>
</template>

<script setup>
import { assetUrl } from '@/utils/assetUrl'

// 圖片由 art/pixel/home_titles.py 產生
const strip = name => ({ backgroundImage: `url("${assetUrl(`/assets/HOME/title/${name}.png`)}")` })
const images = { logo: assetUrl('/assets/HOME/title/logo.png'), p1: strip('p1'), p2: strip('p2') }
</script>

<style scoped>
.title { flex: none; display: flex; align-items: center; }
.logo, .hero { display: block; image-rendering: pixelated; }
h1 { margin-top: 1px; font: 900 20px/1.3 var(--display); letter-spacing: 0.06em; text-align: center; text-shadow: 0 3px 0 var(--ink); }
.hero { flex: none; height: 109px; background-repeat: no-repeat; }
.hero.p1 { width: 83px; animation: idle-p1 1.3s steps(8) infinite; }
.hero.p2 { width: 82px; animation: idle-p2 1.3s steps(8) infinite; }
@keyframes idle-p1 { to { background-position-x: -664px; } }
@keyframes idle-p2 { to { background-position-x: -656px; } }

@media (prefers-reduced-motion: reduce) { .hero { animation: none; } }
@media (max-width: 460px) { .title { zoom: 0.8; } }
</style>
