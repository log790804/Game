// 曲庫設定與玩家自己加的 YouTube 歌曲，只存在這台裝置。
import { reactive, watch } from 'vue'
import { POP } from './pop'
import { PACKS } from './songs'

export const CHOICES = [['pop', '流行歌搶答'], ...PACKS.map(([k, name]) => [k, k === 'all' ? '老歌唐詩' : name])]
const KEY = 'game26.settings'
export function useSettings() {
  let saved = {}
  try { saved = JSON.parse(localStorage.getItem(KEY)) ?? {} } catch { /* 沒有設定就用預設值 */ }
  const mine = Array.isArray(saved.mine) ? saved.mine.filter((id) => /^[\w-]{11}$/.test(id)) : []
  const settings = reactive({ pack: CHOICES.some(([k]) => k === saved.pack) ? saved.pack : 'pop', mine, only: !!saved.only })
  watch(settings, () => { try { localStorage.setItem(KEY, JSON.stringify(settings)) } catch { /* 存不下就只在這次有效 */ } })
  return settings
}

export const ENOUGH = 4 // 自選歌曲至少要這麼多首，才能只玩自選
export function popSongs({ mine, only }) {
  const own = mine.map((id) => POP.find((s) => s.id === id) ?? { id, title: '', by: '' })
  return only && own.length >= ENOUGH ? own : [...own, ...POP.filter((s) => !mine.includes(s.id))]
}
