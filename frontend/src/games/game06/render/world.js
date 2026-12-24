// 演唱會舞台：夜空、遠山、管風琴、音箱、燈光與觀眾，全部跟著拍子動。
import { GLSL } from '@/shared/pixel/stage'
import { assetUrl } from '@/utils/assetUrl'
import { isTouch } from '@/shared/touch/device'

const art = (n) => assetUrl(`/assets/G06/pixel/${n}.png`)
const far = (n) => assetUrl(`/assets/G19/pixel/${n}.png`)
export const GROUND = -2.35
export const CAM_X = -2.8 // 手機單人時鏡頭往左，讓自己的軌道和決鬥台並排

export function createWorld(kit, stage, fx) {
  const { THREE, scene, ppm } = stage
  const sky = kit.image(far('sky'), 1000, 620, { z: -50 }).at(isTouch ? CAM_X : 0, -0.6)
  const mid = kit.image(far('mid'), 1200, 620, { z: -40 }).at(isTouch ? CAM_X : 0, 1)
  if (isTouch) for (const o of [sky, mid]) o.u.scale.value.set(1.12, 1.12)
  const organ = kit.image(art('organ'), 520, 380, { z: -20, normal: true }).at(0, GROUND + 0.35 + 4.5)
  organ.u.mul.value.set(0.92, 0.92, 1)
  const floor = kit.image(art('floor'), 560, 190, { z: 0, normal: true }).at(0, GROUND - 1.95)
  kit.image(art('truss'), 560, 84, { z: -9, normal: true }).at(0, 4.95)
  // 三格音箱：平常靜止，重拍鼓起再回縮
  const speakers = [-1, 1].map((s) => [0, 1, 2].map((i) => {
    const o = kit.image(art(`speaker${i}`), 100, 150, { z: 1, normal: true }).show(i === 0)
    o.u.flip.value = s
    return o
  }))
  const crowd = [0, 1, 2, 3].map((i) => kit.image(art(`crowd${i}`), 480, 84, { z: 26 }).show(i === 0))

  const quad = (w, h, z, uniforms, decl, body) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms,
      vertexShader: `varying vec2 p; void main(){ p = position.xy*${ppm.toFixed(1)}; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec2 p; ${decl} ${GLSL} ${body}`
    }))
    m.frustumCulled = false
    m.renderOrder = z
    scene.add(m)
    return m
  }
  const time = { value: 0 }
  const beat = { value: 0 }
  const hot = { value: 0 }
  // 管風琴前的光柱等化器
  const eq = quad(11.4, 7.2, -19, { time, beat, hot }, 'uniform float time, beat, hot;', `
    void main(){ vec2 q = floor(p); float i = floor((q.x + 228.)/12.); float lx = mod(q.x + 228., 12.); float y = q.y + 144.; if (lx > 8. || mod(y, 5.) > 3.) discard;
      float c = abs(i - 18.5)/19.; float h = (18. + 95.*vnoise(vec2(i*.9, floor(time*14.)*.37)))*(.28 + .95*beat)*(1.15 - c*.5)*(1. + hot*.35); if (y > h) discard;
      vec3 k = mix(vec3(.25,.55,1.), vec3(1.,.32,.75), clamp(y/95., 0., 1.)); k = mix(k, vec3(1.,.62,.2), hot*.7); gl_FragColor = vec4(k*.6, .25); }`)
  eq.position.set(0, GROUND + 5.5, 0)
  // 掃動的舞台燈
  const beams = quad(24, 9, -10, { time, beat, hot }, 'uniform float time, beat, hot;', `
    void main(){ vec2 q = floor(p); float y = 180. - q.y; vec3 sum = vec3(0.);
      for (int k = 0; k < 6; k++){ float f = float(k); float ox = (f - 2.5)*68.; float a = sin(time*(.55 + f*.07) + f*1.9)*.55; float d = abs(q.x - ox - y*a)/(5. + y*.10); float v = max(0., 1. - d)*(1. - y/400.)*(.30 + .5*beat*mod(f + floor(time*.5), 2.));
        vec3 c = mod(f, 3.) < .5 ? vec3(.25,.75,1.) : mod(f, 3.) < 1.5 ? vec3(1.,.35,.8) : vec3(.6,.4,1.); sum += mix(c, vec3(1.,.55,.22), hot*.6)*v; }
      vec3 o = floor(sum*7. + bayer(gl_FragCoord.xy) + .5)/7.; gl_FragColor = vec4(o*.62, 0.); }`)
  beams.position.set(0, 0.9, 0)

  let cheer = 0
  let next = 0
  let heat = 0
  return {
    cheer(k) { cheer = Math.min(2, cheer + k) },
    update(sim, t, dt, clock) {
      const { chart } = sim
      const beats = Math.max(0, t) / chart.beat
      const f = beats % 1
      heat += ((chart.bars[sim.bar]?.kind === 'finale' ? 1 : 0) - heat) * (1 - Math.exp(-dt * 2))
      cheer = Math.max(0, cheer - dt)
      time.value = clock
      hot.value = heat
      beat.value = t < 0 ? 0.15 : (1 - f) ** 2
      sky.u.mul.value.set(0.72 + heat * 0.35, 0.72 - heat * 0.15, 0.82 - heat * 0.15)
      mid.u.mul.value.set(0.7 + heat * 0.25, 0.66, 0.8)
      const b = beat.value
      organ.u.mul.value.set(0.82 + b * 0.22 + heat * 0.1, 0.82 + b * 0.14, 0.95 + b * 0.12)
      const s = t < 0 ? 0 : f < 0.18 ? 1 : f < 0.4 ? 2 : 0
      speakers.forEach((set, i) => set.forEach((o, k) => o.show(k === s).at((i ? 1 : -1) * 4.35, GROUND + 0.15 + 1.75)))
      const c = Math.floor(beats * (cheer > 0 || heat > 0.5 ? 4 : 2)) % 4
      crowd.forEach((o, k) => o.show(k === c).at(0, -5 + (cheer > 0 ? 0.12 * (1 - f) : 0)))
      // 重拍時燈光打亮台面與角色
      const strong = Math.floor(beats) % 4 === 0 ? 1.5 : 1
      stage.light(-3.8, GROUND + 1.6, heat > 0.5 ? '#ff8a3a' : '#ff5ac0', 4.4, 0.25 + b * 0.55 * strong)
      stage.light(3.8, GROUND + 1.6, heat > 0.5 ? '#ff5a4a' : '#3fd0ff', 4.4, 0.25 + b * 0.55 * strong)
      stage.light(0, GROUND + 4.5, '#b080ff', 6, 0.2 + b * 0.35)
      next -= dt
      while (next < 0) {
        next += heat > 0.5 ? 0.03 : 0.08
        const x = fx.R(-6, 6)
        if (heat > 0.5 || cheer > 0.5) fx.dot({ x, y: 5.6, vx: fx.R(-0.6, 0.6), vy: fx.R(-2.4, -1.2), sway: 7, life: fx.R(2, 4), size: 3, ramp: fx.pick([['#ff9ac8', '#ff5a9e', '#ff5a9e', '#a8306a'], ['#ffe27a', '#ffc83a', '#ffb02a', '#c8641e'], ['#8fe9ff', '#3fd8ff', '#3a8cff', '#2a3fc4']]), glow: 0 })
        else fx.dot({ x, y: fx.R(-3, 4), vx: fx.R(-0.3, 0.3), vy: fx.R(0.3, 1), sway: 2, life: fx.R(1.5, 3), size: 1.6, ramp: Math.random() < 0.5 ? 'violet' : 'ice', glow: 0.7 })
      }
    }
  }
}
