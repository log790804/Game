// 坦克大戰的像素畫面：把模擬狀態畫出來，並把事件轉成特效、鏡頭與光源。
// 規則完全不依賴這個資料夾，換畫風時只要重做 render/。
import { createPixelStage } from '@/shared/pixel/stage'
import { createSpriteKit } from '@/shared/pixel/sprite'
import { createPixelFx } from '@/shared/pixel/fx'
import { isTouch } from '@/shared/touch/device'
import { assetUrl } from '@/utils/assetUrl'
import { FIELD_H, FIELD_W, TILE } from '../maps.js'
import { RULES } from '../sim.js'
import { createPool, createQuads, ITEMS, lerp, mx, my, TAU, TEAMS } from './kit'
import { createWorld } from './world'
import { createTank } from './tank'
import propData from './props.json'

export const HEART = 100 // 一格血顯示為 100 點傷害
const VIEW = 573 // 整個戰場加上緣 HUD 剛好同時入鏡
const CX = FIELD_W / TILE / 2
const CY = -FIELD_H / TILE - 0.02 + VIEW / 80
const NEAR = 350 // 手機畫面小，鏡頭拉近跟著自己
const WORDS = { charged: '轟！', pierce: '貫！', ram: '撞！', mine: '炸！', barrel: '炸！', meteor: '隕！' }
const SMOKE = ['#b8a0b8', '#7a6484', '#4c3c5a', '#2a2038']
const { PI } = Math

export function createScene(THREE, canvas, { calm = false, sim: first } = {}) {
  const stage = createPixelStage(THREE, canvas, { calm, maxView: VIEW, bloom: 0.36 })
  Object.assign(stage.cam, { x: CX, y: CY, view: VIEW })
  stage.look(CX, CY, VIEW)
  const kit = createSpriteKit(stage)
  const fx = createPixelFx(stage, { z: 1000 })
  const quad = createQuads(stage)
  const world = createWorld(kit, stage, quad)
  const tanks = [0, 1].map((i) => createTank(kit, stage, quad, world, i))

  const props = kit.sheet(assetUrl('/assets/G11/pixel/props.png'), propData)
  const items = createPool(() => kit.sprite(props))
  const shades = createPool(() => world.shadow(30, 20))
  const spot = () => quad(110, 96, 5, `
    void main(){ float r = length(p/s)*2.; if (r > 1.) discard; float g = atan(p.y, p.x); float ring = step(.9, r)*step(.3, fract(g*2.5465 + t*1.5)); float in_ = step(r, a)*step(bayer(gl_FragCoord.xy), -.12);
      float cr = step(min(abs(p.x), abs(p.y)), 1.)*step(.25, r)*step(r, .6); float v = max(max(ring, cr), in_*.7); if (v <= 0.) discard; gl_FragColor = vec4(c*v, v); }`)
  const marks = createPool(spot)
  // 砲彈：深色外框、主色、亮芯
  const shells = createPool(() => quad(26, 14, 1005, `
    void main(){ vec2 h = s*.5 - 1.; float r = h.y; float d = length(vec2(max(abs(p.x) - (h.x - r), 0.), p.y)); if (d > r) discard;
      vec3 k = d > r - 1.2 ? vec3(.08,.03,.14) : d > r*.5 || p.x < -h.x*.35 ? c : vec3(1.,.99,.88); gl_FragColor = vec4(k, 1.); }`))
  const baseBars = TEAMS.map((t) => quad(56, 8, 994, `
    void main(){ vec2 q = floor(vec2(p.x + 28., 4. - p.y)); vec3 k = vec3(.05,.02,.12); if (q.x > 0. && q.x < 55. && q.y > 0. && q.y < 7.) { float u = (q.x - 1.)/54.; k = u < hp ? (q.y < 3. ? mix(c, vec3(1.), .5) : c) : u < old ? vec3(1.) : vec3(.24,.17,.36); }
      gl_FragColor = vec4(k, 1.); }`, { hp: 1, old: 1 }).color(t.main))

  // 反擊後基地短暫無敵的護罩
  const domes = TEAMS.map((t) => quad(92, 84, 993, `
    void main(){ float r = length(p/s)*2.; if (r > 1.) discard; float v = ditherStep(smoothstep(.55, 1., r)*.8 + step(.93, r)*.5 + .12, 5.)*a; vec3 k = mix(c, vec3(1.), step(.93, r)*.6); gl_FragColor = vec4(k*v, v*.4); }`).color(t.light))

  let sim = first
  let level = null
  let now = 0
  let dim = 0
  let hot = 0
  let mote = 0
  const shown = [100, 100]

  function setup(s) {
    sim = s
    level = s.level
    world.setup(s)
    s.tanks.forEach((t, i) => tanks[i].reset(t))
    shown.fill(100)
    dim = 0
  }

  function boom(x, y, r, c = 'fire') {
    fx.star(x, y, r * 1.25, c, { n: 14, life: 0.26 })
    fx.ring(x, y, r * 1.5, c, { life: 0.34, thick: 5 })
    fx.glow(x, y, r * 1.7, c, { life: 0.22, power: 0.75, light: 1.1 })
    for (let i = 0; i < 9; i += 1) {
      const a = (i / 9) * TAU + Math.random()
      fx.puff(x + Math.cos(a) * r * 0.4, y + Math.sin(a) * r * 0.35, r * fx.R(0.18, 0.34), i % 3 ? SMOKE : 'fire', { vx: Math.cos(a) * r * 1.6, vy: Math.sin(a) * r * 1.4 + 0.5, life: fx.R(0.35, 0.75), delay: 0.05 })
    }
    fx.sparks(x, y, 16, c, { speed: 6 + r * 4, life: 0.42, g: 5 })
  }
  // 碎片：帶重力的方塊
  function chunks(x, y, n, ramp, speed = 4, size = 4) {
    for (let i = 0; i < n; i += 1) fx.dot({ x: x + fx.R(-0.3, 0.3), y: y + fx.R(-0.2, 0.3), vx: fx.R(-1, 1) * speed, vy: fx.R(0.1, 1.2) * speed, g: 13, life: fx.R(0.3, 0.6), size: fx.R(2, size), ramp, glow: 0, ground: y - 0.4 })
  }
  // 靠近邊緣時往場內推，數字才不會被上緣的 HUD 蓋住
  const text = (str, x, y, o) => fx.text(str, Math.max(1.1, Math.min(23.9, x)), Math.min(-1.1, y), o)
  const word = (str, x, y, size, id = 2) => {
    const t = TEAMS[id]
    text(str, x, y, { size, top: t?.top ?? '#fffbe0', bottom: t?.bottom ?? '#ffb02a', life: 0.85 })
  }

  function event(e, s) {
    if (s !== sim || s.level !== level) setup(s)
    const x = mx(e.x ?? 0)
    const y = my(e.y ?? 0)
    const up = y + 0.25 // 命中點抬高到車身中段
    const a = -(e.ang ?? 0)
    const me = tanks[e.id]
    const team = TEAMS[e.id]
    const c = team?.ramp ?? 'gold'
    const brick = world.theme.brick
    switch (e.type) {
      case 'fire': {
        const big = e.kind === 'charged' || e.kind === 'pierce'
        const k = ITEMS[e.kind]?.ramp ?? c
        me.fire(big)
        fx.star(x, up, big ? 0.85 : 0.5, k, { n: big ? 12 : 8, life: big ? 0.18 : 0.11 })
        fx.glow(x, up, big ? 1.8 : 1, k, { life: 0.14, light: big ? 1.3 : 0.8 })
        fx.sparks(x, up, big ? 14 : 6, k, { angle: a, spread: 0.45, speed: big ? 13 : 9, life: 0.2, g: 0 })
        fx.puff(x, up, big ? 0.24 : 0.13, 'dust', { vx: Math.cos(a) * 1.5, vy: Math.sin(a) * 1.5 + 0.4, life: 0.4 })
        if (e.perfect) {
          fx.star(x, up, 1.5, 'white', { n: 14, life: 0.2 })
          fx.ring(x, up, 2, 'gold', { life: 0.3, thick: 6 })
          fx.sparks(x, up, 16, 'gold', { angle: a, spread: 0.3, speed: 18, life: 0.3, g: 0 })
          word('完美！', x, y + 1.1, 20, e.id)
          stage.shake(0.2)
        }
        if (big) { fx.ring(x, up, 1.2, k, { life: 0.2, thick: 4 }); stage.shake(0.26) } else stage.shake(0.07)
        break
      }
      case 'charged':
        fx.ring(x, up, 1.1, 'gold', { life: 0.28, thick: 4 })
        fx.sparks(x, up, 12, 'gold', { speed: 6, life: 0.3, g: 0 })
        break
      case 'dash':
        fx.ring(x, y, 1, c, { life: 0.25, squash: 0.75, thick: 4 })
        fx.sparks(x, y, 10, c, { angle: a + PI, spread: 0.5, speed: 9, life: 0.26, g: 0 })
        fx.dust(x, y - 0.2, 6, 0.8, world.theme.dust)
        break
      case 'hit': {
        const crit = e.hp >= 2 || e.kill
        const k = TEAMS[e.by]?.ramp ?? 'gold'
        me.hit(e.ang ?? 0, crit)
        fx.star(x, up, crit ? 1.35 : 0.85, k, { n: crit ? 14 : 9, life: crit ? 0.26 : 0.18 })
        fx.glow(x, up, crit ? 2.6 : 1.6, k, { life: 0.26, light: crit ? 1.5 : 1 })
        fx.sparks(x, up, crit ? 26 : 14, k, { angle: a, spread: 0.8, speed: crit ? 15 : 10, life: 0.34, g: 4 })
        fx.sparks(x, up, 7, 'white', { speed: 7, life: 0.2, g: 0 })
        chunks(x, y, crit ? 8 : 4, team.ramp === 'fire' ? ['#ffb090', '#e8323c', '#8a1a38', '#4a1030'] : ['#c0ecff', '#2f7cf0', '#1a3a9a', '#141c5a'])
        text(String(e.hp * HEART), x, y + 0.85, { size: crit ? 24 : 18, top: TEAMS[1 - e.id].top, bottom: TEAMS[1 - e.id].bottom })
        if (WORDS[e.kind] && !e.kill) word(WORDS[e.kind], x + (y > -2.6 ? (x > 12.5 ? -1.6 : 1.6) : 0), y + 1.5, 18) // 太靠上緣時改放旁邊
        stage.shake(crit ? 0.46 : 0.26)
        if (crit) stage.split(0.9)
        break
      }
      case 'kill':
        boom(x, up, 1.7)
        fx.star(x, up, 2.2, 'white', { n: 16, life: 0.18 })
        chunks(x, y, 22, team.ramp === 'fire' ? ['#ffd0a0', '#e8323c', '#8a1a38', '#4a1030'] : ['#d8f4ff', '#2f7cf0', '#1a3a9a', '#141c5a'], 7, 6)
        word('擊毀！', x, y + 1.2, 26)
        me.die(e.x, e.y)
        world.scorch(e.x, e.y, 54)
        stage.shake(0.8)
        stage.flash(0.22, '#fff0d0')
        stage.split(0.9)
        break
      case 'baseHit':
        world.baseHit(e.id)
        fx.star(x, up, e.n >= 8 ? 1.1 : 0.7, TEAMS[1 - e.id].ramp, { life: 0.18 })
        fx.glow(x, up, 1.8, TEAMS[1 - e.id].ramp, { light: 1 })
        fx.sparks(x, up, 12, 'gold', { speed: 9, life: 0.32, g: 6 })
        chunks(x, y, 5, brick)
        text(String(e.n), x, y + 0.9, { size: e.n >= 8 ? 22 : 17 })
        stage.shake(e.n >= 8 ? 0.32 : 0.14)
        break
      case 'baseDown':
        for (let i = 0; i < 7; i += 1) boom(x + fx.R(-1, 1) * (i ? 1 : 0), y + fx.R(-0.8, 1) * (i ? 1 : 0), fx.R(1, 1.9), i % 2 ? c : 'fire')
        fx.ring(x, y, 9, 'white', { life: 0.8, thick: 14 })
        fx.ring(x, y, 5.5, c, { life: 0.6, thick: 10 })
        fx.pillar(x, y, 9, 2.4, PI / 2, c, 0.9)
        chunks(x, y, 40, brick, 10, 7)
        world.scorch(e.x, e.y, 96)
        stage.shake(1)
        stage.flash(0.55, '#ffffff')
        stage.split(0.9)
        stage.focus(Math.max(6.5, Math.min(18.5, x)), y, 2.2, 0.55)
        break
      case 'boom':
        boom(x, y, (e.r / TILE) * 0.85, e.kind === 'meteor' ? TEAMS[e.by]?.ramp : 'fire')
        world.scorch(e.x, e.y, e.r * 0.6)
        stage.shake(e.kind === 'meteor' ? 0.26 : 0.46)
        break
      case 'brick':
        world.jolt(e.c, e.r)
        chunks(x, y, e.gone ? 14 : 5, brick, e.gone ? 5 : 3.4, e.gone ? 6 : 4)
        if (e.gone) fx.dust(x, y - 0.2, 6, 0.8, world.theme.dust)
        break
      case 'smash': stage.shake(0.18); break
      case 'bounce':
        fx.star(x, up, 0.5, 'white', { n: 7, life: 0.14 })
        fx.sparks(x, up, 9, 'gold', { angle: a, spread: 0.8, speed: 10, life: 0.24, g: 0 })
        break
      case 'shotEnd':
        if (e.why === 'fade') fx.puff(x, up, 0.1, 'dust')
        else if (e.why !== 'tank' && e.why !== 'base') {
          fx.star(x, up, e.kind === 'charged' ? 0.9 : 0.45, TEAMS[e.owner]?.ramp ?? 'gold', { n: 8, life: 0.14 })
          fx.sparks(x, up, 7, TEAMS[e.owner]?.ramp ?? 'gold', { angle: a + PI, spread: 1, speed: 7, life: 0.24 })
          stage.light(x, up, TEAMS[e.owner]?.light ?? '#ffd24a', 1.8, 0.8, 0.15)
        }
        break
      case 'shotClash':
        fx.star(x, up, 0.9, 'white', { life: 0.2 })
        fx.ring(x, up, 1.2, 'gold', { thick: 4 })
        fx.sparks(x, up, 10, 'fire', { speed: 11, g: 0 })
        fx.sparks(x, up, 10, 'ice', { speed: 11, g: 0 })
        word('抵銷', x, y + 0.7, 15)
        break
      case 'deflect':
        fx.star(x, up, 1.2, 'white', { life: 0.2 })
        fx.slash(x, up, { from: (a * 180) / PI - 80, to: (a * 180) / PI + 80, r: 1.1, width: 0.4, ramp: c, life: 0.24 })
        fx.ring(x, up, 1.8, c, { thick: 5 })
        fx.glow(x, up, 2.2, c, { light: 1.5 })
        fx.sparks(x, up, 22, 'white', { angle: a, spread: 0.5, speed: 17, life: 0.3, g: 0 })
        word(e.n > 1 ? `反彈×${e.n}` : '反彈！', x, y + 1.1, Math.min(30, 20 + e.n * 2), e.id)
        stage.shake(0.34)
        stage.split(0.9)
        break
      case 'ram':
        fx.star(x, up, 1.2, c, { life: 0.2 })
        fx.dust(x, y - 0.1, 9, 1.1, world.theme.dust)
        break
      case 'clash':
        fx.star(x, up, 1.8, 'white', { n: 16, life: 0.26 })
        fx.ring(x, up, 2.6, 'gold', { life: 0.4, thick: 7 })
        fx.glow(x, up, 3, 'gold', { light: 1.6 })
        fx.sparks(x, up, 20, 'fire', { angle: PI, spread: 1, speed: 16, g: 0 })
        fx.sparks(x, up, 20, 'ice', { angle: 0, spread: 1, speed: 16, g: 0 })
        word('硬碰硬！', x, y + 1.2, 24)
        stage.shake(0.6)
        stage.split(0.9)
        break
      case 'slam':
        fx.dust(x, y - 0.1, 7, 0.9, world.theme.dust)
        fx.star(x, up, 0.7, 'gold', { life: 0.16 })
        stage.shake(0.16 + e.k * 0.2)
        break
      case 'shieldBreak':
        fx.ring(x, up, 1.4, 'ice', { thick: 6 })
        fx.star(x, up, 1.1, 'ice', { life: 0.22 })
        chunks(x, up, 16, 'ice', 6, 5)
        word('擋下！', x, y + 1, 19, 1)
        break
      case 'blocked': fx.ring(x, up, 0.7, 'white', { life: 0.2 }); break
      case 'land':
        fx.dust(x, y - 0.2, 8, 0.8, world.theme.dust)
        stage.shake(0.1)
        break
      case 'take': {
        const it = ITEMS[e.kind]
        fx.ring(x, up, 1.4, it.ramp, { thick: 5 })
        fx.glow(x, up, 2, it.ramp, { light: 1.2 })
        fx.sparks(x, up, 18, it.ramp, { angle: PI / 2, spread: 1.2, speed: 7, life: 0.5, g: 5 })
        word(it.name, x, y + 1, 18, e.id)
        break
      }
      case 'lastStand':
        dim = 1
        fx.star(x, up, 3.4, c, { n: 20, life: 0.4 })
        fx.ring(x, y, mx(e.r), 'white', { life: 0.4, thick: 8 })
        fx.ring(x, y, mx(e.r) * 1.15, c, { life: 0.65, thick: 12 })
        fx.pillar(x, y, 12, 2.6, PI / 2, c, 0.9)
        fx.sparks(x, up, 40, c, { speed: 20, life: 0.6, g: 0 })
        stage.shake(0.8)
        stage.flash(0.35, team.light)
        break
      case 'repair':
        fx.ring(x, y, 2.2, 'gold', { thick: 6 })
        fx.pillar(x, y - 0.3, 3, 1.6, PI / 2, 'gold', 0.5)
        if (e.n > 0) text(`+${e.n}`, x, y + 0.9, { size: 20, top: '#f0ffd0', bottom: '#7ad85a' })
        break
      case 'respawn':
        me.spawn(s.tanks[e.id])
        fx.pillar(x, y - 0.4, 6, 1.5, PI / 2, c, 0.5)
        fx.ring(x, y, 1.8, c, { life: 0.45, squash: 0.75, thick: 5 })
        fx.glow(x, up, 2.4, c, { life: 0.5, light: 1.4 })
        break
      case 'super':
        dim = 2
        fx.star(x, up, 2.8, c, { n: 18, life: 0.45 })
        fx.ring(x, up, 5, c, { life: 0.6, thick: 9 })
        fx.ring(x, up, 2.8, 'white', { life: 0.4, thick: 6 })
        fx.pillar(x, y, 12, 1.8, PI / 2, c, 0.7)
        for (let i = 0; i < 5; i += 1) fx.bolt(x + fx.R(-2.5, 2.5), 1.4, x + fx.R(-0.4, 0.4), up, team.light, { w: 3, life: 0.25 + i * 0.06 })
        stage.shake(0.6)
        stage.flash(0.3, team.light)
        break
      case 'gaugeFull':
        fx.ring(x, up, 1.7, 'gold', { life: 0.45, thick: 5 })
        fx.glow(x, up, 2, 'gold', { life: 0.45, light: 1.2 })
        fx.sparks(x, up, 20, 'gold', { speed: 7, life: 0.5, g: 2 })
        break
      default:
    }
  }

  const put = (name, i, x, y, z) => { const s = items.take().frame(name, i).at(x, y).flash('#ffffff', 0); s.mesh.renderOrder = z; s.u.rot.value = 0; return s }

  function drawProps(dt) {
    items.begin(); shades.begin(); marks.begin()
    const mark = (x, y, w, h, a, color) => { const q = marks.take().size(w, h).at(mx(x), my(y)).color(color); q.u.a.value = a; q.u.t.value = now }
    // 等待重生：在選好的位置縮小光圈，歸位時剛好重生
    for (const t of sim.tanks) {
      if (t.alive || sim.phase !== 'fight') continue
      const s = level.spawns[t.id][t.spawn]
      const k = Math.max(0, t.dead / RULES.respawn)
      mark(s.x, s.y, 50 + k * 60, 44 + k * 52, 0.5, TEAMS[t.id].main)
      stage.light(mx(s.x), my(s.y), TEAMS[t.id].light, 1.8, 0.7)
    }
    for (const m of sim.mines) {
      const on = m.arm <= 0 && Math.sin(now * 9) > 0
      put(`mine${m.owner + 1}`, on ? 1 : 0, mx(m.x), my(m.y), 18)
      if (on) stage.light(mx(m.x), my(m.y), TEAMS[m.owner].light, 1, 0.5)
    }
    for (const b of sim.barrels) {
      const lit = b.fuse >= 0
      shades.take().at(mx(b.x) + 0.05, my(b.y) - 0.1)
      put('barrel', 0, mx(b.x) + (lit ? Math.sin(now * 80) * 0.05 : 0), my(b.y), 20 + b.y).flash('#fff0a0', lit && Math.sin(now * 50) > 0 ? 0.8 : 0)
    }
    for (const c of sim.crates) {
      const x = mx(c.x)
      const y = my(c.y)
      const fall = Math.max(0, c.fall / 2)
      if (!fall && c.ttl < 4 && Math.floor(c.ttl * 6) % 2) continue
      shades.take().at(x, y - 0.12)
      if (fall) mark(c.x, c.y, 44 + fall * 46, 40 + fall * 40, 0, ITEMS[c.kind].color)
      const h = y + fall * 6 + (fall ? 0 : Math.round(Math.sin(now * 4) * 1.5) / 40 + 0.05)
      const z = fall ? 990 : 20 + c.y
      put('crate', 0, x, h, z)
      put(c.kind, 0, x, h + 0.42, z + 0.1)
      if (fall) put('chute', 0, x, h + 0.75, z - 0.1)
      stage.light(x, y, ITEMS[c.kind].color, 1.4, 0.35)
    }
    for (const m of sim.meteors) {
      if (m.wait > 0) continue
      const k = Math.max(0, m.fall / 0.85)
      const team = TEAMS[m.owner]
      mark(m.x, m.y, 100, 90, 1 - k, '#ff4a3c')
      const x = mx(m.x) - k * 4.6
      const y = my(m.y) + k * 13
      put('meteor', Math.floor(now * 16), x, y, 1010)
      stage.light(x, y, team.light, 3, 1)
      if (dt > 0) for (let i = 0; i < 3; i += 1) {
        fx.dot({ x: x + fx.R(-0.3, 0.3), y: y + fx.R(-0.2, 0.4), vx: fx.R(-2.4, -0.6), vy: fx.R(2, 6), life: fx.R(0.2, 0.45), size: fx.R(4, 9), ramp: i ? 'fire' : team.ramp, glow: 0.5 })
      }
    }
    items.end(); shades.end(); marks.end()
  }

  function drawShots(dt, alpha) {
    shells.begin()
    for (const s of sim.shots) {
      const x = mx(lerp(s.px ?? s.x, s.x, alpha))
      const y = my(lerp(s.py ?? s.y, s.y, alpha)) + 0.25
      const a = Math.atan2(-s.vy, s.vx)
      const big = s.kind === 'charged' || s.bonus > 0
      const team = TEAMS[s.owner]
      const it = ITEMS[s.kind]
      const r = s.r * (big ? 2.1 : 1.8)
      shells.take().size(r * (s.kind === 'pierce' ? 2.8 : s.kind === 'homing' ? 2 : 1.6) + 3, r + 3).at(x, y, a).color(s.kind === 'pierce' ? it.color : team.main)
      stage.light(x, y, it?.color ?? team.light, big ? 2.6 : 1.6, big ? 1 : 0.6)
      if (dt <= 0) continue
      const ramp = s.kind === 'pierce' ? 'violet' : big ? 'gold' : team.ramp
      // 拖尾依實際移動距離鋪滿，不同更新率看起來一樣密
      const len = (Math.hypot(s.vx, s.vy) / TILE) * dt
      const n = Math.min(6, Math.max(1, Math.round(len / 0.12)))
      for (let i = 0; i < n; i += 1) {
        const k = ((i + Math.random()) / n) * len
        fx.dot({ x: x - Math.cos(a) * (k + 0.12), y: y - Math.sin(a) * (k + 0.12) + fx.R(-0.04, 0.04), life: big ? 0.26 : 0.17, size: r * 0.6, ramp, glow: 0.6 })
      }
      if (s.kind === 'homing' && Math.random() < dt * 30) fx.puff(x, y, 0.1, 'dust', { life: 0.5 })
      if (big && Math.random() < dt * 40) fx.sparks(x, y, 1, 'gold', { angle: a + PI, spread: 0.6, speed: 5, g: 0 })
    }
    shells.end()
  }

  // 手機鏡頭跟著自己，稍微偏向對手；左右可以超出場地，角落的坦克才不會被按鍵蓋住
  function follow(s) {
    const [me, foe] = s.tanks
    const lean = (a, b, k, max) => a + Math.max(-max, Math.min(max, (b - a) * k))
    const h = NEAR / 80
    const w = (h * stage.vw) / stage.vh
    const roomX = Math.max(0, FIELD_W / TILE / 2 + 3.4 - w)
    const x = lean(mx(me.x), mx(foe.x), 0.3, 3)
    const y = lean(my(me.y), my(foe.y), 0.25, 1.4)
    const over = s.phase === 'over'
    stage.look(over ? CX : Math.max(CX - roomX, Math.min(CX + roomX, x)), over ? CY : Math.max(-FIELD_H / TILE - 1.5 + h, Math.min(1.1 - h, y)), over ? VIEW : NEAR, 5)
  }

  function frame(s, dt, alpha, real) {
    if (s !== sim || s.level !== level) setup(s)
    now += dt
    dim = Math.max(0, dim - dt)
    hot += ((s.frenzy ? 1 : 0) - hot) * (1 - Math.exp(-dt * 1.2))
    const k = 1 - Math.min(1, dim * 1.4) * (calm ? 0.25 : 0.5)
    const [r, g, b] = world.theme.ambient
    stage.uniforms.ambient.value.setRGB(r * k * (1 + hot * 0.1), g * k * (1 - hot * 0.08), Math.min(1.1, b * (k * 0.8 + 0.2)) * (1 - hot * 0.1))

    world.update(s, dt, now)
    s.tanks.forEach((t, i) => tanks[i].update(t, dt, alpha, now, fx))
    drawProps(dt)
    drawShots(dt, alpha)
    s.bases.forEach((q, i) => {
      domes[i].show(q.guard > 0).at(mx(q.x), my(q.y) + 0.15).u.a.value = Math.min(1, q.guard * 2)
      shown[i] = lerp(shown[i], q.hp, 1 - Math.exp(-dt * 5))
      const bar = baseBars[i].show(q.hp > 0).at(Math.max(0.75, Math.min(24.25, mx(q.x))), my(q.y) - 0.68)
      bar.u.hp.value = q.hp / 100
      bar.u.old.value = shown[i] / 100
    })
    // 環境粒子
    mote -= dt
    while (mote < 0) {
      mote += 0.12
      fx.dot({ x: fx.R(0, 25), y: fx.R(-13, 1), vx: fx.R(-0.8, 0.2), vy: fx.R(-0.4, 0.4) + hot, sway: 2, life: fx.R(1.4, 3), size: 1.6, ramp: hot > 0.4 && Math.random() < 0.6 ? 'fire' : world.theme.mote, glow: 0.5 })
    }
    if (isTouch) follow(s)
    fx.update(dt)
    stage.render(dt, real)
  }

  if (first) setup(first)
  return { stage, event, frame, ready: stage.loaded(), reset: setup, resize: stage.resize, dispose: stage.dispose }
}
