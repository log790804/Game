// 場景：黃昏的西部小鎮。落日、方山、街道、觀眾，以及黑夜／沙塵暴／懸賞三種回合變化。
import { GLSL } from '@/shared/pixel/stage'
import { assetUrl } from '@/utils/assetUrl'

const art = (n) => assetUrl(`/assets/G18/pixel/${n}.png`)
const BASE = 0.36 // 街道後緣的高度
const LAMPS = [[-7.25, 1.95], [-5.35, 1.95], [-1.1, 1.9], [1.1, 1.9], [5.3, 1.6], [8.2, 1.9]]
const FANS = [[-2.75, 0], [-1.95, 1], [1.95, 2], [2.85, 3], [-7.4, 3], [7.3, 1]]

export function createWorld(kit, stage, fx) {
  const { THREE, scene, ppm } = stage
  const quad = (w, h, z, uniforms, body) => {
    const decl = Object.entries(uniforms).map(([k, v]) => `uniform ${typeof v === 'number' ? 'float' : 'vec2'} ${k};`).join('')
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: Object.fromEntries(Object.entries({ time: 0, ...uniforms }).map(([k, value]) => [k, { value }])),
      vertexShader: `varying vec2 p; void main(){ p = position.xy*${ppm.toFixed(1)}; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec2 p; uniform float time; ${decl} ${GLSL} ${body}`
    }))
    m.frustumCulled = false
    m.renderOrder = z
    scene.add(m)
    return m
  }

  const sky = kit.image(art('sky'), 1000, 620, { z: -50 })
  const mid = kit.image(art('mid'), 1200, 620, { z: -40 })
  const town = kit.image(art('town'), 1100, 400, { z: -20, normal: true })
  const blades = kit.image(art('blades'), 150, 150, { z: -19, normal: true })
  const floor = kit.image(art('floor'), 1000, 120, { z: -5, normal: true })
  const front = kit.image(art('front'), 1100, 120, { z: 50, normal: true })
  // 落日：橫紋切開的圓盤，入夜後變成冷色月亮
  const sun = quad(7, 7, -45, { night: 0 }, `void main(){ vec2 q = floor(p); float r = length(q)/92.; float u = q.y/92.;
    float halo = ditherStep(max(0., 1. - (r - 1.)/.5)*.34, 6.)*step(1., r);
    vec3 A = mix(vec3(1.,.95,.74), vec3(.96,.95,1.), night), B = mix(vec3(1.,.66,.36), vec3(.74,.76,1.), night), C = mix(vec3(.98,.36,.42), vec3(.50,.48,.86), night);
    if (r > 1.) { if (halo <= 0.) discard; gl_FragColor = vec4(mix(vec3(1.,.55,.5), vec3(.5,.5,1.), night)*halo*.55, halo*.2); return; }
    float w = floor(q.y + 92.); float gap = u < .12 ? step(mod(w + floor(time*3.), 14.), 5.5*(.12 - u)) : 0.; if (gap > .5) discard;
    float k = ditherStep(u*.5 + .5, 6.); vec3 c = k < .5 ? mix(C, B, k*2.) : mix(B, A, k*2. - 1.); gl_FragColor = vec4(c, 1.); }`)
  const layers = [[sky, 0.04, 0, 5.2], [sun, 0.12, -2.7, 4.1], [mid, 0.2, 0, 2.3], [town, 0.8, 0, 3.72], [floor, 1, 0, -0.95], [blades, 0.8, 13, 5.72], [front, 1.25, 0, -0.55]]

  const props = [['barrel', 52, 60, -2.75, 0.55, 0], ['barrel', 52, 60, -1.75, 0.55, 0], ['crates', 84, 84, 2.4, 0.85, 0], ['barrel', 52, 60, 7.5, 0.55, 0], ['barrel', 52, 60, -7.4, 0.55, 0]]
    .map(([n, w, h, x, y]) => kit.image(art(n), w, h, { z: 3, normal: true }).at(x, BASE + y - 0.12))
  for (const x of [-9.6, 9.4]) props.push(kit.image(art('cactus'), 80, 120, { z: 3, normal: true }).at(x, BASE + 1.1))
  const fans = FANS.map(([x, k], i) => ({ x, i, y: 0, duck: 0, cheer: 0, a: kit.image(art(`fan${k}a`), 56, 64, { z: 1, normal: true }), b: kit.image(art(`fan${k}b`), 56, 64, { z: 1, normal: true }).show(false) }))

  const weed = kit.image(art('weed'), 44, 44, { z: 14, normal: true }).show(false)
  const crows = [1, 2].map((i) => kit.image(art(`crow${i}`), 48, 44, { z: 30, normal: true }).show(false))
  const go = { weed: 99, crow: 99 }
  const coins = Array.from({ length: 28 }, () => ({ s: kit.image(art('coin'), 18, 18, { z: 26 }).show(false), t: 9 }))
  const posters = Array.from({ length: 8 }, (_, i) => ({ s: kit.image(art('poster'), 26, 32, { z: i % 2 ? 28 : 5, normal: true }).show(false), seed: i * 1.7 }))

  const storm = quad(34, 20, 34, { power: 0, cam: new THREE.Vector2() }, `void main(){ vec2 q = floor(p + cam); float n = fbm(vec2(q.x*.008 - time*2.2, q.y*.022 + vnoise(vec2(q.x*.01 - time, 3.))*1.4)); float s = step(.80, vnoise(vec2(q.x*.02 - time*13., q.y*.55)));
    float a = ditherStep(clamp((n*1.55 - .42) + s*.25, 0., .9)*power, 6.); if (a <= 0.) discard; vec3 c = n > .62 ? vec3(.93,.66,.52) : n > .48 ? vec3(.78,.50,.50) : vec3(.58,.36,.48); gl_FragColor = vec4(c*a, a); }`)

  const twist = { night: 0, dust: 0, bounty: 0, final: 0 }
  let spin = 0
  let next = 0
  let shot = 0
  let bell = 0
  stage.onCamera = (x, y) => {
    for (const [s, par, ox, oy] of layers) {
      const px = stage.snap(x * (1 - par) + ox)
      const py = stage.snap((y - 3) * (1 - par) * 0.7 + oy)
      if (s.at) s.at(px, py)
      else s.position.set(px, py, 0)
    }
    storm.position.set(stage.snap(x), stage.snap(y), 0)
    storm.material.uniforms.cam.value.set(Math.floor(x * ppm), Math.floor(y * ppm))
    stage.afterCamera?.(x, y)
  }

  return {
    twist,
    duck() { for (const f of fans) f.duck = 0.8; shot = 1 },
    cheer() { for (const f of fans) { f.duck = 0; f.cheer = 1.7 } },
    ring() { bell = 1 },
    decoy(kind) { if (kind === 'weed') go.weed = -11; if (kind === 'crow') go.crow = 11 },
    rain(x, y, n) { coins.slice(0, n).forEach((c) => { Object.assign(c, { x, y, vx: fx.R(-6, 6), vy: fx.R(5, 12), t: 0 }); c.s.show(true) }) },
    reset() { go.weed = go.crow = 99; Object.assign(twist, { night: 0, dust: 0, bounty: 0, final: 0 }); for (const c of coins) { c.t = 9; c.s.show(false) } },
    update(sim, dt, time, real) {
      for (const k in twist) twist[k] += (((k === 'final' ? sim.final : sim.twist === k) && sim.phase !== 'over' ? 1 : 0) - twist[k]) * (1 - Math.exp(-4 * real))
      shot = Math.max(0, shot - dt * 7)
      bell = Math.max(0, bell - dt * 1.2)
      const n = twist.night
      const d = twist.dust
      const f = twist.final * (1 - n)
      stage.uniforms.ambient.value.setRGB(1 - n * 0.6 + shot * n * 0.3 + f * 0.06, 1 - n * 0.6 + shot * n * 0.25 - f * 0.26, 1 - n * 0.32 - f * 0.2)
      // 背景壓低亮度與彩度，讓槍手與子彈跳出來
      sky.u.mul.value.set(0.74 - n * 0.5 + f * 0.3, 0.62 - n * 0.36 - f * 0.28, 0.84 - n * 0.3 - f * 0.42)
      mid.u.mul.value.set(0.62 - n * 0.42, 0.56 - n * 0.32, 0.80 - n * 0.36)
      town.u.mul.value.set(0.66, 0.66, 0.90)
      blades.u.mul.value.copy(town.u.mul.value)
      floor.u.mul.value.set(0.80, 0.80, 0.92)
      for (const p of props) p.u.mul.value.set(0.76, 0.76, 0.92)
      sun.material.uniforms.time.value = storm.material.uniforms.time.value = time
      sun.material.uniforms.night.value = n
      storm.material.uniforms.power.value = d
      storm.visible = d > 0.02
      spin -= dt * (0.7 + d * 5)
      blades.u.rot.value = Math.round(spin * 14) / 14
      const flick = 0.42 + Math.sin(time * 11) * 0.04
      for (const [x, y] of n > 0.3 ? LAMPS.slice(1, 5) : LAMPS.slice(2, 4)) stage.light(x + stage.cam.x * 0.2, y, '#ff9a4a', 2.6 + n * 1.6, flick + n * 0.7)
      if (bell) stage.light(0, 5.6, '#ffd45a', 5, bell * 1.4)

      fans.forEach((f) => {
        f.duck = Math.max(0, f.duck - dt)
        f.cheer = Math.max(0, f.cheer - dt)
        const hop = f.cheer ? Math.abs(Math.sin(time * 11 + f.i * 1.3)) * 0.26 : Math.sin(time * 2 + f.i) * 0.03
        f.y += (hop - (f.duck > 0 ? 0.42 : 0) - f.y) * (1 - Math.exp(-(f.duck > 0 ? 30 : 12) * dt))
        const up = f.cheer > 0
        f.a.show(!up).at(f.x, BASE + 0.95 + f.y)
        f.b.show(up).at(f.x, BASE + 0.95 + f.y)
        for (const s of [f.a, f.b]) s.u.mul.value.set(0.78, 0.78, 0.92)
      })

      if (go.weed < 12) { go.weed += 6.5 * dt; const h = Math.abs(Math.sin(go.weed * 1.5)); weed.at(go.weed, 0.35 + h * 0.8).show(true); weed.u.rot.value -= dt * 8; if (h < 0.1 && Math.random() < dt * 30) fx.dust(go.weed, 0, 3, 0.7) } else weed.show(false)
      const fly = go.crow > -12
      if (fly && go.crow < 90) go.crow -= 7.5 * dt
      crows.forEach((s, i) => s.show(fly && go.crow < 90 && Math.floor(time * 11) % 2 === i).at(go.crow, 4.4 + Math.sin(time * 6) * 0.3))

      for (const c of coins) {
        if (c.t > 1.8) continue
        c.t += dt
        c.vy -= 22 * dt
        c.x += c.vx * dt
        c.y += c.vy * dt
        if (c.y < 0.15 && c.vy < 0) { c.y = 0.15; c.vy *= -0.45; c.vx *= 0.6 }
        c.s.u.scale.value.x = Math.cos(c.t * 11) || 0.1
        c.s.at(c.x, c.y).show(c.t < 1.8)
      }
      posters.forEach(({ s, seed }) => {
        const u = (time * 0.17 + seed) % 1
        s.show(twist.bounty > u * 0.9 + 0.05).at(((seed * 5.3) % 18) - 9 + Math.sin(time * 2 + seed) * 0.6, 8 - u * 9)
        s.u.rot.value = Math.round(Math.sin(time * 2.4 + seed) * 4) / 8
      })

      // 飄過的塵粒與餘燼；沙塵暴時變多變快
      next -= dt
      while (next < 0) {
        next += d > 0.5 ? 0.02 : 0.09
        fx.dot({ x: stage.cam.x + fx.R(-10, 8), y: stage.cam.y + fx.R(-4, 4), vx: fx.R(0.6, 2) * (1 + d * 9), vy: fx.R(-0.2, 0.5), sway: 2, life: fx.R(1, 2.6) / (1 + d), size: 1.6, ramp: n > 0.5 ? 'ice' : 'gold', glow: 0.5, streak: d > 0.5 ? 0.03 : 0 })
      }
    }
  }
}
