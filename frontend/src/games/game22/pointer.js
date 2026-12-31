// 滑鼠與手指。單人時操作玩家 1；兩人同機時停用，兩邊都用鍵盤才公平。
// 手指：點一下就圈選；按住拖曳只移動放大鏡（擦霧、照亮），放開不會誤圈。
import { createInput } from '@/shared/arcade/input'
import { layout, pictureAt } from './layout'

const fresh = () => ({ aim: null, tap: false, power: false, mouse: false })
let now = fresh()
export const pointer = { mirrored: () => false, anywhere: false } // anywhere：狂按時點畫面任何地方都算

export function bindPointer(canvas, stage) {
  const where = (e) => {
    const b = canvas.getBoundingClientRect()
    return [stage.cam.x * stage.ppm + ((e.clientX - b.left) / b.width - 0.5) * stage.vw, stage.cam.y * stage.ppm + (0.5 - (e.clientY - b.top) / b.height) * stage.vh]
  }
  let finger = null
  const spot = (e) => { const q = pictureAt(...where(e), pointer.mirrored); return q?.p === 0 ? { x: q.x, y: q.y, side: q.side } : null }
  function move(e) {
    if (e.pointerType === 'touch') {
      if (finger?.id !== e.pointerId) return
      if (Math.hypot(e.clientX - finger.x, e.clientY - finger.y) > 11) finger.drag = true
      if (!finger.drag) return
    }
    now.aim = spot(e) ?? now.aim
  }
  function down(e) {
    if (e.pointerType === 'touch' && pointer.anywhere) { now.tap = true; return }
    if (e.pointerType === 'touch') { if (!finger) finger = { id: e.pointerId, x: e.clientX, y: e.clientY, at: spot(e), drag: false }; return }
    now.mouse = true
    if (e.button === 2) { now.power = true; return }
    if (e.button) return
    if (pointer.anywhere) { now.tap = true; return }
    const [x, y] = where(e)
    const c = layout.cards[0]
    if (!layout.touch && Math.abs(x - c.x) < 26 && Math.abs(y - c.y) < 30) { now.power = true; return }
    const s = spot(e)
    if (s) { now.aim = s; now.tap = true }
  }
  function up(e) {
    if (finger?.id !== e.pointerId) return
    if (!finger.drag && finger.at && e.type === 'pointerup') { now.aim = finger.at; now.tap = true }
    finger = null
  }
  const menu = (e) => e.preventDefault()
  const on = [['pointermove', move], ['pointerdown', down], ['pointerup', up], ['pointercancel', up], ['contextmenu', menu]]
  on.forEach(([k, f]) => canvas.addEventListener(k, f))
  return () => on.forEach(([k, f]) => canvas.removeEventListener(k, f))
}

export function createPointerInput(bindings, options) {
  const input = createInput(bindings, options)
  return {
    ...input,
    read() {
      const list = input.read()
      const [me] = list
      const p = now
      now = fresh()
      if (!options.solo()) { me.mouse = p.mouse; return list }
      me.aim = p.aim
      if (p.tap) me.attackPress = true
      if (p.power) me.powerPress = true
      return list
    },
    clear() { input.clear(); now = fresh() }
  }
}
