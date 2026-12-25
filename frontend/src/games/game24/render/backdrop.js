// 夜市背景：會換的天空、遠方城市、攤位街與石板地，以及五種天氣。
import { assetUrl } from '@/utils/assetUrl'

export const art = (n) => assetUrl(`/assets/G24/pixel/${n}.png`)
const { abs, exp, sin } = Math

// 每種天色的配色：top／low 天空上下、sun 日月位置與顏色、far／street／floor 各層的亮度、unit 士兵受光、haze 遠方霧氣
const LOOK = {
  day: { top: [0.20, 0.52, 0.92], low: [0.78, 0.93, 1], sun: [250, 330, 24], sunC: [1, 0.96, 0.70], star: 0, cloud: 0.75, cloudC: [1, 1, 1], far: [1.9, 3.1, 1.45], street: [1.32, 1.36, 1.22], floor: [1.16, 1.24, 1.12], unit: [1.06, 1.05, 1], haze: [0.72, 0.88, 1, 0.34] },
  sunset: { top: [0.32, 0.20, 0.52], low: [1, 0.60, 0.36], sun: [640, 170, 34], sunC: [1, 0.86, 0.46], star: 0.1, cloud: 0.6, cloudC: [1, 0.62, 0.50], far: [1.9, 1.25, 0.95], street: [1.22, 1.0, 0.92], floor: [1.18, 0.94, 0.86], unit: [1.08, 0.98, 0.92], haze: [1, 0.56, 0.38, 0.30] },
  night: { top: [0.04, 0.03, 0.16], low: [0.30, 0.17, 0.48], sun: [330, 340, 20], sunC: [0.96, 0.94, 0.84], star: 1, cloud: 0.25, cloudC: [0.32, 0.22, 0.50], far: [1, 1, 1], street: [1, 1, 1], floor: [0.72, 0.68, 0.86], unit: [0.98, 0.96, 1.04], haze: [0.36, 0.20, 0.52, 0.22] },
  rain: { top: [0.16, 0.21, 0.32], low: [0.42, 0.50, 0.60], sun: [330, 700, 1], sunC: [0, 0, 0], star: 0, cloud: 1, cloudC: [0.34, 0.40, 0.50], far: [1.1, 1.9, 0.95], street: [0.86, 0.98, 1.04], floor: [0.66, 0.82, 0.98], unit: [0.92, 0.97, 1.05], haze: [0.42, 0.50, 0.62, 0.42] },
  cold: { top: [0.36, 0.52, 0.76], low: [0.88, 0.94, 1], sun: [780, 330, 18], sunC: [1, 1, 0.96], star: 0, cloud: 0.55, cloudC: [0.96, 0.98, 1], far: [2.1, 3.4, 1.6], street: [1.08, 1.22, 1.30], floor: [1.08, 1.30, 1.44], unit: [1, 1.03, 1.08], haze: [0.86, 0.93, 1, 0.50] }
}
const KEYS = ['top', 'low', 'sunC', 'cloudC', 'far', 'street', 'floor', 'unit', 'haze', 'sun']
const clone = (l) => Object.fromEntries(Object.entries(l).map(([k, v]) => [k, Array.isArray(v) ? [...v] : v]))

export function createBackdrop(kit, stage, fx, quad) {
  const { THREE } = stage
  const col = () => new THREE.Color()
  const sky = quad(1100, 760, -50, { top: col(), low: col(), sunC: col(), cloudC: col(), sun: new THREE.Vector2(), sunR: 20, star: 0, cloud: 0, crescent: 0 }, `
    void main(){ vec2 q = floor(p); float y = clamp((q.y + 150.)/430., 0., 1.); vec3 k = mix(low, top, floor(y*22. + bayer(gl_FragCoord.xy)*1.4)/22.);
      vec2 g = floor(q/3.); float h = hash(g); if (star > .02 && h > .9945 && q.y > -40.) k = mix(k, vec3(1., .96, .85), star*(.45 + .55*sin(t*2. + h*900.)));
      vec2 d = q - sun; float r = length(d); vec3 sc = sunC; float glow = max(0., 1. - r/(sunR*5.)); k += sc*floor(glow*glow*8. + bayer(gl_FragCoord.xy))/8.*.42;
      float cut = crescent > .5 ? step(sunR*.92, length(d - vec2(sunR*.45, sunR*.30))) : 1.; if (r < sunR && cut > .5) k = sc*(r > sunR - 2. ? .92 : 1.);
      float n = fbm(vec2(q.x*.009 + t*.012, q.y*.028)); float c = n - (1. - cloud)*.42 - .34 - abs(q.y - 170.)*.0009*(1. - cloud*.8);
      if (c > .0) k = mix(k, cloudC*(c > .10 ? 1. : c > .045 ? .93 : .85), cloud > .9 ? .85 : .9);
      gl_FragColor = vec4(k, 1.); }`)
  sky.visible = true
  const far = kit.image(art('far'), 1160, 300, { z: -40 }).at(13, 3.6)
  const haze = quad(1100, 330, -35, { h: col(), k: 0 }, 'void main(){ float v = k*(1. - smoothstep(-.35, .5, p.y/s.y)*.8); v = ditherStep(v, 10.); gl_FragColor = vec4(h*v, v); }')
  haze.position.set(13, 3.4, 0)
  haze.visible = true
  const street = kit.image(art('street'), 1160, 250, { z: -30, normal: true }).at(13, 2.75)
  const floor = kit.image(art('floor'), 1160, 190, { z: -20, normal: true }).at(13, -0.95)
  // 雨天地上的水光
  const wet = quad(1100, 90, -19, { k: 0 }, 'void main(){ vec2 q = floor(p); float n = vnoise(vec2(q.x*.035, q.y*.22 + t*.5)); if (n*k < .52 || bayer(gl_FragCoord.xy) > .2) discard; gl_FragColor = vec4(vec3(.62, .78, .98)*.35, .2); }')
  wet.position.set(13, 0.2, 0)
  wet.visible = true

  let now = clone(LOOK.day)
  let id = 'day'
  let tick = 0
  let thunder = 6
  let bolt = 0
  let wind = 0
  const lamps = Array.from({ length: 7 }, (_, i) => 1.2 + i * 3.95)

  function weather(dt, calm) {
    tick -= dt
    const rate = { day: 0.16, sunset: 0.05, night: 0.1, rain: 0.009, cold: 0.03 }[id] * (calm ? 3 : 1)
    while (tick < 0) {
      tick += rate
      const x = fx.R(-1, 27)
      if (id === 'rain') {
        if (Math.random() < 0.8) fx.dot({ x: x + 2, y: 10, vx: -2.6, vy: -20, life: 0.52, size: 1, streak: 0.035, glow: 0.5, ramp: ['#d8ecff', '#a8c8f0', '#7ea2d8', '#5a7ab8'] })
        else { const y = fx.R(-0.9, 0.7); for (const s of [-1, 1]) fx.dot({ x, y, vx: s * 1.4, vy: 1.6, g: 12, life: 0.22, size: 1, glow: 0.4, ramp: ['#e8f6ff', '#b8d8f8', '#8ab0e0', '#6a8ac0'] }) }
      } else if (id === 'cold') fx.dot({ x, y: 9.8, vx: fx.R(-1, 0.2), vy: fx.R(-2.4, -1.2), sway: 2.4, life: fx.R(4.4, 7), size: fx.pick([2, 2, 3, 4]), glow: 0, ramp: ['#ffffff', '#ffffff', '#eef6ff', '#d8e8fa'] })
      else if (id === 'sunset') fx.dot({ x: x - 5, y: fx.R(2, 10), vx: fx.R(3, 6) * (1 + wind), vy: fx.R(-1.4, -0.3), sway: 6, life: fx.R(2, 3.6), size: fx.pick([3, 4, 5]), glow: 0, ramp: fx.pick([['#ffd45a', '#ff9a3a', '#e0602a', '#a03a2a'], ['#ffb04a', '#f0703a', '#c0402a', '#7a2a2a']]) })
      else if (id === 'night') fx.dot({ x, y: fx.R(0.3, 5), vx: fx.R(-0.3, 0.3), vy: fx.R(0.2, 0.7), sway: 2, life: fx.R(2, 3.4), size: 2, glow: 0.85, ramp: 'gold' })
      else fx.dot({ x, y: fx.R(1, 8), vx: fx.R(0.2, 0.7), vy: fx.R(-0.2, 0.2), sway: 1.4, life: fx.R(2, 3.4), size: 1, glow: 0.8, ramp: ['#ffffff', '#fff6c8', '#ffe27a', '#ffd45a'] })
    }
    bolt = Math.max(0, bolt - dt * 2.6)
    if (id !== 'rain') return
    thunder -= dt
    if (thunder > 0) return
    thunder = fx.R(7, 13)
    bolt = calm ? 0 : 1
    const x = fx.R(4, 22)
    fx.bolt(x, 10, x + fx.R(-2, 2), 5.2, '#e8f0ff', { w: 3, life: 0.22 })
  }

  return {
    get id() { return id },
    set(next, snap) { id = next; tick = 0; if (snap) now = clone(LOOK[next]) },
    gust() { wind = 2 },
    update(dt, time, calm) {
      const to = LOOK[id]
      const k = 1 - exp(-dt * 2.4)
      for (const key of KEYS) for (let i = 0; i < now[key].length; i += 1) now[key][i] += (to[key][i] - now[key][i]) * k
      now.star += (to.star - now.star) * k
      now.cloud += (to.cloud - now.cloud) * k
      wind = Math.max(0, wind - dt)
      const u = sky.u
      for (const c of ['top', 'low', 'sunC', 'cloudC']) u[c].value.setRGB(...now[c])
      u.sun.value.set(now.sun[0] - 520, now.sun[1] - 130)
      u.sunR.value = now.sun[2]
      u.crescent.value = id === 'night' ? 1 : 0
      u.star.value = now.star
      u.cloud.value = now.cloud
      u.t.value = time
      sky.position.set(13, stage.snap(stage.cam.y), 0)
      u.sun.value.y -= Math.round((stage.cam.y - 2.4) * 40)
      const lit = 1 + bolt * 0.9
      far.u.mul.value.set(...now.far.map((v) => v * lit))
      street.u.mul.value.set(...now.street.map((v) => v * (1 + bolt * 0.4)))
      floor.u.mul.value.set(...now.floor.map((v) => v * (1 + bolt * 0.4)))
      stage.uniforms.ambient.value.setRGB(...now.unit.map((v) => v * (1 + bolt * 0.25)))
      haze.u.h.value.setRGB(...now.haze.slice(0, 3))
      haze.u.k.value = now.haze[3]
      wet.u.k.value += ((id === 'rain' ? 1 : 0) - wet.u.k.value) * k
      wet.u.t.value = time
      if (id === 'night' || id === 'rain') lamps.forEach((x, i) => { if (i % 2 === 0 || id === 'night') stage.light(x, 3.1, i % 2 ? '#ff7a4a' : '#ffb84a', 3.4, 0.24 + abs(sin(time * 2 + i * 1.7)) * 0.05) })
      weather(dt, calm)
    }
  }
}
