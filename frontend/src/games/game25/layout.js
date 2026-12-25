// 畫面配置，單位是像素（1 公尺 = 40 像素），原點在畫面中央。上半是戰場，下半是兩人的合成盤。
import { posOf } from './sim.js'

export const VIEW = 450
export const GROUND = -30
export const ALTAR = { x: 258, y: -139, w: 292, h: 186, cw: 54, ch: 51.4 }
export const cellPos = (id, i) => {
  const [c, r] = posOf(i)
  return [(id ? 1 : -1) * ALTAR.x + (c - 2) * ALTAR.cw, ALTAR.y + (1 - r) * ALTAR.ch]
}
