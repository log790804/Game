// 把模擬狀態畫成像素畫面，並把事件轉成特效、鏡頭與光源。
import { isTouch } from '@/shared/touch/device'
import { createPixelStage } from '@/shared/pixel/stage'
import { createSpriteKit } from '@/shared/pixel/sprite'
import { createPixelFx } from '@/shared/pixel/fx'
import { createBoard, order } from './board'
import { createHero, LIGHT, TINT } from './hero'
import { DIRS, COLS } from '../maze'
import { cellOf, GOAL, spot } from '../sim'
import items from './items.json'
import { assetUrl } from '@/utils/assetUrl'

const RAMP = ['fire', 'ice']
const SAND = ['#ffe2c0', '#d0a688', '#9a6a5c', '#5a3a48']
const STONE = ['#d8daf0', '#8a90b8', '#565c8c', '#2c2f52']
const VIEW = 572
const CAM_Y = 0.72
const NEAR = 380 // 手機鏡頭拉近
const LOW = 8.6 // 手機鏡頭最低看到迷宮下方幾公尺
const { PI } = Math
const ANGLE = { right: 0, up: PI / 2, left: PI, down: -PI / 2 }
// 揮砍的起訖角度
const ARC = { right: [100, -70], left: [80, 250], up: [190, 0], down: [-190, 10] }

export const ITEM_NAMES = { boot: '疾風靴', wisp: '追蹤靈火', swap: '換位' }
const LIGHTS = { boot: '#7affc8', wisp: '#d9a0ff', swap: '#ffe27a' }

export function createScene(THREE, canvas, { calm = false, sim: first } = {}) {
  const stage = createPixelStage(THREE, canvas, { calm, minView: 300, maxView: VIEW, bloom: 0.38 })
  const kit = createSpriteKit(stage)
  const fx = createPixelFx(stage, { z: 360 })
  const board = createBoard(kit, stage, fx)
  const heroes = [0, 1].map((i) => createHero(kit, stage, i))
  const key = kit.sprite(board.sheet, { z: 350 })
  // 道具與靈火
  const bag = kit.sheet(assetUrl('/assets/G17/pixel/items.png'), items)
  const FRAME = { boot: 'boot', wisp: 'wisp0', swap: 'swap' }
  const HUES = { boot: 'leaf', wisp: 'violet', swap: 'gold' }
  const drops = [0, 1].map(() => kit.sprite(bag, { z: 100 }).show(false))
  const held = [0, 1].map(() => kit.sprite(bag, { z: 352 }).show(false))
  held.forEach((s) => s.u.scale.value.set(0.5, 0.5))
  const flames = Array.from({ length: 6 }, () => kit.sprite(bag, { z: 346 }).show(false))
  const mask = kit.sprite(board.sheet, { z: 348 }).show(false)

  // 腳下的隊伍色光圈與影子
  const disc = (w, h, z, color, body) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, uniforms: { c: { value: new THREE.Color().setStyle(color, THREE.LinearSRGBColorSpace) }, k: { value: 1 } },
      vertexShader: 'varying vec2 v; void main(){ v = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
      fragmentShader: `varying vec2 v; uniform vec3 c; uniform float k; void main(){ float d = length(v/vec2(${(w / 2).toFixed(3)}, ${(h / 2).toFixed(3)})); if (d > 1.) discard; ${body} }`
    }))
    m.renderOrder = z
    m.frustumCulled = false
    stage.scene.add(m)
    return m
  }
  const rings = [0, 1].map((i) => disc(0.92, 0.5, 7, TINT[i], 'gl_FragColor = d > .74 ? vec4(c, 1.) : vec4(0., 0., .06, .5);'))
  const keyShade = disc(0.6, 0.34, 7, '#05030f', 'gl_FragColor = vec4(c, .5);')
  const dropShades = [0, 1].map(() => disc(0.95, 0.52, 6, '#fff0b0', 'gl_FragColor = vec4(c, 1.)*(d > .8 ? .9 : .16);'))
  const maskShade = disc(1.2, 0.6, 8, '#ff3a6a', 'gl_FragColor = vec4(c, d > .8 ? .8 : .22);')

  let clock = 0
  let emit = 0
  let keyX = 0
  let keyY = 0
  // 拿到鑰匙或迷宮變形時，一道光沿著目前最短的路跑向終點
  let route = null
  function light(sim) {
    const id = sim.key.holder
    if (id < 0) return
    const dist = sim.maze.distances(GOAL[id])
    let at = cellOf(sim.runners[id])
    const path = [spot(at)]
    for (let n = 0; n < 40 && at !== GOAL[id]; n += 1) {
      const port = sim.maze.portals.indexOf(at)
      let to = -1
      let best = dist[at]
      let jump = false
      for (const d in DIRS) {
        const e = sim.maze.edge(at % COLS, Math.floor(at / COLS), d)
        if (!e || e.closed) continue
        const k = e.a === at ? e.b : e.a
        if (dist[k] < best) { best = dist[k]; to = k }
      }
      if (port >= 0 && dist[sim.maze.portals[1 - port]] < best) { to = sim.maze.portals[1 - port]; jump = true }
      if (to < 0) break
      path.push({ ...spot(to), jump })
      at = to
    }
    route = { id, path, at: 0 }
  }
  function trace(dt) {
    if (!route) return
    const { path } = route
    const end = route.at + dt * 20
    for (; route.at < end; route.at += 0.2) {
      const i = Math.floor(route.at)
      if (i >= path.length - 1) { route = null; return }
      const a = path[i]
      const b = path[i + 1]
      if (b.jump) continue
      const k = route.at - i
      fx.dot({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, life: 1.1, size: 4, ramp: RAMP[route.id], glow: 0.6 })
    }
  }
  const hue = (id) => RAMP[id] ?? 'gold'
  // 碎塊飛散後落地彈跳
  const chunks = (x, y, n, ramp, { angle = PI / 2, spread = PI, power = 1 } = {}) => {
    for (let i = 0; i < n; i += 1) {
      const a = angle + fx.R(-spread, spread)
      const v = fx.R(2, 8) * power
      fx.dot({ x: x + fx.R(-0.35, 0.35), y: y + fx.R(0, 0.4), vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7 + 3, g: 20, ground: y - fx.R(0.1, 0.5), life: fx.R(0.4, 0.85), size: fx.R(2, 5) | 0, ramp, glow: 0 })
    }
  }

  const api = {
    stage, heroes,
    ready: stage.loaded(),
    resize: stage.resize,
    reset(sim) { route = null; board.bind(sim, false) },
    event(e, sim) {
      const c = hue(e.id)
      const y = (e.y ?? 0) + 0.45
      switch (e.type) {
        case 'slash': {
          const [dx, dy] = DIRS[e.dir]
          const [from, to] = ARC[e.dir]
          fx.slash(e.x + dx * 0.45, y + dy * 0.35, { from, to, r: 1.15, width: 0.5, ramp: c, life: 0.22, delay: 0.05, squash: 0.85 })
          fx.dust(e.x - dx * 0.3, e.y - 0.15, 3, 0.6)
          heroes[e.id].impulse(3)
          break
        }
        case 'hit': {
          const by = e.by >= 0 ? hue(e.by) : 'violet'
          const a = Math.atan2(e.dy, e.dx)
          heroes[e.id].hit(e.dx)
          fx.star(e.x, y, e.steal ? 1.7 : 1.3, by, { n: 13, life: 0.24 })
          fx.ring(e.x, y, 1.7, by, { thick: 5, life: 0.32 })
          fx.glow(e.x, y, 2.6, by, { life: 0.3, power: 0.9 })
          fx.sparks(e.x, y, 24, by, { angle: a, spread: 0.7, speed: 15 })
          fx.sparks(e.x, y, 10, 'white', { speed: 9, life: 0.22 })
          fx.text(e.steal ? '鑰匙掉了！' : e.kind === 'wall' ? '頂飛！' : e.kind === 'guard' ? '被抓到！' : e.kind === 'bolt' ? '燒到了！' : '命中！', e.x, y + 0.9, { size: e.steal ? 18 : 14, top: e.steal ? '#fffbe0' : LIGHT[e.by] ?? '#fbeaff', bottom: e.steal ? '#ffb02a' : TINT[e.by] ?? '#9a5cff' })
          stage.shake(e.steal ? 0.55 : 0.42)
          stage.split(e.steal ? 2.4 : 1.6)
          break
        }
        case 'slam': fx.star(e.x + e.dx * 0.4, y + e.dy * 0.4, 0.8, 'white', { n: 8, life: 0.16 }); chunks(e.x + e.dx * 0.5, e.y + e.dy * 0.5, 10, STONE); fx.dust(e.x + e.dx * 0.4, e.y, 6, 0.9); stage.shake(0.3); break
        case 'clash': fx.star(e.x, e.y + 0.45, 1.8, 'gold', { n: 16, life: 0.26 }); fx.ring(e.x, e.y + 0.45, 2.4, 'white', { thick: 6 }); fx.glow(e.x, e.y + 0.45, 3.4, 'gold', { power: 1 }); fx.sparks(e.x, e.y + 0.45, 34, 'gold', { speed: 16 }); fx.text('鏘！', e.x, e.y + 1.4, { size: 20 }); stage.shake(0.5); stage.split(2.4); break
        case 'armor': fx.star(e.x, y, 1, c, { n: 9 }); fx.ring(e.x, y, 1.4, c); break
        case 'break': {
          const ramp = e.conjured >= 0 ? hue(e.conjured) : e.edge.crack || e.by !== 0 || !sim.runners[0].super ? SAND : STONE
          board.broken(e.edge)
          chunks(e.x, e.y, 22, ramp, { angle: ANGLE[e.dir] ?? PI / 2, spread: 1.1, power: 1.25 })
          for (let i = 0; i < 5; i += 1) fx.puff(e.x + fx.R(-0.4, 0.4), e.y + fx.R(0, 0.5), fx.R(0.2, 0.36), 'dust', { vx: fx.R(-1, 1), vy: fx.R(0.3, 1.4), life: fx.R(0.3, 0.55) })
          fx.star(e.x, e.y + 0.3, 1.1, e.conjured >= 0 ? ramp : 'gold', { n: 10, life: 0.18 })
          fx.glow(e.x, e.y + 0.3, 2.2, 'gold', { life: 0.22, power: 0.6 })
          stage.shake(0.36)
          break
        }
        case 'wall': {
          fx.glow(e.x, e.y + 0.3, 2.4, c, { life: 0.4, power: 0.9 })
          fx.sparks(e.x, e.y, 18, c, { angle: PI / 2, spread: 0.7, speed: 9 })
          fx.crack(e.x, e.y - 0.3, 2.2, c, 0.5)
          fx.dust(e.x, e.y - 0.2, 6, 0.8)
          stage.shake(0.2)
          break
        }
        case 'wallGone': fx.puff(e.x, e.y + 0.2, 0.35, 'dust'); fx.sparks(e.x, e.y + 0.2, 8, 'white', { speed: 4 }); break
        case 'fail': fx.puff(e.x, e.y + 0.2, 0.2, 'dust'); fx.text(e.empty ? '石牆補充中' : '這裡不能放', e.x, e.y + 1.5, { size: 11, top: '#e0c8e8', bottom: '#a08bc0', vy: 1.6, g: 2, pop: false }); break
        case 'shard': fx.sparks(e.x, e.y + 0.3, 8, 'leaf', { speed: 5, life: 0.3, g: 4 }); fx.ring(e.x, e.y + 0.2, 0.7, 'leaf', { thick: 2, life: 0.22 }); break
        case 'port':
          for (const [x, yy] of [[e.x0, e.y0], [e.x, e.y]]) { fx.ring(x, yy + 0.2, 1.5, 'violet', { thick: 5 }); fx.glow(x, yy + 0.3, 2.4, 'violet', { power: 0.9 }); fx.sparks(x, yy, 18, 'violet', { angle: PI / 2, spread: 0.5, speed: 9 }) }
          break
        case 'keyLand': fx.ring(e.x, e.y + 0.2, 2.6, 'gold', { thick: 6, life: 0.45 }); if (sim.twist === 'gold') fx.text('兩分！', e.x, e.y + 1.8, { size: 20 }); fx.glow(e.x, e.y + 0.3, 4, 'gold', { power: 1, life: 0.5 }); fx.sparks(e.x, e.y + 0.2, 28, 'gold', { speed: 11 }); fx.dust(e.x, e.y, 8, 1); stage.shake(0.3); break
        case 'take': light(sim); fx.ring(e.x, y, 1.6, 'gold', { thick: 5 }); fx.glow(e.x, y, 3, 'gold', { power: 0.9 }); fx.sparks(e.x, y, 20, 'gold', { speed: 9 }); if (e.steal) fx.text('搶走！', e.x, y + 2, { size: 18 }); heroes[e.id].impulse(6); break
        case 'drop': fx.dust(e.x, e.y, 5, 0.7); fx.sparks(e.x, e.y + 0.3, 12, 'gold', { angle: PI / 2, spread: 0.9, speed: 7 }); break
        case 'drops': for (const d of e.list) { fx.pillar(d.x, d.y, 3.4, 0.8, PI / 2, HUES[e.kind], 0.4); fx.ring(d.x, d.y + 0.2, 1.3, HUES[e.kind], { thick: 4 }); fx.sparks(d.x, d.y + 0.2, 12, HUES[e.kind], { angle: PI / 2, spread: 0.7, speed: 8 }) } break
        case 'pick': fx.ring(e.x, y, 1.3, HUES[e.kind], { thick: 4 }); fx.sparks(e.x, y, 16, HUES[e.kind], { speed: 8 }); fx.text(ITEM_NAMES[e.kind], e.x, y + 1.2, { size: 14, top: LIGHT[e.id], bottom: TINT[e.id] }); heroes[e.id].impulse(5); break
        case 'use':
          if (e.kind === 'boot') { fx.ring(e.x, e.y + 0.2, 2, 'leaf', { thick: 5 }); fx.sparks(e.x, e.y + 0.2, 24, 'leaf', { speed: 12 }); fx.dust(e.x, e.y, 8, 1.2); heroes[e.id].impulse(8) } else if (e.kind === 'wisp') {
            fx.star(e.x, y, 1.2, c, { n: 10, life: 0.2 }); fx.glow(e.x, y, 2.4, c, { power: 0.9 }); fx.sparks(e.x, y, 16, c, { speed: 9 })
          } else {
            // 兩人原地爆開，兩條光帶交叉飛過整座迷宮
            const o = hue(1 - e.id)
            for (const [x, yy, r] of [[e.x, e.y, c], [e.x0, e.y0, o]]) { fx.pillar(x, yy - 0.2, 6, 1.5, PI / 2, r, 0.5); fx.ring(x, yy + 0.4, 2.4, r, { thick: 7, life: 0.45 }); fx.star(x, yy + 0.45, 1.7, r, { n: 14, life: 0.26 }); fx.glow(x, yy + 0.4, 3.4, r, { power: 1 }) }
            const w = e.x0 - e.x
            const h = e.y0 - e.y
            const len = Math.hypot(w, h) || 1
            for (const [r, s] of [[c, 1], [o, -1]]) for (let i = 1; i < 34; i += 1) { const k = i / 34; const b = Math.sin(k * PI) * s * 1.1; fx.dot({ x: e.x + w * k - (h / len) * b, y: e.y + 0.4 + h * k + (w / len) * b, vy: 0.6, life: fx.R(0.35, 0.75), size: 4, ramp: r, glow: 0.7 }) }
            fx.text('換位！', e.x, y + 1.1, { size: 20 })
            stage.shake(0.45)
            stage.split(2.6)
            stage.flash(0.25, LIGHT[e.id])
          }
          break
        case 'reflect': fx.star(e.x, e.y + 0.45, 1.6, c, { n: 14 }); fx.ring(e.x, e.y + 0.45, 2, 'white', { thick: 5 }); fx.sparks(e.x, e.y + 0.45, 26, c, { speed: 14 }); fx.text('打回去！', e.x, e.y + 1.5, { size: 18, top: LIGHT[e.id], bottom: TINT[e.id] }); stage.shake(0.4); stage.split(1.8); break
        case 'boltPort': for (const [x, yy] of [[e.x0, e.y0], [e.x, e.y]]) fx.ring(x, yy + 0.3, 1.1, 'violet', { thick: 4 }); break
        case 'boltEnd': fx.puff(e.x, y, 0.3, 'dust'); fx.ring(e.x, y, 0.9, c, { thick: 3 }); fx.sparks(e.x, y, 12, c, { speed: 7 }); break
        case 'save': fx.text('門前攔截！', e.x, y + 1.9, { size: 24, top: LIGHT[e.id], bottom: TINT[e.id] }); fx.ring(e.x, y, 3.6, 'gold', { thick: 7, life: 0.5 }); stage.focus(e.x - Math.sign(e.x) * 2.5, e.y + 0.4, 0.5, 0.66); break
        case 'super': stage.focus(e.x, e.y + 0.4, 0.42, 0.7); stage.flash(0.35, LIGHT[e.id]); for (let i = 0; i < 26; i += 1) fx.gather(e.x, y, c, 2.6, 1); fx.glow(e.x, y, 4, c, { life: 0.6, power: 1 }); break
        case 'superGo': fx.ring(e.x, y, 3.4, c, { thick: 8, life: 0.45 }); fx.star(e.x, y, 2.2, c, { n: 18, life: 0.3 }); fx.pillar(e.x, e.y, 5, 1.6, PI / 2, c, 0.45); fx.sparks(e.x, y, 40, c, { speed: 17 }); stage.shake(0.6); stage.split(3); break
        case 'superEnd': fx.ring(e.x, y, 1.3, c); fx.puff(e.x, y, 0.4, 'dust'); break
        case 'rumble': stage.shake(0.28); break
        case 'shift': light(sim); e.list.forEach((w) => { fx.dust(w.x, w.y - 0.2, 5, 0.9); fx.sparks(w.x, w.y, 6, 'violet', { angle: PI / 2, spread: 0.8, speed: 6 }); if (!w.closed) chunks(w.x, w.y, 5, STONE, { power: 0.6 }) }); stage.shake(0.5); break
        case 'guardWake': fx.pillar(e.x, e.y - 0.4, 7, 2, PI / 2, 'violet', 0.7); fx.ring(e.x, e.y + 0.4, 3, 'violet', { thick: 7, life: 0.5 }); fx.glow(e.x, e.y + 0.5, 4, 'violet', { power: 1, life: 0.6 }); stage.shake(0.55); break
        case 'guardHit': fx.star(e.x, e.y + 0.7, 1.7, hue(e.by), { n: 14 }); fx.sparks(e.x, e.y + 0.7, 26, 'violet', { speed: 13 }); chunks(e.x, e.y + 0.4, 12, STONE); fx.text('石像暈了！', e.x, e.y + 1.9, { size: 14, top: '#fbeaff', bottom: '#d9a0ff' }); stage.shake(0.45); break
        case 'goal': {
          fx.pillar(e.x, e.y - 0.4, 12, 3, PI / 2, c, 0.9)
          for (let i = 0; i < 3; i += 1) fx.ring(e.x, e.y + 0.3, 2.4 + i * 1.6, i % 2 ? 'gold' : c, { thick: 7, life: 0.5, delay: i * 0.12 })
          fx.glow(e.x, e.y + 0.5, 6, c, { power: 1, life: 0.8 })
          for (let i = 0; i < 70; i += 1) fx.dot({ x: e.x, y: e.y + 0.5, vx: fx.R(-9, 9), vy: fx.R(4, 15), g: 14, drag: 0.8, sway: 10, life: fx.R(0.8, 1.7), size: fx.R(2, 4) | 0, ramp: fx.pick(['fire', 'ice', 'gold', 'leaf', 'violet']), glow: 0.1 })
          stage.focus(e.x - Math.sign(e.x) * 2.5, e.y + 0.5, e.last ? 2 : 1.1, 0.62)
          stage.flash(0.5, LIGHT[e.id])
          stage.shake(0.8)
          stage.split(4)
          break
        }
        default:
      }
    },
    frame(sim, dt, alpha, real) {
      clock += dt
      const frozen = sim.freeze > 0
      board.update(sim, dt, clock)
      const [a, b] = sim.runners
      sim.runners.forEach((p, i) => {
        const h = heroes[i]
        h.update(p, dt, clock, alpha, { frozen, order })
        rings[i].position.set(stage.snap(h.x), stage.snap(h.y + 0.17), 0)
        stage.light(h.x, h.y + 0.3, LIGHT[i], p.super > 0 ? 4 : sim.twist === 'dark' ? 3.3 : 2.4, p.super > 0 || sim.twist === 'dark' ? 0.9 : 0.34)
      })
      trace(dt)
      drops.forEach((s, i) => {
        const d = sim.drops[i]
        const on = !!d && !d.taken && sim.stage !== 'after'
        s.show(on)
        dropShades[i].visible = on
        if (!on) return
        s.mesh.renderOrder = order(d.y) + 0.4
        s.frame(FRAME[d.kind], Math.floor(clock * 9)).at(d.x, d.y + 0.72 + Math.sin(clock * 3.4) * 0.1)
        dropShades[i].position.set(stage.snap(d.x), stage.snap(d.y + 0.05), 0)
        stage.light(d.x, d.y + 0.5, LIGHTS[d.kind], 2, 0.45)
      })
      flames.forEach((s, i) => {
        const b = sim.bolts[i]
        s.show(!!b)
        if (!b) return
        const x = b.px + (b.x - b.px) * alpha
        const y = b.py + (b.y - b.py) * alpha
        s.frame(`wisp${b.by + 1}`, Math.floor(clock * 14)).at(x, y + 0.55 + Math.sin(clock * 11) * 0.05)
        s.u.rot.value = -Math.max(-0.5, Math.min(0.5, (b.x - b.px) * 9))
        stage.light(x, y + 0.4, LIGHT[b.by], 2.6, 0.9)
        if (Math.random() < dt * 60) fx.dot({ x: x + fx.R(-0.16, 0.16), y: y + fx.R(0.25, 0.6), vx: fx.R(-0.5, 0.5), vy: fx.R(0.4, 1.6), life: fx.R(0.25, 0.5), size: 4, ramp: RAMP[b.by], glow: 0.6 })
      })
      sim.runners.forEach((p, i) => {
        held[i].show(!!p.item && sim.stage === 'play')
        // 拿著的道具繞在身邊，兩邊都看得到對手有什麼
        if (p.item) held[i].frame(FRAME[p.item], Math.floor(clock * 9)).at(heroes[i].x + (p.dir === 'left' ? 0.6 : -0.6), heroes[i].y + 1.05 + Math.sin(clock * 4 + i) * 0.08)
      })
      emit -= dt
      if (emit <= 0) {
        emit = 0.05
        sim.runners.forEach((p, i) => {
          if (p.super > 0) fx.dot({ x: heroes[i].x + fx.R(-0.35, 0.35), y: heroes[i].y + fx.R(0, 0.9), vx: fx.R(-0.8, 0.8), vy: fx.R(1, 3), life: 0.45, size: 3, ramp: RAMP[i], glow: 0.7 })
          else if (p.haste > 0) { fx.dot({ x: heroes[i].x + fx.R(-0.25, 0.25), y: heroes[i].y + fx.R(0, 0.8), vx: -p.vx * 0.15, vy: 0.2, life: 0.4, size: 3, ramp: 'leaf', glow: 0.6 }); if (p.moving) fx.puff(heroes[i].x, heroes[i].y - 0.1, 0.13, 'dust', { life: 0.3, vy: 0.4 }) }
          else if (p.moving && Math.random() < 0.25) fx.puff(heroes[i].x, heroes[i].y - 0.15, 0.09, 'dust', { life: 0.28, vy: 0.3 })
          if (p.state === 'stun' && p.t > 0.3) fx.dot({ x: heroes[i].x + Math.cos(clock * 9) * 0.35, y: heroes[i].y + 1.35 + Math.sin(clock * 9) * 0.1, life: 0.2, size: 3, ramp: 'gold', glow: 0.4 })
        })
        if (sim.twist === 'gold' && !sim.key.scored && !(sim.key.fresh && sim.key.air > 0)) fx.dot({ x: keyX + Math.cos(clock * 7) * 0.6, y: keyY + Math.sin(clock * 7) * 0.3, life: 0.55, size: 4, ramp: 'gold', glow: 0.7 })
        if (sim.key.holder >= 0) fx.dot({ x: keyX + fx.R(-0.2, 0.2), y: keyY + fx.R(-0.2, 0.2), vy: -0.8, g: 2, life: 0.5, size: 2, ramp: 'gold', glow: 0.6 })
      }

      // 鑰匙：從天而降、掉落彈起、跟在持有者頭上
      const k = sim.key
      const waiting = k.fresh && k.air > 0
      let tx = k.x
      let ty = k.y + 0.45 + Math.sin(clock * 3) * 0.08
      if (k.holder >= 0) { tx = heroes[k.holder].x; ty = heroes[k.holder].y + 1.75 + Math.sin(clock * 5) * 0.05 }
      if (waiting) { keyX = 0; keyY = 0.45 + Math.max(0, k.air - 0.05) ** 2 * 26 } else {
        const s = 1 - Math.exp(-dt * 24)
        keyX += (tx - keyX) * s
        keyY += (ty - keyY) * s
      }
      const shown = !k.scored && !(waiting && k.air > 0.6)
      const hop = !waiting && k.air > 0 ? Math.sin((k.air / 0.22) * PI) * 0.5 : 0
      key.show(shown).frame('key', Math.floor(clock * 10)).at(keyX, keyY + hop)
      keyShade.visible = shown && k.holder < 0
      keyShade.position.set(stage.snap(k.x), stage.snap(k.y + 0.14), 0)
      if (shown) stage.light(keyX, keyY - 0.2, '#ffd45a', sim.twist === 'gold' ? 3.8 : 3.4, 0.7)
      else if (waiting && sim.stage === 'play') {
        stage.light(0, 0.3, '#ffd45a', 2.6, 0.6)
        if (dt > 0 && Math.random() < dt * 30) fx.gather(0, 0.3, 'gold', 1.1, 1)
      }

      const g = sim.guard
      mask.show(g.on)
      maskShade.visible = g.on
      if (g.on) {
        const x = g.px + (g.x - g.px) * alpha
        const y = g.py + (g.y - g.py) * alpha
        const dazed = g.daze > 0
        mask.frame('mask', (dazed ? 2 : 0) + (Math.floor(clock * 5) % 2)).at(x, y + 0.85 + Math.sin(clock * 4) * 0.12 - (dazed ? 0.25 : 0))
        mask.u.rot.value = Math.sin(clock * 3) * (dazed ? 0.2 : 0.06)
        maskShade.position.set(stage.snap(x), stage.snap(y), 0)
        stage.light(x, y + 0.6, '#ff3a8a', 3.2, dazed ? 0.2 : 0.8)
        if (!dazed && Math.random() < dt * 24) fx.dot({ x: x + fx.R(-0.5, 0.5), y: y + fx.R(0.2, 1), vy: fx.R(0.5, 2), life: 0.5, size: 3, ramp: 'violet', glow: 0.7 })
      }

      // 整座迷宮同時入鏡，鏡頭只微微跟著兩人
      if (isTouch) {
        // 手機：左右幾乎全入鏡，上下跟著自己；最下排也會抬高，不被搖桿與按鍵蓋住
        const h = NEAR / 80
        const w = (h * stage.vw) / stage.vh
        const room = Math.max(0, 12.3 - w) // 底圖寬 25 公尺
        const y = a.y + Math.max(-1.2, Math.min(1.2, (keyY - a.y) * 0.25))
        stage.look(Math.max(-room, Math.min(room, a.x * 0.7 + b.x * 0.3)), Math.max(-LOW + h, Math.min(7.3 - h, y)), NEAR, 4)
      } else stage.look(((a.x + b.x) / 2) * 0.03, CAM_Y, VIEW, 4)
      fx.update(dt)
      stage.render(dt, real)
    },
    dispose: stage.dispose
  }
  stage.cam.y = CAM_Y
  stage.cam.view = VIEW
  board.bind(first, false)
  return api
}
