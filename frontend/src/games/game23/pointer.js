// 單人時的操作。電腦版右手方向鍵、左手功能鍵，也能全用滑鼠：移動滑鼠就能比對，按住左鍵指認，右鍵畫記號；手機用點的。
// 雙人時滑鼠停用，免得分不清是誰點的。
import { createInput } from '@/shared/arcade/input'
import { isTouch } from '@/shared/touch/device'
import { hit } from './layout'

// 右手方向鍵移動，其他功能都在左手；出證詞時數字鍵直接選第 1～3 個問題
const DIGITS = ['Digit1', 'Digit2', 'Digit3']
const SOLO = {
  left: ['ArrowLeft'], right: ['ArrowRight'], up: ['ArrowUp'], down: ['ArrowDown'],
  main: ['Space', 'KeyA'], other: ['KeyS'], skip: ['KeyF'], ...Object.fromEntries(DIGITS.map((c, i) => [`n${i}`, [c]]))
}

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
  const duo = createInput(bindings, options)
  // 選單上還要能用空白鍵、Enter 按按鈕，所以單人鍵盤只在比賽中才接上
  let one = null
  const reset = () => Object.assign(pointer, { aim: null, hold: false, press: '' })
  const drop = () => { one?.dispose(); one = null }
  pointer.solo = options.solo
  return {
    rumble: duo.rumble,
    read() {
      const list = duo.read()
      if (!options.solo() || isTouch) { list[0].aim = options.solo() ? pointer.aim : null; pointer.aim = null; return list }
      const live = !document.querySelector('.panel')
      if (live && !one) one = createInput([SOLO], { pad: { main: [0], other: [2, 3], skip: [1, 9] } })
      if (!live) drop()
      if (!one) return list
      const [k] = one.read()
      const me = list[0]
      // 單人時不用玩家 1 的 F、G、R，也不讓玩家 2 的按鍵有作用
      const pick = pointer.picking
      Object.assign(me, k, {
        attack: pick ? k.main : k.other, attackPress: (pick ? k.mainPress : k.otherPress) || pointer.press === 'attack',
        power: pick ? k.other : k.main || pointer.hold, powerPress: (pick && k.otherPress) || pointer.press === 'power', aim: pointer.aim
      })
      const n = DIGITS.findIndex((_, i) => k[`n${i}Press`])
      if (pick && n >= 0) me.aim = { zone: 'o', id: 0, i: n }
      pointer.aim = null
      pointer.press = ''
      return list
    },
    clear() { duo.clear(); one?.clear(); reset() },
    dispose() { duo.dispose(); drop(); reset() }
  }
}
