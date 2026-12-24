// 場景：月夜浮空遺跡。遠山、傳送門、主島與三座移動平台，分層捲動。
import { isTouch } from '@/shared/touch/device'
import { GLSL } from '@/shared/pixel/stage'
import { assetUrl } from '@/utils/assetUrl'

const art = (n) => assetUrl(`/assets/G19/pixel/${n}.png`)

export function createWorld(kit, stage, fx) {
  const { THREE, scene, ppm } = stage
  const layers = []
  const sky = kit.image(art('sky'), 1000, 620, { z: -50 })
  const mid = kit.image(art('mid'), 1200, 620, { z: -40 })
  const gate = kit.image(art('gate'), 640, 440, { z: -20, normal: true })
  layers.push([sky, 0.04, isTouch ? 0 : -0.9, -0.9], [mid, 0.16, 0, 2.4], [gate, 0.72, 0, 1.75])
  gate.u.mul.value.set(0.92, 0.92, 1.02)

  const shaderQuad = (w, h, z, uniforms, body) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { time: { value: 0 }, hot: { value: 0 }, cam: { value: new THREE.Vector2() }, ...uniforms },
      vertexShader: 'varying vec2 p, v; void main(){ p = position.xy*' + ppm.toFixed(1) + '; v = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 p, v; uniform float time, hot; uniform vec2 cam; ${GLSL} ${body}`
    }))
    m.frustumCulled = false
    m.renderOrder = z
    scene.add(m)
    return m
  }
  // 傳送門裡旋轉的星雲
  const portal = shaderQuad(5.4, 5.4, -21, { hue: { value: 0 } }, `uniform float hue; void main(){ vec2 q = floor(p)/106.; float r = length(q); if (r > 1.) discard;
    float a = atan(q.y, q.x) + time*.25 + (1. - r)*3.4; vec2 s = vec2(cos(a), sin(a))*r; float n = fbm(s*3.2 + time*.12) ; float m = fbm(s*6. - time*.2 + n*2.);
    float k = ditherStep(n*.75 + m*.55 - r*.12 - .08 + smoothstep(.35, 0., r)*.35, 7.);
    vec3 A = mix(vec3(.05,.06,.26), vec3(.22,.03,.12), hot), B = mix(vec3(.10,.30,.78), vec3(.80,.20,.16), hot), C = mix(vec3(.30,.90,.95), vec3(1.,.78,.35), hot);
    vec3 c = k < .5 ? mix(A, B, k*2.) : mix(B, C, k*2. - 1.); c += step(.985, hash(floor(p/2.) + floor(time*3.)*.01))*.6*(1. - r); c = mix(c, hue > 0. ? c.bgr*vec3(1.,.85,.9) : c.rbg, abs(hue)); gl_FragColor = vec4(c, 1.); }`)
  // 遠方雲海，三層不同速度
  const clouds = [[-45, 0.1, -1.2, 0.5, [0.86, 0.55, 0.78], 0.6], [-30, 0.3, -3.4, 0.9, [0.62, 0.40, 0.80], 0.8], [-10, 0.86, -5.4, 1.7, [0.36, 0.26, 0.62], 1]].map(([z, par, y, sp, c, al]) => {
    const m = shaderQuad(30, 7, z, { tint: { value: new THREE.Vector3(...c) }, sp: { value: sp }, par: { value: par }, al: { value: al } }, '')
    m.material.fragmentShader = m.material.fragmentShader.replace('uniform vec2 cam;', 'uniform vec2 cam; uniform vec3 tint; uniform float sp, par, al;') + `
      void main(){ vec2 q = floor(p + vec2(cam.x*(1. - par), 0.)); q.x += floor(time*sp*9.); float h = fbm(vec2(q.x*.012, sp*9. + time*.03)) + .35*vnoise(vec2(q.x*.05, time*.1 + sp));
        float d = q.y/140. - h*1.15 + .85; if (d > .36) discard; float k = ditherStep(clamp(1. - d*1.5, 0., 1.), 5.);
        vec3 c = mix(tint*1.28 + .08, tint*.55, k); c = mix(c, vec3(c.r*1.25, c.g*.75, c.b*.7), hot); float a = al*(d > .30 ? step(bayer(gl_FragCoord.xy), .0) : 1.); gl_FragColor = vec4(c*a, a); }`
    return { m, par, y }
  })

  const island = kit.image(art('island'), 720, 300, { z: 0, normal: true })
  const plats = [kit.image(art('platA'), 190, 110, { z: 1, normal: true }), kit.image(art('platA'), 190, 110, { z: 1, normal: true }), kit.image(art('platB'), 206, 120, { z: 1, normal: true })]
  plats[1].u.flip.value = -1

  // 火把：島上兩座
  const torches = [-3, 3].map((x) => {
    const m = shaderQuad(1.2, 1.7, 0.5, { seed: { value: x } }, '')
    m.material.fragmentShader = m.material.fragmentShader.replace('uniform vec2 cam;', 'uniform vec2 cam; uniform float seed;') + `
      void main(){ vec2 q = floor(p); q.y += 30.; float u = q.y/52.; float n = vnoise(vec2(q.x*.13 + seed, q.y*.09 - time*7.)) - .5; float w = 9.*(1. - u)*smoothstep(0., .16, u) + 1.; float d = abs(q.x + n*10.*u)/max(w*(1. + n*.8), .5);
        if (d > 1. || u < 0. || u > .75 + n) discard; vec3 c = d < .35 && u < .45 ? vec3(1.,.97,.78) : d < .65 ? vec3(1.,.78,.32) : vec3(1.,.42,.14); gl_FragColor = vec4(c, .85); }`
    m.position.set(x, 2.5, 0)
    return { m, x }
  })

  // 三種戰場的天色：天空、遠山、環境光、傳送門
  const MOOD = [
    { sky: [1, 1, 1], mid: [1, 1, 1], air: [1, 1, 1], gate: 0 },
    { sky: [1.5, 0.92, 0.72], mid: [1.35, 0.86, 0.74], air: [1.08, 0.97, 0.92], gate: 0.9 },
    { sky: [0.5, 1.12, 1.02], mid: [0.6, 1.08, 1.0], air: [0.92, 1.03, 1.02], gate: -0.7 }
  ]
  let hot = 0
  let next = 0
  let cheer = 0
  stage.onCamera = (x, y) => {
    for (const [s, par, ox, oy] of layers) s.at(stage.snap(x * (1 - par) + ox), stage.snap(y * (1 - par) + oy))
    const [, par] = layers[2]
    portal.position.set(stage.snap(x * (1 - par)), stage.snap(y * (1 - par) + 1.75 - 0.02), 0)
    for (const c of clouds) {
      c.m.position.set(stage.snap(x), stage.snap(y * (1 - c.par) + c.y), 0)
      c.m.material.uniforms.cam.value.set(-stage.snap(x) * ppm * 0 + x * ppm * 0, 0)
      c.m.material.uniforms.cam.value.x = Math.floor(x * ppm)
    }
  }
  const quads = [portal, ...clouds.map((c) => c.m), ...torches.map((t) => t.m)]
  return {
    cheer(k) { cheer = Math.min(2, cheer + k) },
    update(sim, dt, time, alpha) {
      hot += ((sim.frenzy ? 1 : 0) - hot) * (1 - Math.exp(-dt * 1.2))
      cheer = Math.max(0, cheer - dt)
      for (const m of quads) { m.material.uniforms.time.value = time; m.material.uniforms.hot.value = hot }
      const M = MOOD[sim.arena] ?? MOOD[0]
      stage.uniforms.ambient.value.setRGB((1 + hot * 0.12) * M.air[0], (1 - hot * 0.1) * M.air[1], (1 - hot * 0.14) * M.air[2])
      sky.u.mul.value.set((1 + hot * 0.3) * M.sky[0], (1 - hot * 0.3) * M.sky[1], (1 - hot * 0.35) * M.sky[2])
      mid.u.mul.value.set((1 + hot * 0.2) * M.mid[0], (1 - hot * 0.25) * M.mid[1], (1 - hot * 0.25) * M.mid[2])
      portal.material.uniforms.hue.value = M.gate
      island.at(0, -2.2 - 0.0)
      plats.forEach((s, i) => { const p = sim.platforms[i + 1]; s.at(p.x - p.dx * (1 - alpha), p.y - p.dy * (1 - alpha) - (i === 2 ? 0.6 : 0.55)) })
      const f = 0.55 + Math.sin(time * 11) * 0.06 + Math.sin(time * 17.3) * 0.05
      for (const t of torches) stage.light(t.x, 2.3, '#ff9a4a', 3.6, f)
      stage.light(0, 3, hot > 0.5 ? '#ff6a4a' : '#3fd0ff', 7, 0.28 + cheer * 0.2 + Math.sin(time * 1.4) * 0.05)
      // 飄浮的光點、餘燼與落葉
      next -= dt
      while (next < 0) {
        next += 0.07
        const x = stage.cam.x + fx.R(-12, 12)
        const y = stage.cam.y + fx.R(-5, 6)
        const k = Math.random()
        if (k < 0.5 + hot * 0.4) fx.dot({ x, y, vx: fx.R(-0.4, 0.4), vy: fx.R(0.3, 1.2) * (1 + hot * 2), sway: 2, life: fx.R(1.5, 3.5), size: 1.6, ramp: hot > 0.4 || k < 0.2 ? 'fire' : 'ice', glow: 0.7 })
        else fx.dot({ x, y: stage.cam.y + 6, vx: fx.R(-1.6, -0.5), vy: fx.R(-1.2, -0.6), sway: 4, life: 4, size: 2, ramp: ['#ffc8e0', '#ff9ac8', '#e070b0', '#a04a90'], glow: 0 })
      }
      for (const t of torches) if (Math.random() < dt * 9) fx.dot({ x: t.x + fx.R(-0.15, 0.15), y: 2.5, vx: fx.R(-0.4, 0.4), vy: fx.R(1, 2.4), sway: 5, life: fx.R(0.4, 0.9), size: 1.5, ramp: 'fire', glow: 0.6 })
    }
  }
}
