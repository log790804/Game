// 投籃對決的畫面：把模擬狀態與事件畫成暫代場景、特效與鏡頭。規則不依賴這裡，之後可整個換掉。
import { createStage2d } from '@/shared/arcade2d/stage'
import { cel, mixHex, stroke } from '@/shared/arcade2d/paint'
import { createCourt } from './court'
import { createPlayer } from './player'
import { BALL_R, COURT } from '../sim'

const TINT = ['#ff5f93', '#3f9dff']
const LIGHT = ['#ffb3cc', '#9fdcff']
const VIEW = [18.8, 10.575]
const MID = 3.05
const lerp = (a, b, k) => a + (b - a) * k

export function createScene(THREE, canvas, { calm = false } = {}) {
  const stage = createStage2d(THREE, canvas, { calm, view: VIEW, center: [0, MID], background: '#141a33' })
  const { paint, fx, scene } = stage
  const court = createCourt(paint, scene)
  const models = [0, 1].map((i) => {
    const m = createPlayer(paint, i)
    scene.add(m.root)
    return m
  })
  const layer = (w, h, draw, o) => { const m = paint.layer(w, h, draw, o); m.visible = false; return stage.add(m) }
  const U = (m) => m.material.uniforms

  const shadow = (i) => layer(200, 60, (x) => {
    x.scale(1, 0.26)
    const g = x.createRadialGradient(0, 0, 10, 0, 0, 92)
    g.addColorStop(0, 'rgba(90,30,50,.5)'); g.addColorStop(0.65, 'rgba(90,30,50,.32)'); g.addColorStop(1, 'rgba(90,30,50,0)')
    x.fillStyle = g
    x.beginPath(); x.arc(0, 0, 94, 0, 7); x.fill()
    if (i > 1) return
    for (const [c, w] of [['#fff', 17], [TINT[i], 11]]) { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); x.arc(0, 0, 72, 0, 7); x.stroke() }
  }, { order: 64 })
  const shadows = [shadow(0), shadow(1), shadow(2)]

  // 籃球：球身會滾動，亮部固定在左上
  const ball = new THREE.Group()
  const skin = paint.layer(130, 130, (x) => {
    const r = BALL_R * 200
    cel(x, `M ${-r} 0 A ${r} ${r} 0 1 1 ${r} 0 A ${r} ${r} 0 1 1 ${-r} 0 Z`, { fill: '#ff8f3a', line: '#6b2412', lw: 4.5, inner: () => {
      stroke(x, `M ${-r} 0 L ${r} 0 M 0 ${-r} L 0 ${r} M ${-r * 0.72} ${-r} Q ${-r * 0.1} 0 ${-r * 0.72} ${r} M ${r * 0.72} ${-r} Q ${r * 0.1} 0 ${r * 0.72} ${r}`, '#7a2b14', 4)
    } })
  }, { order: 0 })
  const shine = paint.layer(130, 130, (x) => {
    const r = BALL_R * 200
    x.beginPath(); x.arc(0, 0, r, 0, 7); x.clip()
    const g = x.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r * 1.05)
    g.addColorStop(0, 'rgba(255,235,170,.85)'); g.addColorStop(0.35, 'rgba(255,200,110,.25)'); g.addColorStop(0.65, 'rgba(190,50,30,0)'); g.addColorStop(1, 'rgba(130,20,50,.55)')
    x.fillStyle = g
    x.fillRect(-r, -r, r * 2, r * 2)
  }, { order: 0 })
  ball.add(skin, shine)
  scene.add(ball)

  // 力道條：綠區是完美出手的時機
  const METER_H = 1.5
  const meters = [0, 1].map((i) => {
    const g = new THREE.Group()
    const pill = (w, h, fill, line, order) => {
      const m = paint.layer(w * 200 + 16, h * 200 + 16, (x) => {
        x.beginPath(); x.roundRect(-w * 100, -h * 100, w * 200, h * 200, w * 100)
        if (line) { x.lineWidth = 12; x.strokeStyle = line; x.stroke() }
        x.fillStyle = fill; x.fill()
      }, { order })
      g.add(m)
      return m
    }
    pill(0.24, METER_H, '#4a2f52', '#fff6e6', 214)
    const zone = pill(0.22, 1, '#5fe07a', null, 215)
    const fill = pill(0.1, 1, LIGHT[i], null, 216)
    const tip = paint.layer(90, 60, (x) => cel(x, 'M -34 0 L 18 -20 L 18 20 Z', { fill: ['#fff', '#ffe07a'], y: [-20, 20], line: '#4a2140', lw: 5 }), { ox: 36, order: 217 })
    g.add(tip)
    g.scale.setScalar(1.35)
    g.visible = false
    scene.add(g)
    return { g, zone, fill, tip }
  })

  // 空中對決：兩色拔河條
  const tug = new THREE.Group()
  const bar = [0, 1].map((i) => {
    const m = paint.layer(200, 60, (x) => { x.fillStyle = mixHex(TINT[i], '#ffffff', 0.15); x.fillRect(-100, -30, 200, 60); x.fillStyle = 'rgba(255,255,255,.4)'; x.fillRect(-100, -24, 200, 14) }, { order: 219 })
    m.geometry.translate(i ? 0.5 : -0.5, 0, 0) // 兩段都從交界處往外伸
    tug.add(m)
    return m
  })
  tug.add(paint.layer(700, 110, (x) => { x.lineWidth = 13; x.strokeStyle = '#4a2140'; x.beginPath(); x.roundRect(-300, -34, 600, 68, 30); x.stroke(); x.lineWidth = 5; x.strokeStyle = '#fff6e6'; x.stroke() }, { order: 221 }))
  tug.visible = false
  scene.add(tug)

  // 場上道具：泡泡裡的圖示
  const ICON = {
    big: (x) => { stroke(x, 'M -46 -6 A 46 15 0 0 0 46 -6 A 46 15 0 0 0 -46 -6', '#7a2414', 16); stroke(x, 'M -46 -6 A 46 15 0 0 0 46 -6 A 46 15 0 0 0 -46 -6', '#ff7a35', 9); stroke(x, 'M -40 6 L -18 44 L 4 10 L 26 44 L 42 6 M -18 44 L 26 44', '#ffffff', 6); stroke(x, 'M -30 -44 L 30 -44 M 18 -56 L 32 -44 L 18 -32 M -18 -56 L -32 -44 L -18 -32', '#3f9a4c', 9) },
    wobble: (x) => { cel(x, 'M -50 -18 C -50 -52 50 -52 50 -18 C 50 12 24 14 16 22 L 16 46 L -16 46 L -16 22 C -24 14 -50 12 -50 -18 Z', { fill: ['#e6c8ff', '#9a62e0'], y: [-50, 46], line: '#4b2484', lw: 5 }); cel(x, 'M -26 -14 a 11 12 0 1 0 22 0 a 11 12 0 1 0 -22 0 Z M 6 -14 a 11 12 0 1 0 22 0 a 11 12 0 1 0 -22 0 Z', { fill: '#fff' }); cel(x, 'M -18 -12 a 5 6 0 1 0 10 0 a 5 6 0 1 0 -10 0 Z M 14 -12 a 5 6 0 1 0 10 0 a 5 6 0 1 0 -10 0 Z', { fill: '#3a1c5c' }) },
    wind: (x) => { cel(x, 'M -46 6 L -44 -26 L -12 -26 Q -4 -2 26 0 Q 50 4 48 28 L -46 28 Z', { fill: ['#8ff0d0', '#2fb48c'], y: [-26, 28], line: '#145a4a', lw: 5 }); cel(x, 'M -46 28 h 94 v 12 h -94 Z', { fill: '#fff', line: '#145a4a', lw: 4 }); cel(x, 'M -40 -20 Q -70 -50 -36 -56 Q -44 -44 -24 -44 Q -30 -34 -16 -28 Z', { fill: '#fff', line: '#145a4a', lw: 4 }) }
  }
  const items = {}
  for (const k in ICON) {
    items[k] = layer(230, 230, (x) => {
      const g = x.createRadialGradient(-20, -26, 10, 0, 0, 98)
      g.addColorStop(0, 'rgba(255,255,255,.75)'); g.addColorStop(0.7, 'rgba(255,240,180,.55)'); g.addColorStop(1, 'rgba(255,205,90,.95)')
      x.fillStyle = g
      x.beginPath(); x.arc(0, 0, 96, 0, 7); x.fill()
      x.lineWidth = 6; x.strokeStyle = '#b97a1c'; x.stroke()
      ICON[k](x)
      x.fillStyle = 'rgba(255,255,255,.95)'
      x.beginPath(); x.ellipse(-50, -60, 22, 11, -0.7, 0, 7); x.fill()
    }, { order: 98, unit: 210 })
  }

  // 必殺技與空中對決時壓暗背景、放出集中線
  const cine = new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false,
    uniforms: { a: { value: 0 }, t: { value: 0 }, c: { value: new THREE.Color() }, o: { value: new THREE.Vector2() } },
    vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 p; uniform float a, t; uniform vec3 c; uniform vec2 o;
      float h(float n){ return fract(sin(n*127.1)*43758.5); }
      void main(){ vec2 d = p-o; float r = length(d), g = atan(d.y,d.x)*18., k = h(floor(g)+floor(t*14.)*7.);
        float w = step(.55,k)*smoothstep(1.6+k*2., 7., r)*smoothstep(.5,.25,abs(fract(g)-.5));
        vec3 b = mix(c*.55, vec3(.07,.03,.16), smoothstep(0.,8.,r));
        gl_FragColor = vec4(mix(b, mix(c,vec3(1.),.4), w*.8), a*(.8+w*.2)); }`
  })
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), cine)
  wall.renderOrder = 96
  scene.add(wall)
  let cineGoal = 0
  let cineT = 0
  const drama = (x, y, color, seconds) => {
    cine.uniforms.o.value.set(x, y)
    cine.uniforms.c.value.setStyle(color, THREE.LinearSRGBColorSpace)
    cineT = seconds
  }

  let confetti = 0
  let emitT = 0
  let mashStack = 0

  function onScore(e, sim) {
    const crit = e.base === 3 || e.how === 'super'
    const k = e.how === 'super' ? 1 : e.how === 'dunk' ? 0.8 : e.base === 3 ? 0.65 : 0.45
    fx.number(e.x - Math.sign(e.x) * 1.7, e.y - 0.4, `+${e.pts}`, { by: e.id, crit })
    fx.burst(e.x, e.y - 0.2, 0.7 + k, LIGHT[e.id])
    fx.ring(e.x, e.y - 0.2, 1.6 + k * 2.6, LIGHT[e.id], 0.45)
    fx.petals(e.x, e.y, 14 + Math.round(k * 26), [TINT[e.id], LIGHT[e.id], '#ffd24a', '#ffffff'], 5 + k * 6, 'star')
    court.kick(e.id, 6 + k * 9)
    models[e.id].cheer(1.3)
    models[1 - e.id].sulk(1.3)
    if (e.how === 'swish') fx.word('空心！', e.base === 3 ? '#ffb52e' : '#4fd08a', e.x - Math.sign(e.x) * 0.9, e.y + 2.1, 1.5)
    if (e.how === 'bank') fx.word('進球！', '#ff9a3c', e.x - Math.sign(e.x) * 0.9, e.y + 2.1, 1.4)
    if (e.how === 'dunk' || e.how === 'super') {
      fx.word(e.how === 'super' ? '爆扣！' : '灌籃！', TINT[e.id], e.x - Math.sign(e.x) * 1.4, e.y + 1.9, e.how === 'super' ? 2.6 : 2)
      fx.lines(e.x, e.y, -Math.PI / 2, 10 + k * 8, 3.4, '#fff6cf', 1)
      fx.hit(e.x, e.y - 0.1, k, -Math.PI / 2, LIGHT[e.id])
      fx.crack(e.x - Math.sign(e.x) * 0.3, 0, 1 + k * 0.6)
      fx.dust(e.x, 0, 16, 1.4, '#ffe0b8')
      court.rattle(e.id, 7 + k * 6)
      stage.shake(0.45 + k * 0.4)
    } else stage.shake(0.12 + k * 0.2)
    if (crit) {
      fx.circle(e.x, e.y - 0.1, 1.8 + k, TINT[e.id], 0.9)
      stage.focus(e.x * 0.72, e.y - 0.4, 0.6, 1.35)
      confetti = 1
    }
    if (e.buzzer || sim.sudden) confetti = 2.5
  }

  function event(e, sim) {
    const m = models[e.id]
    const p = sim.players[e.id]
    switch (e.type) {
      case 'jump': fx.dust(e.x, 0, 7, 0.7, '#ffe0b8'); m.impulse(5); break
      case 'land': fx.dust(e.x, 0, 7, Math.min(1.1, e.v / 9), '#ffe0b8'); m.impulse(-Math.min(6, e.v * 0.5)); break
      case 'bounce': if (e.v > 3) fx.dust(e.x, 0, 4, Math.min(0.7, e.v / 12), '#ffe0b8'); break
      case 'charge': m.impulse(-3); break
      case 'shoot':
        m.impulse(6)
        fx.ring(e.x, e.y, e.perfect ? 1.1 : 0.6, e.perfect ? '#8dffa8' : '#ffffff', 0.28)
        fx.word(e.perfect ? '完美！' : e.early ? '太早' : '太晚', e.perfect ? '#3fd277' : '#9aa3b8', e.x - p.dir * 0.9, e.y + 0.55, e.perfect ? 1.3 : 0.95)
        if (e.perfect) fx.petals(e.x, e.y, 9, ['#8dffa8', '#ffffff', LIGHT[e.id]], 4, 'flare')
        break
      case 'rim':
        court.rattle(e.x > 0 ? 0 : 1, Math.min(5, e.v * 0.7))
        fx.hit(e.x, e.y, 0.08, Math.PI / 2, '#ffd24a')
        stage.shake(0.08)
        break
      case 'cross':
        fx.dust(e.x, 0, 9, 1.1, '#ffe0b8')
        fx.lines(e.x, 0.8, e.dir > 0 ? Math.PI : 0, 6, 2, LIGHT[e.id], 0.2)
        if (e.fake) fx.word('假動作！', TINT[e.id], e.x, 2.5, 1.3)
        break
      case 'dash': fx.dust(e.x, e.y, 8, 1, '#ffe0b8'); fx.lines(e.x, e.y + 0.8, e.dir > 0 ? Math.PI : 0, 5, 1.6, LIGHT[e.id], 0.2); break
      case 'reach': fx.slash(e.x, 0.75, { size: 0.85, dir: p.face, from: 0.4, to: -0.5, squash: 0.5, color: LIGHT[e.id], follow: p, life: 0.18 }); break
      case 'swat': fx.slash(e.x, 1.75, { size: 1, dir: p.face, from: 1.6, to: -0.3, squash: 0.95, color: LIGHT[e.id], follow: p, life: 0.24 }); break
      case 'steal':
        fx.hit(e.x, e.y, 0.35, Math.PI / 2, LIGHT[e.id])
        fx.word('抄截！', TINT[e.id], e.x, 2.45, 1.7)
        models[e.from].flash()
        stage.shake(0.3)
        break
      case 'ankle':
        fx.word('晃倒！', TINT[e.by], e.x, 2.5, 1.8)
        fx.dust(e.x, 0, 14, 1.2, '#ffe0b8')
        fx.petals(e.x, 1.4, 10, ['#ffd24a', '#fff'], 5, 'star')
        stage.shake(0.25)
        break
      case 'block':
        fx.hit(e.x, e.y, e.big ? 0.9 : 0.6, Math.atan2(0.4, -sim.players[e.from].dir), LIGHT[e.id])
        fx.word(e.big ? '完全封殺！' : '蓋火鍋！', TINT[e.id], e.x, e.y + 0.9, e.big ? 2.4 : 2)
        models[e.from].flash()
        stage.shake(e.big ? 0.75 : 0.5)
        stage.focus(e.x * 0.8, 3.1, 0.35, 1.25)
        break
      case 'dunkStart':
        fx.dust(e.x, 0, 10, 1.2, '#ffe0b8')
        if (!e.big) stage.focus(sim.hoops[e.id].x * 0.75, 3.3, 0.5, 1.22)
        break
      case 'clash':
        mashStack = 0
        drama(e.x, e.y, '#ffb52e', 1.45)
        stage.focus(e.x * 0.86, e.y - 0.2, 1.4, 1.7)
        fx.burst(e.x, e.y, 1.6, '#ffd24a')
        fx.ring(e.x, e.y, 3, '#fff3c0', 0.4)
        stage.shake(0.55)
        break
      case 'mash': {
        const c = sim.clash
        const d = sim.players[c?.dunker ?? 0]
        mashStack += 1
        fx.lines(d.x, d.y + 1.9, e.id ? Math.PI : 0, 2, 1.8, LIGHT[e.id], 0.9)
        fx.petals(d.x, d.y + 1.9, 2, [TINT[e.id], '#fff'], 7, 'flare')
        stage.shake(0.1)
        break
      }
      case 'clashEnd':
        cineT = 0
        if (e.winner < 0) fx.word('平分秋色！', '#ffb52e', e.x, e.y + 1, 1.8)
        break
      case 'super':
        drama(e.x, e.y + 1, TINT[e.id], 0.62)
        fx.circle(e.x, e.y + 0.9, 2.4, TINT[e.id], 1.1)
        fx.glow(e.x, e.y + 1, 4, LIGHT[e.id], 0.6)
        stage.focus(e.x * 0.85, 1.9, 0.5, 1.6)
        m.flash()
        break
      case 'shock':
        fx.boom(e.x, 0.3)
        for (let i = 1; i < 5; i += 1) for (const s of [-1, 1]) if (Math.abs(e.x + s * i * 1.8) < COURT + 1) { fx.ring(e.x + s * i * 1.8, 0.25, 1.1, LIGHT[e.id], 0.3 + i * 0.09, true); fx.dust(e.x + s * i * 1.8, 0, 6, 1.4, LIGHT[e.id]) }
        fx.crack(e.x, 0, 1.8)
        fx.word(e.hit ? '震飛！' : '落空…', TINT[e.id], e.x, 2.6, 1.8)
        stage.shake(0.8)
        break
      case 'gaugeFull': fx.circle(p.x, p.y + 0.9, 1.5, TINT[e.id], 0.8); fx.petals(p.x, p.y + 1, 14, ['#ffd24a', '#fff', LIGHT[e.id]], 5, 'flare'); break
      case 'itemSpawn': fx.ring(e.x, e.y, 1.6, '#ffe07a', 0.5); break
      case 'item':
        fx.petals(e.x, e.y, 16, ['#ffd24a', '#fff', LIGHT[e.id]], 6, 'star')
        fx.ring(e.x, e.y, 1.8, '#ffe07a', 0.4)
        break
      case 'catch': if (e.how === 'rebound') fx.word('籃板！', TINT[e.id], e.x, e.y + 2.5, 1.2); break
      case 'score': onScore(e, sim); break
      case 'over': confetti = 4; break
      default:
    }
  }

  function placeBall(sim, dt, alpha) {
    const b = sim.ball
    let x = lerp(b.px, b.x, alpha)
    let y = lerp(b.py, b.y, alpha)
    let order = 150
    if (b.holder >= 0) {
      const p = sim.players[b.holder]
      const m = models[b.holder]
      const h = m.hand()
      order = m.front
      const px = lerp(p.px, p.x, alpha)
      if (p.ground && (p.state === 'free' || p.state === 'dash')) {
        const low = p.state === 'dash' ? 0.42 : 0.74
        x = px + p.face * 0.46
        y = lerp(low, BALL_R, m.bounce ** 1.4)
        skin.rotation.z -= p.vx * dt * 2
      } else {
        x = h.x + p.face * 0.05
        y = h.y + 0.17
      }
    } else skin.rotation.z = -b.spin * 1.4
    ball.position.set(x, y, 0)
    skin.renderOrder = order
    shine.renderOrder = order + 0.5
    return { x, y }
  }

  return {
    stage, models, event,
    resize: stage.resize,
    dispose: stage.dispose,
    reset() { confetti = 0; cineT = 0 },
    frame(sim, dt, alpha, real) {
      const t = sim.time
      const step = sim.freeze > 0 ? dt * 0.12 : dt
      models.forEach((m, i) => m.update(sim.players[i], sim, step, t, alpha))
      const b = placeBall(sim, dt, alpha)

      sim.players.forEach((p, i) => {
        const s = shadows[i]
        s.visible = true
        s.position.set(models[i].root.position.x, 0, 0)
        s.scale.setScalar(Math.max(0.55, 1 - p.y * 0.13))

        const mt = meters[i]
        mt.g.visible = p.state === 'charge'
        if (mt.g.visible) {
          const z = sim.zone(p)
          mt.g.position.set(models[i].root.position.x - p.dir * 1, p.y + 1.35, 0)
          const at = (v) => (v - 0.5) * METER_H
          mt.zone.scale.y = z.w * 2 * METER_H
          mt.zone.position.y = at(z.c)
          U(mt.zone).tint.value.setStyle(z.near ? '#ffd76a' : '#ffffff', THREE.LinearSRGBColorSpace)
          mt.fill.scale.y = Math.max(0.02, p.charge * METER_H)
          mt.fill.position.y = at(p.charge / 2)
          mt.tip.position.set(p.dir * -0.2, at(p.charge), 0)
          mt.tip.scale.x = -p.dir
        }
      })
      shadows[2].visible = true
      shadows[2].position.set(b.x, 0, 0)
      shadows[2].scale.setScalar(Math.max(0.18, 0.42 - b.y * 0.035))

      const it = sim.item
      for (const k in items) {
        items[k].visible = it?.kind === k && !(it.t > 7 && Math.sin(it.t * 22) > 0.2)
        if (items[k].visible) {
          items[k].position.set(it.x, it.y + Math.sin(t * 3) * 0.12, 0)
          items[k].scale.setScalar(Math.min(1, it.t * 5) * (1 + Math.sin(t * 5) * 0.03))
        }
      }

      const c = sim.clash
      tug.visible = !!c
      if (c) {
        const total = c.n[0] + c.n[1]
        const share = total ? 0.5 + ((c.n[0] - c.n[1]) / (total + 6)) * 0.9 : 0.5
        const k = Math.max(0.06, Math.min(0.94, share))
        const d = sim.players[c.dunker]
        tug.position.set(d.x * 0.92, d.y + 2.95, 0)
        const left = -1.5
        const split = left + k * 3
        bar.forEach((m, i) => { m.scale.set(i ? 1.5 - split : split - left, 1, 1); m.position.x = split })
        fx.glow(d.x, d.y + 2, 1.6 + mashStack * 0.06, '#ffd24a', 0.12)
      }

      // 持續特效：完美球的光軌、手感火燙、疾風鞋、集氣
      emitT += dt
      while (emitT > 1 / 60) {
        emitT -= 1 / 60
        if (sim.ball.kind === 'shot') {
          const hot = sim.players[sim.ball.by].streak >= 2
          if (sim.ball.sure) fx.trail(b.x, b.y, 0.34, hot ? '#ff9a3c' : LIGHT[sim.ball.by])
          else if (hot) fx.trail(b.x, b.y, 0.26, '#ff9a3c')
        }
        for (const p of sim.players) {
          if (p.state === 'dunk') fx.trail(p.x, p.y + 1, p.big2 ? 0.7 : 0.4, TINT[p.id])
          if (p.state === 'charge' && Math.random() < 0.3) fx.gather(p.x, p.y + 1.9, LIGHT[p.id], p.charge)
          if (p.wind > 0 && Math.abs(p.vx) > 2) fx.trail(p.x - p.face * 0.2, p.y + 0.25, 0.16, '#8ff0d0')
          if (p.gauge >= 100 && Math.random() < 0.12) fx.glint(p.x, p.y + 1, '#ffe07a')
          if (p.streak >= 3 && Math.random() < 0.2) fx.glint(p.x, p.y + 1.7, '#ff9a3c')
        }
      }
      if (confetti > 0) {
        confetti -= dt
        if (Math.random() < dt * 30) fx.confetti()
      }

      cineT -= real
      cineGoal = cineT > 0 && !calm ? 1 : 0
      cine.uniforms.a.value += (cineGoal - cine.uniforms.a.value) * (1 - Math.exp(-real * 16))
      cine.uniforms.t.value += real
      wall.visible = cine.uniforms.a.value > 0.01

      // 平常全場可見，只輕微跟著球移動
      stage.look(Math.max(-0.7, Math.min(0.7, b.x * 0.09)), MID + Math.max(0, b.y - 6) * 0.25, 1)
      court.update(sim, dt)
      stage.render(dt, real)
    }
  }
}
