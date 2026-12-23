// 特效：全部使用物件池，不在戰鬥中產生新物件。
import { COLORS as C } from './kit'

const MAX = 420

export function createFx(kit, scene) {
  const { THREE, flat, starShape } = kit
  const col = new THREE.Color()
  const mtx = new THREE.Matrix4()
  const quat = new THREE.Quaternion()
  const pos = new THREE.Vector3()
  const scl = new THREE.Vector3()
  const euler = new THREE.Euler()

  // 粒子（圓球：煙塵；星形：火花），各用一個 InstancedMesh
  function pool(geo, mat) {
    const mesh = new THREE.InstancedMesh(geo, mat, MAX)
    mesh.frustumCulled = false
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    const list = Array.from({ length: MAX }, () => ({ life: 0, max: 1 }))
    mtx.makeScale(0, 0, 0)
    for (let i = 0; i < MAX; i += 1) {
      mesh.setMatrixAt(i, mtx)
      mesh.setColorAt(i, col.set('#fff'))
    }
    scene.add(mesh)
    let head = 0
    return {
      add(o) {
        const p = list[head]
        Object.assign(p, { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 0, drag: 0, size: 0.2, grow: 0, spin: 0, a: Math.random() * 6, life: 0.4 }, o)
        p.max = p.life
        mesh.setColorAt(head, col.set(o.color ?? '#fff'))
        mesh.instanceColor.needsUpdate = true
        head = (head + 1) % MAX
      },
      update(dt) {
        list.forEach((p, i) => {
          if (p.life <= -1) return
          if (p.life > 0) {
            p.life -= dt
            const k = Math.exp(-p.drag * dt)
            p.vx *= k
            p.vy = p.vy * k - p.g * dt
            p.vz *= k
            p.x += p.vx * dt
            p.y += p.vy * dt
            p.z += p.vz * dt
            p.a += p.spin * dt
            const u = Math.max(0, p.life / p.max)
            const s = p.size * (1 + p.grow * (1 - u)) * Math.min(1, u * 2.2)
            pos.set(p.x, p.y, p.z)
            mtx.compose(pos, quat.setFromEuler(euler.set(0, 0, p.a)), scl.setScalar(Math.max(0, s)))
          } else {
            p.life = -1
            mtx.makeScale(0, 0, 0)
          }
          mesh.setMatrixAt(i, mtx)
        })
        mesh.instanceMatrix.needsUpdate = true
      }
    }
  }
  const smoke = pool(new THREE.SphereGeometry(1, 12, 9), flat('#ffffff'))
  const spark = pool(new THREE.ShapeGeometry(starShape(4, 1, 0.3)), flat('#ffffff', { side: THREE.DoubleSide }))

  // 一次性圖形：爆炸星芒、衝擊環、光柱、擬聲字
  const shots = []
  function shotPool(n, make) {
    const items = Array.from({ length: n }, () => {
      const o = make()
      o.visible = false
      if (!o.isGroup) o.renderOrder = 5 // 群組設定 renderOrder 會蓋過擬聲字
      scene.add(o)
      return { o, t: 0, life: 0, fn: null }
    })
    shots.push(...items)
    let i = 0
    return (life, setup, fn) => {
      const it = items[i]
      i = (i + 1) % n
      it.t = 0
      it.life = life
      it.fn = fn
      it.o.visible = true
      setup(it.o)
      fn(it.o, 0)
    }
  }
  const burst = shotPool(10, () => {
    const g = new THREE.Group()
    const layer = (r, c, z) => {
      const m = new THREE.Mesh(new THREE.ShapeGeometry(starShape(9, r, r * 0.52)), flat(c, { depthWrite: false, transparent: true }))
      m.position.z = z
      m.renderOrder = 1 + z * 100
      g.add(m)
      return m
    }
    layer(1.16, C.ink, 0)
    g.userData.tint = layer(1, C.gold, 0.01)
    layer(0.6, '#fffbe8', 0.02)
    return g
  })
  const ringGeo = new THREE.RingGeometry(0.86, 1, 56)
  const ring = shotPool(16, () => new THREE.Mesh(ringGeo, flat('#ffffff', { transparent: true, side: THREE.DoubleSide, depthWrite: false })))
  const arcGeo = new THREE.RingGeometry(0.62, 1, 32, 1, -1.05, 2.1)
  {
    // 兩端收尖的新月
    const p = arcGeo.attributes.position
    for (let i = 0; i < p.count; i += 1) {
      const x = p.getX(i)
      const y = p.getY(i)
      const r = Math.hypot(x, y)
      const a = Math.atan2(y, x)
      if (r < 0.8) {
        const nr = 1 - 0.38 * Math.cos((a / 1.05) * (Math.PI / 2))
        p.setXY(i, Math.cos(a) * nr, Math.sin(a) * nr)
      }
    }
  }
  const arc = shotPool(8, () => new THREE.Mesh(arcGeo, flat('#ffffff', { transparent: true, side: THREE.DoubleSide, depthWrite: false })))
  const beam = shotPool(6, () => {
    const g = new THREE.Group()
    for (const [w, c, z] of [[1.5, '#ffffff', 0], [1, '#ffffff', 0.05], [0.5, '#fffbe8', 0.1]]) {
      const s = new THREE.Shape([new THREE.Vector2(0, -w), new THREE.Vector2(24, -w * 0.12), new THREE.Vector2(24, w * 0.12), new THREE.Vector2(0, w)])
      const m = new THREE.Mesh(new THREE.ShapeGeometry(s), flat(c, { transparent: true, depthTest: false }))
      m.position.z = z
      g.add(m)
    }
    return g
  })
  const line = shotPool(26, () => new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(0, -0.05), new THREE.Vector2(1, 0), new THREE.Vector2(0, 0.05)])), flat('#fff', { transparent: true, depthTest: false })))

  // 擬聲字貼圖
  const words = {}
  function word(text, color) {
    const key = text + color
    if (!words[key]) {
      const c = document.createElement('canvas')
      c.width = 512
      c.height = 256
      const x = c.getContext('2d')
      const font = (px) => `900 ${px}px "Noto Sans TC","Microsoft JhengHei","PingFang TC",sans-serif`
      x.font = font(168)
      x.font = font(Math.min(168, (168 * 440) / x.measureText(text).width))
      x.textAlign = 'center'
      x.textBaseline = 'middle'
      x.lineJoin = 'round'
      x.lineWidth = 46
      x.strokeStyle = C.ink
      x.strokeText(text, 256, 132)
      x.lineWidth = 20
      x.strokeStyle = '#fff8ee'
      x.strokeText(text, 256, 132)
      x.fillStyle = color
      x.fillText(text, 256, 132)
      const t = new THREE.CanvasTexture(c)
      t.colorSpace = THREE.SRGBColorSpace
      words[key] = t
    }
    return words[key]
  }
  const label = shotPool(6, () => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false, transparent: true }))
    s.renderOrder = 20
    return s
  })

  // 地面裂痕：重摔或下踩時留下
  const crack = shotPool(6, () => new THREE.Mesh(new THREE.ShapeGeometry(starShape(11, 1, 0.24)), flat(C.ink, { transparent: true, depthWrite: false })))
  // 百裂拳的飛拳
  const fist = shotPool(14, () => {
    const g = new THREE.Group()
    const ball = new THREE.SphereGeometry(0.3, 14, 10)
    g.add(new THREE.Mesh(ball, flat(C.p1, { transparent: true })), new THREE.Mesh(ball, kit.inkMaterial(0.05)))
    const tail = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(0, -0.24), new THREE.Vector2(-1.5, 0), new THREE.Vector2(0, 0.24)])), flat(C.p1Light, { transparent: true, side: THREE.DoubleSide }))
    g.add(tail)
    return g
  })
  // 閃電折線
  const bolt = shotPool(12, () => {
    const s = new THREE.Shape([[0, 0.05], [0.3, 0.2], [0.42, 0.02], [0.75, 0.14], [1, 0], [0.72, 0.02], [0.45, -0.12], [0.3, 0.06]].map(([x, y]) => new THREE.Vector2(x, y)))
    return new THREE.Mesh(new THREE.ShapeGeometry(s), flat('#fff', { transparent: true, depthTest: false, side: THREE.DoubleSide }))
  })

  const R = (a, b) => a + Math.random() * (b - a)
  const out = (u) => 1 - (1 - u) ** 3
  const fade = (o, a) => o.traverse((m) => { if (m.material) m.material.opacity = a })

  const api = {
    ring(x, y, size, color, life = 0.3, flatRing = false) {
      ring(life, (o) => {
        o.position.set(x, y, flatRing ? 0 : 0.6)
        o.rotation.set(flatRing ? -Math.PI / 2 : 0, 0, 0)
        o.material.color.set(color)
      }, (o, u) => {
        o.scale.setScalar(0.2 + size * out(u))
        o.material.opacity = 1 - u
      })
    },
    burst(x, y, size, color) {
      const a = Math.random() * 6
      burst(0.17, (o) => {
        // 放在角色後方，剪影才看得清楚
        o.position.set(x, y, -0.7)
        o.rotation.z = a
        o.userData.tint.material.color.set(color)
        fade(o, 1)
      }, (o, u) => {
        o.scale.setScalar(size * (u < 0.25 ? 0.55 + u * 2 : 1.05 - (u - 0.25) ** 2 * 1.7))
      })
    },
    word(text, color, x, y, size = 2) {
      label(0.6, (o) => {
        o.material.map = word(text, color)
        o.material.needsUpdate = true
        o.material.rotation = R(-0.22, 0.22)
        o.position.set(x, y, 1.6)
      }, (o, u) => {
        const s = size * (u < 0.18 ? 0.5 + u * 4.2 : 1.25 - Math.min(0.25, (u - 0.18) * 1.6))
        o.scale.set(s * 2, s, 1)
        o.material.opacity = u > 0.7 ? 1 - (u - 0.7) / 0.3 : 1
      })
    },
    lines(x, y, dir, n, len, color, spread = 0.7) {
      for (let i = 0; i < n; i += 1) {
        const a = dir + R(-spread, spread)
        const l = len * R(0.5, 1.2)
        line(0.2, (o) => {
          o.position.set(x + Math.cos(a) * 0.4, y + Math.sin(a) * 0.4, 0.9)
          o.rotation.z = a
          o.material.color.set(color)
        }, (o, u) => {
          o.position.x += Math.cos(a) * l * 0.1 * (1 - u)
          o.position.y += Math.sin(a) * l * 0.1 * (1 - u)
          o.scale.set(l * (1 - u * 0.8), 1.8 * (1 - u), 1)
          o.material.opacity = 1
        })
      }
    },
    swing(f, move, color) {
      const big = move === 'smash'
      const full = move === 'spin'
      arc(big ? 0.24 : full ? 0.3 : 0.14, (o) => {
        o.material.color.set(big ? '#fff1b0' : color)
        o.rotation.set(full ? -1.15 : 0, 0, 0)
      }, (o, u) => {
        const s = (big ? 1.7 : full ? 1.6 : move === 'jab3' ? 1.35 : 1.05) * (f.glove > 0 ? 1.35 : 1) * (0.75 + 0.3 * out(u))
        o.position.set(f.x + f.facing * (full ? 0 : big ? 0.4 : 0.25), f.y + 0.9, 0.5)
        o.scale.set(s * f.facing, s * (big ? 0.75 : 0.85), 1)
        if (full) o.rotation.z = u * 9
        o.material.opacity = 0.9 * (1 - u)
      })
    },
    crack(x, y, size) {
      const a = Math.random() * 6
      crack(1.6, (o) => {
        o.position.set(x, y + 0.02, 0.1)
        o.rotation.set(-Math.PI / 2, 0, a)
      }, (o, u) => {
        o.scale.setScalar(size * Math.min(1, 0.5 + u * 12))
        o.material.opacity = 0.55 * Math.min(1, (1 - u) * 2)
      })
    },
    fist(x, y, dir) {
      const oy = R(-0.45, 0.55)
      const z = R(0.2, 0.9)
      fist(0.11, (o) => { o.scale.set(dir, 1, 1) }, (o, u) => { o.position.set(x - dir * (1.1 - u * 1.2), y + oy, z) })
    },
    bolt(x, y, angle, len, color) {
      bolt(0.13, (o) => {
        o.position.set(x, y, 0.9)
        o.rotation.z = angle
        o.material.color.set(color)
      }, (o, u) => {
        o.scale.set(len, len * R(0.6, 1.1) * (Math.random() < 0.5 ? -1 : 1), 1)
        o.material.opacity = 1 - u * 0.6
      })
    },
    // 汗滴與碎星：每次受擊都有
    sweat(x, y, dir, n) {
      for (let i = 0; i < n; i += 1) smoke.add({ x, y: y + R(0, 0.5), z: R(0.2, 0.7), vx: dir * R(1, 6), vy: R(3, 8), g: 24, drag: 0.6, size: R(0.05, 0.1), life: R(0.35, 0.6), color: '#d8f3ff' })
    },
    petals(x, y, n, colors, speed = 7) {
      for (let i = 0; i < n; i += 1) {
        const a = R(0, 6.28)
        spark.add({ x, y, z: R(-0.5, 0.9), vx: Math.cos(a) * R(1, speed), vy: Math.sin(a) * R(1, speed) + 1.5, g: 5, drag: 2, size: R(0.1, 0.25), spin: R(-9, 9), life: R(0.4, 1), color: colors[i % colors.length] })
      }
    },
    steam(x, y) {
      smoke.add({ x: x + R(-0.25, 0.25), y, z: R(-0.2, 0.3), vx: R(-0.4, 0.4), vy: R(1.4, 2.4), drag: 1, size: R(0.09, 0.17), grow: 1, life: 0.55, color: '#ffe9e2' })
    },
    dust(x, y, n, power = 1, color = '#fff3e6') {
      for (let i = 0; i < n; i += 1) {
        const s = i % 2 ? 1 : -1
        smoke.add({ x: x + s * R(0, 0.3), y: y + 0.1, z: R(-0.4, 0.5), vx: s * R(1, 4.2) * power, vy: R(0.4, 2) * power, vz: R(-0.6, 0.6), drag: 5, size: R(0.12, 0.25) * (0.7 + power * 0.4), grow: 0.6, life: R(0.22, 0.45), color })
      }
    },
    trail(x, y, size, color) {
      smoke.add({ x: x + R(-0.15, 0.15), y: y + R(-0.2, 0.2), z: -0.3, vx: R(-0.4, 0.4), vy: R(-0.2, 0.8), size, grow: 0.5, life: 0.36, color })
    },
    glint(x, y, color) {
      spark.add({ x: x + R(-0.7, 0.7), y: y + R(-0.6, 0.6), z: 0.7, vy: R(0.5, 2), size: R(0.12, 0.26), life: 0.35, spin: 5, color })
    },
    // 蓄力時往拳頭聚集
    gather(x, y, color, lv) {
      const a = R(0, 6.28)
      const d = R(0.9, 1.5)
      spark.add({ x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, z: 0.6, vx: -Math.cos(a) * d * 4.4, vy: -Math.sin(a) * d * 4.4, size: 0.1 + lv * 0.16, life: 0.22, color })
    },
    hit(x, y, k, angle, color) {
      api.burst(x, y, 0.55 + k * 1.25, k > 0.45 ? C.orange : C.gold)
      api.lines(x, y, angle, 4 + Math.round(k * 9), 1.3 + k * 3.2, '#fffbe8')
      const n = 5 + Math.round(k * 20)
      for (let i = 0; i < n; i += 1) {
        const a = angle + R(-0.9, 0.9)
        const s = R(4, 13) * (0.5 + k)
        spark.add({ x, y, z: R(0, 0.8), vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 16, drag: 2.4, size: R(0.1, 0.24) * (1 + k * 0.5), spin: R(-14, 14), life: R(0.25, 0.6), color: [C.gold, '#fffbe8', color][i % 3] })
      }
      if (k > 0.3) api.ring(x, y, 1.4 + k * 3, '#fffbe8', 0.26)
    },
    boom(x, y) {
      api.burst(x, y, 2.9, C.orange)
      api.ring(x, y, 5, '#fffbe8', 0.36)
      api.ring(x, y, 3.6, C.gold, 0.5)
      for (let i = 0; i < 46; i += 1) {
        const a = R(0, 6.28)
        const s = R(1, 11)
        smoke.add({ x, y, z: R(-1, 1), vx: Math.cos(a) * s, vy: Math.sin(a) * s + 1.5, vz: R(-2, 2), drag: 4.2, size: R(0.25, 0.7), grow: 0.5, life: R(0.35, 0.95), color: ['#fff3c9', C.gold, C.orange, '#ff5b4a', '#6d4a70'][Math.min(4, Math.floor((s / 11) * 3 + Math.random() * 2))] })
      }
      for (let i = 0; i < 18; i += 1) {
        const a = R(0, 6.28)
        spark.add({ x, y, z: 0.8, vx: Math.cos(a) * R(8, 17), vy: Math.sin(a) * R(8, 17), g: 20, drag: 1.5, size: R(0.14, 0.32), spin: 12, life: R(0.4, 0.9), color: C.gold })
      }
    },
    // 出界光柱：朝場內噴發
    ko(x, y, color, light) {
      const a = Math.atan2(3 - y, -x)
      beam(0.75, (o) => {
        o.position.set(x, y, 1)
        o.rotation.z = a
        o.children[0].material.color.set(color)
        o.children[1].material.color.set(light)
      }, (o, u) => {
        o.scale.set(out(Math.min(1, u * 3)), (u < 0.15 ? u / 0.15 : 1 - (u - 0.15) / 0.85) * 1.7, 1)
      })
      api.ring(x, y, 9, light, 0.55)
      api.ring(x, y, 6, '#fffbe8', 0.4)
      for (let i = 0; i < 70; i += 1) {
        const b = a + R(-0.75, 0.75)
        const s = R(6, 30)
        spark.add({ x, y, z: R(-1, 1), vx: Math.cos(b) * s, vy: Math.sin(b) * s, g: 9, drag: 2, size: R(0.2, 0.5), spin: R(-10, 10), life: R(0.6, 1.4), color: [color, light, C.gold, '#fffbe8'][i % 4] })
      }
    },
    confetti() {
      for (let i = 0; i < 5; i += 1) spark.add({ x: R(-9, 9), y: 11, z: R(-2, 2), vx: R(-1, 1), vy: -1, g: 2.5, drag: 0.6, size: R(0.14, 0.28), spin: R(-9, 9), life: 3, color: [C.p1, C.p2, C.gold, C.grass][i % 4] })
    },
    update(dt) {
      smoke.update(dt)
      spark.update(dt)
      for (const s of shots) {
        if (!s.o.visible) continue
        s.t += dt
        if (s.t >= s.life) s.o.visible = false
        else s.fn(s.o, s.t / s.life)
      }
    }
  }
  return api
}
