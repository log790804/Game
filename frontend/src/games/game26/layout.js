// 畫面配置，單位是像素（40 像素 = 1 公尺），原點在畫面中央。
import { isTouch } from '../../shared/touch/device.js'

export const VIEW = 420
export const WIDE = 746 // 至少要看到這麼寬
export const SCREEN = { x: 0, y: 72, w: 408 }
export const GROUND = -190
export const RECORD = { x: 0, y: -96 }
export const PLATE = { w: 80, x: 150, y: -120, dx: 88, dy: 44 }
// 手機的按鍵在畫面兩側，人往中間站
export const STAND = isTouch ? 118 : 326

const OFF = [[-1, 0], [0, 1], [1, 0], [0, -1]] // 左、上、右、下
export const tilePos = (id, k) => [(id ? 1 : -1) * PLATE.x + OFF[k][0] * PLATE.dx, PLATE.y + OFF[k][1] * PLATE.dy]
export const rowX = (id) => (id ? 1 : -1) * 150
export const ROW_Y = -31
