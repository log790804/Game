// 觸控：手指拖著球桿走。球桿會停在手指前方一點，才不會被手指擋住。
import { createInput } from '@/shared/arcade/input'

const AHEAD = 1.5

// toWorld(clientX, clientY) 把螢幕位置換成場上座標
export const createDragInput = (getCanvas, toWorld) => (keys, opts) => {
  const canvas = getCanvas()
  const base = createInput(keys, opts)
  const fingers = [null, null] // 每位玩家一根手指：{ pointer, x, y }

  const follow = (id, e) => {
    const [x, y] = toWorld(e.clientX, e.clientY)
    fingers[id] = { pointer: e.pointerId, x: x + (id ? -AHEAD : AHEAD), y }
  }
  function down(e) {
    // 單人時整個畫面都能拖；兩人時各管自己那半邊
    const id = !opts.solo() && toWorld(e.clientX, e.clientY)[0] > 0 ? 1 : 0
    if (fingers[id]) return
    e.preventDefault()
    canvas.setPointerCapture(e.pointerId)
    follow(id, e)
  }
  function move(e) {
    const id = fingers.findIndex((f) => f?.pointer === e.pointerId)
    if (id >= 0) follow(id, e)
  }
  function up(e) {
    const id = fingers.findIndex((f) => f?.pointer === e.pointerId)
    if (id >= 0) fingers[id] = null
  }
  const events = { pointerdown: down, pointermove: move, pointerup: up, pointercancel: up }
  for (const k in events) canvas.addEventListener(k, events[k])
  canvas.style.touchAction = 'none'
  return {
    ...base,
    read() {
      const list = base.read()
      fingers.forEach((f, i) => { if (f) list[i].to = f })
      return list
    },
    clear() { base.clear(); fingers.fill(null) },
    dispose() {
      base.dispose()
      for (const k in events) canvas.removeEventListener(k, events[k])
    }
  }
}
