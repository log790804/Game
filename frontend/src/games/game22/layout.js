// 圖片在世界裡的位置（像素，畫面中央為原點，y 向上）。
// 電腦：左右各兩張，上下對照；手機：只有自己的兩張，左右對照。
import { PH, PW } from './puzzle.js'

export const layout = { touch: false, w: 1020, h: 574, inset: 0, pics: [], cards: [{ x: -128, y: 236 }, { x: 128, y: 236 }] }

// 依舞台比例排版；inset 是手機瀏海要讓開的寬度（佔畫面寬的比例）
export function arrange(touch, aspect, inset = 0) {
  layout.touch = touch
  if (touch) {
    layout.w = Math.min(1190, 992 / (1 - inset * 2))
    layout.h = Math.max(400, layout.w / aspect)
    const y = layout.h / 2 - layout.h * 0.19 - 14 - PH / 2
    layout.pics = [0, 1].map((side) => ({ p: 0, side, x: (side ? 1 : -1) * 247, y }))
  } else {
    layout.h = Math.max(574, 1020 / aspect)
    layout.w = layout.h * aspect
    layout.pics = [0, 1].flatMap((p) => [0, 1].map((side) => ({ p, side, x: (p ? 1 : -1) * 264, y: side ? -169 : 67 })))
    layout.cards.forEach((c) => { c.y = layout.h / 2 - 50 })
  }
  return layout
}

// 畫面上的一點落在哪張圖；mirrored(玩家) 是那位玩家的第二張圖有沒有左右顛倒
export function pictureAt(wx, wy, mirrored, slack = 6) {
  for (const q of layout.pics) {
    const x = wx - q.x + PW / 2
    const y = q.y + PH / 2 - wy
    if (x < -slack || y < -slack || x > PW + slack || y > PH + slack) continue
    return { ...q, x: q.side && mirrored(q.p) ? PW - x : x, y }
  }
  return null
}
