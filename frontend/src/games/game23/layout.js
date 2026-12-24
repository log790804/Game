// 畫面配置，單位是像素（40 像素 = 1 公尺），原點在畫面中央。畫面與點擊共用。
import { COLS } from './case.js'

export const VIEW = 420
export const WIDE = 746 // 至少要看到這麼寬
export const CELL = { w: 76, h: 114, y: [80, -36] }
export const SLIP = { x: 301, y: 114, gap: 44, w: 136, h: 42 }
export const DESK = { x: 0, y: -148, w: 452, h: 86 }
export const HERO = { x: 303, y: -143 }
export const ROW = { w: 208, h: 23, x: 112, y: -122, gap: 24 }

export const cellPos = (i) => [((i % COLS) - (COLS - 1) / 2) * CELL.w, CELL.y[i < COLS ? 0 : 1]]
export const slipPos = (id, k) => [(id ? 1 : -1) * SLIP.x, SLIP.y - k * SLIP.gap]
// 單人電腦版：桌面右半邊的「說真話、說假話」按鈕
export const BUTTON = { w: 100, h: 46, y: DESK.y + 4 }
export const buttonPos = (k) => [60 + k * 106, BUTTON.y]
export const rowPos = (id, k) => [(id ? 1 : -1) * ROW.x, ROW.y - k * ROW.gap]

const inside = (x, y, [cx, cy], w, h) => Math.abs(x - cx) <= w / 2 && Math.abs(y - cy) <= h / 2

// 點到什麼：嫌疑人 s、證詞 t、問題 o、按鈕 b；都不是就回傳 null
export function hit(x, y, picking, buttons) {
  if (picking) {
    if (buttons) for (let i = 0; i < 2; i += 1) if (inside(x, y, buttonPos(i), BUTTON.w, BUTTON.h)) return { zone: 'b', i }
    for (let id = 0; id < 2; id += 1) for (let i = 0; i < 3; i += 1) if (inside(x, y, rowPos(id, i), ROW.w, ROW.gap)) return { zone: 'o', id, i }
    return null
  }
  for (let i = 0; i < COLS * 2; i += 1) if (inside(x, y, cellPos(i), CELL.w, CELL.h)) return { zone: 's', i }
  for (let id = 0; id < 2; id += 1) for (let i = 0; i < 4; i += 1) if (inside(x, y, slipPos(id, i), SLIP.w, SLIP.gap)) return { zone: 't', id, i }
  return null
}
