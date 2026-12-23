// 每人 9 個洞加 1 個搗蛋鍵。用 e.code（實體位置）判斷，開著中文輸入法或 CapsLock 也能玩。
export const HOLE_KEYS = [
  ['KeyQ', 'KeyW', 'KeyE', 'KeyA', 'KeyS', 'KeyD', 'KeyZ', 'KeyX', 'KeyC'],
  ['KeyU', 'KeyI', 'KeyO', 'KeyJ', 'KeyK', 'KeyL', 'KeyM', 'Comma', 'Period']
]
const PAD_KEYS = ['Numpad7', 'Numpad8', 'Numpad9', 'Numpad4', 'Numpad5', 'Numpad6', 'Numpad1', 'Numpad2', 'Numpad3']
const SKILL = { KeyF: 0, KeyH: 1, Numpad0: 1 }

const MAP = new Map()
HOLE_KEYS.forEach((keys, id) => keys.forEach((code, hole) => MAP.set(code, { id, hole })))
PAD_KEYS.forEach((code, hole) => MAP.set(code, { id: 1, hole }))
for (const code in SKILL) MAP.set(code, { id: SKILL[code], skill: true })

const empty = () => [{ holes: [], skill: false }, { holes: [], skill: false }]

export function createMoleInput(onBlur) {
  let queue = empty()
  function push({ id, hole, skill }) {
    if (skill) queue[id].skill = true
    else if (!queue[id].holes.includes(hole)) queue[id].holes.push(hole)
  }
  function onDown(e) {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
    // P 緊鄰玩家 2 的 O，不擋掉的話很容易誤觸暫停；暫停改用 Esc
    if (e.code === 'KeyP') { e.stopPropagation(); return }
    const hit = MAP.get(e.code)
    if (hit) push(hit)
  }
  const clear = () => { queue = empty() }
  const blur = () => { clear(); onBlur?.() }
  const hidden = () => { if (document.hidden) blur() }
  window.addEventListener('keydown', onDown, true)
  window.addEventListener('blur', blur)
  document.addEventListener('visibilitychange', hidden)
  return {
    push,
    clear,
    // 每個模擬步讀一次，讀完就清空，所以一次按下只會敲一次
    read() {
      const q = queue
      queue = empty()
      return q
    },
    rumble() {},
    dispose() {
      window.removeEventListener('keydown', onDown, true)
      window.removeEventListener('blur', blur)
      document.removeEventListener('visibilitychange', hidden)
    }
  }
}
