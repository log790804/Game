// 偵探對決的畫面：月夜宅邸、12 位嫌疑人、兩側證詞、桌面資訊與所有演出。
import { createPixelStage } from '@/shared/pixel/stage'
import { createSpriteKit } from '@/shared/pixel/sprite'
import { createPixelFx, RAMPS } from '@/shared/pixel/fx'
import { assetUrl } from '@/utils/assetUrl'
import { isTouch } from '@/shared/touch/device'
import { CLUES, COUNT, fits, sayText, truthText } from '../case'
import { bindPointer, pointer } from '../pointer'
import { answering, CARDS, RULES, SHOW, thinking } from '../sim'
import { CARD, cardPos, cellPos, CELL, DESK, HERO, SLIP, slipPos, VIEW, WIDE } from '../layout'
import { createHero } from './hero'
import { createSuspect } from './suspect'
import { createText } from '@/shared/pixel/text'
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
  { think: [['F', '記號'], ['G', '搶答'], ['R', '換牌、按住出']], answer: [['G', '就是這個！']] },
  { think: [['.', '記號'], ['/', '搶答'], [',', '換牌、按住出']], answer: [['/', '就是這個！']] }
]
const SOLO = { think: [['空白', '搶答'], ['S', '記號'], ['1~3', '出牌'], ['', '滑鼠：左鍵搶答、右鍵記號']], answer: [['空白', '或點左鍵：就是這個！']] }
const CARD_OF = Object.fromEntries(CARDS.map((c) => [c.id, c]))
const CARD_RAMP = { first: 'gold', dare: 'fire', check: 'ice' }
const live = (s) => thinking(s) || answering(s) || s.mode === 'buzz'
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
  const slips = Array.from({ length: CLUES }, (_, i) => {
    const [x, y] = slipPos(i)
    return {
      x, y, side: i % 2,
      hole: quad(SLIP.w, SLIP.h, 6, { on: 0 }, `
        vec2 a = s*.5 - abs(p); float e = min(a.x, a.y); if (e < 1.) discard; bool d = e < 3. && mod(p.x + p.y, 10.) < 6.;
        gl_FragColor = d ? vec4(c, .35 + .6*on) : vec4(.06,.03,.13, .5);`).color('#b894e8').at(x, y).show(true),
      paper: kit.image(art('slip'), SLIP.w, SLIP.h, { z: 8 }).show(false),
      letter: kit.image(art('letter'), SLIP.w, SLIP.h, { z: 9 }).show(false),
      wax: quad(20, 20, 10, {}, 'float r = length(p); if (r > 9.5) discard; float v = r > 8. ? .25 : r > 5.5 ? 1. : r > 4.5 ? .6 : .85; gl_FragColor = vec4(c*v, 1.);').color('#c070ff'),
      icon: kit.sprite(cast, { z: 10, lit: false }).show(false),
      meta: label(11), no: label(11), text: label(11), note: label(11), stamp: label(13),
      doubt: [0, 1].map((p) => label(13 + p)),
      miss: [0, 1].map((p) => label(12 + p)),
      pop: 0
    }
  })

  // ---- 技能牌 ----
  const hands = [0, 1].map(() => Object.fromEntries(CARDS.map((c) => [c.id, {
    glow: quad(CARD.w + 10, CARD.h + 10, 35, { hold: 0, on: 0 }, `
      vec2 a = s*.5 - abs(p); float e = min(a.x, a.y); if (e < 0. || (a.x < 2. && a.y < 2.)) discard; bool full = p.y < -s.y*.5 + s.y*hold;
      gl_FragColor = full ? vec4(1., .95, .6, 1.) : vec4(e < 1. ? vec3(.07,.04,.14) : c, on);`).color('#ffc83a'),
    face: kit.image(art(`card_${c.id}`), CARD.w, CARD.h, { z: 36, normal: true }).show(false),
    num: label(37), lift: 0
  }])))
  const shown = Object.fromEntries(CARDS.map((c) => [c.id, kit.image(art(`card_${c.id}_big`), 102, 132, { z: 62, normal: true }).show(false)]))
  let played = null // 剛打出、正在飛的牌

  // ---- 桌面 ----
  const desk = Array.from({ length: 14 }, () => label(34))
  const caps = Array.from({ length: 7 }, () => ({
    box: quad(20, 17, 40, {}, 'vec2 a = s*.5 - abs(p); float e = min(a.x, a.y); if (e < 0. || (a.x < 1.5 && a.y < 1.5)) discard; gl_FragColor = vec4(e < 1. ? vec3(.07,.04,.14) : p.y < -s.y*.5 + 4. ? vec3(.72,.62,.7) : vec3(1.,.96,.88), 1.);'),
    key: label(41), text: label(41)
  }))
  const touchHint = label(40)
  const states = [label(40), label(40)]
  let deskAt = 0
  const bigger = (n) => (isTouch && n < 15 ? n + (n < 13 ? 1 : 2) : n) // 手機螢幕小，說明的字放大
  const write = (text, x, y, o) => { if (deskAt < desk.length) desk[deskAt++].set(text, x, y, { ...o, size: bigger(o.size) }) }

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
  const wrongT = people.map(() => 9)
  const done = new Set() // 每個階段只觸發一次的小特效

  function reset(s) {
    done.clear()
    dealT = s.mode === 'deal' ? 0 : 9
    flash.fill(0)
    jail.fill(9)
    wrongT.fill(9)
    heroes.forEach((h) => h.reset())
    played = null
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

  // 答錯：鎖鏈落在偵探身上，下一回合不能搶答
  function lockFx(id, extra = '') {
    const hx = heroes[id].x
    fx.bolt(px(hx), px(VIEW / 2), px(hx), px(HERO.y + 40), '#d9a0ff', { w: 5, life: 0.3 })
    burst(hx, HERO.y + 20, 'violet', 0.9)
    fx.text('少一回合搶答', px(hx), px(HERO.y + 116), { size: 15, top: '#ffd0e0', bottom: '#ff5a7a', life: 1.6 })
    if (extra) { heroes[1 - id].play('win', 1.9); fx.text(extra, px(-hx), px(HERO.y + 80), { size: 20, life: 1.5 }) }
  }

  function event(e, s) {
    const c = s.case
    switch (e.type) {
      case 'case': reset(s); break
      case 'mark': {
        const [x, y] = e.at.zone === 's' ? cellPos(e.at.i) : slipPos(e.at.i)
        if (e.on) fx.sparks(px(x + (e.at.zone === 's' ? (e.id ? 24 : -24) : 0)), px(y + (e.at.zone === 's' ? 42 : 0)), 8, TEAM_RAMP[e.id], { speed: 4, life: 0.25 })
        break
      }
      case 'buzz': {
        const hx = heroes[e.id].x
        heroes[e.id].play(e.kind === 'dare' ? 'hurt' : 'point', 1.4)
        stage.shake(0.5)
        stage.flash(0.25, TEAM[e.id])
        burst(hx, HERO.y + 30, TEAM_RAMP[e.id], 1.2)
        fx.pillar(px(hx), px(HERO.y - 40), 7, 1.5, Math.PI / 2, TEAM_RAMP[e.id], 0.6)
        fx.crack(px(hx), px(HERO.y - 38), 3, TEAM_RAMP[e.id], 0.7)
        if (e.steal) { stage.split(4); fx.text('插隊！', px(hx), px(HERO.y + 96), { size: 22, life: 1.2 }) }
        break
      }
      case 'answer': fx.ring(px(heroes[e.id].x), px(HERO.y), 3, TEAM_RAMP[e.id], { life: 0.5, thick: 5 }); break
      case 'card': {
        const k = Math.max(0, played ? 0 : s.players[e.id].card)
        const [x, y] = cardPos(e.id, k)
        played = { id: e.card, by: e.id, x, y, t: 0 }
        heroes[e.id].play('point', 1.2)
        fx.sparks(px(x), px(y), 20, CARD_RAMP[e.card], { speed: 7, life: 0.4 })
        fx.glow(px(x), px(y), 2, CARD_RAMP[e.card], { life: 0.4 })
        break
      }
      case 'free': { const hx = heroes[e.id].x; fx.sparks(px(hx), px(HERO.y), 18, 'gold', { speed: 6, life: 0.5 }); fx.text('恢復搶答', px(hx), px(HERO.y + 80), { size: 15, life: 1.1 }); break }
      case 'miss': {
        const hx = heroes[e.id].x
        heroes[e.id].play('hurt', 1.6)
        heroes[e.id].flash(1)
        stage.shake(0.4)
        lockFx(e.id, e.dared ? '激將成功！' : '')
        break
      }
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
        lockFx(e.by, e.dared ? '激將成功！' : '')
        break
      }
      case 'expose': heroes[e.id].play('think', 1.1); stage.shake(0.2); break
      case 'exposed': {
        const foe = 1 - e.by
        const [x, y] = slipPos(e.i)
        slips[e.i].pop = 1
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
          lockFx(e.by)
        }
        break
      }
      case 'checked': {
        const lie = c.clues[e.i].lie
        const [x, y] = slipPos(e.i)
        slips[e.i].pop = 1
        stage.shake(0.55)
        stage.flash(0.25, lie ? '#ffb0a0' : '#c8ffc0')
        burst(x, y, lie ? 'fire' : 'leaf', 1)
        fx.bolt(0, px(20), px(x), px(y), lie ? '#ff8a6a' : '#a8f0a0', { w: 4, life: 0.35 })
        break
      }
      case 'check': stage.shake(0.2); break
      case 'cold': {
        const [x, y] = cellPos(e.i)
        for (let i = 0; i < 14; i += 1) fx.puff(px(x + fx.R(-30, 30)), px(y + fx.R(-46, 46)), fx.R(0.3, 0.6), 'dust', { life: fx.R(0.5, 1.1), vy: 0.8 })
        fx.text('逃走了！', px(x), px(y + 20), { size: 20, life: 1.6 })
        heroes.forEach((h) => h.play('hurt', 2.4))
        stage.shake(0.5)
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

  // 新手才會標出矛盾的證詞；其他難度要自己比對
  const aided = (s) => s.grade === 'easy'

  function drawPeople(s, dt) {
    const c = s.case
    const on = live(s)
    const acting = s.mode === 'accuse' ? s.act : null
    const truth = s.mode === 'solved' || s.mode === 'cold'
    dealT += dt
    c.list.forEach((who, i) => {
      const [x, y] = cellPos(i)
      const t = (dealT - 0.15 - i * 0.09) / 0.42
      const u = ease(t)
      const eyed = on ? s.players.filter((p) => p.at.zone === 's' && p.at.i === i) : []
      const cleared = c.cleared.includes(i)
      const mine = s.players.filter((p) => p.marks.has(i)).length
      jail[i] += dt
      wrongT[i] += dt
      flash[i] = Math.max(0, flash[i] - dt * 4)
      once(`deal${s.n}.${i}`, () => {})
      if (t > 0.9 && dealT < 3) once(`land${s.n}.${i}`, () => { flash[i] = 0.5; fx.dust(px(x), px(y - 50), 3, 0.5) })
      const caught = truth && i === c.culprit
      const gone = s.mode === 'cold' && caught && s.modeT > 0.25
      const held = answering(s) && eyed.some((p) => p.id === s.turn.by)
      const mood = caught ? (s.mode === 'cold' ? 'sly' : 'jailed') : acting?.i === i && !cleared ? 'accused' : wrongT[i] < 1.6 ? 'happy' : held ? 'held' : eyed.length ? 'eyed' : ''
      const out = s.solo ? s.players[0].marks.has(i) : mine === 2
      const dim = cleared ? 0.5 : truth && !caught ? 0.42 : out && !eyed.length ? 0.55 : 1
      people[i].draw(who, {
        x, y: y + (1 - u) * -260, mood, dim, flip: t < 0 ? 0 : t < 1 ? Math.abs(Math.cos((1 - u) * Math.PI * 1.5)) : 1, flash: flash[i], alpha: gone ? 0 : 1,
        hop: eyed.length ? Math.max(0, Math.round(Math.sin(clock * 6) * 2)) : 0
      }, dt)
      cells[i].u.mul.value.setScalar(cleared ? 0.55 : eyed.length || caught ? 1.12 : truth ? 0.5 : out ? 0.62 : 0.94)
      const down = u > 0.95
      if (down) tags[i].set(String(i + 1), x - 30, y - 47, { size: 13, color: caught ? '#ffe27a' : '#fff4e0' })
      else tags[i].hide()
      if (cleared) stamps[i].set('清白', x, y - 8 + Math.round((1 - ease(wrongT[i] / 0.2)) * 20), { size: 22, color: '#9af08a' })
      else stamps[i].hide()
      cross.forEach((set, id) => set[i].at(x + (id ? 25 : -25), y + 44).show(down && !truth && !cleared && s.players[id].marks.has(i)))
      const locked = jail[i] < 9 && s.case.culprit === i && (truth || s.phase === 'over' || s.mode === 'accuse')
      bars[i].show(locked)
      if (locked) bars[i].at(px(x), px(y + Math.round((1 - ease(jail[i] / 0.13)) * 130 + (jail[i] > 0.13 && jail[i] < 0.3 ? Math.sin((jail[i] - 0.13) * 37) * 5 : 0))))
    })
  }

  // 游標停在某人身上時，和他矛盾的證詞會出現 ✗（只有新手難度）
  function drawSlips(s, dt) {
    const c = s.case
    const truth = s.mode === 'solved' || s.mode === 'cold' || s.phase === 'over'
    const eyes = live(s) ? s.players.filter((q) => q.at.zone === 's' && (!s.solo || !q.id)) : []
    slips.forEach((o, i) => {
      const clue = c.clues[i]
      const now = s.mode === 'reveal' && i >= s.round * 2
      o.hole.u.on.value = now ? 0.5 + Math.sin(clock * 6) * 0.5 : 0
      o.pop = Math.max(0, o.pop - dt * 3)
      // 公開：信封飛到定位，翻面變成證詞
      const t = now ? s.modeT - 0.4 - o.side * 0.75 : 9
      const flip = t < 0 ? 1 : t < 0.36 ? Math.abs(Math.cos((t / 0.36) * Math.PI)) : 1
      const open = !!clue && t > 0.18
      const sealed = !!clue && !open
      o.letter.show(sealed)
      o.wax.show(sealed && flip > 0.6)
      if (sealed) {
        const sh = t > -0.25 ? Math.round(Math.sin(clock * 60) * 2) : 0
        const slide = Math.round((1 - back((t + 0.75 + o.side * 0.75) / 0.35)) * 170) * (o.side ? 1 : -1)
        o.letter.at(px(o.x + sh + slide), px(o.y)).u.scale.value.set(1, flip)
        o.wax.at(o.x + sh + slide, o.y - 3)
      }
      if (open && t < 1) once(`open${s.n}.${i}`, () => { o.pop = 1; paperBits(o.x, o.y, 14); fx.ring(px(o.x), px(o.y), 1.8, 'violet', { life: 0.35 }); stage.shake(0.22); heroes[o.side].nudge(2.4) })
      const y = o.y + Math.round(Math.sin(o.pop * Math.PI) * 5)
      o.paper.show(open)
      if (!open) {
        o.icon.show(false)
        for (const n of ['meta', 'no', 'text', 'note', 'stamp']) o[n].hide()
        for (const m of [...o.miss, ...o.doubt]) m.hide()
        return
      }
      const tellAll = truth && s.modeT > 0.9 + i * 0.16
      const known = clue.open || tellAll
      if (tellAll && !clue.open && s.mode !== 'cold') once(`tell${s.n}.${i}`, () => { o.pop = 1; if (clue.lie) fx.sparks(px(o.x), px(o.y), 12, 'fire', { speed: 5, life: 0.35 }) })
      const conflict = aided(s) ? eyes.filter((q) => !fits(c.list, clue, q.at.i)) : []
      o.paper.at(px(o.x), px(y)).u.scale.value.set(1, flip)
      const tone = known ? (clue.lie ? '#ff8a8a' : '#a8f0a0') : conflict.length ? TEAM[conflict[0].id] : ''
      o.paper.flash(tone || '#ffffff', tone ? 0.34 : o.pop * 0.5)
      const meta = clue.topic.icon === 'meta'
      o.icon.show(!meta && flip > 0.6)
      if (meta) o.meta.set('？', o.x - 49, y, { size: 22, color: '#7a2ac8', ink: '#fff4e0' })
      else { o.icon.frame(`i-${clue.topic.icon}`).at(px(o.x - 51), px(y)); o.meta.hide() }
      o.no.set(String(i + 1), o.x - 61, y + 13, { size: 12, color: '#ffe27a' })
      const under = known && clue.lie
      const ink = { size: 14, color: INK, ink: null, align: -1 }
      o.text.set(sayText(clue), o.x - 36, y + (under ? 7 : 0), ink)
      if (under) o.note.set(meta ? '這句說錯了' : `其實${truthText(clue)}`, o.x - 36, y - 10, { ...ink, size: 11, color: '#a01838' })
      else o.note.hide()
      if (known) o.stamp.set(clue.lie ? '假' : '真', o.x + 55, y - 2, { size: 20 + (o.pop > 0.7 ? 3 : 0), color: clue.lie ? '#e01f3c' : '#1f9a4a', ink: '#fff4e0' })
      else o.stamp.hide()
      for (const q of [0, 1]) {
        if (!known && conflict.some((w) => w.id === q)) o.miss[q].set('✗', o.x + (o.side ? -SLIP.w / 2 - 1 : SLIP.w / 2 + 1), y + (conflict.length > 1 ? (q ? -9 : 9) : 0), { size: 20, color: TEAM[q] })
        else o.miss[q].hide()
        if (!known && s.players[q].doubts.has(i)) o.doubt[q].set('假？', o.x + (q ? 54 : 26), y - 15, { size: 12, color: TEAM[q] })
        else o.doubt[q].hide()
      }
    })
  }

  function drawCards(s, dt) {
    s.players.forEach((p, id) => {
      for (const c of CARDS) {
        const o = hands[id][c.id]
        const k = p.hand.indexOf(c.id)
        const have = k >= 0
        o.face.show(have)
        o.glow.show(have && k === p.card && thinking(s) && !(s.solo && id))
        if (!have) { o.num.hide(); continue }
        const on = k === p.card && !(s.solo && id)
        o.lift += ((on && live(s) && !answering(s) ? 4 + p.hold * 8 + (p.armed ? 8 : 0) : 0) - o.lift) * Math.min(1, dt * 16)
        const [x, y] = cardPos(id, k, p.hand.length)
        o.x = o.x === undefined ? x : o.x + (x - o.x) * Math.min(1, dt * 12)
        const sh = p.hold > 0.1 ? Math.round(Math.sin(clock * 55) * p.hold * 2) : 0
        o.face.at(px(Math.round(o.x) + sh), px(Math.round(y + o.lift)))
        o.face.u.mul.value.setScalar(on ? 1.15 : 0.8)
        o.glow.at(o.x + sh, y + o.lift)
        o.glow.u.hold.value = p.hold
        o.glow.u.on.value = 0.65 + Math.sin(clock * 5) * 0.35
        if (s.solo && !id && !isTouch) o.num.set(String(k + 1), o.x, y - 20 + Math.round(o.lift), { size: 12 })
        else o.num.hide()
      }
    })
    // 打出的牌飛到畫面中央翻開，再化成光
    for (const k in shown) shown[k].show(false)
    if (!played) return
    played.t += dt
    const t = played.t
    const out = 0.95
    if (t > out) {
      burst(0, 30, CARD_RAMP[played.id], 1.5)
      stage.flash(0.2, '#fff3c0')
      played = null
      return
    }
    const u = back(t / 0.38)
    const m = shown[played.id].show(true).at(px(Math.round(played.x * (1 - u))), px(Math.round(played.y + (30 - played.y) * u + Math.sin(Math.min(1, t / 0.38) * Math.PI) * 40)))
    const z = 0.34 + 0.66 * ease(t / 0.38) + (t > 0.8 ? (t - 0.8) * 1.6 : 0)
    m.u.scale.value.set(z * Math.max(0.06, Math.abs(Math.cos(Math.min(1, t / 0.42) * Math.PI * 2))), z)
    m.u.rot.value = (1 - Math.min(1, t / 0.4)) * (played.by ? -0.7 : 0.7)
    m.flash('#ffffff', t > 0.8 ? (t - 0.8) * 5 : 0)
    if (Math.random() < 0.7) fx.gather(0, px(30), CARD_RAMP[played.id], 3, 2)
  }

  function drawDesk(s) {
    const c = s.case
    deskAt = 0
    const gold = '#ffe27a'
    if (thinking(s)) {
      write(`第 ${s.round + 1} / ${RULES.rounds} 回合`, 0, DESK.y + 24, { size: 13, color: '#d8c8f0' })
      write(`${CLUES} 句有 ${c.lies} 句假話`, 0, DESK.y + 1, { size: 15, color: gold })
      write(s.round < RULES.rounds - 1 ? `現在破案扣 ${RULES.early}` : `最後機會，扣 ${RULES.late}`, 0, DESK.y - 22, { size: 13 })
      s.players.forEach((p, id) => {
        const x = (id ? 1 : -1) * 146
        if (s.solo && id) {
          write('想通就搶答', x, DESK.y + 14, { size: 13, color: TEAM[1] })
          write('答錯少一回合', x, DESK.y - 10, { size: 13 })
          return
        }
        const card = CARD_OF[p.hand[p.card]]
        if (p.armed) {
          write('選一句證詞查證', x, DESK.y + 14, { size: 14, color: gold })
          write('選其他地方就收回', x, DESK.y - 10, { size: 12 })
          return
        }
        write(card ? `技能牌：${card.name}` : '技能牌用完了', x, DESK.y + 14, { size: 13, color: TEAM[id] })
        if (card) write(card.text, x, DESK.y - 10, { size: 12 })
      })
    }
    if (s.mode === 'buzz') write(s.turn.kind === 'dare' ? `${SIDE[s.turn.by]}被激將，馬上作答！` : `${SIDE[s.turn.by]}搶到作答權！`, 0, DESK.y, { size: 18, color: TEAM[s.turn.by] })
    if (answering(s)) {
      write(`${SIDE[s.turn.by]}作答`, 0, DESK.y + 18, { size: 18, color: TEAM[s.turn.by] })
      write(s.players[s.turn.by].exposed ? '這案拆穿過了，只能指出兇手' : '指出兇手，或指出一句假話', 0, DESK.y - 11, { size: 14 })
    }
    if (s.act?.done && (s.mode === 'accuse' || s.mode === 'expose')) write(s.act.right ? '答對了！' : `答錯！${SIDE[s.act.by]}下一回合不能搶答`, 0, DESK.y, { size: 17, color: s.act.right ? '#a8f0a0' : TEAM[s.act.by] })
    if (s.mode === 'miss') write('來不及作答，少一回合搶答', 0, DESK.y, { size: 17, color: TEAM[s.turn.by] })
    if (s.mode === 'reveal') write(`新證詞！${CLUES} 句裡總共有 ${c.lies} 句假話`, 0, DESK.y, { size: 17, color: gold })
    if (s.mode === 'deal') { write(`第 ${s.n} 案：兇手就在這 12 人之中`, 0, DESK.y + 14, { size: 17, color: gold }); write(`證人會說 ${CLUES} 句話，其中 ${c.lies} 句是假話`, 0, DESK.y - 14, { size: 14 }) }
    if (s.mode === 'check') write(s.act.done ? '' : `測謊機正在查證第 ${s.act.i + 1} 句…`, 0, DESK.y, { size: 17, color: gold })
    if (s.mode === 'solved' || s.mode === 'cold') {
      write(s.mode === 'cold' ? `時間到！兇手是 ${c.culprit + 1} 號，沒有人破案` : `${SIDE[s.act.by]}破案！兇手是 ${c.culprit + 1} 號`, 0, DESK.y + 16, { size: 18, color: gold })
      write(`蓋上「假」的就是證人說的假話`, 0, DESK.y - 14, { size: 13 })
    }
    for (let k = deskAt; k < desk.length; k += 1) desk[k].hide()

    let used = 0
    const row = (list, mid) => {
      const wide = list.map(([k, t]) => [k ? Math.max(18, k.length * (k === '空白' ? 13 : 9) + 8) : 0, t.length * 13 + 4])
      let x = mid - wide.reduce((n, [a, b]) => n + a + b + 12, -12) / 2
      list.forEach(([k, t], i) => {
        const cap = caps[used++]
        const [a, b] = wide[i]
        cap.box.show(!!k)
        if (k) { cap.box.at(x + a / 2, -200).u.s.value.set(a, 17); cap.key.set(k, x + a / 2, k === '.' || k === ',' ? -196 : -199, { size: k === '.' || k === ',' ? 22 : 13, color: INK, ink: null }) } else cap.key.hide()
        cap.text.set(t, x + a + 3, -200, { size: 13, align: -1 })
        x += a + b + 12
      })
    }
    touchHint.hide()
    const mine = answering(s) ? s.turn.by : -1
    if (isTouch) {
      if (thinking(s)) touchHint.set('點嫌疑人或證詞移動游標，想通了就按「搶答」', 0, -201, { size: 15 })
      else if (mine === 0) touchHint.set('點選兇手或假話，再按「確定」', 0, -201, { size: 15 })
    } else if (s.solo) { if (thinking(s) || mine === 0) row(SOLO[thinking(s) ? 'think' : 'answer'], 0) } else HELP.forEach((h, id) => { if (thinking(s) || mine === id) row(h[thinking(s) ? 'think' : 'answer'], id ? 118 : -118) })
    for (let k = used; k < caps.length; k += 1) { caps[k].box.show(false); caps[k].key.hide(); caps[k].text.hide() }
  }

  // 偵探頭上的狀態
  function stateOf(s, p) {
    if (s.mode === 'solved' || s.mode === 'cold') return ''
    if (p.lock) return p.lock > 1 ? '下回合不能搶答' : '這回合不能搶答'
    if (answering(s) && s.turn.by === p.id) return `作答中 ${Math.ceil(s.left)}`
    return ''
  }

  function drawCursors(s) {
    s.players.forEach((p, id) => states[id].set(stateOf(s, p), HERO.x * (id ? 1 : -1), -45, { size: 12, color: p.lock ? '#ff9a9a' : '#ffe27a' }))
    s.players.forEach((p, id) => {
      const on = live(s)
      const mine = answering(s) && s.turn.by === id
      const q = cursors[id]
      q.show(on)
      if (!on) return
      const at = p.at
      const [x, y] = at.zone === 's' ? cellPos(at.i) : slipPos(at.i)
      const w = at.zone === 's' ? CELL.w : SLIP.w
      const h = at.zone === 's' ? CELL.h : SLIP.h
      const o = q.o ??= { x, y, w, h }
      // 游標滑過去，而不是瞬間跳過去
      for (const [k, v] of [['x', x], ['y', y], ['w', w], ['h', h]]) o[k] += (v - o[k]) * 0.34
      q.at(o.x, o.y)
      q.u.s.value.set(o.w + 14, o.h + 14)
      q.u.box.value.set(Math.round(o.w), Math.round(o.h))
      q.u.off.value = id ? 4 : 0
      // 作答時外框就是倒數
      q.u.hold.value = mine ? s.left / RULES[s.turn.kind] : 0
      if (mine) {
        stage.light(px(x), px(y), TEAM[id], 3, 0.6 + Math.sin(clock * 9) * 0.2)
        if (Math.random() < 0.3) fx.gather(px(x), px(y), TEAM_RAMP[id], 2.2, 1)
      }
    })
  }

  // 搶答、指認、拆穿與查證的大場面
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
      ;[tx, ty] = slipPos(s.act.i)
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
    } else if (m === 'buzz') {
      ;[tx, ty] = [heroes[s.turn.by].x, HERO.y + 6]
      a = 0.62 * ease(T / 0.12) * Math.min(1, (SHOW.buzz - T) * 5)
      r = 62
    } else if (m === 'check') {
      const { i, done: told } = s.act
      const { lie } = s.case.clues[i]
      const V = T - 0.75
      a = 0.7 * ease(V / 0.3) * Math.min(1, (SHOW.check - T) * 3)
      ;[tx, ty] = slipPos(i)
      r = 74
      const y = 46 - Math.round((1 - back(V / 0.4)) * -260) + (V > 0.4 && !told ? Math.round(Math.sin(clock * 55) * 1.5) : 0) + Math.round(ease((T - 3.25) / 0.35) * 300)
      machine.at(0, px(y))
      needles.forEach((n, k) => {
        n.at(k ? 30 : -30, y - 21)
        n.u.ang.value = told ? (lie ? 0.9 : -0.9) + Math.exp(-(T - 2.3) * 7) * Math.sin((T - 2.3) * 34) * 0.5 : Math.sin(clock * (17 + k * 5)) * 0.9
      })
      if (V > 0.4 && !told && Math.random() < 0.5) fx.dot({ x: px(fx.R(-60, 60)), y: px(y + 30), vy: fx.R(1, 4), vx: fx.R(-2, 2), life: 0.3, size: 2, ramp: 'ice' })
      if (told) {
        slab.show(true).at(0, -50)
        slab.u.s.value.set(Math.round(330 * ease((T - 2.3) / 0.15)) || 1, 54)
        slab.u.a.value = Math.min(1, (SHOW.check - T) * 4)
        big[0].set(`第 ${i + 1} 句是${lie ? '假話' : '真話'}！`, 0, -50, { size: T < 2.38 ? 34 : 27, color: lie ? '#ff8a8a' : '#a8f0a0' })
      }
    } else if (m === 'think') {
      if (T < 0.05) for (const k of [...done]) if (k.startsWith('drum')) done.delete(k)
    }
    const up = m === 'check' && T > 0.75
    machine.show(up)
    needles.forEach((n) => n.show(up))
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
      pointer.cards = s.players[0].hand.length
      drawPeople(s, dt)
      drawSlips(s, dt)
      drawCards(s, dt)
      drawDesk(s)
      drawCursors(s)
      drawActs(s, dt)
      heroes.forEach((h, id) => h.draw(dt, live(s), s.players[id].lock ? 0.6 : 1))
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
