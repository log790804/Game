<script setup>
// 手機大廳：只列遊戲，不計兩人比分。能玩的排前面，還沒做觸控操作的變暗並標明。
import { RouterLink } from 'vue-router'
import { gameLobbyCards } from '@/data/gameLobby'
import { assetUrl } from '@/utils/assetUrl'

const open = gameLobbyCards.filter((c) => c.touch)
const later = gameLobbyCards.filter((c) => !c.touch)
const coverFor = (no) => assetUrl(`/assets/HOME/covers/cover-G${no}.webp`)
</script>

<template>
  <section aria-labelledby="m-open">
    <h2 id="m-open">現在就能玩</h2>
    <div class="grid">
      <RouterLink v-for="c in open" :key="c.id" :to="c.route" class="card">
        <img :src="coverFor(c.no)" alt="">
        <h3>{{ c.title }}</h3>
        <p>{{ c.touch === 'duo' ? '單人，或兩人一起玩' : '單人對電腦' }}</p>
      </RouterLink>
    </div>
  </section>
  <section aria-labelledby="m-later">
    <h2 id="m-later">手機版製作中</h2>
    <p class="hint">這些遊戲目前請用電腦玩。</p>
    <div class="grid small">
      <div v-for="c in later" :key="c.id" class="card off">
        <img :src="coverFor(c.no)" alt="" loading="lazy">
        <h3>{{ c.title }}</h3>
      </div>
    </div>
  </section>
</template>

<style scoped>
h2 { margin-bottom: 12px; font: 900 20px/1.3 var(--display); text-shadow: 0 3px 0 var(--ink); }
.hint { margin: -8px 0 12px; font-size: 14px; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 18px 16px; padding: 0 6px; }
.grid.small { grid-template-columns: repeat(auto-fill, minmax(100px, 1fr)); gap: 14px; }
.card { display: block; padding-bottom: 10px; background: var(--panel); border: 3px solid var(--ink); box-shadow: 0 0 0 3px var(--line), 0 0 0 6px var(--ink); -webkit-tap-highlight-color: transparent; }
a.card:active { transform: translateY(3px); box-shadow: 0 0 0 3px var(--gold), 0 0 0 6px var(--ink); }
img { display: block; width: 100%; aspect-ratio: 16 / 9; object-fit: cover; border-bottom: 3px solid var(--ink); }
h3 { padding: 8px 10px 0; font: 900 16px/1.3 var(--display); }
.card p { padding: 2px 10px 0; font-size: 13px; line-height: 1.4; color: var(--gold); }
.off { box-shadow: none; padding-bottom: 6px; }
.off img { filter: grayscale(0.9) brightness(0.5); }
.off h3 { padding: 6px 6px 0; font-size: 13px; color: var(--dim); }
</style>
