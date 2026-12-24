<template>
  <main class="home-view">
    <HomePixelBackground />
    <HomePageHeader :mode="state.mode" @change="setMode" />
    <MobileLobby v-if="isTouch" />
    <HomePageContent v-else-if="state.mode === 'normal'" />
    <TeamBattle v-else :state="state" />
    <HomePageFooter v-if="!isTouch" />
  </main>
</template>

<script setup>
import { reactive, watch } from 'vue'
import HomePixelBackground from '@/components/home/HomePixelBackground.vue'
import HomePageHeader from '@/components/home/HomePageHeader.vue'
import HomePageContent from '@/components/home/HomePageContent.vue'
import HomePageFooter from '@/components/home/HomePageFooter.vue'
import MobileLobby from '@/components/home/MobileLobby.vue'
import TeamBattle from '@/components/home/TeamBattle.vue'
import { isTouch } from '@/shared/touch/device'
import { loadTournament, saveTournament } from '@/data/tournament'
import '@/components/home/pixel-ui.css'

// 競賽設定與賽程一有變動就存到本機，關掉分頁也能接著比
const state = reactive(loadTournament())
watch(state, () => saveTournament(state), { deep: true, flush: 'sync' })

function setMode(mode) {
  state.mode = mode
}
</script>

<style scoped>
.home-view {
  position: relative;
  min-height: 100vh;
  width: min(1320px, calc(100% - 2.5rem));
  margin: 0 auto;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-content: start;
  gap: 26px;
  padding: calc(18px + env(safe-area-inset-top)) 0 calc(32px + env(safe-area-inset-bottom));
  color: var(--paper);
  font-family: 'Noto Sans TC', 'Microsoft JhengHei', 'PingFang TC', system-ui, sans-serif;
}
/* 像素遊樂場背景在 HomePixelBackground.vue（fixed，z-index -1） */
</style>
