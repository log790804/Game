// 翻牌的畫面：占星書庫場景、游標、法術、格擋提示與鏡頭。規則只發事件，這裡負責呈現。
import { createPixelStage, GLSL } from '@/shared/pixel/stage'
import { createSpriteKit } from '@/shared/pixel/sprite'
import { createPixelFx } from '@/shared/pixel/fx'
import { assetUrl } from '@/utils/assetUrl'
import { KINDS, SIZES } from '../runes'
import { RULES } from '../sim'
import { createCards } from './cards'
import { createHero } from './hero'

const art = (n) => assetUrl(`/assets/G01/pixel/${n}.png`)
const TINT = ['#ff4a5a', '#3f9dff']
const LIGHT = ['#ffb070', '#8fe9ff']
const HUE = ['fire', 'ice']
const { PI } = Math
const boardSize = ({ cols, rows }) => [Math.floor((cols * 46 + 72) / 2) * 2, Math.floor((rows * 52 + 84) / 2) * 2]

export function createScene(THREE, canvas, { calm = false } = {}) {
  const stage = createPixelStage(THREE, canvas, { calm, minView: 320, maxView: 572 })
  const kit = createSpriteKit(stage)
  const fx = createPixelFx(stage, { z: 45 })
  const sky = kit.image(assetUrl('/assets/G19/pixel/sky.png'), 1000, 620, { z: -50 })
  const hall = kit.image(art('hall'), 1160, 640, { z: -40, normal: true })
  const ground = kit.image(art('floor'), 1160, 120, { z: -10, normal: true })
  const boards = Object.fromEntries(Object.entries(SIZES).map(([k, v]) => [k, kit.image(art(`board${k}`), ...boardSize(v), { z: 0, normal: true }).show(false)]))
  const cards = createCards(kit, stage, fx)
  const heroes = [0, 1].map((i) => createHero(kit, i))
  sky.u.scale.value.set(1.2, 1.1)

  const quad = (w, h, z, uniforms, body) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { t: { value: 0 }, a: { value: 1 }, c: { value: new THREE.Color() }, s: { value: new THREE.Vector2(w * stage.ppm, h * stage.ppm) }, ...uniforms },
      vertexShader: 'varying vec2 p; uniform vec2 s; void main(){ p = position.xy*s; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 p; uniform float t, a; uniform vec3 c; uniform vec2 s; ${Object.keys(uniforms).map((k) => `uniform ${uniforms[k].value.isVector2 ? 'vec2' : 'float'} ${k};`).join('')} ${GLSL} ${body}`
    }))
    m.scale.set(w, h, 1)
    m.visible = false
    m.frustumCulled = false
    m.renderOrder = z
    stage.scene.add(m)
    return m
  }
  const colour = (m, hex) => m.material.uniforms.c.value.setStyle(hex, THREE.LinearSRGBColorSpace)
  const put = (m, x, y) => m.position.set(stage.snap(x), stage.snap(y), 0)

  // 游標：四角框，兩人各一個大小，疊在同一張牌上也看得出來
  const cursors = [0, 1].map((i) => {
    const m = quad(1.5, 1.7, 22 + i, { inset: { value: 0 } }, `void main(){ vec2 h = vec2(${i ? '21.,25.' : '24.,28.'}) + inset; vec2 q = abs(floor(p) + .5); vec2 d = h - q; if (d.x < 0. || d.y < 0.) discard;
      bool edge = min(d.x, d.y) < 4. && q.x > h.x - 12. && q.y > h.y - 12.; if (!edge) discard; float k = min(d.x, d.y); bool rim = k < 1. || k >= 3. || q.x < h.x - 11. || q.y < h.y - 11.;
      gl_FragColor = vec4(rim ? vec3(.05,.02,.12) : mix(c, vec3(1.), a), 1.); }`)
    colour(m, TINT[i])
    return m
  })
  // 手上亮著的牌：粗框標出是誰的
  const holds = [0, 1].map((i) => {
    const m = quad(1.3, 1.5, 3, {}, 'void main(){ vec2 q = abs(floor(p) + .5); vec2 h = vec2(23., 27.); if (q.x > h.x || q.y > h.y || q.x + q.y > h.x + h.y - 4.) discard; gl_FragColor = vec4(mix(c, vec3(1.), a), 1.); }')
    colour(m, TINT[i])
    return m
  })
  // 腳下魔法陣
  const circles = [0, 1].map((i) => {
    const m = quad(2.6, 0.5, 20, {}, `void main(){ vec2 q = vec2(p.x/s.x, p.y/s.y)*2.; float r = length(q); if (r > 1.) discard; float g = atan(q.y, q.x) + t; float v = step(.86, r) + step(.6, r)*step(r, .68) + step(.68, r)*step(r, .86)*step(.6, fract(g*6./PI2)); v *= a; if (v < .1) discard; gl_FragColor = vec4(c*v, v*.4); }`.replace('PI2', '6.2832'))
    colour(m, TINT[i])
    return m
  })
  const shields = [0, 1].map((i) => {
    const m = quad(2.8, 3, 40, {}, `void main(){ vec2 q = p/(s*.5); float r = length(q); if (r > 1.) discard; vec2 h = vec2(p.x*.1, p.y*.115); h.x += mod(floor(h.y), 2.)*.5; vec2 f = abs(fract(h) - .5); float hex = step(.42, max(f.x, f.y));
      float v = ditherStep(smoothstep(.5, 1., r)*.8 + hex*.25 + step(.92, r)*.6 + a*.5, 5.); gl_FragColor = vec4(mix(c, vec3(1.), a*.8)*v, v*.45); }`)
    colour(m, LIGHT[i])
    return m
  })
  const wards = [0, 1].map(() => {
    const m = quad(2.7, 2.9, 39, {}, 'void main(){ float r = length(p/(s*.5)); if (r > 1. || r < .84) discard; float g = atan(p.y, p.x) + t*1.5; float k = step(.35, fract(g*8./6.2832)); vec3 k2 = r > .95 ? c*.6 : mix(c, vec3(1.), .35*k); gl_FragColor = vec4(k2, .9)*step(bayer(gl_FragCoord.xy), .1 + k*.5); }')
    colour(m, '#ffc83a')
    return m
  })
  // 攻擊飛近時收縮的圈：縮到貼身就是格擋時機
  const cues = [0, 1].map(() => quad(4.4, 4.4, 41, { R: { value: 80 } }, 'void main(){ float r = abs(length(p) - R); if (r > 2.5) discard; gl_FragColor = vec4(r > 1.5 ? vec3(.05,.02,.12) : c, 1.); }'))
  const ices = [0, 1].map(() => quad(2.1, 2.7, 38, {}, `void main(){ vec2 q = p/(s*.5); float e = abs(q.x)*.9 + pow(abs(q.y), 3.)*.45; if (e > .9) discard; float n = vnoise(vec2(p.x*.09 + p.y*.05, p.y*.07)); float f = step(.5, fract(n*3.5 + p.x*.012)); float v = e > .8 ? 1. : .35 + f*.22; vec3 k = mix(vec3(.35,.72,1.), vec3(.9,1.,1.), e > .8 ? .7 : f*.5); gl_FragColor = vec4(k*v, v*.75); }`))
  const arrow = quad(0.8, 0.7, 42, {}, 'void main(){ float d = abs(p.x) - (p.y + s.y*.5)*.62; if (d > 0.) discard; gl_FragColor = vec4(d > -2.5 || p.y > s.y*.5 - 2.5 ? vec3(.05,.02,.12) : c, 1.); }')
  // 必殺技：壓暗背景並放出集中線，但不蓋住牌面
  const cine = quad(40, 26, -5, { o: { value: new THREE.Vector2() } }, `void main(){ vec2 d = p - o; float g = atan(d.y, d.x)*16.; float k = hash(vec2(floor(g), floor(t*15.))); float w = step(.58, k)*smoothstep(90. + k*120., 330., length(d))*smoothstep(.5, .2, abs(fract(g) - .5));
    float v = floor(a*.8*24. + .5)/24.; gl_FragColor = vec4(mix(vec3(.03,.01,.10), c, w*.9)*v, v); }`)
  const orbs = Array.from({ length: 10 }, () => kit.sprite(cards.runes, { z: 43, lit: false }).show(false))

  let sim = null
  let aspect = 16 / 9
  let clock = 0
  let hot = 0
  let dim = 0
  let motes = 0
  const cur = [{ x: 0, y: 0, pop: 0 }, { x: 0, y: 0, pop: 0 }]
  const flashG = [0, 0]
  const chest = (p) => p.y + 0.05

  function burst(x, y, ramp, k) {
    fx.star(x, y, 0.9 + k * 1.6, ramp, { n: k > 0.5 ? 14 : 10, life: 0.2 + k * 0.12 })
    fx.ring(x, y, 1.4 + k * 2.2, ramp, { life: 0.3 + k * 0.15, thick: 5 })
    fx.glow(x, y, 2 + k * 2.4, ramp, { life: 0.3, light: 0.9 })
    fx.sparks(x, y, 14 + Math.round(k * 26), ramp, { speed: 9 + k * 9, life: 0.4 })
  }

  const api = {
    stage, cards, get sim() { return sim },
    ready: stage.loaded(),
    resize(w, h, r) { aspect = w / h; stage.resize(w, h, r) },
    reset(s) { sim = s; cards.reset(); heroes.forEach((h) => h.reset()); cur.forEach((c) => { c.fresh = true }) },
    // 螢幕位置（0~1）換算成牌格或角色
    pick(nx, ny) {
      if (!sim) return null
      const x = stage.cam.x + ((nx - 0.5) * stage.vw) / stage.ppm
      const y = stage.cam.y - ((ny - 0.5) * stage.vh) / stage.ppm
      const c = Math.floor(x / RULES.cellW + sim.cols / 2)
      const r = Math.floor(sim.rows / 2 - y / RULES.cellH)
      if (c >= 0 && r >= 0 && c < sim.cols && r < sim.rows) return { cell: r * sim.cols + c }
      for (const p of sim.players) if (Math.abs(x - p.x) < 1.2 && y > sim.floor - 0.3 && y < sim.floor + 2.9) return { hero: p.id }
      return null
    },
    event(e, s) {
      const p = s.players[e.id]
      const h = heroes[e.id]
      const c = HUE[e.id]
      switch (e.type) {
        case 'move': cur[e.id].pop = 1; break
        case 'flip': cur[e.id].pop = 2; h.play('flip'); fx.ring(e.x, e.y, 0.9, c, { life: 0.22, thick: 3 }); break
        case 'cover': break
        case 'deny': fx.text('對手的牌', e.x, e.y + 0.7, { size: 12, life: 0.6, bottom: '#c8a8ff' }); break
        case 'miss':
          h.play('miss')
          cards.flash(e.a, 0.35)
          cards.flash(e.b, 0.35)
          fx.text('不對！', e.x, e.y + 0.6, { size: 15, bottom: '#b0a0d8', top: '#ffffff', life: 0.65 })
          fx.sparks(e.x, e.y, 6, 'dust', { speed: 5, life: 0.25 })
          break
        case 'match': {
          const k = KINDS[e.kind]
          h.play('cast')
          h.impulse(3)
          cards.merge(e.a, e.b, e.x, e.y, RULES.merge)
          const pow = Math.min(1, 0.15 + e.combo * 0.17)
          fx.star(e.x, e.y, 1 + pow * 1.6, k.ramp, { delay: RULES.merge, n: 12, life: 0.28 })
          fx.ring(e.x, e.y, 1.6 + pow * 2, k.ramp, { delay: RULES.merge, life: 0.4, thick: 6 })
          fx.glow(e.x, e.y, 2.6, k.ramp, { life: 0.5, light: 0.9 })
          fx.sparks(p.x, chest(p), 10, c, { angle: PI / 2, spread: 0.9, speed: 8 })
          fx.text(e.steal ? '搶到了！' : k.name, e.x, e.y + 0.9, { size: e.steal ? 24 : 18, vy: 2.4, g: 2, life: 0.95, bottom: e.steal ? '#ff5a3a' : k.color })
          if (e.steal) { stage.shake(0.22); stage.split(1.6) }
          break
        }
        case 'heal': h.play('heal'); fx.text(`+${e.n}`, p.x, p.y + 1.7, { size: 20, bottom: '#5fd06a', vy: 2, g: 1.5 }); fx.pillar(p.x, s.floor, 3.4, 1.5, PI / 2, 'leaf', 0.5); for (let i = 0; i < 16; i += 1) fx.dot({ x: p.x + fx.R(-0.8, 0.8), y: s.floor + fx.R(0, 1), vy: fx.R(1, 3), life: fx.R(0.5, 1), size: 3, ramp: 'leaf', glow: 0.5 }); break
        case 'ward': fx.ring(p.x, chest(p), 1.9, 'gold', { life: 0.4 }); fx.glow(p.x, chest(p), 2.2, 'gold', { life: 0.4 }); break
        case 'wardHit': burst(p.x, chest(p), 'gold', 0.4); fx.text('護盾抵擋', p.x, p.y + 1.7, { size: 17, vy: 2, g: 2 }); stage.shake(0.15); break
        case 'reveal': for (const id of e.cards) { const k = cards.find(id); if (k) { fx.glow(k.x, k.y, 1, 'violet', { life: 0.5, light: 0.3 }); fx.sparks(k.x, k.y, 5, 'violet', { speed: 4 }) } } break
        case 'chaos': for (const id of e.cards) { const k = cards.find(id); if (k) fx.ring(k.x, k.y, 0.9, 'violet', { life: 0.35 }) } stage.shake(0.18); break
        case 'freeze': fx.star(e.x, e.y, 1.8, 'ice', { n: 16, life: 0.3 }); fx.sparks(e.x, e.y, 26, 'ice', { speed: 9, life: 0.5, size: 3 }); fx.text(s.mode === 'turn' ? '時間減半！' : '凍住了！', e.x, e.y + 1.8, { size: 18, bottom: '#5fc8ff', vy: 2, g: 2 }); break
        case 'struggle': fx.sparks(e.x, e.y, 6, 'ice', { speed: 7, life: 0.25 }); h.impulse(2); break
        case 'thaw': for (let i = 0; i < 20; i += 1) fx.dot({ x: e.x + fx.R(-0.6, 0.6), y: e.y + fx.R(-0.8, 0.8), vx: fx.R(-6, 6), vy: fx.R(0, 7), g: 20, life: fx.R(0.3, 0.7), size: 4, ramp: 'ice', glow: 0.2, ground: s.floor }); break
        case 'guard': h.play('guard'); flashG[e.id] = 1; break
        case 'block': flashG[e.id] = 1; fx.sparks(e.x, e.y, 14, c, { speed: 9 }); fx.ring(e.x, e.y, 1.3, c, { life: 0.22 }); fx.text('擋下', e.x, e.y + 1.6, { size: 16, vy: 2, g: 2, top: '#ffffff', bottom: LIGHT[e.id] }); break
        case 'parry':
          burst(e.x, e.y, 'white', 0.8)
          fx.sparks(e.x, e.y, 30, 'ice', { angle: e.id ? PI : 0, spread: 0.7, speed: 18 })
          fx.text(e.n > 1 ? `反彈 ×${e.n}` : '完美反彈！', e.x, e.y + 1.7, { size: 22 + Math.min(8, e.n * 2), vy: 2, g: 2, top: '#ffffff', bottom: '#5fe6ff' })
          h.play('cast')
          stage.flash(0.35, '#c8fbff')
          stage.shake(0.3)
          stage.split(3)
          break
        case 'hit': {
          h.hit(e.k)
          const ramp = e.rush ? HUE[e.by] : KINDS[e.kind].ramp
          burst(e.x + fx.R(-0.2, 0.2), e.y + fx.R(-0.2, 0.2), ramp, e.last ? 1 : e.k * 0.9)
          fx.sparks(e.x, e.y, 8 + Math.round(e.k * 24), ramp, { angle: e.id ? 0.4 : PI - 0.4, spread: 0.7, speed: 12 + e.k * 10, ground: s.floor })
          fx.text(String(e.n), e.x + fx.R(-0.2, 0.2), e.y + 1.4, { size: 18 + Math.round(e.k * 14), vx: e.id ? 1 : -1, vy: 4.5, g: 9, life: 0.8, top: '#fffbe0', bottom: e.k > 0.6 ? '#ff5a3a' : '#ffb02a' })
          stage.shake(0.12 + e.k * 0.4)
          if (e.k > 0.5) { stage.split(2); stage.flash(0.2) }
          if (e.last) { stage.flash(0.7); stage.shake(0.6); fx.ring(e.x, e.y, 6, ramp, { life: 0.55, thick: 10 }) }
          break
        }
        case 'gaugeFull': fx.ring(p.x, chest(p), 2.6, 'gold', { life: 0.5 }); fx.sparks(p.x, chest(p), 26, 'gold', { speed: 9, life: 0.6, g: 4 }); fx.glow(p.x, chest(p), 3, 'gold', { life: 0.5 }); break
        case 'super':
          fx.star(e.x, e.y, 3.2, c, { n: 18, life: 0.5 })
          fx.ring(e.x, e.y, 6, c, { life: 0.6, thick: 8 })
          fx.glow(e.x, e.y, 6, c, { life: 0.8, power: 1 })
          fx.sparks(e.x, s.floor + 0.2, 50, c, { angle: PI / 2, spread: 1.2, speed: 15, life: 0.8, g: -4 })
          stage.focus(e.x, e.y + 0.3, 0.5, 0.6)
          stage.flash(0.55, LIGHT[e.id])
          stage.shake(0.45)
          break
        case 'rush': {
          const f = s.players[1 - e.id]
          if (e.id === 0) { const a = fx.R(0, 360); fx.slash(f.x, chest(f), { from: a, to: a + 200, r: e.last ? 2.8 : fx.R(1.3, 2), width: e.last ? 1.2 : 0.5, ramp: 'fire', life: e.last ? 0.4 : 0.22, squash: fx.R(0.35, 0.9) }) } else for (let i = 0; i < (e.last ? 7 : 3); i += 1) fx.bolt(f.x + fx.R(-1.6, 1.6), stage.cam.y + stage.vh / 80 + 0.5, f.x + fx.R(-0.5, 0.5), s.floor, i ? '#8fe9ff' : '#ffffff', { w: e.last ? 5 : 3, life: 0.2 })
          if (e.last) fx.crack(f.x, s.floor, 4, c)
          break
        }
        case 'ko':
          h.ko()
          burst(e.x, e.y, HUE[e.by], 1)
          fx.pillar(e.x, e.y, 9, 3, e.id ? 0.3 : PI - 0.3, HUE[e.by], 0.7)
          stage.focus(e.x * 0.75, e.y + 0.7, 1, 0.62)
          stage.flash(0.8)
          stage.shake(0.9)
          break
        case 'late': fx.text('時間到', 0, 0.4, { size: 26, vy: 1.4, g: 1 }); break
        case 'turn': fx.ring(p.x, s.floor + 0.05, 2.2, c, { squash: 0.3, life: 0.4 }); break
        default:
      }
    },
    frame(s, dt, alpha, real) {
      if (s !== sim) api.reset(s)
      clock += dt
      const t = clock
      const a = s.freeze > 0 ? 1 : alpha
      // 鏡頭：盤面要避開上方的血條，窄螢幕則改以寬度為準
      const heroX = s.players[1].x + 1.15
      const view = Math.min(572, Math.max(((s.rows * RULES.cellH + 1.45) / 0.79) * 40, (heroX * 80) / aspect))
      stage.look(0, s.floor - 0.8 + Math.max(320, view) / 80, view)
      hot += ((s.frenzy ? 1 : 0) - hot) * (1 - Math.exp(-dt * 1.4))
      hall.at(stage.cam.x * 0.15, s.floor + 8)
      hall.u.mul.value.set(0.92 + hot * 0.3, 0.92 - hot * 0.18, 1 - hot * 0.25)
      sky.at(stage.cam.x * 0.5 - 1, s.floor + 7)
      sky.u.mul.value.set(0.5 + hot * 0.3, 0.46 - hot * 0.12, 0.7 - hot * 0.25)
      ground.at(0, s.floor - 0.75)
      for (const k in boards) boards[k].show(k === s.size).at(0, -0.05)
      cards.update(s, dt, a)
      heroes.forEach((h) => h.update(s, dt, t))

      const playing = s.phase !== 'over'
      s.players.forEach((p, i) => {
        const active = s.mode !== 'turn' || s.turn === i
        const to = s.cellPos(p.cur)
        const k = cur[i]
        if (k.fresh) { Object.assign(k, { x: to.x, y: to.y, fresh: false }) }
        const e = 1 - Math.exp(-real * 38)
        k.x += (to.x - k.x) * e
        k.y += (to.y - k.y) * e
        k.pop = Math.max(0, k.pop - real * 8)
        cursors[i].visible = playing && active && p.freeze <= 0
        put(cursors[i], k.x, k.y)
        const u = cursors[i].material.uniforms
        u.inset.value = Math.round(Math.sin(t * 7) * 0.6 - (k.pop > 1 ? 3 : 0) + (p.lock > 0 ? 1 : 0))
        u.a.value = k.pop > 0 ? 0.6 : p.lock > 0.12 ? -0.45 : 0

        const slot = p.first && cards.find(p.first.id)
        holds[i].visible = !!slot
        if (slot) { put(holds[i], slot.x, slot.y); holds[i].material.uniforms.a.value = 0.2 + 0.2 * Math.sin(t * 9) }

        const cy = chest(p)
        circles[i].visible = playing
        put(circles[i], p.x, s.floor)
        circles[i].material.uniforms.t.value = t * (active ? 1.6 : 0.3)
        circles[i].material.uniforms.a.value = active ? 0.75 + Math.sin(t * 4) * 0.2 : 0.3
        flashG[i] = Math.max(0, flashG[i] - dt * 5)
        shields[i].visible = p.guard > 0
        shields[i].material.uniforms.a.value = flashG[i]
        put(shields[i], p.x, cy)
        if (p.guard > 0) stage.light(p.x, cy, LIGHT[i], 2.6, 0.6)
        wards[i].visible = p.ward && playing
        wards[i].material.uniforms.t.value = t
        put(wards[i], p.x, cy)
        ices[i].visible = p.freeze > 0 && s.players[1 - i].rush === 0 && playing
        put(ices[i], p.x, cy + 0.05)
        const due = s.incoming(i)
        cues[i].visible = due < 0.5
        if (due < 0.5) {
          cues[i].material.uniforms.R.value = 36 + due * 100
          colour(cues[i], due < RULES.parry ? '#ffffff' : due < RULES.guard ? '#ffe27a' : '#ff7a5a')
          put(cues[i], p.x, cy)
        }
        stage.light(p.x, s.floor + 1.8, LIGHT[i], 3.4, active ? 0.34 : 0.12)
      })
      arrow.visible = s.mode === 'turn' && playing
      if (arrow.visible) { colour(arrow, TINT[s.turn]); put(arrow, s.players[s.turn].x, s.players[s.turn].y + 1.9 + Math.abs(Math.sin(t * 5)) * 0.2) }

      orbs.forEach((o, i) => {
        const shot = s.shots[i]
        o.show(!!shot && shot.t >= 0)
        if (!shot || shot.t < 0) return
        const x = shot.px + (shot.x - shot.px) * a
        const y = shot.py + (shot.y - shot.py) * a
        const k = 1.2 + Math.min(0.6, shot.dmg / 30)
        o.frame('rune', shot.rune).at(x, y)
        o.u.scale.value.set(k, k)
        o.u.rot.value = Math.round((shot.t * 14 * (shot.to ? -1 : 1)) / 0.39) * 0.39
        const { ramp } = KINDS[shot.kind]
        stage.light(x, y, fx.ramp(ramp)[1], 3, 0.9)
        if (dt > 0) {
          const back = shot.to ? -1 : 1
          for (let n = 0; n < 2; n += 1) fx.dot({ x: x + fx.R(-0.25, 0.25), y: y + fx.R(-0.25, 0.25), vx: back * fx.R(1, 4), vy: fx.R(-1, 1), life: fx.R(0.2, 0.45), size: 4, ramp, glow: 0.6 })
          fx.dot({ x, y, life: 0.16, size: 9, ramp: HUE[shot.by], glow: 0.75 })
        }
      })

      const rush = s.players.find((p) => p.rush > 0)
      dim += ((rush ? 1 : 0) - dim) * (1 - Math.exp(-real * 10))
      cine.visible = dim > 0.03
      if (cine.visible) {
        const u = cine.material.uniforms
        u.a.value = dim
        u.t.value = t
        put(cine, stage.cam.x, stage.cam.y)
        if (rush) { colour(cine, TINT[rush.id]); u.o.value.set((s.players[rush.rush < 7 ? 1 - rush.id : rush.id].x - stage.cam.x) * 40, (rush.y - stage.cam.y) * 40) }
      }
      motes -= dt
      while (motes < 0) {
        motes += 0.09
        fx.dot({ x: stage.cam.x + fx.R(-11, 11), y: s.floor + fx.R(0, 10), vx: fx.R(-0.2, 0.2), vy: fx.R(0.1, 0.5) * (1 + hot * 4), sway: 1.4, life: fx.R(1.5, 3.5), size: 1.6, ramp: hot > 0.5 ? 'fire' : Math.random() < 0.3 ? 'gold' : 'violet', glow: 0.6 })
      }
      fx.update(dt)
      stage.render(dt, real)
    },
    dispose() { cards.dispose(); stage.dispose() }
  }
  return api
}
