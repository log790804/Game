// 操作輔助的設定與已經學過的動作，只存在這台裝置。
import { reactive, watch } from 'vue'

const KEY = 'game21.assist'
export const LEVELS = [['full', '全開'], ['hint', '只提示'], ['off', '關閉']]

export function useSettings() {
  let saved = {}
  try { saved = JSON.parse(localStorage.getItem(KEY)) ?? {} } catch { /* 沒有設定就用預設值 */ }
  const settings = reactive({
    level: LEVELS.some(([k]) => k === saved.level) ? saved.level : 'full',
    learned: { ...(saved.learned && typeof saved.learned === 'object' ? saved.learned : {}) }
  })
  watch(settings, () => { try { localStorage.setItem(KEY, JSON.stringify(settings)) } catch { /* 存不下就只在這次有效 */ } }, { deep: true })
  return settings
}
