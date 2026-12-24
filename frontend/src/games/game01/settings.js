// 盤面、玩法、滑鼠與自訂牌面的設定。
import { reactive, watch } from 'vue'

const KEY = 'game01.settings'
const DEFAULTS = { size: '6x4', mode: 'race', mouse: 0, faces: [] }

export function useSettings() {
  let saved = {}
  try { saved = JSON.parse(localStorage.getItem(KEY)) ?? {} } catch { /* 沒有設定就用預設值 */ }
  const settings = reactive({ ...DEFAULTS, ...saved })
  if (!Array.isArray(settings.faces)) settings.faces = []
  const stop = watch(settings, () => { try { localStorage.setItem(KEY, JSON.stringify(settings)) } catch { /* 存不下就只在這次有效 */ } }, { deep: true })
  return { settings, stop }
}
