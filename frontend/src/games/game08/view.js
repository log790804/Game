// 把模擬狀態畫成像素畫面，並把事件轉成特效、鏡頭與光源。
import { isTouch } from '@/shared/touch/device'
import { createPixelFx } from '@/shared/pixel/fx'
import { createSpriteKit } from '@/shared/pixel/sprite'
import { createPixelStage } from '@/shared/pixel/stage'
import { assetUrl } from '@/utils/assetUrl'
import { createCatcher, RAMP, RIM_M, TEAM, X, Y } from './render/catcher'
import itemData from './render/items.json'
import p1 from './render/p1.json'
import p2 from './render/p2.json'
import { CENTER, createWorld, JAR, SIGN_Y, STALL } from './render/world'
import { GROUND, PLATFORMS } from './sim'

const art = (n) => assetUrl(`/assets/G08/pixel/${n}.png`)
const TAU = Math.PI * 2
const VIEW = 450
// 果汁顏色：亮、主色、暗
const JUICE = {
  apple: ['#ffd8c0', '#ff5a4a', '#d81e34', '#7a1238'],
  orange: ['#fff0b8', '#ffb03a', '#f07a1a', '#9a3a1e'],
  grape: ['#f4d8ff', '#c070ff', '#8a38d8', '#42208a'],
  cherry: ['#ffd0dc', '#ff4a7a', '#c81448', '#640e3e'],
  peach: ['#fff0dc', '#ffb090', '#ff7a7a', '#a83a5c'],
  golden: ['#fffbe0', '#ffe27a', '#ffb02a', '#c8641e'],
  magnet: ['#fbeaff', '#d9a0ff', '#9a5cff', '#4a2a9a'],
  freeze: ['#f4feff', '#8fe9ff', '#3a8cff', '#2a3fc4'],
  shield: ['#fffbe0', '#ffe27a', '#ffb02a', '#c8641e']
}
const RIND = ['#e8f8a0', '#8fd060', '#3f9a4c', '#1c5a40']
const GOLD = { top: '#fff6c0', bottom: '#ffb02a' }
const RED = { top: '#ffd0b0', bottom: '#ff4a3a' }
const TINT = [{ top: '#ffd8c0', bottom: '#ff5a5a' }, { top: '#dcf6ff', bottom: '#4aa8ff' }]

export function createView(THREE, canvas, { calm = false } = {}) {
  const stage = createPixelStage(THREE, canvas, { calm, minView: 300, maxView: 590, bloom: 0.36 })
  Object.assign(stage.cam, { x: 0, y: CENTER, view: VIEW })
  const kit = createSpriteKit(stage)
  const fx = createPixelFx(stage)
  const { R, pick } = fx
  const items = { ...itemData, map: stage.texture(art('items')), normal: null }
  const world = createWorld(kit, stage, fx, art, items)
  const catchers = [p1, p2].map((data, i) => createCatcher(kit, stage, { items, body: kit.sheet(art(`p${i + 1}`), data) }, art, i))

  const many = (n, make) => Array.from({ length: n }, () => make().show(false))
  const shadows = many(40, () => kit.image(art('shadow'), 48, 10, { z: 8 }))
  const reds = many(6, () => kit.image(art('ringred'), 60, 14, { z: 8.1 }))
  const golds = many(5, () => kit.image(art('ringgold'), 60, 14, { z: 8.1 }))
  const marks = [1, 2].map((i) => kit.image(art(`mark${i}`), 60, 14, { z: 8.2 }))
  const stains = many(14, () => kit.image(art('shadow'), 48, 10, { z: 7.9 })).map((s) => Object.assign(s, { life: 0 }))
  let stainI = 0
  const melons = [0, 1, 2, 3].map((k) => kit.image(art(`melon${k}`), 112, 120, { z: 9, normal: true }).show(false))
  const chute = kit.image(art('chute'), 150, 136, { z: 8.9, normal: true }).show(false)
  let melonSq = 0
  let melonV = 0

  const free = []
  const live = new Map()
  const grab = () => free.pop() ?? kit.sprite(items, { z: 12 })
  const drop = (s) => { s.show(false).flash('#ffffff', 0).edge('#ffffff', 0); s.u.alpha.value = 1; free.push(s) }
  const flyers = []
  let time = 0
  let aspect = 16 / 9
  let focus = null

  const word = (text, color, x, y, size = 16, o = {}) => fx.text(text, x, y, { size, ...color, life: 0.85, ...o })
  function juicy(x, y, type, n = 12, power = 1, ground = 0.02) {
    const ramp = JUICE[type] ?? 'white'
    for (let i = 0; i < n; i += 1) {
      const a = R(0.2, Math.PI - 0.2)
      const v = R(2, 7.5) * power
      fx.dot({ x: x + R(-0.12, 0.12), y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 19, drag: 0.8, size: pick([2, 2, 3, 4]), life: R(0.3, 0.7), ramp, glow: 0.05, ground: y > ground ? ground : null })
    }
    if (n > 5) fx.puff(x, y, 0.16 + 0.12 * power, ramp, { life: 0.22, vy: 0.3 })
  }
  // 命中：爆閃、火花、衝擊圈與光源一起出現
  function impact(x, y, k, ramp, angle = Math.PI / 2, spread = Math.PI) {
    fx.star(x, y, 0.55 + k * 1.1, ramp, { life: 0.2 })
    fx.ring(x, y, 0.8 + k * 1.6, 'white', { life: 0.28, thick: 3 })
    fx.sparks(x, y, Math.round(10 + k * 16), ramp, { angle, spread, speed: 9 + k * 8 })
    fx.glow(x, y, 1 + k * 1.4, ramp, { life: 0.22, light: 1.2 })
    stage.shake(0.18 + k * 0.5)
  }
  function shatter(x, y, ramp, n = 16) {
    for (let i = 0; i < n; i += 1) fx.dot({ x: x + R(-0.4, 0.4), y: y + R(-0.6, 0.6), vx: R(-6, 6), vy: R(-1, 7), g: 16, drag: 1.2, size: pick([2, 3, 4]), life: R(0.35, 0.7), ramp, glow: 0.4, ground: 0.02 })
  }

  function event(e, sim) {
    const x = X(e.x ?? 0)
    const y = Y(e.y ?? 0)
    const who = catchers[e.id]
    switch (e.type) {
      case 'drop':
        for (let i = 0; i < 4; i += 1) fx.dot({ x: x + R(-0.3, 0.3), y: y + 0.4, vx: R(-0.9, 0.9), vy: R(-0.4, 0.8), g: 2.2, drag: 1.3, sway: 6, size: 2, life: R(0.8, 1.5), ramp: 'leaf', glow: 0 })
        break
      case 'jump': who.bump(-0.5); fx.dust(x, y, 4, 0.6); break
      case 'land': who.land(e.v); fx.dust(x, y, 3 + Math.round(e.v / 260), 0.4 + e.v / 2200); break
      case 'dash':
        fx.dust(x - e.dir * 0.3, y, 8, 1)
        fx.ring(x - e.dir * 0.3, y + 0.9, 1, RAMP[e.id], { life: 0.25, thick: 3 })
        fx.sparks(x, y + 0.8, 9, 'white', { angle: e.dir > 0 ? Math.PI : 0, spread: 0.35, speed: 12, g: 0, streak: 0.06, size: 1 })
        break
      case 'skid':
        fx.dust(x + e.dir * 0.3, y, 6, 0.7)
        fx.sparks(x + e.dir * 0.3, y + 0.05, 5, 'dust', { angle: e.dir > 0 ? 0.4 : Math.PI - 0.4, spread: 0.3, speed: 6 })
        break
      case 'brace':
        who.bump(0.6)
        fx.ring(x, y + 0.9, 1.1, RAMP[e.id], { life: 0.2, thick: 3 })
        fx.dust(x, y, 3, 0.5)
        break
      case 'guard': {
        const by = catchers[e.by]
        by.hurt(-e.dir, 0.8)
        fx.star(x, y, 1.5, 'white', { n: 8, life: 0.24 })
        fx.ring(x, y, 2.4, RAMP[e.id], { life: 0.35, thick: 6 })
        fx.glow(x, y, 2.4, RAMP[e.id], { life: 0.3, light: 1.4 })
        fx.sparks(x, y, 26, 'gold', { angle: e.dir > 0 ? Math.PI - 0.5 : 0.5, spread: 0.7, speed: 15 })
        stage.shake(0.55)
        stage.split(3)
        word('擋下！', TINT[e.id], x + e.dir * 0.8, y + 1.7, 22)
        break
      }
      case 'order': world.ringSign(1); break
      case 'orderStep': {
        const px = e.id ? 0.68 : -0.68
        world.ringSign(e.id ? -0.7 : 0.7)
        fx.star(px, SIGN_Y + 0.66 - e.n * 0.3, 0.45, RAMP[e.id], { life: 0.2 })
        fx.sparks(px, SIGN_Y + 0.66 - e.n * 0.3, 8, RAMP[e.id], { speed: 5 })
        break
      }
      case 'orderDone': {
        fx.star(0, SIGN_Y + 0.2, 1.6, 'gold')
        fx.ring(0, SIGN_Y + 0.2, 2.8, RAMP[e.id], { life: 0.45, thick: 7 })
        fx.glow(0, SIGN_Y + 0.2, 2.8, 'gold', { life: 0.45 })
        for (let i = 0; i < 26; i += 1) fx.dot({ x: 0, y: SIGN_Y, vx: R(-6, 6), vy: R(1, 7), g: 15, drag: 0.8, size: pick([2, 3, 4]), life: R(0.6, 1.1), ramp: pick(['gold', RAMP[e.id]]), glow: 0.2, ground: 0.02 })
        // 獎金從木牌一路閃到自己的攤位
        fx.bolt(0, SIGN_Y, STALL[e.id], JAR.mouth, e.id ? '#8fe9ff' : '#ffc07a', { w: 3, life: 0.24 })
        world.splash(e.id, 3)
        word(`點單 +${e.bonus}`, GOLD, e.id ? 1.8 : -1.8, SIGN_Y - 1.3, 26, { life: 1.2, vy: 1.6 })
        stage.shake(0.25)
        break
      }
      case 'catch': {
        const gold = e.fruit === 'golden'
        who.bump(gold ? 1.8 : 1)
        juicy(x, y + 0.1, e.fruit, gold ? 12 : 5, 0.7)
        fx.ring(x, y, gold ? 1.5 : 0.75, gold ? 'gold' : RAMP[e.id], { life: 0.24, thick: 3, squash: 0.5 })
        if (gold) {
          fx.star(x, y + 0.2, 1, 'gold')
          fx.glow(x, y, 1.8, 'gold', { life: 0.35 })
          word('黃金果', GOLD, x, y + 1.1, 18)
        }
        if (e.tier) {
          word(`分數 ×${e.tier}`, e.tier > 2 ? RED : GOLD, x, y + 1.3, e.tier > 2 ? 22 : 18)
          fx.ring(x, y - 0.7, 2.2, 'gold', { life: 0.4, thick: 5 })
          fx.glow(x, y - 0.4, 2, 'gold', { life: 0.35, power: 0.6 })
        } else if (e.full) word('滿了！', RED, x, y + 1.5, 20)
        break
      }
      case 'power': {
        const ramp = JUICE[e.power]
        who.bump(1.4)
        fx.star(x, y, 0.9, ramp)
        fx.ring(x, y - 0.8, 2.2, ramp, { life: 0.45, thick: 5 })
        fx.glow(x, y - 0.4, 2.2, ramp, { life: 0.4 })
        word({ magnet: '磁鐵', freeze: '冰凍對手', shield: '護盾' }[e.power], { top: ramp[0], bottom: ramp[1] }, x, y + 1.2, 18)
        if (e.power === 'freeze') {
          const f = sim.cats[1 - e.id]
          const fxX = X(f.x)
          const fxY = Y(f.y) + 0.9
          fx.bolt(x, y, fxX, fxY, '#8fe9ff', { w: 3, life: 0.22 })
          shatter(fxX, fxY, 'ice', 20)
          fx.ring(fxX, fxY, 2, 'ice', { life: 0.4, thick: 5 })
          fx.glow(fxX, fxY, 2.2, 'ice', { life: 0.4 })
        }
        break
      }
      case 'bounce': juicy(x, y + 0.08, e.fruit, 4, 0.5); fx.dust(x, y, 2, 0.4); break
      case 'splat':
        juicy(x, y + 0.08, e.fruit, e.hit ? 22 : 12, e.hit ? 1.3 : 0.8)
        if (e.hit) fx.star(x, y, 0.8, JUICE[e.fruit])
        else if (!e.wall && !e.power) {
          const s = stains[stainI]
          stainI = (stainI + 1) % stains.length
          s.life = 3
          s.at(x, -0.02).flash(JUICE[e.fruit][3], 1).show(true)
        }
        break
      case 'hurt': {
        const k = e.how === 'boom' ? 0.8 : e.how === 'dash' ? 0.7 : 0.3
        who.hurt(Math.sign(e.dir) || 1, k)
        impact(x, y, k, e.by >= 0 ? RAMP[1 - e.id] : 'fire', e.dir < 0 ? Math.PI - 0.4 : 0.4, 1)
        if (k > 0.6) stage.split(3)
        if (e.lost) word(`掉 ${e.lost} 顆`, RED, x, y + 1.7, 18)
        break
      }
      case 'clash':
        impact(x, y, 1, 'gold')
        stage.split(3)
        word('互撞！', GOLD, x, y + 1.1, 22)
        break
      case 'stomp':
        impact(x, y, 0.35, RAMP[e.id])
        fx.dust(x, y, 6, 0.8)
        if (e.n) word(`偷走 ${e.n} 顆`, TINT[e.id], x, y + 1.2, 18)
        break
      case 'block':
        shatter(x, y, 'gold', 24)
        fx.ring(x, y, 2.1, 'gold', { life: 0.4, thick: 5 })
        fx.glow(x, y, 2, 'gold', { life: 0.3 })
        word('擋住了！', GOLD, x, y + 1.6, 18)
        break
      case 'throw': {
        const a = sim.cats[e.id].face > 0 ? 0 : Math.PI
        fx.sparks(x, y - 0.3, 7, 'white', { angle: a, spread: 0.3, speed: 10, g: 0, streak: 0.05, size: 1 })
        break
      }
      case 'gotBomb':
        who.bump(1.6)
        fx.glow(x, y + 0.4, 1.6, 'fire', { life: 0.3 })
        word(e.passes ? '接住！丟回去！' : '快丟出去！', RED, x, y + 1.9, 18)
        break
      case 'throwBomb': word('接好！', TINT[e.id], x, y + 0.9, 18); fx.ring(x, y, 0.9, 'fire', { life: 0.2 }); break
      case 'bombLand': fx.dust(x, y - 0.35, 5, 0.6); break
      case 'boom':
        impact(x, y, 1.5, 'fire')
        fx.ring(x, y, 3.2, 'fire', { life: 0.45, thick: 8 })
        fx.glow(x, y, 4, 'fire', { life: 0.5, light: 1.6 })
        for (let i = 0; i < 14; i += 1) { const a = R(0, TAU); const d = R(0.2, 1.5); fx.puff(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8, R(0.25, 0.6), i % 3 ? 'fire' : 'dust', { vx: Math.cos(a) * 2.4, vy: Math.sin(a) * 2 + 0.8, life: R(0.3, 0.65), delay: d * 0.05 }) }
        if (y < 2) fx.crack(x, 0.02, 4, 'fire', 0.9)
        word('砰！', RED, x, y + 1.3, 32)
        stage.shake(0.6)
        stage.split(5)
        stage.flash(0.35, '#ffd8a0')
        break
      case 'melonLand':
        fx.dust(x, y, 18, 1.6)
        fx.crack(x, 0.02, 5, RIND, 0.8)
        fx.ring(x, 0.1, 3, 'white', { life: 0.35, thick: 5, squash: 0.3 })
        melonV -= 9
        stage.shake(0.65)
        break
      case 'melonHit':
        impact(x, y, 0.4, RIND)
        juicy(x, y, 'cherry', 12, 1.1)
        melonV += 7
        break
      case 'melonBurst':
        impact(x, y, 1.6, JUICE.apple)
        fx.glow(x, y, 4, JUICE.apple, { life: 0.5 })
        fx.ring(x, y, 3.6, JUICE.cherry, { life: 0.5, thick: 9 })
        juicy(x, y, 'apple', 50, 1.7)
        shatter(x, y, RIND, 34)
        for (let i = 0; i < 9; i += 1) fx.puff(x + R(-1, 1), y + R(-0.8, 0.8), R(0.3, 0.6), JUICE.apple, { vx: R(-2, 2), vy: R(0, 2), life: R(0.3, 0.6) })
        word('大爆汁！', RED, x, y + 1.5, 32)
        stage.shake(0.6)
        stage.split(4)
        break
      case 'bank': flyers.push({ s: grab(), type: e.fruit, id: e.id, t: 0, x, y: y + 0.3 }); break
      case 'banked': {
        const sx = STALL[e.id]
        const inner = sx + (e.id ? -1.3 : 1.3)
        word(`+${e.sum}`, e.mult > 1 ? GOLD : TINT[e.id], inner, 4.1, e.mult > 1 ? 28 : 20, { life: 1.1, vy: 2.4 })
        if (e.mult > 1) {
          word(`${e.mult > 2 ? '大豐收' : '豐收'} ×${e.mult}`, e.mult > 2 ? RED : GOLD, inner + (e.id ? -0.5 : 0.5), 5.3, e.mult > 2 ? 24 : 18, { life: 1.2, vy: 2.2 })
          fx.ring(sx, 3.3, 1.2 + e.mult * 0.6, 'gold', { life: 0.45, thick: 6 })
          fx.glow(sx, 3.3, e.mult + 0.6, 'gold', { life: 0.5 })
          for (let i = 0; i < e.mult * 12; i += 1) fx.dot({ x: sx, y: 4.2, vx: R(-5, 5), vy: R(4, 11), g: 17, drag: 0.6, size: pick([2, 3, 4]), life: R(0.7, 1.2), ramp: pick(['gold', RAMP[e.id], 'white']), glow: 0.2, ground: 0.02 })
          stage.shake(0.14 * e.mult)
        }
        break
      }
      case 'sudden': focus = null; stage.flash(0.3, '#ffe27a'); break
      case 'final':
        impact(x, y, 1.6, 'gold')
        fx.glow(x, y, 5, 'gold', { life: 0.8 })
        stage.focus(x, y - 0.6, 0.9, 0.62)
        stage.flash(0.5, '#fff0b0')
        break
      case 'over':
        if (e.winner >= 0) {
          const c = sim.cats[e.winner]
          focus = [X(c.x), Y(c.y) + 1.9]
          fx.ring(X(c.x), Y(c.y) + 1, 3, 'gold', { life: 0.6, thick: 6 })
        }
        break
      default:
    }
  }

  function objects(sim, dt, alpha) {
    const seen = new Set()
    let si = 0
    let ri = 0
    let gi = 0
    for (const it of sim.items) {
      let s = live.get(it.id)
      if (!s) live.set(it.id, s = grab().show(true))
      seen.add(it.id)
      let x = X(it.px + (it.x - it.px) * alpha)
      let y = Y(it.py + (it.y - it.py) * alpha)
      s.mesh.renderOrder = it.kind === 'shot' || it.avoid >= 0 || it.kind === 'bomb' ? 27 : 12
      let name = it.type
      let turn = Math.round((it.rot / TAU) * 8)
      if (it.hang > 0) {
        // 掉落前先在枝頭長大並抖動，讓玩家有時間判讀
        const u = 1 - it.hang / 0.6
        if (u < 0.3 && items.anims[`${it.type}s`]) name = `${it.type}s`
        x += Math.sign(Math.sin(time * 44)) * (u > 0.35 ? 1 : 0) / stage.ppm
        turn = 0
      }
      if (it.kind === 'power') { turn = 0; y += Math.sin(time * 6 + it.id) * 0.06 }
      s.frame(name, turn).at(x, y)
      s.flash('#ffffff', 0)
      // 點單指定的水果會帶亮邊，一眼就能認出來
      const wanted = sim.order?.type === it.type && it.kind === 'fruit'
      s.edge('#fff0a0', wanted && Math.sin(time * 8) > -0.2 ? 1 : 0)
      const glowing = it.type === 'golden' || it.kind === 'power'
      if (glowing) {
        const ramp = JUICE[it.type]
        stage.light(x, y, ramp[1], 2.4, 0.5)
        if (dt && Math.random() < dt * 22) fx.dot({ x: x + R(-0.45, 0.45), y: y + R(-0.4, 0.4), vy: R(0.2, 0.9), size: pick([1, 2]), life: 0.4, ramp, glow: 0.6 })
      }
      if (it.kind === 'bomb') {
        const beat = Math.sin(time * (it.rest ? 40 : 18)) > 0
        s.flash(it.rest ? '#ff3a24' : '#ffb03a', beat ? (it.rest ? 0.8 : 0.22) : 0)
        stage.light(x, y, '#ff7a2a', 2.6, beat ? 0.8 : 0.3)
        if (dt && Math.random() < dt * 60) fx.dot({ x, y: y + 0.42, vx: R(-1.4, 1.4), vy: R(0.6, 3), g: 5, size: 2, life: 0.3, ramp: 'fire', glow: 0.6 })
      }
      const fast = it.kind === 'shot' || (it.kind === 'bomb' && it.owner >= 0 && !it.rest)
      if (fast && dt) for (let i = 0; i < 2; i += 1) fx.dot({ x: x + R(-0.15, 0.15), y: y + R(-0.2, 0.2), vx: it.vx / 400, size: pick([3, 4, 5]), life: 0.2, ramp: JUICE[it.type] ?? 'fire', glow: 0.3 })
      // 地面落點：影子越大代表越接近；炸彈是紅圈，黃金果是金圈
      const near = Math.max(0.3, 1 - (GROUND - it.y) / 620)
      if (si < shadows.length) shadows[si++].at(x, -0.03).show(true).u.scale.value.setScalar(0.35 + near * 0.5)
      const blast = it.rest ? 1.9 + Math.sin(time * 26) * 0.12 : 0.75 + Math.sin(time * 14) * 0.06
      if (it.kind === 'bomb' && ri < reds.length) reds[ri++].at(x, -0.03).show(true).u.scale.value.setScalar(blast)
      else if (it.type === 'golden' && gi < golds.length) golds[gi++].at(x, -0.03).show(true).u.scale.value.setScalar(0.75 + Math.sin(time * 14) * 0.06)
    }
    for (; si < shadows.length; si += 1) shadows[si].show(false)
    for (; ri < reds.length; ri += 1) reds[ri].show(false)
    for (; gi < golds.length; gi += 1) golds[gi].show(false)
    for (const [id, s] of live) if (!seen.has(id)) { live.delete(id); drop(s) }
  }

  function aura(c, i, dt) {
    const { x, y, top, fuse } = catchers[i].st
    let floor = 0
    for (const p of PLATFORMS) if (Math.abs(c.x - p.x) < p.w / 2 && c.y <= p.y + 2) floor = Y(p.y)
    marks[i].at(x, floor - 0.03).u.scale.value.setScalar(Math.max(0.5, 1 - (y - floor) * 0.18))
    if (!dt) return
    const chance = (n) => Math.random() < dt * n
    if (c.dash > 0 && chance(90)) fx.dot({ x: x - c.face * 0.5, y: y + R(0.2, 1.7), vx: -c.face * R(2, 6), size: 1, streak: 0.12, life: 0.2, ramp: RAMP[i] })
    if (c.ground && Math.abs(c.vx) > 300 && chance(9)) fx.puff(x - c.face * 0.3, y + 0.08, R(0.08, 0.14), 'dust', { vx: -c.face, life: 0.3 })
    if (c.magnet > 0 && chance(40)) fx.gather(x, y + RIM_M, 'violet', 2, 1)
    if (c.frozen > 0 && chance(14)) fx.dot({ x: x + R(-0.5, 0.5), y: y + R(0.2, 1.8), vy: -0.6, size: pick([1, 2]), life: 0.6, ramp: 'ice' })
    if (c.shield) stage.light(x, y + 1.1, '#ffd45a', 2.2, 0.35)
    if (c.basket.length >= 10 && chance(12)) fx.dot({ x: x + R(-0.7, 0.7), y: y + RIM_M + R(0, 1), vy: 0.6, size: 2, life: 0.45, ramp: 'gold', glow: 0.5 })
    if (fuse && chance(70)) fx.dot({ x: fuse[0], y: fuse[1], vx: R(-1.6, 1.6), vy: R(0.5, 3.4), g: 7, size: 2, life: 0.32, ramp: 'fire', glow: 0.6 })
    if (c.stun > 0) for (let k = 0; k < 3; k += 1) { const a = time * 9 + k * 2.094; fx.dot({ x: x + Math.cos(a) * 0.75, y: y + top + 0.35 + Math.sin(a) * 0.16, size: 3, life: 0.07, ramp: 'gold', glow: 0.2 }) }
  }

  return {
    ready: stage.loaded(),
    event,
    reset() {
      focus = null
      flyers.splice(0).forEach((f) => drop(f.s))
      stains.forEach((s) => { s.life = 0; s.show(false) })
      catchers.forEach((c) => c.reset())
      world.reset()
    },
    frame(sim, dt, alpha, real) {
      time += dt
      objects(sim, dt, alpha)
      sim.cats.forEach((c, i) => {
        const over = sim.phase === 'over' && sim.winner >= 0
        catchers[i].update(c, dt, alpha, { win: over && sim.winner === i, lose: over && sim.winner !== i })
        aura(c, i, dt)
      })
      world.update(sim, dt)
      for (let i = flyers.length - 1; i >= 0; i -= 1) {
        const f = flyers[i]
        f.t = Math.min(1, f.t + dt / 0.32)
        const tx = STALL[f.id]
        f.s.mesh.renderOrder = 30
        f.s.show(true).frame(`${f.type}s`, Math.floor(f.t * 10)).at(f.x + (tx - f.x) * f.t, f.y + (JAR.mouth - f.y) * f.t + Math.sin(f.t * Math.PI) * 1.1)
        if (f.t < 1) continue
        flyers.splice(i, 1)
        drop(f.s)
        juicy(tx, JAR.mouth + 0.1, f.type, 6, 0.7)
        world.splash(f.id)
      }
      for (const s of stains) {
        if (s.life <= 0) continue
        s.life -= dt
        s.u.scale.value.set(Math.min(0.62, 0.3 + (3 - s.life) * 4), 0.6)
        s.u.alpha.value = Math.min(1, s.life)
        if (s.life <= 0) s.show(false)
      }

      const m = sim.melon
      const stageOf = !m ? -1 : m.hp > 5 ? 0 : m.hp > 3 ? 1 : m.hp > 1 ? 2 : 3
      const h = Math.min(dt, 1 / 60)
      melonV += (-melonSq * 260 - melonV * 9) * h
      melonSq = Math.max(-0.22, Math.min(0.22, melonSq + melonV * h))
      melons.forEach((s, k) => s.show(k === stageOf))
      chute.show(!!m && !m.landed)
      if (m) {
        const s = melons[stageOf]
        const x = X(m.x) + (m.landed ? (Math.sin(time * 60) * Math.max(0, 0.22 - m.hitT)) * 0.5 : Math.sin(time * 1.8) * 0.1)
        const y = Y(m.py + (m.y - m.py) * alpha) + m.r / 64
        s.at(x, y + 0.15 + melonSq).flash('#ffffff', m.hitT < 0.05 ? 0.8 : 0)
        s.u.scale.value.set(1 - melonSq, 1 + melonSq)
        chute.at(x, y + 2.5)
        if (m.landed && si0(shadows)) si0(shadows).at(x, -0.03).show(true).u.scale.value.setScalar(2)
      }

      if (sim.phase === 'over' && sim.winner >= 0 && dt && Math.random() < dt * 40) fx.dot({ x: R(-10, 10), y: 8.6, vx: R(-1, 1), vy: -1.5, g: 1, drag: 0.4, sway: 6, size: pick([2, 3, 3]), life: 4, ramp: pick(['gold', RAMP[sim.winner], ['#ffffff', TEAM[sim.winner], TEAM[sim.winner], TEAM[sim.winner]]]), glow: 0 })
      fx.update(dt)
      // 固定拍到整個場地；寬螢幕以不超出背景為準
      const wide = aspect > 2.06 ? 930 / aspect : Math.max(VIEW, 800 / aspect)
      if (sim.phase === 'over' && focus) stage.look(focus[0] * 0.72, focus[1] + 0.6, 310, 3)
      else stage.look(0, CENTER - (isTouch ? 0.5 : 0), wide, 6) // 手機把地面往上抬一點，少被按鍵蓋住
      stage.render(dt, real)
    },
    resize(w, h, ratio) {
      aspect = w / h
      stage.resize(w, h, ratio)
    },
    dispose: stage.dispose
  }
}

// 還沒用到的影子（給大西瓜用）
const si0 = (list) => list.find((s) => !s.mesh.visible)
