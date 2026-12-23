// 共用鍵盤與手把輸入，再加上滑鼠／觸控：點牌翻牌、點角色格擋。
import { createInput } from '@/shared/arcade/input'

export const createCardInput = (getView, getCanvas) => (keys, opts) => {
  const canvas = getCanvas()
  let taps = []
  let last = null
  function at(e) {
    const r = canvas.getBoundingClientRect()
    return getView()?.pick((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height) ?? null
  }
  function down(e) {
    if (e.button) return
    const t = at(e)
    if (!t) return
    e.preventDefault()
    if (taps.length < 6) taps.push(t)
  }
  function hover(e) {
    if (e.pointerType === 'touch') return
    const t = at(e)
    canvas.style.cursor = t ? 'pointer' : ''
    if (t?.cell != null && t.cell !== last) taps = [...taps.filter((o) => !o.hover), { cell: t.cell, hover: true }]
    last = t?.cell ?? null
  }
  canvas.addEventListener('pointerdown', down)
  canvas.addEventListener('pointermove', hover)
  canvas.style.touchAction = 'manipulation'
  const base = createInput(keys, { ...opts, onBlur: () => { taps = []; opts.onBlur?.() } })
  return {
    ...base,
    read() {
      const r = base.read()
      if (taps.length) { r[0].taps = taps; taps = [] }
      return r
    },
    clear() { base.clear(); taps = [] },
    dispose() {
      base.dispose()
      canvas.removeEventListener('pointerdown', down)
      canvas.removeEventListener('pointermove', hover)
    }
  }
}
