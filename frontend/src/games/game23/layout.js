// 畫面配置，單位是像素（40 像素 = 1 公尺），原點在畫面中央。畫面與點擊共用。
import { CLUES, COLS, SAY } from './case.js'

export const VIEW = 420
export const WIDE = 746 // 至少要看到這麼寬
export const CELL = { w: 76, h: 114, y: [80, -36] }
export const SLIP = { x: 301, y: 114, gap: 44, w: 136, h: 42 }
export const DESK = { x: 0, y: -148, w: 452, h: 86 }
export const HERO = { x: 303, y: -143 }
export const CARD = { w: 34, h: 44, x: 303, y: -79, gap: 40 }

export const cellPos = (i) => [((i % COLS) - (COLS - 1) / 2) * CELL.w, CELL.y[i < COLS ? 0 : 1]]
// 第 1、2 句在最上面一排的左右，第 3、4 句在下一排，依此類推
export const slipPos = (i) => [(i % SAY ? 1 : -1) * SLIP.x, SLIP.y - Math.floor(i / SAY) * SLIP.gap]
export const cardPos = (id, k, n = 3) => [(id ? 1 : -1) * CARD.x + (k - (n - 1) / 2) * CARD.gap, CARD.y]

const inside = (x, y, [cx, cy], w, h) => Math.abs(x - cx) <= w / 2 && Math.abs(y - cy) <= h / 2

// 點到什麼：玩家自己的技能牌 c、嫌疑人 s、證詞 t；都不是就回傳 null
export function hit(x, y, cards = 0) {
  for (let i = 0; i < cards; i += 1) if (inside(x, y, cardPos(0, i, cards), CARD.gap, CARD.h + 4)) return { zone: 'c', i }
  for (let i = 0; i < COLS * 2; i += 1) if (inside(x, y, cellPos(i), CELL.w, CELL.h)) return { zone: 's', i }
  for (let i = 0; i < CLUES; i += 1) if (inside(x, y, slipPos(i), SLIP.w, SLIP.gap)) return { zone: 't', i }
  return null
}
