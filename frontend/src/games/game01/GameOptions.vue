<template>
  <label>盤面
    <select v-model="settings.size" @change="$emit('change', $event)">
      <option v-for="(s, k) in SIZES" :key="k" :value="k">{{ s.cols }}×{{ s.rows }}</option>
    </select>
  </label>
  <label>玩法
    <select v-model="settings.mode" @change="$emit('change', $event)">
      <option value="race">同時搶牌</option>
      <option value="turn">輪流翻牌</option>
    </select>
  </label>
  <label v-if="settings.mode === 'race' && !isTouch">滑鼠
    <select v-model.number="settings.mouse" @change="$emit('change', $event)">
      <option :value="0">玩家 1</option>
      <option :value="1">玩家 2</option>
    </select>
  </label>
  <button type="button" @click="$emit('faces')">自訂牌面</button>
</template>

<script setup>
import { SIZES } from './runes'
import { isTouch } from '@/shared/touch/device'

defineProps({ settings: { type: Object, required: true } })
defineEmits(['change', 'faces'])
</script>
