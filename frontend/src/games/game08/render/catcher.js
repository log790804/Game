// 頂著籃子的角色：依規則狀態挑選動作格，籃子與籃內水果另外疊上去。
import { createSway } from '@/shared/pixel/swing'
import { GROUND, RIM, RULES, W } from '../sim'

// 遊戲座標 64 = 1 公尺（畫面 40 像素）
export const X = (x) => (x - W / 2) / 64
export const Y = (y) => (GROUND - y) / 64
export const RIM_M = RIM / 64
export const TEAM = ['#ff4a5a', '#3f9dff']
export const RAMP = ['fire', 'ice']

// 籃內水果由下往上堆：4、4、3、1（像素，原點在籃口中央）
const PILE = [[-21, 1], [21, 1], [-7, 2], [7, 1], [-15, 11], [14, 11], [0, 12], [26, 9], [-8, 21], [7, 22], [-24, 9], [0, 31]]

export function createCatcher(kit, stage, sheets, art, id) {
  const z = 14 + id * 6
  const body = kit.sprite(sheets.body, { z })
  const back = kit.image(art('bback'), 80, 40, { z: z + 0.1, normal: true })
  const front = kit.image(art(`bfront${id + 1}`), 80, 48, { z: z + 0.8, normal: true })
  const pile = PILE.map((p, i) => Object.assign(kit.sprite(sheets.items, { z: z + 0.2 + i * 0.03 }).show(false), { type: '', pop: 0 }))
  const bomb = kit.sprite(sheets.items, { z: z + 0.7 }).show(false)
  const ice = kit.image(art('ice'), 80, 48, { z: z + 0.9 }).show(false)
  const bubble = kit.image(art('bubble'), 104, 104, { z: z + 1 }).show(false)
  const ghosts = Array.from({ length: 5 }, () => Object.assign(kit.sprite(sheets.body, { z: z - 0.5 }).show(false), { life: 0 }))
  const px = 1 / stage.ppm
  const st = { x: 0, y: 0, top: RIM_M }
  let run = 0
  let time = 0
  let landT = 0
  let hitT = 9
  let flash = 0
  let ghostT = 0
  let ghostI = 0
  let sway = 0
  let swayV = 0
  let dip = 0
  let dipV = 0
  const reel = createSway({ stiff: 260, damp: 17, max: 0.34 })

  function pick(cat, dt, { win, lose }) {
    if (win) return ['win', time * 9]
    if (lose) return ['lose', time * 5]
    if (cat.stun > 0) return ['hurt', cat.stun < 0.12 ? 2 : hitT < 0.09 ? 0 : 1]
    if (cat.dash > 0) return ['dash', cat.dash > 0.12 ? 0 : cat.dash > 0.05 ? 1 : 2]
    if (cat.guard > 0) return ['guard', time * 10]
    if (cat.skid > 0 && cat.ground) return ['skid', 0]
    if (cat.throwT > 0) return ['throw', cat.throwT > 0.16 ? 0 : cat.throwT > 0.07 ? 1 : 2]
    if (!cat.ground) return [cat.vy < 0 ? 'jump' : 'fall', time * 9]
    if (Math.abs(cat.vx) > 45) {
      run += Math.abs(cat.vx) * dt * 0.036
      return ['run', run]
    }
    if (landT > 0) return ['land', 0]
    return ['idle', time * 7]
  }

  return {
    st,
    land(v) { if (v > 300) landT = 0.09; dipV -= v / 170 },
    bump(k = 1) { dipV -= 5 * k },
    hurt(dir = 1, k = 0.5) { hitT = 0; flash = 1; swayV -= 9 * dir; dipV += 4; reel.push(dir * (3 + k * 4)) },
    reset() { ghosts.forEach((g) => { g.life = 0; g.show(false) }) },
    update(cat, dt, alpha, mode) {
      time += dt
      hitT += dt
      landT -= dt
      st.x = X(cat.px + (cat.x - cat.px) * alpha)
      st.y = Y(cat.py + (cat.y - cat.py) * alpha)
      const [name, at] = pick(cat, dt, mode)
      const i = Math.floor(at)
      const u = body.u
      // 中招時往受力方向歪倒再彈回
      const lean = reel.step(dt)
      body.frame(name, i).at(st.x + lean * 0.5, st.y)
      u.rot.value = -lean
      u.flip.value = cat.face
      // 無敵時閃爍；冰凍時整隻泛藍；帶磁鐵時外框發紫光
      const blink = cat.safe > 0 && cat.stun <= 0 && Math.sin(time * 38) > 0.2
      const cold = cat.frozen > 0 && !mode.win && !mode.lose
      flash = Math.max(0, flash - dt * 9)
      body.flash(flash > 0.35 ? '#ffffff' : '#ff5a4a', flash > 0.35 ? 0.9 : flash)
      body.edge('#e08aff', cat.magnet > 0 ? 0.6 + 0.4 * Math.sin(time * 12) : 0)
      for (const s of [body, back, front, ...pile]) {
        s.u.alpha.value = blink ? 0.72 : 1
        s.u.mul.value.set(cold ? 0.62 : 1, cold ? 0.9 : 1, cold ? 1.25 : 1)
      }

      // 籃子的晃動以小步積分，低幀率也不會發散
      for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 1 / 120) {
        const h = Math.min(left, 1 / 120)
        swayV += ((-cat.vx * 0.00022 - sway) * 170 - swayV * 9) * h
        sway += swayV * h
        dipV += (-dip * 420 - dipV * 18) * h
        dip += dipV * h
      }
      const bob = name === 'run' ? Math.abs(Math.cos((i / 8) * Math.PI * 2)) * 1.4 : name === 'land' ? -5 : name === 'win' ? 3.6 * Math.abs(Math.sin(((i % 6) / 6) * Math.PI * 2)) : 0
      let bx = 0
      let by = bob + Math.max(-7, Math.min(6, dip * 14))
      let rot = sway
      if (name === 'dash') { bx = -5; by -= 4; rot += 0.16 }
      else if (name === 'hurt') { bx = -7; by -= 3; rot += 0.24 }
      else if (name === 'guard') { bx = 9; by = -29; rot = 0 }
      else if (name === 'skid') { bx = -3; by -= 6; rot -= 0.14 * cat.face }
      else if (name === 'throw') { bx = -2; rot -= 0.06 }
      bx *= cat.face
      rot *= name === 'dash' || name === 'hurt' ? cat.face : 1
      let rx = st.x + bx * px
      let ry = st.y + RIM_M + by * px
      if (mode.lose) { rx = st.x - cat.face * 1.1; ry = st.y + 0.72; rot = cat.face * 0.12 }
      rot = Math.max(-0.42, Math.min(0.42, rot))
      const c = Math.cos(rot)
      const s = Math.sin(rot)
      const put = (o, x, y) => o.at(stage.snap(rx + (x * c - y * s) * px), stage.snap(ry + (x * s + y * c) * px))
      put(back, 0, -12).u.rot.value = rot
      put(front, 0, -12).u.rot.value = rot
      let top = 0
      pile.forEach((p, k) => {
        const type = cat.basket[k] ?? ''
        if (type !== p.type) {
          p.type = type
          p.pop = type ? 1 : 0
          if (type) p.frame(`${type}s`, (k * 3) % 8)
        }
        p.show(!!type)
        if (!type) return
        p.pop = Math.max(0, p.pop - dt * 7)
        const [x, y] = PILE[k]
        put(p, x - sway * y * 1.4, y + Math.sin(p.pop * Math.PI) * 7)
        top = Math.max(top, y + 9)
      })
      st.top = ry - st.y + top * px

      bomb.show(!!cat.bomb)
      if (cat.bomb) {
        const hot = cat.bomb.fuse < 0.8
        const beat = Math.sin(cat.bomb.fuse * (hot ? 46 : 20)) > 0.2
        put(bomb, 0, top + 11 + (beat ? 1 : 0)).frame('bomb', 0).flash(hot ? '#ff3a24' : '#ffb03a', beat ? (hot ? 0.75 : 0.25) : 0)
        stage.light(rx, ry + 0.8, '#ff8a3a', hot ? 3 : 2, beat ? 0.8 : 0.35)
        st.fuse = [rx + 0.2, ry + (top + 23) * px]
      } else st.fuse = null
      ice.show(cold).at(st.x, st.y + 0.36)
      ice.u.alpha.value = Math.min(1, cat.frozen * 2.4)
      bubble.show(cat.shield && Math.sin(time * 50) < 0.9).at(st.x, st.y + 1.15)

      // 衝撞殘影
      ghostT -= dt
      if (cat.dash > 0 && ghostT <= 0 && dt) {
        ghostT = 0.03
        const g = ghosts[ghostI]
        ghostI = (ghostI + 1) % ghosts.length
        g.copy(body).flash(TEAM[id], 0.85).show(true).life = 0.22
      }
      for (const g of ghosts) {
        if (g.life <= 0) continue
        g.life -= dt
        g.u.alpha.value = Math.max(0, g.life / 0.3)
        if (g.life <= 0) g.show(false)
      }
    },
    full: (cat) => cat.basket.length / RULES.capacity
  }
}
