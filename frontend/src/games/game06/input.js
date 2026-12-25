// 節奏遊戲用的輸入：沿用共用輸入，另外附上每次按下的確切時間（lNAt，與這一步的差距，秒），
// 判定不會因為螢幕更新率低而變得不準。
import { createInput } from '../../shared/arcade/input.js'
import { isTouch } from '../../shared/touch/device.js'
import { STEP } from '../../shared/arcade/loop.js'

// 選歌和選難度是上下排列的清單，除了四軌的鍵，也接受一般選單的習慣按法。只在選單中有作用
const MENU = {
  solo: [{ up: ['KeyW', 'ArrowUp'], ok: ['Space', 'Enter'] }, {}],
  duo: [{ up: ['KeyW'], ok: ['Space'] }, { up: ['KeyI', 'ArrowUp'], down: ['ArrowDown'], ok: ['Enter'] }]
}
const PAD = { up: [12], down: [13], ok: [0] }

// onHit(玩家, 按鍵)：按下的瞬間就呼叫，讓鼓聲不必等到下一個畫面
export function createRhythmInput(lanes, options, onHit) {
  const menu = options?.solo?.() && !isTouch ? MENU.solo : MENU.duo
  const bindings = lanes.map((b, i) => ({ up: [], down: [], ok: [], ...menu[i], ...b }))
  const stamps = bindings.map(() => ({}))
  function onDown(e) {
    if (e.repeat) return
    bindings.forEach((b, i) => { for (const k in b) if (b[k].includes(e.code)) { stamps[i][k] = e.timeStamp; onHit?.(i, k) } })
  }
  // 觸控：按鍵由外殼畫，這裡只記下手指碰到的確切時間
  const taps = new Set()
  function onTap(e) {
    const k = e.target.closest?.('[data-key]')?.dataset.key
    if (!(k in bindings[0])) return
    stamps[0][k] = e.timeStamp
    taps.add(k)
    onHit?.(0, k)
  }
  window.addEventListener('keydown', onDown)
  if (isTouch) window.addEventListener('pointerdown', onTap, true)
  const base = createInput(bindings, { ...options, pad: { ...PAD, ...options?.pad } })
  let frame = 0
  let last = 0
  let clock = 0 // 這一步執行前的樂曲時間所對應的實際時間（毫秒）

  return {
    ...base,
    read() {
      const now = document.timeline?.currentTime ?? performance.now()
      if (now !== frame) {
        last = frame || now
        frame = now
        // 正常情況只差不到一步；暫停或卡頓後重新對時
        const gap = last - clock
        if (gap < -2 || gap > STEP * 1000 + 2) clock = last - STEP * 500
      }
      const out = base.read()
      for (const k of taps) out[0][k] = out[0][`${k}Press`] = true
      taps.clear()
      out.forEach((p, i) => {
        for (const k in stamps[i]) {
          if (p[`${k}Press`]) p[`${k}At`] = Math.max(-0.06, Math.min(0.06, (stamps[i][k] - clock) / 1000 - STEP))
          delete stamps[i][k]
        }
      })
      clock += STEP * 1000
      return out
    },
    clear() {
      taps.clear()
      stamps.forEach((s) => { for (const k in s) delete s[k] })
      base.clear()
    },
    dispose() {
      window.removeEventListener('keydown', onDown)
      window.removeEventListener('pointerdown', onTap, true)
      base.dispose()
    }
  }
}
