// 偵探對決的畫面：月夜宅邸、12 位嫌疑人、兩側證詞、桌面資訊與所有演出。
import { createPixelStage } from '@/shared/pixel/stage'
import { createSpriteKit } from '@/shared/pixel/sprite'
import { createPixelFx, RAMPS } from '@/shared/pixel/fx'
import { assetUrl } from '@/utils/assetUrl'
import { isTouch } from '@/shared/touch/device'
import { COUNT, fits, sayText, truthText } from '../case'
import { bindPointer, pointer } from '../pointer'
import { RULES, thinking } from '../sim'
import { BUTTON, buttonPos, cellPos, CELL, DESK, HERO, ROW, rowPos, SLIP, slipPos, VIEW, WIDE } from '../layout'
import { createHero } from './hero'
import { createSuspect } from './suspect'
import { createText } from './text'
import castData from './cast.json'
import d1 from './d1.json'
import d2 from './d2.json'

const art = (n) => assetUrl(`/assets/G23/pixel/${n}.png`)
const TEAM = ['#ff5a5a', '#4aa8ff']
const TEAM_RAMP = [RAMPS.fire, RAMPS.ice]
const SIDE = ['紅方', '藍方']
const INK = '#2c1838'
// 操作提示：[按鍵, 說明]
const HELP = [
  { pick: [['W S', '選問題'], ['F', '真話'], ['G', '假話']], think: [['F', '記號'], ['G', '長按指認'], ['R', '好了']] },
  { pick: [['▲▼', '選問題'], ['.', '真話'], ['/', '假話']], think: [['.', '記號'], ['/', '長按指認'], [',', '好了']] }
]
const SOLO = { pick: [['1~3', '選問題'], ['空白', '說真話'], ['S', '說假話'], ['', '也可以用滑鼠點']], think: [['空白', '或按住左鍵指認'], ['S', '或右鍵畫記號'], ['F', '好了']] }
const ease = (t) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3
const back = (t) => { const u = Math.min(1, Math.max(0, t)) - 1; return 1 + u * u * (2.7 * u + 1.7) }
const RAIN = [-368, 368]

export function createScene(THREE, canvas, { calm, sim }) {
  const stage = createPixelStage(THREE, canvas, { calm, maxView: 560 })
  const kit = createSpriteKit(stage)
  const fx = createPixelFx(stage, { z: 70 })
  const label = createText(stage)
  const px = (v) => v / 40
  const colour = (c) => new THREE.Color().setStyle(c, THREE.LinearSRGBColorSpace)
  const plane = new THREE.PlaneGeometry(1, 1)

  // 用著色器畫的方塊；p 為相對中心的像素座標，s 為大小
  function quad(w, h, z, uniforms, body) {
    const u = { s: { value: new THREE.Vector2(w, h) }, c: { value: new THREE.Color(1, 1, 1) } }
    for (const k in uniforms) u[k] = { value: uniforms[k] }
    const decl = Object.keys(uniforms).map((k) => `uniform ${uniforms[k]?.isVector2 ? 'vec2' : 'float'} ${k};`).join('')
    const m = new THREE.Mesh(plane, new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, uniforms: u,
      vertexShader: 'uniform vec2 s; varying vec2 p; void main(){ p = position.xy*s; gl_Position = projectionMatrix*modelViewMatrix*vec4(position.xy*s/40., 0., 1.); }',
      fragmentShader: `uniform vec2 s; uniform vec3 c; ${decl} varying vec2 p;
        float bayer(vec2 q){ q = floor(mod(q, 4.)); vec2 a = mod(q, 2.), b = floor(q*.5); float m = a.x + a.y == 0. ? 0. : a.x*a.y > 0. ? 1. : a.x > 0. ? 2. : 3.; float n = b.x + b.y == 0. ? 0. : b.x*b.y > 0. ? 1. : b.x > 0. ? 2. : 3.; return (m*4. + n)/16.; }
        void main(){ ${body} }`
    }))
    m.renderOrder = z
    m.frustumCulled = false
    m.visible = false
    stage.scene.add(m)
    return { m, u, at(x, y) { m.position.set(px(Math.round(x)), px(Math.round(y)), 0); return this }, show(v) { m.visible = v; return this }, color(k) { u.c.value.copy(colour(k)); return this } }
  }

  // ---- 固定的場景 ----
  kit.image(art('wall'), 1040, 470, { z: 0, normal: true }).at(0, px(-10))
  const cells = Array.from({ length: COUNT }, (_, i) => {
    const [x, y] = cellPos(i)
    return kit.image(art('cell'), CELL.w, CELL.h, { z: 5, normal: true }).at(px(x), px(y))
  })
  kit.image(art('desk'), DESK.w, DESK.h, { z: 30, normal: true }).at(0, px(DESK.y))

  // ---- 嫌疑人 ----
  const cast = kit.sheet(art('cast'), castData)
  const people = Array.from({ length: COUNT }, (_, i) => createSuspect(kit, cast, i))
  const tags = people.map(() => label(17))
  const stamps = people.map(() => label(22))
  const cross = [0, 1].map((id) => people.map(() => quad(22, 22, 20, {}, `
    float d = min(abs(p.x - p.y), abs(p.x + p.y))*.707; float e = max(abs(p.x), abs(p.y)); if (e > 10. || d > 4.) discard; gl_FragColor = vec4(d > 2.4 ? vec3(.07,.04,.14) : c, 1.);`).color(TEAM[id])))
  const bars = people.map(() => kit.image(art('bars'), 70, 106, { z: 18, normal: true }).show(false))
  const cursors = [0, 1].map((id) => quad(CELL.w + 14, CELL.h + 14, 42 + id, { hold: 0, box: new THREE.Vector2(CELL.w, CELL.h), off: 0 }, `
    vec2 b = box*.5 + 2. - off; vec2 a = abs(p); float e = max(a.x - b.x, a.y - b.y);
    if (e > 3. || e < -2.) discard;
    bool corner = a.x > b.x - 17. && a.y > b.y - 13.;
    float ang = atan(p.x, p.y)/6.2831853; ang = ang < 0. ? ang + 1. : ang; bool run = ang < hold;
    if (!corner && !run) discard;
    bool line = e > 2. || e < -1.; gl_FragColor = vec4(line ? vec3(.07,.04,.14) : run ? mix(c, vec3(1., .95, .6), .7) : c, 1.);`).color(TEAM[id]))

  // ---- 證詞 ----
  const slot = (id, k) => {
    const [x, y] = slipPos(id, k)
    return {
      x, y,
      hole: quad(SLIP.w, SLIP.h, 6, { on: 0 }, `
        vec2 a = s*.5 - abs(p); float e = min(a.x, a.y); if (e < 1.) discard; bool d = e < 3. && mod(p.x + p.y, 10.) < 6.;
        gl_FragColor = d ? vec4(c, .35 + .6*on) : vec4(.06,.03,.13, .5);`).color(TEAM[id]).at(x, y).show(true),
      paper: kit.image(art('slip'), SLIP.w, SLIP.h, { z: 8 }).show(false),
      letter: kit.image(art('letter'), SLIP.w, SLIP.h, { z: 9 }).show(false),
      wax: quad(20, 20, 10, {}, 'float r = length(p); if (r > 9.5) discard; float v = r > 8. ? .25 : r > 5.5 ? 1. : r > 4.5 ? .6 : .85; gl_FragColor = vec4(c*v, 1.);').color(TEAM[id]),
      icon: kit.sprite(cast, { z: 10, lit: false }).show(false),
      no: label(11), text: label(11), note: label(11), stamp: label(13), doubt: label(13),
      miss: [0, 1].map((p) => label(12 + p)),
      pop: 0
    }
  }
  const slips = [0, 1].map((id) => Array.from({ length: RULES.rounds }, (_, k) => slot(id, k)))

  // ---- 桌面 ----
  const rows = [0, 1].map((id) => Array.from({ length: 3 }, (_, k) => {
    const [x, y] = rowPos(id, k)
    return {
      x, y,
      box: quad(ROW.w, ROW.h, 32, { on: 0 }, `
        vec2 a = s*.5 - abs(p); float e = min(a.x, a.y); vec3 k = e < 1. ? vec3(.07,.04,.14) : e < 3. ? c*(.35 + .65*on) : mix(vec3(.17,.13,.32), c*.42, on); gl_FragColor = vec4(k, 1.);`).color(TEAM[id]).at(x, y),
      icon: kit.sprite(cast, { z: 33, lit: false }).show(false),
      text: label(34), arrow: label(34)
    }
  }))
  const desk = Array.from({ length: 14 }, () => label(34))
  const caps = Array.from({ length: 7 }, () => ({
    box: quad(20, 17, 40, {}, 'vec2 a = s*.5 - abs(p); float e = min(a.x, a.y); if (e < 0. || (a.x < 1.5 && a.y < 1.5)) discard; gl_FragColor = vec4(e < 1. ? vec3(.07,.04,.14) : p.y < -s.y*.5 + 4. ? vec3(.72,.62,.7) : vec3(1.,.96,.88), 1.);'),
    key: label(41), text: label(41)
  }))
  const touchHint = label(40)
  const buttons = [0, 1].map((k) => { const [x, y] = buttonPos(k); return { x, y, box: quad(BUTTON.w, BUTTON.h, 32, {}, 'vec2 a = s*.5 - abs(p); float e = min(a.x, a.y); gl_FragColor = vec4(e < 1. ? vec3(.07,.04,.14) : e < 3. ? c : c*(.42 + .1*step(0., p.y)), 1.);').color(k ? '#c070ff' : '#4ad08a').at(x, y) } })
  const states = [label(40), label(40)]
  let deskAt = 0
  const write = (text, x, y, o) => { if (deskAt < desk.length) desk[deskAt++].set(text, x, y, o) }

  const heroes = [kit.sheet(art('d1'), d1), kit.sheet(art('d2'), d2)].map((s, id) => createHero(kit, s, id))

  // ---- 演出用 ----
  const veil = quad(1100, 640, 48, { spot: new THREE.Vector2(), r: 0, a: 0 }, `
    vec2 q = p - spot; float d = length(q*vec2(1., .72)); float k = r <= 0. ? 1. : smoothstep(r, r + 26., d); float v = floor(k*5. + bayer(gl_FragCoord.xy))/5.;
    float beam = r > 0. && q.y > 0. && abs(q.x) < r*.62 - q.y*.06 ? .55 : 1.; gl_FragColor = vec4(.03,.015,.09, a*v*beam);`)
  const machine = kit.image(art('machine'), 150, 110, { z: 60, normal: true }).show(false)
  const needles = [0, 1].map((id) => quad(8, 40, 61, { ang: 0 }, `
    float sn = sin(ang), cs = cos(ang); vec2 q = vec2(p.x*cs - p.y*sn, p.x*sn + p.y*cs); if (abs(q.x) > 1.2 || q.y < -1. || q.y > 15.) discard; gl_FragColor = vec4(.75,.08,.16, 1.);`).color(TEAM[id]))
  needles.forEach((n) => { n.u.s.value.set(40, 40) })
  const lens = kit.image(art('lens'), 72, 96, { z: 58, normal: true }).show(false)
  const big = Array.from({ length: 5 }, () => label(64))
  const slab = quad(100, 62, 63, { a: 0 }, 'float e = s.y*.5 - abs(p.y); gl_FragColor = e < 2. ? vec4(1., .78, .23, a) : vec4(.07,.04,.15, .93*a);')

  let clock = 0
  let bolt = 5
  let boltK = 0
  let dealT = 9
  let look = { x: 0, y: 0 }
  const flash = people.map(() => 0)
  const jail = people.map(() => 9)
  const sealPop = [0, 0]
  const wrongT = people.map(() => 9)
  let revealAt = 9
  const done = new Set() // 每個階段只觸發一次的小特效

  function reset(s) {
    done.clear()
    dealT = s.mode === 'deal' ? 0 : 9
    flash.fill(0)
    jail.fill(9)
    wrongT.fill(9)
    heroes.forEach((h) => h.reset())
  }
  const once = (key, fn) => { if (!done.has(key)) { done.add(key); fn() } }

  const burst = (x, y, ramp, k = 1) => {
    fx.star(px(x), px(y), 1.5 * k, ramp, { n: 14 })
    fx.ring(px(x), px(y), 2.2 * k, ramp, { life: 0.45, thick: 5 })
    fx.sparks(px(x), px(y), Math.round(26 * k), ramp, { speed: 9 * k, life: 0.55 })
    fx.glow(px(x), px(y), 2.6 * k, ramp, { life: 0.45 })
  }
  const paperBits = (x, y, n = 16) => {
    for (let i = 0; i < n; i += 1) fx.dot({ x: px(x + fx.R(-60, 60)), y: px(y + fx.R(-16, 16)), vx: fx.R(-3, 3), vy: fx.R(1, 5), g: 7, sway: 9, life: fx.R(0.6, 1.3), size: 4, glow: 0, ramp: ['#ffffff', '#fff0d2', '#e2bf92', '#a87a6a'] })
  }

  function event(e, s) {
    const c = s.case
    switch (e.type) {
      case 'case': reset(s); break
      case 'choose': rows[e.id][s.players[e.id].pick].kick = 1; break
      case 'seal': {
        sealPop[e.id] = 1
        const [x, y] = slipPos(e.id, s.round)
        fx.sparks(px(x), px(y), 10, TEAM_RAMP[e.id], { speed: 5, life: 0.3 })
        heroes[e.id].nudge(1.2)
        break
      }
      case 'reveal': revealAt = 0; break
      case 'mark': {
        const [x, y] = e.at.zone === 's' ? cellPos(e.at.i) : slipPos(1 - e.id, e.at.k)
        if (e.on) fx.sparks(px(x + (e.at.zone === 's' ? (e.id ? 24 : -24) : 0)), px(y + (e.at.zone === 's' ? 42 : 0)), 8, TEAM_RAMP[e.id], { speed: 4, life: 0.25 })
        break
      }
      case 'aim': heroes[e.id].nudge(-1.5); break
      case 'accuse': {
        const [x, y] = cellPos(e.i)
        heroes[e.id].play('point', 2)
        stage.focus(px(x * 0.6), px(y * 0.6), 1.3, 0.72)
        stage.shake(0.35)
        fx.ring(px(x), px(y), 2.4, TEAM_RAMP[e.id], { life: 0.5, thick: 6 })
        for (let i = 0; i < 18; i += 1) { const a = (i / 18) * fx.TAU; fx.dot({ x: px(x) + Math.cos(a) * 5, y: px(y) + Math.sin(a) * 3.4, vx: -Math.cos(a) * 9, vy: -Math.sin(a) * 6, life: 0.4, size: 3, streak: 0.06, ramp: TEAM_RAMP[e.id] }) }
        break
      }
      case 'caught': {
        const [x, y] = cellPos(e.i)
        jail[e.i] = 0
        stage.shake(0.9)
        stage.flash(0.55, '#fff3c0')
        stage.split(5)
        burst(x, y, 'gold', 1.5)
        fx.crack(px(x), px(y - 52), 3.4, 'gold', 0.9)
        for (let i = -1; i <= 1; i += 2) fx.pillar(px(x), px(y), 7, 1.1, i > 0 ? 0.35 : Math.PI - 0.35, 'gold', 0.55)
        fx.dust(px(x), px(y - 50), 10, 1.4)
        fx.text(`破案 -${e.n}`, px(x), px(y + 34), { size: 26, life: 1.5, vy: 2 })
        heroes[e.by].play('win', 4.4)
        heroes[1 - e.by].play('hurt', 2.6)
        heroes[1 - e.by].flash(1)
        break
      }
      case 'wrong': {
        const [x, y] = cellPos(e.i)
        wrongT[e.i] = 0
        stage.shake(0.5)
        fx.pillar(px(x), px(y - 60), 4.4, 1.7, Math.PI / 2, 'leaf', 0.7)
        fx.ring(px(x), px(y), 2, 'leaf', { life: 0.5 })
        fx.sparks(px(x), px(y), 22, 'leaf', { speed: 6, life: 0.7, g: 3 })
        heroes[e.by].play('hurt', 1.9)
        heroes[e.by].flash(1)
        const hx = heroes[e.by].x
        fx.bolt(px(hx), px(VIEW / 2), px(hx), px(HERO.y + 40), '#d9a0ff', { w: 5, life: 0.3 })
        burst(hx, HERO.y + 20, 'violet', 0.9)
        fx.text(`冤枉 -${RULES.wrong}`, px(hx), px(HERO.y + 74), { size: 18, top: '#ffd0e0', bottom: '#ff5a7a', life: 1.2 })
        if (e.fooled) { heroes[1 - e.by].play('win', 1.9); fx.text('中計！', px(-hx), px(HERO.y + 80), { size: 22, life: 1.5 }) }
        break
      }
      case 'expose': heroes[e.id].play('think', 1.1); stage.shake(0.2); break
      case 'exposed': {
        const foe = 1 - e.by
        const [x, y] = slipPos(foe, e.k)
        slips[foe][e.k].pop = 1
        if (e.right) {
          stage.shake(0.75); stage.flash(0.35, '#ffb0a0'); stage.split(4)
          burst(x, y, 'fire', 1.2)
          paperBits(x, y, 26)
          fx.bolt(px(x), px(VIEW / 2), px(x), px(y), '#ffe27a', { w: 4, life: 0.25 })
          fx.text(`拆穿 -${RULES.lie}`, px(x), px(y + 22), { size: 22, life: 1.4 })
          heroes[e.by].play('win', 1.8)
          heroes[foe].play('hurt', 1.8)
          heroes[foe].flash(1)
        } else {
          stage.shake(0.4)
          fx.ring(px(x), px(y), 2, 'leaf', { life: 0.5 })
          fx.sparks(px(x), px(y), 16, 'leaf', { speed: 5 })
          heroes[e.by].play('hurt', 1.8)
          heroes[e.by].flash(1)
          fx.text(`看錯 -${RULES.lie}`, px(heroes[e.by].x), px(HERO.y + 74), { size: 18, top: '#ffd0e0', bottom: '#ff5a7a', life: 1.2 })
        }
        break
      }
      case 'poly': stage.shake(0.3); break
      case 'cold': {
        const [x, y] = cellPos(e.i)
        for (let i = 0; i < 14; i += 1) fx.puff(px(x + fx.R(-30, 30)), px(y + fx.R(-46, 46)), fx.R(0.3, 0.6), 'dust', { life: fx.R(0.5, 1.1), vy: 0.8 })
        fx.text('逃走了！', px(x), px(y + 20), { size: 20, life: 1.6 })
        heroes.forEach((h) => h.play('hurt', 2.4))
        stage.shake(0.5)
        break
      }
      case 'solved': {
        const lies = c.clues.flat().filter((k) => k.lie).length
        done.add(`lies${lies}`)
        break
      }
      default:
    }
  }

  // 窗外的雨與偶爾的閃電、燭光、空氣中的塵埃
  function weather(dt) {
    if (Math.random() < dt * (calm ? 14 : 46)) {
      const x = RAIN[(Math.random() * 2) | 0] + fx.R(-34, 34)
      fx.dot({ x: px(x), y: px(fx.R(20, 150)), vx: -0.9, vy: -11, life: 0.2, size: 1, streak: 0.045, glow: 0.7, ramp: ['#c8d8ff', '#8fa8ff', '#5a6ad0', '#3a3a90'] })
    }
    if (Math.random() < dt * 4) fx.dot({ x: px(fx.R(-360, 360)), y: px(fx.R(-90, 150)), vx: fx.R(-0.2, 0.2), vy: fx.R(0.05, 0.25), life: fx.R(1.6, 3), size: 1, sway: 1.5, glow: 0.8, ramp: ['#ffe9b0', '#e8b880', '#a06a80', '#5a3a70'] })
    bolt -= dt
    if (bolt < 0) { bolt = fx.R(9, 18); boltK = 1; RAIN.forEach((x) => fx.bolt(px(x + fx.R(-20, 20)), px(165), px(x + fx.R(-30, 30)), px(30), '#dfe8ff', { w: 2, life: 0.2 })) }
    boltK = Math.max(0, boltK - dt * 2.4)
    if (boltK > 0.02 && !calm) RAIN.forEach((x) => stage.light(px(x), px(110), '#9fb4ff', 9, boltK * (Math.sin(clock * 60) > 0 ? 1 : 0.6)))
    for (const s of [-1, 1]) {
      stage.light(px(s * 250), px(122), '#ff9a40', 4.2, 0.42 + Math.sin(clock * 11 + s) * 0.05 + Math.sin(clock * 23 + s * 3) * 0.04)
      if (Math.random() < dt * 5) fx.dot({ x: px(s * 250 + fx.R(-3, 3)), y: px(134), vx: fx.R(-0.2, 0.2), vy: fx.R(0.6, 1.4), life: 0.5, size: 2, ramp: 'fire' })
    }
  }

  const aided = (s) => s.grade !== 'hard'

  function drawPeople(s, dt) {
    const c = s.case
    const live = thinking(s)
    const acting = s.mode === 'accuse' ? s.act : null
    const truth = s.mode === 'solved' || s.mode === 'cold'
    dealT += dt
    c.list.forEach((who, i) => {
      const [x, y] = cellPos(i)
      const t = (dealT - 0.15 - i * 0.09) / 0.42
      const u = ease(t)
      const eyed = live ? s.players.filter((p) => p.at.zone === 's' && p.at.i === i) : []
      const cleared = c.cleared.includes(i)
      const mine = s.players.filter((p) => p.marks.has(i)).length
      jail[i] += dt
      wrongT[i] += dt
      flash[i] = Math.max(0, flash[i] - dt * 4)
      once(`deal${s.n}.${i}`, () => {})
      if (t > 0.9 && dealT < 3) once(`land${s.n}.${i}`, () => { flash[i] = 0.5; fx.dust(px(x), px(y - 50), 3, 0.5) })
      const caught = truth && i === c.culprit
      const gone = s.mode === 'cold' && caught && s.modeT > 0.25
      const held = eyed.some((p) => p.hold > 0.1)
      const mood = caught ? (s.mode === 'cold' ? 'sly' : 'jailed') : acting?.i === i && !cleared ? 'accused' : wrongT[i] < 1.6 ? 'happy' : held ? 'held' : eyed.length ? 'eyed' : ''
      const out = s.solo ? s.players[0].marks.has(i) : mine === 2
      const dim = cleared ? 0.5 : truth && !caught ? 0.42 : out && !eyed.length ? 0.55 : 1
      people[i].draw(who, {
        x, y: y + (1 - u) * -260, mood, dim, flip: t < 0 ? 0 : t < 1 ? Math.abs(Math.cos((1 - u) * Math.PI * 1.5)) : 1, flash: flash[i], alpha: gone ? 0 : 1,
        hop: eyed.length ? Math.max(0, Math.round(Math.sin(clock * 6) * 2)) : 0
      }, dt)
      cells[i].u.mul.value.setScalar(cleared ? 0.55 : eyed.length || caught ? 1.12 : truth ? 0.5 : out ? 0.62 : 0.94)
      const on = u > 0.95
      if (on) tags[i].set(String(i + 1), x - 30, y - 47, { size: 13, color: caught ? '#ffe27a' : '#fff4e0' })
      else tags[i].hide()
      if (cleared) stamps[i].set('清白', x, y - 8 + Math.round((1 - ease(wrongT[i] / 0.2)) * 20), { size: 22, color: '#9af08a' })
      else stamps[i].hide()
      cross.forEach((set, id) => set[i].at(x + (id ? 25 : -25), y + 44).show(on && !truth && !cleared && s.players[id].marks.has(i)))
      const locked = jail[i] < 9 && s.case.culprit === i && (truth || s.phase === 'over' || s.mode === 'accuse')
      bars[i].show(locked)
      if (locked) bars[i].at(px(x), px(y + Math.round((1 - ease(jail[i] / 0.13)) * 130 + (jail[i] > 0.13 && jail[i] < 0.3 ? Math.sin((jail[i] - 0.13) * 37) * 5 : 0))))
    })
  }

  // 游標停在某人身上時，和他矛盾的證詞會出現 ✗
  function drawSlips(s, dt) {
    const c = s.case
    const truth = s.mode === 'solved' || s.mode === 'cold' || s.phase === 'over'
    revealAt += dt
    for (let id = 0; id < 2; id += 1) {
      const p = s.players[id]
      sealPop[id] = Math.max(0, sealPop[id] - dt * 4)
      slips[id].forEach((o, k) => {
        const clue = c.clues[id][k]
        const now = k === s.round
        const picking = s.mode === 'pick' && now
        o.hole.u.on.value = picking ? 0.5 + Math.sin(clock * 6) * 0.5 : 0
        o.pop = Math.max(0, o.pop - dt * 3)
        // 公開：先紅後藍，信封翻面變成證詞
        const t = s.mode === 'reveal' && now ? s.modeT - 0.25 - id * 0.8 : 9
        const flip = t < 0 ? 1 : t < 0.36 ? Math.abs(Math.cos((t / 0.36) * Math.PI)) : 1
        const open = !!clue && t > 0.18
        const sealed = (picking && p.sealed > 0) || (!!clue && !open)
        const bump = sealed && picking ? Math.round(sealPop[id] * 5) : 0
        o.letter.show(sealed)
        o.wax.show(sealed && flip > 0.6)
        if (sealed) {
          const sh = t > -0.4 && t < 0 ? Math.round(Math.sin(clock * 60) * 2) : 0
          o.letter.at(px(o.x + sh), px(o.y + bump)).u.scale.value.set(1, flip)
          o.wax.at(o.x + sh, o.y + bump - 3)
        }
        if (open && t < 1) once(`open${s.n}.${id}.${k}`, () => { o.pop = 1; paperBits(o.x, o.y, 14); fx.ring(px(o.x), px(o.y), 1.8, TEAM_RAMP[id], { life: 0.35 }); stage.shake(0.22); heroes[id].nudge(2.4) })
        const y = o.y + Math.round(Math.sin(o.pop * Math.PI) * 5)
        o.paper.show(open)
        if (!open) {
          for (const n of ['icon', 'no', 'text', 'note', 'stamp', 'doubt']) (n === 'icon' ? o.icon.show(false) : o[n].hide())
          o.miss.forEach((m) => m.hide())
          if (picking && !sealed) o.text.set('等待證詞', o.x, o.y, { size: 13, color: '#b8a8d8' })
          return
        }
        const tellAll = truth && s.modeT > 0.9 + (id * 4 + k) * 0.16
        const known = clue.open || tellAll
        if (tellAll && !clue.open && s.mode !== 'cold') once(`tell${s.n}.${id}.${k}`, () => { o.pop = 1; if (clue.lie) fx.sparks(px(o.x), px(o.y), 12, 'fire', { speed: 5, life: 0.35 }) })
        const mineLie = s.solo && id === 0 && clue.lie
        const eyes = thinking(s) ? s.players.filter((q) => q.at.zone === 's') : []
        const conflict = aided(s) ? eyes.filter((q) => (!s.solo || !q.id) && !fits(c.list, clue, q.at.i)) : []
        o.paper.at(px(o.x), px(y)).u.scale.value.set(1, flip)
        const tone = known && clue.lie ? '#ff8a8a' : known ? '#a8f0a0' : conflict.length ? TEAM[conflict[0].id] : mineLie ? '#c89aff' : ''
        o.paper.flash(tone || '#ffffff', tone ? 0.34 : o.pop * 0.5)
        const icon = `i-${clue.topic.icon}`
        o.icon.frame(icon).at(px(o.x - 51), px(y)).show(flip > 0.6)
        o.no.set(String(k + 1), o.x - 62, y + 13, { size: 11, color: TEAM[id] })
        const under = mineLie || (known && clue.lie)
        const ink = { size: 14, color: INK, ink: null, align: -1 }
        o.text.set(sayText(clue), o.x - 36, y + (under ? 7 : 0), ink)
        if (under) o.note.set(`其實${truthText(clue)}`, o.x - 36, y - 10, { ...ink, size: 11, color: known ? '#a01838' : '#6a2aa8' })
        else o.note.hide()
        const z = 1 + (o.pop > 0.7 ? 1 : 0)
        if (known) o.stamp.set(clue.lie ? '假' : '真', o.x + 55, y - 2, { size: 17 + z * 3, color: clue.lie ? '#e01f3c' : '#1f9a4a', ink: '#fff4e0' })
        else if (mineLie) o.stamp.set('騙', o.x + 56, y + 1, { size: 16, color: '#7a2ac8', ink: '#fff4e0' })
        else o.stamp.hide()
        for (const q of [0, 1]) {
          if (!known && conflict.some((w) => w.id === q)) o.miss[q].set('✗', o.x + (id ? -SLIP.w / 2 - 1 : SLIP.w / 2 + 1), y + (conflict.length > 1 ? (q ? -9 : 9) : 0), { size: 20, color: TEAM[q] })
          else o.miss[q].hide()
        }
        if (!known && s.players[1 - id].doubts.has(k)) o.doubt.set('可疑', o.x + 48, y - 15, { size: 12, color: '#ffe27a' })
        else o.doubt.hide()
      })
    }
  }

  function drawDesk(s) {
    const c = s.case
    deskAt = 0
    const picking = s.mode === 'pick'
    for (let id = 0; id < 2; id += 1) {
      const p = s.players[id]
      rows[id].forEach((r, k) => {
        const t = picking ? p.options[k] : null
        const hide = !t || (s.solo && id === 1)
        r.box.show(!hide)
        r.icon.show(!hide)
        if (hide) { r.text.hide(); r.arrow.hide(); return }
        const on = p.pick === k
        r.kick = Math.max(0, (r.kick ?? 0) - 0.08)
        const x = r.x + Math.round((r.kick ?? 0) * 4)
        r.box.at(x, r.y).u.on.value = on ? 1 : 0
        r.icon.frame(`i-${t.icon}`).at(px(x - 74), px(r.y)).u.mul.value.setScalar(on ? 1.1 : 0.75)
        r.text.set(`${t.yes}？`, x + 8, r.y, { size: 14, dim: on ? 1 : 0.72 })
        if (on) r.arrow.set('▶', x - 95 + Math.round(Math.sin(clock * 8)), r.y, { size: 12, color: '#ffe27a' })
        else r.arrow.hide()
      })
    }
    const mid = { size: 14 }
    const click = picking && s.solo && !isTouch
    buttons.forEach((b) => b.box.show(click))
    if (click) buttons.forEach((b, k) => write(k ? '說假話' : '說真話', b.x, b.y, { size: 18 }))
    if (click) write(s.players[1].sealed ? '電腦已經封好證詞了' : '電腦正在想要不要騙你…', 112, DESK.y - 30, { size: 12, color: TEAM[1] })
    else if (picking && s.solo) {
      write('電腦也在暗中決定', 112, DESK.y + 14, { ...mid, color: TEAM[1] })
      write(s.players[1].sealed ? '已經封好證詞了' : '正在想要不要騙你…', 112, DESK.y - 12, mid)
    }
    if (thinking(s) || s.mode === 'accuse' || s.mode === 'expose') {
      s.players.forEach((p, id) => {
        if (s.solo && id) return
        const x = (id ? 1 : -1) * 146
        const o = { size: 13, color: TEAM[id] }
        if (p.at.zone === 't') {
          write(`${SIDE[1 - id]}第 ${p.at.k + 1} 句`, x, DESK.y + 24, o)
          write(p.challenged ? '這案已經拆穿過了' : '覺得是假話？', x, DESK.y, mid)
          write(p.challenged ? '' : '長按就能當場拆穿', x, DESK.y - 23, { size: 13 })
          return
        }
        const i = p.at.i
        if (c.cleared.includes(i)) { write(`${i + 1} 號是清白的`, x, DESK.y, o); return }
        write(`如果兇手是 ${i + 1} 號`, x, DESK.y + 24, o)
        if (s.grade !== 'easy') {
          write(aided(s) ? '✗ 的證詞就是假話' : '哪幾句會變成假話？', x, DESK.y + 1, { size: 13 })
          write(c.counted ? '句數和測謊對得上嗎' : '', x, DESK.y - 22, { size: 13 })
          return
        }
        c.clues.forEach((side, q) => {
          const n = side.filter((k) => !fits(c.list, k, i)).length
          const bad = c.counted && n !== side.filter((k) => k.lie).length
          write(`${SIDE[q]}有 ${n} 句假話${bad ? ' ✗' : c.counted ? ' ✓' : ''}`, x, DESK.y + 1 - q * 23, { size: 13, color: bad ? '#ff9a9a' : c.counted ? '#b8f0a0' : '#fff4e0' })
        })
      })
      const x = s.solo ? 100 : 0
      if (c.counted) {
        write(`測謊：紅方 ${c.clues[0].filter((k) => k.lie).length} 句假・藍方 ${c.clues[1].filter((k) => k.lie).length} 句假`, x, DESK.y + 24, { size: s.solo ? 14 : 11, color: '#ffe27a' })
        c.facts.forEach((f, k) => { if (k < 2) write(`鑑識：${sayText(f)}`, x, DESK.y - (s.solo ? 1 : 1) - k * 23, { size: s.solo || c.facts.length < 2 ? 14 : 13, color: '#a8f0ff' }) })
        if (!c.facts.length) write('線索已經齊全', x, DESK.y - 8, { size: 14, color: '#a8f0ff' })
      } else {
        write(`第 ${s.round + 1} / ${RULES.rounds} 回合`, x, DESK.y + 24, { size: 14, color: '#ffe27a' })
        const say = s.solo ? ['現在就指認：電腦扣 3', '等測謊後指認：電腦扣 2'] : ['現在破案扣 3', '測謊後扣 2']
        say.forEach((w, k) => write(w, x, DESK.y - k * 23, { size: 13 }))
      }
    }
    if (s.mode === 'reveal') write('公開證詞！裡面可能有假話', 0, DESK.y, { size: 17, color: '#ffe27a' })
    if (s.mode === 'deal') write(`第 ${s.n} 案：兇手就在這 12 人之中`, 0, DESK.y, { size: 17, color: '#ffe27a' })
    if (s.mode === 'poly') write('測謊機正在分析所有證詞…', 0, DESK.y, { size: 17, color: '#ffe27a' })
    if (s.mode === 'solved' || s.mode === 'cold') {
      write(s.mode === 'cold' ? `時間到！兇手是 ${c.culprit + 1} 號，沒有人破案` : `${SIDE[s.act.by]}破案！兇手是 ${c.culprit + 1} 號`, 0, DESK.y + 16, { size: 18, color: '#ffe27a' })
      write('兩側蓋上「假」的，就是被動過手腳的證詞', 0, DESK.y - 14, { size: 13 })
    }
    for (let k = deskAt; k < desk.length; k += 1) desk[k].hide()

    const step = picking ? 'pick' : thinking(s) ? 'think' : ''
    let used = 0
    const row = (list, mid) => {
      const wide = list.map(([k, t]) => [k ? Math.max(18, k.length * (k === '空白' ? 13 : 9) + 8) : 0, t.length * 13 + 4])
      let x = mid - wide.reduce((n, [a, b]) => n + a + b + 12, -12) / 2
      list.forEach(([k, t], i) => {
        const c = caps[used++]
        const [a, b] = wide[i]
        c.box.show(!!k)
        if (k) { c.box.at(x + a / 2, -200).u.s.value.set(a, 17); c.key.set(k, x + a / 2, k === '.' || k === ',' ? -196 : -199, { size: k === '.' || k === ',' ? 22 : 13, color: INK, ink: null }) } else c.key.hide()
        c.text.set(t, x + a + 3, -200, { size: 13, align: -1 })
        x += a + b + 12
      })
    }
    touchHint.hide()
    if (step) {
      if (isTouch) touchHint.set(picking ? '點選問題，再決定說真話或假話' : '點嫌疑人比對證詞，長按「指認」出手', 0, -201)
      else if (s.solo) row(SOLO[step], 0)
      else HELP.forEach((h, id) => row(h[step], id ? 116 : -116))
    }
    for (let k = used; k < caps.length; k += 1) { caps[k].box.show(false); caps[k].key.hide(); caps[k].text.hide() }
  }

  // 偵探頭上的狀態
  function stateOf(s, p) {
    if (s.mode === 'pick') return p.sealed ? '封好了，還能改' : '選擇證詞中'
    if (!thinking(s)) return ''
    if (p.lock > 0) return `${Math.ceil(p.lock)} 秒後才能指認`
    if (p.ready) return '推理好了'
    return p.challenged ? '' : '可拆穿 1 次'
  }

  function drawCursors(s) {
    s.players.forEach((p, id) => states[id].set(stateOf(s, p), HERO.x * (id ? 1 : -1), -58, { size: 12, color: p.lock > 0 ? '#ff9a9a' : p.ready || p.sealed ? '#ffe27a' : '#d8c8f0' }))
    s.players.forEach((p, id) => {
      const on = thinking(s)
      const q = cursors[id]
      q.show(on)
      if (!on) return
      const at = p.at
      const [x, y] = at.zone === 's' ? cellPos(at.i) : slipPos(1 - id, at.k)
      const w = at.zone === 's' ? CELL.w : SLIP.w
      const h = at.zone === 's' ? CELL.h : SLIP.h
      const o = q.o ??= { x, y, w, h }
      // 游標滑過去，而不是瞬間跳過去
      for (const [k, v] of [['x', x], ['y', y], ['w', w], ['h', h]]) o[k] += (v - o[k]) * 0.34
      const shake = p.hold > 0.05 ? Math.round(Math.sin(clock * 50) * p.hold * 2) : 0
      q.at(o.x + shake, o.y)
      q.u.s.value.set(o.w + 14, o.h + 14)
      q.u.box.value.set(Math.round(o.w), Math.round(o.h))
      q.u.off.value = id ? 4 : 0
      q.u.hold.value = p.hold
      if (p.hold > 0.05) {
        stage.light(px(x), px(y), TEAM[id], 3, p.hold * 0.8)
        if (Math.random() < 0.6) fx.gather(px(x), px(y), TEAM_RAMP[id], 2.2, 1)
      }
    })
  }

  // 指認、拆穿與測謊的大場面
  function drawActs(s, dt) {
    const m = s.mode
    let a = 0
    let r = 0
    let tx = 0
    let ty = 0
    big.forEach((b) => b.hide())
    lens.show(false)
    slab.show(false)
    const T = s.modeT
    if (m === 'accuse') {
      ;[tx, ty] = cellPos(s.act.i)
      a = 0.78 * ease(T / 0.2) * (s.act.done ? Math.max(0, 1 - (T - 1.35) * 1.6) : 1)
      r = 50
      // 鼓聲般一下一下縮緊的光圈
      if (!s.act.done) for (let k = 0; k < 4; k += 1) if (T > 0.25 + k * 0.27) once(`drum${s.n}.${s.act.i}.${k}`, () => { fx.ring(px(tx), px(ty), 2 + k * 0.25, TEAM_RAMP[s.act.by], { life: 0.26, thick: 3 }); stage.shake(0.12 + k * 0.05) })
      if (s.act.done && T > 1.5) once(`x${s.n}.${s.act.i}`, () => {})
      for (let k = 0; k < 4; k += 1) if (T < 0.05) done.delete(`drum${s.n}.${s.act.i}.${k}`)
    } else if (m === 'expose') {
      ;[tx, ty] = slipPos(1 - s.act.by, s.act.k)
      a = 0.74 * ease(T / 0.2) * (s.act.done ? Math.max(0, 1 - (T - 1.1) * 1.8) : 1)
      r = 74
      const u = Math.min(1, T / 1.05)
      const from = HERO.x * (s.act.by ? 1 : -1)
      const go = ease(u * 1.7)
      const lx = from + (tx - from) * go + Math.sin(T * 7) * 34 * (u > 0.4 ? 1 : 0)
      const ly = HERO.y + 60 + (ty - 14 - HERO.y - 60) * go + Math.sin(go * Math.PI) * 50
      lens.show(T < 1.2).at(px(lx), px(ly))
      lens.u.rot.value = Math.sin(T * 7) * 0.16 * (s.act.by ? -1 : 1)
      if (T < 1.1) { stage.light(px(lx), px(ly + 18), '#bff2ff', 2.6, 0.9); if (Math.random() < 0.5) fx.dot({ x: px(lx + fx.R(-20, 20)), y: px(ly + 18 + fx.R(-20, 20)), life: 0.25, size: 2, vy: 1, ramp: 'ice' }) }
    } else if (m === 'poly') {
      a = 0.82 * ease(T / 0.3) * Math.min(1, (4.4 - T) * 3)
      const x = 0
      const y = 46 - Math.round((1 - back(T / 0.45)) * 260) + (T > 0.5 && T < 1.9 ? Math.round(Math.sin(clock * 55) * 1.5) : 0) - Math.round(ease((T - 4) / 0.4) * 300)
      machine.at(px(x), px(y))
      c2.forEach((_, id) => {
        const n = s.case.clues[id].filter((k) => k.lie).length
        const stop = 1.5 + id * 0.55
        const to = -0.9 + n * 0.45
        needles[id].u.ang.value = T < stop ? Math.sin(clock * (17 + id * 5)) * 0.9 : to + Math.exp(-(T - stop) * 7) * Math.sin((T - stop) * 34) * 0.5
        needles[id].at(x + (id ? 30 : -30), y - 21)
        if (T > stop) {
          once(`poly${s.n}.${id}`, () => { burst(id ? 120 : -120, 0, TEAM_RAMP[id], 0.9); stage.shake(0.45); fx.glow(px(id ? 44 : -44), px(y + 40), 1.5, TEAM_RAMP[id], { life: 0.6 }) })
          big[id].set(`${SIDE[id]} ${n} 句假話`, (id ? 1 : -1) * 112, -44, { size: T < stop + 0.08 ? 34 : 26, color: TEAM[id] })
        }
      })
      slab.show(true).at(0, -56)
      slab.u.s.value.set(Math.round(440 * ease((T - 1.35) / 0.2)) || 1, 76)
      slab.u.a.value = Math.min(1, (4.4 - T) * 4)
      if (T > 2.7) {
        const f = s.case.facts
        big[2].set(f.length ? `鑑識：兇手${f.map(sayText).slice(0, 2).join('、')}` : '線索已經齊全，找出唯一的兇手！', 0, -76, { size: 17, color: '#a8f0ff' })
      }
    } else if (m === 'pick' || m === 'think' || m === 'final') {
      if (T < 0.05) for (const k of [...done]) if (k.startsWith('drum')) done.delete(k)
    }
    machine.show(m === 'poly')
    needles.forEach((n) => n.show(m === 'poly'))
    veil.show(a > 0.01)
    veil.u.a.value = a
    veil.u.r.value = r
    veil.u.spot.value.set(tx, ty)
    if (m === 'solved') {
      const [x, y] = cellPos(s.case.culprit)
      stage.light(px(x), px(y), '#ffd45a', 3.5, 0.55 + Math.sin(clock * 5) * 0.12)
      if (Math.random() < dt * 24) fx.dot({ x: px(x + fx.R(-34, 34)), y: px(y - 50), vy: fx.R(1, 3), life: 0.8, size: 2, ramp: 'gold' })
    }
  }
  const c2 = [0, 1]

  const unbind = bindPointer(canvas, stage)
  let aspect = 16 / 9
  const viewH = () => Math.max(VIEW, WIDE / aspect)
  stage.look(0, 0, viewH())
  Object.assign(stage.cam, { x: 0, y: 0, view: viewH() })
  reset(sim)

  return {
    ready: stage.loaded(),
    event,
    reset(s) { reset(s); cursors.forEach((q) => { q.o = null }) },
    resize(w, h, ratio) { aspect = w / h; stage.resize(w, h, ratio); stage.cam.view = viewH() },
    frame(s, dt, alpha, real) {
      clock += dt
      pointer.picking = s.mode === 'pick'
      drawPeople(s, dt)
      drawSlips(s, dt)
      drawDesk(s)
      drawCursors(s)
      drawActs(s, dt)
      const busy = s.mode === 'pick' || thinking(s)
      heroes.forEach((h) => h.draw(dt, busy, 1))
      weather(dt)
      // 鏡頭微微跟著呼吸，畫面不會死板
      look = calm ? look : { x: Math.sin(clock * 0.31) * 0.05, y: Math.sin(clock * 0.43) * 0.03 }
      stage.look(look.x, look.y, viewH(), 5)
      fx.update(dt)
      stage.render(dt, real)
    },
    dispose() { unbind(); plane.dispose(); stage.dispose() }
  }
}
