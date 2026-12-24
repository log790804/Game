// 音符軌道：背板、判定光圈、落下的音符、長按光束與干擾效果。
import { GLSL } from '@/shared/pixel/stage'
import { RULES } from '../sim'
import { has, LANES } from '../chart'

export const LANE_W = 1 // 公尺
export const TOP = 3.35
export const HIT = -4.1
const BOTTOM = -5.1
const LANE_COLORS = ['#ff5a9e', '#3fd8ff', '#8cf05a', '#b47aff']
export const LANE_RAMPS = [
  ['#fff0f6', '#ff9cc6', '#ff4a92', '#a81f6a'], ['#f0fdff', '#8fecff', '#2fb8f5', '#1a5fb8'],
  ['#f8ffe8', '#c0ff8a', '#5fd43f', '#2a7a3a'], ['#faf0ff', '#d6b0ff', '#9a5cff', '#4f2aa8']
]
const POOL = 44

export function createLanes(stage, id, tint) {
  const { THREE, scene, ppm } = stage
  const plane = new THREE.PlaneGeometry(1, 1)
  const col = (c) => new THREE.Color().setStyle(c, THREE.LinearSRGBColorSpace)
  const group = new THREE.Group()
  scene.add(group)
  const H = TOP - BOTTOM
  const lanes = LANE_COLORS.map(col)

  function quad(w, h, z, uniforms, decl, body) {
    const m = new THREE.Mesh(plane, new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { s: { value: new THREE.Vector2(w * ppm, h * ppm) }, ...uniforms },
      vertexShader: 'varying vec2 p; uniform vec2 s; void main(){ p = position.xy*s; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 p; uniform vec2 s; ${decl} ${GLSL} ${body}`
    }))
    m.scale.set(w, h, 1)
    m.frustumCulled = false
    m.renderOrder = z
    group.add(m)
    return m
  }

  const u = {
    time: { value: 0 }, beat: { value: 0 }, scroll: { value: 0 }, gap: { value: 60 }, bar: { value: 0 }, combo: { value: 0 }, turn: { value: 0 }, fog: { value: 0 }, beats: { value: 4 },
    flash: { value: new THREE.Vector4() }, held: { value: new THREE.Vector4() }, lc: { value: lanes }, tint: { value: col(tint) }
  }
  const W = LANES * LANE_W + 0.4
  const board = quad(W, H, 30, u, 'uniform float time, beat, scroll, gap, bar, combo, turn, fog, beats; uniform vec4 flash, held; uniform vec3 lc[4], tint;', `
    void main(){ vec2 q = floor(p); float y = q.y + s.y*.5; float x = q.x + s.x*.5 - 8.; float hit = ${((HIT - BOTTOM) * ppm).toFixed(1)};
      float edge = s.x*.5 - abs(q.x + .5);
      if (edge < 8.) { // 金屬外框與隨連擊升高的能量條
        float lv = step(y/s.y, combo); vec3 c = edge < 1. ? vec3(.05,.03,.12) : edge < 2. ? tint*.9 + .1 : edge < 5. ? mix(vec3(.13,.09,.25), mix(tint, vec3(1.,.85,.35), step(.99, combo))*(.75 + .35*beat), lv) : edge < 6. ? tint*.55 : vec3(.05,.03,.12);
        gl_FragColor = vec4(c, 1.); return; }
      int i = int(clamp(x/40., 0., 3.)); vec3 lane = lc[i]; float f = flash[i], hd = held[i]; float lx = mod(x, 40.); float up = max(0., (y - hit)/(s.y - hit));
      vec3 c = mix(vec3(.045,.03,.11), vec3(.085,.05,.18), mod(float(i), 2.));
      c += lane*.05*(1. + beat*.8);
      float d = mod(y - hit + scroll, gap); float strong = step(mod(y - hit + scroll, gap*beats), 2.);
      if (y > hit) c += (d < 1. ? .10 : 0.) + strong*.20;
      c += tint*turn*(.10 + .08*beat);
      float glow = max(f, hd*.75)*pow(1. - up, 1.7)*step(hit - 14., y); c += lane*ditherStep(glow*.85, 6.);
      if (lx < 1. || lx >= 39.) c = lane*.42 + .06;
      // 判定線與光圈
      float dy = abs(y - hit); if (dy < 1.5) c = mix(lane, vec3(1.), .35 + beat*.3);
      vec2 r = vec2(abs(lx - 19.5), dy); float box = max(r.x - 16., r.y - 8.); float bv = max(box, (r.x + r.y - 21.)*.7);
      if (bv < 0.) { c = bv > -2.5 ? mix(lane, vec3(1.), f*.8 + beat*.25) : mix(vec3(.05,.03,.12), lane, .18 + hd*.45 + f*.5); }
      else if (bv < 1.5) c = vec3(.04,.02,.09);
      if (y < hit - 12.) c = mix(vec3(.09,.06,.18), lane*.7, hd*.6) + (y > hit - 14. ? .12 : 0.);
      gl_FragColor = vec4(c, 1.)*mix(.95, 1., step(y, hit)); }`)
  board.position.set(0, (TOP + BOTTOM) / 2, 0)

  // 濃霧：蓋住上半段
  const fog = quad(W - 0.4, H, 36, { time: u.time, a: u.fog }, 'uniform float time, a;', `
    void main(){ vec2 q = floor(p/2.)*2.; float y = q.y/s.y + .5; float n = fbm(vec2(q.x*.022 + time*.25, q.y*.03 - time*.5)); float k = smoothstep(.40, .56, y + (n - .5)*.3)*a; if (k < .5 + bayer(floor(gl_FragCoord.xy/2.))*.5) discard;
      vec3 c = mix(vec3(.16,.08,.30), vec3(.62,.42,.86), ditherStep(n*1.25 - .12, 6.)); gl_FragColor = vec4(c, 1.); }`)
  fog.position.copy(board.position)

  // 音符：切角寶石，charge 為強化、gold 為對決
  const notes = Array.from({ length: POOL }, () => quad(0.9, 0.42, 34, { c: { value: new THREE.Color() }, kind: { value: 0 }, time: u.time }, 'uniform vec3 c; uniform float kind, time;', `
    void main(){ vec2 q = floor(p) + .5; vec2 h = s*.5; vec2 a = abs(q); float cut = a.x + a.y - (h.x + h.y - 5.); if (a.x > h.x || a.y > h.y || cut > 0.) discard;
      float e = min(min(h.x - a.x, h.y - a.y), -cut*.7); vec3 k;
      if (e < 1.) k = vec3(.05,.02,.12); else if (e < 2.6) k = q.y > 0. ? mix(c, vec3(1.), .75) : c*.55; else { float v = q.y/h.y; k = v > .25 ? mix(c, vec3(1.), .32) : v > -.2 ? c : c*.78; }
      float dia = a.x + a.y*1.4; if (dia < 5.5) k = vec3(1.); else if (dia < 7.) k = c*.5;
      float sh = mod(q.x + q.y - time*90., kind > 1.5 ? 70. : 120.); if (sh < 5. && e > 1.) k = mix(k, vec3(1.), .6);
      if (kind > .5 && kind < 1.5 && e > 1. && e < 3.) k = mix(vec3(1.,.9,.4), vec3(1.), step(.5, fract(time*6.)));
      gl_FragColor = vec4(k, 1.); }`))
  const holds = Array.from({ length: 6 }, () => quad(0.5, 1, 33, { c: { value: new THREE.Color() }, on: { value: 0 }, time: u.time }, 'uniform vec3 c; uniform float on, time;', `
    void main(){ float x = abs(floor(p.x) + .5)/(s.x*.5); if (x > 1.) discard; float w = step(.5, fract((p.y - time*(on > .5 ? 90. : 0.))/16.)); vec3 k = x > .82 ? mix(c, vec3(1.), .5) : c*(.5 + .16*w + on*.4); float a = x > .82 ? 1. : .75; gl_FragColor = vec4(k*a, a); }`))
  const all = [...notes, ...holds]
  const laneX = (l) => (l - (LANES - 1) / 2) * LANE_W
  const flash = [0, 0, 0, 0]

  const api = {
    group, W,
    x: (l) => group.position.x + laneX(l),
    get cx() { return group.position.x },
    flash(l, k = 1) { if (l < 0) flash.fill(k); else flash[l] = Math.max(flash[l], k) },
    update(sim, time, dt, clock) {
      const p = sim.players[id]
      const { chart } = sim
      const rush = p.jam?.kind === 'rush' && time > p.jam.from
      const approach = rush ? RULES.approach * 0.5 : RULES.approach
      const speed = (TOP - HIT) / approach
      const phase = Math.max(0, time) / chart.beat
      u.time.value = clock
      u.beat.value = time < 0 ? 0 : (1 - (phase % 1)) ** 2
      // 拍線與音符用同一個速度落下
      u.gap.value = chart.beat * speed * ppm
      u.scroll.value = (time + 12 * chart.beat) * speed * ppm
      u.beats.value = chart.beats
      u.combo.value = Math.min(1, p.combo / 40)
      const info = chart.bars[sim.bar]
      u.turn.value += (((sim.mash || (info && has(info.writer, id)) || (sim.phase === 'pick' && sim.pick.step[id] < 2)) ? 1 : 0) - u.turn.value) * (1 - Math.exp(-dt * 10))
      u.fog.value += ((p.jam?.kind === 'fog' ? 1.6 : 0) - u.fog.value) * (1 - Math.exp(-dt * 7))
      fog.visible = u.fog.value > 0.05
      for (let l = 0; l < LANES; l += 1) flash[l] = Math.max(0, flash[l] - dt * 5.5)
      u.flash.value.fromArray(flash)
      u.held.value.fromArray(p.down.map(Number))

      let n = 0
      let h = 0
      for (const m of all) m.visible = false
      for (const o of p.notes) {
        if (o.t - time > approach) break
        if (o.state === 'done') continue
        const holding = o.state === 'hold' || (o.roll && time >= o.t)
        const y = holding ? HIT : HIT + (o.t - time) * speed
        if (y < BOTTOM + 0.2 || n >= POOL) continue
        const sway = o.roll ? 0 : p.jam?.kind === 'sway' ? Math.sin(clock * 5 + o.t * 6) * 0.42 * Math.min(1, Math.max(0, (y - HIT) / 2.2)) : 0
        const wide = o.duel || o.roll
        const x = wide ? 0 : laneX(o.lane) + sway
        const c = o.roll ? '#ff9a2a' : o.duel ? '#ffc83a' : LANE_COLORS[o.lane]
        if (o.len && h < holds.length) {
          const end = Math.min(TOP, HIT + (o.t + o.len - time) * speed)
          if (end > y) {
            const b = holds[h]
            h += 1
            b.visible = true
            b.position.set(stage.snap(x), stage.snap((y + end) / 2), 0)
            const bw = o.roll ? LANES * LANE_W - 0.2 : 0.5
            b.scale.set(bw, end - y, 1)
            b.material.uniforms.s.value.set(bw * ppm, (end - y) * ppm)
            b.material.uniforms.c.value.copy(col(c))
            b.material.uniforms.on.value = holding ? 1 : 0
          }
        }
        if (holding) continue
        const m = notes[n]
        n += 1
        const w = wide ? LANES * LANE_W - 0.1 : o.big ? 0.98 : 0.9
        const tall = o.big ? 0.64 : 0.45
        m.visible = true
        m.scale.set(w, tall, 1)
        m.position.set(stage.snap(x), stage.snap(y), 0)
        m.material.uniforms.s.value.set(w * ppm, tall * ppm)
        m.material.uniforms.c.value.copy(col(c))
        m.material.uniforms.kind.value = wide ? 2 : o.charged ? 1 : 0
      }
    }
  }
  return api
}
