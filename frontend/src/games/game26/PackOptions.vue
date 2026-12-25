<template>
  <div class="pack">
    <span id="g26-pack">曲庫</span>
    <div role="group" aria-labelledby="g26-pack" class="seg">
      <button v-for="[k, name] in PACKS" :key="k" type="button" :aria-pressed="settings.pack === k" @click="settings.pack = k">{{ name }}</button>
    </div>
    <p>{{ NOTE[settings.pack] }}</p>
  </div>
</template>

<script setup>
import { inPack, PACKS } from './songs'

defineProps({ settings: { type: Object, required: true } })
const count = (k) => `${inPack(k).length} 首`
const NOTE = {
  all: `三種混著出，共 ${count('all')}。`,
  zh: `兒歌、傳統歌謠與唸謠，共 ${count('zh')}。`,
  poem: `唐詩絕句配上自編旋律，共 ${count('poem')}。`,
  en: `從小聽到大的英文歌，一次接一個單字，共 ${count('en')}。`
}
</script>

<style scoped>
.pack { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 6px 12px; font-size: 15px; font-weight: 700; }
.pack p { flex-basis: 100%; margin: 0; font-size: 14px; font-weight: 500; }
.seg { display: flex; border: 2px solid #120a24; }
button { min-height: 44px; padding: 4px 14px; border: 0; background: #4a3a86; color: #fff4e0; font: inherit; cursor: pointer; }
button[aria-pressed='true'] { background: #ffc83a; color: #120a24; }
button:focus-visible { outline: 3px solid #fff4e0; outline-offset: 2px; }
</style>
