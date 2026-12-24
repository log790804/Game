// 滑鼠與觸控：滑鼠直接點落子；觸控先點一下移動游標，再點同一格確認。
import { createInput } from '@/shared/arcade/input'
import { isTouch } from '@/shared/touch/device'
import { cellAt, TRAY } from './layout'

// turn：滑鼠現在代表哪位玩家；free：點哪裡都算按落子鍵（彈光彈、搶先手）
// toss：搶先手時，兩人各點自己那半邊
export const pointer = { turn: 0, free: false, toss: false, taps: [false, false], cell: -1, aim: -1, press: false, pick: null }

export function bindPointer(canvas, stage) {
  const where = (e) => {
    const b = canvas.getBoundingClientRect()
    return [stage.cam.x + ((e.clientX - b.left) / b.width - 0.5) * (stage.vw / stage.ppm), stage.cam.y + (0.5 - (e.clientY - b.top) / b.height) * (stage.vh / stage.ppm)]
  }
  function hover(e) {
    if (e.pointerType === 'touch') return
    const i = cellAt(...where(e))
    if (i >= 0 && i !== pointer.cell) pointer.aim = i
    pointer.cell = i
  }
  function down(e) {
    if (e.button) return
    const [x, y] = where(e)
    if (pointer.toss && isTouch) { pointer.taps[x < 0 ? 0 : 1] = true; return }
    if (pointer.free) { pointer.press = true; return }
    const side = x < 0 ? 0 : 1
    const k = Math.round((Math.abs(x) - TRAY.x) / TRAY.gap) + 1
    if (Math.abs(y - TRAY.y) < 0.7 && k >= 0 && k < 3 && Math.abs(Math.abs(x) - TRAY.x - (k - 1) * TRAY.gap) < 0.5) { pointer.pick = { id: side, k: side ? k : 2 - k }; return }
    const i = cellAt(x, y)
    if (i < 0) return
    pointer.press = e.pointerType !== 'touch' || pointer.cell === i
    pointer.cell = pointer.aim = i
  }
  canvas.addEventListener('pointermove', hover)
  canvas.addEventListener('pointerdown', down)
  canvas.style.touchAction = 'manipulation'
  return () => {
    canvas.removeEventListener('pointermove', hover)
    canvas.removeEventListener('pointerdown', down)
  }
}

function reset() { Object.assign(pointer, { cell: -1, aim: -1, press: false, pick: null, taps: [false, false] }) }

// 把滑鼠併入目前輪到的玩家；手機單人時永遠是玩家 1，才能在電腦思考時預判與催促
export function createPointerInput(bindings, options) {
  const input = createInput(bindings, options)
  return {
    ...input,
    read() {
      const list = input.read()
      list.forEach((r) => { r.aim = -1; r.pick = -1 })
      const solo = isTouch && options.solo()
      const now = list[solo ? 0 : pointer.turn]
      pointer.taps.forEach((on, i) => { if (on) list[solo ? 0 : i].attackPress = true })
      pointer.taps = [false, false]
      now.aim = pointer.aim
      if (pointer.press) now.attackPress = true
      if (pointer.pick) list[pointer.pick.id].pick = pointer.pick.k
      pointer.aim = -1
      pointer.press = false
      pointer.pick = null
      return list
    },
    clear() { input.clear(); reset() }
  }
}
