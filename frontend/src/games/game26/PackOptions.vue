<template>
  <div class="pack">
    <span id="g26-pack">玩法</span>
    <div role="group" aria-labelledby="g26-pack" class="seg">
      <button v-for="[k, name] in CHOICES" :key="k" type="button" :aria-pressed="settings.pack === k" @click="settings.pack = k">{{ name }}</button>
    </div>
    <p>{{ note }}</p>
    <form v-if="settings.pack === 'pop'" @submit.prevent="add">
      <label for="g26-link">加自己的歌</label>
      <input id="g26-link" v-model="link" type="text" placeholder="貼上 YouTube 連結" autocomplete="off" @keydown.stop>
      <button type="submit">加入</button>
      <template v-if="settings.mine.length">
        <button type="button" :aria-pressed="settings.only" :disabled="settings.mine.length < ENOUGH" @click="settings.only = !settings.only">只玩自選（{{ settings.mine.length }} 首）</button>
        <button type="button" @click="settings.mine = []; settings.only = false; told = '自選歌曲已清空'">清空自選</button>
      </template>
      <span role="status">{{ told }}</span>
    </form>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { POP, videoIds } from './pop'
import { CHOICES, ENOUGH } from './settings'
import { inPack } from './songs'

const props = defineProps({ settings: { type: Object, required: true } })
const link = ref('')
const told = ref('')
const count = (k) => `${inPack(k).length} 首`
const NOTE = {
  pop: `${POP.length} 首流行歌，播 YouTube 官方影片。音樂一停就搶答，開口唱下一句，再放原唱由對手判定。需要網路。`,
  all: `兒歌、唸謠、唐詩和英文老歌混著出，共 ${count('all')}。從選項接出下一句，不用網路。`,
  zh: `兒歌、傳統歌謠與唸謠，共 ${count('zh')}。從選項接出下一句。`,
  poem: `唐詩宋詞配上自編旋律，共 ${count('poem')}。從選項接出下一句。`,
  en: `從小聽到大的英文歌，一次接一個單字，共 ${count('en')}。`
}
const note = computed(() => NOTE[props.settings.pack])
function add() {
  const ids = videoIds(link.value).filter((id) => !props.settings.mine.includes(id))
  told.value = ids.length ? `加入 ${ids.length} 首` : '找不到新的 YouTube 影片連結'
  props.settings.mine.push(...ids)
  if (ids.length) link.value = ''
}
</script>

<style scoped>
.pack, form { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 6px 12px; font-size: 15px; font-weight: 700; }
.pack p { flex-basis: 100%; margin: 0; font-size: 14px; font-weight: 500; }
form { flex-basis: 100%; font-size: 14px; gap: 6px 8px; }
.seg { display: flex; border: 2px solid #120a24; }
button { min-height: 44px; padding: 4px 13px; border: 0; background: #4a3a86; color: #fff4e0; font: inherit; cursor: pointer; }
button[aria-pressed='true'] { background: #ffc83a; color: #120a24; }
button:disabled { opacity: 0.55; cursor: default; }
button:focus-visible, input:focus-visible { outline: 3px solid #fff4e0; outline-offset: 2px; }
input { width: 190px; min-height: 44px; padding: 4px 10px; border: 2px solid #7a56c8; background: #120a24; color: #fff4e0; font: inherit; font-size: 16px; }
</style>
