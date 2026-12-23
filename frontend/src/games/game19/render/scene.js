// 把模擬狀態畫成 3D 畫面，並把事件轉成特效、鏡頭震動。
import { assetUrl } from '@/utils/assetUrl'
import { COLORS as C, createKit } from './kit'
import { createFighterModel } from './fighter'
import { createWorld } from './world'
import { createFx } from './fx'
import { MOVES } from '../sim'

const TINT = [C.p1, C.p2]
const LIGHT = [C.p1Light, C.p2Light]

export async function loadThree() {
  // 用完整網址載入 repo 內既有的 Three.js，不需新增套件
  const url = new URL(assetUrl('/vendor/three/three.module.js'), document.baseURI).href
  return import(/* @vite-ignore */ url)
}

export function createScene(THREE, canvas, { calm = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  const scene = new THREE.Scene()
  scene.fog = new THREE.Fog('#c58bb0', 38, 120)
  const camera = new THREE.PerspectiveCamera(30, 16 / 9, 1, 400)
  const kit = createKit(THREE)

  scene.add(new THREE.HemisphereLight('#ffe9f0', '#8a6bb5', 1.5))
  const sun = new THREE.DirectionalLight('#fff0d8', 2.4)
  sun.position.set(6, 17, 12)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 10, bottom: -6, near: 1, far: 45 })
  sun.shadow.bias = -0.0006
  sun.shadow.normalBias = 0.03
  scene.add(sun)

  const world = createWorld(kit, scene)
  const fx = createFx(kit, scene)
  const models = [0, 1].map((i) => {
    const m = createFighterModel(kit, i)
    scene.add(m.root)
    return m
  })

  // 腳下標記：空中也看得出落點
  const marks = [0, 1].map((i) => {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.36, 0.5, 32), kit.flat(TINT[i], { transparent: true, opacity: 0.85, depthWrite: false }))
    m.rotation.x = -Math.PI / 2
    scene.add(m)
    return m
  })
  // 出界時畫面邊緣的指示箭頭
  const arrows = [0, 1].map((i) => {
    const g = new THREE.Group()
    const s = new THREE.Shape([new THREE.Vector2(0.75, 0), new THREE.Vector2(-0.45, 0.6), new THREE.Vector2(-0.2, 0), new THREE.Vector2(-0.45, -0.6)])
    const back = new THREE.Mesh(new THREE.ShapeGeometry(s), kit.flat(C.ink, { depthTest: false }))
    back.scale.setScalar(1.35)
    const front = new THREE.Mesh(new THREE.ShapeGeometry(s), kit.flat(TINT[i], { depthTest: false }))
    back.renderOrder = 30
    front.renderOrder = 31
    g.add(back, front)
    scene.add(g)
    return g
  })

  // 道具
  const { part, toon } = kit
  const sphere = new THREE.SphereGeometry(1, 24, 18)
  const bombs = [0, 1, 2, 3].map(() => {
    const g = new THREE.Group()
    const mat = toon('#5b4a78')
    g.add(part(sphere, mat, { scale: [0.5, 0.5, 0.5], ink: 0.1 }))
    g.add(part(new THREE.CylinderGeometry(0.16, 0.16, 0.16, 14), C.gold, { pos: [0, 0.52, 0] }))
    g.add(part(new THREE.CylinderGeometry(0.035, 0.035, 0.3, 8), C.white, { pos: [0.06, 0.7, 0], rot: [0, 0, -0.4], ink: 0.02 }))
    const hi = new THREE.Mesh(sphere, kit.flat('#ffffff'))
    hi.scale.set(0.1, 0.07, 0.03)
    hi.position.set(-0.17, 0.22, 0.42)
    g.add(hi)
    g.userData.mat = mat
    g.visible = false
    scene.add(g)
    return g
  })
  const pickup = new THREE.Group()
  pickup.add(part(sphere, C.gold, { scale: [0.42, 0.38, 0.36], ink: 0.1 }))
  pickup.add(part(sphere, C.gold, { pos: [0.1, 0.28, 0.12], scale: [0.18, 0.14, 0.14], ink: 0.18 }))
  pickup.add(part(new THREE.CylinderGeometry(0.24, 0.28, 0.2, 18), C.white, { pos: [0, -0.4, 0] }))
  scene.add(pickup)

  const cam = { x: 0, y: 3, d: 30, trauma: 0, zoom: 0, zx: 0, zy: 0, zt: 0 }
  let clock = 0
  let emitT = 0
  let size = [1, 1, 1]
  let quality = 1
  let slowFrames = 0
  const shake = (n) => { cam.trauma = Math.min(1, cam.trauma + n * (calm ? 0.25 : 1)) }

  const api = {
    renderer,
    resize(w, h, ratio) {
      size = [w, h, ratio]
      renderer.setPixelRatio(ratio * quality)
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
    },
    event(e, sim) {
      const f = sim.fighters[e.id]
      const m = models[e.id]
      switch (e.type) {
        case 'jump':
          if (e.air) fx.ring(e.x, e.y + 0.1, 1.1, '#fffbe8', 0.25, true)
          fx.dust(e.x, e.y, e.air ? 5 : 7, 0.7)
          m.impulse(5)
          break
        case 'land':
          fx.dust(e.x, e.y, 8, Math.min(1.2, e.v / 14))
          m.impulse(-Math.min(6, e.v * 0.38))
          break
        case 'ledge': fx.dust(e.x, e.y, 6, 0.8); break
        case 'bounce':
          fx.dust(e.x, e.y, 14, 1.5)
          fx.ring(e.x, e.y + 0.05, 2, '#fffbe8', 0.3, true)
          shake(0.25)
          break
        case 'slam':
          fx.dust(e.x, e.y, 18, 1.7)
          fx.ring(e.x, e.y + 0.05, 2.6, LIGHT[e.id], 0.32, true)
          m.impulse(-7)
          shake(0.25)
          break
        case 'swing':
          if (e.move !== 'spike') fx.swing(f, e.move, LIGHT[e.id])
          if (e.move === 'smash') fx.dust(e.x - e.facing * 0.5, e.y, 9, 1.2)
          break
        case 'charge':
          fx.ring(f.x, f.y + 0.8, 0.9 + e.lv * 0.45, e.lv === 3 ? C.gold : '#fffbe8', 0.25)
          break
        case 'hit': {
          m.hit(e.k)
          fx.hit(e.x, e.y, e.k, e.angle < 0 ? -1.2 : e.dir > 0 ? e.angle : Math.PI - e.angle, LIGHT[e.id])
          shake(0.1 + e.k * 0.6)
          if (e.k > 0.42) {
            const big = e.k > 0.75
            fx.word(e.source === 'bomb' ? '轟!' : e.source === 'spike' ? '咚!' : big ? '碰!!' : '啪!', big ? '#ff5b4a' : C.gold, e.x - e.dir * 0.8, e.y + 2.2, big ? 2.5 : 1.8)
          }
          if (e.k > 0.6) world.cheer(e.k * 0.8)
          break
        }
        case 'guard': m.guardFlash(); fx.lines(e.x, e.y, Math.random() * 6, 5, 1, LIGHT[e.id], 3.1); break
        case 'parry':
          fx.burst(e.x, e.y, 1.6, '#bff6ff')
          fx.ring(e.x, e.y, 4, '#bff6ff', 0.4)
          fx.lines(e.x, e.y, 0, 14, 3, '#e9feff', 3.1)
          fx.word('格擋!', '#35c9e8', f.x, f.y + 3, 1.8)
          api.focus(e.x, e.y, 0.35)
          shake(0.3)
          world.cheer(0.9)
          break
        case 'clash':
          fx.burst(e.x, e.y, 1.9, '#ffffff')
          fx.ring(e.x, e.y, 4.4, C.p1Light, 0.35)
          fx.ring(e.x, e.y, 3, C.p2Light, 0.35)
          fx.lines(e.x, e.y, 0, 16, 3.4, '#fffbe8', 3.1)
          fx.word('鏘!', '#b48bff', e.x, e.y + 1.8, 2.3)
          shake(0.55)
          world.cheer(0.8)
          break
        case 'guardBreak':
          fx.burst(e.x, e.y, 1.7, '#ff7a6b')
          fx.word('破防!', '#ff5b4a', f.x, f.y + 2.6, 2)
          shake(0.45)
          break
        case 'bombHit':
          fx.hit(e.x, e.y, 0.35 + Math.min(0.4, e.rally * 0.12), f.facing > 0 ? 0 : Math.PI, C.gold)
          if (e.rally > 0) fx.word(`${e.rally + 1} 連擊回!`, C.gold, e.x, e.y + 1.7, 1.6)
          shake(0.15 + e.rally * 0.05)
          break
        case 'boom': fx.boom(e.x, e.y); shake(0.8); world.cheer(0.9); break
        case 'glove':
          fx.burst(e.x, e.y, 1.2, C.gold)
          fx.ring(e.x, e.y, 2.6, C.gold)
          fx.word('巨拳!', C.orange, e.x, e.y + 1.9, 1.9)
          break
        case 'respawn': fx.ring(e.x, e.y + 0.8, 2.6, LIGHT[e.id], 0.4); break
        case 'ko':
          fx.ko(e.x, e.y, TINT[e.id], LIGHT[e.id])
          shake(1)
          world.cheer(1.8)
          break
        default:
      }
    },
    focus(x, y, seconds) {
      cam.zx = x
      cam.zy = y
      cam.zt = seconds
    },
    frame(sim, dt, alpha, real) {
      clock += dt
      // 電腦跑不動時逐步降低解析度，優先保住流暢度
      slowFrames = real > 1 / 45 ? slowFrames + 1 : Math.max(0, slowFrames - 2)
      if (slowFrames > 60 && quality > 0.5) {
        slowFrames = 0
        quality -= 0.17
        api.resize(...size)
      }
      const frozen = sim.freeze > 0
      const a = frozen ? 1 : alpha
      const over = sim.phase === 'over'
      world.update(sim, dt, clock, a)
      sim.fighters.forEach((f, i) => {
        models[i].update(f, dt, clock, a, { frozen, win: over && sim.winner === i && !!f.ground })
        // 落點標記
        let gy = null
        if (!f.out && f.respawn <= 0) for (const p of sim.platforms) if (Math.abs(f.x - p.x) < p.half + 0.2 && p.y <= f.y + 0.1 && (gy === null || p.y > gy)) gy = p.y
        marks[i].visible = gy !== null
        if (gy !== null) {
          marks[i].position.set(f.x, gy + 0.03, 0)
          marks[i].scale.setScalar(Math.max(0.5, 1.1 - (f.y - gy) * 0.07))
        }
      })

      // 持續性特效以固定頻率產生，與更新率無關
      emitT += frozen ? 0 : dt
      while (emitT > 1 / 60) {
        emitT -= 1 / 60
        for (const f of sim.fighters) {
          if (f.out || f.respawn > 0) continue
          if (f.state === 'hitstun' && f.launch > 11) fx.trail(f.x, f.y + 0.8, 0.16 + f.launch * 0.012, f.launch > 20 ? [C.orange, C.gold][Math.random() * 2 | 0] : '#fff3e6')
          if (f.state === 'charge') fx.gather(f.x - f.facing * 0.4, f.y + 0.9, f.charge > 0.66 ? C.orange : C.gold, f.charge)
          if (f.glove > 0 && Math.random() < 0.3) fx.glint(f.x, f.y + 0.8, C.gold)
          if (f.state === 'attack' && f.move === 'spike' && f.t > MOVES.spike.start) fx.trail(f.x, f.y + 0.8, 0.22, LIGHT[f.id])
          if (f.state === 'free' && f.ground && Math.abs(f.vx) > 7 && Math.random() < 0.14) fx.dust(f.x - f.facing * 0.3, f.y, 1, 0.5)
        }
        for (const b of sim.bombs) if (b.hot > 0) fx.trail(b.x, b.y, 0.26, b.owner >= 0 ? LIGHT[b.owner] : C.gold)
        if (over && sim.winner >= 0 && Math.random() < 0.35) fx.confetti()
      }

      bombs.forEach((g, i) => {
        const b = sim.bombs[i]
        g.visible = !!b
        if (!b) return
        g.position.set(b.px + (b.x - b.px) * a, b.py + (b.y - b.py) * a, 0)
        g.rotation.z -= b.vx * dt * 1.4
        const tick = Math.sin(clock * (b.fuse < 1.5 ? 32 : b.fuse < 3 ? 16 : 6)) > 0.4
        g.userData.mat.emissive.set(tick ? '#d8302a' : '#000000')
        g.scale.setScalar(tick && b.fuse < 3 ? 1.12 : 1)
        g.userData.mat.color.set(b.owner < 0 ? '#5b4a78' : TINT[b.owner])
      })
      const p = sim.pickups[0]
      pickup.visible = !!p && (p.life > 2.5 || Math.sin(clock * 20) > -0.2)
      if (p) {
        pickup.position.set(p.x, p.py + (p.y - p.py) * a + 0.12 + Math.sin(clock * 4) * 0.08, 0)
        pickup.rotation.y = clock * 2.6
      }

      // 鏡頭：框住兩位玩家，頓幀與結束時推近
      const live = sim.fighters.filter((f) => !f.out && f.respawn <= 0)
      let x0 = -4, x1 = 4, y0 = 0.3, y1 = 4
      for (const f of live) {
        const lx = f.x + f.vx * 0.08
        x0 = Math.min(x0, lx - 2.1)
        x1 = Math.max(x1, lx + 2.1)
        y0 = Math.min(y0, f.y - 1)
        y1 = Math.max(y1, f.y + 3)
      }
      if (over && live.length === 1) {
        ({ x: x0, y: y0 } = live[0])
        // 勝利者放在畫面左側，右側留給結算
        x1 = x0 + 4.2
        x0 += 0.8
        y1 = y0 + 3.4
      }
      x0 = Math.max(-14, x0); x1 = Math.min(14, x1); y0 = Math.max(-5.5, y0); y1 = Math.min(12, y1)
      const tan = Math.tan((camera.fov * Math.PI) / 360)
      let d = Math.max((x1 - x0) / 2 / tan / camera.aspect, (y1 - y0) / 2 / tan) * 1.12 + 2
      d = Math.max(over ? 12 : 16, d)
      let tx = (x0 + x1) / 2
      let ty = (y0 + y1) / 2
      cam.zt -= real
      if (cam.zt > 0 && !calm) {
        d *= 0.72
        tx = cam.zx
        ty = cam.zy + 0.4
      }
      const kc = 1 - Math.exp(-real * (cam.zt > 0 ? 13 : over ? 2.4 : 4.5))
      cam.x += (tx - cam.x) * kc
      cam.y += (ty - cam.y) * kc
      cam.d += (d - cam.d) * kc
      cam.trauma = Math.max(0, cam.trauma - real * 1.9)
      const s = cam.trauma ** 2 * cam.d * 0.022
      const n = performance.now() / 1000
      const sx = Math.sin(n * 71) * s
      const sy = Math.sin(n * 83 + 2) * s
      camera.position.set(cam.x * 0.94 + sx, cam.y + cam.d * 0.13 + sy, cam.d)
      camera.lookAt(cam.x + sx, cam.y + sy, 0)
      camera.rotation.z += Math.sin(n * 59) * cam.trauma ** 2 * 0.02

      const hh = cam.d * tan
      const hw = hh * camera.aspect
      sim.fighters.forEach((f, i) => {
        const g = arrows[i]
        const ax = f.x - cam.x
        const ay = f.y + 0.8 - cam.y
        g.visible = !f.out && f.respawn <= 0 && (Math.abs(ax) > hw + 0.3 || Math.abs(ay) > hh + 0.3)
        if (g.visible) {
          g.position.set(cam.x + Math.max(-hw + 1.3, Math.min(hw - 1.3, ax)), cam.y + Math.max(-hh + 1.3, Math.min(hh - 1.3, ay)), 1)
          g.rotation.z = Math.atan2(ay, ax)
        }
      })

      fx.update(dt)
      renderer.render(scene, camera)
    },
    dispose() {
      scene.traverse((o) => {
        o.geometry?.dispose()
        for (const m of [o.material].flat()) if (m) { m.map?.dispose(); m.dispose() }
      })
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
  return api
}
