// 像素舞台：先把世界畫到低解析畫布（1 公尺 = ppm 像素），再銳利放大到螢幕並加光暈。
// 座標單位為公尺，y 向上。所有材質都直接輸出 sRGB 顏色，不經過色彩空間轉換。
import { gpu } from '@/shared/arcade3d/three'

const LIGHTS = 8
// 外殼用畫布找到對應的舞台，開打前先暖機
const stages = new WeakMap()
export const warmStage = (canvas) => stages.get(canvas)?.warm()

// 等著色器編譯完成；瀏覽器支援時在背景進行，不卡住畫面。最多等 limit 毫秒，免得一直停在載入中
export async function programsReady(renderer, limit = 8000) {
  const end = performance.now() + limit
  while (performance.now() < end && renderer.info.programs.some((p) => !p.isReady())) await new Promise((ok) => setTimeout(ok, 10))
}

// 共用 GLSL：4x4 抖色與雜訊
export const GLSL = `
  float bayer(vec2 p){ vec2 q = floor(mod(p, 4.)); float a = mod(q.x,2.), b = mod(q.y,2.), c = floor(q.x/2.), d = floor(q.y/2.);
    return (mod(c+d,2.)*2.+d)/16. + (mod(a+b,2.)*2.+b)/4. - .47 + .0; }
  float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
  float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
  float fbm(vec2 p){ return vnoise(p)*.55 + vnoise(p*2.1+7.)*.3 + vnoise(p*4.3+3.)*.15; }
  float ditherStep(float v, float n){ return floor(clamp(v,0.,1.)*n + bayer(gl_FragCoord.xy) + .5)/n; }`

export function createPixelStage(THREE, canvas, { ppm = 40, minView = 330, maxView = 500, calm = false, bloom = 0.42, buffer = [1024, 600] } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: gpu.power })
  renderer.autoClear = false
  const scene = new THREE.Scene()
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -100, 100)
  // 低解析畫布的上限；直式畫面需要看得更高時可以加大
  const [RW, RH] = buffer
  const target = (w, h) => new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter })
  const world = target(RW, RH)
  const glowA = target(RW / 4, RH / 4)
  const glowB = target(RW / 4, RH / 4)

  // 即時光源：受擊、爆炸與劍光會照亮角色與地形
  const lightPos = { value: Array.from({ length: LIGHTS }, () => new THREE.Vector4()) }
  const lightCol = { value: Array.from({ length: LIGHTS }, () => new THREE.Color(0, 0, 0)) }
  const ambient = { value: new THREE.Color(1, 1, 1) }
  const lights = []

  const quad = new THREE.PlaneGeometry(2, 2)
  const post = new THREE.Scene()
  const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const pass = (uniforms, fragmentShader) => new THREE.ShaderMaterial({
    uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader
  })
  const blurMat = pass({ map: { value: null }, dir: { value: new THREE.Vector2() }, area: { value: new THREE.Vector2(1, 1) }, cut: { value: 0 } }, `
    varying vec2 v; uniform sampler2D map; uniform vec2 dir, area; uniform float cut;
    void main(){ vec3 c = vec3(0.); float w = 0.;
      for (int i = -5; i <= 5; i++){ float k = exp(-float(i*i)*.09); vec3 s = texture2D(map, min(v*area + dir*float(i), area - .001)).rgb;
        if (cut > 0.) { float m = max(s.r, max(s.g, s.b)); s *= smoothstep(cut, 1.05, m); }
        c += s*k; w += k; }
      gl_FragColor = vec4(c/w, 1.); }`)
  const outMat = pass({
    map: { value: world.texture }, glow: { value: glowA.texture }, size: { value: new THREE.Vector2() }, full: { value: new THREE.Vector2(RW, RH) }, off: { value: new THREE.Vector2() },
    scale: { value: 1 }, bloom: { value: bloom }, vig: { value: 0.32 }, flash: { value: new THREE.Vector4(1, 1, 1, 0) }, split: { value: 0 }
  }, `varying vec2 v; uniform sampler2D map, glow; uniform vec2 size, full, off; uniform float scale, bloom, vig, split; uniform vec4 flash;
    vec3 px(vec2 t){ vec2 s = floor(t + .5); return texture2D(map, (s + clamp((t - s)*scale, -.5, .5))/full).rgb; }
    void main(){ vec2 t = v*size + 1. + off; vec3 c = px(t);
      if (split > .01) { c.r = px(t + vec2(split, 0.)).r; c.b = px(t - vec2(split, 0.)).b; }
      vec3 g = texture2D(glow, t/(size + 2.)).rgb; c = 1. - (1. - c)*(1. - g*bloom);
      vec2 q = v - .5; c *= 1. - vig*smoothstep(.12, .62, dot(q, q)*1.7);
      gl_FragColor = vec4(mix(c, flash.rgb, flash.a), 1.); }`)
  const postQuad = new THREE.Mesh(quad, outMat)
  postQuad.frustumCulled = false
  post.add(postQuad)
  const run = (mat, to, w, h) => {
    postQuad.material = mat
    renderer.setRenderTarget(to)
    if (to) { to.viewport.set(0, 0, w, h); renderer.setRenderTarget(to) }
    renderer.render(post, postCam)
  }

  const loader = new THREE.TextureLoader()
  const loads = []
  const images = []
  let disposed = false
  let aspect = 16 / 9
  let outH = 1
  const cam = { x: 0, y: 3, view: 360, trauma: 0, fx: 0, fy: 0, ft: 0, fz: 1, flash: 0, split: 0 }
  const goal = { x: 0, y: 3, view: 360, rate: 4.5 }

  const stage = {
    THREE, renderer, scene, camera, ppm, cam, time: 0, vw: 640, vh: 360,
    uniforms: { lightPos, lightCol, ambient },
    // 載入像素圖：最近點取樣、不做色彩轉換
    texture(url) {
      let t
      loads.push(new Promise((ok, bad) => { t = loader.load(url, ok, undefined, () => bad(new Error(`圖片載入失敗：${url}`))) }))
      images.push(t)
      return stage.prepare(t)
    },
    prepare(t) {
      Object.assign(t, { magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter, generateMipmaps: false, colorSpace: THREE.NoColorSpace, premultiplyAlpha: false })
      return t
    },
    loaded: () => Promise.all(loads),
    // 特效平常是隱藏的，著色器和圖片要到第一次出現才會編譯、上傳，結果第一次出招或中招就卡一下。
    // 開打前把所有東西都畫一次，之後就不會再停頓。
    async warm() {
      const hidden = []
      const culled = []
      scene.traverse((o) => {
        if (!o.visible) { hidden.push(o); o.visible = true }
        if (o.frustumCulled) { culled.push(o); o.frustumCulled = false }
      })
      try {
        renderer.setRenderTarget(world)
        renderer.compile(scene, camera)
        await programsReady(renderer)
        if (disposed) return
        images.forEach((t) => renderer.initTexture(t))
        renderer.setRenderTarget(world)
        renderer.render(scene, camera)
      } finally {
        hidden.forEach((o) => { o.visible = false })
        culled.forEach((o) => { o.frustumCulled = true })
      }
      renderer.setRenderTarget(world)
      renderer.clear()
      blurMat.uniforms.map.value = world.texture
      run(blurMat, glowA, 4, 4)
      run(outMat, null)
    },
    shake(k) { cam.trauma = Math.min(1, cam.trauma + k * (calm ? 0.25 : 1)) },
    flash(k, color = '#ffffff') { if (!calm) { cam.flash = Math.max(cam.flash, k); outMat.uniforms.flash.value.set(...new THREE.Color().setStyle(color, THREE.LinearSRGBColorSpace).toArray(), 0) } },
    split(k) { if (!calm) cam.split = Math.max(cam.split, k) },
    // 短暫推近（必殺技、完美格擋）；zoom 小於 1 為放大
    focus(x, y, seconds, zoom = 0.7) { if (!calm) Object.assign(cam, { fx: x, fy: y, ft: seconds, fz: zoom }) },
    look(x, y, view, rate = 4.5) { Object.assign(goal, { x, y, view: Math.max(minView, Math.min(maxView, view)), rate }) },
    // 一次性光源：radius 公尺、life 秒；life 為 0 只亮一格
    light(x, y, color, radius, power = 1, life = 0) {
      const c = new THREE.Color().setStyle(color, THREE.LinearSRGBColorSpace)
      lights.push({ x, y, c, r: radius, p: power, life, max: life || 1 })
    },
    snap: (v) => Math.round(v * ppm) / ppm,
    resize(w, h, ratio) {
      renderer.setPixelRatio(ratio)
      renderer.setSize(w, h, false)
      aspect = w / h
      outH = h * ratio
    },
    render(dt, real = dt) {
      stage.time += dt
      cam.ft -= real
      const on = cam.ft > 0
      const k = 1 - Math.exp(-real * (on ? 13 : goal.rate))
      cam.x += ((on ? cam.fx : goal.x) - cam.x) * k
      cam.y += ((on ? cam.fy : goal.y) - cam.y) * k
      cam.view += ((on ? Math.max(210, goal.view * cam.fz) : goal.view) - cam.view) * k
      cam.trauma = Math.max(0, cam.trauma - real * 1.9)
      cam.flash = Math.max(0, cam.flash - real * 6)
      cam.split = Math.max(0, cam.split - real * 14)
      const s = cam.trauma ** 2 * 0.3
      const n = performance.now() / 1000
      const cx = cam.x + Math.sin(n * 71) * s
      const cy = cam.y + Math.sin(n * 83 + 2) * s
      const vh = Math.min(RH - 4, cam.view, (RW - 4) / aspect)
      const vw = vh * aspect
      stage.vw = vw
      stage.vh = vh
      // 鏡頭對齊整數像素，剩下的小數在放大時補上，捲動才平滑又不閃爍
      const w = 2 * Math.ceil(vw / 2 + 1)
      const h = 2 * Math.ceil(vh / 2 + 1)
      const gx = Math.floor(cx * ppm)
      const gy = Math.floor(cy * ppm)
      stage.x = gx / ppm
      stage.y = gy / ppm
      Object.assign(camera, { left: -w / 2 / ppm, right: w / 2 / ppm, top: h / 2 / ppm, bottom: -h / 2 / ppm })
      camera.updateProjectionMatrix()
      camera.position.set(stage.x, stage.y, 0)
      stage.onCamera?.(stage.x, stage.y)

      lights.sort((a, b) => b.p * b.r * (b.life / b.max || 1) - a.p * a.r * (a.life / a.max || 1))
      for (let i = 0; i < LIGHTS; i += 1) {
        const l = lights[i]
        lightPos.value[i].set(l?.x ?? 0, l?.y ?? 0, l?.r ?? 1, 0)
        if (l) lightCol.value[i].copy(l.c).multiplyScalar(l.p * (l.life > 0 ? l.life / l.max : 1))
        else lightCol.value[i].setRGB(0, 0, 0)
      }
      for (let i = lights.length - 1; i >= 0; i -= 1) { lights[i].life -= dt || 0.0001; if (lights[i].life <= 0) lights.splice(i, 1) }

      world.viewport.set(0, 0, w, h)
      world.scissor.set(0, 0, w, h)
      world.scissorTest = true
      renderer.setRenderTarget(world)
      renderer.clear()
      renderer.render(scene, camera)
      const b = blurMat.uniforms
      const bw = Math.ceil(w / 4)
      const bh = Math.ceil(h / 4)
      b.map.value = world.texture; b.area.value.set(w / RW, h / RH); b.dir.value.set(3 / RW, 0); b.cut.value = 0.74
      run(blurMat, glowB, bw, bh)
      b.map.value = glowB.texture; b.area.value.set(bw / (RW / 4), bh / (RH / 4)); b.dir.value.set(0, 1 / (RH / 4)); b.cut.value = 0
      run(blurMat, glowA, bw, bh)
      const o = outMat.uniforms
      o.size.value.set(vw, vh)
      o.off.value.set(cx * ppm - gx + (w - vw) / 2 - 1, cy * ppm - gy + (h - vh) / 2 - 1)
      o.scale.value = Math.max(1, outH / vh)
      o.flash.value.w = cam.flash
      o.split.value = cam.split
      run(outMat, null)
    },
    dispose() {
      disposed = true
      scene.traverse((m) => {
        m.geometry?.dispose()
        for (const u of Object.values(m.material?.uniforms ?? {})) if (u.value?.isTexture) u.value.dispose()
        m.material?.dispose()
      });
      [world, glowA, glowB, quad, blurMat, outMat].forEach((d) => d.dispose())
      renderer.dispose()
      renderer.forceContextLoss()
    }
  }
  // 光暈貼圖的有效範圍只佔一部分，換算到 0~1
  outMat.fragmentShader = outMat.fragmentShader.replace('texture2D(glow, t/(size + 2.))', 'texture2D(glow, min(t/full, 1.))')
  stages.set(canvas, stage)
  return stage
}
