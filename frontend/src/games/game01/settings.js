// 盤面、玩法、滑鼠與自訂牌面的設定；另外把舊版戰績轉成共用格式。
import { reactive, watch } from 'vue'
import { fetchGameStore, writeGameStore } from '@/services/gameStoreRepository'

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

// 舊版紀錄的欄位是 finalScores、completedAt
export function convertRecord(r) {
  if (r.scoreP1 !== undefined) return r
  const score = (i) => r.finalScores?.[i]?.score ?? 0
  return { winner: !r.winner || r.winner === '平手' ? '平手' : `${r.winner} 獲勝`, scoreP1: score(0), scoreP2: score(1), date: r.completedAt ?? r.startedAt ?? new Date().toISOString() }
}
export async function migrateRecords() {
  try {
    const store = await fetchGameStore('game01.json')
    if (store.records.some((r) => r.scoreP1 === undefined)) await writeGameStore('game01.json', { records: store.records.map(convertRecord) })
  } catch (err) {
    console.warn('舊戰績轉換失敗', err)
  }
}
