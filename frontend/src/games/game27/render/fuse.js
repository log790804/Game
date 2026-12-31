// 炸彈與引信。引信是一條往上捲的繩子，剩多少秒就剩多長；火花燒到炸彈就爆。
import { isTouch } from '@/shared/touch/device'
import { RULES } from '../sim'

const N = 30
const STEP = isTouch ? 1.6 : 2.5 // 手機的炸彈就在卷軸下方，引信短一點才不會蓋到字
// 第 i 節的位置（像素，以炸彈頂端為原點）
const at = (i) => [Math.sin(i * 0.42) * (3 + i * 0.28), i * STEP]

export function createBomb(THREE, stage, image) {
  const body = image
  const strip = (w, colors, z) => {
    const pos = []
    const col = []
    for (let i = 0; i < N; i += 1) {
      const [ax, ay] = at(i)
      const [bx, by] = at(i + 1)
      const l = Math.hypot(bx - ax, by - ay)
      const nx = (-(by - ay) / l) * w * 0.5
      const ny = ((bx - ax) / l) * w * 0.5
      const ex = (bx - ax) * 0.15
      const ey = (by - ay) * 0.15
      const c = new THREE.Color().setStyle(colors[i % colors.length], THREE.LinearSRGBColorSpace)
      for (const [x, y] of [[ax + nx - ex, ay + ny - ey], [ax - nx - ex, ay - ny - ey], [bx + nx + ex, by + ny + ey], [bx + nx + ex, by + ny + ey], [ax - nx - ex, ay - ny - ey], [bx - nx + ex, by - ny + ey]]) { pos.push(x / 40, y / 40, 0); col.push(c.r, c.g, c.b) }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: 'attribute vec3 color; varying vec3 c; void main(){ c = color; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec3 c; void main(){ gl_FragColor = vec4(c, 1.); }'
    }))
    m.frustumCulled = false
    m.renderOrder = z
    stage.scene.add(m)
    return m
  }
  const rope = [strip(6, ['#120a24'], 17), strip(3.4, ['#ffe2a0', '#c88a4a'], 18)]
  return {
    // x、y 為公尺；left 為剩餘秒數。回傳火花的位置
    set(x, y, left, { rot = 0, heat = 0, size = 1 } = {}) {
      const n = Math.max(0, Math.min(N, Math.ceil((left / (RULES.fuse + RULES.open)) * N)))
      body.show(true).at(x, y)
      body.u.rot.value = rot
      body.u.scale.value.set(size, size)
      body.flash('#ff3a2a', heat * 0.62)
      const top = [x - Math.sin(rot) * 0.78 * size, y + Math.cos(rot) * 0.78 * size]
      for (const m of rope) {
        m.visible = n > 0
        m.position.set(top[0], top[1], 0)
        m.rotation.z = rot
        m.geometry.setDrawRange(0, n * 6)
      }
      const [ex, ey] = at(n)
      return [top[0] + (ex * Math.cos(rot) - ey * Math.sin(rot)) / 40, top[1] + (ex * Math.sin(rot) + ey * Math.cos(rot)) / 40]
    },
    hide() { body.show(false); rope.forEach((m) => { m.visible = false }) }
  }
}
