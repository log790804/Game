// 合成召喚大戰的畫面：上方戰場、下方兩塊合成盤、中間是選到的怪獸說明。
import { createPixelStage } from '@/shared/pixel/stage'
import { createSpriteKit } from '@/shared/pixel/sprite'
import { createPixelFx } from '@/shared/pixel/fx'
import { keyFor } from '@/shared/arcade/solo'
import { assetUrl } from '@/utils/assetUrl'
import { BEASTS, KINDS, nameOf, ROLE, SIZE, skillOf, STAGES } from '../beasts'
import { CELLS, dirOf, FIELD, nextPair, RULES, twinOf } from '../sim'
import { isTouch } from '@/shared/touch/device'
import { ALTAR, cellPos, EVO, GROUND, KEYS, place, restore, seats, VIEW } from '../layout'
import { bindPointer, pointer } from '../pointer'
import { createSkills, RAMP } from './skills'
import { createText } from './text'
import lion from './lion.json'
import turtle from './turtle.json'
import bird from './bird.json'
import deer from './deer.json'
import dragon from './dragon.json'
import iconData from './icons.json'

const DATA = { lion, turtle, bird, deer, dragon }
const art = (n) => assetUrl(`/assets/G25/pixel/${n}.png`)
const TEAM = ['#ff5a5a', '#4aa8ff']
const RANK = ['#8a80b8', '#5fd08a', '#c07aff', '#ffc83a'] // 一到四階的底色
const STEP = ['一階', '二階', '三階', '四階']
const G = GROUND / 40
const ACTORS = RULES.cap * 2 + 8
const back = (t) => { const u = Math.min(1, Math.max(0, t)) - 1; return 1 + u * u * (2.7 * u + 1.7) }

// 手機只有單人，電腦的合成盤不畫出來，位置留給按鍵
const SEATS = isTouch ? [0] : [0, 1]
const F = isTouch ? 2 : 0 // 手機的字放大一點

export function createView(THREE, canvas, { calm, sim: first }) {
  restore()
  const stage = createPixelStage(THREE, canvas, { calm, maxView: 700, buffer: [1024, 720] })
  const kit = createSpriteKit(stage)
  const fx = createPixelFx(stage, { z: 40 })
  const skills = createSkills(stage, fx)
  const label = createText(stage)
  const px = (v) => v / 40
  const colour = (c) => new THREE.Color().setStyle(c, THREE.LinearSRGBColorSpace)
  const tint = new Map([...TEAM, ...RANK, '#ffffff', '#ffc83a'].map((c) => [c, colour(c)]))
  const plane = new THREE.PlaneGeometry(1, 1)

  // 用著色器畫的方塊；p 是相對中心的像素座標，s 是大小
  function quad(w, h, z, uniforms, body) {
    const u = { s: { value: new THREE.Vector2(w, h) }, c: { value: new THREE.Color(1, 1, 1) } }
    for (const k in uniforms) u[k] = { value: uniforms[k] }
    const decl = Object.keys(uniforms).map((k) => `uniform float ${k};`).join('')
    const m = new THREE.Mesh(plane, new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, uniforms: u,
      vertexShader: 'uniform vec2 s; varying vec2 p; void main(){ p = position.xy*s; gl_Position = projectionMatrix*modelViewMatrix*vec4(position.xy*s/40., 0., 1.); }',
      fragmentShader: `uniform vec2 s; uniform vec3 c; ${decl} varying vec2 p; float bayer(vec2 q){ q = mod(floor(q), 4.); return mod(q.x*2. + q.y*3. + mod(q.x*q.y, 2.)*5., 8.)/8.; } void main(){ ${body} }`
    }))
    m.renderOrder = z
    m.frustumCulled = false
    m.visible = false
    stage.scene.add(m)
    return { m, u, at(x, y) { m.position.set(px(Math.round(x)), px(Math.round(y)), 0); return this }, show(v) { m.visible = v; return this }, color(k) { u.c.value.copy(tint.get(k)); return this }, size(a, b) { u.s.value.set(a, b); return this } }
  }

  // ---- 場景 ----
  kit.image(assetUrl('/assets/G19/pixel/sky.png'), 1000, 620, { z: 0 }).at(0, px(40))
  const woods = kit.image(art('woods'), 1000, 150, { z: 1, normal: true }).at(0, G + 1.72)
  woods.u.mul.value.set(1.25, 1.15, 1.2)
  kit.image(art('ground'), 1000, 64, { z: 2, normal: true }).at(0, G - 0.35)
  const dim = quad(1040, 300, 3, { a: 0 }, 'if (a <= 0. || a < bayer(gl_FragCoord.xy)*.35) discard; gl_FragColor = vec4(.05,.02,.14, a);').at(0, GROUND + 140)
  quad(1040, 330, 3, {}, 'float e = s.y*.5 - p.y; float b = mod(floor((p.y + mod(floor(p.x/64.), 2.)*8.)/16.), 2.); gl_FragColor = vec4(e < 3. ? vec3(.07,.04,.14) : mix(vec3(.13,.09,.25), vec3(.15,.11,.29), b), 1.);').at(0, -234).show(true)
  const towers = [0, 1].map((id) => ({ x: -dirOf(id) * FIELD.tower, img: [0, 1, 2].map((k) => kit.image(art(`tower${id + 1}${k}`), 150, 176, { z: 5, normal: true }).show(false)), jolt: 0, fall: 0 }))
  const altars = [0, 1].map((id) => kit.image(art('altar'), ALTAR.w, ALTAR.h, { z: 20, normal: true }).show(SEATS.includes(id)))
  altars.forEach((a, id) => a.edge(TEAM[id], 0.8))

  // ---- 戰場上的怪獸 ----
  const sheets = Object.fromEntries(KINDS.map((k) => [k, kit.sheet(art(k), DATA[k])]))
  const icons = kit.sheet(art('icons'), iconData)
  function dress(s, sheet, name, i) {
    const list = sheet.anims[name]
    const f = list[((i % list.length) + list.length) % list.length]
    s.u.map.value = sheet.map
    s.u.nmap.value = sheet.normal
    s.u.atlas.value.set(sheet.w, sheet.h)
    s.u.rect.value.set(f[0], f[1], f[2], f[3])
    s.u.origin.value.set(f[4], f[5])
  }
  const pool = Array.from({ length: ACTORS }, () => ({
    n: 0,
    foot: quad(40, 14, 6, { on: 1 }, 'float d = length(p/s*2.); if (d > 1.) discard; gl_FragColor = d > .72 ? vec4(c, .95) : vec4(.05,.02,.12, .45);'),
    s: kit.sprite(sheets.lion, { z: 10 }).show(false),
    bubble: quad(60, 60, 17, { k: 1, t: 0 }, 'float d = length(p/s*2.); float h = step(.9, d); float shine = step(.76, d)*step(d, .84)*step(p.x + s.x*.12, 0.)*step(s.y*.05, p.y); if (d > 1. || h + shine < .5) discard; if (h > .5 && k < .5 && sin(atan(p.y,p.x)*7. + t*3.) > k*2.) discard; gl_FragColor = vec4(shine > .5 && h < .5 ? vec3(1.) : vec3(.62,.93,1.), .85);'),
    bar: quad(30, 6, 18, { hp: 1, sh: 0, lag: 1 }, 'vec2 a = s*.5 - abs(p); float u = p.x/(s.x - 2.) + .5; if (min(a.x, a.y) < 1.) { gl_FragColor = vec4(.07,.04,.14, 1.); return; } vec3 k = u < hp ? (p.y > 0. ? mix(c, vec3(1.), .35) : c) : u < lag ? vec3(1.,.95,.8) : vec3(.2,.14,.32); if (u < sh && p.y > 0.) k = vec3(.75,.97,1.); gl_FragColor = vec4(k, 1.);'),
    walk: 0, lag: 1, white: 0, die: 0, seen: false, x: 0, kick: 0
  }))
  const byUnit = new Map()
  function actorOf(u) {
    let a = byUnit.get(u.n)
    if (a) return a
    a = pool.find((q) => !q.n)
    if (!a) return null
    Object.assign(a, { n: u.n, kind: u.kind, stage: u.stage, id: u.id, lane: u.lane, walk: u.n * 0.37, lag: 1, white: 0, die: 0, x: u.x, kick: 0 })
    byUnit.set(u.n, a)
    const z = 10 + u.lane * 2
    a.s.mesh.renderOrder = z
    a.foot.color(TEAM[u.id])
    a.bar.color(TEAM[u.id])
    a.s.u.flip.value = dirOf(u.id)
    a.s.u.rot.value = 0
    a.s.u.alpha.value = 1
    a.s.edge(TEAM[u.id], 0.85)
    return a
  }
  function free(a) {
    byUnit.delete(a.n)
    a.n = 0
    a.s.show(false); a.foot.show(false); a.bar.show(false); a.bubble.show(false)
  }
  const laneY = (lane) => G + (1 - lane) * 0.17
  const bolts = Array.from({ length: 24 }, () => quad(26, 14, 32, { k: 0 }, `
    float r = length(p); vec3 a = k < .5 ? vec3(1.,.85,.25) : k < 1.5 ? vec3(.45,.88,1.) : vec3(.95,.45,1.);
    float tail = p.x < 0. ? abs(p.y)/(s.y*.42*(1. + p.x/(s.x*.5))) : r/(s.y*.42); if (tail > 1. || abs(p.x) > s.x*.5) discard; gl_FragColor = vec4(tail < .4 ? vec3(1.) : tail < .75 ? a : a*.6, 1.);`))

  // ---- 合成盤 ----
  const cells = [0, 1].map((id) => Array.from({ length: CELLS }, (_, i) => {
    return {
      x: 0, y: 0, n: 0, pop: 9,
      base: quad(47, 45, 21, { pair: 0, t: 0, here: 0 }, `
        vec2 a = s*.5 - abs(p); float e = min(a.x, a.y); if (e < 0. || (a.x < 2. && a.y < 2.)) discard;
        float g = (p.y + s.y*.5)/s.y; vec3 k = c*(g < .3 ? .62 : g < .65 ? .5 : .4); if (e < 2.) k = c*.95;
        if (here > .5) k = mix(k, vec3(1.), .22);
        if (pair > .5) { float w = pair > 1.5 ? 3.5 : 2.; float on = pair > 1.5 ? 1. : step(.5, fract((p.x + p.y)/12. + t*1.4)); if (e < w && on > .5) k = pair > 1.5 ? mix(vec3(1.), vec3(1.,.85,.3), step(0., sin(t*16.))) : vec3(1.,.95,.6); }
        gl_FragColor = vec4(k, 1.);`),
      icon: kit.sprite(icons, { z: 23, lit: false }).show(false),
      pips: quad(36, 8, 24, { rank: 1 }, 'float n = floor((p.x + rank*4.5)/9.); if (n < 0. || n >= rank) discard; float q = abs(mod(p.x + rank*4.5, 9.) - 4.5), r = q + abs(p.y); if (r > 4.5) discard; gl_FragColor = vec4(r > 3.2 ? vec3(.07,.04,.14) : p.y > 0. ? vec3(1.,.97,.75) : vec3(1.,.8,.3), 1.);')
    }
  }))
  const cursors = [0, 1].map((id) => quad(66, 64, 27, { off: 0 }, `
    vec2 b = s*.5 - 5. + off; vec2 a = abs(p); float e = max(a.x - b.x, a.y - b.y); if (e > 2.5 || e < -2.5 || a.x < b.x - 18. && a.y < b.y - 18.) discard; if (!(a.x > b.x - 18. && a.y > b.y - 18.)) discard;
    gl_FragColor = vec4(abs(e) > 1.4 ? vec3(.07,.04,.14) : c, 1.);`).color(TEAM[id]).show(SEATS.includes(id)))
  // 合成時飛過來的那一隻、召喚時飛上戰場的那一隻
  const ghosts = Array.from({ length: 10 }, () => ({ s: kit.sprite(icons, { z: 38, lit: false }).show(false), t: 1, life: 1 }))
  function ghost(kind, rank, x0, y0, x1, y1, life, lift = 0, end = 1) {
    const g = ghosts.find((q) => q.t >= q.life) ?? ghosts[0]
    Object.assign(g, { x0, y0, x1, y1, life, lift, end, t: 0, kind })
    dress(g.s, icons, `${kind}${rank}`, 0)
    g.s.flash('#ffffff', 0.35)
    g.s.show(true)
  }

  // ---- 中間的說明 ----
  const info = SEATS.map((id) => ({
    card: quad(108, 172, 19, {}, 'vec2 a = s*.5 - abs(p); float e = min(a.x, a.y); if (a.x < 2. && a.y < 2.) discard; gl_FragColor = vec4(e < 1.5 ? c : e < 3. ? vec3(.07,.04,.14) : vec3(.10,.065,.20), 1.);').color(TEAM[id]).show(true),
    text: Array.from({ length: 5 }, () => label(28)),
    keys: isTouch ? [] : [0, 1].map(() => ({ box: quad(100, 21, 27, { on: 0, call: 0 }, 'vec2 a = s*.5 - abs(p); float e = min(a.x, a.y); if (a.x < 1.5 && a.y < 1.5) discard; vec3 k = on > .5 ? (p.y < -s.y*.5 + 4. ? c*.62 : mix(c, vec3(1.), call*.45)) : vec3(.20,.15,.32); gl_FragColor = vec4(e < 1. ? mix(vec3(.07,.04,.14), vec3(1.), call) : k, 1.);'), t: label(28) })),
    drop: quad(48, 8, 27, { k: 0 }, 'float u = p.x/s.x + .5; gl_FragColor = vec4(u < k ? vec3(1.,.85,.35) : vec3(.2,.14,.32), 1.);')
  }))
  // 手機空間夠的話，說明卡上畫出四階的樣子，現在是哪一階會框起來
  const evo = isTouch ? Array.from({ length: STAGES }, () => ({
    base: quad(50, 58, 26, { here: 0 }, 'vec2 a = s*.5 - abs(p); float e = min(a.x, a.y); if (a.x < 2. && a.y < 2.) discard; gl_FragColor = vec4(here > .5 ? (e < 2. ? vec3(1.) : c*.6) : c*.22, 1.);'),
    icon: kit.sprite(icons, { z: 27, lit: false }).show(false)
  })) : []
  // 拖曳時提示放開會怎樣
  const guide = { zone: quad(1040, 190, 4, { t: 0 }, 'float e = s.y*.5 - abs(p.y); float d = step(.5, fract((p.x + p.y)/24. + t*1.5)); if (e > 3. || d < .5) discard; gl_FragColor = vec4(c, .8);').color(TEAM[0]).at(0, GROUND + 92), l: label(46) }
  // 三、四階的招式名稱橫幅
  const banner = { t: 9, life: 1, a: label(46), b: label(46), bg: quad(1040, 40, 45, { k: 0 }, 'float e = s.y*.5 - abs(p.y); float w = s.x*.5*k; if (abs(p.x) > w) discard; float f = smoothstep(.34, .5, abs(p.x)/s.x); if (f > bayer(gl_FragCoord.xy)) discard; gl_FragColor = e < 2. ? vec4(c, 1.) : vec4(.06,.03,.15, .86);') }
  const tag = [0, 1].map(() => ({ t: 9, l: label(46), text: '', x: 0 }))

  let clock = 0
  let high = VIEW // 畫面比較方（平板）時拉高一點，兩座塔才都看得到
  let dark = 0
  const px2 = (id, i) => cellPos(id, i)

  function reset(s) {
    pool.forEach((a) => { if (a.n) free(a) })
    towers.forEach((t) => { t.jolt = t.fall = 0 })
    ghosts.forEach((g) => { g.t = g.life; g.s.show(false) })
    cells.flat().forEach((c) => { c.n = 0 })
    banner.t = 9
    dark = 0
    s.players.forEach((p, id) => SEATS.includes(id) && p.board.forEach((b, i) => { if (b) { cells[id][i].n = b.n; cells[id][i].pop = -(i % 5) * 0.06 } }))
  }

  const BOARD = ['drop', 'merge', 'deny']
  function event(e, s) {
    if (BOARD.includes(e.type) && !SEATS.includes(e.id)) return
    switch (e.type) {
      case 'drop': { const [x, y] = px2(e.id, e.i); fx.puff(px(x), px(y - 14), 0.22, 'dust', { life: 0.3 }); fx.ring(px(x), px(y), 0.6, RAMP[e.kind], { life: 0.25, thick: 2 }); if (e.stage > 1) skills.boom(px(x), px(y), 1, 'gold'); break }
      case 'merge': {
        const [x, y] = px2(e.id, e.i)
        const [a, b] = px2(e.id, e.from)
        const k = e.stage
        ghost(e.kind, e.stage - 1, a, b, x, y, 0.13)
        const ramp = k === STAGES ? 'gold' : RAMP[e.kind]
        fx.star(px(x), px(y), 0.55 + k * 0.17, ramp, { n: 8 + k * 2, life: 0.3, delay: 0.1 })
        fx.ring(px(x), px(y), 0.6 + k * 0.22, ramp, { life: 0.35, delay: 0.1 })
        fx.sparks(px(x), px(y), 6 + k * 6, ramp, { speed: 4 + k * 1.3, life: 0.45 })
        if (k >= 3) fx.glow(px(x), px(y), 1.6 + k * 0.2, ramp, { life: 0.5 })
        if (k === STAGES) { for (let i = 0; i < 16; i += 1) fx.dot({ x: px(x + fx.R(-22, 22)), y: px(y - 18), vy: fx.R(2, 5), life: fx.R(0.4, 0.9), size: 3, ramp: 'gold', glow: 0.8 }); stage.shake(0.2) }
        fx.text(e.chain > 2 ? `${e.chain} 連合成` : `${STEP[k - 1]}！`, px(x), px(y + 26), { size: 13 + (k > 2 ? 4 : 0), top: '#ffffff', bottom: RANK[k - 1], life: 0.7, vy: 1.6, g: 2 })
        break
      }
      case 'summon': {
        const [x, y] = px2(e.id, e.i)
        const gx = -dirOf(e.id) * FIELD.gate
        if (SEATS.includes(e.id)) ghost(e.kind, e.stage, x, y, gx * 40, GROUND + 20, 0.32, 46, 1.3)
        if (SEATS.includes(e.id)) fx.sparks(px(x), px(y), 10, RAMP[e.kind], { angle: Math.PI / 2, spread: 0.7, speed: 8 })
        skills.pillar(gx, 26 + e.stage * 14, RAMP[e.kind], 0.45 + e.stage * 0.1)
        skills.circle(gx, 0.6 + e.stage * 0.28, RAMP[e.kind], 0.9)
        if (e.stage === STAGES) {
          skills.boom(gx, G + 1, 2.2, 'gold'); stage.shake(0.5)
          dark = Math.max(dark, 1)
          Object.assign(banner, { t: 0, life: 1.3, id: e.id, title: nameOf(e.kind, e.stage), sub: '四階王者降臨' })
        }
        break
      }
      case 'skill': {
        const h = SIZE[e.stage - 1]
        for (let k = 0; k < 4 + e.stage * 3; k += 1) fx.gather(e.x, G + h * 0.5, RAMP[e.kind], 0.7 + h * 0.6)
        if (e.stage === STAGES) {
          dark = 1.6
          skills.circle(e.x, 2.2, RAMP[e.kind], 1.2)
          fx.glow(e.x, G + 1, 3, RAMP[e.kind], { life: 0.8 })
          Object.assign(banner, { t: 0, life: 1.4, id: e.id, title: skillOf(e.kind, e.stage), sub: nameOf(e.kind, e.stage) })
        } else if (e.stage === 3) Object.assign(tag[e.id], { t: 0, text: skillOf(e.kind, 3), x: e.x })
        break
      }
      case 'hit': {
        const a = byUnit.get(e.u)
        if (a) { a.white = 0.12; a.kick = e.big ? 0.16 : 0.07 }
        const h = SIZE[e.tall - 1]
        if (e.kind === 'tower') fx.star(e.x, G + h * 0.4, 0.5, 'white', { n: 7, life: 0.15 })
        else fx.sparks(e.x, G + h * 0.45, 3 + e.stage, RAMP[e.kind], { speed: 5 + e.stage, life: 0.25 })
        if (e.big || (e.dmg >= 45 && e.stage < 4)) fx.text(String(e.dmg), e.x + fx.R(-0.25, 0.25), G + h + 0.35, { size: Math.min(22, 11 + Math.round(Math.sqrt(e.dmg) * 0.6)), top: '#ffffff', bottom: BEASTS[e.kind]?.color ?? '#ffe27a' })
        break
      }
      case 'die': {
        const a = byUnit.get(e.u)
        if (a) { a.die = 0.001; a.bar.show(false); a.bubble.show(false); a.foot.show(false) }
        const h = SIZE[e.stage - 1]
        fx.star(e.x, G + h * 0.4, 0.5 + h * 0.45, 'white', { life: 0.22 })
        for (let k = 0; k < 2 + e.stage * 2; k += 1) fx.puff(e.x + fx.R(-0.4, 0.4) * h, G + fx.R(0.1, 0.8) * h, 0.12 + h * 0.13, 'dust', { vy: 1, life: 0.45 })
        fx.sparks(e.x, G + h * 0.4, 5 + e.stage * 5, RAMP[e.kind], { speed: 6, life: 0.6, ground: G })
        if (e.stage > 2) stage.shake(0.2 * (e.stage - 2))
        break
      }
      case 'fire': fx.star(e.x + dirOf(e.id) * 0.4, G + SIZE[e.stage - 1] * 0.6, 0.35 + e.stage * 0.08, RAMP[e.kind], { n: 7, life: 0.14 }); break
      case 'shield': case 'crack': { const a = byUnit.get(e.u); const h = a ? SIZE[a.stage - 1] : 1; fx.ring(e.x, G + h * 0.45, 0.4 + h * 0.55, 'ice', { life: 0.3, thick: 3 }); if (e.type === 'crack') fx.sparks(e.x, G + h * 0.5, 12, 'ice', { speed: 6 }); break }
      case 'freeze': { const a = byUnit.get(e.u); fx.star(e.x, G + (a ? SIZE[a.stage - 1] : 1) * 0.5, 0.8, 'ice', { n: 6, life: 0.3 }); break }
      case 'guard': { const x = -dirOf(e.id) * FIELD.tower; fx.bolt(x, G + 3.6, e.x, G + 0.4, e.id ? '#9ae0ff' : '#ffb07a', { w: 2.5, life: 0.14 }); fx.glow(x, G + 3.6, 0.8, e.id ? 'ice' : 'fire', { life: 0.2 }); break }
      case 'tower': {
        const t = towers[e.id]
        const x = t.x + dirOf(e.id) * 0.6
        t.jolt = Math.min(0.3, t.jolt + (e.big ? 0.22 : 0.1))
        const y = G + fx.R(0.4, 1.8)
        fx.star(x, y, 0.4 + e.stage * 0.12, RAMP[e.kind], { life: 0.18 })
        fx.sparks(x, y, 4 + e.stage * 2, ['#ffffff', '#b8b0d8', '#7a7098', '#3a3058'], { angle: e.id ? Math.PI : 0, spread: 1, speed: 6, ground: G })
        if (e.big || e.dmg >= 40) fx.text(String(e.dmg), x + dirOf(e.id) * fx.R(0, 0.5), y + 0.8, { size: 18, top: '#fff6d8', bottom: '#ff5a4a' })
        stage.shake(e.big ? 0.22 : 0.05)
        break
      }
      case 'rage': {
        const { x } = towers[e.id]
        const ramp = e.id ? 'ice' : 'fire'
        skills.boom(x, G + 3.2, 2.6, ramp); skills.pillar(x, 110, ramp, 0.8)
        for (let k = 0; k < 4; k += 1) fx.ring(x, G + 0.2, 2 + k * 1.6, ramp, { squash: 0.35, thick: 8, life: 0.55, delay: k * 0.06 })
        fx.text('塔的怒吼！', x + dirOf(e.id) * 1.6, G + 2.6, { size: 20, life: 1.3 })
        for (let k = 0; k < 9; k += 1) fx.puff(x + fx.R(-1, 1), G + fx.R(0, 3), 0.35, 'dust', { life: 0.7 })
        stage.shake(0.7); stage.flash(0.2, TEAM[e.id])
        break
      }
      case 'fall': {
        const t = towers[e.id]
        t.fall = 0.001
        for (let k = 0; k < 6; k += 1) fx.star(t.x + fx.R(-1, 1), G + fx.R(0.3, 3.6), 1.3, 'fire', { delay: k * 0.09, life: 0.35 })
        for (let k = 0; k < 24; k += 1) fx.puff(t.x + fx.R(-1.6, 1.6), G + fx.R(0, 3), fx.R(0.3, 0.6), 'dust', { delay: k * 0.03, vy: 0.8, life: 0.9 })
        skills.boom(t.x, G + 1.5, 3.4, 'fire'); skills.pillar(t.x, 150, 'fire', 1)
        stage.shake(1); stage.flash(0.4)
        break
      }
      case 'deny': cursors[e.id].bad = 0.25; break
      default: skills.event(e, s)
    }
  }

  function drawUnits(s, dt, alpha) {
    const ice = 'ice'
    for (const u of s.units) {
      const a = actorOf(u)
      if (!a) continue
      const x = u.px + (u.x - u.px) * alpha
      const h = SIZE[u.stage - 1]
      const y = laneY(u.lane)
      const frozen = u.ice > 0
      a.white = Math.max(0, a.white - dt)
      a.kick = Math.max(0, a.kick - dt * 0.7)
      if (!frozen) a.walk += dt * (u.act === 'walk' ? (u.rush ? 26 : (8.5 * u.speed) / (0.8 + h * 0.5)) * (u.slow > 0 ? 0.55 : 1) : 3.4)
      let act = 'walk'
      let i = Math.floor(a.walk)
      if (u.stun > 0 || (a.white > 0.05 && !u.cast)) { act = 'hurt'; i = 0 }
      else if (u.rush) { act = 'hit'; i = 1 }
      else if (u.cast) { const left = u.cast.t; act = u.act === 'cast' ? 'cast' : 'hit'; i = u.cast.done ? (act === 'hit' && left < 0.08 ? 2 : act === 'hit' ? 1 : 2) : act === 'cast' && left < u.cast.len * 0.72 ? 1 : 0 }
      else if (u.act === 'idle' || s.phase === 'over') act = 'idle'
      dress(a.s, sheets[u.kind], `${u.kind}${u.stage}-${act}`, i)
      const pop = u.born > 0.12 ? 0 : back(1 - u.born / 0.12)
      a.s.show(pop > 0)
      const shake = frozen ? 0 : u.act === 'cast' && u.cast && !u.cast.done ? Math.round(Math.sin(clock * 70)) / 40 : 0
      a.x = x
      a.s.at(x - dirOf(u.id) * a.kick + shake, y)
      a.s.u.scale.value.set(pop, pop)
      if (frozen) a.s.flash('#8feaff', 0.62)
      else if (a.white > 0) a.s.flash('#ffffff', 0.75)
      else if (u.act === 'cast' && u.cast && !u.cast.done) a.s.flash(BEASTS[u.kind].color, 0.3 + 0.25 * Math.sin(clock * 40))
      else if (u.slow > 0) a.s.flash('#6fc8ff', 0.22)
      else a.s.flash('#ffffff', 0)
      if (frozen && Math.random() < dt * 6) fx.dot({ x: x + fx.R(-0.4, 0.4) * h, y: y + fx.R(0.1, 0.9) * h, vy: -0.4, life: 0.5, size: 2, ramp: ice, glow: 0.8 })
      // 三階以上身上會一直冒光點
      if (u.stage > 2 && pop && Math.random() < dt * (u.stage === 4 ? 16 : 6)) fx.dot({ x: x + fx.R(-0.55, 0.55) * h, y: y + fx.R(0, 0.8) * h, vy: fx.R(0.5, 1.4), life: fx.R(0.4, 0.8), size: 2, sway: 4, ramp: RAMP[u.kind], glow: 0.8 })
      if (u.stage === 4) stage.light(x, y + h * 0.5, BEASTS[u.kind].color, 2.4, 0.35)
      const w = 20 + u.stage * 11
      a.foot.size(w * 0.95, 9 + u.stage * 2).at(x * 40, y * 40 + 1).show(pop > 0)
      a.lag += (u.hp / u.max - a.lag) * (1 - Math.exp(-dt * 5))
      a.bar.u.hp.value = u.hp / u.max
      a.bar.u.lag.value = a.lag
      a.bar.u.sh.value = u.shield > 0 ? Math.min(1, u.shield / u.max / 0.3) : 0
      a.bar.size(w, u.stage > 2 ? 7 : 6).at(x * 40, (y + h) * 40 + (u.kind === 'bird' ? 12 : 7) + (u.lane - 1) * 3).show(pop > 0)
      a.bubble.u.k.value = u.shield / Math.max(1, u.shieldMax)
      a.bubble.u.t.value = clock
      a.bubble.size(26 + h * 42, 24 + h * 40).at(x * 40, (y + h * 0.48) * 40).show(u.shield > 0 && pop > 0)
    }
    for (const a of pool) {
      if (!a.n || !a.die) continue
      a.die += dt
      const u = a.die / 0.4
      dress(a.s, sheets[a.kind], `${a.kind}${a.stage}-hurt`, 0)
      a.s.at(a.x - dirOf(a.id) * u * 0.8, laneY(a.lane) + Math.sin(Math.min(1, u) * Math.PI) * 0.55)
      a.s.u.rot.value = dirOf(a.id) * u * 0.9
      a.s.u.alpha.value = 1 - u
      a.s.flash('#ffffff', 0.6 * (1 - u))
      if (u >= 1) free(a)
    }
    // 換場時還留著的
    for (const [n, a] of byUnit) if (!a.die && !s.units.some((u) => u.n === n)) free(a)
    bolts.forEach((b, i) => {
      const q = s.shots[i]
      b.show(!!q)
      if (!q) return
      const x = (q.px ?? q.x) + (q.x - (q.px ?? q.x)) * alpha
      const h = SIZE[q.stage - 1]
      const y = G + 0.35 + h * 0.3
      b.u.k.value = q.look === 'orb' ? 0 : q.look === 'ice' ? 1 : 2
      const big = q.k > 1.3 ? 1.5 : 1
      b.size((14 + q.stage * 6) * big, (7 + q.stage * 3) * big).at(x * 40, y * 40)
      b.m.rotation.z = q.id ? Math.PI : 0
      if (Math.random() < dt * 40) fx.dot({ x, y, vx: 0, vy: fx.R(-0.5, 0.5), life: 0.25, size: 2 + (q.stage > 2), ramp: RAMP[q.kind], glow: 0.7 })
      stage.light(x, y, BEASTS[q.kind].color, 1.4, 0.5)
    })
  }

  function drawBoards(s, dt) {
    const drag = pointer.drag?.moved && s.players[0].board[pointer.drag.i] ? pointer.drag : null
    pointer.at = s.players[0].at
    pointer.board = s.players[0].board
    for (const id of SEATS) {
      const p = s.players[id]
      const here = p.board[p.at]
      const pair = nextPair(p) // 按下合成鍵會合的那兩隻，框線最亮
      altars[id].at(px(seats[id].x), px(ALTAR.y))
      cells[id].forEach((c, i) => {
        const b = p.board[i]
        ;[c.x, c.y] = cellPos(id, i)
        if ((b?.n ?? 0) !== c.n) { c.n = b?.n ?? 0; c.pop = b?.stage > 1 ? -0.1 : 0 }
        c.pop += dt
        c.base.at(c.x, c.y).show(!!b)
        c.pips.at(c.x, c.y - 17).show(!!b)
        c.icon.show(!!b && c.pop > 0)
        if (!b) return
        const hold = !id && drag?.i === i
        const mate = !id && drag ? i !== drag.i && b.stage < STAGES && b.kind === p.board[drag.i].kind && b.stage === p.board[drag.i].stage : pair && (i === pair.i || i === pair.k)
        c.base.color(RANK[b.stage - 1])
        c.pips.u.rank.value = b.stage
        c.base.u.t.value = clock
        c.base.u.here.value = i === p.at ? 1 : 0
        c.base.u.pair.value = mate ? 2 : !(drag && !id) && twinOf(p, i) >= 0 ? 1 : 0
        dress(c.icon, icons, `${b.kind}${b.stage}`, 0)
        c.icon.u.flip.value = id ? -1 : 1
        c.icon.mesh.renderOrder = hold ? 39 : 23
        const k = (c.pop < 0.22 ? back(c.pop / 0.22) : 1) * (hold ? 1.2 : 1)
        const hop = mate && !hold ? Math.abs(Math.sin(clock * 7)) * 3 : 0
        if (hold) c.icon.at(px(drag.x), px(drag.y + (isTouch ? 24 : 4)))
        else c.icon.at(px(c.x), px(c.y + 3 + hop + (b.stage === 1 && c.pop < 0.16 ? (0.16 - c.pop) * 160 : 0)))
        c.icon.u.scale.value.set(k, k)
        c.icon.flash('#ffffff', c.pop < 0.18 && b.stage > 1 ? 0.9 : 0)
      })
      const [x, y] = cellPos(id, p.at)
      const q = cursors[id]
      q.bad = Math.max(0, (q.bad ?? 0) - dt)
      q.at(x + (q.bad ? Math.sin(clock * 60) * 4 : 0), y)
      q.u.off.value = 1.5 + Math.sin(clock * 6) * 1.5
      q.color(q.bad ? '#ffc83a' : TEAM[id])
      drawCard(s, p, id, here, pair)
    }
    const inField = drag && drag.y > GROUND - 12
    guide.zone.show(!!drag)
    guide.zone.u.t.value = clock
    if (drag) guide.l.set(inField ? '放開就召喚' : '拖到戰場上召喚', 0, GROUND + 150, { size: 20, color: inField ? '#ffe27a' : '#ffffff' })
    else guide.l.hide()
    for (const g of ghosts) {
      if (g.t >= g.life) continue
      g.t += dt
      const u = Math.min(1, g.t / g.life)
      const k = u * u * (3 - 2 * u)
      const x = px(g.x0 + (g.x1 - g.x0) * k)
      const y = px(g.y0 + (g.y1 - g.y0) * k + Math.sin(u * Math.PI) * g.lift)
      g.s.at(x, y)
      const z = 1 + (g.end - 1) * u
      g.s.u.scale.value.set(z, z)
      if (g.lift) fx.dot({ x, y, life: 0.3, size: 4, ramp: RAMP[g.kind], glow: 0.7 })
      if (u >= 1) g.s.show(false)
    }
  }

  function drawCard(s, p, id, here, pair) {
    const o = info[id]
    const L = o.text
    const { card: cx, w } = seats[id]
    const wide = w >= EVO
    o.card.size(w, 172).at(cx, ALTAR.y)
    if (here) {
      const b = BEASTS[here.kind]
      const tint = b.role === 'atk' ? '#ff9a7a' : '#8ae8c0'
      L[0].set(nameOf(here.kind, here.stage), cx, -68, { size: 18 + F, color: here.stage > 1 ? RANK[here.stage - 1] : '#fff4e0' })
      L[1].set(`${ROLE[b.role]}型 ${wide ? b.job : STEP[here.stage - 1]}`, cx, -89, { size: 14 + F, ink: null, color: tint })
      L[2].set(wide ? '' : b.job, cx, -107, { size: 14 + F, ink: null, color: '#d8ccf4' })
      L[3].set(`招式 ${skillOf(here.kind, here.stage)}`, cx, wide ? -109 : -126, { size: 14 + F, ink: null, color: '#ffe27a' })
    } else for (let k = 0; k < 4; k += 1) L[k].hide()
    evo.forEach((q, k) => {
      const on = wide && !!here
      const x = cx + (k - 1.5) * 55
      q.base.color(RANK[k]).at(x, -153).show(on)
      q.icon.show(on)
      if (!on) return
      q.base.u.here.value = here.stage === k + 1 ? 1 : 0
      dress(q.icon, icons, `${here.kind}${k + 1}`, 0)
      q.icon.at(px(x), px(-153))
      q.icon.flash('#1a1030', here.stage === k + 1 ? 0 : 0.35)
    })
    const crowd = s.units.reduce((n, u) => n + (u.id === id), 0) >= RULES.cap
    const full = p.board.every(Boolean)
    // 現在最該按哪一顆：能合就先合；盤子滿了、敵人逼近或已經是四階就召喚
    const near = s.units.some((u) => u.id !== id && Math.abs(u.x - towers[id].x) < 5)
    const call = s.phase !== 'fight' || !here ? -1 : near || here.stage === STAGES || !pair ? (here.stage > 1 || near || full ? 1 : -1) : 0
    ;[['合成', keyFor(id, ['F', '.'], '空白鍵'), !!pair, '#ffc83a'], [crowd ? '戰場滿了' : '召喚', crowd ? '' : keyFor(id, ['G', '/'], 'S'), !!here && !crowd, TEAM[id]]].forEach(([name, key, on, c], k) => {
      const b = o.keys[k]
      if (!b) return
      b.box.color(c).at(cx, KEYS[k]).show(true)
      b.box.u.on.value = on ? 1 : 0
      b.box.u.call.value = on && call === k ? 0.5 + 0.5 * Math.sin(clock * 8) : 0
      b.t.set(`${name} ${key}`.trim(), cx, KEYS[k] + 1, { size: 15, color: on ? (k ? '#ffffff' : '#2a1030') : '#8a80b8', ink: on && k ? '#120a24' : null })
    })
    const y = wide ? -211 : isTouch ? -190 : -206
    o.drop.u.k.value = 1 - p.dropT / (s.hot ? RULES.dropLate : RULES.drop)
    o.drop.at(cx + 24, y).show(!full)
    L[4].set(full ? '合成盤滿了！' : '下一個', full ? cx : cx - 28, y, { size: 14 + F / 2, ink: null, color: full ? '#ff8a7a' : '#b8a8e0' })
  }

  function drawTowers(s, dt) {
    s.players.forEach((p, id) => {
      const t = towers[id]
      const state = p.hp > (RULES.hp * 2) / 3 ? 0 : p.hp > RULES.hp / 3 ? 1 : 2
      t.jolt = Math.max(0, t.jolt - dt)
      if (t.fall) t.fall += dt
      t.img.forEach((im, k) => {
        im.show(k === state && t.fall < 1.1)
        if (k !== state) return
        im.at(t.x + (t.jolt ? Math.sin(clock * 80) * t.jolt * 0.25 : 0) + (t.fall ? Math.sin(clock * 90) * 0.06 : 0), G + 2.0 - t.fall * t.fall * 3)
        im.u.rot.value = t.fall ? -dirOf(id) * t.fall * 0.25 : 0
        im.u.alpha.value = t.fall ? Math.max(0, 1.05 - t.fall) : 1
        im.flash('#ffffff', t.jolt > 0.16 ? 0.35 : 0)
      })
      if (state && !t.fall && Math.random() < dt * state * 4) fx.puff(t.x + fx.R(-0.7, 0.7), G + 2.9, 0.18, 'dust', { vy: 1.1, life: 0.9 })
    })
  }

  function drawBanner(dt) {
    banner.t += dt
    const u = banner.t / banner.life
    banner.bg.show(u < 1)
    if (u < 1) {
      const k = Math.min(1, banner.t * 7) * Math.min(1, (1 - u) * 7)
      const slide = (1 - Math.min(1, banner.t * 6)) ** 2 * 260 * (banner.id ? 1 : -1)
      banner.bg.color(TEAM[banner.id]).at(0, 82).u.k.value = k
      banner.bg.size(1040, 32)
      banner.a.set(banner.title, slide + (banner.id ? 40 : -40), 82, { size: 24, color: '#ffe27a' })
      banner.b.set(banner.sub, -slide + (banner.id ? -84 : 84), 81, { size: 16, color: '#ffffff' })
    } else { banner.a.hide(); banner.b.hide() }
    for (const t of tag) {
      t.t += dt
      if (t.t < 1.1 && t.text) t.l.set(t.text, t.x * 40, GROUND + 84 + Math.min(1, t.t * 8) * 8, { size: 16, color: '#ffe27a' })
      else t.l.hide()
    }
  }

  const unbind = bindPointer(canvas, stage)
  reset(first)
  return {
    ready: stage.loaded(),
    reset, event,
    frame(s, dt, alpha, real) {
      clock += dt
      dark = Math.max(0, dark - dt)
      dim.u.a.value += ((dark > 0 ? 0.55 : 0) - dim.u.a.value) * (1 - Math.exp(-dt * 9))
      dim.show(dim.u.a.value > 0.02)
      drawTowers(s, dt)
      drawUnits(s, dt, alpha)
      drawBoards(s, dt)
      drawBanner(dt)
      fx.update(dt)
      stage.look(0, 0, high, 99)
      stage.render(dt, real)
    },
    resize(w, h, ratio) {
      stage.resize(w, h, ratio)
      high = Math.min(700, Math.max(VIEW, (816 * h) / w))
      if (isTouch) place((high * w) / h, h / high)
    },
    dispose() { unbind(); restore(); stage.dispose() }
  }
}
