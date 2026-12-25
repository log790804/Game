import { GLSL } from './stage'

// 著色器畫的小元件：p 為以中心為原點的像素座標，s 為像素大小
export function createQuad(stage) {
  const { THREE, ppm } = stage
  return (w, h, z, uniforms, body) => {
    const u = { t: { value: 0 }, a: { value: 1 }, c: { value: new THREE.Color() }, s: { value: new THREE.Vector2(w, h) } }
    let decl = ''
    for (const [k, v] of Object.entries(uniforms)) { u[k] = { value: v }; decl += `uniform ${v.isTexture ? 'sampler2D' : v.isVector2 ? 'vec2' : v.isColor ? 'vec3' : 'float'} ${k};` }
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: u,
      vertexShader: 'varying vec2 p; uniform vec2 s; void main(){ p = position.xy*s; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 p; uniform float t, a; uniform vec3 c; uniform vec2 s; ${decl} ${GLSL} ${body}`
    }))
    m.scale.set(w / ppm, h / ppm, 1)
    m.visible = false
    m.frustumCulled = false
    m.renderOrder = z
    m.u = u
    stage.scene.add(m)
    return m
  }
}
