// 疊樓的圖檔清單與物件池。換素材只需要改 TILES 與 paint 對照表。
import { assetUrl } from '@/utils/assetUrl'

const old = (n) => assetUrl(`/assets/G03/${n}.png`)
// w、h 為原圖像素，sx、sy 為縮放；一公尺 40 像素
export const TILES = {
  a: { url: old('block-floor-a'), w: 128, h: 64 },
  b: { url: old('block-floor-b'), w: 128, h: 64 },
  c: { url: old('block-floor-c'), w: 128, h: 64 },
  d: { url: old('block-floor-d'), w: 128, h: 64 },
  e: { url: old('block-floor-e'), w: 128, h: 64 },
  f: { url: old('block-floor-f'), w: 128, h: 64 },
  wide: { url: old('block-floor-c'), w: 128, h: 64, sx: 1.25 },
  tall: { url: old('block-floor-glass'), w: 128, h: 64, sx: 0.875, sy: 2 },
  gold: { url: old('block-floor-e'), w: 128, h: 64, mul: [1.25, 1.05, 0.35] },
  bonus: { url: old('block-floor-neon'), w: 128, h: 64 }
}
const INK = '#140c26'
const TEAM = [['#ffb0a0', '#ff5a5a', '#a82a4a'], ['#c0ecff', '#4aa8ff', '#2a50b0']]

// 機具先用程式畫的像素圖：fn(畫矩形, 玩家)
const GEAR = {
  trolley: [56, 32, (r, id) => { const [l, m, d] = TEAM[id]; r(0, 4, 56, 22, INK); r(2, 6, 52, 18, m); r(2, 6, 52, 4, l); r(2, 19, 52, 5, d); r(20, 10, 16, 8, '#ffe9a0'); r(20, 16, 16, 2, '#e0a040'); for (const x of [6, 40]) { r(x, 0, 10, 8, INK); r(x + 2, 2, 6, 5, '#b8b0cc') } r(24, 24, 8, 8, INK) }],
  hook: [32, 44, (r) => { r(13, 0, 6, 16, INK); r(15, 0, 2, 16, '#d8d0e8'); r(6, 12, 20, 14, INK); r(8, 14, 16, 10, '#ffc83a'); r(8, 14, 16, 3, '#fff0a8'); r(12, 26, 8, 6, INK); r(4, 30, 24, 5, INK); r(4, 30, 5, 12, INK); r(23, 30, 5, 12, INK); r(6, 32, 20, 2, '#b8b0cc'); r(6, 32, 2, 8, '#b8b0cc'); r(24, 32, 2, 8, '#8c84a8') }],
  claw: [208, 128, (r, id) => { const [l, m, d] = TEAM[id]; r(84, 0, 40, 34, INK); r(88, 0, 32, 30, d); r(92, 4, 10, 22, m); r(14, 26, 180, 26, INK); r(18, 30, 172, 18, m); r(18, 30, 172, 5, l); r(18, 42, 172, 6, d); for (const [x, k] of [[6, 1], [174, -1]]) { r(x, 38, 28, 70, INK); r(x + 4, 42, 20, 62, m); r(k > 0 ? x + 4 : x + 18, 42, 6, 62, k > 0 ? l : d); r(k > 0 ? x : x - 10, 104, 38, 20, INK); r(k > 0 ? x + 4 : x - 6, 108, 30, 12, '#e8e0f4') } for (let x = 30; x < 180; x += 24) r(x, 36, 10, 4, INK) }],
  hammer: [56, 104, (r, id) => { const [l, m, d] = TEAM[id]; r(23, 30, 10, 74, INK); r(25, 30, 6, 72, '#a86a3a'); r(25, 30, 2, 72, '#e8a860'); r(0, 0, 56, 38, INK); r(3, 3, 50, 32, m); r(3, 3, 50, 7, l); r(3, 27, 50, 8, d); r(3, 3, 8, 32, '#e8e0f4'); r(45, 3, 8, 32, '#9a92b8') }]
}
const BALL = [['#e8e4f8', '#9a94b8', '#57507a', '#2f2a50'], ['#fff0b0', '#ff9a4a', '#d0402a', '#701a34'], ['#ffffff', '#ff7a5a', '#ff2a4a', '#8a1040']]

export function createArt(kit, stage) {
  const { THREE } = stage
  const canvasSheet = (w, h, draw) => {
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const x = c.getContext('2d')
    draw((a, b, ww, hh, col) => { x.fillStyle = col; x.fillRect(a, b, ww, hh) }, x)
    return { map: stage.prepare(new THREE.CanvasTexture(c)), normal: null, w, h, anims: {} }
  }
  const sheets = {}
  for (const k in TILES) sheets[k] = { ...TILES[k], map: stage.texture(TILES[k].url), normal: TILES[k].normal ? stage.texture(TILES[k].url.replace('.png', '-n.png')) : null, anims: {} }
  for (const k in GEAR) for (const id of [0, 1]) sheets[`${k}${id}`] = canvasSheet(GEAR[k][0], GEAR[k][1], (r) => GEAR[k][2](r, id))
  BALL.forEach((c, i) => {
    const n = 48 + i * 8
    sheets[`ball${i + 1}`] = canvasSheet(n, n, (r) => {
      const m = n / 2
      for (let y = 0; y < n; y += 2) for (let x = 0; x < n; x += 2) {
        const d = Math.hypot(x + 1 - m, y + 1 - m)
        const spike = i === 2 && d < m && Math.cos(Math.atan2(y + 1 - m, x + 1 - m) * 8) > 0.55
        if (d > m - 6 && !spike) continue
        const k = Math.hypot(x - m * 0.68, y - m * 0.62) / m
        r(x, y, 2, 2, d > m - 9 ? INK : k < 0.2 ? c[0] : k < 0.62 ? c[1] : k < 0.95 ? c[2] : c[3])
      }
    })
  })

  // 每格重新領取，沒領到的自動隱藏
  const pools = new Map()
  const take = (name, z) => {
    const key = `${name}|${z}`
    if (!pools.has(key)) pools.set(key, { list: [], n: 0 })
    const p = pools.get(key)
    if (p.n === p.list.length) p.list.push(kit.sprite(sheets[name], { z }))
    const s = p.list[p.n]
    p.n += 1
    s.show(true)
    s.u.flash.value.w = 0
    s.u.alpha.value = 1
    s.u.rot.value = 0
    s.u.flip.value = 1
    s.u.scale.value.set(1, 1)
    return s
  }
  return {
    take,
    begin() { for (const p of pools.values()) { p.n = 0; for (const s of p.list) s.show(false) } },
    // 一塊樓層；x、y 為底部中心，rot 以塊的中心旋轉
    floor({ kind = 'normal', art = 0, u = 1, gold = false, bonus = false }, x, y, z, { sq = 0, rot = 0, flash = 0, flashColor = '#ffffff', alpha = 1, size = 1 } = {}) {
      const base = bonus ? 'bonus' : kind === 'normal' ? 'abcdef'[art] : kind
      const parts = [base]
      if (gold && u > (kind === 'tall' ? 2 : 1)) parts.push('gold')
      else if (gold && kind === 'normal') parts[0] = 'gold'
      const total = u * 1.6 * size * (1 - sq)
      const cy = y + total / 2
      let at = -total / 2
      for (const name of parts) {
        const t = sheets[name]
        const s = take(name, z)
        const h = (t.h * (t.sy ?? 1) / stage.ppm) * size * (1 - sq)
        const o = at + h / 2
        at += h
        s.u.scale.value.set((t.sx ?? 1) * size * (1 + sq), (t.sy ?? 1) * size * (1 - sq))
        s.u.rot.value = rot
        if (t.mul) s.u.mul.value.set(...t.mul)
        s.u.alpha.value = alpha
        if (flash > 0) s.flash(flashColor, flash)
        else if (gold && name !== 'gold') s.flash('#ffd24a', 0.4)
        s.at(x - Math.sin(rot) * o, cy + Math.cos(rot) * o)
      }
    }
  }
}
