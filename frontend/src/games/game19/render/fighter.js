// 角色模型與程式化動畫。手腳是分離的大手套與鞋子，出拳輪廓才看得清楚。
// 之後若改用 Blender 模型，只要維持 update(f, dt, time) 介面即可替換。
import { COLORS as C } from '@/shared/arcade3d/kit'
import { MOVES, SUPER } from '../sim'

export function createFighterModel(kit, id) {
  const { THREE, part, toon, flat, roundedBox } = kit
  const main = id === 0 ? C.p1 : C.p2
  const light = id === 0 ? C.p1Light : C.p2Light
  const dark = id === 0 ? C.p1Dark : C.p2Dark
  const sphere = new THREE.SphereGeometry(1, 28, 20)

  const root = new THREE.Group()
  const pivot = new THREE.Group() // 以身體中心旋轉
  const body = new THREE.Group() // 擠壓伸展
  root.add(pivot)
  pivot.add(body)
  pivot.position.y = 0.75

  // 身體
  const torso = new THREE.Group()
  body.add(torso)
  if (id === 0) {
    const dress = new THREE.LatheGeometry([[0, 0.3], [0.2, 0.28], [0.27, 0.12], [0.36, -0.14], [0.44, -0.3], [0.36, -0.35], [0, -0.33]].reverse().map(([x, y]) => new THREE.Vector2(x, y)), 28)
    torso.add(part(dress, light))
    torso.add(part(new THREE.TorusGeometry(0.42, 0.045, 8, 28), main, { ink: 0, pos: [0, -0.29, 0], rot: [Math.PI / 2, 0, 0] }))
  } else {
    torso.add(part(roundedBox(0.66, 0.52, 0.48, 0.2), light, { pos: [0, 0.04, 0] }))
    torso.add(part(roundedBox(0.68, 0.26, 0.5, 0.12), dark, { pos: [0, -0.22, 0] }))
  }
  // 領巾：衝刺與被擊飛時會飄動
  const scarf = new THREE.Group()
  scarf.position.set(-0.12, 0.27, 0)
  torso.add(part(new THREE.TorusGeometry(0.23, 0.085, 10, 24), C.gold, { ink: 0.03, pos: [0, 0.27, 0], rot: [Math.PI / 2, 0, 0] }))
  const tails = []
  let parent = scarf
  for (let i = 0; i < 3; i += 1) {
    const joint = new THREE.Group()
    joint.position.x = i ? -0.2 : -0.14
    joint.add(part(roundedBox(0.24, 0.17 - i * 0.025, 0.07, 0.034, 3), C.gold, { ink: 0.025, pos: [-0.09, 0, 0] }))
    parent.add(joint)
    tails.push(joint)
    parent = joint
  }
  torso.add(scarf)

  // 頭
  const head = new THREE.Group()
  head.position.y = 0.62
  body.add(head)
  head.add(part(sphere, C.skin, { scale: [0.44, 0.4, 0.42], ink: 0.09 }))
  const hairMat = toon(main)
  const cap = new THREE.SphereGeometry(1, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.52)
  head.add(part(cap, hairMat, { scale: [0.5, 0.48, 0.49], pos: [-0.05, 0.06, 0], rot: [0, 0, 0.32], ink: 0.08 }))
  const hairSwing = new THREE.Group()
  head.add(hairSwing)
  const lock = (x, y, z, sx, sy, sz, rx = 0, rz = 0) => hairSwing.add(part(sphere, hairMat, { pos: [x, y, z], scale: [sx, sy, sz], rot: [rx, 0, rz], ink: 0.13 }))
  if (id === 0) {
    lock(-0.24, -0.08, 0, 0.3, 0.46, 0.42)
    lock(-0.12, -0.34, 0.37, 0.17, 0.36, 0.14, -0.15, -0.1)
    lock(-0.12, -0.34, -0.37, 0.17, 0.36, 0.14, 0.15, -0.1)
    head.add(part(new THREE.TorusGeometry(0.1, 0.045, 8, 16, Math.PI * 1.25), hairMat, { pos: [-0.02, 0.62, 0], rot: [0, 0, -0.3], ink: 0.03 }))
    for (const s of [1, -1]) {
      head.add(part(sphere, C.gold, { pos: [-0.12, 0.3, 0.42 * s], scale: [0.09, 0.13, 0.06], rot: [0, 0, 0.5], ink: 0.2 }))
    }
  } else {
    const cone = new THREE.ConeGeometry(0.19, 0.44, 14, 4)
    for (const [x, y, z, rz, rx, s] of [[0.14, 0.5, 0, -0.55, 0, 1], [-0.12, 0.6, 0.02, 0.05, 0, 1.15], [-0.4, 0.44, 0, 0.75, 0, 1.1], [-0.5, 0.12, 0, 1.4, 0, 0.95], [-0.16, 0.4, 0.32, 0.25, 0.75, 0.9], [-0.16, 0.4, -0.32, 0.25, -0.75, 0.9], [-0.42, 0.14, 0.26, 1.2, 0.6, 0.8], [-0.42, 0.14, -0.26, 1.2, -0.6, 0.8]]) {
      hairSwing.add(part(cone, hairMat, { pos: [x, y, z], rot: [rx, 0, rz], scale: [s, s, s], ink: 0.035 }))
    }
  }

  // 臉：朝 +x，並稍微轉向鏡頭
  const face = new THREE.Group()
  head.add(face)
  const eyes = []
  for (const s of [1, -1]) {
    const eye = new THREE.Group()
    eye.position.set(0.385, 0.0, 0.17 * s)
    eye.rotation.y = -0.4 * s
    const e = new THREE.Mesh(sphere, flat('#33204a'))
    e.scale.set(0.05, 0.125, 0.075)
    const g = new THREE.Mesh(sphere, flat('#ffffff'))
    g.scale.set(0.02, 0.042, 0.03)
    g.position.set(0.045, 0.045, 0.012)
    const iris = new THREE.Mesh(sphere, flat(light))
    iris.scale.set(0.02, 0.035, 0.04)
    iris.position.set(0.04, -0.055, 0)
    eye.add(e, g, iris)
    face.add(eye)
    eyes.push(eye)
    const blush = new THREE.Mesh(sphere, flat('#ff9d9d'))
    blush.scale.set(0.02, 0.035, 0.065)
    blush.position.set(0.345, -0.13, 0.25 * s)
    face.add(blush)
  }
  const mouth = new THREE.Mesh(sphere, flat('#a23a55'))
  mouth.scale.set(0.03, 0.025, 0.05)
  mouth.position.set(0.405, -0.15, 0)
  face.add(mouth)
  // 頭暈時的眼睛
  const dizzyEyes = new THREE.Group()
  const bar = new THREE.BoxGeometry(0.03, 0.21, 0.045)
  for (const s of [1, -1]) {
    for (const r of [0.78, -0.78]) {
      const b = new THREE.Mesh(bar, flat('#33204a'))
      b.position.set(0.42, 0, 0.17 * s)
      b.rotation.set(r, -0.4 * s, 0)
      dizzyEyes.add(b)
    }
  }
  face.add(dizzyEyes)
  // 受擊瞬間瞇起的眼睛（> <）
  const hurtEyes = new THREE.Group()
  for (const s of [1, -1]) {
    for (const r of [1, -1]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.05, 0.17), flat('#33204a'))
      b.position.set(0.42, r * 0.04, 0.17 * s)
      b.rotation.set(r * s * 0.55, -0.4 * s, 0)
      hurtEyes.add(b)
    }
  }
  face.add(hurtEyes)
  // 傷痕隨傷害 % 逐步出現
  const scuffs = []
  const patch = new THREE.Group()
  for (const a of [0.7, -0.7]) patch.add(part(roundedBox(0.03, 0.07, 0.24, 0.014, 2), C.white, { ink: 0.014, shadow: false, rot: [a, 0, 0] }))
  patch.position.set(0.37, -0.16, 0.24)
  patch.rotation.y = -0.6
  face.add(patch)
  scuffs.push([45, patch])
  const wrap = part(new THREE.TorusGeometry(0.45, 0.05, 8, 28), C.white, { ink: 0.02, pos: [0.0, 0.17, 0], rot: [Math.PI / 2, 0.16, 0], scale: [1, 1, 1.5] })
  head.add(wrap)
  scuffs.push([90, wrap])
  const bruise = new THREE.Mesh(sphere, flat('#b56aa8'))
  bruise.scale.set(0.02, 0.07, 0.1)
  bruise.position.set(0.4, 0.13, -0.17)
  face.add(bruise)
  scuffs.push([135, bruise])

  // 手套與鞋
  const makeGlove = () => {
    const g = new THREE.Group()
    g.add(part(sphere, main, { scale: [0.22, 0.2, 0.2], ink: 0.17 }))
    g.add(part(sphere, main, { pos: [0.05, 0.13, 0.08], scale: [0.1, 0.08, 0.08], ink: 0.3 }))
    g.add(part(new THREE.CylinderGeometry(0.13, 0.15, 0.12, 16), C.white, { pos: [-0.2, 0, 0], rot: [0, 0, Math.PI / 2], ink: 0.035 }))
    pivot.add(g)
    return g
  }
  const handF = makeGlove()
  const handB = makeGlove()
  const shoeGeo = roundedBox(0.36, 0.2, 0.24, 0.095)
  const makeShoe = () => {
    const g = new THREE.Group()
    g.add(part(shoeGeo, dark, { pos: [0.05, 0, 0] }))
    pivot.add(g)
    return g
  }
  const footF = makeShoe()
  const footB = makeShoe()

  // 出拳殘影：從肩膀拉到拳頭的長條
  const smear = new THREE.Mesh(sphere, flat(light, { transparent: true, opacity: 0, depthWrite: false }))
  pivot.add(smear)

  // 防禦罩
  const shieldMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { color: { value: new THREE.Color(light) }, power: { value: 1 }, flash: { value: 0 } },
    vertexShader: 'varying float f; void main(){ vec4 v = modelViewMatrix*vec4(position,1.); f = 1.-abs(dot(normalize(normalMatrix*normal), normalize(-v.xyz))); gl_Position = projectionMatrix*v; }',
    fragmentShader: 'varying float f; uniform vec3 color; uniform float power; uniform float flash; void main(){ float rim = smoothstep(.45,.5,f)*.35 + smoothstep(.8,.84,f)*.6; vec3 c = mix(mix(vec3(1.,.35,.3), color, power), vec3(1.), flash); gl_FragColor = vec4(c, .2+rim+flash*.5); }'
  })
  const shield = new THREE.Mesh(sphere, shieldMat)
  shield.position.y = 0.85
  root.add(shield)

  // 頭暈星星
  const stars = new THREE.Group()
  const starGeo = new THREE.ExtrudeGeometry(kit.starShape(5, 0.14, 0.065), { depth: 0.04, bevelEnabled: false })
  for (let i = 0; i < 3; i += 1) {
    const s = new THREE.Mesh(starGeo, flat(C.gold))
    s.position.set(Math.cos(i * 2.094) * 0.5, 0, Math.sin(i * 2.094) * 0.5)
    stars.add(s)
  }
  stars.position.y = 2
  root.add(stars)

  // 收集材質，受擊時整隻閃白
  const mats = new Set()
  root.traverse((o) => { if (o.isMesh && o.material.isMeshToonMaterial) mats.add(o.material) })

  const cur = { hf: [0.35, 0, 0.3], hb: [0.1, 0, -0.35], ff: [0.1, -0.65, 0.15], fb: [-0.1, -0.65, -0.15], rot: 0, yaw: 0, sq: 1, hx: 0, tw: 0 }
  let flash = 0
  let squash = 0
  let squashV = 0
  let spinA = 0
  let yaw = id === 0 ? 0.45 : Math.PI - 0.45
  let runPhase = 0
  let trailA = 0
  let snapHead = 0
  let snapV = 0
  let hurtT = 0
  let smearA = 0
  let depth = 0

  const api = {
    root,
    hit(k, source) {
      flash = 1
      hurtT = 0.28 + k * 0.3
      squashV -= 5 + k * 8
      // 上勾拳讓頭往後仰，下踩則壓下去
      snapV = source === 'spike' ? -14 : source === 'upper' ? 30 : 15 + k * 16
    },
    impulse(v) { squashV += v },
    guardFlash() { shieldMat.uniforms.flash.value = 1 },
    dispose() {},
    update(f, dt, time, alpha, { win = false, frozen = false } = {}) {
      const x = f.px + (f.x - f.px) * alpha
      const y = f.py + (f.y - f.py) * alpha
      root.visible = !f.out && f.respawn <= 0
      // 頓幀時被打的人高頻顫動
      const jitter = frozen && f.state === 'hitstun' ? Math.sin(time * 190) * 0.09 : 0
      // 在島邊下方時往鏡頭靠，才不會被島擋住
      const front = Math.abs(x) > 7.4 && y < -0.1 && y > -7 ? 1.9 : 0
      depth += (front - depth) * (1 - Math.exp(-14 * dt))
      root.position.set(x + jitter, y, depth)
      if (!root.visible) return

      const blink = f.invul > 0 && Math.sin(time * 34) > 0.35
      root.visible = !blink

      const T = { hf: [0.42, -0.02, 0.3], hb: [0.12, -0.05, -0.36], ff: [0.12, -0.65, 0.17], fb: [-0.12, -0.65, -0.17], rot: 0, sq: 1, hx: 0, tw: 0 }
      const tired = Math.max(0, Math.min(1, (f.damage - 80) / 60))
      let snap = 18
      let spin = 0
      const breathe = Math.sin(time * (4.2 + tired * 4) + id) * (0.02 + tired * 0.025)
      const speed = Math.abs(f.vx)
      const m = MOVES[f.move]

      if (f.state === 'free' || f.state === 'land') {
        if (f.ground) {
          if (speed > 0.8) {
            runPhase += speed * dt * 1.75
            const s = Math.sin(runPhase)
            const c = Math.cos(runPhase)
            T.ff = [s * 0.42, -0.65 + Math.max(0, c) * 0.28, 0.16]
            T.fb = [-s * 0.42, -0.65 + Math.max(0, -c) * 0.28, -0.16]
            T.hf = [-s * 0.42 + 0.08, 0.02 + Math.abs(s) * 0.1, 0.36]
            T.hb = [s * 0.42 + 0.08, 0.02 + Math.abs(s) * 0.1, -0.36]
            T.rot = -0.2
            T.sq = 1 + Math.abs(c) * 0.05 - 0.02
            snap = 30
          } else {
            T.hf[1] += breathe * 2.4
            T.hb[1] += breathe * 2.4
            T.sq = 1 + breathe
            // 傷得越重越站不穩
            T.rot = -0.2 * tired
            T.hf[1] -= tired * 0.22
            T.hb[1] -= tired * 0.22
            // 站在島邊時揮手保持平衡
            const lip = f.ground.half - Math.abs(f.x - f.ground.x)
            if (lip < 0.3) {
              const w = Math.sin(time * 17)
              T.hf = [0.25, 0.42 + w * 0.3, 0.48]
              T.hb = [-0.25, 0.42 - w * 0.3, -0.48]
              T.rot = (Math.sign(f.x - f.ground.x) === f.facing ? -1 : 1) * (0.2 + w * 0.09)
              snap = 26
            }
          }
          if (f.state === 'land') { T.sq = 0.72; T.hf = [0.5, -0.4, 0.4]; T.hb = [-0.4, -0.4, -0.4] }
        } else {
          const up = f.vy > 0
          T.ff = up ? [0.22, -0.42, 0.16] : [0.2, -0.72, 0.18]
          T.fb = up ? [-0.25, -0.72, -0.16] : [-0.16, -0.58, -0.18]
          T.hf = up ? [0.3, 0.35, 0.42] : [0.2, 0.55, 0.5]
          T.hb = up ? [-0.25, 0.1, -0.42] : [-0.15, 0.55, -0.5]
          T.sq = 1 + Math.min(0.16, Math.abs(f.vy) * 0.009)
          T.rot = -0.1 * Math.sign(f.vx * f.facing || 1) * Math.min(1, speed / 6)
          if (f.jumps === 0 && up) spin = 15
        }
      } else if (f.state === 'charge') {
        const q = f.charge
        const shake = Math.sin(time * 75) * 0.03 * (0.3 + q)
        T.hf = [-0.48 - q * 0.12 + shake, 0.12 + shake, 0.42]
        T.hb = [0.42, 0.12, -0.3]
        T.ff = [0.36, -0.65, 0.16]
        T.fb = [-0.36, -0.65, -0.16]
        T.rot = 0.16
        T.tw = -0.7
        T.sq = 0.9 - q * 0.06
      } else if (f.state === 'attack' && m) {
        // 三段式：預備 → 命中 → 收招
        const t = f.t
        const on = t >= m.start
        const back = t > m.start + m.active + 0.03
        const u = back ? Math.min(1, (t - m.start - m.active) / m.end) : 0
        snap = back ? 14 : on ? 75 : 42
        const A = {
          jab1: [{ hf: [-0.25, 0.1, 0.36], rot: 0.1, tw: -0.4, sq: 0.95 }, { hf: [1.2, 0.3, 0.1], hb: [-0.2, 0.05, -0.36], ff: [0.36, -0.65, 0.17], rot: -0.18, tw: 0.55, sq: 1.05 }],
          jab2: [{ hb: [-0.3, 0.1, -0.38], hf: [0.3, 0.1, 0.34], rot: 0.1, tw: 0.4, sq: 0.95 }, { hb: [1.26, 0.4, -0.05], hf: [-0.1, 0.05, 0.4], fb: [0.3, -0.65, -0.17], rot: -0.24, tw: -0.6, sq: 1.06 }],
          jab3: [{ ff: [-0.35, -0.35, 0.16], hf: [0.4, 0.2, 0.4], hb: [0.3, 0.1, -0.4], rot: -0.28, sq: 0.86 }, { ff: [1.18, 0.16, 0.05], hf: [-0.4, 0.3, 0.5], hb: [-0.45, 0.05, -0.5], rot: 0.52, sq: 1.1 }],
          upper: [{ hf: [0.1, -0.6, 0.3], rot: -0.32, tw: -0.5, sq: 0.72 }, { hf: [0.95, 0.9, 0.12], hb: [-0.3, -0.3, -0.4], ff: [0.25, -0.5, 0.17], fb: [-0.25, -0.72, -0.17], rot: 0.22, tw: 0.6, sq: 1.24 }],
          wave: [{ hf: [-0.2, 0.75, 0.32], hb: [-0.2, 0.75, -0.32], rot: 0.26, sq: 1.12 }, { hf: [0.72, -0.5, 0.22], hb: [0.72, -0.5, -0.22], ff: [0.4, -0.65, 0.17], rot: -0.42, sq: 0.78 }],
          smash: [{ hf: [-0.7, 0.2, 0.42], rot: 0.24, tw: -0.8, sq: 0.86 }, { hf: [1.6, 0.7, 0.05], hb: [-0.5, 0, -0.42], ff: [0.5, -0.62, 0.16], fb: [-0.65, -0.6, -0.16], rot: -0.38, tw: 0.8, sq: 1.16 }],
          spin: [{}, { hf: [1.05, 0.05, 0.05], hb: [-1.05, 0.05, -0.05], ff: [0.25, -0.5, 0.2], fb: [-0.25, -0.5, -0.2] }],
          spike: [{ ff: [0.2, -0.3, 0.16], fb: [0.1, -0.3, -0.16] }, { ff: [0.06, -0.86, 0.13], fb: [0, -0.86, -0.13], hf: [0.3, 0.65, 0.42], hb: [-0.3, 0.65, -0.42], sq: 1.2 }]
        }[f.move]
        const pose = A[on ? 1 : 0]
        for (const key in pose) {
          if (!back) T[key] = pose[key]
          else if (Array.isArray(pose[key])) T[key] = pose[key].map((v, i) => v + (T[key][i] - v) * u)
          else T[key] += (pose[key] - T[key]) * (1 - u)
        }
        if (f.move === 'spin' && !back) api.yawSpin = (api.yawSpin ?? 0) + dt * 32
        if (f.move === 'spike' && !on) spin = -26
      } else if (f.state === 'guard') {
        T.hf = [0.4, 0.3, 0.17]
        T.hb = [0.4, 0.26, -0.17]
        T.sq = 0.88
      } else if (f.state === 'hitstun') {
        snap = 40
        const flying = (f.launch ?? 0) > 14
        if (flying) {
          // 重擊：四肢甩開翻滾
          T.hf = [0.62, 0.36, 0.5]
          T.hb = [0.5, 0.36, -0.5]
          T.ff = [0.55, -0.42, 0.24]
          T.fb = [0.4, -0.62, -0.24]
          T.rot = 0.45
          spin = (f.hurtBy === 'upper' ? 6 : 13) + f.launch * 0.3
        } else if (f.hurtBy === 'jab2') {
          // 腹部中拳：身體往前折
          T.hf = [0.34, -0.2, 0.18]
          T.hb = [0.34, -0.2, -0.18]
          T.rot = -0.42
          T.sq = 0.88
        } else {
          // 臉部中拳：上身後仰
          T.hf = [0.4, 0.15, 0.48]
          T.hb = [0.2, 0.2, -0.48]
          T.ff = [0.34, -0.6, 0.17]
          T.rot = 0.32
        }
      } else if (f.state === 'caught') {
        const w = Math.sin(time * 60)
        T.hf = [0.35 + w * 0.12, 0.35, 0.5]
        T.hb = [0.35 - w * 0.12, 0.35, -0.5]
        T.ff = [0.42, -0.5, 0.2]
        T.fb = [0.3, -0.62, -0.2]
        T.rot = 0.3 + w * 0.16
        T.sq = 0.95 + w * 0.08
        snap = 60
      } else if (f.state === 'down') {
        T.rot = 1.5
        T.sq = 0.92
        T.hf = [-0.1, 0.55, 0.5]
        T.hb = [-0.1, 0.55, -0.5]
        T.ff = [0.25, -0.62, 0.2]
        root.position.y -= 0.42
        snap = 30
      } else if (f.state === 'getup') {
        T.hf = [0.3, -0.2, 0.3]
        T.hb = [0.3, -0.2, -0.3]
        T.ff = [0.3, -0.4, 0.17]
        T.sq = 0.75
        if (f.roll) spin = -24 * f.roll * f.facing
      } else if (f.state === 'hang' || f.state === 'climb') {
        const sway = Math.sin(time * 5) * 0.06
        T.hf = [0.4, 0.78, 0.2]
        T.hb = [0.4, 0.78, -0.2]
        T.ff = [0.1 + sway, -0.72, 0.15]
        T.fb = [-0.05 - sway, -0.66, -0.15]
        T.rot = -0.06 + sway
        T.sq = 1.1
        snap = 45
        if (f.state === 'climb') { T.sq = 0.82; T.rot = -0.5; T.hf[1] = T.hb[1] = 0.2 }
      } else if (f.state === 'perch') {
        T.hf = [0.4, 0.2, 0.34]
        T.hb = [0.2, 0.2, -0.36]
        T.sq = 1 + breathe * 2
      } else if (f.state === 'super') {
        if (id === 0) {
          const go = f.t > SUPER.rush.start
          T.hf = go ? [0.95, 0.25, 0.2] : [-0.6, 0.15, 0.4]
          T.hb = go ? [0.8, 0.05, -0.25] : [0.4, 0.2, -0.3]
          T.ff = [0.5, -0.6, 0.16]
          T.fb = [-0.7, -0.5, -0.16]
          T.rot = go ? -0.6 : 0.2
          T.sq = go ? 1.15 : 0.82
        } else {
          const go = f.t > SUPER.beam.start
          const q = Math.sin(time * 90) * 0.03
          T.hf = go ? [0.98 + q, 0.12, 0.16] : [-0.5 + q, 0, 0.3]
          T.hb = go ? [0.98 + q, 0.02, -0.16] : [-0.5 + q, -0.1, 0.02]
          T.ff = [0.45, -0.65, 0.17]
          T.fb = [-0.5, -0.65, -0.17]
          T.rot = go ? 0.14 : -0.12
          T.tw = go ? 0 : -0.8
          T.sq = 0.92
        }
        snap = 40
      } else if (f.state === 'superHit') {
        // 百裂拳：左右拳快速交替，最後一拳大蓄力
        const c = SUPER.rush
        const last = f.t > c.hits * c.gap
        const w = Math.sin((f.t / c.gap) * Math.PI)
        T.hf = last ? [-0.75, 0.3, 0.42] : [0.55 + w * 0.65, 0.2 + w * 0.2, 0.18]
        T.hb = last ? [0.4, 0.1, -0.3] : [0.55 - w * 0.65, 0.2 - w * 0.2, -0.18]
        T.ff = [0.42, -0.65, 0.17]
        T.fb = [-0.5, -0.65, -0.17]
        T.tw = last ? -0.9 : w * 0.45
        T.rot = last ? 0.25 : -0.2
        snap = last ? 26 : 90
        if (!last) smearA = 0.8
      } else if (f.state === 'superEnd') {
        const w = f.whiff ? 0 : Math.max(0, 1 - f.t / 0.3)
        T.hf = [0.4 + w * 1.2, 0.1 + w * 0.2, 0.2]
        T.ff = [0.4, -0.65, 0.17]
        T.fb = [-0.5, -0.65, -0.17]
        T.rot = f.whiff ? -0.4 : -0.35 * w
        T.sq = f.whiff ? 0.85 : 1
        snap = 50
      } else if (f.state === 'dizzy') {
        const s = Math.sin(time * 7)
        T.rot = s * 0.2
        T.hx = s * 0.06
        T.hf = [0.25 + s * 0.1, -0.35, 0.42]
        T.hb = [0.1 + s * 0.1, -0.35, -0.42]
        T.sq = 0.95
      }
      if (win) {
        const s = Math.abs(Math.sin(time * 6))
        T.hf = [0.15, 0.85 + s * 0.14, 0.4]
        T.hb = [0.05, 0.85 + s * 0.14, -0.4]
        root.position.y += s * 0.35
        T.sq = 0.95 + s * 0.12
      }
      if (f.move !== 'spin') api.yawSpin = 0

      const k = 1 - Math.exp(-snap * dt)
      for (const key of ['hf', 'hb', 'ff', 'fb']) for (let i = 0; i < 3; i += 1) cur[key][i] += (T[key][i] - cur[key][i]) * k
      for (const key of ['rot', 'sq', 'hx', 'tw']) cur[key] += (T[key] - cur[key]) * k

      // 彈簧式擠壓伸展
      // 分段積分，低幀率時彈簧才不會發散
      for (let left = dt; left > 1e-6; left -= 1 / 120) {
        const h = Math.min(left, 1 / 120)
        squashV += (-squash * 420 - squashV * 20) * h
        squash += squashV * h
      }
      const sq = Math.max(0.55, Math.min(1.45, cur.sq + squash))
      body.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq))
      body.position.y = (sq - 1) * 0.45

      if (spin) spinA += spin * dt
      else {
        spinA = ((spinA + Math.PI) % (Math.PI * 2)) - Math.PI
        spinA *= Math.exp(-16 * dt)
      }
      // 全部面向 +x 建模，左右翻面用 yaw；win 時轉向鏡頭
      const goal = win ? -Math.PI / 2 : f.facing > 0 ? -0.42 : -Math.PI + 0.42
      yaw += (goal - yaw) * (1 - Math.exp(-22 * dt))
      root.rotation.y = yaw + (api.yawSpin ?? 0)
      pivot.rotation.z = cur.rot + spinA
      torso.rotation.y = cur.tw
      head.position.x = cur.hx - cur.rot * 0.15
      // 頭部用獨立彈簧，受擊時甩動
      for (let left = dt; left > 1e-6; left -= 1 / 120) {
        const h = Math.min(left, 1 / 120)
        snapV += (-snapHead * 260 - snapV * 13) * h
        snapHead += snapV * h
      }
      head.rotation.z = -cur.rot * 0.5 + Math.max(-0.7, Math.min(0.9, snapHead))
      head.position.y = 0.62 - tired * 0.03
      hairSwing.rotation.z = Math.max(-0.35, Math.min(0.35, f.vy * 0.014)) + Math.sin(time * 5) * 0.02

      handF.position.set(...cur.hf)
      handB.position.set(...cur.hb)
      footF.position.set(...cur.ff)
      footB.position.set(...cur.fb)
      // 殘影長條連接肩膀與出招的手腳
      if (f.state === 'attack' && m && f.t >= m.start && f.t < m.start + 0.05 && !['spin', 'wave', 'spike'].includes(f.move)) smearA = 1
      smearA = Math.max(0, smearA - dt * 11)
      const limb = f.move === 'jab2' ? cur.hb : f.move === 'jab3' ? cur.ff : cur.hf
      const len = Math.hypot(limb[0], limb[1])
      smear.visible = smearA > 0.02
      smear.position.set(limb[0] * 0.5, limb[1] * 0.5, limb[2])
      smear.rotation.z = Math.atan2(limb[1], limb[0])
      smear.scale.set(Math.max(0.1, len * 0.62), 0.17 * smearA, 0.14)
      smear.material.opacity = smearA * 0.85
      const gs = f.glove > 0 ? (f.glove < 2 && Math.sin(time * 25) > 0 ? 1.4 : 1.9) : 1
      const punch = f.state === 'super' || f.state === 'superHit' ? 1.5 : f.move === 'smash' || f.state === 'charge' ? 1.3 + (f.charge || 0) * 0.55 : f.state === 'attack' ? 1.25 : 1
      handF.scale.setScalar(THREE.MathUtils.lerp(handF.scale.x, gs * punch, k))
      handB.scale.setScalar(THREE.MathUtils.lerp(handB.scale.x, gs * (f.move === 'jab2' ? 1.3 : 1), k))
      footF.scale.setScalar(THREE.MathUtils.lerp(footF.scale.x, f.state === 'attack' && f.move === 'jab3' || f.move === 'spike' ? 1.55 : 1, k))

      const wind = Math.min(1, (speed + Math.abs(f.vy) * 0.5) / 8)
      trailA += dt * (5 + wind * 14)
      tails.forEach((j, i) => { j.rotation.z = (1 - wind) * (i ? 0.1 : 1.15) + Math.sin(trailA - i * 1.1) * (0.1 + wind * 0.16) })

      const dizzy = f.state === 'dizzy' || f.state === 'down' || (f.state === 'hitstun' && f.launch > 16)
      hurtT = Math.max(0, hurtT - dt)
      const wince = !dizzy && (hurtT > 0 || f.state === 'hitstun' || f.state === 'caught')
      hurtEyes.visible = wince
      for (const [at, o] of scuffs) o.visible = f.damage >= at
      eyes.forEach((e) => {
        e.visible = !dizzy && !wince
        const shut = win || Math.sin(time * 1.3 + id * 2) > 0.992
        e.scale.y = shut ? 0.2 : f.state === 'attack' || f.state === 'charge' ? 0.75 : 1
      })
      dizzyEyes.visible = dizzy
      const open = dizzy || wince || win || f.state === 'attack' || f.state.startsWith('super') || (tired > 0.3 && breathe > 0)
      mouth.scale.set(0.03, open ? 0.075 : 0.025, open ? 0.07 : 0.05)
      stars.visible = f.state === 'dizzy'
      stars.rotation.y = time * 5

      shield.visible = f.state === 'guard'
      const ss = (0.75 + 0.45 * Math.max(0, f.guard)) * (f.t < 0.1 ? 0.8 + f.t * 2 : 1)
      shield.scale.set(ss, ss * 1.08, ss)
      shieldMat.uniforms.power.value = Math.max(0, f.guard)
      shieldMat.uniforms.flash.value = Math.max(f.t < 0.14 && f.parryOk ? 0.5 : 0, shieldMat.uniforms.flash.value - dt * 5)

      flash = Math.max(0, flash - dt * 7)
      const full = f.gauge >= 100 ? 0.14 + 0.12 * Math.sin(time * 9) : 0
      const glow = f.state === 'super' ? 0.22 : full || f.state !== 'charge' ? full : 0
      const chargeGlow = f.state === 'charge' ? f.charge * (0.3 + 0.25 * Math.sin(time * 40)) : 0
      for (const mat of mats) {
        // 先閃白、再轉紅，最後恢復
        const g = Math.max(glow, chargeGlow)
        if (flash > 0) mat.emissive.setRGB(flash, flash > 0.45 ? flash : flash * 0.25, flash > 0.45 ? flash : flash * 0.25)
        else mat.emissive.setRGB(g, g * 0.7, g * 0.15)
      }
    },
    // 出拳手或腳的世界位置，供揮擊軌跡使用
    strikePoint(f, out) {
      const src = f.move === 'jab2' ? handB : f.move === 'jab3' || f.move === 'spike' ? footF : handF
      return src.getWorldPosition(out)
    }
  }
  return api
}
