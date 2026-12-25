// 大螢幕上的歌詞：一行由好幾段字組成，每段可以有自己的顏色，太長時自動縮小。
import { createText } from '../../game23/render/text'

const FONT = '"Noto Sans TC","Microsoft JhengHei","PingFang TC",sans-serif'
let pen
const cache = new Map()
export function widthOf(text, size) {
  const key = `${text}|${size}`
  if (!cache.has(key)) {
    pen ??= document.createElement('canvas').getContext('2d')
    pen.font = `800 ${size}px ${FONT}`
    cache.set(key, Math.ceil(pen.measureText(text).width))
  }
  return cache.get(key)
}
// 把字縮到放得下為止
export function fit(text, size, max, min = 9) {
  let s = size
  while (s > min && widthOf(text, s) > max) s -= 1
  return s
}

export function createWords(stage) {
  const label = createText(stage)
  return {
    label,
    // 一行最多 n 段。set(parts, x, y, { size, gap, max, min })，parts 為 [{ text, color, lift, min }]
    row(z, n) {
      const cells = Array.from({ length: n }, () => label(z))
      return {
        set(parts, x, y, { size = 24, gap = 3, max = 400 } = {}) {
          let s = size
          const width = (k) => parts.reduce((w, p) => w + Math.max(p.min ?? 0, widthOf(p.text, k)) + gap, -gap)
          while (s > 11 && width(s) > max) s -= 1
          let at = x - width(s) / 2
          cells.forEach((c, i) => {
            const p = parts[i]
            if (!p) { c.hide(); return }
            const w = Math.max(p.min ?? 0, widthOf(p.text, s))
            c.set(p.text, at + w / 2, y + (p.lift ?? 0), { size: s, color: p.color })
            at += w + gap
          })
        },
        hide() { cells.forEach((c) => c.hide()) }
      }
    }
  }
}
