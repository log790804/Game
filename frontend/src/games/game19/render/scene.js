// 把模擬狀態畫成 3D 畫面，並把事件轉成特效、鏡頭震動。
import { COLORS as C } from '@/shared/arcade3d/kit'
import { cel, createPaint, rgba, stroke } from '@/shared/arcade2d/paint'
import { createFx } from '@/shared/arcade2d/fx'
import { createFighterModel } from './fighter'
import { createWorld } from './world'
import { MOVES, SUPER } from '../sim'

const TINT = [C.p1, C.p2]
const LIGHT = ['#ff9dbd', '#7fd0ff']
export const POINTS = 10 // 畫面上的傷害數字 = 模擬傷害 × 10

export function createScene(THREE, canvas, { calm = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  renderer.setClearColor('#cdf5eb')
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(30, 16 / 9, 1, 400)
  const paint = createPaint(THREE)
  const world = createWorld(paint, scene)
  const fx = createFx(paint, scene)
  const models = [0, 1].map((i) => {
    const m = createFighterModel(paint, i)
    scene.add(m.root)
    return m
  })
  const tags = [0, 1].map((i) => {
    const t = fx.nameTag(`玩家 ${i + 1}`, ['#ffb3cd', '#a9deff'][i])
    scene.add(t)
    return t
  })
  const add = (o) => { scene.add(o); o.visible = false; return o }
  const U = (m) => m.material.uniforms

  // 腳下影子與玩家色標記：空中也看得出落點
  const marks = [0, 1].map((i) => add(paint.layer(200, 60, (x) => {
    x.save()
    x.scale(1, 0.26)
    const g = x.createRadialGradient(0, 0, 10, 0, 0, 92)
    g.addColorStop(0, 'rgba(20,50,40,.6)'); g.addColorStop(0.6, 'rgba(20,50,40,.4)'); g.addColorStop(1, 'rgba(20,50,40,0)')
    x.fillStyle = g
    x.beginPath(); x.arc(0, 0, 94, 0, 7); x.fill()
    x.strokeStyle = rgba(TINT[i], 0.95)
    x.lineWidth = 12
    x.beginPath(); x.arc(0, 0, 74, 0, 7); x.stroke()
    x.restore()
  }, { order: 64 })))
  // 出界時畫面邊緣的指示箭頭
  const arrows = [0, 1].map((i) => add(paint.layer(280, 240, (x) => {
    cel(x, 'M 120 0 L -70 92 L -34 0 L -70 -92 Z', { fill: [LIGHT[i], TINT[i]], y: [-90, 90], line: '#3a1838', lw: 11 })
    stroke(x, 'M 92 0 L -44 -66', 'rgba(255,255,255,.8)', 7)
  }, { order: 230, res: 1 })))

  // 道具
  const bombs = [0, 1, 2, 3].map(() => {
    const g = new THREE.Group()
    const ball = paint.layer(260, 280, (x) => {
      stroke(x, 'M 12 -100 Q 30 -134 60 -122', '#5e3a34', 13); stroke(x, 'M 12 -100 Q 30 -134 60 -122', '#e8c08a', 7)
      cel(x, 'M -98 6 a 98 98 0 1 0 196 0 a 98 98 0 1 0 -196 0 Z', { fill: ['#8d7bc0', '#4a3a78', '#2b1e4c'], y: [-90, 100], line: '#1c1233', lw: 8, light: [['M -72 -18 Q -58 -74 0 -76 Q -40 -56 -52 -10 Z', 'rgba(255,255,255,.75)']] })
      cel(x, 'M -26 -92 h 52 v 24 h -52 Z', { fill: ['#ffe08a', '#d98a26'], y: [-92, -68], line: '#6b3a12', lw: 6 })
      cel(x, 'M -46 -6 L -14 8 L -46 24 Z M 50 -6 L 18 8 L 50 24 Z', { fill: '#fff' })
      stroke(x, 'M -26 52 Q 0 36 28 52', '#fff', 8)
    }, { order: 180, res: 1, unit: 200 })
    const spark = paint.layer(120, 120, (x) => {
      const r = x.createRadialGradient(0, 0, 0, 0, 0, 58)
      r.addColorStop(0, '#fff'); r.addColorStop(0.25, '#ffe45c'); r.addColorStop(0.6, 'rgba(255,120,30,.5)'); r.addColorStop(1, 'rgba(255,80,20,0)')
      x.fillStyle = r
      x.fillRect(-60, -60, 120, 120)
    }, { order: 181, add: 0.8 })
    spark.position.set(0.3, 0.61, 0)
    g.add(ball, spark)
    g.userData = { ball, spark }
    return add(g)
  })
  const pickup = add(new THREE.Group())
  pickup.add(paint.layer(300, 300, (x) => {
    const g = x.createRadialGradient(0, 0, 10, 0, 0, 148)
    g.addColorStop(0, 'rgba(255,240,150,1)'); g.addColorStop(1, 'rgba(255,210,80,0)')
    x.fillStyle = g
    x.fillRect(-150, -150, 300, 300)
  }, { order: 178, res: 1, add: 1 }), paint.layer(190, 220, (x) => {
    // 巨大化藥水
    cel(x, 'M -26 -86 L 26 -86 L 24 -40 C 66 -20 76 20 66 54 Q 56 86 0 86 Q -56 86 -66 54 C -76 20 -66 -20 -24 -40 Z', { fill: ['#fff', '#e4f6ff'], y: [-86, 86], line: '#7a4a1c', lw: 6 })
    cel(x, 'M -58 8 Q -30 -6 0 8 Q 30 22 58 6 Q 68 34 58 54 Q 46 76 0 76 Q -46 76 -58 54 Q -66 30 -58 8 Z', { fill: ['#ffe45c', '#ff9a2e'], y: [0, 76], light: [['M -40 24 a 9 9 0 1 0 18 0 a 9 9 0 1 0 -18 0 Z M 10 44 a 7 7 0 1 0 14 0 a 7 7 0 1 0 -14 0 Z', 'rgba(255,255,255,.6)']] })
    cel(x, 'M -24 -108 h 48 v 24 h -48 Z', { fill: ['#c98a5a', '#8a5230'], y: [-108, -84], line: '#4e2a1c', lw: 5 })
    stroke(x, 'M -46 -4 Q -54 30 -44 52', 'rgba(255,255,255,.9)', 8)
    stroke(x, 'M 0 62 L 0 26 M -15 40 L 0 24 L 15 40', '#fff', 9)
  }, { order: 179, unit: 230 }))

  // 重生用的雲朵平台
  const perches = [0, 1].map((i) => add(paint.layer(460, 190, (x) => {
    for (const [c, o] of [['#8fc4ec', 10], ['#d8efff', 0], ['#ffffff', -12]]) {
      x.fillStyle = c
      for (const [px, py, r] of [[-140, 20, 38], [-84, 4, 54], [-14, 12, 60], [62, 2, 56], [136, 18, 42]]) { x.beginPath(); x.arc(px + o * 0.4, py + o + 14, r, 0, 7); x.fill() }
    }
    stroke(x, 'M -130 -24 Q 0 14 130 -24', TINT[i], 11)
    stroke(x, 'M -130 -24 Q 0 14 130 -24', '#fff', 3)
  }, { oy: 78, order: 66 })))

  // 地面衝擊波：花瓣浪與冰晶
  const waves = [0, 1, 2].map(() => {
    const g = add(new THREE.Group())
    g.userData.skins = [0, 1].map((id) => {
      const m = paint.layer(420, 330, (x) => {
        const r = x.createRadialGradient(40, -60, 10, 20, -60, 190)
        r.addColorStop(0, rgba(LIGHT[id], 0.8)); r.addColorStop(1, rgba(LIGHT[id], 0))
        x.fillStyle = r
        x.fillRect(-210, -260, 420, 330)
        if (id === 0) for (const [px, h, w] of [[-110, 90, 40], [-46, 150, 56], [34, 210, 70]]) {
          cel(x, `M ${px - w} 4 C ${px - w} ${-h * 0.5} ${px - 10} ${-h * 0.8} ${px + w * 0.9} ${-h} C ${px + w * 0.4} ${-h * 0.6} ${px + w * 1.1} ${-h * 0.3} ${px + w} 4 Z`, { fill: ['#fff3f8', '#ff9dbd', '#ff4f8c'], y: [-h, 0], line: '#a32358', lw: 4, light: [[`M ${px - w * 0.5} 0 C ${px - w * 0.5} ${-h * 0.4} ${px} ${-h * 0.7} ${px + w * 0.6} ${-h * 0.92} C ${px} ${-h * 0.5} ${px - 4} ${-h * 0.3} ${px - w * 0.1} 0 Z`, 'rgba(255,255,255,.75)']] })
        } else for (const [px, h, w, k] of [[-116, 100, 24, -26], [-62, 150, 28, -8], [62, 170, 28, 40], [6, 226, 36, 14]]) {
          cel(x, `M ${px - w} 6 L ${px - w * 0.8 + k * 0.6} ${-h * 0.72} L ${px + k} ${-h} L ${px + w * 0.8 + k * 0.6} ${-h * 0.68} L ${px + w} 6 Z`, { fill: ['#f2fdff', '#8fdcff', '#3f8df2'], y: [-h, 0], line: '#1d4a9c', lw: 4, light: [[`M ${px - w * 0.7} 0 L ${px - w * 0.5 + k * 0.6} ${-h * 0.7} L ${px + k} ${-h * 0.96} L ${px + k * 0.4} 0 Z`, 'rgba(255,255,255,.6)']] })
        }
      }, { oy: 262, order: 185, unit: 220 })
      g.add(m)
      return m
    })
    return g
  })

  // 玩家 2 的蒼雷光砲：外光暈、流動紋路與白色核心
  const beamTex = paint.texture(512, 128, (x) => {
    const g = x.createLinearGradient(0, -64, 0, 64)
    ;[['rgba(40,110,255,0)', 0], ['rgba(60,140,255,.75)', 0.18], ['#7fd6ff', 0.32], ['#ffffff', 0.44], ['#ffffff', 0.56], ['#7fd6ff', 0.68], ['rgba(60,140,255,.75)', 0.82], ['rgba(40,110,255,0)', 1]].forEach(([c, a]) => g.addColorStop(a, c))
    x.fillStyle = g
    x.fillRect(0, -64, 512, 128)
    for (let i = 0; i < 26; i += 1) {
      const y = (Math.random() - 0.5) * 92
      const px = Math.random() * 512
      const l = 60 + Math.random() * 160
      for (const o of [0, -512]) stroke(x, `M ${px + o} ${y} L ${px + o + l} ${y}`, Math.random() < 0.5 ? 'rgba(255,255,255,.7)' : 'rgba(40,120,255,.55)', 2 + Math.random() * 4)
    }
  }, { ox: 0, res: 1 })
  beamTex.wrapS = THREE.RepeatWrapping
  const beam = add(paint.sprite(beamTex, { unit: 1, order: 187, add: 0.25 }))
  beam.geometry = new THREE.PlaneGeometry(1, 1)
  beam.geometry.translate(0.5, 0, 0)
  const orbTex = paint.texture(256, 256, (x) => {
    const g = x.createRadialGradient(0, 0, 0, 0, 0, 126)
    g.addColorStop(0, '#fff'); g.addColorStop(0.32, '#fff'); g.addColorStop(0.46, '#8fe0ff'); g.addColorStop(0.7, 'rgba(60,150,255,.55)'); g.addColorStop(1, 'rgba(40,110,255,0)')
    x.fillStyle = g
    x.fillRect(-128, -128, 256, 256)
  }, { res: 1 })
  const orb = add(paint.sprite(orbTex, { unit: 80, order: 188, add: 0.4 }))

  // 必殺技背景：壓暗場景並放出集中線
  const cineMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, fog: false,
    uniforms: { a: { value: 0 }, t: { value: 0 }, c: { value: new THREE.Color() }, o: { value: new THREE.Vector2() } },
    vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 p; uniform float a, t; uniform vec3 c; uniform vec2 o;
      float h(float n){ return fract(sin(n*127.1)*43758.5); }
      void main(){ vec2 d = p-o; float r = length(d); float ang = atan(d.y,d.x)*18.; float k = h(floor(ang)+floor(t*14.)*7.);
        float w = step(.55,k)*smoothstep(2.2+k*3., 9., r)*smoothstep(.5,.25,abs(fract(ang)-.5));
        vec3 base = mix(c*.55, vec3(.05,.03,.14), smoothstep(0.,9.,r));
        gl_FragColor = vec4(mix(base, mix(c,vec3(1.),.35), w*.8), a*(.86+w*.14)); }`
  })
  const cineWall = new THREE.Mesh(new THREE.PlaneGeometry(90, 60), cineMat)
  cineWall.renderOrder = 48
  scene.add(cineWall)

  // 傷害數字：以傷害差值計算，連段時往上疊
  const shown = [0, 0]
  const stack = [{ n: 0, t: 0 }, { n: 0, t: 0 }]
  function popNumber(f, by, crit) {
    const v = Math.round((f.damage - shown[f.id]) * POINTS)
    shown[f.id] = f.damage
    if (v <= 0) return
    const s = stack[f.id]
    s.n = s.t > 0 ? (s.n + 1) % 6 : 0
    s.t = 0.4
    fx.number(f.x + (Math.random() - 0.5) * 0.3, f.y + 2.25, v, { by, crit, stack: s.n })
  }
  // 各招式的劍光
  const SLASH = {
    jab1: { size: 1.25, from: 0.9, to: -0.35, squash: 0.62 },
    jab2: { size: 1.3, from: -1.2, to: 0.25, squash: -0.62 },
    upper: { size: 1.45, from: -0.6, to: 1.1, squash: -0.95 },
    smash: { size: 2.1, from: 1.3, to: -0.3, squash: 0.95, life: 0.3 },
    spike: { size: 1.2, from: 0.2, to: -1.6, squash: 0.9 }
  }

  const cam = { x: 0, y: 3, d: 30, trauma: 0, zoom: 0.72, zx: 0, zy: 0, zt: 0 }
  let clock = 0
  let emitT = 0
  let size = [1, 1, 1]
  let quality = 1
  let slowFrames = 0
  const shake = (n) => { cam.trauma = Math.min(1, cam.trauma + n * (calm ? 0.25 : 1)) }

  const swings = [null, null]
  const slashAt = (f, move) => {
    const big = f.glove > 0 ? 1.35 : 1
    if (move === 'jab3') {
      fx.lines(f.x + f.facing * 0.5, f.y + 0.78, f.facing > 0 ? 0 : Math.PI, 7, 2.4 * big, LIGHT[f.id], 0.12)
      fx.ring(f.x + f.facing * 1.3, f.y + 0.78, 0.9, LIGHT[f.id], 0.2)
    } else if (move === 'spin') {
      for (const k of [0, Math.PI]) fx.slash(f.x, 0.8, { size: 1.55 * big, dir: f.facing, from: k, to: k - 6, squash: 0.4, color: TINT[f.id], life: 0.32, follow: f })
    } else if (SLASH[move]) fx.slash(f.x + f.facing * 0.2, 0.82, { ...SLASH[move], size: SLASH[move].size * big, dir: f.facing, color: move === 'smash' ? '#ffb52e' : TINT[f.id], follow: f })
  }

  const api = {
    renderer,
    models,
    resize(w, h, ratio) {
      size = [w, h, ratio]
      renderer.setPixelRatio(ratio * quality)
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
    },
    event(e, sim) {
      const f = sim.fighters[e.id]
      const m = models[e.id]
      switch (e.type) {
        case 'jump':
          if (e.air) fx.ring(e.x, e.y + 0.1, 1.1, '#fffbe8', 0.25, true)
          fx.dust(e.x, e.y, e.air ? 5 : 7, 0.7)
          m.impulse(5)
          break
        case 'land':
          fx.dust(e.x, e.y, 8, Math.min(1.2, e.v / 14))
          m.impulse(-Math.min(6, e.v * 0.38))
          break
        case 'hang':
          fx.dust(e.x, e.y - 0.1, 6, 0.6)
          m.impulse(6)
          break
        case 'perchEnd': fx.dust(e.x, e.y, 10, 1); break
        case 'downed':
          fx.dust(e.x, e.y, 10, 1)
          m.impulse(-7)
          break
        case 'getup': fx.dust(e.x, e.y, 5, 0.7); break
        case 'wave':
          fx.dust(e.x, e.y, 12, 1.2, LIGHT[e.id])
          fx.crack(e.x, e.y, 0.7)
          shake(0.2)
          break
        case 'gaugeFull':
          fx.ring(f.x, f.y + 0.8, 3, C.gold, 0.45)
          fx.petals(f.x, f.y + 0.9, 16, [C.gold, LIGHT[e.id], '#fffbe8'])
          break
        case 'super':
          fx.ring(e.x, e.y + 0.85, 5, LIGHT[e.id], 0.6)
          fx.petals(e.x, e.y + 0.9, 34, e.id === 0 ? [C.p1, LIGHT[0], '#fff'] : [C.p2, LIGHT[1], C.gold], 11)
          for (let i = 0; i < 6; i += 1) fx.bolt(e.x, e.y + 0.9, i * 1.05, 2.2, LIGHT[e.id])
          api.focus(e.x, e.y + 0.7, 0.8, 0.42)
          shake(0.4)
          world.cheer(1.4)
          fx.circle(e.x, e.y + 0.9, 2.3, LIGHT[e.id], 1.2)
          fx.circle(e.x, e.y + 0.05, 2, LIGHT[e.id], 1.2, true)
          break
        case 'beam':
          shake(0.7)
          fx.ring(f.x + f.facing * 0.9, f.y + 0.85, 4.5, LIGHT[1], 0.4)
          break
        case 'superTick':
          m.hit(0.15, e.n % 2 ? 'jab1' : 'upper')
          popNumber(f, e.by, false)
          fx.burst(e.x, e.y, 0.75, e.by === 0 ? LIGHT[0] : LIGHT[1])
          fx.sweat(e.x, e.y, e.dir, 2)
          if (e.by === 0) {
            fx.slash(e.x, e.y, { size: 1.1 + Math.random() * 0.5, dir: e.dir, from: Math.random() * 6, to: Math.random() * 6, squash: 0.45, color: C.p1, life: 0.16 })
            fx.petals(e.x, e.y, 3, [LIGHT[0], '#fff', C.p1], 9)
          } else fx.bolt(e.x, e.y, Math.random() * 6.28, 1.7, '#eaf6ff')
          shake(0.13)
          break
        case 'armor': fx.lines(e.x, e.y, 0, 6, 1.4, C.gold, 3.1); break
        case 'bounce':
          fx.dust(e.x, e.y, 14, 1.5)
          fx.ring(e.x, e.y + 0.05, 2, '#fffbe8', 0.3, true)
          fx.crack(e.x, e.y, 1.15)
          m.hit(0.2, 'spike')
          shake(0.3)
          break
        case 'slam':
          fx.dust(e.x, e.y, 18, 1.7)
          fx.ring(e.x, e.y + 0.05, 2.6, LIGHT[e.id], 0.32, true)
          fx.crack(e.x, e.y, 1)
          m.impulse(-7)
          shake(0.25)
          break
        case 'swing':
          swings[e.id] = { move: e.move, t: MOVES[e.move]?.start ?? 0 }
          if (e.move === 'smash') fx.dust(e.x - e.facing * 0.5, e.y, 9, 1.2)
          break
        case 'charge':
          fx.ring(f.x, f.y + 0.8, 0.9 + e.lv * 0.45, e.lv === 3 ? C.gold : '#fffbe8', 0.25)
          break
        case 'hit': {
          m.hit(e.k, e.source)
          popNumber(f, e.by, e.k > 0.55 || e.source === 'super' || e.source === 'smash')
          fx.sweat(e.x, e.y, e.dir, 3 + Math.round(e.k * 7))
          // 每種招式留下不同的痕跡
          if (e.source === 'upper') fx.lines(e.x, e.y, Math.PI / 2, 9, 3, LIGHT[e.by] ?? '#fff', 0.25)
          if (e.source === 'spin') fx.ring(e.x, e.y, 2, LIGHT[e.by] ?? '#fff', 0.24)
          if (e.source === 'smash') { fx.ring(e.x, e.y, 3.4, C.gold, 0.3); fx.petals(e.x, e.y, 8, [C.gold, C.orange], 9) }
          if (e.source === 'wave') fx.dust(e.x, f.y, 10, 1.2, LIGHT[e.by] ?? '#fff')
          if (e.source === 'super') {
            fx.burst(e.x, e.y, 2.7, e.by === 0 ? C.p1 : C.p2)
            fx.ring(e.x, e.y, 7, '#fffbe8', 0.45)
            fx.ring(e.x, e.y, 5, LIGHT[e.by], 0.6)
            fx.petals(e.x, e.y, 40, e.by === 0 ? [C.p1, LIGHT[0], '#fff'] : [C.p2, LIGHT[1], C.gold], 15)
            shake(0.6)
          }
          fx.hit(e.x, e.y, e.k, e.angle < 0 ? -1.2 : e.dir > 0 ? e.angle : Math.PI - e.angle, LIGHT[e.id])
          shake(0.1 + e.k * 0.6)
          if (e.k > 0.42) {
            const big = e.k > 0.75
            fx.word(e.source === 'super' ? '必殺!!' : e.source === 'bomb' ? '轟!' : e.source === 'spike' ? '咚!' : big ? '碰!!' : '啪!', big ? '#ff5b4a' : C.gold, e.x - e.dir * 1.9, e.y + 1.5, big ? 2.5 : 1.8)
          }
          if (e.k > 0.6) world.cheer(e.k * 0.8)
          break
        }
        case 'guard': m.guardFlash(); fx.lines(e.x, e.y, Math.random() * 6, 5, 1, LIGHT[e.id], 3.1); break
        case 'parry':
          fx.burst(e.x, e.y, 1.6, '#bff6ff')
          fx.ring(e.x, e.y, 4, '#bff6ff', 0.4)
          fx.lines(e.x, e.y, 0, 14, 3, '#e9feff', 3.1)
          fx.word('格擋!', '#35c9e8', f.x, f.y + 3, 1.8)
          api.focus(e.x, e.y, 0.35)
          shake(0.3)
          world.cheer(0.9)
          break
        case 'clash':
          fx.burst(e.x, e.y, 1.9, '#ffffff')
          fx.ring(e.x, e.y, 4.4, LIGHT[0], 0.35)
          fx.ring(e.x, e.y, 3, LIGHT[1], 0.35)
          fx.lines(e.x, e.y, 0, 16, 3.4, '#fffbe8', 3.1)
          fx.word('鏘!', '#b48bff', e.x, e.y + 1.8, 2.3)
          shake(0.55)
          world.cheer(0.8)
          break
        case 'guardBreak':
          fx.burst(e.x, e.y, 1.7, '#ff7a6b')
          fx.word('破防!', '#ff5b4a', f.x, f.y + 2.6, 2)
          shake(0.45)
          break
        case 'bombHit':
          fx.hit(e.x, e.y, 0.35 + Math.min(0.4, e.rally * 0.12), f.facing > 0 ? 0 : Math.PI, C.gold)
          if (e.rally > 0) fx.word(`${e.rally + 1} 連擊回!`, C.gold, e.x, e.y + 1.7, 1.6)
          shake(0.15 + e.rally * 0.05)
          break
        case 'boom': fx.boom(e.x, e.y); shake(0.8); world.cheer(0.9); break
        case 'glove':
          fx.burst(e.x, e.y, 1.2, C.gold)
          fx.ring(e.x, e.y, 2.6, C.gold)
          fx.word('巨大化!', C.orange, e.x, e.y + 1.9, 1.9)
          break
        case 'respawn': fx.ring(e.x, e.y + 0.8, 2.6, LIGHT[e.id], 0.4); break
        case 'ko':
          fx.ko(e.x, e.y, TINT[e.id], LIGHT[e.id])
          shake(1)
          world.cheer(1.8)
          break
        default:
      }
    },
    focus(x, y, seconds, zoom = 0.72) {
      cam.zoom = zoom
      cam.zx = x
      cam.zy = y
      cam.zt = seconds
    },
    frame(sim, dt, alpha, real) {
      clock += dt
      // 電腦跑不動時逐步降低解析度，優先保住流暢度
      slowFrames = real > 1 / 45 ? slowFrames + 1 : Math.max(0, slowFrames - 2)
      if (slowFrames > 60 && quality > 0.5) {
        slowFrames = 0
        quality -= 0.17
        api.resize(...size)
      }
      const frozen = sim.freeze > 0
      const a = frozen ? 1 : alpha
      const over = sim.phase === 'over'
      sim.fighters.forEach((f, i) => {
        if (f.damage < shown[i]) shown[i] = f.damage
        stack[i].t -= dt
        // 揮擊特效在命中判定開始時出現，不在預備動作時
        const w = swings[i]
        if (w && f.state === 'attack' && f.move === w.move) {
          if (f.t >= w.t) { slashAt(f, w.move); swings[i] = null }
        } else swings[i] = null
      })
      world.update(sim, dt, clock, a)
      sim.fighters.forEach((f, i) => {
        models[i].update(f, sim.freeze > 0 ? dt * 0.35 : dt, clock, a, { frozen, win: over && sim.winner === i && !!f.ground })
        const on = !f.out && f.respawn <= 0
        tags[i].visible = on
        tags[i].position.set(models[i].root.position.x, f.py + (f.y - f.py) * a - 0.26, 0)
        tags[i].scale.setScalar(Math.max(1.3, cam.d / 13))
        // 落點標記
        let gy = null
        if (!f.out && f.respawn <= 0) for (const p of sim.platforms) if (Math.abs(f.x - p.x) < p.half + 0.2 && p.y <= f.y + 0.1 && (gy === null || p.y > gy)) gy = p.y
        marks[i].visible = gy !== null
        if (gy !== null) {
          marks[i].position.set(f.x, gy, 0)
          marks[i].scale.setScalar(Math.max(0.5, 1.05 - (f.y - gy) * 0.07))
        }
      })

      // 持續性特效以固定頻率產生，與更新率無關
      emitT += frozen ? 0 : dt
      while (emitT > 1 / 60) {
        emitT -= 1 / 60
        for (const f of sim.fighters) {
          if (f.out || f.respawn > 0) continue
          if (f.state === 'hitstun' && f.launch > 11) fx.trail(f.x, f.y + 0.8, 0.16 + f.launch * 0.012, f.launch > 20 ? [C.orange, C.gold][Math.random() * 2 | 0] : LIGHT[f.id])
          if (f.damage > 100 && f.state !== 'hang' && Math.random() < 0.05 + f.damage * 0.0004) fx.steam(f.x, f.y + 1.75)
          if (f.gauge >= 100 && Math.random() < 0.35) fx.glint(f.x, f.y + 0.8, LIGHT[f.id])
          if (f.state === 'attack' && f.move === 'upper' && f.t > MOVES.upper.start && f.t < 0.24) fx.trail(f.x + f.facing * 0.7, f.y + 1.7, 0.2, LIGHT[f.id])
          if (f.state === 'super' && f.id === 0 && f.t > SUPER.rush.start) {
            fx.trail(f.x, f.y + 0.8, 0.42, [C.p1, LIGHT[0]][Math.random() * 2 | 0])
            fx.petals(f.x, f.y + 0.8, 1, [LIGHT[0]], 4)
          }
          if (f.state === 'super' && f.id === 1) {
            if (f.t < SUPER.beam.start) fx.gather(f.x + f.facing * 0.22, f.y + 1.95, LIGHT[1], 1)
            else if (Math.random() < 0.5) fx.bolt(f.x + f.facing * (1 + Math.random() * 8), f.y + 0.4 + Math.random(), Math.random() * 0.8 - 0.4, 2, '#eaf6ff')
          }
          if (f.state === 'charge') fx.gather(f.x - f.facing * 0.5, f.y + 1.35, f.charge > 0.66 ? C.orange : C.gold, f.charge)
          if (f.glove > 0 && Math.random() < 0.3) fx.glint(f.x, f.y + 0.8, C.gold)
          if (f.state === 'attack' && f.move === 'spike' && f.t > MOVES.spike.start) fx.trail(f.x, f.y + 0.8, 0.22, LIGHT[f.id])
          if (f.state === 'free' && f.ground && Math.abs(f.vx) > 7 && Math.random() < 0.14) fx.dust(f.x - f.facing * 0.3, f.y, 1, 0.5)
        }
        for (const w of sim.waves) fx.dust(w.x, w.y, 1, 0.7, LIGHT[w.owner])
        for (const b of sim.bombs) if (b.hot > 0) fx.trail(b.x, b.y, 0.26, b.owner >= 0 ? LIGHT[b.owner] : C.gold)
        if (over && sim.winner >= 0 && Math.random() < 0.35) fx.confetti()
      }

      perches.forEach((g, i) => {
        const f = sim.fighters[i]
        g.visible = f.state === 'perch' && f.respawn <= 0 && !f.out
        g.position.set(f.x, f.py + (f.y - f.py) * a + Math.sin(clock * 3) * 0.04, 0)
      })
      waves.forEach((g, i) => {
        const w = sim.waves[i]
        g.visible = !!w
        if (!w) return
        g.position.set(w.px + (w.x - w.px) * a, w.y, 0)
        g.scale.set(w.dir, 0.85 + Math.sin(clock * 45) * 0.2, 1)
        g.userData.skins.forEach((m, k) => { m.visible = k === w.owner })
      })
      const b2 = sim.fighters[1]
      const inSuper = b2.state === 'super'
      const firing = inSuper && b2.t >= SUPER.beam.start
      beam.visible = firing
      if (firing) {
        const u = (b2.t - SUPER.beam.start) / SUPER.beam.active
        const w = Math.min(1, u * 14) * Math.min(1, (1 - u) * 9)
        beam.position.set(b2.x + b2.facing * 0.95, b2.y + 0.78, 0)
        beam.scale.set(b2.facing * (SUPER.beam.length - 0.9 + SUPER.beam.half), Math.max(0.001, SUPER.beam.half * 3.1 * w * (1 + Math.sin(clock * 70) * 0.07)), 1)
        beamTex.offset.x = -clock * 4
      }
      orb.visible = inSuper
      if (inSuper) {
        const u = Math.min(1, b2.t / SUPER.beam.start)
        orb.position.set(b2.x + b2.facing * (firing ? 1.05 : 0.22), b2.y + (firing ? 0.78 : 1.95), 0)
        orb.scale.setScalar((firing ? 0.85 : 0.15 + u * 0.5) * (1 + Math.sin(clock * 60) * 0.1))
      }
      // 必殺技背景淡入淡出
      const act = sim.fighters.find((f) => ['super', 'superHit'].includes(f.state))
      const cm = cineMat.uniforms
      cm.a.value += ((act ? 1 : 0) - cm.a.value) * (1 - Math.exp(-real * (act ? 16 : 7)))
      cm.t.value = clock
      if (act) {
        cm.c.value.set(TINT[act.id])
        cm.o.value.set(act.x, act.y + 0.8)
      }
      cineWall.visible = cm.a.value > 0.02

      bombs.forEach((g, i) => {
        const b = sim.bombs[i]
        g.visible = !!b
        if (!b) return
        g.position.set(b.px + (b.x - b.px) * a, b.py + (b.y - b.py) * a, 0)
        g.userData.ball.rotation.z -= b.vx * dt * 0.6
        g.userData.spark.position.set(Math.cos(g.userData.ball.rotation.z + 1.1) * 0.68, Math.sin(g.userData.ball.rotation.z + 1.1) * 0.68, 0)
        g.userData.spark.scale.setScalar(0.8 + Math.random() * 0.6)
        const tick = Math.sin(clock * (b.fuse < 1.5 ? 32 : b.fuse < 3 ? 16 : 6)) > 0.4
        U(g.userData.ball).flash.value.set(1, 0.2, 0.1, tick ? 0.55 : 0)
        g.scale.setScalar(tick && b.fuse < 3 ? 1.12 : 1)
      })
      const p = sim.pickups[0]
      pickup.visible = !!p && (p.life > 2.5 || Math.sin(clock * 20) > -0.2)
      if (p) {
        pickup.position.set(p.x, p.py + (p.y - p.py) * a + 0.12 + Math.sin(clock * 4) * 0.08, 0)
        pickup.rotation.z = Math.sin(clock * 3) * 0.15
        pickup.children[0].scale.setScalar(1 + Math.sin(clock * 6) * 0.12)
      }

      // 鏡頭：框住兩位玩家，頓幀與結束時推近
      const live = sim.fighters.filter((f) => !f.out && f.respawn <= 0)
      let x0 = -4, x1 = 4, y0 = 0.3, y1 = 4
      for (const f of live) {
        const lx = f.x + f.vx * 0.08
        x0 = Math.min(x0, lx - 2.1)
        x1 = Math.max(x1, lx + 2.1)
        y0 = Math.min(y0, f.y - 1)
        y1 = Math.max(y1, f.y + 3)
      }
      if (over && live.length === 1) {
        ({ x: x0, y: y0 } = live[0])
        // 勝利者放在畫面左側，右側留給結算
        x1 = x0 + 4.2
        x0 += 0.8
        y1 = y0 + 3.4
      }
      x0 = Math.max(-14, x0); x1 = Math.min(14, x1); y0 = Math.max(-5.5, y0); y1 = Math.min(12, y1)
      const tan = Math.tan((camera.fov * Math.PI) / 360)
      let d = Math.max((x1 - x0) / 2 / tan / camera.aspect, (y1 - y0) / 2 / tan) * 1.12 + 2
      d = Math.max(over ? 10 : 13.5, d)
      let tx = (x0 + x1) / 2
      let ty = (y0 + y1) / 2
      cam.zt -= real
      if (cam.zt > 0 && !calm) {
        d *= cam.zoom
        tx = cam.zx
        ty = cam.zy + 0.4
      }
      const kc = 1 - Math.exp(-real * (cam.zt > 0 ? 13 : over ? 2.4 : 4.5))
      cam.x += (tx - cam.x) * kc
      cam.y += (ty - cam.y) * kc
      cam.d += (d - cam.d) * kc
      cam.trauma = Math.max(0, cam.trauma - real * 1.9)
      const s = cam.trauma ** 2 * cam.d * 0.022
      const n = performance.now() / 1000
      const sx = Math.sin(n * 71) * s
      const sy = Math.sin(n * 83 + 2) * s
      camera.position.set(cam.x * 0.94 + sx, cam.y + cam.d * 0.13 + sy, cam.d)
      camera.lookAt(cam.x + sx, cam.y + sy, 0)
      camera.rotation.z += Math.sin(n * 59) * cam.trauma ** 2 * 0.02

      const hh = cam.d * tan
      const hw = hh * camera.aspect
      sim.fighters.forEach((f, i) => {
        const g = arrows[i]
        const ax = f.x - cam.x
        const ay = f.y + 0.8 - cam.y
        g.visible = cam.zt <= 0 && !f.out && f.respawn <= 0 && (Math.abs(ax) > hw + 0.3 || Math.abs(ay) > hh + 0.3)
        if (g.visible) {
          g.position.set(cam.x + Math.max(-hw + 1.3, Math.min(hw - 1.3, ax)), cam.y + Math.max(-hh + 1.3, Math.min(hh - 1.3, ay)), 0)
          g.rotation.z = Math.atan2(ay, ax)
        }
      })

      fx.update(dt)
      renderer.render(scene, camera)
    },
    dispose() {
      scene.traverse((o) => {
        o.geometry?.dispose()
        for (const m of [o.material].flat()) if (m) { m.uniforms?.map?.value?.dispose(); m.dispose() }
      })
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
  return api
}
