// 夜景分層：天空、城市、飄雲與兩側的工地。樓越高，城市越往下沉。
import { GLSL } from '@/shared/pixel/stage'
import { picture } from './art'

export function createWorld(kit, stage, fx) {
  const { THREE, scene, ppm } = stage
  // [圖, 視差, 高度偏移, 圖高（公尺）]
  const layers = [[kit.image(picture('mid'), 1040, 300, { z: -40 }), 0.1, 0.5, 7.5], [kit.image(picture('near'), 1040, 260, { z: -20 }), 0.24, -1.1, 6.5]]
  const quad = (z, body, uniforms = {}) => {
    const decl = Object.keys(uniforms).map((k) => `uniform ${uniforms[k].value?.isVector3 ? 'vec3' : 'float'} ${k};`).join('')
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { t: { value: 0 }, lift: { value: 0 }, hot: { value: 0 }, s: { value: new THREE.Vector2() }, ...uniforms },
      vertexShader: 'varying vec2 p; uniform vec2 s; void main(){ p = position.xy*s; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 p; uniform float t, lift, hot; uniform vec2 s; ${decl} ${GLSL} ${body}`
    }))
    m.frustumCulled = false
    m.renderOrder = z
    scene.add(m)
    return { m, u: m.material.uniforms, put(x, y, w, h) { m.position.set(x, y, 0); m.scale.set(w, h, 1); m.material.uniforms.s.value.set(w * ppm, h * ppm) } }
  }
  // 高空：抖色漸層加閃爍星星，衝刺時轉成紅紫色
  const sky = quad(-50, `void main(){ vec2 q = floor(p); vec2 moon = vec2(mx, my); float k = ditherStep(q.y/s.y + .5 + lift*.004, 9.); vec3 c = mix(vec3(.25,.17,.42), vec3(.07,.05,.19), k); c = mix(c, c*vec3(1.7,.8,.9), hot);
    vec2 g = floor((q + vec2(0., lift*3.))/3.); float h = hash(g); if (h > .9965) c += (.35 + .5*step(.5, fract(h*917. + t*.4)))*vec3(.9,.92,1.);
    vec2 mp = (q - moon)/46.; float r = length(mp); if (r < 1.) { float sh = length(mp + vec2(.35, -.3)) + bayer(gl_FragCoord.xy)*.14; c = sh < .5 ? vec3(1.,.96,.88) : sh < .85 ? vec3(.98,.86,.88) : sh < 1.1 ? vec3(.86,.70,.86) : vec3(.64,.48,.80);
      float cr = min(min(length(mp - vec2(-.3,.2))/.18, length(mp - vec2(.3,-.25))/.24), min(length(mp - vec2(.1,.5))/.12, length(mp - vec2(-.35,-.45))/.15)); if (cr < 1.) c *= .88; }
    else c += vec3(.16,.12,.24)*step(.5, ditherStep(1.5 - r*.75, 5.)); gl_FragColor = vec4(c, 1.); }`, { mx: { value: 0 }, my: { value: 0 } })
  // 雲層：升高時依序穿過
  const clouds = [[-30, 0.05, 9, 0.5], [-28, 0.09, 13, 1.1]].map(([z, par, y, sp]) => {
    const q = quad(z, `void main(){ vec2 q = floor(p); float x = q.x + floor(t*sp*10.); float h = fbm(vec2(x*.011, sp*7. + t*.02)) + .3*vnoise(vec2(x*.05, sp)); float d = q.y/95. - h*1.1 + .75; if (d > .34 || q.y < -s.y*.5 + 30.*h) discard;
      float k = ditherStep(clamp(1. - d*1.4, 0., 1.), 5.); vec3 c = mix(vec3(.56,.44,.78), vec3(.20,.14,.36), k); float a = smoothstep(-s.y*.5, -s.y*.1, q.y)*.85; a = ditherStep(a, 5.); gl_FragColor = vec4(c*a, a); }`, { sp: { value: sp } })
    return { q, par, y }
  })
  // 兩側地面與地基
  const grounds = [0, 1].map((id) => quad(-6, `void main(){ vec2 q = floor(p + s*.5); float y = s.y - 1. - q.y; float x = q.x - s.x*.5; vec3 c = vec3(.09,.06,.17);
    if (y < 14.) c = mod(q.x, 40.) < 2. || y > 11. ? vec3(.16,.11,.28) : vec3(.27,.21,.42); if (y < 3.) c = vec3(.5,.42,.68);
    else if (y > 14.) { vec2 b = vec2(q.x + mod(floor(y/9.), 2.)*12., y); c = mod(b.x, 24.) < 1. || mod(b.y, 9.) < 1. ? vec3(.07,.045,.14) : vec3(.12,.085,.22) + .02*hash(floor(b/vec2(24., 9.))); }
    if (abs(x) < 112. && y < 20.) { c = tint*(y < 4. ? 1.25 : y < 9. ? 1. : .6); if (y > 9.) c = mod(x + y, 28.) < 14. ? vec3(1.,.77,.24) : vec3(.10,.07,.18); if (abs(x) > 109. || y > 17.) c = vec3(.08,.05,.15); }
    gl_FragColor = vec4(c, 1.); }`, { tint: { value: new THREE.Vector3(...(id ? [0.29, 0.66, 1] : [1, 0.35, 0.35])) } }))
  let hot = 0
  let mote = 0
  return {
    update(sim, dt, time, { sides, sy, sx, halfW, halfH }) {
      hot += ((sim.rush ? 1 : 0) - hot) * (1 - Math.exp(-dt * 1.5))
      const lift = ((sides[0].beam ?? 8) + (sides[1].beam ?? 8)) / 2 - 8
      sky.put(0, 0, halfW * 2 + 1, halfH * 2 + 1)
      sky.u.mx.value = Math.round(halfW * ppm * 0.95)
      sky.u.my.value = Math.round(halfH * ppm * 0.22 - lift * 1.2)
      for (const [img, par, y, h] of layers) img.at(0, stage.snap(-halfH + h / 2 + y - lift * par))
      for (const c of clouds) c.q.put(0, stage.snap(c.y - lift * c.par * 4), halfW * 2 + 1, 6)
      grounds.forEach((g, id) => {
        const top = sy(id, 0)
        g.m.visible = top > -halfH - 0.5
        const w = halfW - 0.3
        g.put(sx(id, 0), top - 4, w, 8)
      })
      for (const q of [sky, ...clouds.map((c) => c.q)]) { q.u.t.value = time; q.u.lift.value = lift; q.u.hot.value = hot }
      stage.uniforms.ambient.value.setRGB(1 + hot * 0.1, 1 - hot * 0.06, 1 - hot * 0.08)
      // 風向用飄過的光點表示
      mote -= dt
      while (mote < 0) {
        mote += 0.09
        fx.dot({ x: fx.R(-halfW, halfW), y: fx.R(-halfH, halfH), vx: sim.wind * 3 + fx.R(-0.3, 0.3), vy: fx.R(0.1, 0.6) * (1 + hot * 3), sway: 1, life: fx.R(1.2, 2.6), size: 1.6, streak: Math.abs(sim.wind) > 1 ? 0.05 : 0, ramp: hot > 0.5 ? 'fire' : 'violet', glow: 0.5 })
      }
    }
  }
}
