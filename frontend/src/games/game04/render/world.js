// 賽道場景：地形、石板路、殘牆、燈火與佈景。燈光先烘進頂點顏色，執行時不用即時光源。
import { place, SHOULDER } from '../track.js'
import { THEMES, pixels } from './look.js'
import { createRandom } from '@/shared/arcade/core'

export function createWorld(THREE, { tex, atlas, color }, track) {
  const th = THEMES[track.theme]
  const group = new THREE.Group()
  const own = []
  const keep = (o) => { own.push(o); return o }
  const rnd = createRandom(99 + track.index)
  const pick = (a) => a[(rnd() * a.length) | 0]
  const { n } = track
  const canvasTex = (c, repeat) => {
    const t = keep(new THREE.CanvasTexture(c))
    Object.assign(t, { magFilter: THREE.NearestFilter, minFilter: THREE.NearestMipmapLinearFilter, colorSpace: THREE.NoColorSpace, anisotropy: 4 })
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping
    return t
  }
  const basic = (o) => keep(new THREE.MeshBasicMaterial(o))
  const mesh = (geo, mat) => { const m = new THREE.Mesh(keep(geo), mat); group.add(m); return m }

  const nearest = (x, z, stride = 3) => {
    let best = Infinity
    let bi = 0
    for (let i = 0; i < n; i += stride) { const q = (x - track.x[i]) ** 2 + (z - track.z[i]) ** 2; if (q < best) { best = q; bi = i } }
    return [Math.sqrt(best), bi]
  }
  const edgeAt = (s) => track.w[Math.floor(s / track.step) % n] + SHOULDER
  const heightAt = (x, z, [d, i] = nearest(x, z)) => {
    const far = Math.min(1, Math.max(0, d - track.w[i] - SHOULDER - 3) / 30)
    const hills = Math.sin(x * 0.045 + 1) * Math.cos(z * 0.05) * 3 + Math.sin(x * 0.11 + z * 0.09) * 1.2
    return track.h[i] * (1 - far * 0.6) + (d < track.w[i] ? -0.35 : -0.03) + far * (hills + 2.5)
  }

  // ---- 佈景與光源 ----
  const props = atlas.batch(2600)
  props.begin()
  const lights = []
  const glow = (x, z, c, r, p) => { const q = color(c); lights.push({ x, z, r, c: [q.r * p, q.g * p, q.b * p] }) }
  const shine = (x, z) => {
    const out = th.amb.slice()
    for (const l of lights) { const k = 1 - Math.hypot(x - l.x, z - l.z) / l.r; if (k > 0) for (let c = 0; c < 3; c += 1) out[c] += l.c[c] * k * k }
    return out
  }
  for (let s = 8, q = 0; s < track.len - 6; s += 27, q += 1) {
    const side = q % 2 ? 1 : -1
    const p = place(track, s, side * (edgeAt(s) + 1.5))
    if (nearest(p.x, p.z, 1)[0] < edgeAt(s) + 0.8) continue
    props.put('lamp', 0, p.x, p.y, p.z, { sx: 1.25, sy: 1.25 })
    glow(p.x, p.z, '#ff9a4a', 15, 1.5)
  }
  const taken = []
  const free = (x, z, r) => taken.every((t) => (t[0] - x) ** 2 + (t[1] - z) ** 2 > (t[2] + r) ** 2) && taken.push([x, z, r])
  for (let q = 0; q < 2600; q += 1) {
    const s = rnd() * track.len
    const out = 1.5 + rnd() ** 1.7 * 52
    const c = place(track, s, (rnd() < 0.5 ? -1 : 1) * (edgeAt(s) + out))
    const near = nearest(c.x, c.z, 2)
    const clear = near[0] - track.w[near[1]] - SHOULDER
    if (clear < 1.6) continue
    const y = heightAt(c.x, c.z, near) - 0.08
    const r = rnd()
    const k = 0.8 + rnd() * 0.5
    const put = (name, size, room, light) => {
      if (clear < room || !free(c.x, c.z, room)) return
      const dim = 0.72 + rnd() * 0.28
      props.put(name, 0, c.x, y, c.z, { sx: size * k, sy: size * k, flip: rnd() < 0.5 ? 1 : -1, r: dim, g: dim, b: dim })
      if (light) glow(c.x, c.z, light, 11 * k, 0.9)
    }
    if (r < 0.46) put(th.tree, 1.25, 3, 0)
    else if (r < 0.62) { const m = pick(th.shrooms); put(m, 1.1, 2.7, th.light[m]) } else if (r < 0.76) put(th.crystal, 1.1, 2, th.light[th.crystal])
    else if (r < 0.88) put(pick(['ruinA', 'ruinB']), 1.25, 1.6)
    else if (clear < 30) put(th.tuft, 1.5, 1)
  }
  // 樹樁、牆邊草叢
  for (const p of track.stumps) props.put('stump', 0, p.x, p.y, p.z, { sx: 1.5, sy: 1.5, near: 1.4 })
  for (let s = 0; s < track.len; s += 2.6) {
    for (const side of [-1, 1]) {
      if (rnd() < 0.35) continue
      const p = place(track, s + rnd() * 2, side * (edgeAt(s) - 0.3 - rnd() * 1.1))
      if (nearest(p.x, p.z, 2)[0] < edgeAt(s) - 1.8) continue
      const l = shine(p.x, p.z)
      props.put(th.tuft, 0, p.x, p.y, p.z, { sx: 0.95, sy: 0.8 + rnd() * 0.4, flip: rnd() < 0.5 ? 1 : -1, near: 0.2, r: Math.min(1.7, l[0]), g: Math.min(1.7, l[1]), b: Math.min(1.7, l[2]) })
    }
  }

  // ---- 地形 ----
  const cell = 3.2
  const minX = Math.min(...track.x) - 100
  const minZ = Math.min(...track.z) - 100
  const cx = Math.ceil((Math.max(...track.x) + 100 - minX) / cell)
  const cz = Math.ceil((Math.max(...track.z) + 100 - minZ) / cell)
  const geo = new THREE.PlaneGeometry(cx * cell, cz * cell, cx, cz).rotateX(-Math.PI / 2)
  geo.translate(minX + (cx * cell) / 2, 0, minZ + (cz * cell) / 2)
  const pos = geo.attributes.position
  const col = new Float32Array(pos.count * 3)
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i)
    const z = pos.getZ(i)
    pos.setY(i, heightAt(x, z))
    geo.attributes.uv.setXY(i, x / 6.4, z / 6.4)
    shine(x, z).forEach((v, c) => { col[i * 3 + c] = v * th.ground })
  }
  geo.computeVertexNormals()
  // 坡面朝向月光的一側較亮
  for (let i = 0; i < pos.count; i += 1) { const k = 0.75 + 0.6 * Math.max(-0.4, geo.attributes.normal.getX(i) * 0.9 + geo.attributes.normal.getZ(i) * 0.5) + 0.25; for (let c = 0; c < 3; c += 1) col[i * 3 + c] *= k }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
  mesh(geo, basic({ map: tex[th.grass], vertexColors: true }))

  // ---- 沿賽道的條帶 ----
  function strip(lanes, y, map, us, vLen, tint, o = {}) {
    const p = []
    const u = []
    const c = []
    const idx = []
    const m = lanes(0).length
    const loops = Math.round(track.len / vLen)
    for (let i = 0; i <= n; i += 1) {
      const j = i % n
      lanes(j).forEach((d, q) => {
        const x = track.x[j] - track.tz[j] * d
        const z = track.z[j] + track.tx[j] * d
        p.push(x, track.h[j] + y, z)
        u.push(us ? us[q] : d / 6.4, (i / n) * loops)
        c.push(...shine(x, z).map((v) => v * tint))
        if (i < n && q < m - 1) { const a = i * m + q; idx.push(a, a + 1, a + m, a + 1, a + m + 1, a + m) }
      })
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2))
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3))
    g.setIndex(idx)
    return mesh(g, basic({ map, vertexColors: true, side: THREE.DoubleSide, ...o }))
  }
  strip((j) => [-1, -0.6, -0.2, 0.2, 0.6, 1].map((k) => k * track.w[j]), 0, tex.road, null, 6.4, th.roadK)
  // 路緣：石條嵌著發光符文
  const curb = canvasTex(pixels(24, 64, (g) => {
    g.fillStyle = '#2a2448'; g.fillRect(0, 0, 24, 64)
    for (let y = 0; y < 64; y += 16) { g.fillStyle = '#8a86b8'; g.fillRect(2, y + 1, 20, 14); g.fillStyle = '#b8b4dc'; g.fillRect(2, y + 1, 20, 2); g.fillStyle = '#5c5888'; g.fillRect(2, y + 13, 20, 2) }
    for (const y of [8, 40]) for (let q = -5; q <= 5; q += 1) { const w = 5 - Math.abs(q); g.fillStyle = Math.abs(q) < 3 ? '#ffffff' : th.rune; g.fillRect(12 - w, y + q, w * 2 + 1, 1) }
  }), true)
  for (const s of [-1, 1]) strip((j) => [s * (track.w[j] - 0.35), s * (track.w[j] + 0.75)], 0.045, curb, [0, 1], 6.4, 1.25)

  // ---- 殘牆 ----
  const wall = []
  const at = new THREE.Object3D()
  for (let s = 0; s < track.len; s += 2.35) {
    for (const side of [-1, 1]) {
      const p = place(track, s, side * (edgeAt(s) + 0.45))
      if (nearest(p.x, p.z, 1)[0] < edgeAt(s) - 0.3) continue
      const h = 0.95 + (rnd() < 0.22 ? -0.4 : rnd() * 0.35)
      at.position.set(p.x, p.y + h / 2 - 0.1, p.z)
      at.rotation.set(0, -p.a + (rnd() - 0.5) * 0.06, 0)
      at.scale.set(2.5, h, 0.8)
      at.updateMatrix()
      wall.push([at.matrix.clone(), shine(p.x, p.z)])
    }
  }
  const wallMesh = keep(new THREE.InstancedMesh(keep(new THREE.BoxGeometry(1, 1, 1)), basic({ map: tex.wall }), wall.length))
  wall.forEach(([m, l], i) => { wallMesh.setMatrixAt(i, m); wallMesh.setColorAt(i, new THREE.Color(...l.map((v) => Math.min(1.8, v * 1.25)))) })
  wallMesh.frustumCulled = false
  group.add(wallMesh)

  // ---- 天空：兩層遠景 ----
  const mid = [(minX + cx * cell / 2), (minZ + cz * cell / 2)]
  const tint = new THREE.Color(...th.skyTint)
  const dome = (map, r, h, y, order) => {
    const m = mesh(new THREE.CylinderGeometry(r, r, h, 40, 1, true), basic({ map, color: tint, side: THREE.BackSide, fog: false, depthWrite: false, alphaTest: 0.5 }))
    m.position.set(mid[0], y, mid[1])
    m.renderOrder = order
    m.rotation.y = 1
    return m
  }
  dome(tex.sky, 340, 330, 92, -10)
  dome(tex.mid, 300, 210, 62, -9)

  // ---- 起跑門 ----
  const p0 = place(track, 0)
  const w0 = track.w[0]
  for (const s of [-1, 1]) { const g = place(track, 0, s * (w0 + 2)); props.put('ruinA', 0, g.x, g.y - 0.1, g.z, { sx: 1.55, sy: 1.35, r: 1.3, g: 1.3, b: 1.4 }) }
  const check = canvasTex(pixels(96, 16, (g) => {
    g.fillStyle = '#f0a838'; g.fillRect(0, 0, 96, 16)
    for (let x = 0; x < 24; x += 1) for (let y = 0; y < 3; y += 1) { g.fillStyle = (x + y) % 2 ? '#1a1030' : '#fff4e0'; g.fillRect(x * 4, y * 4 + 2, 4, 4) }
  }))
  const checkMat = basic({ map: check, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
  const place3 = (m, p, y) => { m.position.set(p.x, p.y + y, p.z); m.rotation.y = -p.a; return m }
  place3(mesh(new THREE.PlaneGeometry(w0 * 2 + 4, 1.9).rotateY(-Math.PI / 2), checkMat), p0, 6.1)
  place3(mesh(new THREE.PlaneGeometry(w0 * 2 - 0.8, 2.6).rotateX(-Math.PI / 2).rotateY(Math.PI / 2), checkMat), p0, 0.05)

  // ---- 加速板、跳台、毒沼 ----
  const chev = canvasTex(pixels(32, 32, (g) => {
    g.fillStyle = '#2a1a4a'; g.fillRect(0, 0, 32, 32)
    g.fillStyle = '#f0a838'; g.fillRect(0, 0, 32, 2); g.fillRect(0, 30, 32, 2)
    for (let y = 3; y < 29; y += 1) { const k = Math.abs(y - 15.5) | 0; for (const o of [0, 16]) { g.fillStyle = '#ff7a2a'; g.fillRect((13 - k + o + 32) % 32, y, 6, 1); g.fillStyle = '#ffe27a'; g.fillRect((14 - k + o + 32) % 32, y, 3, 1) } }
  }), true)
  const padMat = basic({ map: chev, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide })
  const slope = (p) => Math.atan2(place(track, p.s + 2).y - place(track, p.s - 2).y, 4)
  for (const p of track.pads) { const g = new THREE.Group(); const m = new THREE.Mesh(keep(new THREE.PlaneGeometry(5.4, 4.2).rotateX(-Math.PI / 2)), padMat); m.rotation.z = slope(p); g.add(m); group.add(place3(g, p, 0.07)) }
  const stoneMat = basic({ map: tex.wall, color: new THREE.Color(1.3, 1.2, 1.3) })
  for (const p of track.ramps) {
    const g = new THREE.Group()
    const top = new THREE.Mesh(keep(new THREE.BoxGeometry(4.4, 0.14, 6)), padMat)
    top.position.set(-0.7, 0.48, 0)
    top.rotation.z = 0.28 + slope(p)
    const body = new THREE.Mesh(keep(new THREE.BoxGeometry(0.5, 1.2, 5.8)), stoneMat)
    body.position.set(1.1, 0.42, 0)
    g.add(top, body)
    group.add(place3(g, p, 0))
  }
  const goo = canvasTex(pixels(48, 48, (g) => {
    for (const [c, k] of [['#1a1030', 1], ['#4a1a7a', 0.9], ['#7a2ac0', 0.62], ['#c46aff', 0.26]]) { g.fillStyle = c; for (let y = 0; y < 48; y += 1) for (let x = 0; x < 48; x += 1) { const a = Math.atan2(y - 24, x - 24); if (Math.hypot(x - 24, y - 24) < 22 * k * (0.86 + 0.14 * Math.sin(a * 5 + k * 4))) g.fillRect(x, y, 1, 1) } }
  }))
  const gooMat = basic({ map: goo, alphaTest: 0.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
  for (const p of track.mud) place3(mesh(new THREE.PlaneGeometry(6, 6).rotateX(-Math.PI / 2), gooMat), p, 0.07)

  props.end()
  group.add(props.mesh)
  return {
    group, theme: th,
    update(time) { chev.offset.x = -((Math.floor(time * 20) / 32) % 1) },
    dispose() { own.forEach((o) => o.dispose()); props.dispose() }
  }
}
