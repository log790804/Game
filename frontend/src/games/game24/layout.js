// 面板的版面：升級、大招與七張兵卡。畫面和點擊判定共用，純資料，可直接用 Node 測試。
// 單位是像素（1 公尺 40 像素），x 從畫面左緣算起，y 以地面為 0、向上為正。
import { TROOPS } from './balance.js'

export const WIDE = 1040
export const BOTTOM = -194
export const PANEL = -50 // 面板上緣

const ACTIONS = ['tower', 'income', 'soup', 'treat']
const cards = (x, step, w, y, h) => TROOPS.map((t, i) => ({ kind: 'card', i, x: x + w / 2 + i * step, y, w, h }))

// 雙人：左右各半邊
const side = (left) => [
  { kind: 'money', x: left + 54, y: -70, w: 92, h: 34 },
  ...ACTIONS.map((kind, i) => ({ kind, x: left + 152 + i * 102, y: -70, w: 100, h: 34 })),
  ...cards(left + 9, 72, 68, -139, 98)
]
const DUO = [side(0), side(WIDE / 2)]
// 單人：整條都給玩家，按鈕大到手機點得到
const SOLO = [
  { kind: 'money', x: 64, y: -121, w: 112, h: 134 },
  ...cards(126, 92, 88, -121, 134),
  ...ACTIONS.map((kind, i) => ({ kind, x: 839 + (i % 2) * 130, y: i < 2 ? -87 : -155, w: 126, h: 66 }))
]
export const slots = (id, solo) => (solo ? (id ? [] : SOLO) : DUO[id])

// 點到哪一格；單人才能點
export const hit = (x, y) => SOLO.find((r) => r.kind !== 'money' && Math.abs(x - r.x) <= r.w / 2 + 2 && Math.abs(y - r.y) <= r.h / 2 + 2) ?? null
export const orderOf = (r) => (r.kind === 'card' ? { deploy: r.i } : r.kind === 'tower' || r.kind === 'income' ? { upgrade: r.kind } : { ult: r.kind })
