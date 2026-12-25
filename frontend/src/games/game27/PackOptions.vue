<template>
  <div class="pack">
    <span id="g27-pack">題庫</span>
    <div role="group" aria-labelledby="g27-pack" class="seg">
      <button v-for="[k, name] in PACKS" :key="k" type="button" :aria-pressed="settings.pack === k" @click="settings.pack = k">{{ name }}</button>
    </div>
    <p>{{ settings.pack === 'all' ? '加入少見的成語，錯字陷阱也來得更早。' : '台灣常用的成語，越接到後面錯字陷阱越多。' }}</p>
  </div>
</template>

<script setup>
import { PACKS } from './words'

defineProps({ settings: { type: Object, required: true } })
</script>

<style scoped>
.pack { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 6px 12px; font-size: 15px; font-weight: 700; }
.pack p { flex-basis: 100%; margin: 0; font-size: 14px; font-weight: 500; }
.seg { display: flex; border: 2px solid #120a24; }
button { min-height: 44px; padding: 4px 14px; border: 0; background: #5a3a7a; color: #fff4e0; font: inherit; cursor: pointer; }
button[aria-pressed='true'] { background: #ffc83a; color: #120a24; }
button:focus-visible { outline: 3px solid #fff4e0; outline-offset: 2px; }
</style>
