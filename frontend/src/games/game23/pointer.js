// 單人時的操作。電腦版右手方向鍵、左手功能鍵，也能全用滑鼠：移過去就是移游標，左鍵搶答與作答，右鍵畫記號，點技能牌就出牌；
// 手機用點的移動游標與選牌，再按螢幕上的按鈕。雙人時滑鼠停用，免得分不清是誰點的。
import { createInput } from '@/shared/arcade/input'
import { play } from '@/shared/arcade/solo'
import { isTouch } from '@/shared/touch/device'
import { hit } from './layout'

// 單人的鍵盤按鍵寫在 View 的 solo；數字鍵另外可以直接打出第 1～3 張技能牌
const DIGITS = Object.fromEntries([1, 2, 3].map((n, i) => [`n${i}`, [`Digit${n}`]]))

export const pointer = { aim: null, cards: 0, press: '', solo: () => false }

export function bindPointer(canvas, stage) {
  const at = (e) => {
    const b = canvas.getBoundingClientRect()
    const x = stage.cam.x * stage.ppm + ((e.clientX - b.left) / b.width - 0.5) * stage.vw
    const y = stage.cam.y * stage.ppm + (0.5 - (e.clientY - b.top) / b.height) * stage.vh
    return hit(x, y, pointer.cards)
  }
  let last = ''
  const move = (e) => {
    if (e.pointerType === 'touch' || !pointer.solo()) return
    const h = at(e)
    const key = h ? `${h.zone}${h.i}` : ''
    if (h && key !== last) pointer.aim = h
    last = key
  }
  const down = (e) => {
    if (!pointer.solo()) return
    const h = at(e)
    if (!h) return
    pointer.aim = h
    if (isTouch) return
    if (h.zone === 'c') { if (!e.button) pointer.press = 'point' } else if (e.button === 2) pointer.press = 'attack'
    else if (!e.button) pointer.press = 'power'
  }
  const menu = (e) => { if (pointer.solo()) e.preventDefault() }
  canvas.addEventListener('pointermove', move)
  canvas.addEventListener('pointerdown', down)
  canvas.addEventListener('contextmenu', menu)
  canvas.style.touchAction = 'manipulation'
  return () => {
    canvas.removeEventListener('pointermove', move)
    canvas.removeEventListener('pointerdown', down)
    canvas.removeEventListener('contextmenu', menu)
  }
}

export function createPointerInput(bindings, options) {
  const input = createInput(play.solo ? [{ ...bindings[0], ...DIGITS }, bindings[1]] : bindings, options)
  const reset = () => Object.assign(pointer, { aim: null, press: '' })
  pointer.solo = options.solo
  return {
    rumble: input.rumble,
    read() {
      const list = input.read()
      const me = list[0]
      me.aim = options.solo() ? pointer.aim : null
      pointer.aim = null
      if (!play.solo) return list
      if (pointer.press) me[`${pointer.press}Press`] = true
      pointer.press = ''
      const n = [0, 1, 2].findIndex((k) => me[`n${k}Press`])
      if (n >= 0 && n < pointer.cards) { me.aim = { zone: 'c', i: n }; me.playPress = true }
      return list
    },
    clear() { input.clear(); reset() },
    dispose() { input.dispose(); reset() }
  }
}
