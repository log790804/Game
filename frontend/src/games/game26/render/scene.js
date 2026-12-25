// 接歌對決的畫面：中央大點唱機放影片（影片與選項在 BuzzStage.vue），兩側是歌手。
import { assetUrl } from '@/utils/assetUrl'
import { createPixelFx } from '@/shared/pixel/fx'
import { createSpriteKit } from '@/shared/pixel/sprite'
import { createPixelStage } from '@/shared/pixel/stage'
import { createText } from '@/shared/pixel/text'
import { isTouch } from '@/shared/touch/device'
import { GROUND, RECORD, SCREEN, STAND, VIEW, WIDE } from '../layout'
import { createSinger } from './singer'

const art = (n) => assetUrl(`/assets/G26/pixel/${n}.png`)
const TINT = ['#ff4a5a', '#3f9dff']
const RAMP = ['fire', 'ice']
const m = (px) => px / 40
const { PI } = Math

export function createScene(THREE, canvas, { calm = false } = {}) {
  const stage = createPixelStage(THREE, canvas, { calm, minView: 400, bloom: 0.4 })
  const kit = createSpriteKit(stage)
  const fx = createPixelFx(stage)
  const label = createText(stage)

  const hall = kit.image(art('hall'), 1040, 470, { z: -20, normal: true }).at(0, 0)
  const juke = kit.image(art('juke'), 600, 410, { z: -10, normal: true }).at(0, m(5))
  const disc = kit.image(art('disc'), 72, 72, { z: -8, normal: true }).at(m(RECORD.x), m(RECORD.y))
  const ball = kit.image(art('ball'), 64, 64, { z: -12, normal: true }).at(m(-328), m(94))
  const wire = new THREE.Mesh(new THREE.PlaneGeometry(m(2), m(140)), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: 'void main(){ gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'void main(){ gl_FragColor = vec4(.55,.38,.2,1.); }' }))
  wire.renderOrder = -13
  wire.position.set(m(-328), m(192), 0)
  stage.scene.add(wire)
  if (!isTouch) for (const s of [-1, 1]) kit.image(art('mic'), 36, 92, { z: 14, normal: true }).at((s * (STAND - 44)) / 40, m(GROUND + 38))
  const singers = [0, 1].map((i) => createSinger(kit, i))
  const notes = Array.from({ length: 7 }, () => label(12))

  let clock = 0
  let spin = 0
  const waiting = []
  const soon = (t, fn) => waiting.push({ t, fn })

  // 選單的示範畫面沒有影片，點唱機螢幕改放跳動的音符
  function screen(sim, playing) {
    notes.forEach((n, k) => {
      if (sim.tube || sim.phase === 'over') { n.hide(); return }
      n.set('♪', SCREEN.x + (k - 3) * 46, SCREEN.y + Math.round(Math.sin(clock * 5 + k * 0.9) * (playing ? 9 : 2)), { size: 34, color: ['#ff9ac8', '#ffd45a', '#8fe9ff', '#9ae07a'][k % 4] })
    })
  }

  const chest = (id) => [singers[id].x, singers[id].y]
  // 歌聲化成音符，沿弧線飛向對手
  function shout(by, big, land) {
    const [x0, y0] = chest(by)
    const [x1, y1] = chest(1 - by)
    const n = big ? 26 : 18
    for (let i = 0; i < n; i += 1) soon(i * 0.012, () => {
      const u = i / (n - 1)
      const x = x0 + (x1 - x0) * u
      const y = y0 + (y1 - y0) * u + Math.sin(u * PI) * 1.5
      fx.glow(x, y, big ? 1 : 0.7, RAMP[by], { life: 0.26, power: 1, light: 0.5 })
      if (i % 3 === 0) fx.text('♪', x, y, { size: big ? 26 : 20, vy: fx.R(1, 3), g: 6, life: 0.5, top: '#ffffff', bottom: TINT[by] })
      fx.sparks(x, y, 3, RAMP[by], { speed: 4, life: 0.3, g: 3 })
      if (i === n - 1) land()
    })
  }

  return {
    stage,
    ready: stage.loaded(),
    resize(w, h, ratio) {
      stage.resize(w, h, ratio)
      const view = Math.max(VIEW, (WIDE * h) / w)
      stage.look(0, 0, view, 20)
      Object.assign(stage.cam, { x: 0, y: 0, view })
    },
    reset() { singers.forEach((s) => s.reset()); waiting.length = 0 },
    event(e, sim) {
      const { id } = e
      switch (e.type) {
        case 'song':
          fx.ring(m(RECORD.x), m(RECORD.y), 1.6, 'violet', { life: 0.4 })
          fx.sparks(m(RECORD.x), m(RECORD.y), 14, 'violet', { speed: 6, life: 0.4 })
          if (e.last) stage.flash(0.3, '#ff9a5a')
          break
        case 'bet': case 'jam': {
          const [x, y] = chest(id)
          const bet = e.type === 'bet'
          fx.text(bet ? '加碼！' : '干擾！', x, y + 1.1, { size: 22, vy: 1.6, g: 1, life: 1, top: '#ffffff', bottom: bet ? '#ffb02a' : '#c070ff' })
          fx.ring(x, y, 2.2, bet ? 'gold' : 'violet', { life: 0.4, thick: 5 })
          fx.sparks(x, y, 20, bet ? 'gold' : 'violet', { speed: 9, life: 0.4 })
          singers[id].hop()
          break
        }
        case 'stop':
          for (const p of sim.players) if (p.jam) shout(p.id, false, () => fx.sparks(...chest(1 - p.id), 24, 'violet', { speed: 9, life: 0.4 }))
          fx.sparks(m(RECORD.x), m(RECORD.y), 20, 'gold', { speed: 8, life: 0.4 })
          stage.shake(0.12)
          break
        case 'right': {
          const [x, y] = chest(id)
          fx.ring(x, y, 2.4, 'gold', { life: 0.45, thick: 6 })
          fx.sparks(x, y, 26, 'gold', { speed: 10, life: 0.5 })
          singers[id].hop()
          break
        }
        case 'wrong': {
          const [x, y] = chest(id)
          fx.text('選錯了', x, y + 0.9, { size: 16, vy: 1.4, g: 1, life: 0.8, top: '#ffd0d0', bottom: '#ff4a5a' })
          break
        }
        case 'hit': {
          const big = e.n >= 18 || e.last
          const self = e.why === 'self'
          const land = () => {
            const [x, y] = chest(id)
            const dir = id ? 1 : -1
            singers[id].hit(e.n / 30)
            singers[id].play(e.last ? 'down' : big ? 'fly' : 'hurt')
            fx.star(x, y, big ? 2.2 : 1.4, RAMP[1 - id], { n: big ? 16 : 10, life: 0.24 })
            fx.sparks(x, y, big ? 40 : 20, RAMP[1 - id], { angle: dir > 0 ? 0.3 : PI - 0.3, spread: 0.9, speed: 13 })
            fx.glow(x, y, big ? 3 : 2, RAMP[1 - id], { life: 0.3 })
            if (big) fx.ring(x, y, 3, RAMP[1 - id], { life: 0.4, thick: 6 })
            fx.text(`-${e.n}`, x - dir * 0.4, y + 1.2, { size: big ? 34 : 26, vy: 3.4, g: 7, life: 1, top: '#fffbe0', bottom: big ? '#ff5a3a' : '#ffb02a' })
            stage.shake(self ? 0.12 : big ? 0.5 : 0.25)
            if (big) stage.split(1.4)
            if (e.last) { stage.flash(0.6); fx.sparks(x, y, 50, 'gold', { speed: 16, life: 0.9, size: 3 }) }
          }
          if (self) { land(); break }
          singers[e.by].play('strike', { big })
          shout(e.by, big, land)
          break
        }
        case 'over':
          if (e.winner >= 0) soon(0.9, () => singers[e.winner].play('win'))
          for (let i = 0; i < 6; i += 1) soon(0.5 + i * 0.3, () => { const x = fx.R(-7, 7); const y = fx.R(0, 4); const c = fx.pick(['gold', 'fire', 'ice', 'violet']); fx.star(x, y, 1.2, c, { n: 12 }); fx.sparks(x, y, 26, c, { speed: 8, life: 0.8, g: 8 }) })
          break
        default:
      }
    },
    frame(sim, dt, alpha, real) {
      clock += dt
      for (let i = waiting.length - 1; i >= 0; i -= 1) {
        waiting[i].t -= dt
        if (waiting[i].t <= 0) waiting.splice(i, 1)[0].fn()
      }
      const playing = (sim.mode === 'listen' || sim.mode === 'told') && sim.phase === 'fight'
      spin += (playing ? 1 : 0.12) * dt * 3.4
      disc.u.rot.value = -spin
      const pulse = 0.5 + 0.5 * Math.cos(clock * 7)
      const hot = sim.mode === 'pick' && sim.left < 4 ? 1 : 0
      juke.u.mul.value.set(1, 1, 1).multiplyScalar(playing ? 0.97 : 0.92)
      hall.u.mul.value.set(0.86 + hot * 0.2 * pulse, 0.86, 0.92)
      ball.u.mul.value.set(1, 1, 1).multiplyScalar(0.85 + 0.3 * pulse)
      // 兩側燈光分別打在歌手身上，作答時更亮
      const live = sim.mode === 'pick'
      stage.light(singers[0].x, singers[0].y + 1.4, '#ff6a8a', 4.4, live ? 0.95 : 0.6)
      stage.light(singers[1].x, singers[1].y + 1.4, '#4fb0ff', 4.4, live ? 0.95 : 0.6)
      stage.light(0, m(SCREEN.y), '#d0a0ff', 7, 0.4)
      if (dt > 0 && Math.random() < dt * 9) fx.dot({ x: fx.R(-9, 9), y: fx.R(-4, 5), vx: fx.R(-0.3, 0.3), vy: fx.R(-0.5, -0.1), sway: 2, life: fx.R(1, 2.4), size: 1.6, ramp: fx.pick(['violet', 'ice', 'gold']), glow: 0.8 })

      singers.forEach((s, i) => {
        const p = sim.players[i]
        const mood = live && (p.bad >= 0 || sim.locked(i)) ? 'stun' : playing ? 'play' : 'idle'
        s.update(mood, clock * 2, clock, dt, p.bet && ['listen', 'pick'].includes(sim.mode))
      })
      screen(sim, playing)
      fx.update(dt)
      stage.render(dt, real)
    },
    dispose: stage.dispose
  }
}
