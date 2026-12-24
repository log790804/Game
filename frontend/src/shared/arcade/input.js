// 雙人輸入：鍵盤用 e.code（實體按鍵位置），中文輸入法或 CapsLock 開著也能玩；
// 同時支援手把（第一支給玩家 1，第二支給玩家 2；只有一支時給玩家 2）。
// 所有遊戲共用同一組按鍵，學一次就會
export const TWO_PLAYER_KEYS = [
  { left: ['KeyA'], right: ['KeyD'], down: ['KeyS'], jump: ['KeyW'], attack: ['KeyF'], power: ['KeyG'] },
  { left: ['ArrowLeft'], right: ['ArrowRight'], down: ['ArrowDown'], jump: ['ArrowUp'], attack: ['Period', 'Numpad1'], power: ['Slash', 'Numpad2'] }
]

// 手把預設對應（標準配置的按鈕編號）；各遊戲可用 pad 選項覆寫或新增動作
const PAD = {
  left: [14], right: [15], up: [12], down: [13], jump: [0, 12],
  attack: [2], power: [1, 3], skill: [4, 5], super: [4, 5], fire: [0, 2, 7], shield: [1, 3, 6]
}
const AXIS = { left: [0, -1], right: [0, 1], up: [1, -1], down: [1, 1] }

// bindings：每位玩家一個 { 動作名稱: [按鍵代碼] }，動作名稱可自訂。
// read() 對每個動作回傳「名稱」（按住）與「名稱Press」（剛按下），另外附上 x、y（上為正）。
// chord：{ keys, ready }，把 super 這顆鍵當成同時按下 keys；ready() 為假時不作用
export function createInput(bindings, { onBlur, pad: padMap = {}, solo, active, chord } = {}) {
  const map = { ...PAD, ...padMap }
  const held = new Set()
  // 每個動作從上次讀取後是否被按下過，避免低幀率時漏掉快速點按
  const pressed = new Set()
  const allCodes = new Set(bindings.flatMap((b) => Object.values(b).flat()))
  const padPrev = [{}, {}]

  function onDown(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    // 選單開著時不攔按鍵，空白鍵才能按下畫面上的按鈕
    if (!allCodes.has(e.code) || active?.() === false) return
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
    // 單人時第一支手把就是玩家自己的
    return list.length === 1 && !solo?.() ? [null, list[0]] : [list[0] ?? null, list[1] ?? null]
  }

  return {
    // 每個模擬步長呼叫一次；xxxPress 只會在按下後的第一步為 true
    read() {
      const gp = pads()
      const out = bindings.map((b, i) => {
        const pad = gp[i]
        const btn = (n) => !!pad?.buttons[n]?.pressed
        const ax = pad?.axes[0] ?? 0
        const ay = pad?.axes[1] ?? 0
        const prev = padPrev[i]
        const now = {}
        const r = {}
        for (const k in b) {
          const axis = AXIS[k]
          now[k] = (map[k] ?? []).some(btn) || (!!axis && (axis[0] ? ay : ax) * axis[1] > 0.55)
          r[k] = any(held, b[k]) || now[k]
          r[`${k}Press`] = any(pressed, b[k]) || (now[k] && !prev[k])
        }
        const key = (k) => (b[k] && any(held, b[k]) ? 1 : 0)
        const px = btn(14) ? -1 : btn(15) ? 1 : Math.abs(ax) > 0.3 ? ax : 0
        const py = btn(12) ? 1 : btn(13) ? -1 : Math.abs(ay) > 0.3 ? -ay : 0
        r.x = key('right') - key('left') || px
        r.y = Math.max(key('up'), key('jump')) - key('down') || py
        padPrev[i] = now
        if (chord && r.super && chord.ready()) for (const k of chord.keys) { r[k] = true; r[`${k}Press`] ||= r.superPress }
        return r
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
