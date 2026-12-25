// 畫面配置，單位是像素（1 公尺 = 40 像素），原點在畫面中央。上半是戰場，下半是兩人的合成盤。
import { CELLS, posOf } from './sim.js'

export const VIEW = 450
export const GROUND = -30
export const ALTAR = { y: -139, w: 292, h: 186, cw: 54, ch: 51.4 }
// 每人合成盤的中心、說明卡的中心與寬度
const DESK = [{ x: -258, card: -56, w: 108 }, { x: 258, card: 56, w: 108 }]
export const seats = DESK.map((s) => ({ ...s }))
export const KEYS = [-152, -177] // 說明卡上「合成」「召喚」兩顆鍵的高度
export const EVO = 210 // 說明卡至少這麼寬，才放得下四階的進化圖

// 手機只有單人：自己的合成盤靠左，右下角留給螢幕按鍵。zoom 是一格像素等於幾個 CSS 像素
export function place(vw, zoom) {
  const s = seats[0]
  const edge = Math.min(56, Math.max(6, (vw - 640) * 0.2))
  s.x = -vw / 2 + edge + ALTAR.w / 2
  const from = s.x + ALTAR.w / 2 + 8
  s.w = Math.round(Math.max(108, Math.min(240, vw / 2 - 236 / zoom - from)) / 2) * 2
  s.card = from + s.w / 2
}
export const restore = () => DESK.forEach((s, i) => Object.assign(seats[i], s))

export const cellPos = (id, i) => {
  const [c, r] = posOf(i)
  return [seats[id].x + (c - 2) * ALTAR.cw, ALTAR.y + (1 - r) * ALTAR.ch]
}
// 玩家 1 的畫面座標換成 { cell }、{ key } 或 { field }
export function hit(x, y) {
  if (y > GROUND - 12) return { field: true }
  for (let i = 0; i < CELLS; i += 1) {
    const [a, b] = cellPos(0, i)
    if (Math.abs(x - a) <= ALTAR.cw / 2 && Math.abs(y - b) <= ALTAR.ch / 2) return { cell: i }
  }
  const k = KEYS.findIndex((b) => Math.abs(y - b) < 12)
  return k >= 0 && Math.abs(x - seats[0].card) < 50 ? { key: ['attack', 'power'][k] } : null
}
