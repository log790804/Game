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
  // 高空：地平線粉紫、往上轉深藍，加上捲雲、月亮與三種亮度的星星；衝刺時偏紅
  const sky = quad(-50, `void main(){ vec2 q = floor(p); vec2 moon = vec2(mx, my); float y = q.y/s.y + .5 + lift*.006;
    float n = fbm(vec2(q.x*.006 + t*.006, (q.y + lift*5.)*.022)); float k = y + (n - .5)*.34 + bayer(gl_FragCoord.xy)*.07; k = floor(k*11.)/11.;
    vec3 c = k < .3 ? mix(vec3(.80,.42,.62), vec3(.55,.30,.62), clamp(k/.3, 0., 1.)) : k < .6 ? mix(vec3(.55,.30,.62), vec3(.24,.17,.46), (k - .3)/.3) : mix(vec3(.24,.17,.46), vec3(.07,.06,.22), clamp((k - .6)/.5, 0., 1.));
    float w = fbm(vec2(q.x*.009 - t*.012, (q.y + lift*5.)*.045) + 9.); c = mix(c, c*1.28 + vec3(.05,.03,.06), ditherStep(smoothstep(.54, .74, w), 4.)*.6);
    float m = max(c.r, c.g); c = mix(c, vec3(c.r*1.35 + .06, c.g*.85, c.b*.85), hot);
    vec2 g = q + vec2(0., floor(lift*3.)); float h = hash(g); if (h > .9975 && m < .42) { float b = h > .9994 ? .85 : h > .9986 ? .5 : .28; c += b*(.65 + .35*step(.4, fract(h*7919. + t*.35)))*vec3(.9,.93,1.); }
    vec2 mp = (q - moon)/46.; float r = length(mp); if (r < 1.) { float sh = length(mp + vec2(.35, -.3)) + bayer(gl_FragCoord.xy)*.14; c = sh < .5 ? vec3(1.,.96,.88) : sh < .85 ? vec3(.98,.86,.88) : sh < 1.1 ? vec3(.86,.70,.86) : vec3(.64,.48,.80);
      float cr = min(min(length(mp - vec2(-.3,.2))/.18, length(mp - vec2(.3,-.25))/.24), min(length(mp - vec2(.1,.5))/.12, length(mp - vec2(-.35,-.45))/.15)); if (cr < 1.) c *= .88; }
    else c += vec3(.20,.13,.20)*ditherStep(clamp(1.9 - r, 0., 1.)*.8, 5.);
    gl_FragColor = vec4(c, 1.); }`, { mx: { value: 0 }, my: { value: 0 } })
  // 雲層：升高時依序穿過
  const clouds = [[-30, 0.05, 9, 0.5], [-28, 0.09, 13, 1.1]].map(([z, par, y, sp]) => {
    const q = quad(z, `void main(){ vec2 q = floor(p); float x = q.x + floor(t*sp*10.); float h = fbm(vec2(x*.011, sp*7. + t*.02)) + .3*vnoise(vec2(x*.05, sp)); float d = q.y/95. - h*1.1 + .75; if (d > .34 || q.y < -s.y*.5 + 30.*h) discard;
      float k = ditherStep(clamp(1. - d*1.4, 0., 1.), 5.); vec3 c = mix(vec3(.56,.44,.78), vec3(.20,.14,.36), k); float a = smoothstep(-s.y*.5, -s.y*.1, q.y)*.85; a = ditherStep(a, 5.); gl_FragColor = vec4(c*a, a); }`, { sp: { value: sp } })
    return { q, par, y }
  })
  // 兩側街道與工地，加上兩隊顏色的地基
  const yards = [0, 1].map((id) => { const y = kit.image(picture('yard'), 520, 260, { z: -8, normal: true }); y.u.flip.value = id ? -1 : 1; return y })
  const bases = [0, 1].map((id) => quad(-6, `void main(){ vec2 q = floor(p + s*.5); float y = s.y - 1. - q.y; float x = q.x - s.x*.5; vec3 c = tint*(y < 4. ? 1.25 : y < 9. ? 1. : .6);
    if (y > 9.) c = mod(x + y, 28.) < 14. ? vec3(1.,.77,.24) : vec3(.10,.07,.18); if (abs(x) > s.x*.5 - 3. || y > s.y - 3.) c = vec3(.08,.05,.15); gl_FragColor = vec4(c, 1.); }`, { tint: { value: new THREE.Vector3(...(id ? [0.29, 0.66, 1] : [1, 0.35, 0.35])) } }))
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
      bases.forEach((g, id) => {
        const top = sy(id, 0)
        const x = sx(id, 0)
        const on = top > -halfH - 3.4
        yards[id].show(on).at(stage.snap(x), stage.snap(top - 0.25))
        g.m.visible = on
        g.put(stage.snap(x), stage.snap(top - 0.25), 5.6, 0.5)
        if (on) for (const d of [-5.15, 5.15]) stage.light(x + d, top + 2.3, '#ffb868', 3.6, 0.5 + 0.03 * Math.sin(time * 13 + d))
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
