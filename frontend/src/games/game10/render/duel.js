// 中央決鬥台：兩位玩家的角色會隨盤面攻守做動作，背景沿用平台爭霸的浮空遺跡。
import { GLSL } from '@/shared/pixel/stage'
import { createSpriteKit } from '@/shared/pixel/sprite'
import { assetUrl } from '@/utils/assetUrl'
import { createSway } from '@/shared/pixel/swing'
import { isTouch } from '@/shared/touch/device'
import { clip } from '../../game19/render/clips'
import p1 from '../../game19/render/p1.json'
import p2 from '../../game19/render/p2.json'

const art = (n) => assetUrl(`/assets/G19/pixel/${n}.png`)
const LIGHT = ['#ffb070', '#8fe9ff']
// 手機單人時盤面在中央，兩人改站在右下角
const HOME = isTouch ? [2.75, 3.85] : [-1.0, 1.0]
export const FLOOR = isTouch ? -4.85 : -2.45
// 動作：[動畫, 秒數, 往前或往後的位移（公尺）, 優先度, 揮出的時間]
const ACTS = {
  jab: [['jab1', 'jab2'], 0.34, 0.25, 1, 0.06], slash: [['jab3', 'upper'], 0.44, 0.4, 2, 0.09], smash: [['smash', 'smash'], 0.54, 0.55, 3, 0.11],
  cast: [['charge', 'cast'], 0.5, 0, 4], parry: [['guard', 'guard'], 0.4, 0.1, 3], hurt: [['hurt', 'gut'], 0.46, -0.45, 3], heavyHurt: [['caught', 'caught'], 0.6, -0.55, 4]
}

export function createDuel(stage, fx) {
  const { THREE, scene, ppm } = stage
  const kit = createSpriteKit(stage)
  const sky = kit.image(art('sky'), 1000, 620, { z: -50 })
  const far = kit.image(art('mid'), 1200, 620, { z: -40 }).at(0, 1.4)
  const gate = kit.image(art('gate'), 640, 440, { z: -20, normal: true }).at(0, 0.2)
  const portal = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 5.4), new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, uniforms: { time: { value: 0 }, hot: { value: 0 } },
    vertexShader: `varying vec2 p; void main(){ p = position.xy*${ppm.toFixed(1)}; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }`,
    fragmentShader: `varying vec2 p; uniform float time, hot; ${GLSL} void main(){ vec2 q = floor(p)/106.; float r = length(q); if (r > 1.) discard;
      float a = atan(q.y, q.x) + time*.3 + (1. - r)*3.4; vec2 s = vec2(cos(a), sin(a))*r; float n = fbm(s*3.2 + time*.12); float m = fbm(s*6. - time*.2 + n*2.); float k = ditherStep(n*.75 + m*.55 - r*.12 - .12, 7.);
      vec3 A = mix(vec3(.05,.06,.26), vec3(.22,.03,.12), hot), B = mix(vec3(.10,.26,.66), vec3(.70,.18,.16), hot), C = mix(vec3(.30,.80,.90), vec3(1.,.70,.32), hot);
      gl_FragColor = vec4(k < .5 ? mix(A, B, k*2.) : mix(B, C, k*2. - 1.), 1.); }`
  }))
  portal.renderOrder = -21
  portal.frustumCulled = false
  portal.position.y = 0.2
  scene.add(portal)
  const floorImg = kit.image(art('platB'), 206, 120, { z: 4, normal: true }).at((HOME[0] + HOME[1]) / 2, FLOOR - 0.62)

  const sheets = [kit.sheet(art('p1'), p1), kit.sheet(art('p2'), p2)]
  const men = [0, 1].map((id) => ({ id, body: kit.sprite(sheets[id], { z: 6 + id }), act: null, t: 0, flash: 0, x: HOME[id], ko: 0, sway: createSway() }))
  let hot = 0

  const play = (id, name) => {
    const m = men[id]
    const a = ACTS[name]
    if (m.act && a[3] < m.act[3] && m.t < m.act[1]) return
    Object.assign(m, { act: a, t: 0 })
    if (name.toLowerCase().includes('hurt')) { m.flash = 1; m.sway.push((id ? 1 : -1) * (name === 'hurt' ? 3 : 5)) }
  }
  return {
    ready: () => stage.loaded(),
    play,
    reset() { men.forEach((m) => Object.assign(m, { act: null, t: 0, flash: 0, ko: 0 })) },
    // 受擊位置，供飛行道具命中特效使用
    at: (id) => [men[id].x, FLOOR + 1.1],
    update(sim, dt, time) {
      hot += ((sim.frenzy ? 1 : 0) - hot) * (1 - Math.exp(-dt * 1.5))
      portal.material.uniforms.time.value = time
      portal.material.uniforms.hot.value = hot
      sky.u.mul.value.set(0.85 + hot * 0.3, 0.85 - hot * 0.3, 0.9 - hot * 0.3)
      far.u.mul.value.set(0.8 + hot * 0.2, 0.8 - hot * 0.25, 0.85 - hot * 0.25)
      gate.u.mul.value.set(0.9, 0.9, 1)
      floorImg.u.mul.value.set(1, 1, 1)
      for (const m of men) {
        const s = sim.sides[m.id]
        const foe = sim.sides[1 - m.id]
        const face = m.id ? -1 : 1
        m.t += dt
        m.flash = Math.max(0, m.flash - dt * 6)
        let name = 'idle'
        let i = Math.floor(time * (s.danger ? 13 : 8))
        let push = 0
        const over = s.dead || foe.dead
        if (s.dead) {
          m.ko += dt
          ;[name, i] = m.ko < 0.55 ? clip('fly', m.ko, 0.55) : clip('down', m.ko - 0.55, 1)
          push = -0.5
        } else if (over) { name = 'win'; i = Math.floor(time * 9) } else if (m.act && m.t < m.act[1]) {
          const [names, dur, shift, , hit] = m.act
          ;[name, i] = clip(names[m.id], m.t, dur, hit)
          // 挨打時一下子被推開再慢慢站回來；出手則是衝出去再收回
          const u = Math.min(1, m.t / dur)
          push = shift * (shift < 0 ? (1 - u) ** 2 : Math.sin(u ** 0.7 * Math.PI))
        } else if (s.fog > 0 || s.mirror > 0 || s.heavy > 0) { name = 'dizzy'; i = Math.floor(time * 8) }
        m.x += (HOME[m.id] + push * face - m.x) * (1 - Math.exp(-dt * 24))
        const hop = s.dead && m.ko < 0.55 ? Math.sin((m.ko / 0.55) * Math.PI) * 1.1 : 0
        m.body.frame(name, i).at(m.x, FLOOR + hop)
        const lean = m.sway.step(dt)
        m.body.u.rot.value = s.dead ? 0 : -lean
        m.body.u.flip.value = face
        m.body.flash(m.flash > 0.5 ? '#ffffff' : '#ff3a3a', m.flash * 0.8)
        m.body.edge(LIGHT[m.id], s.gauge >= 100 ? 0.55 + 0.45 * Math.sin(time * 12) : 0)
        if (s.gauge >= 100 && dt > 0 && Math.random() < dt * 20) fx.gather(m.x, FLOOR + 1.1, m.id ? 'ice' : 'fire', 0.9)
      }
    }
  }
}
