// 場上的士兵、倒下的士兵與飛行的竹籤、珍珠、滷汁彈。
import { boosted, FIELD, matchup } from '../sim'

const { abs, floor, max, min, PI, sin } = Math
const UNITS = FIELD.maxTroops * 2
const TEAM = ['#ff5a5a', '#4aa8ff']
const LANES = 5
const lane = (u) => (u.id * 3) % LANES
export const footY = (u) => 0.02 - lane(u) * 0.13
export const bodyY = (u) => footY(u) + (u.t.air ? FIELD.airY : 0) + u.t.size * 0.55

export function createTroops(kit, stage, fx, quad, sheets) {
  const { THREE } = stage
  const colour = (c) => new THREE.Color().setStyle(c, THREE.LinearSRGBColorSpace)
  const slots = Array.from({ length: UNITS }, () => ({
    shadow: quad(56, 11, 5, {}, 'void main(){ vec2 q = p/s*2.; if (dot(q, q) > 1.) discard; gl_FragColor = vec4(vec3(.03,.01,.08)*.42, .42); }'),
    ring: quad(64, 16, 6, {}, 'void main(){ vec2 q = p/s*2.; float r = dot(q, q); if (r > 1. || r < .55 - .2*sin(t*9.)) discard; gl_FragColor = vec4(c, .2); }'),
    body: kit.sprite(sheets.troops, { z: 10 }).show(false),
    bar: quad(34, 7, 20, { k: 1, lag: 1 }, `void main(){ vec2 q = s*.5 - abs(p); float e = min(q.x, q.y); float x = (p.x + s.x*.5 - 1.)/(s.x - 2.); vec3 k0 = e < 1. ? vec3(.07,.04,.14) : x < k ? c*(p.y > 1. ? 1.25 : 1.) : x < lag ? vec3(1.,.95,.8) : vec3(.24,.17,.33); gl_FragColor = vec4(k0, 1.); }`),
    badge: kit.sprite(sheets.mini, { z: 21, lit: false }).show(false),
    // 目前選的兵打牠好不好：綠色向上箭頭是剋牠，紅叉是打不動或打不到；手機沒有選兵，改用黃色三角形指出最前面的敵人
    hint: quad(19, 17, 22, { good: 1 }, `void main(){ vec2 q = floor(p) + .5; float d = good > 1.5 ? max(abs(q.x)*1.1 - q.y - 5., q.y - 5.) : good > .5 ? max(abs(q.x) + q.y - 6., -q.y - (abs(q.x) < 3. ? 7. : 0.)) : max(min(abs(q.x - q.y), abs(q.x + q.y)) - 2.2, max(abs(q.x), abs(q.y)) - 6.);
      if (d > 2.) discard; gl_FragColor = vec4(d > .2 ? vec3(.07,.04,.14) : good > 1.5 ? vec3(1.,.83,.25) : good > .5 ? vec3(.35,1.,.45) : vec3(1.,.30,.32), 1.); }`),
    hide() { for (const m of [this.shadow, this.ring, this.bar, this.hint]) m.visible = false; this.body.show(false); this.badge.show(false) }
  }))
  const corpses = Array.from({ length: 14 }, () => ({ s: kit.sprite(sheets.troops, { z: 9 }).show(false), t: 9 }))
  const shots = Array.from({ length: 26 }, () => kit.sprite(sheets.icons, { z: 25, lit: false }).show(false))
  const seen = new Map() // 士兵的顯示資料：走路步伐、血條延遲、最後位置
  const arcs = new Map() // 飛行物的起點
  let corpseAt = 0
  let swapped = 0

  function pose(u, m, dt, moved) {
    const { t } = u
    m.walk += moved * 3.2 + (u.act === 'walk' ? dt * 1.5 : 0)
    m.t += dt
    if (u.kb > 0) return ['hurt', 0]
    if (u.act === 'atk') {
      if (t.blast) return ['atk', u.wind > 0 ? min(3, floor((1 - u.wind / t.windup) * 4)) : 3]
      if (u.wind > 0) return ['atk', min(1, floor((1 - u.wind / t.windup) * 2))]
      const after = t.period - t.windup - u.cd
      if (after < 0.36) return ['atk', after < 0.1 ? 2 : after < 0.22 ? 3 : 4]
    }
    return u.act === 'walk' ? ['walk', floor(m.walk * 2)] : ['idle', floor(m.t * 6)]
  }

  function draw(sim, dt, alpha, time, pickers, mark) {
    const bars = []
    const list = [...sim.units].sort((a, b) => lane(a) - lane(b) || a.id - b.id)
    slots.forEach((s, i) => {
      const u = list[i]
      if (!u) { s.hide(); return }
      const m = seen.get(u.id) ?? { walk: u.id, t: u.id * 0.37, lag: 1, x: u.x, pop: 0 }
      seen.set(u.id, m)
      const x = u.px + (u.x - u.px) * alpha
      const [name, k] = pose(u, m, dt, abs(x - m.x))
      m.x = x
      m.pop += dt
      const hop = m.pop < 0.32 ? 4 * 0.9 * (m.pop / 0.32) * (1 - m.pop / 0.32) : 0
      const air = u.t.air ? FIELD.airY + sin(time * 3 + u.id) * 0.1 : 0
      const kb = u.kb > 0 ? sin((1 - u.kb / FIELD.kbTime) * PI) : 0
      const y = footY(u) + air
      const up = boosted(sim, u.kind)
      const z = 10 + lane(u) * 0.1 + i * 0.001
      const grow = m.pop < 0.25 ? 0.6 + 0.4 * sin(min(1, m.pop / 0.25) * PI * 0.62) / 0.93 : 1
      const swell = u.t.blast && u.wind > 0 ? 1 + (1 - u.wind / u.t.windup) * 0.35 : 1
      s.body.frame(`${u.kind}${u.side + 1}-${name}`, k).at(x, y + kb * 0.55 + hop).show(true)
      s.body.mesh.renderOrder = z
      s.body.u.flip.value = u.dir
      s.body.u.scale.value.set(grow * swell, grow * swell * (name === 'idle' ? 1 + sin(m.t * 6) * 0.015 : 1))
      s.body.u.rot.value = kb * 0.45 * u.dir
      s.body.flash(swell > 1 && floor(time * 24) % 2 ? '#c8ff6a' : '#ffffff', u.hurt < 0.09 ? 0.85 : swell > 1 && floor(time * 24) % 2 ? 0.55 : 0)
      if (u.treat > 0) s.body.edge('#ff8ac8', 1)
      else s.body.edge('#ffd23a', up ? 0.65 + sin(time * 7 + u.id) * 0.35 : 0)
      const wide = u.kind === 'dog' ? 80 : u.kind === 'egg' ? 62 : 46
      s.shadow.visible = true
      s.shadow.scale.set(wide * (air ? 0.7 : 1) / 40, 0.26, 1)
      s.shadow.position.set(x, footY(u), 0)
      s.ring.visible = u.treat > 0 || up
      if (s.ring.visible) {
        s.ring.scale.set((wide + 16) / 40, 0.42, 1)
        s.ring.position.set(x, footY(u), 0)
        s.ring.u.t.value = time
        s.ring.u.c.value.copy(u.treat > 0 ? PINK : GOLD)
        if (Math.random() < dt * 3) fx.dot({ x: x + fx.R(-0.5, 0.5), y: y + 0.1, vy: fx.R(0.8, 2), life: 0.5, size: 2, ramp: u.treat > 0 ? HEART : 'gold' })
      }
      const top = y + (u.kind === 'dog' ? 1.38 : u.kind === 'ball' ? 1.55 : 1.92)
      const rate = u.hp / u.max
      m.lag = max(rate, m.lag - dt * 0.7)
      bars.push({ s, x, y: top })
      s.bar.visible = true
      s.bar.u.k.value = rate
      s.bar.u.lag.value = m.lag
      s.bar.u.c.value.copy(u.side ? BLUE : RED)
      s.badge.frame(`mini-${u.t.group}`).show(true)
      const mine = pickers[1 - u.side]
      const good = mark ? (mark === u ? 2 : 0) : mine ? matchup(mine, u.t) : 0
      s.hint.visible = good !== 0
      if (good) s.hint.u.good.value = max(0, good)
      m.last = { kind: u.kind, side: u.side, dir: u.dir, x, y }
    })
    // 擠在一起時把血條往上疊，才看得清楚是誰的；相剋符號跟在血條右邊
    bars.sort((a, b) => a.y - b.y)
    bars.forEach((b, i) => {
      for (let k = 0; k < i; k += 1) if (abs(bars[k].x - b.x) < 1.5 && abs(bars[k].y - b.y) < 0.5) { b.y = bars[k].y + 0.52; k = -1 }
    })
    for (const { s, x, y } of bars) {
      s.bar.position.set(stage.snap(x + 0.02), stage.snap(y), 0)
      s.badge.at(x - 0.74, y + 0.02)
      s.hint.position.set(stage.snap(x + 0.66), stage.snap(y + (s.hint.u.good.value ? abs(sin(time * 6)) * 0.08 : 0)), 0)
    }
    if ((swapped += dt) > 2) { swapped = 0; const live = new Set(sim.units.map((u) => u.id)); for (const k of seen.keys()) if (!live.has(k)) seen.delete(k) }

    for (const c of corpses) {
      if (c.t > 0.62) { c.s.show(false); continue }
      c.t += dt
      c.vy -= dt * 14
      c.y = max(c.ground, c.y + c.vy * dt)
      c.x += c.vx * dt * (c.y > c.ground ? 1 : 0.2)
      c.s.frame(c.name, min(3, floor(c.t / 0.13))).at(c.x, c.y).show(true)
      c.s.u.flip.value = c.dir
      c.s.u.alpha.value = c.t > 0.45 ? 1 - (c.t - 0.45) / 0.17 : 1
      c.s.flash('#ffffff', c.t < 0.07 ? 0.9 : 0)
    }
    drawShots(sim, dt, alpha, time)
  }

  function drawShots(sim, dt, alpha, time) {
    shots.forEach((s, i) => {
      const o = sim.shots[i]
      if (!o) { s.show(false); return }
      const x = o.px + (o.x - o.px) * alpha
      const tower = !!o.target.hpMax
      const y1 = tower ? 1.6 : bodyY(o.target)
      let a = arcs.get(o.id)
      if (!a) {
        const by = o.by ?? sim.units.find((u) => u.side === o.side && abs(u.x - x) < 0.6)
        a = { x0: x, y0: o.kind === 'tower' ? 2.1 : by ? bodyY(by) : 0.7 }
        if (arcs.size > 80) arcs.clear()
        arcs.set(o.id, a)
      }
      const x1 = tower ? (o.target.id ? 23 : 3) : o.target.x
      const span = max(0.4, abs(x1 - a.x0))
      const p = min(1, abs(x - a.x0) / span)
      const lob = (o.kind === 'squid' ? 0.35 : 0.9) * min(1, span / 4)
      const y = a.y0 + (y1 - a.y0) * p + 4 * lob * p * (1 - p)
      const dir = o.side ? -1 : 1
      s.frame(o.kind === 'squid' ? 'icon-stick' : o.kind === 'tower' ? 'icon-gold' : 'icon-pearl').at(x, y).show(true)
      s.u.flip.value = dir
      s.u.rot.value = o.kind === 'squid' ? Math.atan2(((y1 - a.y0) / span + 4 * lob * (1 - 2 * p) / span), 1) * dir : time * 12
      fx.dot({ x: x - dir * 0.2, y, life: 0.18, size: o.kind === 'squid' ? 2 : 3, glow: 0.5, ramp: o.kind === 'squid' ? 'violet' : o.heal ? HEART : o.kind === 'tower' ? 'fire' : ['#c8a890', '#8a6a60', '#5a4048', '#3a2838'] })
    })
  }
  const HEART = ['#ffffff', '#ffd0e8', '#ff8ac8', '#d8509a']
  const PINK = colour('#ff8ac8')
  const GOLD = colour('#ffd23a')
  const [RED, BLUE] = TEAM.map(colour)

  return {
    draw, HEART,
    last: (id) => seen.get(id)?.last,
    fall(id, dist = 2.2) {
      const l = seen.get(id)?.last
      if (!l) return null
      seen.delete(id)
      const c = corpses[corpseAt]
      corpseAt = (corpseAt + 1) % corpses.length
      Object.assign(c, { t: 0, name: `${l.kind}${l.side + 1}-die`, x: l.x, y: l.y, vy: 3.4, vx: -l.dir * dist, dir: l.dir, ground: min(l.y, 0) })
      return l
    },
    reset() { seen.clear(); arcs.clear(); corpses.forEach((c) => { c.t = 9 }); slots.forEach((s) => s.hide()) }
  }
}
