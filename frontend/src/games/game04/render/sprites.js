// 立牌：3D 場景裡永遠面向鏡頭的像素圖。車輛與動物依視角挑選角度，看起來就像立體模型。
import atlas from './atlas.json'

export const FRAMES = atlas.s

export function createAtlas(THREE, texture) {
  const base = new THREE.PlaneGeometry(1, 1).translate(0.5, 0.5, 0)
  const uniforms = { map: { value: texture }, size: { value: new THREE.Vector2(atlas.w, atlas.h) }, fogColor: { value: new THREE.Color() }, fogNear: { value: 40 }, fogFar: { value: 200 } }
  const material = new THREE.ShaderMaterial({
    uniforms, side: THREE.DoubleSide,
    vertexShader: `attribute vec3 iPos; attribute vec4 iRect, iOff, iCol, iMisc; uniform vec2 size; varying vec2 v; varying vec4 c; varying float dist;
      void main(){
        vec4 m = viewMatrix*vec4(iPos, 1.);
        vec2 p = vec2(iOff.x + position.x*iRect.z, iOff.y + position.y*iRect.w)*iOff.zw;
        p.x *= iMisc.x; p.y -= .8; float s = sin(iMisc.y), k = cos(iMisc.y); p = vec2(p.x*k - p.y*s, p.x*s + p.y*k); p.y += .8;
        m.xy += p; dist = -m.z; c = iCol;
        v = (iRect.xy + vec2(position.x, 1. - position.y)*iRect.zw)/size; v.y = 1. - v.y;
        gl_Position = projectionMatrix*m;
        // 深度往鏡頭拉近一點，車輪才不會被地面切掉
        float z = m.z + iMisc.z; gl_Position.z = (projectionMatrix[2][2]*z + projectionMatrix[3][2])/max(-z, .01)*gl_Position.w;
        if (-z < .5) gl_Position = vec4(0., 0., -9., 1.);
      }`,
    fragmentShader: `uniform sampler2D map; uniform vec3 fogColor; uniform float fogNear, fogFar; varying vec2 v; varying vec4 c; varying float dist;
      void main(){ vec4 t = texture2D(map, v); if (t.a < .5) discard;
        vec3 q = mix(t.rgb*c.rgb, vec3(1.), max(0., c.a)); q = mix(q, fogColor, smoothstep(fogNear, fogFar, dist)*.92); gl_FragColor = vec4(q, 1.); }`
  })

  // 一批立牌；begin() → put()… → end()
  function batch(max) {
    const g = new THREE.InstancedBufferGeometry()
    g.index = base.index
    g.setAttribute('position', base.attributes.position)
    const at = (n, name) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * n), n).setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a }
    const pos = at(3, 'iPos')
    const rect = at(4, 'iRect')
    const off = at(4, 'iOff')
    const col = at(4, 'iCol')
    const misc = at(4, 'iMisc')
    const mesh = new THREE.Mesh(g, material)
    mesh.frustumCulled = false
    let n = 0
    return {
      mesh,
      begin() { n = 0 },
      // sx、sy 為縮放，roll 為畫面上的旋轉，near 為深度拉近的公尺數
      put(name, frame, x, y, z, { sx = 1, sy = 1, flip = 1, roll = 0, near = 0.6, r = 1, g: gg = 1, b = 1, white = 0 } = {}) {
        if (n >= max) return
        const s = FRAMES[name]
        const f = s.f[((frame % s.f.length) + s.f.length) % s.f.length]
        pos.setXYZ(n, x, y, z)
        rect.setXYZW(n, f[0], f[1], f[2], f[3])
        off.setXYZW(n, f[4], f[5], sx / s.ppm, sy / s.ppm)
        col.setXYZW(n, r, gg, b, white)
        misc.setXYZW(n, flip, roll, near, 0)
        n += 1
      },
      end() { g.instanceCount = n; for (const a of [pos, rect, off, col, misc]) a.needsUpdate = true },
      dispose() { g.dispose() }
    }
  }
  return { batch, uniforms, dispose() { base.dispose(); material.dispose() } }
}
