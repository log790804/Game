// 手機瞄準：手指放在自己場地就指哪瞄哪，放在別處則左右滑動微調；放開發射。
import { createInput } from '@/shared/arcade/input'
import { centerOf, D, RULES } from './sim'

const SLIDE = 0.011 // 每滑 1 像素轉幾弧度
const CANCEL_Y = 0.35 // 指在自己場地時，拖到砲台下方再放開就不發射

// toWorld(clientX, clientY) 把螢幕位置換成場上座標
export const createAimInput = (getCanvas, toWorld) => (keys, opts) => {
  const canvas = getCanvas()
  const base = createInput(keys, opts)
  let finger = null // { pointer, x, direct }
  let aim = null
  let turn = 0
  let fire = false
  let cancel = false

  const point = (e) => {
    const [x, y] = toWorld(e.clientX, e.clientY)
    cancel = y < CANCEL_Y
    if (!cancel) aim = Math.atan2(x - centerOf(0), Math.max(0.05, y - RULES.muzzleY))
  }
  function down(e) {
    if (finger) return
    e.preventDefault()
    canvas.setPointerCapture(e.pointerId)
    const [x, y] = toWorld(e.clientX, e.clientY)
    const direct = Math.abs(x - centerOf(0)) < (RULES.cols * D) / 2 + 0.3 && y > RULES.muzzleY + 0.6
    finger = { pointer: e.pointerId, x: e.clientX, direct }
    cancel = false
    if (direct) point(e)
  }
  function move(e) {
    if (finger?.pointer !== e.pointerId) return
    if (finger.direct) point(e)
    else { turn += (e.clientX - finger.x) * SLIDE; finger.x = e.clientX }
  }
  function up(e) {
    if (finger?.pointer !== e.pointerId) return
    finger = null
    if (e.type === 'pointerup' && !cancel) fire = true
  }
  const events = { pointerdown: down, pointermove: move, pointerup: up, pointercancel: up }
  for (const k in events) canvas.addEventListener(k, events[k])
  canvas.style.touchAction = 'none'
  return {
    ...base,
    read() {
      const list = base.read()
      Object.assign(list[0], { aim, turn })
      if (fire) list[0].attackPress = true
      aim = null
      turn = 0
      fire = false
      return list
    },
    clear() { base.clear(); finger = aim = null; turn = 0; fire = cancel = false },
    dispose() {
      base.dispose()
      for (const k in events) canvas.removeEventListener(k, events[k])
    }
  }
}
