// 場景：夕陽下的沙灘球場。天空、遠島、會動的海、小吃攤與看台、沙地、竹牆與球網。
import { GLSL } from '@/shared/pixel/stage'
import { assetUrl } from '@/utils/assetUrl'
import { COURT } from '../sim'

export const art = (n) => assetUrl(`/assets/G21/pixel/${n}.png`)
// 等寬橫排的圖集：每格 w×h，原點在格子中央
export const cells = (names, w, h) => Object.fromEntries(names.map(([n, from, count]) => [n, Array.from({ length: count }, (_, i) => [(from + i) * w, 0, w, h, -w / 2, h / 2])]))

const { abs, exp, floor, max, min, random, sin } = Math
const SEA_TOP = 2.42

// 著色器畫的小元件：p 為以中心為原點的像素座標，s 為像素大小
export function createQuad(stage) {
  const { THREE, ppm } = stage
  return (w, h, z, uniforms, body) => {
    const u = { t: { value: 0 }, a: { value: 1 }, c: { value: new THREE.Color() }, s: { value: new THREE.Vector2(w, h) } }
    let decl = ''
    for (const [k, v] of Object.entries(uniforms)) { u[k] = { value: v }; decl += `uniform ${v.isTexture ? 'sampler2D' : v.isVector2 ? 'vec2' : v.isColor ? 'vec3' : 'float'} ${k};` }
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: u,
      vertexShader: 'varying vec2 p; uniform vec2 s; void main(){ p = position.xy*s; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 p; uniform float t, a; uniform vec3 c; uniform vec2 s; ${decl} ${GLSL} ${body}`
    }))
    m.scale.set(w / ppm, h / ppm, 1)
    m.visible = false
    m.frustumCulled = false
    m.renderOrder = z
    m.u = u
    stage.scene.add(m)
    return m
  }
}

export function createWorld(kit, stage, fx, quad) {
  const layers = [
    [kit.image(art('sky'), 1100, 560, { z: -50 }), 0.04, 4.6],
    [kit.image(art('isle'), 1240, 170, { z: -40 }), 0.12, SEA_TOP + 1.93]
  ]
  // 海面：橫向波紋、夕陽倒影與岸邊浪花
  const sea = quad(1240, 70, -38, { hot: 0 }, `
    void main(){ vec2 q = floor(p); float d = (s.y*.5 - q.y)/s.y; float w = vnoise(vec2(q.x*(.09 - d*.05) + t*(.5 + d), floor(q.y/(1. + floor(d*3.)))*1.7 + t*.35));
      vec3 k = mix(vec3(.80,.42,.62), vec3(.33,.22,.55), clamp(d*1.5 + bayer(gl_FragCoord.xy)*.22, 0., 1.));
      if (w > .62) k = mix(k, vec3(.98,.66,.62), .55); if (w < .3) k *= .84;
      float g = abs(q.x)/(34. + d*120.); float r = vnoise(vec2(q.x*.12 - t*.4, q.y*.9 + t*1.6)); if (r > .34 + g*.6) k = mix(vec3(1.,.90,.62), vec3(1.,.66,.45), d*1.3);
      k *= 1. + hot*vec3(.12,-.12,-.1); gl_FragColor = vec4(k, 1.); }`)
  sea.visible = true
  kit.image(art('floor'), 1040, 170, { z: -20, normal: true }).at(0, -0.8)
  // 浪花拍上沙灘
  const foam = quad(1240, 22, -19, {}, `
    void main(){ vec2 q = floor(p); float e = sin(q.x*.021 + t*.6)*2.5 + sin(q.x*.057 - t*.9)*1.5 + sin(t*.8)*3.; float y = q.y - e; if (y < -4. || y > 3.) discard;
      float n = vnoise(vec2(q.x*.22 + t*.7, q.y*.5)); if (y < 0. && n < .52) discard; gl_FragColor = vec4(mix(vec3(.96,.74,.78), vec3(1.,.93,.88), step(.5, n)), 1.)*.9; }`)
  foam.visible = true
  kit.image(art('stand'), 1040, 380, { z: -18, normal: true }).at(0, 4.5)

  const crowdSheet = { ...kit.sheet(art('crowd'), { w: 1140, h: 72 }), anims: cells([['g0', 0, 2], ['g1', 2, 2], ['g2', 4, 2]], 190, 72) }
  const crowd = [[-8.7, 1.98, 0], [8.7, 1.98, 1], [-8.4, 1.36, 2], [8.4, 1.36, 0]].map(([x, y, g], i) => ({ s: kit.sprite(crowdSheet, { z: -16 + (i > 1 ? 1 : 0) }).at(x, y), x, y, g: `g${g}`, t: i * 0.37, side: x > 0 ? 1 : 0 }))
  const walls = [0, 1].map((i) => ({ s: kit.image(art(`wall${i + 1}`), 110, 320, { z: 4, normal: true }), x: (i ? 1 : -1) * (COURT + 0.3), v: 0, k: 0 }))
  const net = { s: kit.image(art('net'), 60, 190, { z: 23, normal: true }), v: 0, k: 0 }

  // 海鷗
  const gulls = Array.from({ length: 4 }, (_, i) => {
    const m = quad(15, 9, -39, { f: 0 }, 'void main(){ vec2 q = floor(p); float x = abs(q.x); float y = f*(x < 4. ? x*.7 : 2.8 - (x - 4.)*.5); if (x > 6.5 || abs(q.y - floor(y)) > .6) discard; gl_FragColor = vec4(x < 1.5 ? vec3(.30,.16,.42) : vec3(.42,.22,.50), 1.); }')
    m.visible = true
    return { m, x: -9 + i * 5.3, y: 6.6 + (i % 3) * 0.7, v: 0.35 + i * 0.07, t: i }
  })

  let hot = 0
  let cheer = 0
  let fan = -1
  let next = 0
  stage.onCamera = (x, y) => {
    for (const [s, par, oy] of layers) s.at(stage.snap(x * (1 - par)), stage.snap((y - 4.4) * (1 - par) + oy))
    sea.position.set(stage.snap(x * 0.85), stage.snap((y - 4.4) * 0.85 + SEA_TOP - 35 / stage.ppm), 0)
    foam.position.set(0, 1.42, 0)
  }
  const spring = (o, dt, stiff, damp) => {
    for (let left = min(dt, 0.1); left > 1e-6; left -= 1 / 240) {
      const h = min(left, 1 / 240)
      o.v += (-o.k * stiff - o.v * damp) * h
      o.k += o.v * h
    }
  }

  return {
    cheer(k, side = -1) { cheer = min(2.6, max(cheer, k)); fan = side },
    wall(i, power) { walls[i].v += power },
    net(power) { net.v += power },
    update(sim, dt, time) {
      const point = sim.phase === 'fight' && sim.players.some((p) => sim.matchPoint(p))
      hot += ((point ? 1 : 0) - hot) * (1 - exp(-dt * 1.2))
      cheer = max(0, cheer - dt)
      stage.uniforms.ambient.value.setRGB(1 + hot * 0.07, 0.97 - hot * 0.06, 0.98 - hot * 0.05)
      layers.forEach(([s], i) => s.u.mul.value.set(1 + hot * (0.14 - i * 0.04), 1 - hot * 0.16, 1 - hot * 0.14))
      sea.u.t.value = foam.u.t.value = time
      sea.u.hot.value = hot

      for (const c of crowd) {
        // 得分方那一側的觀眾跳得比較高
        const k = cheer > 0 ? (fan < 0 || fan === c.side ? 1 : 0.45) : 0
        c.t += dt * (k ? 4 + k * 4 : 1 + hot * 1.5)
        c.s.frame(c.g, k ? floor(c.t) % 2 : floor(c.t) % 5 === 0 ? 1 : 0)
        c.s.at(c.x, stage.snap(c.y + (k ? abs(sin(c.t * 1.57)) * 0.16 * k : 0)))
      }
      for (const g of gulls) {
        g.t += dt
        g.x += g.v * dt
        if (g.x > 11) g.x = -11
        g.m.u.f.value = sin(g.t * 5) * (sin(g.t * 0.7) > -0.2 ? 1 : 0.15)
        g.m.position.set(stage.snap(g.x), stage.snap(g.y + sin(g.t * 0.8) * 0.25), 0)
      }
      walls.forEach((w, i) => {
        spring(w, dt, 420, 9)
        w.s.at(w.x + w.k * 0.12, 3.1)
        w.s.u.rot.value = -w.k * 0.05
        w.s.u.mul.value.setScalar(1 + min(0.5, abs(w.k) * 0.5))
        if (i === 0) stage.light(-6, 4.1, '#ffb060', 2.6, 0.24 + 0.06 * sin(time * 3))
        else stage.light(6, 4.1, '#ffb060', 2.6, 0.24 + 0.06 * sin(time * 3 + 2))
      })
      spring(net, dt, 520, 8)
      net.s.at(0, 1.7)
      net.s.u.rot.value = -net.k * 0.09
      net.s.u.scale.value.y = 1 - min(0.1, abs(net.k) * 0.08)

      // 夕陽下的光點；賽末點變成往上竄的火星
      next -= dt
      while (next < 0) {
        next += 0.13 - hot * 0.07
        const x = stage.cam.x + fx.R(-10, 10)
        if (random() < hot * 0.8) fx.dot({ x, y: fx.R(-0.5, 2), vx: fx.R(-0.5, 0.5), vy: fx.R(1.5, 3.5), sway: 3, life: fx.R(1, 2.4), size: 2, ramp: 'fire', glow: 0.7 })
        else fx.dot({ x, y: fx.R(0.5, 8), vx: fx.R(0.2, 0.7), vy: fx.R(-0.1, 0.3), sway: 1.5, life: fx.R(2, 4), size: 1, ramp: random() < 0.6 ? 'gold' : 'violet', glow: 0.7 })
      }
    }
  }
}
