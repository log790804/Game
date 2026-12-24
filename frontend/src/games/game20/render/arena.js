// 月下古鬥場：夜空、環形看台、觀眾、石柱與石板擂台，分層捲動。
import { isTouch } from '@/shared/touch/device'
import { GLSL } from '@/shared/pixel/stage'
import { RULES } from '../sim.js'
import { art } from './art.js'
import crowdData from './crowd.json'
import { U } from './units.js'

export function createArena(kit, stage, fx) {
  const { THREE, scene, ppm } = stage
  const layers = []
  const put = (s, par, x, y) => { layers.push([s, par, x, y]); return s }
  // 鏡頭拉到最遠時高過天空圖，所以略微放大
  put(kit.image(art('sky'), 1000, 500, { z: -50 }), 0.04, 0, 3.4).u.scale.value.set(1.15, 1.15)
  const far = put(kit.image(art('far'), 1100, 420, { z: -40 }), 0.22, 0, 4.1)
  far.u.mul.value.set(0.78, 0.78, 0.86)
  put(kit.image(art('stand'), 1000, 300, { z: -20, normal: true }), 0.72, 0, 3.45)
  put(kit.image(art('floor'), 1000, 110, { z: 1, normal: true }), 1, 0, -0.75)
  const wall = RULES.wall / U + 0.95
  const posts = [-1, 1].map((s) => ({ s: put(kit.image(art('pillar'), 90, 260, { z: 6, normal: true }), 1, s * wall, 3), x: s * wall, shake: 0 }))

  // 觀眾：平時輕輕搖晃，精彩時舉手跳起來
  const crowdSheet = { ...crowdData, map: stage.texture(art('crowd')), normal: null }
  const crowd = Array.from({ length: 46 }, (_, i) => {
    const back = i % 2
    const s = kit.sprite(crowdSheet, { z: back ? -24 : -22 })
    s.u.mul.value.set(...(back ? [0.8, 0.62, 0.9] : [0.5, 0.36, 0.6]))
    return { s, name: `c${1 + ((i * 7) % 4)}`, x: (i - 22.5) * 0.52, y: back ? 1.3 : 0.75, beat: 5 + ((i * 37) % 10) * 0.35, off: i * 1.7 }
  })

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
  // 手機鏡頭會看到擂台下方：補一面往下變暗的石磚牆，按鍵就放在這裡
  if (isTouch) quad(32, 8, 0, {}, `void main(){ vec2 q = floor(p); float row = floor(q.y/20.); vec2 b = vec2(mod(q.x + mod(row, 2.)*24., 48.), mod(q.y, 20.)); float n = hash(vec2(floor((q.x + mod(row, 2.)*24.)/48.), row));
    float deep = clamp((160. - q.y)/150., 0., 1.); vec3 c = mix(vec3(.17,.14,.42), vec3(.07,.05,.17), ditherStep(deep, 8.))*(.8 + n*.4); if (b.x < 2. || b.y < 2.) c *= .45; else if (b.y > 17.) c *= 1.3; gl_FragColor = vec4(c, 1.); }`).position.set(0, -5.5, 0)
  // 看台前後的薄霧
  const mist = [[-30, 0.4, -0.6, 0.9, 'vec3(.34,.22,.60)', 0.9]].map(([z, par, y, sp, tint, al]) => ({
    par, y, m: quad(32, 7, z, {}, `void main(){ vec2 q = floor(p + vec2(cam*${(1 - par).toFixed(2)}, 0.)); q.x += floor(time*${(sp * 9).toFixed(1)}); float h = fbm(vec2(q.x*.012, ${sp.toFixed(1)}*9. + time*.03)) + .35*vnoise(vec2(q.x*.05, time*.1));
      float d = q.y/140. - h*1.15 + .85; if (d > .36) discard; float k = ditherStep(clamp(1. - d*1.5, 0., 1.), 5.); vec3 t = ${tint}; vec3 c = mix(t*1.2 + .05, t*.5, k); c = mix(c, vec3(c.r*1.3, c.g*.75, c.b*.7), hot); gl_FragColor = vec4(c, 1.)*${al.toFixed(2)}; }`)
  }))
  // 地板下方的陰影，鏡頭拉遠時不會露空
  const pit = quad(44, 5, 0, {}, 'void main(){ float d = (100. - p.y)/90.; float k = ditherStep(clamp(d, 0., 1.), 5.); gl_FragColor = vec4(mix(vec3(.13,.09,.30), vec3(.04,.02,.12), k), 1.); }')
  pit.position.set(0, -3.9, 0)
  const flame = (x, y) => {
    const m = quad(1.2, 1.7, -19, {}, `void main(){ vec2 q = floor(p); q.y += 30.; float u = q.y/52.; float n = vnoise(vec2(q.x*.13 + ${x.toFixed(1)}, q.y*.09 - time*7.)) - .5; float w = 9.*(1. - u)*smoothstep(0., .16, u) + 1.; float d = abs(q.x + n*10.*u)/max(w*(1. + n*.8), .5);
      if (d > 1. || u < 0. || u > .75 + n) discard; vec3 c = d < .35 && u < .45 ? vec3(1.,.97,.78) : d < .65 ? vec3(1.,.78,.32) : vec3(1.,.42,.14); gl_FragColor = vec4(c, .85); }`)
    m.position.set(x, y, 0)
    return { m, x, y }
  }
  // 看台上的四座火盆，位置對應圖中的盆口
  const fires = [[-12.1, 3], [-3.5, 2.2], [3.5, 2.2], [12.1, 3]].map(([x, y]) => flame(x, y))
  const quads = [pit, ...mist.map((c) => c.m), ...fires.map((t) => t.m)]

  stage.onCamera = (x, y) => {
    for (const [s, par, ox, oy] of layers) s.at(par === 1 ? ox : stage.snap(x * (1 - par) + ox), par === 1 ? oy : stage.snap((y - 2.6) * (1 - par) * (par > 0.5 ? 0.4 : 1) + oy))
    const dx = x * 0.28
    const dy = (y - 2.6) * 0.28 * 0.4
    for (const t of fires) { t.m.position.set(stage.snap(t.x + dx), stage.snap(t.y + dy), 0) }
    for (const q of crowd) q.s.at(stage.snap(q.x + dx + (q.lean ?? 0)), stage.snap(q.y + dy + (q.up ?? 0)))
    for (const c of mist) { c.m.position.set(stage.snap(x), stage.snap((y - 2.6) * (1 - c.par) + c.y), 0); c.m.material.uniforms.cam.value = Math.floor(x * ppm) }
    for (const p of posts) if (p.shake > 0) p.s.at(p.x + stage.snap(Math.sin(p.shake * 90) * p.shake * 0.25), 3)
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
      const wild = Math.min(1, cheer)
      crowd.forEach((q) => {
        const w = Math.sin(time * q.beat * (1 + wild) + q.off)
        q.up = Math.max(0, w) * (0.04 + wild * 0.22)
        q.lean = Math.sin(time * q.beat * 0.4 + q.off * 2) * 0.06
        // 大招或擊倒時全場一起舉手，平時零星幾個人舉手
        q.s.frame(q.name, wild > 0.7 || (wild > 0.15 && w > 0.2) || w > 0.985 ? 1 : 0)
      })
      const sway = stage.cam.x * 0.28
      for (const t of fires) if (Math.abs(t.x) < 5) stage.light(t.x + sway, t.y, '#ff9a4a', 4, 0.5 + Math.sin(time * 11 + t.x) * 0.06)
      for (const p of posts) stage.light(p.x, 5.6, hot > 0.5 ? '#ff6a4a' : '#3fd0ff', 3.4, 0.4 + cheer * 0.2)
      next -= dt
      while (next < 0) {
        next += 0.09
        const ember = Math.random() < 0.35 + hot * 0.5
        fx.dot({ x: stage.cam.x + fx.R(-9, 9), y: fx.R(0, 6), vx: fx.R(-0.4, 0.4), vy: fx.R(0.3, 1.2) * (1 + hot * 2), sway: 2, life: fx.R(1.5, 3), size: 1.6, ramp: ember ? 'fire' : 'ice', glow: 0.7 })
      }
      for (const t of fires) if (Math.random() < dt * 9) fx.dot({ x: t.x + sway + fx.R(-0.15, 0.15), y: t.y, vx: fx.R(-0.4, 0.4), vy: fx.R(1, 2.4), sway: 5, life: fx.R(0.4, 0.9), size: 1.5, ramp: 'fire', glow: 0.6 })
    }
  }
}
