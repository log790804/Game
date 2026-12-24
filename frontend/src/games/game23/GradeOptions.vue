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
  easy: '時間較長，會標出矛盾的證詞並數好假話；電腦比較老實。',
  normal: '時間正常，會標出矛盾的證詞；電腦常常騙人。',
  hard: '沒有任何提示，一開始就有複雜線索；電腦會騙人，也會亂畫記號。'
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
