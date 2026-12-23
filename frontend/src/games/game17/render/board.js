// 迷宮場地：地板、會升降的石牆、終點法陣、傳送陣與底下的虛空。
import { GLSL } from '@/shared/pixel/stage'
import { assetUrl } from '@/utils/assetUrl'
import props from './props.json'
import { cellX, cellY, COLS, PITCH, ROWS, WALL } from '../maze'
import { GOAL, spot } from '../sim'
import { LIGHT, TINT } from './hero'

const art = (n) => assetUrl(`/assets/G17/pixel/${n}.png`)
// 越靠下方越晚畫，才會遮住後面的東西
export const order = (y) => 100 + (8 - y) * 10

export function createBoard(kit, stage, fx) {
  const { THREE, scene, ppm } = stage
  const sheet = kit.sheet(art('props'), props)
  const quads = []
  function quad(w, h, z, uniforms, body) {
    const decl = Object.entries(uniforms).map(([k, v]) => `uniform ${v.value?.isTexture ? 'sampler2D' : v.value?.isColor ? 'vec3' : 'float'} ${k};`).join('')
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { time: { value: 0 }, ...uniforms },
      vertexShader: `varying vec2 p, m; void main(){ p = position.xy*${ppm.toFixed(1)}; m = (modelMatrix*vec4(position, 1.)).xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }`,
      fragmentShader: `varying vec2 p, m; uniform float time; ${decl} ${GLSL} ${body}`
    }))
    m.frustumCulled = false
    m.renderOrder = z
    scene.add(m)
    quads.push(m)
    return m
  }
  const tint = (c) => ({ value: new THREE.Color().setStyle(c, THREE.LinearSRGBColorSpace) })

  // 虛空：緩慢流動的紫霧與星點
  const hot = { value: 0 }
  quad(30, 18, -50, { hot }, `void main(){ vec2 q = floor(p); float n = fbm(q*.011 + vec2(time*.05, -time*.03)); float k = fbm(q*.024 - vec2(time*.04, 0.) + n*1.6);
    float v = ditherStep(n*.55 + k*.6 - .2, 7.); vec3 a = mix(vec3(.04,.03,.12), vec3(.12,.02,.06), hot), b = mix(vec3(.24,.14,.46), vec3(.46,.12,.20), hot);
    vec3 c = mix(a, b, v); float s = hash(floor(q/2.)); c += step(.9972, s)*(.4 + .4*sin(time*3. + s*900.)); gl_FragColor = vec4(c, 1.); }`)
  const floor = kit.image(art('board'), 1000, 600, { z: 0, normal: true })
  const south = kit.image(art('south'), 940, 80, { z: order(-cellY(ROWS - 1) - PITCH / 2), normal: true })
  floor.at(0, 0)
  floor.u.mul.value.set(0.94, 0.98, 0.84)
  south.at(0, cellY(0) - PITCH / 2)

  // 牆的高度與預警寫進一張小貼圖，用一個面畫出全部的陰影與警示
  const GW = COLS * 2 + 1
  const GH = ROWS * 2 + 1
  const grid = new Uint8Array(GW * GH * 4)
  const gridTex = new THREE.DataTexture(grid, GW, GH)
  gridTex.minFilter = gridTex.magFilter = THREE.NearestFilter
  const half = [cellX(COLS - 1) + PITCH / 2 + WALL / 2, cellY(ROWS - 1) + PITCH / 2 + WALL / 2]
  quad(half[0] * 2, half[1] * 2, 2, { grid: { value: gridTex } }, `
    vec4 at(vec2 w){ vec2 q = (w + vec2(${half[0].toFixed(2)}, ${half[1].toFixed(2)}))/${PITCH.toFixed(2)}; vec2 i = floor(q)*2. + step(vec2(${(WALL / PITCH).toFixed(4)}), fract(q)); return texture2D(grid, (i + .5)/vec2(${GW}., ${GH}.)); }
    void main(){ if (abs(m.x) > ${(half[0] - WALL).toFixed(2)} || abs(m.y) > ${(half[1] - WALL).toFixed(2)}) discard; float s = 0.; for (int i = 1; i <= 3; i++) { float k = float(i)*.085; s += at(m - vec2(k, -k*.35)).r + at(m + vec2(k*.5, k*.8)).r; } s /= 6.;
      float a = ditherStep(s*.62, 6.); vec3 c = vec3(0.); vec4 g = at(m);
      if (g.g > 0. && g.r < .5) { float h = step(.5, fract((p.x + p.y)*.0625 - time*1.6)); float f = .35 + .5*step(.5, fract(time*(3. + 5.*(1. - g.g)))); c = vec3(.86,.36,1.)*h*f; a = max(a, .4 + .5*h); }
      gl_FragColor = vec4(c, a); }`)

  // 終點法陣：自己的人帶著鑰匙時會大亮
  const goals = GOAL.map((cell, i) => {
    const s = spot(cell)
    const power = { value: 0 }
    const m = quad(1.5, 1.5, 4, { c: tint(TINT[i]), l: tint(LIGHT[i]), power }, `void main(){ vec2 q = floor(p) + .5; float r = length(q)/26.; float a = atan(q.y, q.x); if (r > 1.) discard;
      float ring = step(.86, r) + step(.62, r)*step(r, .7); float spin = step(.55, abs(sin(a*3. + time*(1. + power*4.))))*step(.7, r)*step(r, .86); float star = step(abs(fract(a/6.2832*4. + time*.12) - .5)*2.*r, .16)*step(r, .62);
      float v = clamp(ring + spin*.7 + star*.8, 0., 1.)*(.55 + .45*power) + (.12 + .28*power*(.5 + .5*sin(time*9. - r*8.)))*(1. - r); v = ditherStep(v, 5.);
      gl_FragColor = vec4(mix(c, l, power*.6 + ring*.2)*v, v*.6); }`)
    m.position.set(s.x, s.y, 0)
    // 兩側燈柱立在外牆邊
    const lamps = [0.8, -0.8].map((dy) => kit.sprite(sheet, { z: order(s.y + dy) + 0.6 }).frame(`goal${i + 1}`).at(s.x + (s.x > 0 ? 0.8 : -0.8), s.y + dy))
    const beam = quad(1.3, 3.4, 338, { l: tint(LIGHT[i]), power }, `void main(){ float x = abs(p.x)/26., y = p.y/136. + .5; float n = fbm(vec2(p.x*.12, p.y*.03 - time*3.)); float v = (1. - x*x)*(1. - y)*(.45 + n*.7)*power; v = ditherStep(v*.75, 6.); if (v <= 0.) discard; gl_FragColor = vec4(l*v, 0.); }`)
    beam.position.set(s.x, s.y + 1.5, 0)
    const arrow = quad(0.7, 0.6, 345, { l: tint(TINT[i]) }, 'void main(){ float d = abs(p.x) - (p.y + 11.)*.62; if (d > 0. || p.y > 9.) discard; gl_FragColor = vec4(d > -2.2 || p.y > 7. ? vec3(.06,.03,.12) : l, 1.); }')
    return { ...s, power, lamps, beam, arrow }
  })

  // 傳送陣
  const ports = [0, 1].map(() => {
    const ring = kit.sprite(sheet, { z: 5 }).frame('ringp')
    const m = quad(1, 1, 4, {}, `void main(){ vec2 q = floor(p) + .5; float r = length(q)/17.; if (r > 1.) discard; float a = atan(q.y, q.x) + time*2.6 + (1. - r)*5.; float n = vnoise(vec2(cos(a), sin(a))*r*4. + time*.5);
      float v = ditherStep(n*.8 + (1. - r)*.6, 5.); vec3 c = v < .5 ? mix(vec3(.10,.04,.30), vec3(.55,.20,.95), v*2.) : mix(vec3(.55,.20,.95), vec3(1.,.85,1.), v*2. - 1.); gl_FragColor = vec4(c, 1.); }`)
    return { ring, m, x: 0, y: 0 }
  })

  // 石柱固定，牆依編號對應，換回合時重複使用
  for (let c = 0; c < COLS - 1; c += 1) {
    for (let r = 0; r < ROWS - 1; r += 1) {
      const y = cellY(r) + PITCH / 2
      kit.sprite(sheet, { z: order(y) }).frame((c * 7 + r * 5) % 11 ? 'postA' : 'postB').at(cellX(c) + PITCH / 2, y)
    }
  }
  const walls = []
  const rubble = []
  const shards = []
  let maze = null
  function bind(sim, instant) {
    maze = sim.maze
    maze.edges.forEach((e, i) => {
      walls[i] ??= { s: kit.sprite(sheet, { z: order(e.y) }).show(false), h: 0, delay: 0, kind: '' }
      rubble[i] ??= kit.sprite(sheet, { z: 6 }).at(e.x, e.y)
      rubble[i].frame(e.vertical ? 'vX' : 'hX').show(false)
      const w = walls[i]
      w.s.at(e.x, e.y)
      w.h = instant && e.closed ? 1 : 0
      w.delay = instant ? 0 : Math.hypot(e.x, e.y) * 0.06
      w.kind = ''
    })
    maze.shards.forEach((s, i) => {
      shards[i] ??= kit.sprite(sheet, { z: 100 })
      shards[i].mesh.renderOrder = order(s.y)
    })
    ports.forEach((p, i) => {
      Object.assign(p, spot(maze.portals[i]))
      p.ring.at(p.x, p.y + 0.12)
      p.m.position.set(p.x, p.y + 0.14, 0)
    })
  }

  let next = 0
  let night = 0
  return {
    sheet, goals, ports, bind,
    broken(e) { walls[e.id].h = 0; rubble[e.id].show(true) },
    update(sim, dt, time) {
      if (sim.maze !== maze) bind(sim, false)
      quads.forEach((m) => { m.material.uniforms.time.value = time })
      const heat = sim.sudden || (sim.left < 30 && sim.phase === 'fight') ? 1 : 0
      hot.value += (heat - hot.value) * (1 - Math.exp(-dt * 1.5))
      const sink = sim.stage === 'after' && sim.stageLeft < 0.55
      grid.fill(0)
      const put = (i, j, h, warn = 0) => { const k = (j * GW + i) * 4; grid[k] = h * 255; grid[k + 1] = warn * 255 }
      for (let i = 0; i < GW; i += 1) for (let j = 0; j < GH; j += 1) if ((i % 2 === 0 && j % 2 === 0) || i === 0 || j === 0 || i === GW - 1 || j === GH - 1) put(i, j, 1)
      maze.edges.forEach((e, i) => {
        const w = walls[i]
        w.delay -= dt
        const up = e.closed && !sink && w.delay <= 0
        // 變出的牆衝得最快，迷宮變形較沉重
        const rate = e.owner >= 0 ? 13 : 5.5
        w.h = up ? Math.min(1, w.h + dt * rate) : Math.max(0, w.h - dt * (sink ? 3 : 5))
        if (e.closed) {
          const kind = e.owner >= 0 ? String(e.owner + 1) : e.crack ? 'C' : (e.c * 3 + e.r * 5) % 8 === 0 ? 'B' : 'A'
          if (kind !== w.kind) { w.kind = kind; w.s.frame((e.vertical ? 'v' : 'h') + kind) }
        }
        w.s.show(w.h > 0.02 && !!w.kind)
        const back = w.h < 1 ? 1 + Math.sin(w.h * Math.PI) * 0.18 : 1
        w.s.u.scale.value.set(1, w.h * back)
        const warn = e.warn > 0 ? Math.max(0.05, Math.min(1, e.warn / 1.6)) : 0
        const blink = Math.floor(time * (6 + (1 - warn) * 14)) % 2
        w.s.at(e.x + (warn && e.closed ? (Math.floor(time * 40) % 2 ? 0.026 : -0.026) : 0), e.y)
        const dying = e.owner >= 0 && e.left < 1.2 ? (Math.floor(time * 14) % 2) * 0.5 : 0
        w.s.flash(warn ? '#d86aff' : '#ffffff', warn && e.closed ? 0.18 + blink * 0.3 : dying)
        put(e.vertical ? e.c * 2 + 2 : e.c * 2 + 1, e.vertical ? e.r * 2 + 1 : e.r * 2 + 2, w.h, e.closed ? 0 : warn)
      })
      gridTex.needsUpdate = true
      maze.shards.forEach((s, i) => {
        const on = s.wait <= 0 && !sink
        shards[i].show(on)
        if (on) shards[i].frame('gem', Math.floor(time * 9 + i * 1.7)).at(s.x, s.y + 0.16 + Math.sin(time * 3 + i) * 0.06)
      })
      goals.forEach((g, i) => {
        const on = sim.key.holder === i || (!!sim.key.scored && sim.runners[i].state === 'win')
        g.power.value += ((on ? 1 : 0) - g.power.value) * (1 - Math.exp(-dt * 8))
        g.beam.visible = g.power.value > 0.03
        g.arrow.visible = on && !sim.key.scored
        g.arrow.position.set(g.x, stage.snap(g.y + 1.45 + Math.abs(Math.sin(time * 6)) * 0.25), 0)
        stage.light(g.x, g.y + 0.3, TINT[i], 3 + g.power.value * 1.5, 0.45 + g.power.value * 0.6)
      })
      // 夜色偏藍，倒數時轉紅
      const h = hot.value
      // 暗夜回合只剩人、鑰匙、道具與終點的光
      night += ((sim.twist === 'dark' && sim.stage !== 'after' ? 1 : 0) - night) * (1 - Math.exp(-dt * 3))
      const n = 1 - night * 0.8
      stage.uniforms.ambient.value.setRGB((0.88 + h * 0.2) * n, (0.86 - h * 0.08) * n, (1 - h * 0.12) * (n + night * 0.12))
      next -= dt
      while (next < 0) {
        next += 0.12
        fx.dot({ x: fx.R(-13, 13), y: fx.R(-7, 7), vx: fx.R(-0.2, 0.2), vy: fx.R(0.2, 0.7), sway: 1.5, life: fx.R(1.5, 3), size: 1.4, ramp: h > 0.5 ? 'fire' : 'violet', glow: 0.8 })
        for (const p of ports) fx.gather(p.x, p.y + 0.1, 'violet', 0.6, 1)
      }
    }
  }
}
