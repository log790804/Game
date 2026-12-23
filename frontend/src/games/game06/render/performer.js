// 台上的角色：平常跟著拍子律動，出手時衝到對手面前，在重拍打中。
import { assetUrl } from '@/utils/assetUrl'
import { createSway } from '@/shared/pixel/swing'
import { clip } from '../../game19/render/clips'
// 沿用平台爭霸的兩位角色圖集
import p1 from '../../game19/render/p1.json'
import p2 from '../../game19/render/p2.json'
import play1 from './p1-play.json'
import play2 from './p2-play.json'

const SHEETS = [p1, p2]
const PLAY = [play1, play2]
const TINT = ['#ff4a5a', '#3f9dff']
export const HOME = 1.75
export const REACH = 0.95

export function createPerformer(kit, stage, id) {
  const { THREE } = stage
  const sheet = kit.sheet(assetUrl(`/assets/G19/pixel/p${id + 1}.png`), SHEETS[id])
  const ghosts = Array.from({ length: 5 }, () => ({ s: kit.sprite(sheet, { z: 9, lit: false }).show(false), life: 0 }))
  const body = kit.sprite(sheet, { z: 10 + id })
  // 平常演奏樂器，用另一張圖集
  const player = kit.sprite(kit.sheet(assetUrl(`/assets/G06/pixel/p${id + 1}-play.png`), PLAY[id]), { z: 10 + id })
  const side = id ? 1 : -1
  // 頭上的體力條；白色殘影顯示剛剛失去的量
  const hpBar = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.25), new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false,
    uniforms: { v: { value: 1 }, old: { value: 1 }, c: { value: new THREE.Color().setStyle(TINT[id], THREE.LinearSRGBColorSpace) }, flip: { value: id } },
    vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 u; uniform float v, old, flip; uniform vec3 c; void main(){ vec2 q = floor(u*vec2(76.,10.)); if (q.x < 1. || q.y < 1. || q.x > 74. || q.y > 8.) { gl_FragColor = vec4(.05,.03,.12,1.); return; }
      if (q.x < 2. || q.y < 2. || q.x > 73. || q.y > 7.) { gl_FragColor = vec4(.93,.88,1.,1.); return; }
      float x = (q.x - 2.)/72.; x = flip > .5 ? 1. - x : x; vec3 k = x <= v ? (q.y > 5. ? mix(c, vec3(1.), .55) : q.y > 3. ? c : c*.65) : x <= old ? vec3(1.,.95,.75) : vec3(.12,.08,.2); if (mod(q.x - 2., 18.) > 17. && x <= v) k *= .7; gl_FragColor = vec4(k, 1.); }`
  }))
  hpBar.frustumCulled = false
  hpBar.renderOrder = 24
  stage.scene.add(hpBar)
  let x = side * HOME
  let act = null
  let squash = 0
  let squashV = 0
  let flash = 0
  let ghostAt = 0
  let ghostT = 0
  let jumpT = 9
  let hits = 0
  let wait = 0
  const sway = createSway()

  // 每個動作：依經過時間回傳 [動作, 格, x 目標, 追趕速度]
  const ACTS = {
    dash: (t) => (t < 0.2 ? [id ? 'run' : 'dash', Math.floor(t * (id ? 40 : 20)), act.to, 22] : null),
    slash: (t) => (t < 0.32 ? [...clip(act.move, t + 0.03, 0.36, 0.035), act.to, 26] : t < 0.54 ? ['flip', Math.floor((t - 0.32) * 54), side * HOME, 11] : null),
    hurt: (t) => (t < 0.4 ? [...clip(act.gut ? 'gut' : 'hurt', t, 0.4), side * (HOME + (t < 0.2 ? act.k : 0)), t < 0.2 ? 18 : 10] : null),
    fly: (t) => (t < 0.42 ? [...clip('fly', t, 0.42), side * (HOME + 0.9), 9] : t < 0.5 ? [...clip('down', t - 0.42, 0.1), side * (HOME + 0.9), 9] : t < 0.76 ? [...clip('stand', t - 0.5, 0.26), side * HOME, 8] : null),
    cast: (t) => (t < 0.55 ? [id ? 'cast' : 'charge', Math.floor(t * 14), side * HOME, 10] : null),
    guard: (t) => (t < 0.3 ? [...clip('guard', t, 0.3), side * HOME, 10] : null),
    down: (t) => (t < 0.45 ? [...clip('fly', t, 0.45), side * (HOME + 1.1), 7] : [...clip('down', t - 0.45, 1), side * (HOME + 1.1), 7]),
    win: (t) => ['win', Math.floor(t * 9), side * HOME, 8]
  }

  return {
    body,
    get x() { return x },
    reset() { act = null; hpBar.material.uniforms.old.value = 1; x = side * HOME; ghosts.forEach((g) => { g.life = 0; g.s.show(false) }) },
    play(name, o = {}) { if (act?.name !== 'down') act = { name, t: 0, gut: (hits += 1) % 2 === 0, ...o } },
    hop(k = 1) { squashV += 2.2 * k },
    flash(k = 0.3) { flash = 1; squashV -= 5; sway.push(side * (2 + k * 4)) },
    leap() { jumpT = 0 },
    update(sim, time, dt, clock, ground) {
      const beats = Math.max(0, time) / sim.chart.beat
      let pose
      if (act) {
        act.t += dt
        pose = ACTS[act.name](act.t)
        if (!pose) act = null
      }
      const p = sim.players[id]
      // 力拼連打時持續對轟
      if (!pose && sim.mash) pose = [id ? 'beam' : 'charge', Math.floor(clock * 16), side * HOME, 12]
      jumpT += dt
      // 演奏動作六格，剛好兩拍一輪
      if (!pose) pose = p.hp < 25 && p.hp > 0 && Math.floor(beats / 4) % 2 ? ['dizzy', Math.floor(beats * 3), side * HOME, 8] : ['play', Math.floor(beats * 3), side * HOME, 8]
      const [name, i, to, rate] = pose
      x += (to - x) * (1 - Math.exp(-dt * rate))
      const cur = name === 'play' ? player : body
      player.show(cur === player)
      body.show(cur === body)
      cur.frame(name, i)
      cur.u.flip.value = -side
      for (let left = dt; left > 1e-6; left -= 1 / 120) {
        const h = Math.min(left, 1 / 120)
        squashV += (-squash * 420 - squashV * 20) * h
        squash += squashV * h
      }
      const bob = act || time < 0 ? 0 : 0.035 * Math.cos(beats * Math.PI * 2)
      const k = Math.max(0.8, Math.min(1.22, 1 + squash - bob))
      cur.u.scale.value.set(1 / Math.sqrt(k), k)
      const lift = (act?.name === 'fly' || act?.name === 'down') && act.t < 0.42 ? Math.sin((act.t / 0.42) * Math.PI) * 0.9 : act?.name === 'slash' && act.t > 0.3 ? Math.sin(((act.t - 0.3) / 0.22) * Math.PI) * 0.8 : jumpT < 0.4 ? Math.sin((jumpT / 0.4) * Math.PI) * 0.7 : 0
      const lean = sway.step(dt)
      cur.u.rot.value = lift > 0 || act?.name === 'down' ? 0 : -lean
      cur.at(x, ground + lift)
      flash = Math.max(0, flash - dt * 7)
      cur.flash(flash > 0.55 ? '#ffffff' : '#ff3a3a', flash > 0.55 ? 0.8 : flash * 0.9)
      cur.edge(TINT[id], p.gauge >= 100 ? 0.55 + 0.45 * Math.sin(clock * 12) : 0)

      const bar = hpBar.material.uniforms
      // 血量快速滑到定點，失去的一段停一下再緩緩收掉
      const goal = p.hp / 100
      if (goal < bar.v.value - 0.004) wait = 0.35
      bar.v.value += (goal - bar.v.value) * (1 - Math.exp(-dt * 16))
      wait -= dt
      if (wait <= 0) bar.old.value -= Math.max(0.12, (bar.old.value - bar.v.value) * 5) * dt
      bar.old.value = Math.max(bar.v.value, bar.old.value)
      hpBar.position.set(stage.snap(x), stage.snap(ground + 3.15), 0)
      hpBar.visible = p.hp > 0

      for (const g of ghosts) {
        if (g.life <= 0) continue
        g.life -= dt
        g.s.u.alpha.value = Math.max(0, g.life / 0.2) * 0.7
        if (g.life <= 0) g.s.show(false)
      }
      ghostT -= dt
      if (dt > 0 && ghostT <= 0 && ['dash', 'slash', 'fly'].includes(act?.name)) {
        ghostT = 0.035
        const g = ghosts[ghostAt]
        ghostAt = (ghostAt + 1) % ghosts.length
        g.s.copy(body).show(true).flash(TINT[id], 0.85)
        g.life = 0.2
      }
    }
  }
}
