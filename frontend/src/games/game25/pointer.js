// 單人時的滑鼠與手指：點一下選怪獸，再點一次就合成；拖到一樣的怪獸上合成，拖到戰場上召喚。
// 兩人共用一台電腦時停用，兩邊都用鍵盤才公平。
import { createInput } from '@/shared/arcade/input'
import { isTouch } from '@/shared/touch/device'
import { hit } from './layout'

const fresh = () => ({ aim: null, drop: null, attack: false, power: false })
let next = fresh()
export const pointer = { solo: () => false, drag: null, at: -1, board: null } // drag：正在拖的 { i, x, y, moved }
const has = (i) => !!pointer.board?.[i]

export function bindPointer(canvas, stage) {
  const where = (e) => {
    const b = canvas.getBoundingClientRect()
    return [stage.cam.x * stage.ppm + ((e.clientX - b.left) / b.width - 0.5) * stage.vw, stage.cam.y * stage.ppm + (0.5 - (e.clientY - b.top) / b.height) * stage.vh]
  }
  let id = null
  function down(e) {
    if (!pointer.solo() || id !== null) return
    const [x, y] = where(e)
    const h = hit(x, y)
    if (e.button === 2) { if (h?.cell >= 0 && has(h.cell)) next.aim = { i: h.cell }; next.power = true; return }
    if (e.button) return
    if (h?.key && !isTouch) { next[h.key] = true; return }
    if (h?.cell === undefined || !has(h.cell)) return
    id = e.pointerId
    try { canvas.setPointerCapture(id) } catch { /* 手指已經離開 */ }
    pointer.drag = { i: h.cell, x, y, x0: x, y0: y, moved: false, again: h.cell === pointer.at, n: pointer.board[h.cell].n }
    next.aim = { i: h.cell }
  }
  function move(e) {
    const d = pointer.drag
    if (e.pointerId !== id || !d) return
    ;[d.x, d.y] = where(e)
    if (Math.hypot(d.x - d.x0, d.y - d.y0) > 12) d.moved = true
  }
  function up(e) {
    if (e.pointerId !== id) return
    const d = pointer.drag
    id = null
    pointer.drag = null
    if (!d || e.type !== 'pointerup' || pointer.board?.[d.i]?.n !== d.n) return
    if (!d.moved) { if (d.again) next.drop = { from: d.i, to: -1 }; return }
    const h = hit(...where(e))
    if (h?.field) { next.aim = { i: d.i }; next.power = true } else if (h?.cell >= 0 && h.cell !== d.i && has(h.cell)) next.drop = { from: d.i, to: h.cell }
  }
  const menu = (e) => { if (pointer.solo()) e.preventDefault() }
  const on = [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up], ['lostpointercapture', up], ['contextmenu', menu]]
  on.forEach(([k, f]) => canvas.addEventListener(k, f))
  return () => { pointer.drag = null; on.forEach(([k, f]) => canvas.removeEventListener(k, f)) }
}

export function createPointerInput(bindings, options) {
  const input = createInput(bindings, options)
  pointer.solo = options.solo
  const reset = () => { next = fresh(); pointer.drag = null }
  return {
    ...input,
    read() {
      const list = input.read()
      const p = next
      next = fresh()
      if (!options.solo()) return list
      const [me] = list
      me.aim = p.aim
      me.drop = p.drop
      if (p.attack) me.attackPress = true
      if (p.power) me.powerPress = true
      return list
    },
    clear() { input.clear(); reset() },
    dispose() { input.dispose(); reset() }
  }
}
