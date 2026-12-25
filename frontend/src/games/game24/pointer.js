// 單人時可以直接點卡片與按鈕：手機用手指，電腦用滑鼠；數字鍵 1～7 直接派出對應的兵。
// 雙人時停用，免得分不清是誰點的。
import { createInput } from '@/shared/arcade/input'
import { play } from '@/shared/arcade/solo'
import { TROOPS } from './balance'
import { hit, orderOf } from './layout'

const DIGITS = Object.fromEntries(TROOPS.map((t, i) => [`n${i}`, [`Digit${i + 1}`]]))

export const pointer = { orders: [], solo: () => false }

export function bindPointer(canvas, stage) {
  const down = (e) => {
    if (!pointer.solo() || e.button) return
    const b = canvas.getBoundingClientRect()
    const x = stage.cam.x * stage.ppm + ((e.clientX - b.left) / b.width - 0.5) * stage.vw
    const y = stage.cam.y * stage.ppm + (0.5 - (e.clientY - b.top) / b.height) * stage.vh
    const r = hit(x, y)
    if (r) pointer.orders.push(orderOf(r))
  }
  canvas.addEventListener('pointerdown', down)
  canvas.style.touchAction = 'manipulation'
  return () => canvas.removeEventListener('pointerdown', down)
}

export function createPointerInput(bindings, options) {
  const input = createInput(play.solo ? [{ ...bindings[0], ...DIGITS }, bindings[1]] : bindings, options)
  const reset = () => { pointer.orders = [] }
  pointer.solo = options.solo
  return {
    rumble: input.rumble,
    read() {
      const list = input.read()
      const me = list[0]
      const n = TROOPS.findIndex((t, i) => me[`n${i}Press`])
      if (n >= 0) pointer.orders.push({ deploy: n })
      if (options.solo()) me.order = pointer.orders.shift()
      else reset()
      return list
    },
    clear() { input.clear(); reset() },
    dispose() { input.dispose(); reset() }
  }
}
