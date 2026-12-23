// 牌的畫面：發牌、翻面（預先算好的旋轉格）、合體與自訂牌面。
import cardsJson from './cards.json'
import runesJson from './runes.json'
import { assetUrl } from '@/utils/assetUrl'
import { KINDS, RUNES } from '../runes'

const art = (n) => assetUrl(`/assets/G01/pixel/${n}.png`)
const ANG = [0, 30, 52, 70, 90].map((d) => (d * Math.PI) / 180)
const SKIN = { attack: 0, heal: 1, frost: 2, ward: 3, reveal: 4, chaos: 4 }
const FLIP = 0.17
const ease = (k) => 1 - (1 - k) ** 3

// 把使用者的圖片縮成 30x30 像素圖，跟其他牌面風格一致
async function pixelate(src) {
  const img = new Image()
  img.crossOrigin = 'anonymous'
  img.src = src
  await img.decode()
  const c = document.createElement('canvas')
  c.width = c.height = 30
  const x = c.getContext('2d', { willReadFrequently: true })
  const s = Math.min(img.naturalWidth, img.naturalHeight) || 30
  x.imageSmoothingQuality = 'high'
  x.drawImage(img, ((img.naturalWidth || s) - s) / 2, ((img.naturalHeight || s) - s) / 2, s, s, 0, 0, 30, 30)
  const d = x.getImageData(0, 0, 30, 30)
  for (let i = 0; i < d.data.length; i += 4) {
    for (let k = 0; k < 3; k += 1) d.data[i + k] = Math.round(d.data[i + k] / 28) * 28
    d.data[i + 3] = d.data[i + 3] > 120 ? 255 : 0
  }
  x.putImageData(d, 0, 0)
  return c
}

export function createCards(kit, stage, fx) {
  const { THREE } = stage
  const sheet = kit.sheet(art('cards'), cardsJson)
  const runes = kit.sheet(art('runes'), runesJson)
  const blank = stage.prepare(new THREE.DataTexture(new Uint8Array(4), 1, 1))
  blank.needsUpdate = true
  const slots = []
  let custom = []
  let customKey = ''
  let faceIndex = new Map()

  function make() {
    const body = kit.sprite(sheet, { z: 4 }).show(false)
    const icon = kit.sprite(runes, { z: 5 }).show(false)
    const pic = kit.sprite({ map: blank, normal: null, w: 30, h: 30, anims: {} }, { z: 5 }).show(false)
    const s = { body, icon, pic, id: 0, f: 0, x: 0, y: 0, merge: null, flash: 0, on: false }
    slots.push(s)
    return s
  }
  const find = (id) => slots.find((s) => s.on && s.id === id)
  const free = () => slots.find((s) => !s.on) ?? make()

  function draw(s, x, y, scale, rot, z) {
    // f：0 為背面、1 為正面
    const a = s.f * Math.PI
    const front = s.f > 0.5
    const t = front ? Math.PI - a : a
    let i = 0
    while (i < 4 && t > (ANG[i] + ANG[i + 1]) / 2) i += 1
    s.body.frame(front ? s.skin : 'back', i).at(x, y).show(!s.bare)
    s.body.u.flip.value = front ? -1 : 1
    s.body.u.scale.value.set(scale, scale)
    s.body.u.rot.value = rot
    s.body.mesh.renderOrder = z
    const art = s.face != null && custom[s.face] ? s.pic : s.icon
    const other = art === s.pic ? s.icon : s.pic
    other.show(false)
    art.show(front && i < 4)
    if (art === s.pic) art.u.map.value = custom[s.face]
    else art.frame('rune', s.rune)
    art.at(x, y)
    art.u.scale.value.set(Math.cos(t) * scale, scale)
    art.u.rot.value = rot
    art.mesh.renderOrder = z + 0.1
    const k = s.flash
    s.body.flash('#ffffff', k)
    art.flash('#ffffff', k)
  }
  // 盤面外的展示牌：bare 只畫圖案、不畫牌框
  const face = (c) => ({ rune: c.rune, face: faceIndex.get(`${c.rune}${c.dark}`), skin: `${c.dark ? 'dark' : 'light'}${SKIN[RUNES[c.rune].kind]}` })
  function createSign(bare = false) {
    const s = make()
    slots.pop()
    s.bare = bare
    return {
      show(c, x, y, { scale = 1, rot = 0, f = 1, z = 30, flash = 0 } = {}) { Object.assign(s, face(c), { f, flash }); draw(s, x, y, scale, rot, z) },
      hide: () => hide(s)
    }
  }
  function hide(s) { s.on = false; s.merge = null; s.body.show(false); s.icon.show(false); s.pic.show(false) }

  return {
    runes, find, createSign,
    // 自訂牌面：回傳載入失敗的張數
    async setFaces(list) {
      const key = list.join('|')
      if (key === customKey) return 0
      customKey = key
      let bad = 0
      const maps = await Promise.all(list.map((src) => pixelate(src).then((c) => stage.prepare(new THREE.CanvasTexture(c))).catch(() => { bad += 1; return null })))
      if (key !== customKey) return 0
      custom.forEach((t) => t?.dispose())
      custom = maps.filter(Boolean)
      return bad
    },
    reset() { slots.forEach(hide) },
    flash(id, k = 0.9) { const s = find(id); if (s) s.flash = k },
    // 兩張牌飛到中間合體，合體後化成攻擊
    merge(a, b, x, y, dur) { [a, b].forEach((id, i) => { const s = find(id); if (s) s.merge = { t: 0, dur, x0: s.x, y0: s.y, x, y, side: i ? 1 : -1 } }) },
    update(sim, dt, alpha) {
      if (!sim.cards.some((c) => c.id === faceIndex.first)) {
        faceIndex = new Map()
        faceIndex.first = sim.cards[0].id
        for (const c of sim.cards) { const k = `${c.rune}${c.dark}`; if (!faceIndex.has(k)) faceIndex.set(k, faceIndex.size) }
      }
      for (const c of sim.cards) {
        let s = find(c.id)
        if (!s) {
          if (c.gone) continue
          s = free()
          Object.assign(s, { on: true, id: c.id, f: 1, ...face(c), delay: (c.cell % sim.cols) * 0.03 + Math.floor(c.cell / sim.cols) * 0.05, landed: false, dealt: 0, flash: 0 })
        }
        if (s.merge) continue
        s.dealt += dt
        s.flash = Math.max(0, s.flash - dt * 6)
        const k = Math.min(1, Math.max(0, (s.dealt - s.delay) / 0.32))
        const want = sim.isUp(c) ? 1 : 0
        if (k === 1) s.f += Math.max(-dt / FLIP, Math.min(dt / FLIP, want - s.f))
        const lift = Math.sin(s.f * Math.PI)
        s.x = c.px + (c.x - c.px) * alpha
        s.y = c.py + (c.y - c.py) * alpha
        const held = c.holder >= 0 ? 0.03 : 0
        if (k === 1 && !s.landed) { s.landed = true; if (Math.random() < 0.4) fx.puff(s.x, s.y - 0.55, 0.12, 'dust', { life: 0.25 }) }
        s.body.show(k > 0)
        if (k <= 0) continue
        draw(s, s.x + (1 - ease(k)) * (sim.cols * 0.5 - (c.cell % sim.cols)), s.y + (1 - ease(k)) * 7 + lift * 0.14 + held, 1 + lift * 0.12, (1 - k) * 2, c.moveT > 0 ? 7 : c.holder >= 0 || lift > 0.02 ? 6 : 4)
      }
      for (const s of slots) {
        if (!s.on) continue
        if (!s.merge) { if (!sim.cards.some((c) => c.id === s.id && !c.gone)) hide(s); continue }
        const m = s.merge
        m.t += dt
        const k = Math.min(1, m.t / m.dur)
        const e = k * k * (3 - 2 * k)
        s.f = 1
        s.flash = Math.max(0, k - 0.55) * 2.2
        s.x = m.x0 + (m.x - m.x0) * e + Math.sin(k * Math.PI) * m.side * 0.35
        s.y = m.y0 + (m.y - m.y0) * e + Math.sin(k * Math.PI) * 0.5
        draw(s, s.x, s.y, 1 + Math.sin(k * Math.PI * 0.6) * 0.35, m.side * e * 0.5, 26)
        if (Math.random() < dt * 60) fx.dot({ x: s.x + fx.R(-0.4, 0.4), y: s.y + fx.R(-0.5, 0.5), vy: 0.6, life: 0.35, size: 2, ramp: KINDS[RUNES[s.rune].kind].ramp, glow: 0.6 })
        if (k >= 1) hide(s)
      }
    },
    dispose() { custom.forEach((t) => t?.dispose()) }
  }
}
