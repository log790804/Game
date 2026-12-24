// 單人時的操作。電腦版右手方向鍵、左手功能鍵，也能全用滑鼠：移動滑鼠就能比對，按住左鍵指認，右鍵畫記號；手機用點的。
// 雙人時滑鼠停用，免得分不清是誰點的。
import { createInput } from '@/shared/arcade/input'
import { play } from '@/shared/arcade/solo'
import { isTouch } from '@/shared/touch/device'
import { hit } from './layout'

// 單人的鍵盤按鍵寫在 View 的 solo；出證詞時數字鍵另外可以直接選第 1～3 個問題
const DIGITS = Object.fromEntries([1, 2, 3].map((n, i) => [`n${i}`, [`Digit${n}`]]))

export const pointer = { aim: null, picking: false, hold: false, press: '', solo: () => false }

export function bindPointer(canvas, stage) {
  const at = (e) => {
    const b = canvas.getBoundingClientRect()
    const x = stage.cam.x * stage.ppm + ((e.clientX - b.left) / b.width - 0.5) * stage.vw
    const y = stage.cam.y * stage.ppm + (0.5 - (e.clientY - b.top) / b.height) * stage.vh
    const h = hit(x, y, pointer.picking, !isTouch)
    return h && !(h.zone === 'o' && h.id) ? h : null
  }
  let last = ''
  const move = (e) => {
    if (e.pointerType === 'touch' || !pointer.solo()) return
    const h = at(e)
    const key = h ? `${h.zone}${h.id ?? ''}${h.i}` : ''
    if (h && h.zone !== 'b' && key !== last) pointer.aim = h
    last = key
  }
  const down = (e) => {
    if (!pointer.solo()) return
    const h = at(e)
    if (!h) return
    if (h.zone === 'b') { if (!e.button) pointer.press = h.i ? 'power' : 'attack'; return }
    pointer.aim = h
    if (isTouch || pointer.picking) return
    if (e.button === 2) pointer.press = 'attack'
    else if (!e.button) pointer.hold = true
  }
  const up = () => { pointer.hold = false }
  const menu = (e) => { if (pointer.solo()) e.preventDefault() }
  canvas.addEventListener('pointermove', move)
  canvas.addEventListener('pointerdown', down)
  canvas.addEventListener('contextmenu', menu)
  window.addEventListener('pointerup', up)
  window.addEventListener('pointercancel', up)
  canvas.style.touchAction = 'manipulation'
  return () => {
    canvas.removeEventListener('pointermove', move)
    canvas.removeEventListener('pointerdown', down)
    canvas.removeEventListener('contextmenu', menu)
    window.removeEventListener('pointerup', up)
    window.removeEventListener('pointercancel', up)
  }
}

export function createPointerInput(bindings, options) {
  const input = createInput(play.solo ? [{ ...bindings[0], ...DIGITS }, bindings[1]] : bindings, options)
  const reset = () => Object.assign(pointer, { aim: null, hold: false, press: '' })
  pointer.solo = options.solo
  return {
    rumble: input.rumble,
    read() {
      const list = input.read()
      const me = list[0]
      me.aim = options.solo() ? pointer.aim : null
      pointer.aim = null
      if (!play.solo) return list
      const pick = pointer.picking
      const { attack, attackPress, power, powerPress } = me
      // 空白鍵與 A 永遠是主要動作：出證詞時是真話，推理時是指認
      if (!pick) Object.assign(me, { attack: power, attackPress: powerPress, power: attack, powerPress: attackPress })
      if (pointer.press) me[`${pointer.press}Press`] = true
      if (!pick && pointer.hold) me.power = true
      const n = [0, 1, 2].findIndex((k) => me[`n${k}Press`])
      if (pick && n >= 0) me.aim = { zone: 'o', id: 0, i: n }
      pointer.press = ''
      return list
    },
    clear() { input.clear(); reset() },
    dispose() { input.dispose(); reset() }
  }
}
