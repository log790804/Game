// 場景：沉沒古城。水色漸層、遠城、石像與沉船、沙地、海葵叢，加上光束與水波光紋。
import { GLSL } from '@/shared/pixel/stage'
import { isTouch } from '@/shared/touch/device'
import { REEFS, RULES } from '../sim'
import { art } from './art'

// 讓圖片依高度左右搖擺（底部固定）
export function sway(s, amount, speed, phase) {
  const u = s.mesh.material.uniforms
  u.swayT = { value: 0 }
  u.swayA = { value: amount }
  const m = s.mesh.material
  m.fragmentShader = m.fragmentShader
    .replace('uniform float alpha, flip, lit;', 'uniform float alpha, flip, lit, swayT, swayA;')
    .replace('void main(){', `void main(){ vec2 vv = v; float up = v.y; vv.x += floor(sin(swayT*${speed.toFixed(2)} + ${phase.toFixed(2)} + up*3.2)*up*up*swayA + .5)/SWAYW; if (vv.x < 0. || vv.x > 1.) discard;`)
    .replaceAll('texture2D(map, v)', 'texture2D(map, vv)').replaceAll('texture2D(nmap, v)', 'texture2D(nmap, vv)')
    .replace('SWAYW', u.atlas.value.x.toFixed(1))
  return u.swayT
}

export function createWorld(kit, stage, fx) {
  const { THREE, scene, ppm } = stage
  // [圖, 視差, 高度, 水平位移]；每層左右各接一塊鏡像，走到牆邊也看不到斷面
  const layers = []
  const ruins = []
  for (const ox of [0, -26, 26]) for (const [name, h, z, par, oy] of [['far', 520, -50, 0.25, 1.1], ['ruin', 460, -30, 0.7, -2.2], ['floor', 110, 0, 1, -7.85]]) {
    const s = kit.image(art(name), 1040, h, { z, normal: name !== 'far' })
    if (ox) s.u.flip.value = -1
    layers.push([s, par, oy, ox])
    if (name === 'ruin') ruins.push(s)
  }
  const quads = []
  const quad = (w, h, z, body, add) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: add ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor,
      uniforms: { time: { value: 0 }, hot: { value: 0 }, cam: { value: new THREE.Vector2() } },
      vertexShader: `varying vec2 p; void main(){ p = position.xy*${ppm.toFixed(1)}; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec2 p; uniform float time, hot; uniform vec2 cam; ${GLSL} ${body}`
    }))
    m.frustumCulled = false
    m.renderOrder = z
    scene.add(m)
    quads.push(m)
    return m
  }
  // 水色：上亮下暗；狂熱時間轉成暖紫色
  const water = quad(34, 18, -60, `void main(){ vec2 q = floor(p) + floor(cam*40.); float h = (q.y + 290.)/620. + (vnoise(vec2(q.x*.006 + time*.05, q.y*.012)) - .5)*.16; h = ditherStep(h, 14.);
    vec3 a = mix(vec3(.055,.07,.23), vec3(.13,.04,.20), hot), b = mix(vec3(.10,.23,.48), vec3(.36,.11,.38), hot), c = mix(vec3(.22,.55,.72), vec3(.86,.40,.46), hot);
    float wave = 286. + sin(q.x*.045 + time*1.6)*5. + sin(q.x*.11 - time*2.3)*3.; if (q.y > wave) { gl_FragColor = vec4(q.y < wave + 3. ? vec3(.92,1.,1.) : mix(c, vec3(.75,.96,1.), step(.5, fract(q.y*.06 + sin(q.x*.02 + time)*.4))*.5 + .2), 1.); return; }
    gl_FragColor = vec4(h < .55 ? mix(a, b, h/.55) : mix(b, c, (h - .55)/.45), 1.); }`)
  // 由水面斜射下來的光束
  const rays = quad(34, 18, -20, `void main(){ vec2 q = floor(p) + floor(vec2(cam.x*12., cam.y*40.)); float x = q.x + q.y*.42; float n = vnoise(vec2(x*.018 + time*.10, time*.16))*.65 + vnoise(vec2(x*.05 - time*.14, 4.))*.5;
    float k = smoothstep(.60, .98, n)*smoothstep(-300., 290., q.y); k = ditherStep(k*.42, 9.); if (k <= 0.) discard; gl_FragColor = vec4(mix(vec3(.45,.85,1.), vec3(1.,.62,.55), hot)*k*.75, 0.); }`, true)
  // 沙地上的水波光紋
  const caustic = quad(40, 1.5, 1, `void main(){ vec2 q = floor(p)*vec2(1., 2.6); float a = abs(vnoise(q*.045 + time*.35) - .5), b = abs(vnoise(q*.06 - time*.28 + 9.) - .5); float k = smoothstep(.09, .0, min(a, b))*smoothstep(30., 12., abs(p.y)); if (k < .35) discard; gl_FragColor = vec4(vec3(.30,.42,.50)*k*.55, 0.); }`, true)

  // 手機的鏡頭會照到牆外：壓暗，看得出游不過去
  if (isTouch) for (const s of [-1, 1]) {
    quad(16, 24, 28, `void main(){ vec2 q = floor(p); float x = (q.x*${s}. + 320.) - sin(q.y*.05 + time*.8)*5.; if (x < 6.) discard; float a = x < 9. ? .85 : .62; gl_FragColor = vec4(vec3(.05,.07,.20)*a, a); }`).position.set(s * (RULES.w / 2 + 0.6 + 8), 0, 0)
  }

  const swayers = []
  const plant = (name, w, h, x, y, z, amount, flip = 1, dark = 1) => {
    const s = kit.image(art(name), w, h, { z, normal: true })
    s.u.flip.value = flip
    s.u.mul.value.setScalar(dark)
    s.at(x, y)
    swayers.push(sway(s, amount, 1.5, x))
    return s
  }
  for (const [x, f] of [[-16.6, 1], [-12.6, -1], [-6.2, -1], [-0.8, 1], [4.5, 1], [7.4, -1], [13.4, 1], [16.9, -1]]) plant('kelpA', 70, 190, x, -5.1, -5, 7, f, 0.72)
  for (const [x, f] of [[-15.4, 1], [-7.7, 1], [-3.7, -1], [2.9, 1], [8.2, -1], [14.9, 1]]) plant('kelpB', 60, 120, x, -5.9, -4, 5, f, 0.85)
  const reefs = REEFS.map((r, i) => [plant('reef', 184, 120, r.x, -6.15, 5, 5, i ? -1 : 1, 0.74), plant('reefF', 170, 60, r.x, -6.9, 27, 3, i ? -1 : 1, 0.86)])
  // 前景：貼近鏡頭的暗色海草
  for (const [x, f] of [[-18.2, -1], [18.2, 1]]) plant('kelpA', 70, 190, x, -6.5, 50, 9, f, 0.32)

  let hot = 0
  let next = 0
  let vent = 1
  stage.onCamera = (x, y) => {
    for (const [s, par, oy, ox = 0] of layers) s.at(stage.snap(x * (1 - par) + ox), stage.snap(y * (1 - par) + oy))
    water.position.set(x, y, 0)
    rays.position.set(x, y, 0)
    caustic.position.set(0, -7.2, 0)
    for (const m of [water, rays]) m.material.uniforms.cam.value.set(x, y)
  }
  return {
    sting(i) { reefs[i]?.forEach((s) => s.flash('#ffe0f4', 0.7)); reefs[i] && (reefs[i].t = 0.12) },
    update(sim, dt, time) {
      hot += ((sim.frenzy ? 1 : 0) - hot) * (1 - Math.exp(-dt * 1.3))
      for (const m of quads) { m.material.uniforms.time.value = time; m.material.uniforms.hot.value = hot }
      for (const t of swayers) t.value = time
      for (const r of reefs) if (r.t > 0) { r.t -= dt; if (r.t <= 0) r.forEach((s) => s.flash('#ffffff', 0)) }
      for (const r of ruins) r.u.mul.value.set(1 + hot * 0.25, 1 - hot * 0.2, 1 - hot * 0.08)
      stage.uniforms.ambient.value.setRGB(1 + hot * 0.06, 1 - hot * 0.05, 1)
      stage.light(0, -3.6, hot > 0.5 ? '#ff7a9a' : '#4fe8ff', 4, 0.3 + Math.sin(time * 1.3) * 0.1)
      next -= dt
      while (next < 0) {
        next += 0.06
        fx.dot({ x: fx.R(-18, 18), y: fx.R(-7, 7), vx: fx.R(-0.3, 0.3), vy: fx.R(-0.15, 0.35), sway: 1, life: fx.R(2, 4), size: 1.5, ramp: hot > 0.5 ? 'fire' : ['#bff4ff', '#7fc8e8', '#4f8ac8', '#3a5a9a'], glow: 0.6 })
      }
      // 海底不時冒出一串氣泡
      vent -= dt
      if (vent < 0) {
        vent = fx.R(0.7, 1.8)
        const x = fx.pick([-15, -8, -3.1, 0.4, 5.9, 12, 16])
        for (let i = 0; i < 6; i += 1) bubbles(fx, x, -6.9, 1)
      }
    }
  }
}

export const FOAM = ['#ffffff', '#c8f8ff', '#8fdcff', '#5a9ae0']
export function bubbles(fx, x, y, n, power = 1, dx = 0, dy = 0) {
  for (let i = 0; i < n; i += 1) fx.dot({ x: x + fx.R(-0.2, 0.2) * power, y: y + fx.R(-0.2, 0.2) * power, vx: dx + fx.R(-1.2, 1.2) * power, vy: dy + fx.R(0.2, 1.6) * power, g: -3, drag: 2, sway: 5, life: fx.R(0.4, 1.1), size: fx.pick([2, 2, 3, 4]), ramp: FOAM, glow: 0.35 })
}
