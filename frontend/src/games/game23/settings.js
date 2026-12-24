// 難度設定，只存在這台裝置。
import { reactive, watch } from 'vue'
import { GRADES } from './sim'

const KEY = 'game23.settings'
export function useSettings() {
  let saved = {}
  try { saved = JSON.parse(localStorage.getItem(KEY)) ?? {} } catch { /* 沒有設定就用預設值 */ }
  // 沒選過難度的人先從新手開始，畫面會標出互相矛盾的證詞
  const settings = reactive({ grade: GRADES.some(([k]) => k === saved.grade) ? saved.grade : 'easy' })
  watch(settings, () => { try { localStorage.setItem(KEY, JSON.stringify(settings)) } catch { /* 存不下就只在這次有效 */ } })
  return settings
}
