// 兩座小吃塔：三個等級、四種表情，屋頂上有一鍋會傾倒的湯。
import { FIELD, hpRate, ULT } from '../sim'

const { floor, max, min, PI, sin } = Math
export const ROOF = [3.02, 4.42, 5.95] // 各等級屋頂的高度
const FOOT = -0.12

export function createTowers(kit, stage, fx, quad, sheets) {
  const list = [0, 1].map((id) => ({
    id, dir: id ? -1 : 1, x: FIELD.towerX[id],
    shadow: quad(190, 26, 1, {}, 'void main(){ vec2 q = p/s*2.; if (dot(q, q) > 1.) discard; gl_FragColor = vec4(vec3(.02,.01,.05)*.45, .45); }'),
    pot: kit.sprite(sheets.towers, { z: 2 }),
    body: kit.sprite(sheets.towers, { z: 3 }),
    hit: 0, shake: 0, pop: 0, tip: 0, fire: 0, down: -1
  }))
  return {
    list,
    hurt(id, k) { const w = list[id]; w.hit = 0.09; w.shake = min(1, w.shake + k) },
    grow(id) { list[id].pop = 1 },
    fire(id) { list[id].fire = 1 },
    fall(id) { list[id].down = 0 },
    mouth(sim, id) { return [list[id].x + list[id].dir * 0.8, 1.9] },
    draw(sim, dt, time) {
      for (const w of list) {
        const p = sim.players[w.id]
        const rate = hpRate(p)
        w.hit -= dt
        w.shake = max(0, w.shake - dt * 4)
        w.pop = max(0, w.pop - dt * 1.8)
        w.fire = max(0, w.fire - dt * 5)
        const dead = p.hp <= 0
        const state = dead ? 'dead' : rate < 0.3 ? 'low' : rate < 0.62 ? 'hurt' : 'ok'
        const lv = p.towerLv + 1
        const jig = sin(time * 90) * w.shake * 0.12
        const bounce = w.pop > 0 ? sin(w.pop * PI * 3) * w.pop * 0.2 : sin(time * 2.2 + w.id) * 0.006
        const x = w.x + jig
        w.shadow.visible = true
        w.shadow.position.set(w.x, FOOT + 0.05, 0)
        w.body.frame(`tower${w.id + 1}-${state}${lv}`).at(x, FOOT)
        w.body.u.flip.value = w.dir
        w.body.u.scale.value.set(1 - bounce, 1 + bounce)
        w.body.u.rot.value = -w.dir * (w.fire * 0.02) + jig * 0.12
        w.body.flash('#ffffff', w.hit > 0 ? 0.7 : 0)
        // 施工中：蓋住一點亮度、灰塵與火花
        const build = p.building > 0
        w.body.u.mul.value.setScalar(build ? 0.86 + sin(time * 10) * 0.1 : 1)
        if (build && Math.random() < dt * 14) fx.puff(w.x + fx.R(-1.3, 1.3), fx.R(0.1, ROOF[p.towerLv]), fx.R(0.15, 0.35), 'dust', { life: 0.6, vy: 0.8 })
        if (build && Math.random() < dt * 10) fx.sparks(w.x + fx.R(-1.2, 1.2), fx.R(0.4, ROOF[p.towerLv]), 5, 'gold', { speed: 4, life: 0.3 })
        // 大鍋：預備潑湯時往前傾
        const tilt = p.soup > 0 ? min(1, (1 - p.soup / ULT.soup.telegraph) * 1.25) : 0
        w.tip += (tilt - w.tip) * (1 - Math.exp(-dt * (tilt ? 16 : 5)))
        const ready = p.ult <= 0
        w.pot.show(!dead).frame(`pot${w.id + 1}-pot${lv}`, floor(time * (ready ? 9 : 4)))
        w.pot.at(x + w.dir * w.tip * 0.9 - w.dir * 0.05, ROOF[p.towerLv] * (1 + bounce) + w.tip * 0.35 + (ready ? Math.abs(sin(time * 8)) * 0.05 : 0))
        w.pot.u.flip.value = w.dir
        w.pot.u.rot.value = -w.dir * w.tip * 1.15 + (p.soup > 0 ? sin(time * 50) * 0.04 : 0)
        w.pot.edge('#ffd23a', ready ? 0.6 + sin(time * 8) * 0.4 : 0)
        if (!dead && Math.random() < dt * (ready ? 9 : 2.5)) for (let k = 0; k < 3; k += 1) fx.dot({ x: x + fx.R(-0.6, 0.6), y: ROOF[p.towerLv] + 1, vx: fx.R(-0.2, 0.2), vy: fx.R(0.8, 1.8), sway: 3, life: fx.R(0.5, 1), size: 4, glow: 0.5, ramp: 'white' })
        if (rate < 0.3 && Math.random() < dt * 9) fx.puff(w.x + fx.R(-1, 1), fx.R(1, ROOF[p.towerLv]), fx.R(0.2, 0.4), ['#8a7a90', '#5a4a68', '#3a2c4a', '#1e1630'], { life: 0.9, vy: 2 })
        // 倒塌：一連串爆炸
        if (w.down >= 0) {
          const was = w.down
          w.down += dt
          for (let k = 0; k < 9; k += 1) if (was <= k * 0.16 && w.down > k * 0.16) {
            const bx = w.x + fx.R(-1.6, 1.6)
            const by = fx.R(0.3, ROOF[p.towerLv])
            fx.star(bx, by, fx.R(1.2, 2.2), 'fire', { n: 14, life: 0.3 })
            fx.glow(bx, by, 3, 'fire', { life: 0.35 })
            fx.sparks(bx, by, 16, 'fire', { speed: 12, life: 0.6 })
            for (let n = 0; n < 4; n += 1) fx.puff(bx + fx.R(-0.6, 0.6), by, fx.R(0.4, 0.8), 'dust', { life: 0.9, vx: fx.R(-2, 2), vy: 1.5 })
            stage.shake(0.5)
          }
        }
        if (dead && Math.random() < dt * 14) fx.puff(w.x + fx.R(-1.2, 1.2), fx.R(0.2, 2), fx.R(0.3, 0.6), 'dust', { life: 1, vy: 1.6 })
      }
    },
    reset() { list.forEach((w) => Object.assign(w, { hit: 0, shake: 0, pop: 0, tip: 0, down: -1 })) }
  }
}
