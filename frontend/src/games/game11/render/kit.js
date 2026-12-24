// 共用小工具：場地座標換算、著色方塊、物件池。
// 規則用「場地單位、y 向下」，像素舞台用「公尺、y 向上」；換算只在這裡做。
import { GLSL } from '@/shared/pixel/stage'
import { TILE } from '../maps.js'

export const TAU = Math.PI * 2
export const mx = (x) => x / TILE
export const my = (y) => -y / TILE
export const lerp = (a, b, k) => a + (b - a) * k
export const TEAMS = [
  { main: '#ff4a4a', light: '#ffb070', ramp: 'fire', top: '#ffe0a0', bottom: '#ff5a3a' },
  { main: '#3f9dff', light: '#8fe9ff', ramp: 'ice', top: '#e8fbff', bottom: '#4aa8ff' }
]
export const ITEMS = {
  triple: { name: '散彈', color: '#ff9a3c', ramp: 'gold' },
  pierce: { name: '貫通砲', color: '#b47aff', ramp: 'violet' },
  homing: { name: '追蹤彈', color: '#ff6a9a', ramp: ['#fff0f6', '#ffa0c4', '#ff4a86', '#a01a5a'] },
  mine: { name: '地雷', color: '#7ad85a', ramp: 'leaf' },
  shield: { name: '護盾', color: '#4ad8f0', ramp: 'ice' },
  repair: { name: '維修', color: '#ffd24a', ramp: 'gold' }
}

export function createQuads(stage) {
  const { THREE, scene, ppm } = stage
  // 以像素為單位的著色方塊；p 是相對中心的像素座標，c 是主色，t 是時間
  function quad(w, h, z, body, uniforms = {}) {
    const extra = Object.entries(uniforms)
    const type = (v) => (v?.isTexture ? 'sampler2D' : v?.isVector2 ? 'vec2' : 'float')
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: {
        t: { value: 0 }, a: { value: 1 }, c: { value: new THREE.Color(1, 1, 1) }, s: { value: new THREE.Vector2(w, h) },
        ...Object.fromEntries(extra.map(([k, v]) => [k, { value: v }]))
      },
      vertexShader: 'varying vec2 p; uniform vec2 s; void main(){ p = position.xy*s; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 p; uniform float t, a; uniform vec3 c; uniform vec2 s; ${extra.map(([k, v]) => `uniform ${type(v)} ${k};`).join('')} ${GLSL} ${body}`
    }))
    m.scale.set(w / ppm, h / ppm, 1)
    m.frustumCulled = false
    m.renderOrder = z
    m.visible = false
    scene.add(m)
    const u = m.material.uniforms
    const api = {
      m, u, mesh: m,
      show(v) { m.visible = v; return api },
      at(x, y, rot = 0) { m.position.set(stage.snap(x), stage.snap(y), 0); m.rotation.z = rot; return api },
      size(sw, sh) { m.scale.set(sw / ppm, sh / ppm, 1); u.s.value.set(sw, sh); return api },
      color(hex) { u.c.value.setStyle(hex, THREE.LinearSRGBColorSpace); return api }
    }
    return api
  }
  return quad
}

// 每幀重新領用的物件池：begin() → take() … → end() 把沒用到的藏起來
export function createPool(make) {
  const list = [make().show(false)] // 先備一個，開打前的暖機才編得到它的著色器
  let n = 0
  return {
    begin() { n = 0 },
    take() {
      if (n === list.length) list.push(make())
      n += 1
      return list[n - 1].show(true)
    },
    end() { for (let i = n; i < list.length; i += 1) list[i].show(false) }
  }
}
