// 出招與受擊的對格工具：補間後的動作（art/pixel/tween.py）格數固定，依時間挑格。

// 把 [from, to] 這段時間平均分給第 a 到第 b 格
export const spread = (t, from, to, a, b) => Math.max(a, Math.min(b, a + Math.floor(((t - from) / Math.max(1e-6, to - from)) * (b - a + 1))))

// 出招：起手 wind 格、命中、停住、收招 rest 格。hit 是判定開始的時間，頓幀時手腳一定完全伸展。
// 4 個關鍵格的招式 wind = 3，5 個關鍵格的 wind = 4；skip 用在已經擺好架勢時跳過前幾格
export function swingFrame(t, hit, off, end, wind, skip = 0, rest = 3) {
  if (t < hit) return spread(t, 0, hit, skip, wind - 1)
  if (t < hit + Math.min(0.045, Math.max(0.02, (off - hit) * 0.6))) return wind
  const slack = end - off
  if (t < off + slack * 0.2) return wind + 1
  return spread(t, off + slack * 0.2, end, wind + 2, wind + 1 + rest)
}

// 受擊：react 是中招後的真實秒數（頓幀時照樣前進），t / stun 是硬直進度。
// 先歪、再甩到最遠停住，剩下的時間慢慢站穩。count 是格數
export const reactFrame = (react, t, stun, count = 5) => (react < 0.028 ? 0 : t < stun * 0.34 ? 1 : spread(t, stun * 0.34, stun, 2, count - 1))

// 傾斜彈簧：中招時往受力方向甩，再彈回來
export function createSway({ stiff = 340, damp = 21, max = 0.24 } = {}) {
  let v = 0
  const s = {
    x: 0,
    push(k) { v += k },
    reset() { s.x = v = 0 },
    step(dt) {
      for (let left = dt; left > 1e-6; left -= 1 / 120) {
        const h = Math.min(left, 1 / 120)
        v += (-s.x * stiff - v * damp) * h
        s.x += v * h
      }
      return Math.max(-max, Math.min(max, s.x))
    }
  }
  return s
}
