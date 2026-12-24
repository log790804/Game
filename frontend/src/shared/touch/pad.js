// 觸控按鍵的狀態。輸出與鍵盤輸入同一種格式（動作、動作Press、x、y），遊戲規則不用知道是誰按的。
// 純 JavaScript，可直接用 Node 測試。
const DEAD = 0.18
const TURN = 0.4 // 推過這個幅度才算按下方向

const DIRS = { left: (s) => s.x < -TURN, right: (s) => s.x > TURN, up: (s) => s.y > TURN, down: (s) => s.y < -TURN }
const fresh = () => ({ x: 0, y: 0, held: new Map(), pressed: new Set(), dirs: {} })

export function createPad() {
  let sides = [fresh(), fresh()]
  return {
    press(id, keys) {
      const s = sides[id]
      for (const k of keys) { s.held.set(k, (s.held.get(k) ?? 0) + 1); s.pressed.add(k) }
    },
    release(id, keys) {
      const { held } = sides[id]
      for (const k of keys) { const n = (held.get(k) ?? 0) - 1; if (n > 0) held.set(k, n); else held.delete(k) }
    },
    // x、y 為 -1~1，上為正
    stick(id, x, y) {
      const len = Math.hypot(x, y)
      const k = len < DEAD ? 0 : 1 / Math.max(1, len)
      Object.assign(sides[id], { x: x * k, y: y * k })
    },
    // 併入鍵盤與手把讀到的輸入；to 可以把第一組按鍵改給目前輪到的玩家
    apply(list, to = 0) {
      sides.forEach((s, i) => {
        const r = list[i ? 1 : to]
        for (const k of s.held.keys()) r[k] = true
        for (const k of s.pressed) r[k] = r[`${k}Press`] = true
        s.pressed.clear()
        if (s.x || s.y) { r.x = s.x; r.y = s.y }
        for (const k in DIRS) {
          const on = DIRS[k](s)
          if (on) { r[k] = true; if (!s.dirs[k]) r[`${k}Press`] = true }
          s.dirs[k] = on
        }
      })
      return list
    },
    clear() { sides = [fresh(), fresh()] }
  }
}
