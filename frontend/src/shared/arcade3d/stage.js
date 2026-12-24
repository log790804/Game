// 共用 3D 舞台：燈光、鏡頭、震動、特效與自動調降畫質。
// 世界座標 x 向右、y 向上、z 朝向鏡頭。俯視遊戲把棋盤放在 xy 平面，用 tilt 傾斜鏡頭。
import { gpu } from '@/shared/arcade3d/three'
import { COLORS, createKit } from './kit'
import { createFx } from './fx'

export const TINT = [COLORS.p1, COLORS.p2]
export const LIGHT = [COLORS.p1Light, COLORS.p2Light]
export const DARK = [COLORS.p1Dark, COLORS.p2Dark]
export { COLORS }

export function createStage(THREE, canvas, { calm = false, fov = 30, tilt = 0, sky = ['#33296b', '#8a5fae', '#ffab9b'], sun = [6, 12, 16], span = 12, x = 0, y = 0, d = 30 } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: gpu.power })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(fov, 16 / 9, 1, 400)
  const kit = createKit(THREE)
  scene.add(new THREE.HemisphereLight('#fff1f4', '#8a78b5', 1.6))
  const light = new THREE.DirectionalLight('#fff1dc', 2.3)
  light.position.set(...sun)
  light.castShadow = true
  light.shadow.mapSize.set(2048, 2048)
  Object.assign(light.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: 1, far: 60 })
  light.shadow.bias = -0.0006
  light.shadow.normalBias = 0.03
  scene.add(light)

  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { a: { value: new THREE.Color(sky[0]) }, b: { value: new THREE.Color(sky[1]) }, c: { value: new THREE.Color(sky[2]) } },
    vertexShader: 'varying vec4 s; void main(){ s = projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position = s; }',
    fragmentShader: `varying vec4 s; uniform vec3 a, b, c;
      void main(){ float h = s.y/s.w*.5+.5; vec3 k = mix(c, b, smoothstep(0.,.55,h)); k = mix(k, a, smoothstep(.45,1.,h));
        gl_FragColor = vec4(k,1.);
        #include <colorspace_fragment>
      }`
  })
  const dome = new THREE.Mesh(new THREE.SphereGeometry(200, 24, 16), skyMat)
  scene.add(dome)

  const fx = createFx(kit, scene)
  const cam = { x, y, d, tilt, trauma: 0, roll: 0, focus: null }
  const goal = { x, y, d, tilt, rate: 4.5 }
  let size = [1, 1, 1]
  let quality = 1
  let slowFrames = 0

  const stage = {
    THREE, scene, camera, renderer, kit, fx, cam, light, sky: skyMat.uniforms, time: 0,
    // 鏡頭目標；相機會平滑跟上
    look(o) { Object.assign(goal, o) },
    snap() { cam.x = goal.x; cam.y = goal.y; cam.d = goal.d; cam.tilt = goal.tilt },
    shake(n) { cam.trauma = Math.min(1, cam.trauma + n * (calm ? 0.25 : 1)) },
    focus(fx0, fy, seconds, zoom = 0.7) { if (!calm) cam.focus = { x: fx0, y: fy, t: seconds, zoom } },
    // 讓 w × h 的範圍完整入鏡需要的距離
    fit(w, h) {
      const t = Math.tan((fov * Math.PI) / 360)
      return Math.max(w / 2 / t / camera.aspect, h / 2 / t)
    },
    add(o) { scene.add(o); return o },
    // 把 y 向上的模型轉成立在 xy 棋盤上（上方朝鏡頭）
    standing() {
      const outer = new THREE.Group()
      const inner = new THREE.Group()
      inner.rotation.x = Math.PI / 2
      outer.add(inner)
      scene.add(outer)
      return { outer, inner }
    },
    resize(w, h, ratio) {
      size = [w, h, ratio]
      renderer.setPixelRatio(ratio * quality)
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
    },
    render(dt, real) {
      stage.time += dt
      // 電腦跑不動時逐步降低解析度，優先保住流暢度
      slowFrames = real > 1 / 45 ? slowFrames + 1 : Math.max(0, slowFrames - 2)
      if (slowFrames > 60 && quality > 0.5) {
        slowFrames = 0
        quality -= 0.17
        stage.resize(...size)
      }
      let { x: gx, y: gy, d: gd, rate } = goal
      if (cam.focus) {
        cam.focus.t -= real
        gx = cam.focus.x
        gy = cam.focus.y
        gd *= cam.focus.zoom
        rate = 11
        if (cam.focus.t <= 0) cam.focus = null
      }
      const k = 1 - Math.exp(-real * rate)
      cam.x += (gx - cam.x) * k
      cam.y += (gy - cam.y) * k
      cam.d += (gd - cam.d) * k
      cam.tilt += (goal.tilt - cam.tilt) * k
      cam.trauma = Math.max(0, cam.trauma - real * 1.9)
      const s = cam.trauma ** 2 * cam.d * 0.022
      const n = performance.now() / 1000
      const sx = Math.sin(n * 71) * s
      const sy = Math.sin(n * 83 + 2) * s
      camera.position.set(cam.x + sx, cam.y - Math.sin(cam.tilt) * cam.d + sy, Math.cos(cam.tilt) * cam.d)
      camera.lookAt(cam.x + sx, cam.y + sy, 0)
      camera.rotation.z += Math.sin(n * 59) * cam.trauma ** 2 * 0.02
      dome.position.copy(camera.position)
      fx.update(dt)
      renderer.render(scene, camera)
    },
    dispose() {
      scene.traverse((o) => {
        o.geometry?.dispose()
        for (const m of [o.material].flat()) if (m) { m.map?.dispose(); m.dispose() }
      })
      renderer.dispose()
      renderer.forceContextLoss()
    }
  }
  return stage
}

// 依內插係數取得平滑座標
export const lerpPos = (o, a) => [o.px + (o.x - o.px) * a, o.py + (o.y - o.py) * a]
