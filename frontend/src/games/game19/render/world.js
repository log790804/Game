// 場景：黃昏的浮空玩具島、雲海、遠島與會歡呼的觀眾。
import { COLORS as C } from '@/shared/arcade3d/kit'

export function createWorld(kit, scene) {
  const { THREE, part, toon, flat, roundedBox } = kit
  let seed = 11
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  const sphere = new THREE.SphereGeometry(1, 18, 14)

  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { hot: { value: 0 }, time: { value: 0 } },
    vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 p; uniform float hot; uniform float time;
      void main(){ vec3 d = normalize(p); float h = d.y*2.6+.42;
        vec3 top = mix(vec3(.20,.17,.44), vec3(.26,.06,.26), hot);
        vec3 mid = mix(vec3(.50,.36,.68), vec3(.72,.16,.30), hot);
        vec3 low = mix(vec3(1.,.67,.60), vec3(1.,.55,.25), hot);
        vec3 c = mix(low, mid, smoothstep(.0,.55,h)); c = mix(c, top, smoothstep(.45,1.15,h));
        vec2 s = d.xy - vec2(.17,-.015); float r = length(s);
        float ray = step(.5, fract(atan(s.y,s.x)*14./6.2831 + time*.012));
        c += ray*.045*smoothstep(1.,.12,r);
        c = mix(c, vec3(1.,.86,.62), smoothstep(.108,.105,r));
        gl_FragColor = vec4(pow(c, vec3(2.2)),1.);
        #include <colorspace_fragment>
      }`
  })
  const sky = new THREE.Mesh(new THREE.SphereGeometry(150, 32, 20), skyMat)
  scene.add(sky)

  // 浮島：草皮＋由大到小堆疊的圓石，邊緣有垂下的草
  function island(half, depth, { big = false } = {}) {
    const g = new THREE.Group()
    const w = half * 2
    const top = part(roundedBox(w + 0.3, big ? 0.62 : 0.42, depth, big ? 0.28 : 0.2, 6), C.grass, { pos: [0, big ? -0.31 : -0.21, 0], ink: 0.06 })
    g.add(top)
    const dirtMat = toon(C.dirt)
    const darkMat = toon(C.dirtDark)
    const layers = big ? [[1, 1.0, -0.95], [0.8, 0.95, -1.75], [0.55, 0.9, -2.5], [0.28, 0.9, -3.2]] : [[0.84, 0.45, -0.5], [0.5, 0.42, -0.85], [0.22, 0.36, -1.15]]
    layers.forEach(([s, h, y], i) => {
      g.add(part(roundedBox(w * s, h, depth * (0.55 + s * 0.35), Math.min(h, w * s) * 0.42, 5), i % 2 ? darkMat : dirtMat, { pos: [(rnd() - 0.5) * 0.3, y, 0], ink: 0.06 }))
    })
    const dropMat = toon(C.grassDark)
    const n = Math.round(w * 1.15)
    for (let i = 0; i < n; i += 1) {
      const s = 0.2 + rnd() * 0.16
      g.add(part(sphere, dropMat, { pos: [-half + 0.3 + (i + 0.5) * ((w - 0.6) / n), big ? -0.55 : -0.36, depth * 0.46], scale: [s * 1.15, s * (1 + rnd() * 0.5), 0.12], ink: 0 }))
    }
    if (big) {
      for (let i = 0; i < 9; i += 1) {
        g.add(part(sphere, C.stone, { pos: [-6 + i * 1.5 + rnd() * 0.5, -1.1 - rnd() * 1.1, depth * 0.42], scale: [0.2 + rnd() * 0.2, 0.15 + rnd() * 0.13, 0.12], ink: 0 }))
      }
    }
    scene.add(g)
    return g
  }

  const platforms = [island(7.5, 4.4, { big: true }), island(1.75, 2.4), island(1.75, 2.4), island(1.9, 2.4)]

  // 主島裝飾都放在戰鬥平面後方
  const deco = platforms[0]
  function tree(x, z, s, color) {
    const g = new THREE.Group()
    g.add(part(new THREE.CylinderGeometry(0.12, 0.18, 0.9, 10), C.dirtDark, { pos: [0, 0.4, 0] }))
    const leaf = toon(color)
    for (const [lx, ly, lz, r] of [[0, 1.45, 0, 0.72], [-0.5, 1.1, 0.1, 0.45], [0.5, 1.15, -0.05, 0.48]]) g.add(part(sphere, leaf, { pos: [lx, ly, lz], scale: [r, r * 0.9, r], ink: 0.08 }))
    g.position.set(x, 0, z)
    g.scale.setScalar(s)
    deco.add(g)
    return g
  }
  const trees = [tree(-6.4, -1.55, 1.05, '#f79ab5'), tree(6.5, -1.6, 0.95, '#8fc4f5'), tree(-4.9, -1.75, 0.6, '#ffc2d2')]
  for (const [x, z, s] of [[5.1, -1.5, 0.8], [5.6, -1.2, 0.5], [-3.4, -1.5, 0.6]]) {
    const m = new THREE.Group()
    m.add(part(new THREE.CylinderGeometry(0.12, 0.16, 0.4, 12), C.white, { pos: [0, 0.18, 0] }))
    m.add(part(new THREE.SphereGeometry(0.38, 18, 10, 0, 6.3, 0, 1.6), '#ff7a6b', { pos: [0, 0.32, 0] }))
    m.position.set(x, 0, z)
    m.scale.setScalar(s)
    deco.add(m)
  }

  // 平台的影子不要把背景樹木壓暗
  for (const t of trees) t.traverse((o) => { o.receiveShadow = false })

  // 草皮細節：草叢、小花與中央的擂台圓環
  const blade = new THREE.ConeGeometry(0.05, 0.26, 5)
  const tuftMat = toon(C.grassDark)
  for (let i = 0; i < 34; i += 1) {
    const g = new THREE.Group()
    const front = i % 2
    g.position.set(-7 + rnd() * 14, 0.08, front ? 1 + rnd() * 0.85 : -0.9 - rnd() * 0.8)
    for (const r of [-0.45, 0, 0.45]) g.add(part(blade, tuftMat, { rot: [0, 0, r], pos: [-r * 0.16, 0, 0], ink: 0, shadow: false }))
    if (i % 4 === 0) {
      g.add(part(sphere, ['#fff3e6', '#ffd24a', '#ff9dbd'][(i / 4) % 3 | 0], { pos: [0.14, 0.1, 0.05], scale: [0.1, 0.07, 0.1], ink: 0.12, shadow: false }))
    }
    deco.add(g)
  }
  for (const [r0, r1] of [[1.75, 1.9], [0.5, 0.62]]) {
    const ringMark = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 64), toon('#a4ebc6'))
    ringMark.rotation.x = -Math.PI / 2
    ringMark.position.y = 0.012
    ringMark.receiveShadow = true
    deco.add(ringMark)
  }

  // 中央旗串
  const flags = []
  const triGeo = new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-0.2, 0), new THREE.Vector2(0.2, 0), new THREE.Vector2(0, -0.42)]))
  for (const px of [-3, 3]) deco.add(part(new THREE.CylinderGeometry(0.06, 0.08, 2.5, 8), C.white, { pos: [px, 1.2, -1.8] }))
  for (let i = 0; i < 11; i += 1) {
    const u = (i + 0.5) / 11
    const f = new THREE.Mesh(triGeo, flat([C.p1, C.gold, C.p2][i % 3], { side: THREE.DoubleSide }))
    f.position.set(-3 + u * 6, 2.4 - Math.sin(u * Math.PI) * 0.7, -1.8)
    deco.add(f)
    flags.push(f)
  }

  // 觀眾：沿用舊版的膠囊小人
  const crowd = []
  const bean = new THREE.CapsuleGeometry(0.32, 0.36, 8, 18)
  const beanMats = ['#8fded0', '#ffb3c6', '#ffd98a', '#b9a2ef', '#9cc8ff'].map((c) => toon(c))
  function stand(x, y, z, count, s) {
    const g = new THREE.Group()
    g.add(part(roundedBox(count * 0.95 + 0.8, 0.5, 2.2, 0.22), C.grass, { pos: [0, -0.28, 0], shadow: false }))
    g.add(part(roundedBox(count * 0.7, 0.8, 1.6, 0.34), C.dirt, { pos: [0, -0.8, 0], shadow: false }))
    g.add(part(roundedBox(count * 0.35, 0.8, 1, 0.34), C.dirtDark, { pos: [0, -1.4, 0], shadow: false }))
    for (let i = 0; i < count; i += 1) {
      const b = new THREE.Group()
      b.add(part(bean, beanMats[Math.floor(rnd() * 5)], { pos: [0, 0.5, 0], shadow: false }))
      for (const e of [-0.11, 0.11]) {
        const eye = new THREE.Mesh(sphere, flat('#33204a'))
        eye.scale.set(0.05, 0.08, 0.04)
        eye.position.set(e, 0.68, 0.3)
        b.add(eye)
      }
      b.position.set((i - (count - 1) / 2) * 0.95, 0, (rnd() - 0.5) * 0.8)
      b.userData = { off: rnd() * 6, rate: 0.8 + rnd() * 0.5 }
      g.add(b)
      crowd.push(b)
    }
    g.position.set(x, y, z)
    g.scale.setScalar(s)
    g.userData = { y, off: rnd() * 6 }
    scene.add(g)
    return g
  }
  const stands = [stand(-12.5, 0.8, -9, 5, 1.25), stand(12.5, 1.4, -9.5, 5, 1.25), stand(-7.5, 7.8, -15, 4, 1.35), stand(9, 8.4, -16, 4, 1.35)]

  // 遠島剪影
  const far = new THREE.Group()
  for (const [x, y, z, s] of [[-34, 2, -52, 5.5], [30, -3, -58, 7], [48, 9, -70, 6], [-54, 11, -72, 7], [2, -9, -48, 5]]) {
    const g = new THREE.Group()
    const a = new THREE.Mesh(roundedBox(2.6, 0.5, 1.6, 0.24), toon('#a58fd0'))
    const b = new THREE.Mesh(new THREE.ConeGeometry(1.05, 1.9, 10), toon('#8a72bd'))
    b.rotation.x = Math.PI
    b.position.y = -1.05
    const t = new THREE.Mesh(sphere, toon('#c39ad4'))
    t.scale.set(0.5, 0.6, 0.5)
    t.position.set(-0.5, 0.6, 0)
    g.add(a, b, t)
    g.position.set(x, y, z)
    g.scale.setScalar(s)
    far.add(g)
  }
  scene.add(far)

  // 雲：同一個 InstancedMesh
  const puffs = []
  function cloud(x, y, z, s, speed) {
    const n = 5
    for (let i = 0; i < n; i += 1) {
      const u = i / (n - 1) - 0.5
      puffs.push({ x, y, z, speed, ox: u * 3.6 * s, oy: (rnd() - 0.3) * 0.5 * s, oz: (rnd() - 0.5) * s, r: (1.25 - Math.abs(u) * 1.3 + rnd() * 0.25) * s })
    }
  }
  for (let i = 0; i < 30; i += 1) cloud(-50 + rnd() * 100, -11.5 - rnd() * 3.5, -30 + rnd() * 26, 2.6 + rnd() * 2, 0.35)
  for (let i = 0; i < 9; i += 1) cloud(-50 + rnd() * 100, 4 + rnd() * 14, -30 - rnd() * 16, 1.2 + rnd() * 1, 0.8 + rnd() * 0.5)
  const cloudMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 12), toon('#ffe3dc', { emissive: '#5a3a5c' }), puffs.length)
  cloudMesh.frustumCulled = false
  scene.add(cloudMesh)
  const mtx = new THREE.Matrix4()

  let cheer = 0
  let hot = 0
  return {
    platforms,
    cheer(v) { cheer = Math.max(cheer, v) },
    update(sim, dt, time, alpha) {
      sim.platforms.forEach((p, i) => { platforms[i].position.set(p.x + p.dx * (alpha - 1), p.y + p.dy * (alpha - 1), 0) })
      hot += ((sim.frenzy ? 1 : 0) - hot) * Math.min(1, dt * 1.5)
      skyMat.uniforms.hot.value = hot
      skyMat.uniforms.time.value = time
      cheer = Math.max(hot * 0.35, cheer - dt * 0.45)
      for (const b of crowd) {
        const { off, rate } = b.userData
        const hop = Math.abs(Math.sin(time * (3 + cheer * 6) * rate + off))
        b.position.y = hop * (0.05 + Math.min(1, cheer) * 0.75)
        b.scale.y = 1 + (hop - 0.5) * 0.12 * (1 + cheer)
      }
      for (const s of stands) s.position.y = s.userData.y + Math.sin(time * 0.6 + s.userData.off) * 0.25
      flags.forEach((f, i) => { f.rotation.x = Math.sin(time * 3 + i * 0.7) * 0.35 })
      trees.forEach((t, i) => { t.rotation.z = Math.sin(time * 1.4 + i * 2) * 0.025 })
      puffs.forEach((p, i) => {
        const x = ((p.x + time * p.speed + 60) % 120) - 60
        mtx.makeScale(p.r, p.r * 0.72, p.r)
        mtx.setPosition(x + p.ox, p.y + p.oy, p.z + p.oz)
        cloudMesh.setMatrixAt(i, mtx)
      })
      cloudMesh.instanceMatrix.needsUpdate = true
    }
  }
}
