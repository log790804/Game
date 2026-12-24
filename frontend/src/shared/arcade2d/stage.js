// 2D 手繪遊戲的舞台：正交鏡頭、特效、震動與推近。座標單位為公尺，y 向上。
import { gpu } from '@/shared/arcade3d/three'
import { createPaint } from './paint'
import { createFx } from './fx'

export function createStage2d(THREE, canvas, { calm = false, view = [16, 9], center = [0, 0], background = '#cdf5eb' } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: gpu.power })
  renderer.setClearColor(background)
  const scene = new THREE.Scene()
  const camera = new THREE.OrthographicCamera(-8, 8, 4.5, -4.5, -50, 50)
  const paint = createPaint(THREE)
  const fx = createFx(paint, scene)
  const cam = { x: center[0], y: center[1], zoom: 1, trauma: 0, fx: 0, fy: 0, fz: 1, ft: 0 }
  const goal = { x: center[0], y: center[1], zoom: 1 }
  let aspect = 16 / 9
  const stage = {
    THREE, renderer, scene, camera, paint, fx, cam, time: 0,
    add(o) { scene.add(o); return o },
    shake(k) { cam.trauma = Math.min(1, cam.trauma + k * (calm ? 0.25 : 1)) },
    // 短暫推近某一點（必殺技、得分）
    focus(x, y, seconds, zoom = 1.5) { if (!calm) Object.assign(cam, { fx: x, fy: y, ft: seconds, fz: zoom }) },
    // 平常的鏡頭目標；不呼叫就固定在 center
    look(x, y, zoom = 1) { Object.assign(goal, { x, y, zoom }) },
    resize(w, h, ratio) {
      renderer.setPixelRatio(ratio)
      renderer.setSize(w, h, false)
      aspect = w / h
    },
    render(dt, real = dt) {
      stage.time += dt
      cam.ft -= real
      const on = cam.ft > 0
      const k = 1 - Math.exp(-real * (on ? 13 : 5))
      cam.x += ((on ? cam.fx : goal.x) - cam.x) * k
      cam.y += ((on ? cam.fy : goal.y) - cam.y) * k
      cam.zoom += ((on ? cam.fz : goal.zoom) - cam.zoom) * k
      cam.trauma = Math.max(0, cam.trauma - real * 1.9)
      const s = cam.trauma ** 2 * 0.32
      const n = performance.now() / 1000
      // 保證 view 範圍一定完整可見
      const hh = Math.max(view[1], view[0] / aspect) / 2 / cam.zoom
      Object.assign(camera, { left: -hh * aspect, right: hh * aspect, top: hh, bottom: -hh })
      camera.updateProjectionMatrix()
      camera.position.set(cam.x + Math.sin(n * 71) * s, cam.y + Math.sin(n * 83 + 2) * s, 0)
      camera.rotation.z = Math.sin(n * 59) * cam.trauma ** 2 * 0.015
      fx.update(dt)
      renderer.render(scene, camera)
    },
    dispose() {
      scene.traverse((o) => { o.geometry?.dispose(); o.material?.uniforms?.map?.value?.dispose(); o.material?.dispose() })
      renderer.dispose()
      renderer.forceContextLoss()
    }
  }
  return stage
}
