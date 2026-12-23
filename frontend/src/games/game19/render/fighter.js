// 角色模型與程式化動畫。手腳是分離的大手套與鞋子，出拳輪廓才看得清楚。
// 之後若改用 Blender 模型，只要維持 update(f, dt, time) 介面即可替換。
import { COLORS as C } from './kit'
import { MOVES } from '../sim'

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

  const api = {
    root,
    hit(k) { flash = 1; squashV -= 5 + k * 8 },
    impulse(v) { squashV += v },
    guardFlash() { shieldMat.uniforms.flash.value = 1 },
    dispose() {},
    update(f, dt, time, alpha, { win = false, frozen = false } = {}) {
      const x = f.px + (f.x - f.px) * alpha
      const y = f.py + (f.y - f.py) * alpha
      root.visible = !f.out && f.respawn <= 0
      // 頓幀時被打的人高頻顫動
      const jitter = frozen && f.state === 'hitstun' ? Math.sin(time * 190) * 0.09 : 0
      root.position.set(x + jitter, y, 0)
      if (!root.visible) return

      const blink = f.invul > 0 && Math.sin(time * 34) > 0.35
      root.visible = !blink

      const T = { hf: [0.42, -0.02, 0.3], hb: [0.12, -0.05, -0.36], ff: [0.12, -0.65, 0.17], fb: [-0.12, -0.65, -0.17], rot: 0, sq: 1, hx: 0, tw: 0 }
      let snap = 18
      let spin = 0
      const breathe = Math.sin(time * 4.2 + id) * 0.02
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
        const t = f.t
        const on = t >= m.start
        snap = on ? 60 : 38
        if (f.move === 'jab1') { T.hf = on ? [1.12, 0.12, 0.12] : [-0.2, 0.1, 0.34]; T.rot = on ? -0.16 : 0.08; T.tw = on ? 0.45 : -0.3 }
        if (f.move === 'jab2') { T.hb = on ? [1.18, 0.16, -0.05] : [-0.2, 0.1, -0.34]; T.hf = [0.1, 0.05, 0.38]; T.rot = on ? -0.2 : 0.08; T.tw = on ? -0.5 : 0.3 }
        if (f.move === 'jab3') { T.ff = on ? [1.05, 0.1, 0.05] : [-0.3, -0.4, 0.16]; T.hf = [-0.3, 0.2, 0.45]; T.hb = [-0.3, 0.1, -0.45]; T.rot = on ? 0.5 : -0.2 }
        if (f.move === 'smash') { T.hf = on ? [1.45, 0.14, 0.05] : [-0.65, 0.2, 0.42]; T.hb = [-0.4, 0, -0.4]; T.ff = [0.42, -0.62, 0.16]; T.fb = [-0.55, -0.6, -0.16]; T.rot = on ? -0.34 : 0.2; T.sq = on ? 1.12 : 0.9; T.tw = on ? 0.7 : -0.7 }
        if (f.move === 'spin') { T.hf = [0.95, 0.05, 0.05]; T.hb = [-0.95, 0.05, -0.05]; T.ff = [0.25, -0.5, 0.2]; T.fb = [-0.25, -0.5, -0.2]; api.yawSpin = (api.yawSpin ?? 0) + dt * 32 }
        if (f.move === 'spike') { if (!on) { spin = -26; T.ff = [0.2, -0.3, 0.16]; T.fb = [0.1, -0.3, -0.16] } else { T.ff = [0.06, -0.86, 0.13]; T.fb = [0.0, -0.86, -0.13]; T.hf = [0.3, 0.65, 0.42]; T.hb = [-0.3, 0.65, -0.42]; T.sq = 1.2 } }
      } else if (f.state === 'guard') {
        T.hf = [0.4, 0.3, 0.17]
        T.hb = [0.4, 0.26, -0.17]
        T.sq = 0.88
      } else if (f.state === 'hitstun') {
        T.hf = [0.55, 0.32, 0.45]
        T.hb = [0.45, 0.32, -0.45]
        T.ff = [0.5, -0.45, 0.2]
        T.fb = [0.35, -0.62, -0.2]
        T.rot = 0.45
        snap = 40
        if ((f.launch ?? 0) > 14) spin = 13 + f.launch * 0.35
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
      head.rotation.z = -cur.rot * 0.5
      hairSwing.rotation.z = Math.max(-0.35, Math.min(0.35, f.vy * 0.014)) + Math.sin(time * 5) * 0.02

      handF.position.set(...cur.hf)
      handB.position.set(...cur.hb)
      footF.position.set(...cur.ff)
      footB.position.set(...cur.fb)
      const gs = f.glove > 0 ? (f.glove < 2 && Math.sin(time * 25) > 0 ? 1.4 : 1.9) : 1
      const punch = f.move === 'smash' || f.state === 'charge' ? 1.3 + (f.charge || 0) * 0.55 : f.state === 'attack' ? 1.25 : 1
      handF.scale.setScalar(THREE.MathUtils.lerp(handF.scale.x, gs * punch, k))
      handB.scale.setScalar(THREE.MathUtils.lerp(handB.scale.x, gs * (f.move === 'jab2' ? 1.3 : 1), k))
      footF.scale.setScalar(THREE.MathUtils.lerp(footF.scale.x, f.move === 'jab3' || f.move === 'spike' ? 1.55 : 1, k))

      const wind = Math.min(1, (speed + Math.abs(f.vy) * 0.5) / 8)
      trailA += dt * (5 + wind * 14)
      tails.forEach((j, i) => { j.rotation.z = (1 - wind) * (i ? 0.1 : 1.15) + Math.sin(trailA - i * 1.1) * (0.1 + wind * 0.16) })

      const dizzy = f.state === 'dizzy' || f.state === 'hitstun'
      eyes.forEach((e) => {
        e.visible = !dizzy
        const shut = win || Math.sin(time * 1.3 + id * 2) > 0.992
        e.scale.y = shut ? 0.2 : f.state === 'attack' || f.state === 'charge' ? 0.75 : 1
      })
      dizzyEyes.visible = dizzy
      const open = dizzy || win || f.state === 'attack'
      mouth.scale.set(0.03, open ? 0.075 : 0.025, open ? 0.07 : 0.05)
      stars.visible = f.state === 'dizzy'
      stars.rotation.y = time * 5

      shield.visible = f.state === 'guard'
      const ss = (0.75 + 0.45 * Math.max(0, f.guard)) * (f.t < 0.1 ? 0.8 + f.t * 2 : 1)
      shield.scale.set(ss, ss * 1.08, ss)
      shieldMat.uniforms.power.value = Math.max(0, f.guard)
      shieldMat.uniforms.flash.value = Math.max(f.t < 0.14 && f.parryOk ? 0.5 : 0, shieldMat.uniforms.flash.value - dt * 5)

      flash = Math.max(0, flash - dt * 7)
      const glow = f.state === 'charge' ? f.charge * (0.3 + 0.25 * Math.sin(time * 40)) : 0
      for (const mat of mats) {
        if (flash > 0) mat.emissive.setRGB(flash, flash, flash)
        else mat.emissive.setRGB(glow, glow * 0.7, glow * 0.15)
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
