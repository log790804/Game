// 雙人輸入：鍵盤用 e.code（實體按鍵位置），中文輸入法或 CapsLock 開著也能玩；
// 同時支援手把（第一支給玩家 1，第二支給玩家 2；只有一支時給玩家 2）。
// 所有遊戲共用同一組按鍵，學一次就會
export const TWO_PLAYER_KEYS = [
  { left: ['KeyA'], right: ['KeyD'], down: ['KeyS'], jump: ['KeyW'], attack: ['KeyF'], power: ['KeyG'] },
  { left: ['ArrowLeft'], right: ['ArrowRight'], down: ['ArrowDown'], jump: ['ArrowUp'], attack: ['Period', 'Numpad1'], power: ['Slash', 'Numpad2'] }
]

const EMPTY = { x: 0, y: 0, down: false, jump: false, attack: false, power: false }

export function createInput(bindings, { onBlur } = {}) {
  const held = new Set()
  // 每個動作從上次讀取後是否被按下過，避免低幀率時漏掉快速點按
  const pressed = new Set()
  const allCodes = new Set(bindings.flatMap((b) => Object.values(b).flat()))
  const padPrev = [{}, {}]

  function onDown(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (!allCodes.has(e.code)) return
    // 焦點在按鈕上時，不要攔截畫面操作以外的鍵
    e.preventDefault()
    if (!e.repeat) pressed.add(e.code)
    held.add(e.code)
  }
  function onUp(e) {
    held.delete(e.code)
  }
  function clear() {
    held.clear()
    pressed.clear()
  }
  function blur() {
    clear()
    onBlur?.()
  }
  function visibility() {
    if (document.hidden) blur()
  }

  window.addEventListener('keydown', onDown)
  window.addEventListener('keyup', onUp)
  window.addEventListener('blur', blur)
  document.addEventListener('visibilitychange', visibility)

  const any = (set, codes) => codes.some((c) => set.has(c))

  function pads() {
    const list = navigator.getGamepads ? [...navigator.getGamepads()].filter((p) => p && p.connected) : []
    return list.length === 1 ? [null, list[0]] : [list[0] ?? null, list[1] ?? null]
  }

  return {
    // 每個模擬步長呼叫一次；xxxPress 只會在按下後的第一步為 true
    read() {
      const gp = pads()
      const out = bindings.map((b, i) => {
        const pad = gp[i]
        const p = { ...EMPTY }
        if (pad) {
          const ax = pad.axes[0] ?? 0
          const ay = pad.axes[1] ?? 0
          const btn = (n) => !!pad.buttons[n]?.pressed
          p.x = btn(14) ? -1 : btn(15) ? 1 : Math.abs(ax) > 0.3 ? ax : 0
          p.y = btn(12) ? 1 : btn(13) ? -1 : Math.abs(ay) > 0.3 ? -ay : 0
          p.down = btn(13) || ay > 0.55
          p.jump = btn(0) || btn(12)
          p.attack = btn(2)
          p.power = btn(1) || btn(3)
        }
        const kx = (any(held, b.right) ? 1 : 0) - (any(held, b.left) ? 1 : 0)
        const ky = (any(held, b.jump) ? 1 : 0) - (any(held, b.down) ? 1 : 0)
        const prev = padPrev[i]
        const result = {
          x: kx || p.x,
          y: ky || p.y, // 俯視遊戲用：上為正
          down: any(held, b.down) || p.down,
          downPress: any(pressed, b.down) || (p.down && !prev.down),
          jump: any(held, b.jump) || p.jump,
          jumpPress: any(pressed, b.jump) || (p.jump && !prev.jump),
          attack: any(held, b.attack) || p.attack,
          attackPress: any(pressed, b.attack) || (p.attack && !prev.attack),
          power: any(held, b.power) || p.power,
          powerPress: any(pressed, b.power) || (p.power && !prev.power)
        }
        padPrev[i] = p
        return result
      })
      pressed.clear()
      return out
    },
    rumble(i, strength, ms) {
      const pad = pads()[i]
      pad?.vibrationActuator
        ?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strength, weakMagnitude: strength * 0.6 })
        ?.catch?.(() => {})
    },
    clear,
    dispose() {
      window.removeEventListener('keydown', onDown)
      window.removeEventListener('keyup', onUp)
      window.removeEventListener('blur', blur)
      document.removeEventListener('visibilitychange', visibility)
    }
  }
}
