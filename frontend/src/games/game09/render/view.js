// 把模擬狀態畫成像素畫面，並把事件轉成特效。規則不依賴這裡，整個檔案可以替換。
import { play } from '@/shared/arcade/solo'
import { createPixelStage } from '@/shared/pixel/stage'
import { createSpriteKit } from '@/shared/pixel/sprite'
import { createPixelFx } from '@/shared/pixel/fx'
import { assetUrl } from '@/utils/assetUrl'
import { RULES, tierOf } from '../sim'
import data from './moles.json'
import { createKeycaps, createFuse } from './parts'

const CX = 4.6
const DX = 2.5
const ROW = 2.5
const UP = 2.15 // 地鼠完全躲進洞裡要下沉幾公尺
const TEAM = ['fire', 'ice']
const FIRE = ['gold', 'gold', 'fire', 'violet']
const REST = (id) => ({ x: id ? 0.5 : -0.5, y: 3.5 })
const PRANK = {
  mud: { name: 'mudball-fly', ramp: ['#e0b08a', '#a8683e', '#6a3c22', '#3a2018'], label: '泥巴彈' },
  chicks: { name: 'egg-fly', ramp: 'gold', label: '小雞大軍' },
  rush: { name: 'potion-fly', ramp: 'violet', label: '加速藥水' }
}
const BAD = { top: '#ffc0b0', bottom: '#ff3a4a' }
const COOL = { top: '#e8fbff', bottom: '#4ab8ff' }
const HOT = { top: '#fff0a0', bottom: '#ff6a2a' }
const VIOLET = { top: '#fbeaff', bottom: '#b45cff' }

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v))
const backOut = (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2
const holePos = (id, i) => ({ x: (id ? CX : -CX) + ((i % 3) - 1) * DX, y: 0.95 + (2 - Math.floor(i / 3)) * ROW })
const art = (n) => assetUrl(`/assets/G09/pixel/${n}.png`)

export function createView(THREE, canvas, { calm = false } = {}) {
  const stage = createPixelStage(THREE, canvas, { calm, bloom: 0.34, minView: 330, maxView: 596 })
  const kit = createSpriteKit(stage)
  const fx = createPixelFx(stage, { z: 60 })
  const { R } = fx
  const label = (str, x, y, o) => fx.text(str, x, Math.min(y, 7.7), o) // 最上排的跳字不躲進分數牌後面
  const sheet = kit.sheet(art('moles'), data)
  const make = (z) => kit.sprite(sheet, { z }).show(false)

  // 遠景沿用平台爭霸的月夜；場地壓暗一階，角色才跳得出來
  const sky = kit.image(assetUrl('/assets/G19/pixel/sky.png'), 1000, 620, { z: -50 }).at(0, 7.6)
  const field = kit.image(art('field'), 960, 440, { z: -10, normal: true }).at(0, 4.55)
  const caps = createKeycaps(stage, kit)
  canvas.style.objectFit = 'contain'

  let time = 0
  let king = null // 地鼠王被敲中或躲回去的收尾動畫
  let intro = 0
  let warm = 0
  let dark = 0
  let fly = 0
  const kingBig = make(64)
  const kingLip = kit.image(art('lip'), 96, 40, { z: 65, normal: true }).at(0, 3.2).show(false)
  const sides = [0, 1].map((id) => ({
    id,
    ham: { ...REST(id), hx: 0, hy: 0, t: 9 },
    hammer: make(50),
    flame: 0,
    wind: 0,
    holes: Array.from({ length: 9 }, (_, i) => {
      const p = holePos(id, i)
      const z = 10 + Math.floor(i / 3) * 8
      return {
        ...p, press: 9, dizzy: 0,
        mole: make(z), royal: make(z + 1),
        lip: kit.image(art('lip'), 96, 40, { z: z + 2, normal: true }).at(p.x, p.y),
        dirt: make(z + 3), mud: make(z + 3), bomb: make(z + 4), fuse: createFuse(stage, z + 5),
        cap: caps.make(id, i, 36).at(p.x, p.y - 0.36)
      }
    })
  }))
  const crown = make(51)
  let lead = -1
  let crownPop = 0
  // 雙胞胎之間的金鎖鏈
  const chain = Array.from({ length: 24 }, () => make(34))
  const flying = Array.from({ length: 7 }, () => make(52))
  const loose = Array.from({ length: 4 }, () => ({ s: make(54), life: 0 }))
  let looseAt = 0

  // 把被敲飛的鐵盔、皇冠丟出去
  function toss(name, x, y, vx, vy) {
    const o = loose[looseAt]
    looseAt = (looseAt + 1) % loose.length
    Object.assign(o, { x, y, vx, vy, spin: -vx * 1.6, rot: 0, life: 1.3 })
    o.s.frame(name).show(true)
  }
  function swing(id, hole, lift = 0.75) {
    const p = sides[id].holes[hole]
    const ham = sides[id].ham
    // 記住槌子現在的位置，揮過去時才不會瞬間跳格
    Object.assign(ham, { fx: ham.x ?? p.x, fy: ham.y ?? p.y + lift, hx: p.x, hy: p.y + lift, t: 0 })
    p.press = 0
    fx.slash(p.x + (id ? 1.3 : -1.3), p.y + lift + 0.1, id ? { from: 80, to: 185, r: 1.75, width: 0.5, ramp: 'ice', life: 0.17 } : { from: 100, to: -5, r: 1.75, width: 0.5, ramp: 'fire', life: 0.17 })
    return p
  }
  function impact(x, y, power, ramp) {
    fx.star(x, y + 0.1, 0.8 + power * 0.35, ramp, { n: 11, life: 0.14 })
    fx.ring(x, y - 0.35, 1.1 + power * 0.5, ramp, { squash: 0.45, thick: 5 })
    fx.glow(x, y, 1.3 + power * 0.7, ramp, { light: 0.7 + power * 0.4 })
    fx.sparks(x, y, Math.round(9 + power * 9), ramp, { angle: Math.PI / 2, spread: 1.6, speed: 8 + power * 3, life: 0.36 })
    fx.dust(x, y - 0.75, 4, 0.7 + power * 0.3)
  }
  function confetti(x, y, n) {
    for (let i = 0; i < n; i += 1) fx.dot({ x: x + R(-0.4, 0.4), y, vx: R(-6, 6), vy: R(4, 13), g: 13, drag: 1.2, sway: 14, life: R(0.9, 1.9), size: (R(2, 5) | 0), glow: 0.1, ramp: fx.pick(['fire', 'ice', 'gold', 'violet', 'leaf']) })
  }
  const coins = (x, y, n) => { for (let i = 0; i < n; i += 1) fx.dot({ x, y, vx: R(-4.5, 4.5), vy: R(5, 11), g: 22, life: R(0.5, 0.85), size: 4, glow: 0.15, ramp: ['#fff6b0', '#ffd84a', '#ffb02a', '#d8842a'] }) }

  function event(e) {
    const p = e.hole !== undefined && e.id !== undefined ? sides[e.id].holes[e.hole] : null
    switch (e.type) {
      case 'pop': fx.dust(p.x, p.y + 0.1, 4, 0.7, ['#e0a878', '#a86a48', '#7a4838', '#4a2a30']); break
      case 'hit': {
        swing(e.id, e.hole)
        const gold = e.kind === 'gold'
        impact(p.x, p.y + 0.95, e.tier * 0.35 + (gold ? 0.6 : 0.1), gold ? 'gold' : FIRE[e.tier])
        if (gold) coins(p.x, p.y + 1, 14)
        stage.shake(0.2 + e.tier * 0.05 + (gold ? 0.14 : 0))
        label(`+${e.points}`, p.x, p.y + 1.75, { size: Math.min(26, (gold ? 20 : 15) + e.tier * 2), ...(e.tier === 3 ? VIOLET : e.tier === 2 ? HOT : {}) })
        if (e.early) { label('神預判！', p.x, p.y + 2.4, { size: 16, ...VIOLET, life: 0.8 }); fx.star(p.x, p.y + 0.8, 1.7, 'violet', { n: 16, life: 0.25 }) }
        else if (e.perfect) label('快槌！', p.x, p.y + 2.35, { size: 12, ...COOL, life: 0.6 })
        break
      }
      case 'twin': {
        const q = sides[e.id].holes[e.mate]
        for (const h of [p, q]) { fx.star(h.x, h.y + 1, 1.5, 'ice', { n: 14, life: 0.25 }); fx.ring(h.x, h.y + 0.8, 1.7, 'ice', { thick: 6 }) }
        fx.bolt(p.x, p.y + 1, q.x, q.y + 1, '#ffe85a', { w: 4, life: 0.25 })
        coins((p.x + q.x) / 2, (p.y + q.y) / 2 + 1, 12)
        label(`雙響砲 +${e.points}`, (p.x + q.x) / 2, (p.y + q.y) / 2 + 2.9, { size: 19, life: 1 })
        stage.shake(0.3)
        break
      }
      case 'thief':
        fx.star(sides[e.id].ham.hx, sides[e.id].ham.hy, 1.6, TEAM[e.id])
        label('派出小偷！', e.id ? CX : -CX, 7.7, { size: 15, top: '#ffffff', bottom: e.id ? '#6ac0ff' : '#ff8a7a', vy: 0.6, g: 0, life: 0.8 })
        break
      case 'steal': {
        // 金幣從被偷的洞飛向對手的分數牌
        const tx = e.id ? -6 : 6
        for (let i = 0; i < 22; i += 1) { const life = R(0.45, 0.75); fx.dot({ x: p.x + R(-0.4, 0.4), y: p.y + R(0.3, 1), vx: (tx - p.x) / life, vy: (9.2 - p.y) / life, life: life * 1.05, size: 5, glow: 0.1, ramp: ['#fff6b0', '#ffd84a', '#ffb02a', '#ffb02a'] }) }
        fx.dust(p.x, p.y + 0.1, 8, 1.2)
        label(`被偷 -${e.points}`, p.x, p.y + 1.9, { size: 20, ...BAD, life: 1 })
        stage.shake(0.3)
        break
      }
      case 'helmet':
        swing(e.id, e.hole, 1.25)
        impact(p.x, p.y + 1.6, 0.2, 'ice')
        toss('helm-fly', p.x, p.y + 1.5, e.id ? 4 : -4, 9)
        label('鏘！', p.x, p.y + 2.3, { size: 14, ...COOL, life: 0.55 })
        stage.shake(0.2)
        break
      case 'chick':
        swing(e.id, e.hole)
        fx.star(p.x, p.y + 0.9, 1, 'white')
        for (let i = 0; i < 18; i += 1) fx.dot({ x: p.x, y: p.y + 1, vx: R(-4, 4), vy: R(1, 7), g: 3, drag: 2.5, sway: 20, life: R(0.6, 1.2), size: 3, glow: 0, ramp: ['#fffbd8', '#ffe85a', '#ffc83a', '#d89a2a'] })
        label(`${e.points}`, p.x, p.y + 1.7, { size: 18, ...BAD })
        label('打錯了！', p.x, p.y + 2.35, { size: 12, ...BAD })
        stage.shake(0.3)
        break
      case 'whiff':
        swing(e.id, e.hole, 0.05)
        fx.dust(p.x, p.y + 0.1, 6, 0.9)
        label('揮空', p.x, p.y + 0.9, { size: 11, top: '#ffffff', bottom: '#b8a8c8', life: 0.45 })
        break
      case 'wipe':
        swing(e.id, e.hole, 0.25)
        fx.sparks(p.x, p.y + 0.3, 20, PRANK.mud.ramp, { angle: Math.PI / 2, spread: 1.3, speed: 9, size: 4, streak: 0, life: 0.5, g: 22 })
        fx.dust(p.x, p.y, 6, 1, PRANK.mud.ramp)
        break
      case 'tier': {
        const x = e.id ? CX : -CX
        label(['', '連擊加溫！', '火力全開！', '極限連打！'][e.tier], x, 7.7, { size: 17 + e.tier * 2, ...(e.tier === 3 ? VIOLET : e.tier === 2 ? HOT : {}), vy: 1, g: 0, life: 1.1 })
        for (let r = 0; r < 3; r += 1) fx.ring(x, 0.95 + r * ROW, 4.2, FIRE[e.tier], { squash: 0.2, thick: 5, delay: r * 0.06, life: 0.45 })
        break
      }
      case 'bomb': fx.puff(p.x, p.y + 0.4, 0.6); label('炸彈！', p.x, p.y + 1.7, { size: 14, ...BAD }); break
      case 'bombHit': {
        swing(e.id, e.hole, 0.7)
        impact(p.x, p.y + 0.6, 0.8 + Math.min(5, e.rally) * 0.12, 'fire')
        stage.shake(0.42)
        stage.split(3)
        label(e.smash ? '截擊！' : e.rally > 2 ? `來回 ${e.rally}！` : '打回去！', p.x, p.y + 1.8, { size: 15 + Math.min(5, e.rally), ...(e.smash ? COOL : HOT) })
        const q = sides[1 - e.id].holes[e.toHole]
        for (let i = 0; i < 3; i += 1) fx.ring(q.x, q.y + 0.1, 1.9 - i * 0.4, ['#ffffff', '#ff8a7a', '#ff3a4a', '#a01a3a'], { squash: 0.4, thick: 6, life: 0.3, delay: i * 0.13 })
        break
      }
      case 'bombLand': fx.dust(p.x, p.y + 0.1, 8, 1.1); stage.shake(0.14); break
      case 'boom':
        fx.star(p.x, p.y + 0.8, 3.4, 'fire', { n: 18, life: 0.4 })
        fx.glow(p.x, p.y + 0.8, 6, 'fire', { life: 0.6, power: 1, light: 2 })
        fx.ring(p.x, p.y + 0.5, 4.4, 'fire', { squash: 0.55, thick: 10, life: 0.5 })
        fx.ring(p.x, p.y + 0.5, 3, 'white', { squash: 0.55, thick: 6, life: 0.4, delay: 0.06 })
        fx.sparks(p.x, p.y + 0.8, 60, 'fire', { speed: 17, life: 0.7, size: 4 })
        for (let i = 0; i < 14; i += 1) fx.puff(p.x + R(-1.4, 1.4), p.y + R(0, 1.8), R(0.3, 0.7), i % 3 ? 'dust' : 'fire', { vx: R(-2, 2), vy: R(0.5, 2.5), life: R(0.5, 1), delay: R(0, 0.15) })
        stage.shake(1); stage.split(7); stage.flash(0.55, '#fff0d0')
        dark = 1
        label(`${e.points}`, p.x, p.y + 2, { size: 28, ...BAD, life: 1.2 })
        if (e.reward) label(`+${e.reward}`, e.id ? -CX : CX, 4.6, { size: 22, life: 1.1 })
        break
      case 'gaugeFull': for (let r = 0; r < 3; r += 1) fx.ring(e.id ? CX : -CX, 0.95 + r * ROW, 4.4, TEAM[e.id], { squash: 0.2, thick: 6, life: 0.5, delay: r * 0.07 }); break
      case 'prank':
        label(`${PRANK[e.kind].label}來襲！`, e.id ? -CX : CX, 7.7, { size: 17, ...BAD, vy: 0.6, g: 0, life: 0.95 })
        fx.pillar(e.id ? CX : -CX, 1, 6, 2.4, Math.PI / 2, TEAM[e.id], 0.45)
        dark = Math.max(dark, 0.6)
        break
      case 'reflect': {
        const x = e.id ? CX : -CX
        fx.star(x, 4.4, 2.6, 'ice', { n: 16, life: 0.3 })
        fx.ring(x, 4.4, 3.6, 'white', { thick: 9, life: 0.45 })
        label('反彈！', x, 4.9, { size: 30, ...COOL, life: 1 })
        stage.shake(0.4); stage.split(5); stage.flash(0.25, '#c8f4ff')
        break
      }
      case 'prankLand': {
        const x = e.id ? CX : -CX
        const k = PRANK[e.kind]
        fx.star(x, 3.6, 2.4, k.ramp, { n: 14, life: 0.3 })
        fx.ring(x, 3.4, 4.4, k.ramp, { squash: 0.6, thick: 9, life: 0.5 })
        fx.sparks(x, 3.6, 40, k.ramp, { speed: 14, size: 4, streak: e.kind === 'mud' ? 0 : 0.035, life: 0.7 })
        label(`${k.label}！`, x, 4.6, { size: 24, ...(e.kind === 'rush' ? VIOLET : {}), life: 1.1 })
        if (e.kind === 'mud') sides[e.id].holes.forEach((h) => { if (Math.random() < 0.5) fx.dust(h.x, h.y, 5, 1, k.ramp) })
        stage.shake(0.5)
        break
      }
      case 'king':
        king = null; intro = 1.5; dark = 1
        fx.crack(0, 3, 6, 'violet', 1.2)
        fx.pillar(0, 2.6, 7.5, 3.4, Math.PI / 2, 'violet', 0.7)
        fx.star(0, 4.4, 3.2, 'violet', { n: 18, life: 0.4 })
        stage.shake(0.8); stage.focus(0, 4.3, 1.15, 0.56)
        break
      case 'kingPop':
        king = null
        for (const s of sides) { const h = s.holes[e.hole]; fx.dust(h.x, h.y + 0.1, 8, 1.2, 'violet'); fx.glow(h.x, h.y + 0.8, 2.2, 'violet') }
        break
      case 'kingHit':
        for (const id of e.ids) {
          const h = swing(id, e.hole, 0.95)
          impact(h.x, h.y + 1.2, 1.3, 'violet')
          coins(h.x, h.y + 1.2, 6)
          label(`+${e.points}`, h.x, h.y + 2.2, { size: 22, ...VIOLET })
        }
        stage.shake(0.5); stage.split(3)
        if (e.hp === 0) { stage.flash(0.4); for (const id of e.ids) { const h = sides[id].holes[e.hole]; toss('crown-fly', h.x, h.y + 2, id ? -2 : 2, 11) } }
        king = { hole: e.hole, t: 0, ids: e.ids }
        break
      case 'kingMiss': king = { hole: e.hole, t: 0, ids: [] }; break
      case 'kingEnd':
        if (e.winner >= 0) {
          const x = e.winner ? CX : -CX
          confetti(x, 3, 60)
          toss('crown-fly', x, 4, 0, 10)
          label(`+${e.points}`, x, 4.8, { size: 30, life: 1.4 })
        }
        break
      case 'suddenPop': for (const s of sides) { const h = s.holes[e.hole]; fx.glow(h.x, h.y + 0.8, 3, 'gold', { life: 0.5 }) } break
      case 'suddenHit': swing(e.id, e.hole); impact(p.x, p.y + 1, 2, 'gold'); coins(p.x, p.y + 1, 40); stage.shake(0.8); stage.flash(0.5); stage.focus(p.x, p.y + 1.2, 0.8, 0.6); break
      case 'frenzy': stage.shake(0.4); stage.flash(0.3, '#ff9a5a'); confetti(-CX, 1, 40); confetti(CX, 1, 40); break
      case 'over': for (const id of e.winner < 0 ? [0, 1] : [e.winner]) { confetti(id ? CX : -CX, 2, 110); fx.pillar(id ? CX : -CX, 0, 9, 3, Math.PI / 2, TEAM[id], 0.9) } break
      default:
    }
  }

  // 只畫洞口以上的部分：把圖塊下緣裁到洞緣，前緣另外疊一層土
  function rise(s, p, up, name, frame) {
    const d = (1 - up) * UP
    s.frame(name, frame).at(p.x, p.y - d).show(true)
    s.u.scale.value.set(1, 1)
    const h = Math.round(s.u.origin.value.y - (d - 0.22) * stage.ppm)
    if (h < 2) { s.show(false); return }
    s.u.rect.value.w = Math.min(s.u.rect.value.w, h)
  }
  function smack(s, p, key, t) {
    const f = t < 0.09 ? 0 : t < 0.15 ? 1 : t < 0.27 ? 2 : 3
    rise(s, p, t < 0.28 ? 1 : 1 - ((t - 0.28) / 0.14) ** 2, `${key}hit`, f)
    // 被槌扁後彈回
    const q = Math.cos(t * 42) * Math.exp(-t * 13) * 0.3
    s.u.scale.value.set(1 + q, 1 - q)
    s.flash('#ffffff', t < 0.05 ? 0.85 : 0)
  }
  function drawHole(sim, s, v, i, dt) {
    const p = v.holes[i]
    const h = s.holes[i]
    const m = h.mole
    p.press += dt
    p.dirt.show(false)
    let jig = 0
    p.mole.show(false)
    p.royal.show(false)
    if (m && m.age < 0) {
      // 冒頭前的震動：土越堆越高，但看不出是什麼
      if (m.state === 'up') {
        const u = 1 + m.age / RULES.rumble
        jig = Math.sin(time * 70 + i) * 0.05
        p.dirt.frame('dirt-on', u < 0.35 ? 0 : u < 0.7 ? 1 : 2).at(p.x + jig, p.y - 0.12 + u * 0.12).show(true)
        if (Math.random() < dt * 40) fx.dot({ x: p.x + R(-0.5, 0.5), y: p.y + 0.2, vx: R(-2, 2), vy: R(2, 5), g: 18, life: 0.35, size: 3, glow: 0, ramp: ['#e0a878', '#a86a48', '#7a4838', '#4a2a30'] })
      }
    } else if (m) {
      const bare = m.type === 'helmet' && m.hp < 2 ? 'bare_' : ''
      const key = `${m.type}-${bare}`
      const f = (n) => Math.floor(time * n + m.uid * 1.7)
      p.mole.u.flip.value = m.uid % 2 ? 1 : -1
      if (m.state === 'hit') {
        smack(p.mole, p, key, m.t)
        if (m.type !== 'chick' && m.t > 0.1) stars(p, dt)
      } else {
        const up = m.state === 'hide' ? 1 - clamp(m.t / 0.14) : backOut(clamp(m.age / 0.15))
        if (m.type === 'thief') p.mole.edge(s.id ? '#ff5a4a' : '#4aa8ff', 0.55 + Math.sin(time * 16) * 0.45)
        else p.mole.edge('#000000', 0)
        const worry = m.life - m.age < 0.32 || m.state === 'hide'
        const name = m.age < 0.13 ? 'pop' : worry ? 'worry' : m.uid % 3 === 0 ? 'taunt' : 'idle'
        rise(p.mole, p, up, key + name, name === 'pop' ? 0 : f(name === 'idle' ? 6 : 9))
        p.mole.flash('#ffffff', bare && p.press < 0.06 ? 0.8 : 0)
        if (m.type === 'gold' && Math.random() < dt * 14) fx.dot({ x: p.x + R(-0.7, 0.7), y: p.y + R(0.4, 1.9), vy: 0.8, life: 0.4, size: 3, ramp: 'gold' })
      }
    }
    // 地鼠王與決勝的黃金地鼠，兩邊同時出現
    const k = sim.king
    if (k?.state === 'up' && k.hole === i) {
      const age = Math.max(0.8, 1.25 - k.show * 0.04) - k.t
      rise(p.royal, p, backOut(clamp(age / 0.12)), age < 0.1 ? 'king-pop' : 'king-taunt', age < 0.1 ? 0 : Math.floor(time * 9))
      p.royal.flash('#ffffff', 0)
    } else if (king?.hole === i && king.t < 0.42) {
      if (king.ids.includes(s.id)) { smack(p.royal, p, 'king-', king.t); if (king.t > 0.1) stars(p, dt, 0.35) }
      else if (king.t < 0.2) rise(p.royal, p, 1 - clamp((king.t - 0.03) / 0.15), 'king-worry', 0)
    }
    if (sim.sudden?.state === 'up' && sim.sudden.hole === i) rise(p.royal, p, backOut(clamp((3 - sim.sudden.t) / 0.12)), 'gold-taunt', Math.floor(time * 9))

    p.lip.at(p.x + jig, p.y)
    p.mud.show(h.mud > 0)
    if (h.mud > 0) { const g = clamp(h.mud / 0.4); p.mud.frame('mud-on', g > 0.8 ? 2 : g > 0.4 ? 1 : 0).at(p.x, p.y - 0.12).u.scale.value.set(1.15, 1.15) }

    const b = sim.bombs.find((q) => q.side === s.id && q.hole === i)
    const lit = b && b.air <= 0
    p.bomb.show(!!lit)
    p.fuse.show(!!lit)
    if (lit) {
      const left = clamp(b.fuse / b.fuseMax)
      const blink = Math.sin(time * (14 + (1 - left) * 40)) > 0.2
      const w = 1 + (1 - left) * 0.12 * (blink ? 1 : 0)
      p.bomb.frame('bomb-idle', blink ? 1 : 0).at(p.x, p.y - 0.05).u.scale.value.set(w, w)
      p.fuse.at(p.x, p.y + 0.56).set(left)
      if (Math.random() < dt * 60) fx.sparks(p.x + 0.36, p.y + 1.45, 1, 'fire', { angle: 1.2, spread: 1, speed: 4, life: 0.25, from: 0 })
    }
    p.cap.press(p.press < 0.1).show(!play.solo || !s.id)
  }
  function stars(p, dt, lift = 0) {
    p.dizzy += dt * 45
    while (p.dizzy >= 1) {
      p.dizzy -= 1
      const a = time * 11 + (Math.floor(p.dizzy + time * 45) % 3) * 2.09
      fx.dot({ x: p.x + Math.cos(a) * 0.75, y: p.y + 1.85 + lift + Math.sin(a) * 0.2, life: 0.1, size: 4, glow: 0.1, ramp: ['#ffffff', '#ffe85a', '#ffc83a', '#ff9a2a'] })
    }
  }
  function drawHammer(s, v, dt) {
    const h = v.ham
    const r = REST(s.id)
    h.t += dt
    const back = clamp((h.t - 0.13) / 0.22)
    const e = 1 - (1 - back) ** 3
    const name = `ham${s.id + 1}`
    const f = h.t < 0.02 ? 2 : h.t < 0.035 ? 1 : h.t < 0.11 ? 0 : h.t < 0.17 ? 1 : h.t < 0.26 ? 2 : 3
    const bob = Math.sin(time * 3.4 + s.id) * 0.08 * back
    const reach = clamp((h.t + 0.012) / 0.034)
    const x = (h.fx ?? h.hx) + (h.hx - (h.fx ?? h.hx)) * reach + (r.x - h.hx) * e
    const y = (h.fy ?? h.hy) + (h.hy - (h.fy ?? h.hy)) * reach + (r.y - h.hy) * e + Math.sin(back * Math.PI) * 0.8 + bob
    h.x = x
    h.y = y
    v.hammer.frame(s.stun > 0 ? `${name}-stun` : `${name}-swing`, s.stun > 0 ? 0 : f).at(x, y - (s.stun > 0 ? 0.5 : 0)).show(true)
    v.hammer.mesh.renderOrder = back < 0.6 ? 50 : 9 // 待命時退到地鼠後面，不擋洞口
    v.hammer.flash('#ffffff', h.t < 0.045 ? 0.6 : 0)
    const tier = tierOf(s.combo)
    v.hammer.edge(['#000000', '#ffd45a', '#ff7a2a', '#c06aff'][tier], tier ? 0.65 + Math.sin(time * 12) * 0.35 : 0)
    if (s.stun > 0) stars({ x: r.x, y: r.y - 0.4, dizzy: 0.99 }, dt)
    // 連擊火焰依時間發射，不受更新率影響
    v.flame += dt * tier * 26
    while (v.flame >= 1) {
      v.flame -= 1
      fx.dot({ x: x + R(-0.45, 0.45), y: y + R(0.3, 1.2), vx: R(-0.6, 0.6), vy: R(1.5, 3.5), life: R(0.25, 0.5), size: 2 + tier, ramp: FIRE[tier] })
      const ex = (s.id ? CX : -CX) + R(-3.6, 3.6)
      fx.dot({ x: ex, y: 0.6 + Math.floor(R(0, 3)) * ROW, vy: R(0.8, 2.2), life: R(0.3, 0.6), size: 1 + tier, ramp: FIRE[tier] })
    }
    v.wind = s.rush > 0 ? v.wind + dt * 50 : 0
    while (v.wind >= 1) { v.wind -= 1; fx.dot({ x: (s.id ? CX : -CX) - 4.2 + R(0, 2), y: R(0.4, 8), vx: R(18, 28), life: R(0.18, 0.32), size: 2, streak: 0.05, ramp: 'violet' }) }
  }
  function drawChain(sim) {
    let n = 0
    for (const s of sim.sides) s.holes.forEach((h, i) => {
      const m = h.mole
      if (m?.type !== 'twin' || m.state !== 'up' || m.age < 0.05 || !m.pair) return
      const j = s.holes.findIndex((o) => o.mole?.uid === m.pair)
      const o = s.holes[j]?.mole
      if (j < i || o?.state !== 'up' || o.age < 0.05) return
      const a = holePos(s.id, i)
      const b = holePos(s.id, j)
      const k = Math.min(11, Math.max(4, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / 0.42)))
      for (let q = 1; q < k && n < chain.length; q += 1) {
        const t = q / k
        chain[n++].frame('link-on').at(a.x + (b.x - a.x) * t, a.y + 0.62 + (b.y - a.y) * t - Math.sin(t * Math.PI) * 0.3 + Math.sin(time * 9 + q) * 0.04).show(true)
      }
    })
    for (; n < chain.length; n += 1) chain[n].show(false)
  }
  // 領先的一方，槌子上方有小皇冠
  function drawCrown(sim, dt) {
    const [a, b] = sim.sides
    const now = sim.phase === 'ready' || a.score === b.score ? -1 : a.score > b.score ? 0 : 1
    if (now !== lead) {
      lead = now
      crownPop = 0
      if (now >= 0 && sim.time > 3) { const x = REST(now).x * 2.4; const y = REST(now).y + 2.4; fx.star(x, y, 1, 'gold'); fx.ring(x, y, 1.2, 'gold') }
    }
    crownPop += dt
    crown.show(lead >= 0)
    if (lead < 0) return
    const h = sides[lead].ham
    crown.show(h.t > 0.3)
    crown.frame('mini-on').at((h.x ?? 0) + (lead ? 0.72 : -0.72), (h.y ?? 0) + 2.15 + Math.max(0, 1 - crownPop * 4) * 1.5 + Math.sin(time * 3.4 + lead) * 0.08)
  }
  function drawFlying(sim, dt) {
    let n = 0
    // 小偷在地底鑽行，地面隆起一路移到對面
    for (const q of sim.thieves) {
      if (n >= flying.length) break
      const z = holePos(q.to, q.hole)
      const t = clamp(q.t / RULES.thiefFlight)
      const x0 = q.from ? 1 : -1
      const x = x0 * 5 + (z.x - x0 * 5) * t
      const y = z.y - 0.1 + Math.abs(Math.sin(t * 24)) * 0.12
      const s = flying[n++]
      s.frame('dirt-on', 1 + (Math.floor(time * 16) % 2)).at(x, y).show(true)
      s.u.rot.value = 0
      s.u.scale.value.set(1, 1)
      s.edge(q.from ? '#4aa8ff' : '#ff5a4a', 0.9)
      if (Math.random() < dt * 45) { fx.puff(x, y + 0.1, 0.22, 'dust', { life: 0.35 }); fx.sparks(x, y + 0.2, 1, TEAM[q.from], { angle: Math.PI / 2, spread: 1, speed: 5, life: 0.35 }) }
      if (dt && Math.random() < dt * 9) fx.ring(z.x, z.y + 0.1, 1.5, TEAM[q.from], { squash: 0.4, thick: 4, life: 0.3 })
    }
    for (const b of sim.bombs) {
      if (b.air <= 0 || n >= flying.length) continue
      const a = holePos(b.from, b.fromHole)
      const z = holePos(b.side, b.hole)
      const t = 1 - b.air / b.flight
      const x = a.x + (z.x - a.x) * t
      const y = a.y + (z.y - a.y) * t + Math.sin(t * Math.PI) * 2.8
      const s = flying[n++]
      s.edge('#000000', 0)
      s.frame('bomb-idle', b.rally > 2 || t > 0.6 ? 1 : 0).at(x, y).show(true)
      s.u.rot.value = 0
      s.u.scale.value.set(1.15, 1.15)
      if (dt) { fx.dot({ x: x + R(-0.2, 0.2), y: y + 0.6 + R(-0.2, 0.2), life: 0.35, size: 6, ramp: b.rally > 2 ? 'fire' : 'dust' }); fx.sparks(x, y + 0.6, 1, 'fire', { speed: 4, life: 0.3 }) }
    }
    for (const p of sim.pranks) {
      if (n >= flying.length) continue
      const t = clamp(p.t / RULES.prankFlight)
      const x = (p.to ? -1 : 1) * CX * (1 - 2 * t)
      const y = 3 + Math.sin(t * Math.PI) * 3
      const s = flying[n++]
      s.edge('#000000', 0)
      s.frame(PRANK[p.kind].name).at(x, y).show(true)
      s.u.rot.value = 0
      const k = 1.3 + Math.sin(time * 26) * 0.08
      s.u.scale.value.set(k, k)
      if (dt) { fx.sparks(x, y + 0.7, 2, PRANK[p.kind].ramp, { speed: 5, life: 0.4, size: 4, streak: 0 }); fx.gather(x, y + 0.7, PRANK[p.kind].ramp, 1.2) }
    }
    for (; n < flying.length; n += 1) flying[n].show(false)
    for (const o of loose) {
      if (o.life <= 0) continue
      o.life -= dt
      o.vy -= 22 * dt
      o.x += o.vx * dt
      o.y += o.vy * dt
      o.rot += o.spin * dt
      o.s.at(o.x, o.y).show(o.life > 0).u.rot.value = o.rot
    }
  }

  function frame(sim, dt, _alpha, real = dt) {
    time += dt
    if (king) king.t += dt
    intro = Math.max(0, intro - dt)
    warm += ((sim.frenzy ? 1 : 0) - warm) * (1 - Math.exp(-dt * 3))
    dark = Math.max(sim.king ? 0.45 : 0, dark - dt * 1.4)
    const pulse = calm ? 0 : Math.sin(time * 7) * 0.05 * warm
    const k = 1 - dark * 0.45
    field.u.mul.value.set((0.86 + warm * 0.16 + pulse) * k, (0.82 - warm * 0.16) * k, (0.95 - warm * 0.27) * k)
    for (const v of sides) for (const h of v.holes) { h.lip.u.mul.value.copy(field.u.mul.value); h.mud.u.mul.value.set(0.82, 0.62, 0.5) }
    sky.u.mul.value.set((0.8 + warm * 0.3) * k, (0.75 - warm * 0.2) * k, (0.9 - warm * 0.3) * k)

    for (const s of sim.sides) {
      const v = sides[s.id]
      for (let i = 0; i < 9; i += 1) drawHole(sim, s, v, i, dt)
      drawHammer(s, v, dt)
    }
    drawFlying(sim, dt)
    drawChain(sim)
    drawCrown(sim, dt)

    // 地鼠王登場：鏡頭推到中央階梯，從土裡鑽出來再躲回去
    kingBig.show(false)
    kingLip.show(intro > 0.1)
    if (intro > 0.1) {
      const t = 1.5 - intro
      const up = backOut(clamp(t / 0.3))
      const leave = clamp((t - 1.2) / 0.18)
      rise(kingBig, { x: 0, y: 3.2 }, up * (1 - leave), t < 0.25 ? 'king-pop' : 'king-taunt', t < 0.25 ? 0 : Math.floor(time * 9))
      if (Math.random() < dt * 60) fx.dot({ x: R(-1.6, 1.6), y: 2.6, vy: R(3, 8), life: 0.6, size: 3, ramp: 'violet' })
    }
    // 花園裡的螢火蟲
    fly += dt * (6 + warm * 26)
    while (fly >= 1) { fly -= 1; fx.dot({ x: R(-9.5, 9.5), y: R(0, 9), vx: R(-0.4, 0.4), vy: R(0.2, 0.7 + warm * 2), sway: 3, life: R(1.2, 2.6), size: 2, ramp: warm > 0.5 ? 'fire' : fx.pick(['gold', 'leaf', 'ice']) }) }
    fx.update(dt)
    stage.render(dt, real)
  }

  return {
    stage, event, frame, ready: stage.loaded(),
    reset() {
      lead = -1; king = null; intro = 0; warm = 0; dark = 0
      sides.forEach((s) => { s.ham.t = 9; s.holes.forEach((h) => { h.press = 9 }) })
      loose.forEach((o) => { o.life = 0; o.s.show(false) })
    },
    // 兩邊的洞口都要看得到：畫面偏窄時拉遠，過窄時上下留黑
    resize(w, h, ratio) {
      const aspect = Math.max(w / h, 1.2)
      stage.resize(w, Math.min(h, w / aspect), ratio)
      const view = Math.min(590, Math.max(428, 708 / aspect))
      const y = Math.min(view, 1020 / aspect) / 2 / stage.ppm - 0.35
      stage.look(0, y, view)
      Object.assign(stage.cam, { x: 0, y, view })
    },
    // 觸控或滑鼠點洞口也能玩，平板上可以兩人同時點
    pick(clientX, clientY) {
      const r = canvas.getBoundingClientRect()
      const s = Math.min(r.width / stage.vw, r.height / stage.vh) * stage.ppm
      const x = stage.x + (clientX - r.left - r.width / 2) / s
      const y = stage.y - (clientY - r.top - r.height / 2) / s
      let best = null
      for (const v of sides) v.holes.forEach((p, hole) => {
        const d = Math.hypot((x - p.x) / 1.22, (y - p.y - 0.75) / 1.4)
        if (d < 1 && (!best || d < best.d)) best = { id: v.id, hole, d }
      })
      return best
    },
    dispose: stage.dispose
  }
}
