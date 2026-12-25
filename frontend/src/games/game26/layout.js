// 畫面配置，單位是像素（40 像素 = 1 公尺），原點在畫面中央。
import { isTouch } from '../../shared/touch/device.js'

export const VIEW = 420
export const WIDE = 746 // 至少要看到這麼寬
export const SCREEN = { x: 0, y: 72 }
export const GROUND = -190
export const RECORD = { x: 0, y: -96 }
// 手機的按鍵在畫面兩側，人往中間站
export const STAND = isTouch ? 118 : 326
