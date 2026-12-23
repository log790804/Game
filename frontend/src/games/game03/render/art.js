// 疊樓的像素圖與物件池。素材由 art/pixel/g03_tower.py 產生，一公尺 = 40 像素。
import { assetUrl } from '@/utils/assetUrl'
import worker1 from './worker1.json'
import worker2 from './worker2.json'

export const picture = (n) => assetUrl(`/assets/G03/pixel/${n}.png`)
// 名稱: [寬, 高]
const SIZE = {
  ...Object.fromEntries(['a', 'b', 'c', 'd', 'e', 'f', 'gold', 'bonus', 'steel'].map((n) => [n, [128, 64]])),
  wide: [160, 64], tall: [112, 128], hook: [36, 48], ball1: [52, 52], ball2: [60, 60], ball3: [76, 76],
  ...Object.fromEntries([0, 1].flatMap((i) => [[`trolley${i}`, [60, 36]], [`claw${i}`, [208, 128]]]))
}

export function createArt(kit, stage) {
  const sheets = {}
  for (const n in SIZE) sheets[n] = kit.sheet(picture(n), { w: SIZE[n][0], h: SIZE[n][1], anims: {} })

  const workers = [worker1, worker2].map((data, i) => kit.sprite(kit.sheet(picture(`worker${i + 1}`), data), { z: 11 }))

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
    s.u.rot.value = 0
    s.u.flip.value = 1
    s.u.scale.value.set(1, 1)
    s.u.mul.value.setScalar(1)
    return s
  }
  return {
    take,
    workers,
    begin() { for (const p of pools.values()) { p.n = 0; for (const s of p.list) s.show(false) } },
    // 一塊樓層；x、y 為底部中心，rot 以塊的中心旋轉
    floor({ kind = 'normal', art = 0, u = 1, gold = false, bonus = false, armor = true }, x, y, z, { sq = 0, rot = 0, flash = 0, flashColor = '#ffffff', size = 1 } = {}) {
      const base = bonus ? 'bonus' : kind === 'normal' ? 'abcdef'[art] : kind
      const parts = [base]
      // 搶到的黃金樓層多一層金色樓；還沒落地時整塊換成金色
      if (gold && u > (kind === 'tall' ? 2 : 1)) parts.push('gold')
      else if (gold && kind === 'normal') parts[0] = 'gold'
      const total = u * 1.6 * size * (1 - sq)
      const cy = y + total / 2
      let at = -total / 2
      for (const name of parts) {
        const s = take(name, z)
        const h = (SIZE[name][1] / stage.ppm) * size * (1 - sq)
        const o = at + h / 2
        at += h
        s.u.scale.value.set(size * (1 + sq), size * (1 - sq))
        s.u.rot.value = rot
        // 護盾用掉的鋼骨變暗
        if (kind === 'steel' && !armor) s.u.mul.value.setScalar(0.62)
        if (flash > 0) s.flash(flashColor, flash)
        else if (gold && name !== 'gold' && parts.length === 1) s.flash('#ffd24a', 0.45)
        s.at(x - Math.sin(rot) * o, cy + Math.cos(rot) * o)
      }
    }
  }
}
