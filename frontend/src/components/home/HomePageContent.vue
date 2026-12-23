<script setup>
// 一般對戰：自己選遊戲，每款第一次的勝負累計到比分
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { gameLobbyCards } from '@/data/gameLobby'
import { fetchLobbyScore, resetLobbyScore, summarizeLobby } from '@/data/lobbyScore'
import ScoreStrip from '@/components/home/ScoreStrip.vue'
import VictoryCelebration from '@/components/home/VictoryCelebration.vue'
import { assetUrl } from '@/utils/assetUrl'

const lobbyStore = ref({ results: {} })
const victoryDismissed = ref(false)
const summary = computed(() => summarizeLobby(lobbyStore.value))
const showVictory = computed(() => summary.value.finished && !victoryDismissed.value)

const LABELS = { p1: '玩家 1 勝', p2: '玩家 2 勝', draw: '平手' }
const resultFor = (route) => summary.value.results[route] ?? null
const coverFor = (no) => assetUrl(`/assets/HOME/covers/cover-G${no}.png`)

async function handleReset() {
  if (!window.confirm('確定要重置比分嗎？兩邊的勝場會歸零，所有遊戲重新計分。')) return
  lobbyStore.value = await resetLobbyScore()
  victoryDismissed.value = false
}

onMounted(async () => { lobbyStore.value = await fetchLobbyScore() })
</script>

<template>
  <ScoreStrip class="px-panel" :names="['玩家 1', '玩家 2']" :scores="[summary.p1, summary.p2]">
    <p class="count">已比 {{ summary.played }} / {{ summary.total }} 款<template v-if="summary.draws">，平手 {{ summary.draws }}</template></p>
    <button type="button" class="px-btn small" :disabled="!summary.played" @click="handleReset">重置比分</button>
  </ScoreStrip>

  <section class="grid" aria-label="遊戲">
    <component
      :is="resultFor(card.route) ? 'article' : RouterLink"
      v-for="card in gameLobbyCards"
      :key="card.id"
      :to="resultFor(card.route) ? undefined : card.route"
      class="card"
      :class="resultFor(card.route)"
    >
      <div class="cover">
        <img :src="coverFor(card.no)" alt="" loading="lazy">
        <span v-if="resultFor(card.route)" class="stamp">{{ LABELS[resultFor(card.route)] }}</span>
      </div>
      <h2>{{ card.title }}</h2>
      <p>{{ card.description }}</p>
    </component>
  </section>

  <VictoryCelebration
    v-if="showVictory"
    :winner="summary.winner"
    :names="['玩家 1', '玩家 2']"
    :scores="[summary.p1, summary.p2]"
    action="重置比分，開始新的一輪"
    @action="handleReset"
    @close="victoryDismissed = true"
  />
</template>

<style scoped>
.count { font-weight: 700; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 24px 22px; padding: 6px; }
.card {
  display: block; padding-bottom: 12px; background: var(--panel); border: 3px solid var(--ink); box-shadow: 0 0 0 3px var(--line), 0 0 0 6px var(--ink);
  transition: transform 0.12s steps(3);
}
a.card:hover, a.card:focus-visible { transform: translateY(-6px); box-shadow: 0 0 0 3px var(--gold), 0 0 0 6px var(--ink), 0 12px 0 0 rgb(18 10 36 / 0.5); }
.cover { position: relative; aspect-ratio: 16 / 9; background: var(--well); border-bottom: 3px solid var(--ink); }
.cover img { display: block; width: 100%; height: 100%; object-fit: cover; }
h2 { padding: 10px 14px 2px; font: 900 18px/1.3 var(--display); }
a.card:hover h2 { color: var(--gold); }
.card p { margin: 0 14px; font-size: 14px; line-height: 1.5; color: var(--dim); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
article.card .cover img { filter: brightness(0.4) saturate(0.6); }
.stamp { position: absolute; inset: 0; display: grid; place-items: center; font: 900 24px/1 var(--display); -webkit-text-stroke: 6px var(--ink); paint-order: stroke fill; }
.p1 .stamp { color: var(--red); }
.p2 .stamp { color: var(--blue); }
@media (prefers-reduced-motion: reduce) { .card { transition: none; } }
</style>
