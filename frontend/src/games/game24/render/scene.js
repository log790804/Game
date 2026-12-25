// 雙塔大戰的畫面：夜市街道、兩座小吃塔、士兵、大招與面板。
import { createPixelStage } from '@/shared/pixel/stage'
import { createSpriteKit } from '@/shared/pixel/sprite'
import { createPixelFx } from '@/shared/pixel/fx'
import { createQuad } from '@/shared/pixel/quad'
import { isTouch } from '@/shared/touch/device'
import { BOTTOM, WIDE } from '../layout'
import { bindPointer } from '../pointer'
import { FIELD, frontFoe, FRONT, KIND, SKY, TROOPS, ULT } from '../sim'
import { art, createBackdrop } from './backdrop'
import { createPanel } from './panel'
import { createTowers, ROOF } from './towers'
import { bodyY, createTroops } from './troops'
import iconData from './icons.json'
import miniData from './mini.json'
import towerData from './towers.json'
import troopData from './troops.json'

const RAMP = ['fire', 'ice']
const SOUP = ['#fff6d0', '#ffc85a', '#f0862a', '#a8481e']
const STINK = ['#f4ffb0', '#b8e04a', '#6aa02a', '#3a5a1e']
const { abs, floor, max, min, PI, sin } = Math
const px = (v) => v / 40

export function createScene(THREE, canvas, { calm, sim: first }) {
  const stage = createPixelStage(THREE, canvas, { calm, maxView: 690, buffer: [1080, 700], bloom: 0.34 })
  const kit = createSpriteKit(stage)
  const fx = createPixelFx(stage, { z: 40 })
  const quad = createQuad(stage)
  const flat = { flat: true }
  const sheets = {
    troops: kit.sheet(art('troops'), troopData), towers: kit.sheet(art('towers'), towerData),
    icons: kit.sheet(art('icons'), iconData, flat), mini: kit.sheet(art('mini'), miniData, flat)
  }
  const back = createBackdrop(kit, stage, fx, quad)
  const towers = createTowers(kit, stage, fx, quad, sheets)
  const troops = createTroops(kit, stage, fx, quad, sheets)
  const panel = createPanel(kit, stage, fx, quad, sheets)

  // ---- 大招 ----
  // 潑湯前的地面警示：箭頭往對面跑
  const alarm = [0, 1].map((id) => quad(800, 34, 4, { k: 0, dir: id ? -1 : 1 }, `void main(){ vec2 q = floor(p); float x = q.x*dir; float w = fract((x + abs(q.y)*1.1 - t*260.)/44.); float edge = s.y*.5 - abs(q.y); float on = edge < 3. ? 1. : w < .45 ? .95 : .25; float v = on*k*(.65 + .35*sin(t*26.)); if (edge < 0.) discard; gl_FragColor = vec4(vec3(1.,.36,.16)*v, v*.8); }`))
  const waves = [0, 1].map((id) => quad(210, 132, 30, { dir: id ? -1 : 1 }, `void main(){ vec2 q = floor(p); float x = q.x*dir, y = q.y + s.y*.5; float u = (x + s.x*.5)/s.x;
    float n = vnoise(vec2(x*.05 - t*9., y*.05)); float h = 112.*pow(u, 1.35)*(1. - smoothstep(.86, 1., u)*.55) + n*14.; vec2 c0 = vec2(x - 62., y - 70.); float r = length(c0*vec2(1., 1.1));
    bool curl = r < 34. && c0.x > -14.; if (u > .86 && y > 34. && !curl) discard; if (y > h && !curl) discard; if (curl && r < 17. && c0.y < 8. && c0.x > 0.) discard;
    float d = (h - y)/40.; float b = vnoise(vec2(x*.13 - t*14., y*.13 + t*3.)); vec3 k = d < .16 || (curl && r > 27.) ? vec3(1.,.97,.85) : d < .45 ? vec3(1.,.80,.40) : b > .62 ? vec3(1.,.70,.30) : vec3(.91,.47,.16);
    if (b < .22) k = vec3(.70,.30,.12); if (u < .16 && bayer(gl_FragCoord.xy) + .5 > u*6.) discard; gl_FragColor = vec4(k, 1.); }`))
  const party = quad(1100, 420, 3, { k: 0 }, 'void main(){ float a = atan(p.x, p.y + 330.); float v = step(.5, fract(a*4.5 + t*.35))*k*(.5 + p.y/s.y*.5)*.26; gl_FragColor = vec4(c*v, 0.); }')

  // ---- 飛進錢包的賞金 ----
  const coins = Array.from({ length: 22 }, () => ({ s: kit.sprite(sheets.mini, { z: 70, lit: false }).show(false), t: 9 }))
  let coinAt = 0
  function payOut(sim, id, x, y, n) {
    const to = panel.wallet(sim, id) ?? [FIELD.towerX[id], 1.6]
    for (let i = 0; i < n; i += 1) {
      Object.assign(coins[coinAt], { t: -i * 0.06, x, y, to, id, bx: x + fx.R(-1.4, 1.4), by: y + fx.R(1.6, 2.8) })
      coinAt = (coinAt + 1) % coins.length
    }
  }
  function drawCoins(sim, dt, time) {
    for (const c of coins) {
      if (c.t > 0.75) continue
      c.t += dt
      const u = max(0, c.t / 0.75)
      const v = u * u * (3 - 2 * u)
      const w = 1 - v
      c.s.show(c.t > 0 && c.t < 0.75).frame('mini-coin').at(w * w * c.x + 2 * w * v * c.bx + v * v * c.to[0], w * w * c.y + 2 * w * v * c.by + v * v * c.to[1])
      c.s.u.scale.value.set(max(0.2, abs(sin(time * 11 + c.bx))), 1)
      if (c.t > 0.75) { panel.paid(sim, c.id); fx.sparks(c.to[0], c.to[1], 4, 'gold', { speed: 3, life: 0.25 }) }
    }
  }

  let clock = 0
  let aspect = 16 / 9
  let partyK = 0
  let partyBy = 0
  let words = 0 // 「剋！」不要一次跳太多
  const viewH = () => WIDE / aspect
  const home = () => [px(WIDE / 2), px(BOTTOM + viewH() / 2)]
  const topY = () => BOTTOM + viewH()

  const banner = (text, x, y, o) => fx.text(text, x, y, { size: 22, life: 1.4, vy: 1.6, g: 1, ...o })

  function event(e, sim) {
    switch (e.type) {
      case 'sky': {
        back.set(e.id)
        stage.flash(0.3, { day: '#fff6c8', sunset: '#ffc08a', night: '#8a6ad8', rain: '#a8c8f0', cold: '#ffffff' }[e.id])
        if (e.id === 'sunset') back.gust()
        for (const u of sim.units) if (SKY[e.id].boost.includes(u.kind)) { const y = bodyY(u); fx.ring(u.x, y, 1.1, 'gold', { life: 0.5 }); fx.sparks(u.x, y, 10, 'gold', { speed: 5, life: 0.45, angle: PI / 2, spread: 0.8 }) }
        break
      }
      case 'deploy': {
        const slot = TROOPS.findIndex((t) => t.id === e.kind)
        panel.press(sim, e.id, (r) => r.kind === 'card' && r.i === slot)
        fx.dust(e.x, 0, 6, 0.8)
        fx.ring(e.x, 0.6, 1, RAMP[e.id], { life: 0.3 })
        break
      }
      case 'upgrade': {
        const p = sim.players[e.id]
        panel.press(sim, e.id, (r) => r.kind === e.what)
        const x = FIELD.towerX[e.id]
        if (e.what === 'tower') {
          towers.grow(e.id)
          stage.shake(0.3)
          for (let i = 0; i < 12; i += 1) fx.puff(x + fx.R(-1.8, 1.8), fx.R(0.1, ROOF[p.towerLv]), fx.R(0.3, 0.6), 'dust', { life: 0.7, vx: fx.R(-1.5, 1.5) })
          fx.pillar(x, 0, 7, 2.6, PI / 2, 'gold', 0.7)
          banner(`塔升到 ${e.lv} 級`, x + (e.id ? -1.4 : 1.4), ROOF[p.towerLv] + 0.6)
        } else {
          fx.sparks(x, 1.4, 26, 'gold', { speed: 8, life: 0.6 })
          fx.ring(x, 1.4, 2, 'gold', { life: 0.45 })
          banner(`生意 ${e.lv} 級，每秒 +${{ 2: 13, 3: 16, 4: 20 }[e.lv]}`, x + (e.id ? -2 : 2), ROOF[p.towerLv] + 0.4, { size: 18 })
        }
        break
      }
      case 'built': { const x = FIELD.towerX[e.id]; fx.star(x, 2, 2.4, 'gold', { n: 14, life: 0.35 }); fx.sparks(x, 2, 24, 'gold', { speed: 9, life: 0.5 }); break }
      case 'deny': panel.press(sim, e.id, (r) => (e.deploy !== undefined ? r.kind === 'card' && r.i === e.deploy : r.kind === (e.upgrade ?? e.ult)), e.why); break
      case 'towerShot': { towers.fire(e.id); const [x, y] = towers.mouth(sim, e.id); fx.star(x, y, 0.6, 'fire', { n: 8, life: 0.14 }); break }
      case 'towerHit': {
        const x = FRONT[e.id] + (e.id ? 0.25 : -0.25)
        const y = fx.R(0.7, 2)
        const big = e.dmg > 60
        towers.hurt(e.id, big ? 0.7 : 0.22)
        fx.star(x, y, big ? 1.5 : 0.7, 'fire', { n: 10, life: 0.2 })
        fx.sparks(x, y, big ? 18 : 6, 'fire', { angle: e.id ? PI : 0, spread: 1, speed: big ? 11 : 7 })
        if (big) { stage.shake(0.25); fx.text(`-${Math.round(e.dmg)}`, x, y + 1, { size: 20, top: '#ffe0d0', bottom: '#ff5a4a' }) }
        break
      }
      case 'hit': {
        const u = sim.units.find((o) => o.id === e.unit)
        const l = u ? { x: u.x, y: bodyY(u) - 0.6 } : troops.last(e.unit)
        const x = e.x
        const y = (l?.y ?? 0) + 0.6
        const dir = e.id ? -1 : 1
        if (e.strong) {
          fx.star(x, y, 1.05, 'gold', { n: 12, life: 0.24 })
          fx.sparks(x, y, 14, 'gold', { angle: dir > 0 ? 0 : PI, spread: 0.9, speed: 11 })
          if (words <= 0) { words = 0.22; fx.text('剋！', x, y + 0.9, { size: 20, vx: dir * 0.8 }) }
        } else if (e.weak) fx.dust(x, y, 2, 0.4)
        else { fx.star(x, y, 0.55, 'white', { n: 8, life: 0.14 }); fx.sparks(x, y, 5, 'white', { angle: dir > 0 ? 0 : PI, spread: 0.8, speed: 7, life: 0.22 }) }
        break
      }
      case 'die': {
        const l = troops.fall(e.unit, e.by === 'soup' ? 6 : 2.4)
        const x = l?.x ?? e.x
        const y = (l?.y ?? 0) + 0.7
        fx.star(x, y, 1.4, 'white', { n: 12, life: 0.2 })
        fx.ring(x, y, 1.2, RAMP[1 - e.id], { life: 0.28, thick: 4 })
        stage.shake(0.14)
        for (let i = 0; i < 4; i += 1) fx.puff(x + fx.R(-0.4, 0.4), y + fx.R(-0.3, 0.3), fx.R(0.15, 0.32), 'white', { life: 0.5, vx: fx.R(-1.5, 1.5) })
        if (e.pay > 0) {
          payOut(sim, 1 - e.id, x, y, e.pay >= 40 ? 4 : e.pay >= 20 ? 3 : 2)
          fx.text(`+${e.pay} 元`, x - (e.id ? 0.9 : -0.9), y + 0.9, { size: 16, vy: 2.4, life: 0.9 })
        }
        break
      }
      case 'boom': {
        const l = troops.fall(e.unit, 0) ?? { x: e.x, y: 0 }
        stage.shake(0.3)
        fx.star(l.x, 0.7, 2, STINK, { n: 16, life: 0.28 })
        fx.ring(l.x, 0.5, KIND.tofu.blast, STINK, { life: 0.45, thick: 6 })
        fx.glow(l.x, 0.7, 2.6, STINK, { life: 0.4 })
        for (let i = 0; i < 9; i += 1) fx.puff(l.x + fx.R(-1.3, 1.3), fx.R(0.2, 1.4), fx.R(0.3, 0.6), STINK, { life: fx.R(0.6, 1.1), vx: fx.R(-1.6, 1.6), vy: 1 })
        break
      }
      case 'knock': fx.dust(e.x, 0, 4, 0.7); break
      case 'heal': {
        const u = sim.units.find((o) => o.id === e.unit)
        if (!u) break
        const y = bodyY(u)
        fx.ring(u.x, y, 0.8, troops.HEART, { life: 0.35 })
        for (let i = 0; i < 6; i += 1) fx.dot({ x: u.x + fx.R(-0.5, 0.5), y: y + fx.R(-0.4, 0.4), vy: fx.R(1, 2.6), life: 0.6, size: 3, ramp: troops.HEART })
        break
      }
      case 'block': fx.ring(e.x, 0.9, 1.2, troops.HEART, { life: 0.35, thick: 5 }); fx.text('擋住！', e.x, 1.9, { size: 16, top: '#ffe0f0', bottom: '#ff8ac8' }); break
      case 'soupStart': panel.press(sim, e.id, (r) => r.kind === 'soup'); stage.shake(0.3); banner('要潑湯了！', FIELD.towerX[e.id] + (e.id ? -1.6 : 1.6), ROOF[sim.players[e.id].towerLv] + 0.8, { top: '#ffe0b0', bottom: '#ff6a2a', life: 1.1 }); break
      case 'soup': {
        const x = FIELD.towerX[e.id]
        const dir = e.id ? -1 : 1
        stage.shake(0.9)
        stage.flash(0.3, '#ffd08a')
        stage.split(4)
        fx.star(x + dir * 1.4, 2.2, 3, SOUP, { n: 16, life: 0.35 })
        fx.sparks(x + dir * 1.2, 2.6, 46, SOUP, { angle: dir > 0 ? 0 : PI, spread: 0.9, speed: 16, life: 0.8, size: 4 })
        break
      }
      case 'treatStart': panel.press(sim, e.id, (r) => r.kind === 'treat'); fx.gather(FIELD.towerX[e.id], 2, troops.HEART, 3, 24); break
      case 'treat': {
        partyK = 1
        partyBy = e.id
        stage.flash(0.25, '#ffd0e8')
        stage.shake(0.25)
        fx.ring(FIELD.towerX[e.id], 1.8, 5, troops.HEART, { life: 0.6, thick: 8 })
        for (const u of sim.units) if (u.side === e.id) { fx.pillar(u.x, 0, 3.4, 1.1, PI / 2, troops.HEART, 0.6); fx.sparks(u.x, bodyY(u), 10, troops.HEART, { speed: 5, life: 0.6, angle: PI / 2, spread: 1 }) }
        break
      }
      case 'ultReady': { const x = FIELD.towerX[e.id]; fx.ring(x, ROOF[sim.players[e.id].towerLv] + 0.4, 1.8, 'gold', { life: 0.5, thick: 5 }); break }
      case 'cheer': banner('老主顧加油金！', FIELD.towerX[e.id] + (e.id ? -1.6 : 1.6), 3.8, { size: 18, top: '#e8ffd0', bottom: '#6ad86a' }); break
      case 'rush': stage.flash(0.4, '#ffd45a'); stage.shake(0.5); break
      case 'fall': {
        towers.fall(e.id)
        stage.flash(0.6, '#fff0d0')
        stage.shake(1)
        stage.focus(FIELD.towerX[e.id] + (e.id ? -6.2 : 6.2), px(viewH() * 0.31) - 1.2, 1.5, 0.62)
        break
      }
      default:
    }
  }

  function drawUlts(sim, dt, alpha) {
    sim.players.forEach((p, id) => {
      const m = alarm[id]
      m.visible = p.soup > 0
      m.position.set(13, -0.25, 0)
      m.u.t.value = clock
      m.u.k.value = p.soup > 0 ? min(1, (ULT.soup.telegraph - p.soup) * 6) : 0
      const w = sim.waves.find((o) => o.side === id)
      const v = waves[id]
      v.visible = !!w
      if (!w) return
      const dir = id ? -1 : 1
      const x = w.x + dir * (ULT.soup.waveSpeed * alpha) / 120
      v.position.set(stage.snap(x - dir * 1.9), 1.22, 0)
      v.u.t.value = clock
      stage.light(x, 1.4, '#ffa03a', 5, 1)
      for (let i = 0; i < 3; i += 1) {
        fx.dot({ x: x + fx.R(-1, 0.4) * dir, y: fx.R(0.4, 3), vx: dir * fx.R(6, 15), vy: fx.R(1, 7), g: 18, life: fx.R(0.3, 0.6), size: fx.pick([3, 4, 5]), glow: 0.1, ramp: SOUP, ground: -0.3 })
        fx.dot({ x: x - dir * fx.R(2, 4.5), y: fx.R(-0.4, 0.1), vy: fx.R(0.4, 1.4), life: fx.R(0.4, 0.9), size: 4, glow: 0.2, ramp: SOUP })
      }
      if (Math.random() < 0.4) fx.puff(x - dir * 3, 0.7, fx.R(0.25, 0.5), 'white', { life: 0.7, vy: 1.8 })
    })
    partyK = max(0, partyK - dt / 1.6)
    party.visible = partyK > 0
    party.position.set(13, 4.6, 0)
    party.u.k.value = min(1, partyK * 2)
    party.u.t.value = clock
    party.u.c.value.setRGB(1, partyBy ? 0.55 : 0.45, partyBy ? 0.95 : 0.7)
    if (partyK > 0 && Math.random() < dt * 60) fx.dot({ x: fx.R(0, 26), y: 9, vy: fx.R(-3, -1.4), sway: 4, life: 2, size: 4, glow: 0.1, ramp: [fx.pick(['#ff8ac8', '#ffd45a', '#8fe9ff', '#a8f07a']), '#ffffff', '#ff8ac8', '#d8509a'] })
  }

  function reset(sim) {
    towers.reset()
    troops.reset()
    panel.reset()
    back.set(sim.sky.id, true)
    coins.forEach((c) => { c.t = 9; c.s.show(false) })
    partyK = 0
  }
  function snapCam() {
    const [x, y] = home()
    Object.assign(stage.cam, { x, y, view: viewH() })
    stage.look(x, y, viewH(), 5)
  }
  const unbind = bindPointer(canvas, stage)
  snapCam()
  reset(first)

  return {
    ready: stage.loaded(),
    event,
    reset,
    resize(w, h, ratio) { aspect = w / h; stage.resize(w, h, ratio); snapCam() },
    frame(sim, dt, alpha, real) {
      clock += dt
      words -= dt
      if (back.id !== sim.sky.id) back.set(sim.sky.id)
      back.update(dt, clock, calm)
      towers.draw(sim, dt, clock)
      troops.draw(sim, dt, alpha, clock, panel.pickers(sim), isTouch && frontFoe(sim, 0))
      drawUlts(sim, dt, alpha)
      drawCoins(sim, dt, clock)
      panel.draw(sim, dt, clock, topY())
      // 特賣時段：燈火忽明忽暗，氣氛更熱
      if (sim.rush && sim.phase === 'fight') for (const x of [6, 13, 20]) stage.light(x, 3, floor(clock * 4 + x) % 2 ? '#ff5a5a' : '#ffd23a', 4.4, 0.32)
      const [x, y] = home()
      stage.look(x, y, viewH(), 5)
      fx.update(dt)
      stage.render(dt, real)
    },
    dispose() { unbind(); stage.dispose() }
  }
}
