// 角色圖集與頭像的來源。重做素材後，PNG 與 JSON 要一起更新。
import flame1 from './flame-1.json'
import flame2 from './flame-2.json'
import rock1 from './rock-1.json'
import rock2 from './rock-2.json'
import volt1 from './volt-1.json'
import volt2 from './volt-2.json'
import wind1 from './wind-1.json'
import wind2 from './wind-2.json'
import { isTouch } from '@/shared/touch/device'
import { assetUrl } from '@/utils/assetUrl'

export const art = (n) => assetUrl(`/assets/G20/pixel/${n}.png`)
const CAST = { flame: [flame1, flame2], wind: [wind1, wind2], volt: [volt1, volt2], rock: [rock1, rock2] }

const image = (url) => new Promise((ok, bad) => {
  const i = new Image()
  i.onload = () => ok(i)
  i.onerror = () => bad(new Error(`圖片載入失敗：${url}`))
  i.src = url
})

// 傳回 cast[kind][team]：sheet 給角色精靈，picture、face、bust 給 2D 介面
export async function loadCast(kit) {
  const cast = {}
  await Promise.all(Object.entries(CAST).flatMap(([kind, list]) => {
    cast[kind] = []
    return list.map(async (data, team) => {
      const n = `${kind}-${team + 1}`
      const sheet = kit.sheet(art(n), data, { flat: isTouch }) // 八套法線圖佔一半下載量與記憶體，手機省下來
      const [picture, face, bust] = await Promise.all([n, `face-${n}`, `bust-${n}`].map((k) => image(art(k))))
      cast[kind][team] = { sheet, picture, face, bust }
    })
  }))
  return cast
}
