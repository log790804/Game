// 畫面配置，單位是像素（40 像素 = 1 公尺），原點在畫面中央。
import { isTouch } from '../../shared/touch/device.js'

export const VIEW = 420
export const WIDE = 746 // 至少要看到這麼寬
export const GROUND = -190
export const SCROLL = { x: 0, y: isTouch ? 76 : 82, w: 372 }
export const TILE = { y: -68, dx: 80, dy: 51, w: 104 }
// 手機的按鍵在畫面兩側，人往中間站
export const STAND = isTouch ? 112 : 276
export const BOMB_Y = GROUND + 128

const OFF = [[-1, 0], [0, 1], [1, 0], [0, -1]] // 左、上、右、下
export const tilePos = (k) => [OFF[k][0] * TILE.dx, TILE.y + OFF[k][1] * TILE.dy]
