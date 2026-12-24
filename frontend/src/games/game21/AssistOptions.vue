<template>
  <div class="assist">
    <span id="g21-assist">新手輔助</span>
    <div role="group" aria-labelledby="g21-assist" class="seg">
      <button v-for="[k, name] in LEVELS" :key="k" type="button" :aria-pressed="settings.level === k" @click="settings.level = k">{{ name }}</button>
    </div>
    <button v-if="settings.level !== 'off' && Object.keys(settings.learned).length" type="button" class="again" @click="settings.learned = {}">重看教學</button>
    <p>{{ NOTE[settings.level] }}</p>
  </div>
</template>

<script setup>
import { isTouch } from '@/shared/touch/device'
import { LEVELS } from './settings'

defineProps({ settings: { type: Object, required: true } })
const NOTE = {
  full: isTouch ? '會自己跑到球下面，每顆球按一下就會打回去，早按晚按都算。' : '單人練習時會自己跑到球下面，每顆球按一下空白鍵或點滑鼠就會打回去，早按晚按都算。',
  hint: '只提示該按哪個鍵，跑位和時機都靠自己。',
  off: '沒有提示，球速正常。'
}
</script>

<style scoped>
.assist { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 6px 12px; font-size: 15px; font-weight: 700; }
.assist p { flex-basis: 100%; margin: 0; font-size: 14px; font-weight: 500; }
.seg { display: flex; border: 2px solid #120a24; }
button { min-height: 44px; padding: 4px 16px; border: 0; background: #4a3a86; color: #fff4e0; font: inherit; cursor: pointer; }
button[aria-pressed='true'] { background: #ffc83a; color: #120a24; }
button:focus-visible { outline: 3px solid #fff4e0; outline-offset: 2px; }
.again { border: 2px solid #120a24; }
</style>
