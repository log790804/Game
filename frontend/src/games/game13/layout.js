// 棋盤在畫面上的位置：一格 24 x 17 像素（40 像素 = 1 公尺），棋盤中央為原點。
import { N } from './board.js'

export const CW = 24 / 40
export const CH = 17 / 40
export const cellX = (c) => (c - 7) * CW
export const cellY = (r) => (7 - r) * CH
export const cellAt = (x, y) => {
  const c = Math.round(x / CW + 7)
  const r = Math.round(7 - y / CH)
  return r < 0 || c < 0 || r >= N || c >= N ? -1 : r * N + c
}
export const HOME = { x: 7.2, y: -1.28 } // 棋手的站位（左右對稱）
export const TRAY = { x: 7.05, y: -3.3, gap: 1.12 } // 術法列
