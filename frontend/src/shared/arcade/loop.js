// 固定步長遊戲迴圈：模擬永遠以 1/120 秒前進，畫面更新率只影響繪製次數，
// 所以 60 / 120 / 144Hz 螢幕上的手感與速度完全相同。
export const STEP = 1 / 120

export function createStepper(step, onStep) {
  let acc = 0
  return {
    reset() { acc = 0 },
    // 回傳 0~1 的內插係數，供繪製平滑使用
    advance(seconds) {
      acc += Math.min(seconds, 0.1)
      while (acc >= step - 1e-9) {
        acc -= step
        onStep()
      }
      return Math.max(0, acc / step)
    }
  }
}

export function createLoop({ onStep, onFrame }) {
  const stepper = createStepper(STEP, onStep)
  let raf = 0
  let last = 0
  let slow = 1
  let slowLeft = 0

  function frame(now) {
    raf = requestAnimationFrame(frame)
    const real = Math.min(0.1, Math.max(0, (now - last) / 1000))
    last = now
    if (slowLeft > 0) slowLeft -= real
    const scale = slowLeft > 0 ? slow : 1
    const alpha = api.paused ? 1 : stepper.advance(real * scale)
    onFrame(api.paused ? 0 : real * scale, alpha, real)
  }

  const api = {
    paused: false,
    start() {
      if (raf) return
      last = performance.now()
      raf = requestAnimationFrame(frame)
    },
    stop() {
      cancelAnimationFrame(raf)
      raf = 0
    },
    // 慢動作（以真實時間計）
    slowMo(scale, seconds) {
      slow = scale
      slowLeft = seconds
    },
    reset() {
      slowLeft = 0
      stepper.reset()
    }
  }
  return api
}
