// 把模擬狀態畫成像素畫面，並把事件轉成特效。規則不依賴這裡，整個檔案可以替換。
import { createPixelStage, GLSL } from '@/shared/pixel/stage'
import { createSpriteKit } from '@/shared/pixel/sprite'
import { createPixelFx } from '@/shared/pixel/fx'
import { createSway } from '@/shared/pixel/swing'
import { assetUrl } from '@/utils/assetUrl'
import { bounceInside, cellX, cellY, D, eachCell, floating, preview, RAINBOW, RULES, settle, STONE, trace } from '../sim'
import { COLORS, createAtlas, STONE_RAMP } from './art'
import ember from './d1.json'
import frost from './d2.json'

const TEAM = ['fire', 'ice']
const LIGHT = ['#ff9a70', '#7fd8ff']
const LEFT = (id) => (id ? RULES.wall : -RULES.wall - RULES.cols * D)
const rampOf = (c) => COLORS[c]?.ramp ?? STONE_RAMP
const nameOf = (c) => (c === STONE ? 'stone' : `b${c}`)
const DANGER_Y = RULES.top - RULES.danger * RULES.rowH - 0.08
const meterX = (id) => (id ? 1 : -1) * 0.28
const art = (n) => assetUrl(`/assets/G14/pixel/${n}.png`)
// 小龍動作的播放速度（格／秒）
const FPS = { idle: 7, fire: 14, cheer: 10, hurt: 8, panic: 10, breath: 9, lose: 3 }

export function createView(THREE, canvas, { calm = false } = {}) {
  const stage = createPixelStage(THREE, canvas, { calm, bloom: 0.34 })
  const kit = createSpriteKit(stage)
  const fx = createPixelFx(stage)
  const atlas = createAtlas(stage)
  const make = (z, lit = true) => kit.sprite(atlas, { z, lit })
  const { R } = fx

  // 物件池：用完收回，不重複建立材質
  function createPool(z) {
    const free = []
    return {
      get(name) { const s = free.pop() ?? make(z); s.u.alpha.value = 1; s.u.rot.value = 0; s.u.scale.value.set(1, 1); s.flash('#ffffff', 0); return s.frame(name).show(true) },
      put(s) { s.show(false); free.push(s) }
    }
  }
  const bubbles = createPool(10)
  const marks = createPool(11)
  const loose = createPool(20)

  // 背景沿用平台爭霸的月夜遠景，壓暗後不和泡泡搶顏色
  const sky = kit.image(assetUrl('/assets/G19/pixel/sky.png'), 1000, 620, { z: -50 })
  sky.u.scale.value.set(1.15, 1.15) // 手機畫面較寬，左右要多留一點
  const hills = kit.image(assetUrl('/assets/G19/pixel/mid.png'), 1200, 620, { z: -40 })

  // 半透明色塊：危險線、危險時的紅光
  function block(w, h, z, body) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { t: { value: 0 }, a: { value: 0 }, k: { value: 0 } },
      vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 v; uniform float t, a, k; ${GLSL} ${body}`
    }))
    m.scale.set(w, h, 1)
    m.renderOrder = z
    m.frustumCulled = false
    stage.scene.add(m)
    return m
  }

  const sides = [0, 1].map((id) => {
    const cx = LEFT(id) + (RULES.cols * D) / 2
    const sgn = id ? 1 : -1
    const s = {
      id, cx, cells: new Map(), recoil: 0, jump: 0, hurt: 0, cheer: 0, meter: 0, wobble: 0, blink: 0,
      frame: make(-10, false).frame('frame').at(cx, RULES.top + 0.15),
      glow: block(RULES.cols * D, 9.3, 5, 'void main(){ float e = max(abs(v.x - .5)*2., 1. - v.y); float g = ditherStep(pow(e, 3.)*a, 6.); gl_FragColor = vec4(vec3(1.,.12,.2)*g, g*.4); }'),
      line: block(RULES.cols * D, 0.1, 6, 'void main(){ if (fract(v.x*16. - t) > .55 && k <= 0.) discard; vec3 c = v.x < k ? vec3(1.,.95,.6) : vec3(1.,.25,.35); gl_FragColor = vec4(c*a, a); }'),
      pillars: kit.image(art('frame'), 248, 408, { z: 19, normal: true }).at(cx, 5),
      base: kit.image(art('base'), 100, 64, { z: 12, normal: true }).at(cx, 0.52),
      cannon: kit.image(art('cannon'), 56, 84, { z: 13, normal: true }),
      current: make(15), next: make(15),
      frost: make(18, false).frame('frost').show(false),
      dragon: kit.sprite(kit.sheet(art(`d${id + 1}`), id ? frost : ember), { z: 14 }),
      anim: 'idle', animT: 0,
      // 小龍的彈跳、被砸時的歪斜，以及砲管後座
      hop: createSway({ stiff: 260, damp: 15, max: 0.4 }), lean: createSway({ stiff: 220, damp: 13, max: 0.36 }), back: createSway({ stiff: 420, damp: 24, max: 0.4 }), was: 0,
      dots: Array.from({ length: 30 }, () => make(8, false).frame('dot')),
      ghost: make(8),
      splats: Array.from({ length: 5 }, (_, i) => make(30, false).frame('splat').at(cx + [-1.7, 1.5, -0.2, -1.4, 1.7][i], [5.2, 6.4, 4.2, 7.6, 3.6][i])),
      shots: new Map(), aim: { key: '', pop: new Set(), fall: new Set() },
      stones: Array.from({ length: 20 }, () => make(16, false).frame('mini'))
    }
    s.glow.position.set(cx, 4.95, 0)
    s.line.position.set(cx, DANGER_Y, 0)
    s.dragonX = cx + sgn * 1.85
    return s
  })
  const orb = kit.image(art('orb'), 64, 64, { z: 21, normal: true })
  let ghosts = [] // 等待破裂或正在掉落的泡泡
  let flying = [] // 飛向對手的攻擊
  let clock = 0
  let hot = 0

  const burst = (x, y, color, big = false) => {
    const c = rampOf(color)
    fx.ring(x, y, big ? 0.8 : 0.55, c, { life: 0.26, thick: 4 })
    fx.star(x, y, big ? 0.65 : 0.42, c, { n: 8, life: 0.16 })
    fx.sparks(x, y, big ? 9 : 6, c, { speed: 6, life: 0.38, g: 12 })
  }
  // 撞擊讓附近的泡泡彈開再回位
  function ripple(s, x, y, power) {
    for (const v of s.cells.values()) {
      const dx = v.x - x
      const dy = v.y - y
      const d = Math.hypot(dx, dy) || 1
      if (d > 2.4) continue
      const k = (power * (1 - d / 2.4)) / d
      v.vx += dx * k
      v.vy += dy * k
    }
  }
  const reset = () => {
    for (const s of sides) {
      for (const v of s.cells.values()) release(v)
      s.cells.clear()
      for (const p of s.shots.values()) bubbles.put(p)
      s.shots.clear()
      Object.assign(s, { meter: 0, hurt: 0, cheer: 0 })
    }
    ghosts.forEach((g) => loose.put(g.spr))
    ghosts = []
    flying = []
  }
  // 目前瞄準會破裂與會掉落的泡泡；落點沒變就沿用
  function aimAt(s, b, cell) {
    const key = cell ? `${cell}|${b.current}|${s.cells.size}|${b.parity}|${b.shots.length}` : ''
    if (key === s.aim.key) return s.aim
    const pop = cell ? preview(b, cell, b.current) : new Set()
    const gone = new Set()
    if (pop.size) eachCell(b, (c, r, i) => { if (pop.has(c.id)) gone.add(r * 100 + i) })
    const fall = new Set(gone.size ? floating(b, gone).map(([r, c]) => b.rows[r][c].id) : [])
    s.aim = { key, pop, fall, color: cell ? settle(b, ...cell, b.current) : 0 }
    return s.aim
  }
  function release(v) { bubbles.put(v.spr); if (v.mark) marks.put(v.mark) }
  function send(e, team) {
    const to = { x: meterX(1 - e.id), y: 1.4 }
    for (let i = 0; i < Math.min(8, e.n); i += 1) flying.push({ x: e.x + R(-0.4, 0.4), y: e.y + R(-0.3, 0.3), x0: e.x, y0: e.y, to, t: -i * 0.05, bend: R(-1.6, 1.6), ramp: team, side: 1 - e.id })
  }

  return {
    stage,
    ready: stage.loaded(),
    resize: stage.resize,
    // 螢幕位置 → 場上座標（觸控瞄準用）
    at(clientX, clientY) {
      const b = canvas.getBoundingClientRect()
      return [stage.cam.x + ((clientX - b.left) / b.width - 0.5) * (stage.vw / stage.ppm), stage.cam.y + (0.5 - (clientY - b.top) / b.height) * (stage.vh / stage.ppm)]
    },
    reset,
    dispose: () => { atlas.map.dispose(); atlas.normal.dispose(); stage.dispose() },
    event(e, sim) {
      const s = sides[e.id]
      switch (e.type) {
        case 'shoot':
          s.recoil = 1
          s.firing = 0.3
          s.animT = 0
          if (e.fire) s.breath = 0.75
          s.hop.push(e.fire ? 5 : 2.4)
          s.back.push(e.fire ? 13 : 8)
          fx.sparks(e.x + Math.sin(e.angle) * 0.7, e.y + Math.cos(e.angle) * 0.7, e.fire ? 40 : 7, e.fire ? 'fire' : rampOf(e.color), { angle: Math.PI / 2 - e.angle, spread: 0.5, speed: e.fire ? 16 : 8, life: 0.25 })
          if (e.fire) { stage.shake(0.4); fx.glow(e.x, e.y, 3, 'fire', { life: 0.5, light: 1.2 }); fx.ring(e.x, e.y, 2, 'fire', { life: 0.4 }) }
          break
        case 'bank': fx.text('反彈 +1', e.x, e.y + 0.9, { size: 20, life: 0.9 }); fx.star(e.x, e.y, 0.9, 'gold', { n: 10 }); break
        case 'rainbow': fx.ring(s.cx, 0.6, 1.3, 'gold', { life: 0.4 }); ['fire', 'gold', 'ice', 'violet'].forEach((ramp) => fx.sparks(s.cx - (e.id ? 1 : -1) * 1.25, 0.42, 7, ramp, { speed: 6, life: 0.5 })); break
        case 'quake':
          s.hop.push(9)
          s.lean.push(e.id ? 6 : -6)
          s.cheer = 0.6
          ripple(s, s.cx, 1.5, 6)
          for (const v of s.cells.values()) v.vy += R(3, 6)
          for (let i = 0; i < 9; i += 1) fx.puff(LEFT(e.id) + (i + 0.4) * D * 0.92, 0.2, 0.3, 'dust', { vy: R(1, 3) })
          fx.ring(s.cx, 0.6, 2.8, TEAM[e.id], { life: 0.45, thick: 6 })
          fx.glow(s.cx, 0.8, 3, TEAM[e.id], { life: 0.4, light: 1 })
          stage.shake(0.4)
          break
        case 'save': s.cheer = 1.2; fx.ring(s.cx, 4, 3.2, 'gold', { life: 0.5, thick: 6 }); fx.sparks(s.cx, 4, 40, 'gold', { speed: 11, life: 0.7 }); fx.text('逆轉', s.cx, 4, { size: 30, life: 1.2 }); break
        case 'fizzle': if (!e.fire) burst(e.x, e.y, e.color); break
        case 'swap': s.hop.push(1.8); fx.ring(s.cx, RULES.muzzleY, 0.5, 'white', { life: 0.18, thick: 3 }); break
        case 'bounce': fx.sparks(e.x, e.y, 5, 'white', { speed: 5, life: 0.2 }); break
        case 'stick':
          ripple(s, e.x, e.y, 4.2)
          fx.puff(e.x, e.y, 0.14, 'white', { life: 0.2 })
          break
        case 'pop': {
          // 由命中點往外依序破裂
          for (const c of e.cells) ghosts.push({ ...c, kind: 'pop', delay: Math.min(0.42, Math.hypot(c.x - e.x, c.y - e.y) * (e.fire ? 0.02 : 0.085)), spr: loose.get(nameOf(c.color)).flash('#ffffff', 0.45) })
          const n = e.cells.length
          ripple(s, e.x, e.y, 3 + Math.min(8, n))
          fx.glow(e.x, e.y, 1.4 + Math.min(2.4, n * 0.2), rampOf(e.cells[0].color), { life: 0.3, light: 1 })
          if (n >= 5) { stage.shake(Math.min(0.4, n * 0.035)); s.jump = 1 }
          if (n >= 4 || e.combo > 1) fx.text(String(n), e.x, e.y + 0.3, { size: Math.min(28, 18 + n), top: rampOf(e.cells[0].color)[0], bottom: rampOf(e.cells[0].color)[1] })
          break
        }
        case 'drop':
          for (const c of e.cells) ghosts.push({ ...c, side: e.id, kind: 'drop', delay: 0.08, vx: R(-1.6, 1.6), vy: R(1.5, 3.4), spr: loose.get(nameOf(c.color)) })
          if (e.cells.length >= 4) { stage.shake(0.2); s.jump = 1; fx.text(`+${e.cells.length}`, s.cx, 3.4, { size: 24, life: 1 }) }
          break
        case 'item': {
          const foe = sides[1 - e.id]
          if (e.item === 'bolt') { for (let i = 0; i < 3; i += 1) fx.bolt(LEFT(e.id), e.y, LEFT(e.id) + RULES.cols * D, e.y, '#fff6a0', { w: 4, life: 0.3 }); fx.glow(e.x, e.y, 3, 'gold') }
          if (e.item === 'bomb') { fx.star(e.x, e.y, 1.7, 'fire', { n: 14, life: 0.3 }); fx.ring(e.x, e.y, 1.9, 'fire'); fx.glow(e.x, e.y, 3, 'fire'); for (let i = 0; i < 6; i += 1) fx.puff(e.x + R(-0.7, 0.7), e.y + R(-0.7, 0.7), 0.3); stage.shake(0.35) }
          if (e.item === 'ink') { foe.hurt = 1; foe.splats.forEach((p) => fx.sparks(p.mesh.position.x, p.mesh.position.y, 10, 'violet', { speed: 6 })) }
          if (e.item === 'ice') { foe.hurt = 1; fx.ring(foe.cx, RULES.muzzleY, 1.6, 'ice'); fx.sparks(foe.cx, RULES.muzzleY, 26, 'ice', { speed: 8 }); fx.glow(foe.cx, RULES.muzzleY, 2.4, 'ice') }
          break
        }
        case 'thaw': fx.sparks(e.x, e.y, 24, 'ice', { speed: 9 }); break
        case 'attack': send(e, TEAM[e.id]); s.cheer = 0.5; break
        case 'cancel':
          fx.ring(meterX(e.id), 1.3, 1, 'gold', { life: 0.3 })
          fx.star(meterX(e.id), 1.3, 0.8, 'gold')
          fx.sparks(meterX(e.id), 1.3, 14, STONE_RAMP, { speed: 8 })
          break
        case 'rain':
          e.cells.forEach((c, i) => { s.rising ??= new Map(); s.rising.set(c.id, -i * 0.035) })
          s.hurt = 1
          stage.shake(0.12 + e.n * 0.04)
          break
        case 'row': s.wobble = 0; stage.shake(0.12); for (let i = 0; i < 8; i += 1) fx.puff(LEFT(e.id) + (i + 0.5) * D, RULES.top - 0.1, 0.16, 'dust', { vy: -1 }); break
        case 'rowSoon': s.wobble = 1; break
        case 'gaugeFull': fx.ring(s.cx, 1, 2.2, 'gold', { life: 0.5 }); fx.sparks(s.cx, 1, 30, 'gold', { speed: 9, life: 0.6, g: 4 }); fx.glow(s.cx, 1, 2.6, 'gold', { life: 0.5 }); break
        case 'fireEnd': fx.star(e.x, e.y, 1.8, 'fire', { n: 16, life: 0.35 }); fx.ring(e.x, e.y, 2.6, 'fire', { life: 0.45, thick: 6 }); fx.glow(e.x, e.y, 4, 'fire', { life: 0.5, light: 1.2 }); stage.shake(0.5); stage.split(1.4); break
        case 'allClear': fx.ring(e.x, e.y, 4, 'gold', { life: 0.7, thick: 8 }); fx.sparks(e.x, e.y, 70, 'gold', { speed: 14, life: 0.9 }); fx.glow(e.x, e.y, 5, 'gold', { life: 0.7 }); s.cheer = 2; break
        case 'orb': fx.ring(e.x, e.y, 1.6, 'violet', { life: 0.5 }); fx.star(e.x, e.y, 1.2, 'violet'); break
        case 'orbHit':
          // 泡泡從石框的缺口衝出去撞球，在球上碎開，看得出去了哪裡
          if (!e.fire) ghosts.push({ kind: 'strike', t: 0, x0: e.from.x, y0: e.from.y, x: e.x, y: e.y, color: e.color, delay: 0, spr: loose.get(nameOf(e.color)) })
          fx.text('命中', e.x, e.y + 0.7, { size: 20, life: 0.8 })
          fx.star(e.x, e.y, 1.1, TEAM[e.id]); fx.ring(e.x, e.y, 1.3, TEAM[e.id]); fx.sparks(e.x, e.y, 18, TEAM[e.id], { angle: e.id ? Math.PI : 0, spread: 0.7, speed: 12 }); fx.glow(e.x, e.y, 2.4, TEAM[e.id]); stage.shake(0.25); orb.flash('#ffffff', 1); break
        case 'orbTick': fx.text(String(e.n), 0, sim.orb ? sim.orb.y + 0.7 : 5, { size: 24, top: '#ffffff', bottom: '#ff7ac0' }); break
        case 'orbBurst': fx.star(e.x, e.y, 2.4, 'fire', { n: 16, life: 0.4 }); fx.ring(e.x, e.y, 3, 'violet', { life: 0.5, thick: 7 }); fx.glow(e.x, e.y, 4, 'fire', { life: 0.5, light: 1.3 }); fx.sparks(e.x, e.y, 40, 'fire', { speed: 14 }); stage.shake(0.6); stage.split(1.6); break
        case 'danger': stage.shake(0.3); s.hurt = 1; break
        case 'collapse': for (const c of e.cells) ghosts.push({ ...c, side: e.id, kind: 'drop', delay: R(0, 0.5), vx: R(-3, 3), vy: R(1, 5), spr: loose.get(nameOf(c.color)) }); s.hurt = 3; break
        case 'roundEnd': if (e.winner >= 0) { sides[e.winner].cheer = 3; for (let i = 0; i < 5; i += 1) fx.ring(sides[e.winner].cx, 5, 3, TEAM[e.winner], { delay: i * 0.15, life: 0.6 }) } stage.shake(0.8); stage.flash(0.4); break
        case 'roundStart': reset(); break
        default:
      }
    },
    frame(sim, dt, alpha, real) {
      clock += dt
      hot += ((sim.hurry ? 1 : 0) - hot) * (1 - Math.exp(-dt * 2))
      sky.at(stage.snap(Math.sin(clock * 0.05) * 1.2), 4.4).u.mul.value.set(0.72 + hot * 0.3, 0.72 - hot * 0.2, 0.78 - hot * 0.2)
      hills.at(stage.snap(Math.sin(clock * 0.05) * 2), 4.2).u.mul.value.set(0.7 + hot * 0.2, 0.7 - hot * 0.15, 0.78 - hot * 0.15)
      // 飄浮的小氣泡
      if (Math.random() < dt * 5) fx.dot({ x: R(-9, 9), y: -0.2, vy: R(0.5, 1.3), sway: 3, life: R(2, 5), size: 2, ramp: hot > 0.4 ? 'fire' : 'ice', glow: 0.7 })
      const live = sim.phase === 'fight' && sim.between <= 0

      sides.forEach((s, id) => {
        const b = sim.boards[id]
        const sgn = id ? 1 : -1
        const shake = s.wobble && b.warned ? Math.round(Math.sin(clock * 60)) / 40 : 0
        // ---- 泡泡：每顆都有彈簧位移 ----
        const path = live && b.ice <= 0 ? trace(b, b.angle, sim.orb) : null
        const inked = b.ink > 0
        const aim = aimAt(s, b, inked || b.reload > 0.12 ? null : path?.cell)
        const beat = 0.5 + Math.sin(clock * 9) * 0.5
        const seen = new Set()
        eachCell(b, (cell, r, c) => {
          seen.add(cell.id)
          let v = s.cells.get(cell.id)
          if (!v) {
            v = { spr: bubbles.get(nameOf(cell.color)), mark: cell.item ? marks.get(cell.item) : null, ox: 0, oy: 0, vx: 0, vy: 0, color: cell.color }
            const rise = s.rising?.get(cell.id)
            if (rise !== undefined) { v.rise = rise; s.rising.delete(cell.id) }
            s.cells.set(cell.id, v)
          }
          if (v.color !== cell.color) { v.color = cell.color; v.spr.frame(nameOf(cell.color)) }
          v.x = cellX(b, r, c)
          v.y = cellY(b, r)
          const step = Math.min(dt, 0.033)
          v.vx += (-v.ox * 420 - v.vx * 17) * step
          v.vy += (-v.oy * 420 - v.vy * 17) * step
          v.ox += v.vx * step
          v.oy += v.vy * step
          let up = 0
          if (v.rise !== undefined) {
            v.rise += dt / 0.24
            up = -(1 - Math.min(1, Math.max(0, v.rise))) * 9
            if (v.rise >= 1) { v.rise = undefined; ripple(s, v.x, v.y, 3); fx.puff(v.x, v.y - 0.2, 0.18) }
          }
          v.spr.at(v.x + v.ox + shake, v.y + v.oy + up)
          v.mark?.at(v.x + v.ox + shake + 0.2, v.y + v.oy - 0.2)
          // 會破的亮白、會跟著掉的泛金，讓玩家發射前就看得到結果
          if (aim.pop.has(cell.id)) v.spr.flash('#ffffff', 0.2 + beat * 0.35)
          else if (aim.fall.has(cell.id)) v.spr.flash('#ffd850', 0.15 + beat * 0.3)
          else v.spr.flash('#ffffff', cell.item ? 0.12 + Math.sin(clock * 6 + cell.id) * 0.12 : 0)
        })
        for (const [k, v] of s.cells) if (!seen.has(k)) { release(v); s.cells.delete(k) }

        // ---- 飛行中的泡泡 ----
        const flightIds = new Set()
        for (const p of b.shots) {
          flightIds.add(p.id)
          const x = p.px + (p.x - p.px) * alpha
          const y = p.py + (p.y - p.py) * alpha
          if (p.fire) {
            for (let i = 0; i < 4; i += 1) fx.dot({ x: x + R(-0.3, 0.3), y: y + R(-0.3, 0.3), vx: R(-2, 2), vy: R(-4, 1), life: R(0.2, 0.5), size: R(3, 8), ramp: 'fire', glow: 0.6 })
            stage.light(x, y, '#ff9a4a', 4, 1.3)
            continue
          }
          if (!s.shots.has(p.id)) s.shots.set(p.id, bubbles.get(nameOf(p.color)))
          s.shots.get(p.id).at(x, y)
          fx.dot({ x, y, life: 0.18, size: 9, ramp: rampOf(p.color), glow: 0.5 })
          stage.light(x, y, COLORS[p.color].hex, 1.8, 0.5)
        }
        for (const [k, spr] of s.shots) if (!flightIds.has(k)) { bubbles.put(spr); s.shots.delete(k) }

        // ---- 輔助線與預計落點；被潑墨時只剩一小段 ----
        const limit = inked ? 1.6 : Infinity
        let walked = -((clock * 1.6) % 0.36) + 0.8
        let n = 0
        // 瞄到搗蛋球時，輔助線穿過石框接到球上，球也跟著亮
        if (path?.orb && !inked) {
          path.points.push([sim.orb.x, path.orbY])
          orb.flash('#ffffff', 0.2 + beat * 0.3)
        }
        if (path) {
          for (let i = 1; i < path.points.length; i += 1) {
            const [x0, y0] = path.points[i - 1]
            const [x1, y1] = path.points[i]
            const len = Math.hypot(x1 - x0, y1 - y0)
            for (; walked < len && n < s.dots.length; walked += 0.36) {
              if (n * 0.36 > limit) break
              const u = walked / len
              s.dots[n].at(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u).flash(rampOf(b.current)[1], 0.7).show(true)
              n += 1
            }
            walked -= len
          }
        }
        for (; n < s.dots.length; n += 1) s.dots[n].show(false)
        s.ghost.show(!!path?.cell && !inked)
        if (path?.cell) { s.ghost.frame(nameOf(b.current === RAINBOW && aim.pop.size ? aim.color : b.current)).at(cellX(b, ...path.cell), cellY(b, path.cell[0])); s.ghost.u.alpha.value = 0.55 }
        s.splats.forEach((p, i) => { p.show(inked); const k = Math.min(1, b.ink) * (1.5 + (i % 3) * 0.3); p.u.scale.value.set(k, k); p.u.rot.value = i * 1.3 })

        // ---- 發射台與小龍 ----
        s.recoil = Math.max(0, s.recoil - dt * 7)
        s.jump = Math.max(0, s.jump - dt * 3)
        s.hurt = Math.max(0, s.hurt - dt * 2)
        s.cheer = Math.max(0, s.cheer - dt)
        const kick = s.back.step(dt)
        if (s.hurt > s.was + 0.3) { s.lean.push(sgn * 5); s.hop.push(3) }
        s.was = s.hurt
        // 發射時場內石磚跟著亮一下
        const lit = 1 + s.recoil * 0.35 + (s.breath > 0 ? 0.5 : 0)
        s.frame.u.mul.value.set(lit, lit, lit)
        const mx = s.cx - Math.sin(b.angle) * kick
        const my = RULES.muzzleY - Math.cos(b.angle) * kick
        s.cannon.at(mx + Math.sin(b.angle) * 0.12, my + Math.cos(b.angle) * 0.12)
        s.cannon.u.rot.value = -b.angle
        const grow = b.shots.length || b.reload <= 0 ? 1 : 1 - Math.min(1, b.reload / RULES.reload) * 0.7
        s.current.frame(nameOf(b.current)).at(mx, my)
        s.current.u.scale.value.set(grow, grow)
        s.next.frame(nameOf(b.next)).at(s.cx - sgn * 1.25, 0.42)
        s.next.u.scale.value.set(0.75, 0.75)
        s.frost.show(b.ice > 0).at(s.cx + (b.ice > 0 ? R(-0.02, 0.02) : 0), 0.95)
        const lost = b.dead
        const won = !lost && (sim.between > 0 || sim.phase === 'over')
        const want = lost ? 'lose' : won ? 'cheer' : s.breath > 0 ? 'breath' : s.hurt > 0.2 || b.ice > 0 ? 'hurt' : s.recoil > 0 || s.firing > 0 ? 'fire' : b.over > 0 ? 'panic' : s.cheer > 0 ? 'cheer' : 'idle'
        s.breath = Math.max(0, (s.breath ?? 0) - dt)
        s.firing = Math.max(0, (s.firing ?? 0) - dt)
        if (want !== s.anim) { s.anim = want; s.animT = 0 }
        s.animT += dt
        const k = Math.floor(s.animT * FPS[want])
        const once = want === 'fire' || want === 'hurt' || want === 'breath'
        if (want === 'idle' && (clock + id * 1.7) % 3.4 < 0.13) s.dragon.frame('blink')
        else s.dragon.frame(want, once ? Math.min(k, s.dragon.count(want) - 1) : k)
        const hop = s.hop.step(dt)
        const lean = s.lean.step(dt)
        s.dragon.at(s.dragonX + lean * 0.5, 0.02 + Math.max(0, hop) + Math.sin(s.jump * Math.PI) * 0.16)
        s.dragon.u.rot.value = -lean
        s.dragon.u.scale.value.set(1 - hop * 0.45, 1 + hop * 0.45)
        s.dragon.u.flip.value = id ? -1 : 1
        if (s.hurt > 0.85 && !lost) s.dragon.flash('#ffffff', 0.7)
        else s.dragon.flash('#ff4a4a', lost ? 0 : Math.min(1, s.hurt) * 0.5)
        if (b.ice > 0) s.dragon.flash('#7fd8ff', 0.45)
        if (b.gauge >= 100 && live && Math.random() < dt * 40) fx.dot({ x: s.dragonX + R(-0.7, 0.7), y: R(0, 1), vy: R(1, 3), life: R(0.3, 0.7), size: 3, ramp: 'fire', glow: 0.7 })

        // ---- 來襲的石頭：越接近落下閃得越快 ----
        const count = b.pending.reduce((a, p) => a + p.n, 0)
        const soon = b.pending[0]?.t ?? 9
        s.meter = Math.max(0, s.meter - dt * 5)
        s.stones.forEach((m, i) => {
          m.show(i < count)
          if (i >= count) return
          m.at(meterX(id) + ((i % 2) - 0.5) * 0.3, 0.3 + Math.floor(i / 2) * 0.36 + s.meter * 0.08)
          m.flash('#ff4050', soon < 1.2 ? (Math.sin(clock * 30) > 0 ? 0.75 : 0) : 0)
        })

        // ---- 危險提示 ----
        const danger = live && b.over > 0 ? 1 : 0
        s.glow.material.uniforms.a.value = danger * (0.45 + Math.sin(clock * 14) * 0.2)
        Object.assign(s.line.material.uniforms.t, { value: clock * 2 })
        s.line.material.uniforms.a.value = danger ? 1 : 0.55
        s.line.material.uniforms.k.value = danger ? 1 - b.over / RULES.grace : 0
      })

      // ---- 破裂與掉落 ----
      ghosts = ghosts.filter((g) => {
        g.delay -= dt
        if (g.kind === 'pop') {
          const k = 1 + Math.max(0, 0.09 - Math.max(0, g.delay)) * 3
          g.spr.at(g.x, g.y).u.scale.value.set(k, k)
          if (g.delay > 0) return true
          burst(g.x, g.y, g.color)
        } else if (g.kind === 'strike') {
          g.t += dt / 0.1
          const u = Math.min(1, g.t)
          const x = g.x0 + (g.x - g.x0) * u
          const y = g.y0 + (g.y - g.y0) * u
          g.spr.at(x, y)
          fx.dot({ x, y, life: 0.2, size: 9, ramp: rampOf(g.color), glow: 0.5 })
          if (g.t < 1) return true
          burst(g.x, g.y, g.color, true)
        } else {
          if (g.delay <= 0) { g.vy -= 26 * dt; g.x += g.vx * dt; g.y += g.vy * dt; bounceInside(g.side, g) }
          g.spr.at(g.x, g.y)
          if (g.y > 0.2) return true
          burst(g.x, 0.25, g.color, true)
        }
        loose.put(g.spr)
        return false
      })
      // ---- 攻擊飛向對手 ----
      flying = flying.filter((f) => {
        f.t += dt / 0.5
        if (f.t < 0) return true
        const u = f.t * f.t
        const x = f.x0 + (f.to.x - f.x0) * u
        const y = f.y0 + (f.to.y - f.y0) * u + Math.sin(u * Math.PI) * (1.2 + f.bend)
        for (let i = 0; i < 2; i += 1) fx.dot({ x: x + R(-0.06, 0.06), y: y + R(-0.06, 0.06), life: 0.3, size: 7, ramp: f.ramp, glow: 0.6 })
        if (f.t < 1) return true
        fx.sparks(f.to.x, f.to.y, 6, f.ramp, { speed: 6, life: 0.25 })
        sides[f.side].meter = 1
        return false
      })

      // ---- 中央搗蛋球 ----
      const o = sim.orb
      orb.show(!!o)
      if (o) {
        const x = o.px + (o.x - o.px) * alpha
        const y = o.py + (o.y - o.py) * alpha
        const pulse = 1 + (o.t < 3 ? Math.abs(Math.sin(clock * 14)) * 0.14 : Math.sin(clock * 5) * 0.03)
        orb.at(x, y).u.scale.value.set(pulse, pulse)
        orb.u.rot.value = Math.sin(clock * 4) * 0.12 - o.lane * 0.12
        orb.u.flash.value.w = Math.max(o.t < 3 && Math.sin(clock * 24) > 0.4 ? 0.4 : 0, orb.u.flash.value.w - dt * 6)
        stage.light(x, y, o.lane ? LIGHT[o.lane > 0 ? 0 : 1] : '#ff8ae0', 3, 0.7)
      }
      fx.update(dt)
      stage.look(0, 4.8, 400, 8)
      stage.render(dt, real)
    }
  }
}
