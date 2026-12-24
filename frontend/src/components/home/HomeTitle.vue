<template>
  <div class="title">
    <i class="hero p1"><img :src="images.p1" alt=""></i>
    <div>
      <img class="logo" :src="images.logo" alt="Game Factory">
      <h1>雙人對戰遊戲廳</h1>
    </div>
    <i class="hero p2"><img :src="images.p2" alt=""></i>
  </div>
</template>

<script setup>
import { assetUrl } from '@/utils/assetUrl'

// 圖片由 art/pixel/home_titles.py 產生
const image = name => assetUrl(`/assets/HOME/title/${name}.png`)
const images = { logo: image('logo'), p1: image('p1'), p2: image('p2') }
</script>

<style scoped>
/* 角色圖是 8 格橫排。位移用百分比、每格寬度用整數像素，縮放後才會剛好對齊；
   不要用 zoom 縮小，Safari 不會一起縮放動畫裡的像素值，圖會跑位。 */
.title { --hero: 83px; flex: none; display: flex; align-items: center; }
.logo, .hero img { display: block; image-rendering: pixelated; }
h1 { margin-top: 1px; font: 900 20px/1.3 var(--display); letter-spacing: 0.06em; text-align: center; text-shadow: 0 3px 0 var(--ink); }
.hero { flex: none; width: var(--hero); overflow: hidden; }
.hero.p2 { --hero: 82px; }
.hero img { width: calc(var(--hero) * 8); max-width: none; height: auto; animation: idle 1.3s steps(8) infinite; }
@keyframes idle { to { transform: translateX(-100%); } }

@media (prefers-reduced-motion: reduce) { .hero img { animation: none; } }
@media (max-width: 460px) {
  .title, .hero.p2 { --hero: 66px; }
  .logo { width: 210px; height: auto; }
  h1 { font-size: 16px; }
}
@media (max-width: 350px) {
  .title, .hero.p2 { --hero: 54px; }
  .logo { width: 172px; }
}
</style>
