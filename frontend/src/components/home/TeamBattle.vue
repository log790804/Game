<script setup>
// 紅藍競賽：沒有賽程時顯示設定，有賽程時顯示賽事看板
import { createRun } from '@/data/tournament'
import TeamSetup from '@/components/home/TeamSetup.vue'
import MatchBoard from '@/components/home/MatchBoard.vue'

const props = defineProps({ state: { type: Object, required: true } })
const state = props.state

function start() {
  state.run = createRun(state.setup)
  window.scrollTo(0, 0)
}
</script>

<template>
  <MatchBoard v-if="state.run" :key="state.run.id" :run="state.run" @again="start" @leave="state.run = null" />
  <TeamSetup v-else :setup="state.setup" @start="start" />
</template>
