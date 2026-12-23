// 玩具風 3D 素材工具：卡通著色、墨線外框、圓角方塊。
// THREE 由外部傳入（使用 repo 內既有的 public/vendor/three）。

export const COLORS = {
  ink: '#3a2440',
  p1: '#ff5f93', p1Light: '#ffa9c4', p1Dark: '#c93a72',
  p2: '#3f9dff', p2Light: '#a5d3ff', p2Dark: '#2168cf',
  skin: '#ffdcc2', white: '#fff8ee', gold: '#ffd24a', orange: '#ff8a3c',
  grass: '#6fd6a4', grassDark: '#43b088', dirt: '#c9835f', dirtDark: '#96563f', stone: '#8f7fb0'
}

export function createKit(THREE) {
  const ramp = new THREE.DataTexture(new Uint8Array([120, 120, 120, 255, 196, 196, 196, 255, 255, 255, 255, 255]), 3, 1)
  ramp.minFilter = ramp.magFilter = THREE.NearestFilter
  ramp.needsUpdate = true

  const toon = (color, extra = {}) => new THREE.MeshToonMaterial({ color, gradientMap: ramp, ...extra })
  const flat = (color, extra = {}) => new THREE.MeshBasicMaterial({ color, ...extra })

  const inkCache = new Map()
  function inkMaterial(w) {
    if (!inkCache.has(w)) {
      const m = new THREE.MeshBasicMaterial({ color: COLORS.ink, side: THREE.BackSide })
      m.onBeforeCompile = (s) => {
        s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + normalize(normal) * ${w.toFixed(4)};`)
      }
      m.customProgramCacheKey = () => `ink${w}`
      inkCache.set(w, m)
    }
    return inkCache.get(w)
  }

  // 建立帶墨線外框的物件
  function part(geo, mat, { ink = 0.045, shadow = true, pos, rot, scale } = {}) {
    const m = new THREE.Mesh(geo, typeof mat === 'string' ? toon(mat) : mat)
    m.castShadow = shadow
    m.receiveShadow = shadow
    if (ink) m.add(new THREE.Mesh(geo, inkMaterial(ink)))
    if (pos) m.position.set(...pos)
    if (rot) m.rotation.set(...rot)
    if (scale) m.scale.set(...scale)
    return m
  }

  // 連續法線的圓角方塊，外框才不會裂開
  function roundedBox(w, h, d, r, seg = 5) {
    const g = new THREE.BoxGeometry(1, 1, 1, seg * 2, seg * 2, seg * 2)
    const p = g.attributes.position
    const n = g.attributes.normal
    const v = new THREE.Vector3()
    const c = new THREE.Vector3()
    const half = new THREE.Vector3(w / 2, h / 2, d / 2)
    const warp = (t, size) => {
      // 讓頂點集中在圓角附近
      const a = Math.abs(t) * 2
      const inner = 1 - r / size
      return Math.sign(t) * (a < 0.5 ? a * 2 * inner : inner + (a - 0.5) * 2 * (1 - inner)) * size
    }
    for (let i = 0; i < p.count; i += 1) {
      v.set(warp(p.getX(i), half.x), warp(p.getY(i), half.y), warp(p.getZ(i), half.z))
      c.set(
        THREE.MathUtils.clamp(v.x, -half.x + r, half.x - r),
        THREE.MathUtils.clamp(v.y, -half.y + r, half.y - r),
        THREE.MathUtils.clamp(v.z, -half.z + r, half.z - r)
      )
      v.sub(c).normalize()
      n.setXYZ(i, v.x, v.y, v.z)
      v.multiplyScalar(r).add(c)
      p.setXYZ(i, v.x, v.y, v.z)
    }
    return g
  }

  function starShape(points, outer, inner) {
    const s = new THREE.Shape()
    for (let i = 0; i < points * 2; i += 1) {
      const a = (i / (points * 2)) * Math.PI * 2 + Math.PI / 2
      const r = i % 2 ? inner : outer
      if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r)
      else s.moveTo(Math.cos(a) * r, Math.sin(a) * r)
    }
    s.closePath()
    return s
  }

  return { THREE, toon, flat, part, roundedBox, starShape, inkMaterial }
}
