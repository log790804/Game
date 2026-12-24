// 貪食蛇專用輸入：依按下的先後順序記住每一次轉彎，低幀率時快速連按兩個方向也不會漏掉。
// 用 e.code（實體按鍵），中文輸入法開著也能玩；同時支援手把。
export const BINDINGS = [
  { up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'], bite: ['KeyF'], guard: ['KeyG'] },
  { up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'], bite: ['Period', 'Numpad1'], guard: ['Slash', 'Numpad2'] }
]

const blank = () => ({ turns: [], bite: false, guard: false })

export function createSnakeInput(bindings = BINDINGS, { onBlur, solo, active, chord } = {}) {
  const lookup = new Map()
  bindings.forEach((b, id) => Object.entries(b).forEach(([action, codes]) => codes.forEach((c) => lookup.set(c, { id, action }))))
  let pending = [blank(), blank()]
  const pad = [{}, {}]

  function put(id, action) {
    if (action === 'super') { if (chord?.ready()) pending[id].bite = pending[id].guard = true }
    else if (action === 'bite' || action === 'guard') pending[id][action] = true
    else pending[id].turns.push(action)
  }
  function onDown(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const hit = lookup.get(e.code)
    if (!hit || active?.() === false) return
    e.preventDefault()
    if (!e.repeat) put(hit.id, hit.action)
  }
  function clear() { pending = [blank(), blank()] }
  function blur() { clear(); onBlur?.() }
  function visibility() { if (document.hidden) blur() }

  window.addEventListener('keydown', onDown)
  window.addEventListener('blur', blur)
  document.addEventListener('visibilitychange', visibility)

  function pads() {
    const list = navigator.getGamepads ? [...navigator.getGamepads()].filter((p) => p?.connected) : []
    return list.length === 1 && !solo?.() ? [null, list[0]] : [list[0] ?? null, list[1] ?? null]
  }

  return {
    read() {
      // 把手把的變化轉成跟鍵盤一樣的事件
      pads().forEach((g, id) => {
        if (!g) return
        const on = (n) => !!g.buttons[n]?.pressed
        const [x = 0, y = 0] = g.axes
        const now = {
          dir: on(12) ? 'up' : on(13) ? 'down' : on(14) ? 'left' : on(15) ? 'right'
            : Math.max(Math.abs(x), Math.abs(y)) < 0.5 ? '' : Math.abs(x) > Math.abs(y) ? (x < 0 ? 'left' : 'right') : (y < 0 ? 'up' : 'down'),
          bite: on(0) || on(2),
          guard: on(1) || on(3)
        }
        if (now.dir && now.dir !== pad[id].dir) put(id, now.dir)
        if (now.bite && !pad[id].bite) put(id, 'bite')
        if (now.guard && !pad[id].guard) put(id, 'guard')
        pad[id] = now
      })
      const out = pending
      clear()
      return out
    },
    rumble(id, strength, ms) {
      pads()[id]?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strength, weakMagnitude: strength * 0.6 })?.catch?.(() => {})
    },
    clear,
    dispose() {
      window.removeEventListener('keydown', onDown)
      window.removeEventListener('blur', blur)
      document.removeEventListener('visibilitychange', visibility)
    }
  }
}

// 觸控：搖桿推向哪一邊就轉向哪一邊。斜推時維持原本的方向，明顯偏過去才換，手指不穩也不會亂轉
const PUSH = 0.35
const LEAN = 1.25
let way = ''
export function fromPad(list) {
  const p = list[0]
  const { x = 0, y = 0 } = p
  const [ax, ay] = [Math.abs(x), Math.abs(y)]
  if (Math.max(ax, ay) < PUSH) way = ''
  else {
    const flat = way === 'left' || way === 'right'
    const across = way ? (flat ? ax * LEAN > ay : ax > ay * LEAN) : ax > ay
    way = across ? (x < 0 ? 'left' : 'right') : (y < 0 ? 'down' : 'up')
    // 每一步都送出：剛復活或暈眩結束時，推著的方向馬上有效
    p.turns.push(way)
  }
  p.bite = !!p.bitePress
  p.guard = !!p.guardPress
}
