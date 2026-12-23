// 節奏遊戲用的輸入：沿用共用輸入，另外附上每次按下的確切時間（lNAt，與這一步的差距，秒），
// 判定不會因為螢幕更新率低而變得不準。
import { createInput } from '../../shared/arcade/input.js'
import { STEP } from '../../shared/arcade/loop.js'

export function createRhythmInput(bindings, options) {
  const stamps = bindings.map(() => ({}))
  function onDown(e) {
    if (e.repeat) return
    bindings.forEach((b, i) => { for (const k in b) if (b[k].includes(e.code)) stamps[i][k] = e.timeStamp })
  }
  window.addEventListener('keydown', onDown)
  const base = createInput(bindings, options)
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
      stamps.forEach((s) => { for (const k in s) delete s[k] })
      base.clear()
    },
    dispose() {
      window.removeEventListener('keydown', onDown)
      base.dispose()
    }
  }
}
