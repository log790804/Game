// 找不同的畫面：畫廊牆面、四張圖（手機兩張）、放大鏡、圈選記號、干擾卡與特效。
import { createPixelStage, GLSL } from '@/shared/pixel/stage'
import { createSpriteKit } from '@/shared/pixel/sprite'
import { createPixelFx } from '@/shared/pixel/fx'
import { isTouch } from '@/shared/touch/device'
import { keyFor } from '@/shared/arcade/solo'
import { assetUrl } from '@/utils/assetUrl'
import { arrange, layout } from '../layout'
import { bindPointer, pointer } from '../pointer'
import { PH, pictureOf, PW, SCENE_KEYS } from '../puzzle'
import { CARDS, FOG, RULES, TWISTS } from '../sim'
import { createPainter, createPicture } from './picture'
import { createLabels } from './label'

const art = (n) => assetUrl(`/assets/G22/pixel/${n}.png`)
const TEAM = ['#ff5a4a', '#4aa8ff']
const LIGHT = ['#ffb08a', '#a8e4ff']
const RAMP = ['fire', 'ice']
const TINT = { fog: 'white', dark: 'violet', mirror: 'ice', mosaic: 'gold', decoy: 'violet', peek: 'gold' }
const { PI } = Math

export function createView(THREE, canvas, { calm = false } = {}) {
  const stage = createPixelStage(THREE, canvas, { calm, minView: 380, maxView: 676, bloom: 0.26, buffer: [1200, 680] })
  const kit = createSpriteKit(stage)
  const fx = createPixelFx(stage)
  const label = createLabels(stage)
  const unbind = bindPointer(canvas, stage)
  const M = 1 / stage.ppm // 像素換算成公尺
  arrange(isTouch, 16 / 9)

  const atlas = stage.texture(art('props'))
  const bgs = Object.fromEntries(SCENE_KEYS.map((k) => [k, stage.texture(art(`bg_${k}`))]))
  let paint = null

  const quad = (w, h, z, uniforms, body) => {
    const decl = Object.keys(uniforms).map((k) => `uniform ${uniforms[k].value?.isVector2 ? 'vec2' : uniforms[k].value?.isColor ? 'vec3' : 'float'} ${k};`).join('')
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { t: { value: 0 }, c: { value: new THREE.Color(1, 1, 1) }, s: { value: new THREE.Vector2(w, h) }, ...uniforms },
      vertexShader: 'varying vec2 p; uniform vec2 s; void main(){ p = position.xy*s; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 p; uniform float t; uniform vec3 c; uniform vec2 s; ${decl} ${GLSL} ${body}`
    }))
    m.scale.set(w * M, h * M, 1)
    m.frustumCulled = false
    m.renderOrder = z
    stage.scene.add(m)
    return m
  }
  const colour = (m, hex) => m.material.uniforms.c.value.setStyle(hex, THREE.LinearSRGBColorSpace)
  const size = (m, w, h) => { m.material.uniforms.s.value.set(w, h); m.scale.set(w * M, h * M, 1) }

  // 畫廊牆面：菱格壁紙，兩道隊色燈光從上方掃過
  const wall = quad(1240, 720, 0, { duel: { value: isTouch ? 0 : 1 } }, `
    void main(){ vec2 k = mod(p, vec2(28., 40.)) - vec2(14., 20.); float d = abs(k.x)/14. + abs(k.y)/20.; vec3 a = vec3(.105,.065,.215); vec3 q = d < .82 ? a*1.28 : a; if (abs(d - .82) < .06) q = a*1.75; if (d < .16) q = vec3(.42,.29,.2);
      vec3 l = mix(vec3(.5,.2,.55), p.x < 0. ? vec3(.85,.16,.2) : vec3(.14,.36,.9), duel); float b = 0.;
      for (int i = 0; i < 4; i++){ float x = (float(i) - 1.5)*s.x*.24; float w = x + sin(t*.35 + float(i)*1.9)*60.; float y = (s.y*.5 - p.y)/s.y; b += smoothstep(1., .0, abs(p.x - mix(x, w, y))/(26. + y*120.))*(1. - y*.6); }
      q += l*ditherStep(b*.42, 7.)*.55; gl_FragColor = vec4(q, 1.); }`)

  // 圖框：金色像素框，外圈是隊色；hot 時發亮（被干擾、獲勝）
  const FRAME = `void main(){ vec2 h = s*.5; vec2 d = h - abs(p); float e = min(d.x, d.y); if (e < 0.) discard; vec3 g = (p.y > 0. ? d.y < d.x : d.x < d.y && p.x < 0.) ? vec3(1.,.86,.5) : vec3(.66,.36,.2);
    vec3 q = e < 1. ? vec3(.05,.03,.11) : e < 3. ? mix(c*.75, vec3(1.), hot*(.5 + .5*sin(t*16.))) : e < 4. ? vec3(.05,.03,.11) : g; if (d.x < 9. && d.y < 9. && e >= 1.) q = max(d.x, d.y) > 8. ? vec3(.05,.03,.11) : mix(vec3(1.,.8,.36), vec3(1.), step(d.x + d.y, 8.)*.5); gl_FragColor = vec4(q, 1.); }`
  // 圈選記號：手繪感的圓圈，依進度畫出來
  const LOOP = `void main(){ vec2 r = s*.5 - 5.; float a = atan(p.y/r.y, p.x/r.x); float w = 1. + .035*sin(a*2. + seed) + .02*sin(a*5. + seed*2.); float d = (length(p/r)/w - 1.)*min(r.x, r.y); float k = mod(a/6.2832 + .3, 1.); if (k > go || abs(d) > 3.2) discard;
    gl_FragColor = vec4(abs(d) > 2.1 ? vec3(.06,.03,.12) : d > .6 ? mix(c, vec3(1.), .55) : c, 1.); }`

  const pics = layout.pics.map((q, n) => {
    const frame = quad(PW + 8, PH + 8, 4, { hot: { value: 0 } }, FRAME)
    colour(frame, TEAM[q.p])
    const loops = Array.from({ length: RULES.diffs }, (_, i) => quad(60, 60, 12, { go: { value: 0 }, seed: { value: i * 1.7 + n } }, LOOP))
    const glass = kit.image(art(`glass${q.p + 1}`), 56, 56, { z: 20 })
    glass.u.origin.value.set(-20, 20) // 鏡心對準指的位置
    const aim = quad(9, 9, 19, {}, 'void main(){ vec2 a = abs(p); bool on = (a.x < .9 && a.y < 4.) || (a.y < .9 && a.x < 4.); if (!on) discard; gl_FragColor = vec4(1.); }')
    return { n, frame, pic: createPicture(stage, TEAM[q.p]), loops, glass, aim, text: label(30), sub: label(30), how: label(30), rules: Object.fromEntries(Object.entries(TWISTS).map(([k, t]) => [k, kit.image(art(t.icon), 44, 44, { z: 30 }).show(false)])),  x: 0, y: 0, shown: false }
  })

  const fogs = [0, 1].map(() => {
    const data = new Uint8Array(FOG.w * FOG.h * 4).fill(255)
    const tex = new THREE.DataTexture(data, FOG.w, FOG.h)
    Object.assign(tex, { magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, needsUpdate: true })
    return { data, tex }
  })
  pics.forEach((o, i) => { o.pic.u.fogMap.value = fogs[layout.pics[i].p].tex })

  // 干擾卡：大格是下一張要丟的，小格是備用
  const SLOT = `void main(){ vec2 d = s*.5 - abs(p); float e = min(d.x, d.y); vec3 q = e < 1. ? vec3(.05,.03,.11) : e < 3. ? mix(c*.35, mix(c, vec3(1.), .5 + .5*sin(t*9.)), hot) : vec3(.12,.075,.24) + (p.y > 0. ? .03 : 0.); gl_FragColor = vec4(q, 1.); }`
  const trays = isTouch ? [] : [0, 1].map((id) => [48, 34].map((w, k) => {
    const box = quad(w, w, 30, { hot: { value: 0 } }, SLOT)
    colour(box, TEAM[id])
    const icons = Object.fromEntries(Object.keys(CARDS).map((c) => [c, kit.image(art(`card_${c}`), 44, 44, { z: 31 }).show(false)]))
    if (k) Object.values(icons).forEach((s) => s.u.scale.value.setScalar(0.7))
    return { box, icons, key: k ? null : label(33), name: k ? null : label(33), pop: 0, had: '' }
  }))
  // 上方一排寶石：這張圖的不同被誰拿走
  const gems = Array.from({ length: RULES.diffs }, () => ({ m: quad(20, 20, 30, { on: { value: 0 } }, `
    void main(){ float d = abs(p.x) + abs(p.y); if (d > 9.5) discard; vec3 q = d > 8. ? vec3(.05,.03,.11) : on < .5 ? (d > 6. ? vec3(.42,.34,.62) : vec3(.16,.1,.3)) : (p.x + p.y > 3. ? mix(c, vec3(1.), .7) : p.y - p.x > 0. ? mix(c, vec3(1.), .25) : c*.8); gl_FragColor = vec4(q, 1.); }`), pop: 0, by: -1 }))
  // 狂按搶答：紅藍兩邊互推的能量條
  const tug = quad(560, 40, 46, { k: { value: 0.5 }, left: { value: 1 } }, `
    void main(){ vec2 d = s*.5 - abs(p); float e = min(d.x, d.y); if (d.x + d.y < 6.) discard; float x = p.x/s.x + .5; vec3 a = vec3(1.,.35,.27), b = vec3(.29,.66,1.); bool r = x < k; vec3 q = r ? a : b; q *= .72 + .28*step(0., p.y) + .2*step(.5, fract((p.x*(r ? -1. : 1.) + p.y*.6)/22. + t*2.4));
      if (abs(x - k) < .012) q = vec3(1.); if (e < 3.) q = vec3(1.,.86,.5); if (e < 1.2) q = vec3(.05,.03,.11); if (p.y < -s.y*.5 + 8. && e >= 3.) q = x < left ? vec3(1.,.95,.62) : vec3(.12,.07,.24); gl_FragColor = vec4(q, 1.); }`)
  tug.visible = false
  const cry = label(48)
  const urge = [label(48), label(48)]
  const head = label(32)
  const guide = isTouch ? label(32) : null // 手機圖下方的一行提示
  // 飛行中的干擾
  const orbs = [0, 1].map((id) => {
    const m = quad(60, 60, 44, {}, `void main(){ float r = length(p); float w = 15. + 2.5*sin(atan(p.y, p.x)*6. + t*26.); if (r > w) discard; gl_FragColor = vec4(r < w*.5 ? vec3(1.) : r < w*.8 ? mix(c, vec3(1.), .5) : c, 1.); }`)
    colour(m, TEAM[id])
    return { m, icons: Object.fromEntries(Object.keys(CARDS).map((c) => [c, kit.image(art(`card_${c}`), 44, 44, { z: 45 }).show(false)])) }
  })

  let clock = 0
  let shook = [0, 0]
  const seen = [0, 1].map(() => ({ dark: 0, mosaic: 0, turn: 0, open: 0, grey: 0, win: 0, hot: 0, glitch: 0 }))
  let push = 0.5
  const ease = (v, to, dt, k = 9) => (Math.abs(to - v) < 0.004 ? to : v + (to - v) * (1 - Math.exp(-dt * k)))

  // 圖上的一點換成世界座標（公尺）；第二張圖顛倒時左右相反
  const at = (n, x, y) => {
    const q = layout.pics[n]
    const flip = q.side && seen[q.p].turn > 0.5
    return [(q.x + (flip ? PW - x : x) - PW / 2) * M, (q.y + PH / 2 - y) * M]
  }
  const mine = (id) => pics.filter((o) => layout.pics[o.n].p === id)
  // 手機上沒有對手的圖，干擾從按鈕飛向對手的名牌
  const cardAt = (id) => (isTouch ? [(id ? 1 : -1) * layout.w * 0.32 * M, layout.h * 0.42 * M] : [layout.cards[id].x * M, layout.cards[id].y * M])
  const heart = (id) => { const l = mine(id); if (!l.length) return cardAt(id); const q = l.map((o) => layout.pics[o.n]); return [(q[0].x + q[q.length - 1].x) / 2 * M, (q[0].y + q[q.length - 1].y) / 2 * M] }
  const tugY = () => (isTouch ? layout.pics[0].y - PH / 2 - 60 : -51)
  const throwFrom = (id) => (isTouch && !id ? [layout.w * 0.42 * M, -layout.h * 0.34 * M] : cardAt(id))
  const path = (f) => { const [x0, y0] = throwFrom(f.by); const [x1, y1] = heart(1 - f.by); const k = Math.min(1, f.t / RULES.fly); const e = k * k * (3 - 2 * k); return [x0 + (x1 - x0) * e, y0 + (y1 - y0) * e + Math.sin(k * PI) * (isTouch ? 1.6 : 0.5)] }

  function mark(o, i, d, by, dt) {
    const m = o.loops[i]
    const u = m.material.uniforms
    m.visible = by !== null
    if (!m.visible) { u.go.value = 0; return }
    u.go.value = Math.min(1.02, u.go.value + dt * 3.6)
    const [x, y] = at(o.n, d.x, d.y)
    size(m, d.box[2] + 26, d.box[3] + 24)
    m.position.set(stage.snap(x), stage.snap(y), 0)
    colour(m, by < 0 ? '#ffe27a' : TEAM[by])
  }

  const api = {
    stage,
    ready: stage.loaded().then(() => { paint = createPainter(atlas.image) }),
    resize(w, h, ratio) {
      stage.resize(w, h, ratio)
      let inset = 0
      if (isTouch) {
        const probe = document.createElement('i')
        probe.style.cssText = 'position:fixed;visibility:hidden;padding:0 env(safe-area-inset-right,0px) 0 env(safe-area-inset-left,0px)'
        document.body.append(probe)
        const s = getComputedStyle(probe)
        inset = Math.max(parseFloat(s.paddingLeft) || 0, parseFloat(s.paddingRight) || 0) / w
        probe.remove()
      }
      arrange(isTouch, w / h, Math.min(0.08, inset))
    },
    reset() {
      seen.forEach((s) => Object.assign(s, { dark: 0, mosaic: 0, turn: 0, open: 0, grey: 0, win: 0, hot: 0 }))
      pics.forEach((o) => { o.pic.key = null; o.shown = false })
      gems.forEach((g) => { g.by = -1 })
    },
    event(e, sim) {
      const c = RAMP[e.id]
      switch (e.type) {
        case 'open':
          if (!calm) for (const o of pics) { const q = layout.pics[o.n]; for (let i = 0; i < 14; i += 1) fx.dot({ x: (q.x + fx.R(-PW / 2, PW / 2)) * M, y: (q.y + fx.R(-PH / 2, PH / 2)) * M, vx: fx.R(-1, 3), vy: fx.R(0, 2), g: 3, life: fx.R(0.4, 0.9), size: fx.R(2, 5) | 0, ramp: 'gold' }) }
          break
        case 'find':
          for (const o of pics) {
            const [x, y] = at(o.n, e.x, e.y)
            const own = layout.pics[o.n].p === e.id
            fx.ring(x, y, own ? 1.5 : 0.8, c, { life: own ? 0.5 : 0.35, thick: own ? 5 : 3 })
            if (!own) { fx.text(isTouch ? '被搶走！' : '被搶走', x, y + 0.5, { size: 14, top: '#ffffff', bottom: LIGHT[e.id] }); continue }
            fx.star(x, y, 0.9 + e.n * 0.12, c, { n: 12, life: 0.3 })
            fx.glow(x, y, 1.9, c, { life: 0.5, power: 0.8 })
            fx.sparks(x, y, 22, c, { speed: 9, life: 0.55, g: 12 })
            fx.sparks(x, y, 8, 'gold', { speed: 6, life: 0.8, g: 9, streak: 0, size: 3 })
            if (e.gold) { fx.star(x, y, 2, 'gold', { n: 16, life: 0.45 }); fx.sparks(x, y, 40, 'gold', { speed: 13, life: 0.8 }) }
            fx.text(e.won ? '拿下！' : e.gold ? `黃金 +2` : `找到 ${e.n}/${RULES.need}`, x, y + 0.65, { size: e.won ? 26 : 20, life: 1, bottom: e.id ? '#5fc8ff' : '#ff8a3a', top: '#ffffff' })
          }
          stage.shake(0.16)
          stage.split(1.5)
          seen[e.id].hot = 1
          break
        case 'duel':
          for (const o of pics) { const [x, y] = at(o.n, e.x, e.y); fx.star(x, y, 1.6, 'gold', { n: 16, life: 0.35 }); fx.ring(x, y, 2.6, 'white', { life: 0.4, thick: 6 }); fx.sparks(x, y, 20, 'fire', { speed: 12, life: 0.5 }); fx.sparks(x, y, 20, 'ice', { speed: 12, life: 0.5 }) }
          push = 0.5
          stage.flash(0.4); stage.shake(0.4); stage.split(4)
          break
        case 'duelHit': { const x = (push - 0.5) * 560 * M; const y = tugY() * M; fx.sparks(x, y, 7, c, { speed: 8, life: 0.3 }); fx.star(x, y, 0.6, c, { n: 7, life: 0.16 }); stage.shake(0.07); break }
        case 'duelEnd':
          for (const o of pics) { const [x, y] = at(o.n, e.x, e.y); fx.star(x, y, 1.6, c, { n: 14, life: 0.4 }); fx.ring(x, y, 2.4, c, { life: 0.5, thick: 7 }); fx.glow(x, y, 2.4, c, { life: 0.5 }) }
          fx.text(e.stolen ? '搶回來了！' : '守住了！', 0, tugY() * M + 0.5, { size: 34, life: 1.2, top: '#ffffff', bottom: LIGHT[e.id] })
          fx.sparks(0, tugY() * M, 50, c, { speed: 15, life: 0.6 })
          stage.shake(0.5); stage.split(4)
          seen[e.id].hot = 1
          break
        // 只說有東西跑掉，不透露是哪一處；用一陣雜訊蓋住換掉的瞬間
        case 'shift':
          for (const o of pics) { const q = layout.pics[o.n]; seen[q.p].glitch = 1; fx.text('有一處跑掉了！', q.x * M, q.y * M, { size: 24, life: 1.1, top: '#ffffff', bottom: '#d9c8ff' }); fx.ring(q.x * M, q.y * M, 4.5, 'violet', { life: 0.45, thick: 5, squash: 0.6 }) }
          stage.split(3)
          break
        case 'peek': for (const o of mine(e.id)) { const [x, y] = at(o.n, e.x, e.y); fx.star(x, y, 1.4, 'gold', { n: 12 }); fx.ring(x, y, 2, 'gold', { life: 0.5, thick: 5 }); fx.text('靈光一閃！', x, y + 0.9, { size: 22, life: 1, top: '#ffffff', bottom: '#ffd24a' }) } break
        case 'pickMove': for (const o of mine(e.id)) { const q = layout.pics[o.n]; if (q.side === e.at) { seen[e.id].hot = 0; fx.ring(q.x * M, (q.y + 40) * M, 1.6, c, { life: 0.25, thick: 4 }) } } break
        case 'picked':
          for (const o of pics) { const q = layout.pics[o.n]; fx.star(q.x * M, (q.y + 40) * M, 1.6, RAMP[e.id], { n: 12, life: 0.3 }); fx.sparks(q.x * M, (q.y + 40) * M, 18, 'gold', { speed: 9, life: 0.6 }) }
          stage.shake(0.2)
          break
        case 'miss':
          for (const o of mine(e.id)) {
            const [x, y] = at(o.n, e.x, e.y)
            fx.star(x, y, 0.6, 'violet', { n: 7, life: 0.2 })
            for (let i = 0; i < 4; i += 1) fx.puff(x + fx.R(-0.3, 0.3), y + fx.R(-0.2, 0.2), 0.18, 'dust')
            fx.text(e.fooled ? '上當了！' : '不是這裡', x, y + 0.6, { size: e.fooled ? 24 : 17, top: '#ffffff', bottom: e.fooled ? '#d9a0ff' : '#c8b8d8', life: 1 })
          }
          shook[e.id] = 1
          if (e.fooled) stage.shake(0.25)
          break
        case 'again': for (const o of mine(e.id)) { const p = sim.players[e.id]; const [x, y] = at(o.n, p.x, p.y); fx.text('已經被圈走了', x, y + 0.5, { size: 14, life: 0.7 }) } break
        case 'wipe': for (const o of mine(e.id)) { const [x, y] = at(o.n, e.x, e.y); fx.ring(x, y, 1.5, 'white', { life: 0.3, thick: 3 }); for (let i = 0; i < 6; i += 1) fx.puff(x + fx.R(-0.9, 0.9), y + fx.R(-0.7, 0.7), 0.25, 'white', { life: 0.35 }) } break
        case 'card': { if (isTouch) break; const [x, y] = cardAt(e.id); fx.star(x, y, 0.8, 'gold', { n: 10 }); fx.glow(x, y, 1.2, 'gold', { light: 0 }); trays[e.id][0].pop = 1; break }
        case 'cast': { const [x, y] = throwFrom(e.id); fx.ring(x, y, 1.4, c, { life: 0.3, thick: 5 }); fx.star(x, y, 1, c); break }
        case 'clash': {
          const [ax, ay] = heart(0)
          const [bx, by] = heart(1)
          const [x, y] = [(ax + bx) / 2, (ay + by) / 2]
          fx.star(x, y, 2.4, 'gold', { n: 16, life: 0.4 }); fx.ring(x, y, 3.6, 'white', { life: 0.5, thick: 8 }); fx.glow(x, y, 3.4, 'gold', { life: 0.5 }); fx.sparks(x, y, 40, 'fire', { speed: 14, life: 0.6 }); fx.sparks(x, y, 40, 'ice', { speed: 14, life: 0.6 })
          fx.text('抵銷！', x, y + 0.9, { size: 30, life: 1.1 })
          stage.shake(0.5); stage.flash(0.3); stage.split(4)
          break
        }
        case 'strike': {
          const k = TINT[e.card]
          const [hx, hy] = heart(e.id)
          fx.star(hx, hy, 2, RAMP[1 - e.id], { n: 14, life: 0.32 }); fx.ring(hx, hy, 4.4, k, { life: 0.55, thick: 9 }); fx.glow(hx, hy, 3.6, k, { life: 0.6 })
          for (const o of mine(e.id)) {
            const q = layout.pics[o.n]
            fx.text(e.card === 'decoy' ? '有一處是假的！' : `${CARDS[e.card].name}！`, q.x * M, q.y * M + 0.2, { size: 30, life: 1.3, vy: 1.4, g: 1, top: '#ffffff', bottom: LIGHT[1 - e.id] })
            if (e.card !== 'decoy') fx.text(CARDS[e.card].tip, q.x * M, q.y * M - 0.55, { size: 16, life: 2, vy: 0.5, g: 0.2, top: '#ffffff', bottom: '#ffe9a8' })
            fx.sparks(q.x * M, q.y * M, 26, k, { speed: 13, life: 0.5 })
            if (e.card === 'fog') for (let i = 0; i < 14; i += 1) fx.puff((q.x + fx.R(-PW / 2, PW / 2)) * M, (q.y + fx.R(-PH / 2, PH / 2)) * M, fx.R(0.3, 0.6), 'white', { life: fx.R(0.4, 0.8) })
          }
          seen[e.id].hot = 1
          stage.shake(0.4); stage.split(3)
          break
        }
        case 'hint': for (const o of pics) { const q = layout.pics[o.n]; fx.ring(q.x * M, q.y * M, 5, 'gold', { life: 0.6, thick: 4, squash: 0.6 }) } break
        case 'take': {
          const l = mine(e.id)
          const [x, y] = heart(e.id)
          stage.flash(0.35, LIGHT[e.id]); stage.shake(0.55); stage.split(4)
          fx.glow(x, y, 5, c, { life: 0.8, power: 0.7 })
          for (const o of l) { const q = layout.pics[o.n]; for (let i = 0; i < 4; i += 1) { const px = (q.x + (i % 2 ? 1 : -1) * PW / 2) * M; const py = (q.y + (i > 1 ? 1 : -1) * PH / 2) * M; fx.star(px, py, 1.2, 'gold', { n: 10, delay: i * 0.07 }); fx.sparks(px, py, 16, 'gold', { speed: 10, life: 0.7, angle: PI / 2, spread: 1.4 }) } }
          if (!l.length) fx.sparks(x, y, 40, c, { speed: 12, life: 0.7 })
          break
        }
        default:
      }
    },
    frame(sim, dt, alpha, real) {
      clock += dt
      wall.material.uniforms.t.value = clock
      wall.position.set(0, 0, 0)
      const { puzzle } = sim
      const over = sim.phase === 'over'
      const ending = sim.mode === 'end'
      const covered = sim.mode === 'wait' || sim.mode === 'pick'
      const open = covered ? 0 : sim.mode === 'open' ? Math.min(1, sim.t / RULES.open) : 1

      sim.players.forEach((p, id) => {
        const s = seen[id]
        s.open = open
        const rule = covered || ending ? '' : sim.twist
        s.lens = rule === 'night' ? 74 : 54
        s.glitch = Math.max(0, s.glitch - dt * 2.2)
        s.dark = ease(s.dark, p.fx.dark > 0.25 || rule === 'night' ? 1 : 0, dt, 7)
        s.mosaic = ease(s.mosaic, p.fx.mosaic > 0.25 ? 1 : 0, dt, 8)
        s.turn = p.fx.mirror > 0.35 || rule === 'mirror' ? Math.min(1, s.turn + dt * 2.6) : Math.max(0, s.turn - dt * 2.6)
        s.grey = ease(s.grey, ending && sim.taker !== id ? 0.7 : 0, dt, 5)
        s.win = ease(s.win, ending && sim.taker === id ? 1 : 0, dt, 5)
        s.hot = Math.max(0, s.hot - dt * 1.8)
        shook[id] = Math.max(0, shook[id] - dt * 2.4)
        if (p.fx.fog > 0) { p.fog.forEach((v, i) => { fogs[id].data[i * 4] = v * 255 }); fogs[id].tex.needsUpdate = true }
      })
      pointer.mirrored = (id) => seen[id].turn > 0.5
      pointer.anywhere = sim.mode === 'duel'

      pics.forEach((o) => {
        const q = layout.pics[o.n]
        const p = sim.players[q.p]
        const s = seen[q.p]
        const decoy = q.side ? p.decoy : null
        // 題目或假的不同變了才重畫
        if (paint && (o.pic.key !== puzzle || o.version !== puzzle.version || o.decoy !== decoy)) {
          paint(o.pic.canvas, bgs[puzzle.key].image, pictureOf(puzzle, q.side, decoy))
          o.pic.map.needsUpdate = true
          o.pic.key = puzzle
          o.version = puzzle.version
          o.decoy = decoy
        }
        const jx = shook[q.p] ? Math.round(Math.sin(clock * 70) * shook[q.p] * 5) : 0
        o.pic.mesh.position.set((q.x + jx) * M, q.y * M, 0)
        o.frame.position.set((q.x + jx) * M, q.y * M, 0)
        o.frame.material.uniforms.hot.value = Math.max(s.hot, s.win)
        o.frame.material.uniforms.t.value = clock
        const u = o.pic.u
        u.t.value = clock
        u.open.value = s.open
        u.dark.value = s.dark
        u.lens.value = s.lens
        u.mosaic.value = Math.max(s.mosaic, Math.min(1, s.glitch * 2.5))
        u.fade.value = sim.mode === 'duel' ? 0.42 : 1
        u.turn.value = q.side ? s.turn : 0
        u.fog.value = p.fx.fog
        u.grey.value = Math.max(s.grey, p.stun > 0 ? 0.55 : 0)
        u.win.value = s.win
        u.cur.value.set(p.x, p.y)
        const h = p.peek ?? sim.hint // 自己的靈光優先
        if (h && !ending) u.hint.value.set(h.x, h.y, h.r)
        else u.hint.value.set(0, 0, 0)

        // 蓋著的時候告訴玩家要做什麼：第一張教玩法，之後輸家選規則、兩邊一起看規則
        const text = covered || (sim.mode === 'open' && open < 0.12)
        const say = (a, b, icon = '', bright = true) => {
          const up = icon ? -14 : 12
          o.text.set(a, q.x * M, (q.y + up) * M, { size: 30, color: bright ? '#fff4e0' : '#a898c8' })
          o.sub.set(b, q.x * M, (q.y + up - 40) * M, { size: 21, color: bright ? '#ffd98a' : '#8878a8' })
          for (const k in o.rules) o.rules[k].show(k === icon)
          if (icon) { o.rules[icon].at(q.x * M, (q.y + 52) * M).u.scale.value.setScalar(bright ? 1.5 : 1); o.rules[icon].u.mul.value.setScalar(bright ? 1 : 0.55) }
        }
        let chosen = false
        if (!sim.pick) o.how.hide()
        if (!text) { o.text.hide(); o.sub.hide(); for (const k in o.rules) o.rules[k].show(false) } else if (sim.pick) {
          const { pick } = sim
          const left = Math.max(1, Math.ceil(RULES.pick - sim.t))
          if (pick.id === q.p) {
            chosen = pick.at === q.side
            const rule = TWISTS[pick.offers[q.side]]
            say(rule.name, rule.tip, pick.offers[q.side], chosen)
            const keys = isTouch ? '點一張來選' : sim.solo ? (q.p ? '電腦選擇中' : '滑鼠點，或 ↑ ↓ 換、空白鍵確定') : `${keyFor(q.p, ['W S', '↑ ↓'])} 換　按 ${keyFor(q.p, ['F', '.'])} 確定`
            if (chosen) o.how.set(`${keys}　剩 ${left} 秒`, q.x * M, (q.y - 88) * M, { size: 19, color: '#ffffff' })
            else o.how.hide()
          } else if (!q.side) say(sim.solo || isTouch ? '電腦在選下一張的規則' : '對手在選下一張的規則', '上一張輸的人可以選')
          else say(`${left} 秒`, `${sim.players[0].wins} 比 ${sim.players[1].wins}，先拿 ${RULES.wins} 張獲勝`)
        } else if (sim.round) {
          const rule = TWISTS[sim.twist]
          if (!q.side) say(rule.name, rule.tip, sim.twist)
          else say(sim.final ? '決勝圖！' : `第 ${sim.round + 1} 張`, sim.final ? '拿下這張就贏，兩邊都有兩張卡' : `先找到 ${RULES.need} 處就拿下`)
        } else {
          say(q.side ? `先找到 ${RULES.need} 處就拿下這張圖` : `${isTouch ? '左右' : '上下'}兩張圖有 ${RULES.diffs} 處不同`,
            q.side ? '點錯會暫停，看準再出手' : isTouch ? '看到不同，直接用手指點' : sim.solo ? (q.p ? '電腦也在找同一張圖' : '直接用滑鼠點，或按空白鍵圈起來') : `找到後按 ${keyFor(q.p, ['F', '.'])} 圈起來`)
        }
        if (chosen) o.frame.material.uniforms.hot.value = 1

        puzzle.diffs.forEach((d, i) => mark(o, i, d, covered ? null : d.by >= 0 ? d.by : ending && sim.t > 0.6 ? -1 : null, dt))

        const live = (sim.mode === 'hunt' || sim.mode === 'duel' || ending) && !over
        const [x, y] = at(o.n, p.x, p.y)
        // 顯示位置稍微平滑，120Hz 以上的螢幕也不會跳格
        const k = o.shown ? 1 - Math.exp(-real * 60) : 1
        o.x += (x - o.x) * k
        o.y += (y - o.y) * k
        o.shown = live
        const dizzy = p.stun > 0
        o.glass.show(live).at(o.x, o.y)
        o.glass.u.rot.value = dizzy ? Math.sin(clock * 22) * 0.35 : 0
        o.glass.u.mul.value.setScalar(dizzy ? 0.65 : 1)
        o.aim.visible = live && !dizzy
        o.aim.position.set(stage.snap(o.x), stage.snap(o.y), 0)
        if (live && dizzy && Math.random() < dt * 14) fx.dot({ x: o.x + fx.R(-0.5, 0.5), y: o.y + 0.5, vx: fx.R(-1, 1), vy: 1.2, life: 0.5, size: 3, ramp: 'gold' })
        if (live && p.fx.dark > 0 && Math.random() < dt * 10) fx.dot({ x: o.x + fx.R(-0.3, 0.3), y: o.y, vy: 1, life: 0.5, size: 2, ramp: 'gold' })
      })

      trays.forEach((row, id) => {
        const p = sim.players[id]
        const dir = id ? -1 : 1
        const c = layout.cards[id]
        row.forEach((t, k) => {
          const card = p.cards[k] ?? ''
          t.pop = Math.max(0, t.pop - dt * 3)
          const x = c.x + (k ? dir * 44 : 0)
          const y = c.y + (k ? -7 : 0) + (card && !k ? Math.round(Math.sin(clock * 5) * 1.5) : 0) + Math.round(t.pop * 8)
          t.box.position.set(x * M, y * M, 0)
          t.box.material.uniforms.hot.value = card && !k ? 1 : card ? 0.4 : 0
          t.box.material.uniforms.t.value = clock
          if (t.had !== card) { if (t.had) t.icons[t.had].show(false); t.had = card }
          if (card) t.icons[card].show(true).at(x * M, y * M)
          if (k) return
          if (card) { t.name.set(CARDS[card].name, x * M, (c.y - 34) * M, { size: 16, color: '#ffe27a' }); t.key.set(keyFor(id, ['G', '/'], 'D') || ' ', (x + dir * 20) * M, (y - 15) * M, { size: 19, color: '#ffffff' }) } else { t.key.hide(); t.name.set('干擾卡', x * M, (c.y - 34) * M, { size: 15, color: '#b8aae0' }) }
        })
      })

      const top = isTouch ? layout.h / 2 - 30 : layout.h / 2 - 20
      head.set(sim.pick ? (isTouch ? '選規則' : '選下一張的規則') : isTouch ? (sim.final ? '決勝圖' : `第 ${sim.round + 1} 張`) : `${sim.final ? '決勝圖' : `第 ${sim.round + 1} 張`}　${sim.twist && !covered ? TWISTS[sim.twist].name : puzzle.title}`, isTouch ? -20 * M : 0, top * M, { size: isTouch ? 20 : 17, color: '#fff4e0' })
      // 五顆寶石：電腦在標題下方，手機放在圖的下方並放大
      const gem = isTouch ? { y: layout.pics[0].y - PH / 2 - 34, gap: 36, w: 32 } : { y: top - 25, gap: 14.5, w: 15 }
      if (guide && sim.duel) guide.hide()
      else if (guide) {
        const me = sim.players[0]
        const hit = Object.keys(CARDS).find((k) => me.fx[k] > 0)
        guide.set(sim.pick ? (sim.pick.id ? '電腦在選下一張的規則' : '點一張來選規則') : me.stun > 0 ? '點錯了，等一下再點' : hit ? CARDS[hit].tip : me.cards.length ? me.cards[0] === 'peek' ? '按右邊的靈光看提示' : '按右邊的干擾卡丟給電腦' : sim.hint ? '答案在光圈裡面' : sim.twist ? TWISTS[sim.twist].tip : `點出不同的地方，先找到 ${RULES.need} 處`, 0, (gem.y - 38) * M, { size: 20, color: me.stun > 0 || hit ? '#ffd98a' : '#d8ccff' })
      }
      const taken = puzzle.diffs.filter((d) => d.by >= 0)
      // 紅的從左邊排、藍的從右邊排，一眼看出誰領先
      const order = [...taken.filter((d) => d.by === 0), ...Array(RULES.diffs - taken.length).fill(null), ...taken.filter((d) => d.by === 1)]
      gems.forEach((g, i) => {
        const by = order[i]?.by ?? -1
        if (by !== g.by) { g.by = by; if (by >= 0) { g.pop = 1; colour(g.m, TEAM[by]); fx.star((i - (RULES.diffs - 1) / 2) * gem.gap * M, gem.y * M, 0.6, RAMP[by], { n: 8 }) } }
        g.pop = Math.max(0, g.pop - dt * 3)
        g.m.visible = !(isTouch && sim.duel) // 手機的狂按條放在同一個位置
        g.m.material.uniforms.on.value = by >= 0 ? 1 : 0
        const w = gem.w * (1 + g.pop * 0.7)
        g.m.scale.set(w * M, w * M, 1)
        g.m.position.set((i - (RULES.diffs - 1) / 2) * gem.gap * M, gem.y * M, 0)
      })

      const fight = sim.duel
      tug.visible = !!fight
      if (fight) {
        const { n } = fight
        push = ease(push, Math.max(0.06, Math.min(0.94, 0.5 + (n[0] - n[1]) * 0.045)), dt, 16)
        const y = tugY()
        const u = tug.material.uniforms
        u.t.value = clock
        u.k.value = push
        u.left.value = 1 - sim.t / RULES.duel
        tug.position.set(0, y * M, 0)
        cry.set('同時圈到！狂按搶答！', 0, (y + 42) * M, { size: 30, color: '#ffe27a' })
        urge.forEach((l, id) => {
          const key = isTouch ? (id ? '電腦' : '狂點畫面') : sim.solo ? (id ? '電腦' : '空白鍵') : `狂按 ${keyFor(id, ['F', '.'])}`
          l.set(`${key}　${n[id]}`, (id ? 1 : -1) * 185 * M, (y + (Math.sin(clock * 30 + id) > 0 ? 1 : 0)) * M, { size: 20, color: '#ffffff' })
        })
      } else { cry.hide(); urge.forEach((l) => l.hide()) }

      orbs.forEach((o, id) => {
        const f = sim.flights.find((q) => q.by === id)
        o.m.visible = !!f
        for (const k in o.icons) o.icons[k].show(f?.card === k)
        if (!f) return
        const [x, y] = path(f)
        o.m.position.set(x, y, 0)
        o.m.material.uniforms.t.value = clock
        o.icons[f.card].at(x, y).u.scale.value.setScalar(0.62)
        stage.light(x, y, LIGHT[id], 3, 1)
        for (let i = 0; i < (dt ? 3 : 0); i += 1) fx.dot({ x: x + fx.R(-0.2, 0.2), y: y + fx.R(-0.2, 0.2), vx: fx.R(-1.4, 1.4), vy: fx.R(-1, 1), life: fx.R(0.25, 0.55), size: fx.R(2, 6) | 0, ramp: RAMP[id] })
      })

      if (ending && !calm && Math.random() < dt * 9) { const l = mine(sim.taker); if (l.length) { const q = layout.pics[l[(Math.random() * l.length) | 0].n]; fx.star((q.x + fx.R(-PW / 2, PW / 2)) * M, (q.y + fx.R(-PH / 2, PH / 2)) * M, fx.R(0.3, 0.7), 'gold', { n: 8, life: 0.3 }) } }
      fx.update(dt)
      stage.look(0, 0, layout.h, 30)
      stage.render(dt, real)
    },
    dispose() { unbind(); stage.dispose() }
  }
  stage.cam.y = 0
  stage.cam.view = layout.h
  return api
}
