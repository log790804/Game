// 暫代場景：深色球場、地板線與籃框，只求看得清楚。正式畫風定案後，整個 render/ 會換掉。
import { cel, mixHex, stroke } from '@/shared/arcade2d/paint'
import { BOARD, HOOP_X, RIM, THREE as ARC } from '../sim'

const TEAM = ['#ff5f93', '#3f9dff']

export function createCourt(paint, scene) {
  const { THREE } = paint
  // 100 單位 = 1 公尺，原點在地面中央、y 向下
  scene.add(paint.layer(2400, 1500, (x) => {
    const g = x.createLinearGradient(0, -950, 0, 0)
    ;[[0, '#141a33'], [1, '#33406b']].forEach(([a, c]) => g.addColorStop(a, c))
    x.fillStyle = g
    x.fillRect(-1200, -1100, 2400, 1500)
    const floor = x.createLinearGradient(0, -48, 0, 260)
    floor.addColorStop(0, '#a9683f'); floor.addColorStop(1, '#5f3428')
    x.fillStyle = floor
    x.fillRect(-1200, -48, 2400, 460)
    const P = (px, z) => `${px * 100 * (1 + z * 0.0013)} ${z - 48}`
    const quad = (a, b, z1, z2) => `M ${P(a, z1)} L ${P(b, z1)} L ${P(b, z2)} L ${P(a, z2)} Z`
    const lines = [quad(-9.3, 9.3, 12, 150), `M ${P(0, 12)} L ${P(0, 150)}`]
    for (const s of [-1, 1]) {
      const key = quad(s * (HOOP_X - 2.6), s * 9.3, 12, 150)
      x.fillStyle = mixHex(TEAM[s > 0 ? 0 : 1], '#5f3428', 0.45)
      x.fill(new Path2D(key))
      lines.push(key)
      let d = ''
      for (let i = 0; i <= 30; i += 1) {
        const a = (i / 30) * Math.PI
        d += `${i ? 'L' : 'M'} ${P(s * (HOOP_X - Math.sin(a) * ARC), 81 - Math.cos(a) * 69)} `
      }
      lines.push(d)
    }
    for (const d of lines) stroke(x, d, 'rgba(255,245,225,.8)', 5)
  }, { ox: 1200, oy: 1100, unit: 100, res: 1, order: 0 }))

  // 籃框：柱子固定，籃板與框會晃動；前半框和籃網畫在球的前面
  const hoops = [1, -1].map((dir, id) => {
    const c = TEAM[id]
    const add = (parent, w, h, draw, o) => { const m = paint.layer(w, h, draw, o); parent.add(m); return m }
    const base = new THREE.Group()
    base.scale.x = dir
    const px = BOARD.gap * 200
    add(base, 420, 860, (x) => {
      cel(x, 'M 226 8 L 226 -640 Q 226 -700 180 -706 L 156 -706 L 156 -682 L 178 -680 Q 200 -676 200 -640 L 200 8 Z', { fill: ['#7ab4d2', '#4c7fa6', '#38608a'], y: [-700, 8], line: '#243f5e', lw: 5, light: [['M 206 0 L 206 -640 L 211 -640 L 211 0 Z', 'rgba(255,255,255,.55)']] })
      cel(x, 'M 184 12 L 190 -170 Q 213 -184 236 -170 L 242 12 Z', { fill: [mixHex(c, '#ffffff', 0.4), c, mixHex(c, '#30103c', 0.3)], y: [-180, 12], line: mixHex(c, '#30103c', 0.62), lw: 5, light: [['M 192 0 L 198 -164 L 206 -168 L 204 0 Z', 'rgba(255,255,255,.55)']] })
    }, { ox: 60, oy: 760, order: 70 })
    base.position.set(dir * HOOP_X, 0, 0)
    const board = new THREE.Group()
    board.scale.x = dir
    // 側面看到的籃板：略帶透視，露出正面
    add(board, 240, 400, (x) => {
      cel(x, `M ${px - 6} 34 L ${px - 6} -274 L ${px + 34} -292 L ${px + 34} 14 Z`, { fill: ['#ffffff', '#e3f3ff', '#c3def2'], y: [-290, 30], line: '#33557a', lw: 5, light: [[`M ${px - 4} -120 L ${px + 34} -200 L ${px + 34} -150 L ${px - 4} -70 Z`, 'rgba(255,255,255,.9)']] })
      stroke(x, `M ${px + 4} -30 L ${px + 4} -118 L ${px + 25} -128 L ${px + 25} -40 Z`, c, 6)
      cel(x, `M ${px - 10} 38 L ${px - 10} -278 L ${px - 2} -278 L ${px - 2} 38 Z`, { fill: ['#fff', '#8fb4d0'], y: [-278, 38], line: '#33557a', lw: 3 })
    }, { ox: 30, oy: 330, order: 72 })
    const rim = new THREE.Group()
    const net = (front) => (x) => {
      const w = RIM * 200
      const cs = Array.from({ length: 8 }, (_, i) => i)
      const at = (i, k) => {
        const u = (i / 7) * 2 - 1
        const n = 1 - k * 0.42 + (k > 0.75 ? (k - 0.75) * 0.35 : 0)
        return [u * w * n, (front ? 1 : -1) * Math.sqrt(1 - u * u) * 20 * n + k * 108]
      }
      for (const [col, lw] of [['rgba(70,90,130,.6)', 7], ['#ffffff', 3.6]]) {
        for (const i of cs) for (let r = 0; r < 4; r += 1) {
          const [a, b] = at(i, r / 4)
          for (const j of [i - 1, i + 1]) {
            if (j < 0 || j > 7) continue
            const [e, f] = at((i + j) / 2, (r + 1) / 4)
            stroke(x, `M ${a} ${b} L ${e} ${f}`, col, lw)
          }
        }
      }
    }
    const nets = [
      add(rim, 260, 170, net(false), { oy: 30, order: 73, opacity: 0.7 }),
      add(rim, 260, 170, net(true), { oy: 30, order: 193 })
    ]
    const ring = (front) => (x) => {
      const w = RIM * 200 + 6
      const d = `M ${-w} 0 A ${w} 21 0 0 ${front ? 0 : 1} ${w} 0`
      stroke(x, d, '#7a2414', 19); stroke(x, d, front ? '#ff7a35' : '#d9531f', 12)
      if (front) stroke(x, `M ${-w * 0.8} 10 Q ${-w * 0.4} 20 0 18`, 'rgba(255,240,190,.9)', 4)
    }
    add(rim, 260, 80, ring(false), { order: 74 })
    add(rim, 260, 80, ring(true), { order: 194 })
    const arm = add(board, 120, 60, (x) => cel(x, 'M -4 -9 L 48 -14 L 48 14 L -4 8 Z', { fill: ['#ff9a5c', '#c4481e'], y: [-14, 14], line: '#7a2414', lw: 4 }), { ox: 20, order: 72 })
    arm.position.x = RIM
    scene.add(base, board, rim)
    return { dir, base, board, rim, nets, kick: 0, kickV: 0, sway: 0, swayV: 0 }
  })

  return {
    // 籃網往下甩、籃板震動
    kick(id, power) { hoops[id].kickV += power },
    rattle(id, power) { hoops[id].swayV += power },
    update(sim, dt) {
      const t = sim.time
      hoops.forEach((h, i) => {
        for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 1 / 240) {
          const s = Math.min(left, 1 / 240)
          h.kickV += (-h.kick * 260 - h.kickV * 9) * s
          h.kick += h.kickV * s
          h.swayV += (-h.sway * 900 - h.swayV * 12) * s
          h.sway += h.swayV * s
        }
        const q = sim.hoops[i]
        const y = q.y
        h.base.rotation.z = h.sway * 0.12
        h.board.position.set(h.dir * HOOP_X + h.sway * 0.1, y, 0)
        h.board.rotation.z = h.sway * 0.35
        h.rim.position.set(q.x + h.sway * 0.1, y - Math.abs(h.sway) * 0.15, 0)
        h.rim.rotation.z = h.sway * 0.3 * h.dir
        h.rim.scale.x = q.r / RIM
        for (const n of h.nets) {
          n.scale.set(1 - h.kick * 0.25, Math.max(0.25, 1 + h.kick), 1)
          n.rotation.z = Math.sin(t * 1.7 + i) * 0.03 + h.sway * 0.3
        }
      })
    }
  }
}
