// 角色圖集的來源。正式素材還沒到之前，先用平台爭霸的騎士與死神換色當替身。
// 正式圖集到位後，只要改這個檔案：把 SOURCE 指到新的圖檔與 JSON，並刪掉 STAND_IN 與換色。
import p1 from '../../game19/render/p1.json'
import p2 from '../../game19/render/p2.json'
import { assetUrl } from '@/utils/assetUrl'

const G19 = (n) => assetUrl(`/assets/G19/pixel/${n}.png`)
export const sceneArt = G19

// base：替身；accent：把金屬或發光處換成角色色 [色相, 飽和倍率]；size：體型
const SOURCE = {
  flame: { base: 0, size: [1, 1] },
  rock: { base: 0, size: [1.2, 1.1], accent: [28, 0.5], blade: [36, 0.55], cloth: 0.68 },
  wind: { base: 1, size: [0.96, 0.96], accent: [152, 1] },
  volt: { base: 1, size: [1, 1.04], accent: [54, 1.1] }
}
const DATA = [p1, p2]
const TEAM_HUE = [354, 214]

const seq = (name, ...list) => (i) => [name, list[Math.min(i, list.length - 1)]]
const pick = (...list) => (i) => list[Math.min(i, list.length - 1)]
const loop = (name, from = 0) => (i) => [name, from + i]
// 正式動作名稱對應到替身圖集的格子
const STAND_IN = {
  walk: loop('run'), dash: () => ['run', 2], back: () => ['jump', 1], hook: loop('jab3'), kick: seq('jab2', 0, 1, 2, 3), sweep: seq('wave', 4, 2, 3, 4),
  rush: seq('smash', 0, 1, 2, 4), fly: seq('smash', 0, 1, 2, 3), airJab: seq('jab2', 0, 1, 3), dive: seq('spike', 0, 1, 2), block: seq('guard', 1, 0),
  throw: seq('jab1', 0, 1), hold: pick(['jab1', 2], ['upper', 2], ['wave', 2]), grabbed: loop('caught'), air: loop('fly'), rise: seq('land', 0, 1), clash: seq('jab1', 1, 2)
}
const STAND_IN_KIND = {
  flame: { special: pick(['charge', 0], ['charge', 1], ['smash', 1], ['smash', 2]), ultimate: (i) => (i < 2 ? ['charge', i] : ['rush', 1 + ((i - 2) % 5)]) },
  rock: { special: pick(['wave', 0], ['wave', 0], ['wave', 2], ['wave', 3]), ultimate: pick(['charge', 0], ['charge', 1], ['wave', 0], ['spike', 1], ['wave', 2], ['wave', 3]) },
  wind: { special: (i) => (i < 2 ? ['charge', i] : ['spin', i - 2]), ultimate: (i) => (i < 2 ? ['charge', i] : ['spin', i - 2]) },
  volt: { special: pick(['cast', 0], ['cast', 1], ['beam', 0], ['beam', 1]), ultimate: (i) => (i < 2 ? ['cast', i] : ['beam', (i - 2) % 3]) }
}

function hsl(r, g, b) {
  const a = Math.max(r, g, b)
  const c = a - Math.min(r, g, b)
  const l = a - c / 2
  const h = !c ? 0 : a === r ? ((g - b) / c + 6) % 6 : a === g ? (b - r) / c + 2 : (r - g) / c + 4
  return [h * 60, c ? c / (1 - Math.abs(2 * l - 1) || 1) : 0, l]
}
function rgb(h, s, l) {
  const f = (n) => { const k = (n + (((h % 360) + 360) % 360) / 30) % 12; return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)) }
  return [f(0), f(8), f(4)]
}
// 逐色換色並快取，圖集只有約 48 色，很快
function recolor(img, src, team) {
  const c = document.createElement('canvas')
  c.width = img.width
  c.height = img.height
  const x = c.getContext('2d')
  x.drawImage(img, 0, 0)
  const own = src.base
  if (own === team && !src.accent) return c
  const d = x.getImageData(0, 0, c.width, c.height)
  const p = new Uint32Array(d.data.buffer)
  const memo = new Map()
  const swap = (v) => {
    let [h, s, l] = hsl((v & 255) / 255, ((v >> 8) & 255) / 255, ((v >> 16) & 255) / 255)
    const cloth = own === 0 ? s > 0.45 && (h < 18 || h > 325) : s > 0.35 && h > 205 && h < 236 && l < 0.72
    const metal = own === 0 ? s > 0.4 && h >= 18 && h < 62 : s > 0.4 && h > 170 && h <= 205
    const blade = own === 0 && s > 0.1 && s < 0.7 && h > 215 && h < 280 && l > 0.5
    if (cloth) { h = TEAM_HUE[team] + (((h - TEAM_HUE[own] + 540) % 360) - 180) * 0.4; l *= src.cloth ?? 1 }
    else if (metal && src.accent) { h = src.accent[0]; s = Math.min(1, s * src.accent[1]) } else if (blade && src.blade) { h = src.blade[0]; s = src.blade[1] } else return v
    const [r, g, b] = rgb(h, s, l)
    return ((v & 0xff000000) | (Math.round(b * 255) << 16) | (Math.round(g * 255) << 8) | Math.round(r * 255)) >>> 0
  }
  for (let i = 0; i < p.length; i += 1) {
    const v = p[i]
    if (v >>> 24 === 0) continue
    if (!memo.has(v)) memo.set(v, swap(v))
    p[i] = memo.get(v)
  }
  x.putImageData(d, 0, 0)
  return c
}

const image = (url) => new Promise((ok, bad) => {
  const i = new Image()
  i.crossOrigin = 'anonymous'
  i.onload = () => ok(i)
  i.onerror = () => bad(new Error(`圖片載入失敗：${url}`))
  i.src = url
})

// 傳回 sheets[kind][team]，內含貼圖、法線、每格資料與 2D 畫布（介面的頭像用）
export async function loadSheets(stage) {
  const { THREE } = stage
  const pics = await Promise.all([1, 2].map((i) => image(G19(`p${i}`))))
  const normals = [1, 2].map((i) => stage.texture(G19(`p${i}-n`)))
  const out = {}
  for (const [kind, src] of Object.entries(SOURCE)) {
    out[kind] = [0, 1].map((team) => {
      const canvas = recolor(pics[src.base], src, team)
      const data = DATA[src.base]
      return {
        ...data, canvas, size: src.size, map: stage.prepare(new THREE.CanvasTexture(canvas)), normal: normals[src.base],
        find: (name, i) => (STAND_IN_KIND[kind][name] ?? STAND_IN[name])?.(i) ?? [name, i]
      }
    })
  }
  return out
}
