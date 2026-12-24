<template>
  <div class="grade">
    <span id="g23-grade">難度</span>
    <div role="group" aria-labelledby="g23-grade" class="seg">
      <button v-for="[k, name] in GRADES" :key="k" type="button" :aria-pressed="settings.grade === k" @click="settings.grade = k">{{ name }}</button>
    </div>
    <p>{{ NOTE[settings.grade] }}</p>
  </div>
</template>

<script setup>
import { GRADES } from './sim'

defineProps({ settings: { type: Object, required: true } })
const NOTE = {
  easy: '時間較長，游標指到誰，和他矛盾的證詞就會打 ✗。',
  normal: '要自己比對證詞；電腦會賭，也會用記號騙你。',
  hard: '時間短，一開始就有複雜證詞；電腦想得快，常插隊和激將。'
}
</script>

<style scoped>
.grade { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 6px 12px; font-size: 15px; font-weight: 700; }
.grade p { flex-basis: 100%; margin: 0; font-size: 14px; font-weight: 500; }
.seg { display: flex; border: 2px solid #120a24; }
button { min-height: 44px; padding: 4px 16px; border: 0; background: #4a3a86; color: #fff4e0; font: inherit; cursor: pointer; }
button[aria-pressed='true'] { background: #ffc83a; color: #120a24; }
button:focus-visible { outline: 3px solid #fff4e0; outline-offset: 2px; }
</style>
