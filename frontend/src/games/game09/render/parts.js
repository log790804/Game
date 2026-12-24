// 洞口上的鍵帽與炸彈引信圈
import { isTouch } from '@/shared/touch/device'

export const LABELS = [['Q', 'W', 'E', 'A', 'S', 'D', 'Z', 'X', 'C'], ['U', 'I', 'O', 'J', 'K', 'L', 'M', ',', '.']]
const LOOK = [{ face: '#ff5a5a', lit: '#ff9a8a', side: '#a01a3a' }, { face: '#3f8aff', lit: '#8ac4ff', side: '#1a3aa0' }]
const W = 25
const H = 21

export function createKeycaps(stage, kit) {
  const c = document.createElement('canvas')
  c.width = W * 9
  c.height = H * 4
  const x = c.getContext('2d', { willReadFrequently: true })
  const anims = {}
  const box = (color, a, b, w, h) => { x.fillStyle = color; x.fillRect(a, b, w, h) }
  LABELS.forEach((row, id) => row.forEach((label, i) => {
    [0, 1].forEach((down) => {
      const ox = i * W
      const oy = (id * 2 + down) * H
      const o = LOOK[id]
      box('#120a24', ox + 1, oy + 1 + down * 3, W - 3, H - 2 - down * 3)
      box('#120a24', ox, oy + 2 + down * 3, W - 1, H - 4 - down * 3)
      box(o.side, ox + 1, oy + 2 + down * 3, W - 3, H - 4 - down * 3)
      box(o.face, ox + 1, oy + 2 + down * 3, W - 3, H - 8)
      box(o.lit, ox + 1, oy + 2 + down * 3, W - 3, 1)
      const t = document.createElement('canvas')
      t.width = W
      t.height = H
      const g = t.getContext('2d', { willReadFrequently: true })
      const dot = label === ',' || label === '.'
      g.font = `900 ${dot ? 22 : 13}px "Arial Black", Arial, sans-serif`
      g.textAlign = 'center'
      if (!isTouch) g.fillText(label, W / 2 - 0.5, 12.5)
      const px = g.getImageData(0, 0, W, H).data
      for (let b = 0; b < H; b += 1) for (let a = 0; a < W; a += 1) if (px[(b * W + a) * 4 + 3] > 120) box('#ffffff', ox + a, oy + b + 1 + down * 3, 1, 1)
      ;(anims[`${id}${i}`] ??= []).push([ox, oy, W, H, -(W >> 1), H >> 1])
    })
  }))
  const sheet = { map: stage.prepare(new stage.THREE.CanvasTexture(c)), normal: null, w: c.width, h: c.height, anims }
  return {
    make(id, i, z) {
      const s = kit.sprite(sheet, { z })
      s.press = (down) => s.frame(`${id}${i}`, down ? 1 : 0)
      return s.frame(`${id}${i}`)
    }
  }
}

// 引信圈：由上方順時針燒掉，快爆炸時轉紅
export function createFuse(stage, z) {
  const { THREE, scene, ppm } = stage
  const left = { value: 1 }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(68 / ppm, 68 / ppm), new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, uniforms: { left },
    vertexShader: 'varying vec2 p; void main(){ p = (uv - .5)*68.; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
    fragmentShader: `varying vec2 p; uniform float left; void main(){ vec2 q = floor(p) + .5; float r = length(q); if (r < 27. || r > 33.) discard;
      float a = atan(q.x, q.y)/6.2831853; a = a < 0. ? a + 1. : a; bool on = a < left && r > 28. && r < 32.;
      vec3 c = left < .4 ? vec3(1., .23, .29) : vec3(1., .84, .3); gl_FragColor = vec4(on ? (r > 30.5 ? mix(c, vec3(1.), .55) : c) : vec3(.07, .04, .14), 1.); }`
  }))
  m.renderOrder = z
  m.frustumCulled = false
  m.visible = false
  scene.add(m)
  const api = {
    at(x, y) { m.position.set(stage.snap(x), stage.snap(y), 0); return api },
    set(v) { left.value = v; return api },
    show(v) { m.visible = v; return api }
  }
  return api
}
