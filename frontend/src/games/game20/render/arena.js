// 月下古鬥場。遠景與石磚沿用平台爭霸的圖，重新裁切組成平坦的擂台；正式場景到位後替換這個檔案。
import { GLSL } from '@/shared/pixel/stage'
import { RULES } from '../sim.js'
import { sceneArt } from './art.js'
import { U } from './units.js'

export function createArena(kit, stage, fx) {
  const { THREE, scene, ppm } = stage
  const layers = []
  const put = (s, par, x, y) => { layers.push([s, par, x, y]); return s }
  // 背景壓低亮度，角色與特效才跳得出來
  const sky = put(kit.image(sceneArt('sky'), 1000, 620, { z: -50 }), 0.04, 0, 3.2)
  sky.u.mul.value.set(0.74, 0.74, 0.86)
  const mid = put(kit.image(sceneArt('mid'), 1200, 620, { z: -40 }), 0.18, 0, 4.2)
  mid.u.mul.value.set(0.6, 0.62, 0.78)
  const gate = put(kit.image(sceneArt('gate'), 640, 440, { z: -20, normal: true }), 0.62, 0, 1.75)
  gate.u.mul.value.set(0.62, 0.64, 0.78)
  // 斷柱：從傳送門圖裁出石柱，排在後方與左右牆邊
  const ruins = { map: stage.texture(sceneArt('gate')), normal: stage.texture(sceneArt('gate-n')), w: 640, h: 440, anims: { tall: [[456, 10, 56, 260, -28, 250]], mid: [[128, 36, 56, 234, -28, 224]], low: [[56, 110, 56, 160, -28, 150]] } }
  const column = (name, z, par, x, tone, flip = 1) => {
    const s = put(kit.sprite(ruins, { z }).frame(name), par, x, 0.1)
    s.u.mul.value.set(tone, tone, tone * 1.05)
    s.u.flip.value = flip
    return s
  }
  for (const [n, x] of [['tall', -11], ['low', -13.5], ['mid', 10.6], ['tall', 13.8]]) column(n, -19, 0.7, x, 0.65, x < 0 ? 1 : -1)
  const wall = RULES.wall / U + 0.95
  const posts = [-1, 1].map((s) => ({ s: column('mid', 6, 1, s * wall, 1.7, s), x: s * wall, shake: 0 }))

  const floor = { map: stage.texture(sceneArt('island')), normal: stage.texture(sceneArt('island-n')), w: 720, h: 300, anims: { a: [[112, 34, 126, 94, 0, 28]], b: [[246, 34, 230, 94, 0, 28]], c: [[484, 34, 108, 94, 0, 28]] } }
  let at = -17.4
  for (let i = 0; at < 17.4; i += 1) {
    const n = 'abcb'[i % 4]
    put(kit.sprite(floor, { z: 1 }).frame(n), 1, at, 0)
    at += floor.anims[n][0][2] / ppm
  }

  const quad = (w, h, z, uniforms, body) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { time: { value: 0 }, hot: { value: 0 }, cam: { value: 0 }, ...uniforms },
      vertexShader: `varying vec2 p; void main(){ p = position.xy*${ppm.toFixed(1)}; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec2 p; uniform float time, hot, cam; ${GLSL} ${body}`
    }))
    m.frustumCulled = false
    m.renderOrder = z
    scene.add(m)
    return m
  }
  const portal = quad(5.4, 5.4, -21, {}, `void main(){ vec2 q = floor(p)/106.; float r = length(q); if (r > 1.) discard;
    float a = atan(q.y, q.x) + time*.25 + (1. - r)*3.4; vec2 s = vec2(cos(a), sin(a))*r; float n = fbm(s*3.2 + time*.12), m = fbm(s*6. - time*.2 + n*2.);
    float k = ditherStep(n*.75 + m*.5 - r*.12 - .12, 7.);
    vec3 A = mix(vec3(.05,.06,.26), vec3(.22,.03,.12), hot), B = mix(vec3(.08,.17,.50), vec3(.70,.16,.16), hot), C = mix(vec3(.16,.46,.66), vec3(1.,.70,.32), hot);
    gl_FragColor = vec4(k < .5 ? mix(A, B, k*2.) : mix(B, C, k*2. - 1.), 1.); }`)
  // 兩層霧：遠方雲海與擂台後的低霧
  const mist = [[-30, 0.3, 0.2, 0.9, 'vec3(.40,.26,.62)', 0.85], [-10, 0.8, -1.9, 1.7, 'vec3(.24,.17,.46)', 0.9]].map(([z, par, y, sp, tint, al]) => ({
    par, y, m: quad(32, 7, z, {}, `void main(){ vec2 q = floor(p + vec2(cam*${(1 - par).toFixed(2)}, 0.)); q.x += floor(time*${(sp * 9).toFixed(1)}); float h = fbm(vec2(q.x*.012, ${sp.toFixed(1)}*9. + time*.03)) + .35*vnoise(vec2(q.x*.05, time*.1));
      float d = q.y/140. - h*1.15 + .85; if (d > .36) discard; float k = ditherStep(clamp(1. - d*1.5, 0., 1.), 5.); vec3 t = ${tint}; vec3 c = mix(t*1.2 + .05, t*.5, k); c = mix(c, vec3(c.r*1.3, c.g*.75, c.b*.7), hot); gl_FragColor = vec4(c, 1.)*${al.toFixed(2)}; }`)
  }))
  // 地板下方的陰影，鏡頭拉遠時不會露空
  const pit = quad(44, 5, 0, {}, 'void main(){ float d = (100. - p.y)/90.; float k = ditherStep(clamp(d, 0., 1.), 5.); gl_FragColor = vec4(mix(vec3(.13,.09,.30), vec3(.04,.02,.12), k), 1.); }')
  pit.position.set(0, -3.9, 0)
  const flame = (x, y) => {
    const m = quad(1.2, 1.7, 7, {}, `void main(){ vec2 q = floor(p); q.y += 30.; float u = q.y/52.; float n = vnoise(vec2(q.x*.13 + ${x.toFixed(1)}, q.y*.09 - time*7.)) - .5; float w = 9.*(1. - u)*smoothstep(0., .16, u) + 1.; float d = abs(q.x + n*10.*u)/max(w*(1. + n*.8), .5);
      if (d > 1. || u < 0. || u > .75 + n) discard; vec3 c = d < .35 && u < .45 ? vec3(1.,.97,.78) : d < .65 ? vec3(1.,.78,.32) : vec3(1.,.42,.14); gl_FragColor = vec4(c, .85); }`)
    m.position.set(x, y, 0)
    return { m, x, y }
  }
  const fires = posts.map((p) => flame(p.x, 6.2))
  const quads = [portal, pit, ...mist.map((c) => c.m), ...fires.map((t) => t.m)]

  stage.onCamera = (x, y) => {
    for (const [s, par, ox, oy] of layers) s.at(par === 1 ? ox : stage.snap(x * (1 - par) + ox), par === 1 ? oy : stage.snap((y - 2.6) * (1 - par) + oy))
    portal.position.set(stage.snap(x * 0.38), stage.snap((y - 2.6) * 0.38 + 1.75 - 0.02), 0)
    for (const c of mist) { c.m.position.set(stage.snap(x), stage.snap((y - 2.6) * (1 - c.par) + c.y), 0); c.m.material.uniforms.cam.value = Math.floor(x * ppm) }
    for (const p of posts) if (p.shake > 0) p.s.at(p.x + stage.snap(Math.sin(p.shake * 90) * p.shake * 0.25), 0.1)
  }
  let hot = 0
  let next = 0
  let cheer = 0
  return {
    cheer(k) { cheer = Math.min(2, cheer + k) },
    wall(side) { posts[side > 0 ? 1 : 0].shake = 0.45 },
    update(sim, dt, time) {
      const tense = sim.sudden || (sim.phase === 'fight' && sim.left <= 10)
      hot += ((tense ? 1 : 0) - hot) * (1 - Math.exp(-dt * 1.5))
      cheer = Math.max(0, cheer - dt)
      for (const p of posts) p.shake = Math.max(0, p.shake - dt)
      for (const m of quads) { m.material.uniforms.time.value = time; m.material.uniforms.hot.value = hot }
      stage.uniforms.ambient.value.setRGB(1 + hot * 0.1, 1 - hot * 0.08, 1 - hot * 0.12)
      for (const t of fires) stage.light(t.x, t.y - 0.6, '#ff9a4a', 5, 0.5 + Math.sin(time * 11 + t.x) * 0.06)
      stage.light(0, 3, hot > 0.5 ? '#ff6a4a' : '#3fd0ff', 6, 0.16 + cheer * 0.22)
      next -= dt
      while (next < 0) {
        next += 0.09
        const ember = Math.random() < 0.35 + hot * 0.5
        fx.dot({ x: stage.cam.x + fx.R(-9, 9), y: fx.R(0, 6), vx: fx.R(-0.4, 0.4), vy: fx.R(0.3, 1.2) * (1 + hot * 2), sway: 2, life: fx.R(1.5, 3), size: 1.6, ramp: ember ? 'fire' : 'ice', glow: 0.7 })
      }
      for (const t of fires) if (Math.random() < dt * 9) fx.dot({ x: t.x + fx.R(-0.15, 0.15), y: t.y, vx: fx.R(-0.4, 0.4), vy: fx.R(1, 2.4), sway: 5, life: fx.R(0.4, 0.9), size: 1.5, ramp: 'fire', glow: 0.6 })
    }
  }
}
