// 難度設定，只存在這台裝置。
import { reactive, watch } from 'vue'
import { GRADES } from './sim'

const KEY = 'game23.settings'
export function useSettings() {
  let saved = {}
  try { saved = JSON.parse(localStorage.getItem(KEY)) ?? {} } catch { /* 沒有設定就用預設值 */ }
  const settings = reactive({ grade: GRADES.some(([k]) => k === saved.grade) ? saved.grade : 'normal' })
  watch(settings, () => { try { localStorage.setItem(KEY, JSON.stringify(settings)) } catch { /* 存不下就只在這次有效 */ } })
  return settings
}
