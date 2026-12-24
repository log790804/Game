// 場地：背景、可被炸開的地形、水面、地面道具與飄落物。座標換算也放在這裡。
import { GLSL } from '@/shared/pixel/stage'
import { assetUrl } from '@/utils/assetUrl'
import { COL, H, W } from './sim'

export const K = 1 / 72 // 1 個模擬單位等於幾公尺；整個場地剛好是 889 x 500 像素
export const wx = (x) => (x - W / 2) * K
export const wy = (y) => (H - y) * K
export const art = (n) => assetUrl(`/assets/G12/pixel/${n}.png`)

const COLS = W / COL + 1
const SOIL_W = 904
const LOOK = [
  { rim: [0.62, 0.5, 0.78], crust: [0.09, 0.05, 0.16], cloud: [[0.86, 0.55, 0.78], [0.42, 0.3, 0.68]], liquid: [[0.8, 0.97, 1], [0.24, 0.62, 0.92], [0.1, 0.24, 0.62], [0.06, 0.1, 0.36]], lava: 0, debris: [0.72, 0.58, 0.95], glow: '#4fb8ff', ramp: ['#ffffff', '#a8ecff', '#4a9cf0', '#2a4ab0'], soil: ['#a88cc8', '#7a5a9a', '#4a3670', '#2b2246'] },
  { rim: [0.8, 0.94, 1], crust: [0.08, 0.12, 0.36], tone: [0.95, 0.62, 0.66], shade: 0.95, back: 0.68, cloud: [[0.55, 0.78, 0.95], [0.3, 0.42, 0.82]], liquid: [[0.92, 1, 1], [0.4, 0.86, 0.98], [0.12, 0.42, 0.8], [0.06, 0.16, 0.48]], lava: 0, debris: [0.7, 0.88, 1.15], glow: '#6fe0ff', ramp: ['#ffffff', '#c8f8ff', '#5ac0f8', '#2a5ac0'], soil: ['#e4f2ff', '#8fc0f0', '#4a78c0', '#223468'] },
  { rim: [0.95, 0.5, 0.36], crust: [0.12, 0.03, 0.12], cloud: [[0.86, 0.36, 0.4], [0.42, 0.16, 0.38]], liquid: [[1, 0.97, 0.7], [1, 0.72, 0.22], [0.96, 0.32, 0.12], [0.55, 0.08, 0.2]], lava: 1, debris: [0.85, 0.5, 0.5], glow: '#ff7a2a', ramp: 'fire', soil: ['#d08a6a', '#8a3f52', '#5a2a48', '#2e1634'] }
]
// 道具：圖、寬、高、模型中心高度（公尺）、模擬座標 x、是否翻面
const PROPS = [
  [['tree', 170, 170, 1.9, 120], ['tree', 170, 170, 1.9, 1480, 1], ['lamp', 50, 90, 0.95, 505], ['lamp', 50, 90, 0.95, 1095], ['ruin', 150, 150, 1.7, 800]],
  [['pine', 110, 160, 1.8, 215], ['pine', 110, 160, 1.8, 1385, 1], ['totem', 80, 140, 1.55, 105], ['totem', 80, 140, 1.55, 1495, 1], ['icicle', 130, 130, 1.4, 585], ['icicle', 130, 130, 1.4, 1015, 1]],
  [['spire', 130, 160, 1.8, 105], ['spire', 130, 160, 1.8, 1495, 1], ['bones', 150, 120, 1.15, 520], ['bones', 150, 120, 1.15, 1080, 1], ['brazier', 80, 90, 0.95, 655], ['brazier', 80, 90, 0.95, 945]]
]
const LIGHTS = 'uniform vec4 lightPos[8]; uniform vec3 lightCol[8]; uniform vec3 ambient;'

export function createArena(kit, stage, fx) {
  const { THREE, scene, ppm } = stage
  const vec = (a) => new THREE.Vector3(...a)
  const quad = (w, h, z, uniforms, body) => {
    const u = { time: { value: 0 }, mul: { value: 1 }, ...uniforms }
    const kinds = Object.entries(u).map(([k, { value: v }]) => `uniform ${v?.isTexture ? 'sampler2D' : v?.isVector3 ? 'vec3' : v?.isVector2 ? 'vec2' : 'float'} ${k};`).join('')
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { ...u, ...stage.uniforms },
      vertexShader: 'varying vec2 w; void main(){ vec4 q = modelMatrix*vec4(position,1.); w = q.xy; gl_Position = projectionMatrix*viewMatrix*q; }',
      fragmentShader: `varying vec2 w; ${kinds} ${LIGHTS} ${GLSL} ${body}`
    }))
    m.frustumCulled = false
    m.renderOrder = z
    scene.add(m)
    return m
  }
  const u = (m) => m.material.uniforms

  const sets = LOOK.map((_, i) => ({
    sky: kit.image(art(`sky${i}`), 1000, 600, { z: -50 }).show(false),
    mid: kit.image(art(`mid${i}`), 1000, 600, { z: -30 }).show(false),
    tex: ['soil', 'top'].flatMap((n) => [stage.texture(art(`${n}${i}`)), stage.texture(art(`${n}${i}-n`))]),
    props: PROPS[i].map(([n, w, h, cz, x, flip]) => {
      const s = kit.image(art(n), w, h, { z: -5, normal: true }).show(false)
      s.u.flip.value = flip ? -1 : 1
      const d = LOOK[i].back ?? 1
      s.u.mul.value.set(0.78 * d, 0.78 * d, 0.86 * d) // 壓暗，才不會搶走砲車的焦點
      return { s, n, cz, x, alive: true, y: 0 }
    })
  }))

  // 雲海：兩層，隨風移動
  const clouds = [[-40, 0.12, 4.3, 0.5], [-20, 0.35, 2.5, 1]].map(([z, par, y, sp]) => ({
    par, y,
    m: quad(34, 6, z, { tint: { value: vec([1, 1, 1]) }, drift: { value: 0 }, sp: { value: sp }, cy: { value: 0 } }, `
      void main(){ vec2 q = floor(w*40.); q.x += floor(drift*sp); float y = q.y - floor(cy*40.);
        float h = fbm(vec2(q.x*.012, sp*9. + time*.03)) + .35*vnoise(vec2(q.x*.05, time*.1 + sp)); float d = y/110. - h*1.1 + .85;
        if (d > .36) discard; float k = ditherStep(clamp(1. - d*1.5, 0., 1.), 5.); vec3 c = mix(tint*1.25 + .06, tint*.5, k)*mul;
        float a = .85*smoothstep(-2.4, -.6, d); a = step(.5, a + bayer(gl_FragCoord.xy)); gl_FragColor = vec4(c*a, a); }`)
  }))

  // 地形：每一欄存（地表高度像素、草皮是否完整、餘熱、未用）
  const data = new Float32Array(COLS * 4)
  const map = new THREE.DataTexture(data, COLS, 1, THREE.RGBAFormat, THREE.FloatType)
  map.magFilter = map.minFilter = THREE.NearestFilter
  map.needsUpdate = true
  const TERRAIN = `
    vec4 colAt(float px){ float f = clamp((px/40. + ${(W / 2 * K).toFixed(5)})/${(COL * K).toFixed(6)}, 0., ${COLS - 1}.01); float i = floor(f);
      vec4 a = texture2D(map, vec2((i + .5)/${COLS}., .5)), b = texture2D(map, vec2((min(i + 1., ${COLS - 1}.) + .5)/${COLS}., .5)); vec4 r = mix(a, b, f - i); r.y = min(a.y, b.y); return r; }
    vec3 light(vec3 c, vec3 nn){ vec3 n = nn*2. - 1.; vec3 sum = vec3(0.);
      for (int i = 0; i < 8; i++){ vec2 d = lightPos[i].xy - w; float a = max(0., 1. - length(d)/lightPos[i].z); vec3 l = normalize(vec3(d, .45)); sum += lightCol[i]*a*a*(.25 + 1.1*max(0., dot(n, l))); }
      float q = max(sum.r, max(sum.g, sum.b)); if (q > .001) sum *= (floor(min(q, 1.6)*5. + bayer(gl_FragCoord.xy)*.35 + .5)/5.)/q;
      return c*(ambient + sum*1.25) + sum*.16; }
    vec4 strip(float x, float depth, sampler2D t){ return texture2D(t, vec2(1. - abs(1. - abs((x + ${SOIL_W / 2}.5)/${SOIL_W}.)), 1. - (depth + 24.5)/56.)); }`
  const shared = { map: { value: map }, soil: { value: null }, soilN: { value: null }, strp: { value: null }, strpN: { value: null }, rim: { value: vec([1, 1, 1]) }, crust: { value: vec([0, 0, 0]) }, tone: { value: vec([1, 1, 1]) } }
  const blank = new THREE.Texture()
  for (const k of ['soil', 'soilN', 'strp', 'strpN']) shared[k].value = blank
  const ground = quad(34, 13, 0, shared, `${TERRAIN}
    void main(){ vec2 q = floor(w*40.); vec4 t = colAt(q.x); float d = floor(t.x) - q.y; bool g = t.y > .5; vec4 s = vec4(0.);
      if (g && d > -24. && d < 31.) s = strip(q.x, d, strp);
      if (s.a > .5) { gl_FragColor = vec4(light(s.rgb, strip(q.x, d, strpN).rgb), 1.); return; }
      if (d < 0.) discard;
      vec2 v = vec2(1. - abs(1. - abs((q.x + ${SOIL_W / 2}.5)/${SOIL_W}.)), (q.y + .5)/300.); vec3 c = texture2D(soil, v).rgb*tone; vec3 n = texture2D(soilN, v).rgb;
      float by = bayer(gl_FragCoord.xy);
      c *= mix(1.32, .5, floor(clamp(d/150. + by*.14, 0., 1.)*6.)/6.);
      float edge = 3. + 4.*vnoise(vec2(q.x*.22, 3.));
      if (g && d < 14. + 5.*by) c *= .62;
      if (!g) {
        if (d < edge) c = mix(crust, crust*2.2, step(.35, vnoise(q*.4)));
        if (d < 2.) c = rim*(.75 + .25*step(.5, vnoise(vec2(q.x*.3, 1.))));
        float e = t.z*1.25 - d/(9. + 8.*vnoise(vec2(q.x*.15, 7.))) + by*.35;
        if (t.z > .02 && e > .1) c = e > .95 ? vec3(1.,.95,.7) : e > .6 ? vec3(1.,.66,.2) : e > .32 ? vec3(.93,.3,.14) : mix(c, vec3(.55,.1,.2), .7);
      }
      if (d < 1.) c = vec3(.06,.03,.13);
      gl_FragColor = vec4(light(c, n), 1.); }`)
  ground.position.set(0, 1.5, 0) // 往下多畫 4 公尺，手機畫面下方要留給按鍵
  // 前景草皮：稍微蓋住車輪，砲車才像站在草裡
  const front = quad(34, 13, 20, shared, `${TERRAIN}
    void main(){ vec2 q = floor(w*40.); vec4 t = colAt(q.x); if (t.y < .5) discard; float d = floor(t.x) - q.y + 3.; if (d > 4. || d < -20.) discard;
      vec4 s = strip(q.x + 13., d + 2., strp); if (s.a < .5) discard; gl_FragColor = vec4(light(s.rgb*.92, strip(q.x + 13., d + 2., strpN).rgb), 1.); }`)
  front.position.copy(ground.position)

  const liquid = quad(34, 16, 26, { level: { value: 0 }, lava: { value: 0 }, hot: { value: 0 }, l0: { value: vec([1, 1, 1]) }, l1: { value: vec([1, 1, 1]) }, l2: { value: vec([1, 1, 1]) }, l3: { value: vec([1, 1, 1]) } }, `
    void main(){ vec2 q = floor(w*40.); float s = lava > .5 ? .45 : 1.; float top = level + floor(sin(q.x*.045 + time*1.7*s)*2. + sin(q.x*.11 - time*2.6*s)*1.4 + .5); float d = top - q.y; if (d < 0.) discard;
      float by = bayer(gl_FragCoord.xy); vec3 c; float a = lava > .5 ? .97 : .74;
      if (d < 2.) { c = l0; a = 1.; } else if (d < 4. + hot*3.) { c = l1; a = .95; }
      else { float n = lava > .5 ? fbm(vec2(q.x*.03 + time*.12, d*.07 - time*.05)) : vnoise(vec2(q.x*.05 + time*.8, d*.35 - time*.4));
        float k = lava > .5 ? n*1.5 - .32 - d*.002 : step(.8, n)*.8 + .4 - d*.006; k = ditherStep(k, 4.); c = k > .7 ? l1 : k > .3 ? l2 : l3; }
      vec3 sum = vec3(0.); for (int i = 0; i < 8; i++){ float f = max(0., 1. - length(lightPos[i].xy - w)/lightPos[i].z); sum += lightCol[i]*f*f; }
      c = (c*mix(ambient, vec3(1.), lava*.5) + floor(sum*4. + by + .5)/4.*.35)*1.; gl_FragColor = vec4(c*a, a); }`)
  liquid.position.set(0, 2, 0)

  let at = 0
  let look = LOOK[0]
  let version = -1
  let base = new Float32Array(COLS)
  let drift = 0
  let next = 0
  let hot = 0

  stage.onCamera = (x, y) => {
    const s = sets[at]
    const cy = 6.25
    s.sky.at(stage.snap(x * 0.94), stage.snap(cy + (y - cy) * 0.94))
    s.mid.at(stage.snap(x * 0.7), stage.snap(cy - 0.9 + (y - cy) * 0.7))
    for (const c of clouds) {
      const py = stage.snap(c.y + (y - cy) * (1 - c.par))
      c.m.position.set(stage.snap(x), py, 0)
      u(c.m).cy.value = py
    }
    api.overlay?.(x, y)
  }

  function round(sim) {
    at = sim.stage
    look = LOOK[at]
    sets.forEach((s, i) => { s.sky.show(i === at); s.mid.show(i === at); for (const p of s.props) { p.alive = true; p.s.show(i === at) } })
    const [a, b, c, d] = sets[at].tex
    Object.assign(shared.soil, { value: a }); Object.assign(shared.soilN, { value: b }); Object.assign(shared.strp, { value: c }); Object.assign(shared.strpN, { value: d })
    shared.rim.value.set(...look.rim)
    shared.crust.value.set(...look.crust)
    shared.tone.value.set(...(look.tone ?? [1, 1, 1]))
    u(liquid).lava.value = look.lava
    look.liquid.forEach((v, i) => u(liquid)[`l${i}`].value.set(...v))
    clouds.forEach((v, i) => u(v.m).tint.value.set(...look.cloud[i]))
    base = Float32Array.from(sim.top)
    for (let i = 0; i < COLS; i += 1) { data[i * 4] = wy(sim.top[i]) * ppm; data[i * 4 + 1] = 1; data[i * 4 + 2] = 0 }
    map.needsUpdate = true
    version = sim.terrainV
    hot = 0
  }

  const heightAt = (sim, x) => wy(sim.topAt(x))
  const api = {
    round,
    get look() { return look },
    // 道具被炸掉時回報，讓場面加上碎片
    onBreak: null,
    overlay: null,
    update(sim, dt, time, dark) {
      const s = sets[at]
      let moving = false
      for (let i = 0; i < COLS; i += 1) {
        const goal = wy(sim.top[i]) * ppm
        const o = i * 4
        if (goal < data[o] - 0.01) {
          if (sim.terrainV !== version && goal < data[o] - 1.5) { data[o + 2] = 1; if (sim.top[i] > base[i] + 5) data[o + 1] = 0 }
          data[o] += (goal - data[o]) * (1 - Math.exp(-26 * dt))
          if (data[o] - goal < 0.3) data[o] = goal
          moving = true
        }
        if (goal > data[o] + 0.01) { // 落雪堆高的地，重新鋪上雪面
          data[o] += (goal - data[o]) * (1 - Math.exp(-18 * dt))
          if (goal - data[o] < 0.3) data[o] = goal
          data[o + 1] = 1
          data[o + 2] = 0
          moving = true
        }
        if (data[o + 2] > 0) { data[o + 2] = Math.max(0, data[o + 2] - dt * 0.42); moving = true }
      }
      version = sim.terrainV
      if (moving) map.needsUpdate = true

      const m = 1 - dark * 0.72
      const far = look.back ?? 1
      for (const v of [s.sky, s.mid]) v.u.mul.value.set(m * far, m * far, (1 - dark * 0.6) * Math.min(1, far * 1.12))
      drift += (sim.wind * 0.25 + 5) * dt
      for (const c of clouds) { u(c.m).time.value = time; u(c.m).drift.value = Math.floor(drift * 2); u(c.m).mul.value = m * far }
      stage.uniforms.ambient.value.setRGB(m, m, 1 - dark * 0.6)
      hot += ((sim.tide ? 1 : 0) - hot) * (1 - Math.exp(-dt * 2))
      Object.assign(u(liquid).time, { value: time })
      u(liquid).level.value = wy(sim.water) * ppm
      u(liquid).hot.value = hot * (0.6 + 0.4 * Math.sin(time * 6))

      for (const p of s.props) {
        if (!p.alive) continue
        const y = heightAt(sim, p.x)
        if (sim.topAt(p.x) > base[Math.round(p.x / COL)] + 16) {
          p.alive = false
          p.s.show(false)
          api.onBreak?.(wx(p.x), p.y + p.cz, p.n, look)
          continue
        }
        p.y = y
        p.s.at(wx(p.x), stage.snap(y - 0.06 + p.cz))
        if (p.n === 'lamp' || p.n === 'brazier') {
          const top = p.n === 'lamp' ? 1.95 : 1.55
          stage.light(wx(p.x), y + top, '#ff9a4a', 3.2, 0.5 + Math.sin(time * 11 + p.x) * 0.07)
          if (Math.random() < dt * 14) fx.dot({ x: wx(p.x) + fx.R(-0.18, 0.18) * (p.n === 'lamp' ? 0.5 : 1.6), y: y + top - 0.1, vx: fx.R(-0.3, 0.3) + sim.wind * 0.006, vy: fx.R(1, 2.4), sway: 5, life: fx.R(0.35, 0.8), size: 3, ramp: 'fire', glow: 0.6 })
        }
      }
      stage.light(0, wy(sim.water), look.glow, look.lava ? 9 : 6, look.lava ? 0.4 : 0.22)

      // 花瓣、雪或火星順著風飄，方向與快慢就是風
      next -= dt
      const wind = sim.wind * 0.035
      while (next < 0) {
        next += at === 1 ? 0.035 : 0.06
        const x = stage.cam.x + fx.R(-12, 12) - wind * 1.4
        if (at === 0) fx.dot({ x, y: stage.cam.y + fx.R(0, 6.5), vx: wind + fx.R(-0.5, 0.3), vy: fx.R(-1.3, -0.6), sway: 4, life: fx.R(2, 4), size: 2.4, ramp: ['#ffc8e0', '#ff9ac8', '#e070b0', '#a04a90'], glow: 0 })
        else if (at === 1) fx.dot({ x, y: stage.cam.y + fx.R(2, 6.5), vx: wind + fx.R(-0.3, 0.3), vy: fx.R(-2, -1), sway: 2, life: fx.R(2.5, 4.5), size: fx.R(1, 2.9), ramp: ['#ffffff', '#e4f2ff', '#b8d4ff', '#8fb0f0'], glow: 0.2 })
        else fx.dot({ x, y: stage.cam.y + fx.R(-6, 3), vx: wind + fx.R(-0.4, 0.4), vy: fx.R(0.7, 2), sway: 3, life: fx.R(1.5, 3), size: 2, ramp: 'fire', glow: 0.7 })
      }
      if (look.lava && Math.random() < dt * 3) {
        const x = fx.R(-10, 10)
        fx.sparks(x, wy(sim.water), 5, 'fire', { angle: Math.PI / 2, spread: 0.4, speed: 5, g: 12, life: 0.6, streak: 0, size: 2 })
        fx.glow(x, wy(sim.water), 0.7, 'fire', { life: 0.3, light: 0 })
      }
    }
  }
  return api
}
