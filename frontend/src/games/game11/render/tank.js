// 一輛坦克：車身、砲塔、影子、護盾、暈眩星星與隨身狀態條。
import { assetUrl } from '@/utils/assetUrl'
import { createSway } from '@/shared/pixel/swing'
import { DASH_CD, RULES } from '../sim.js'
import { ITEMS, lerp, mx, my, TAU, TEAMS } from './kit'
import data1 from './p1.json'
import data2 from './p2.json'

const DIRS = 16
const facing = (a) => ((Math.round((a / TAU) * DIRS) % DIRS) + DIRS) % DIRS
const turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k

export function createTank(kit, stage, quad, world, id) {
  const team = TEAMS[id]
  const sheet = kit.sheet(assetUrl(`/assets/G11/pixel/p${id + 1}.png`), [data1, data2][id])
  const hull = kit.sprite(sheet).show(false)
  const turret = kit.sprite(sheet).show(false)
  const ghosts = [0, 1, 2, 3].map(() => ({ s: kit.sprite(sheet, { z: 19, lit: false }).show(false), life: 0 }))
  const wreck = kit.sprite(sheet, { z: 19 }).show(false)
  const shade = world.shadow(50, 38)
  // 腳下的隊伍色光環，在雜亂的地圖上也能一眼找到自己
  const halo = quad(64, 52, 4, 'void main(){ float r = length(p/s)*2.; if (r > 1.) discard; float v = r > .86 ? 1. : ditherStep(smoothstep(.3, 1., r)*.6, 4.); if (v <= 0.) discard; gl_FragColor = vec4(c*v, v*.8)*a; }').color(team.main)
  const shield = quad(66, 62, 1100, `
    void main(){ float r = length(p/s)*2.; if (r > 1.) discard; vec2 h = vec2(p.x*.12, p.y*.14); h.x += mod(floor(h.y), 2.)*.5; vec2 f = abs(fract(h) - .5); float hex = step(.4, max(f.x, f.y));
      float v = smoothstep(.5, 1., r)*.8 + hex*.25*step(.25, r) + step(.93, r)*.6 + .1; v = ditherStep(v, 5.); vec3 k = mix(c, vec3(1.), step(.93, r)*.6); gl_FragColor = vec4(k*v, v*.4)*a; }`).color('#4ad8f0')
  // 狀態條：血格、衝刺冷卻、特殊彈藥
  const bar = quad(46, 16, 995, `
    void main(){ vec2 q = floor(vec2(p.x + 23., 8. - p.y)); vec3 ink = vec3(.05,.02,.12); vec3 k = ink; float on = 0.;
      if (q.y >= 6. && q.y < 13.) { on = 1.; float x = q.x - 1.; float i = floor(x/11.); float f = x - i*11.; if (q.y > 6. && q.y < 12. && x >= 0. && i < 4. && f < 10.) k = i < hp ? (q.y < 8. ? mix(c, vec3(1.), .55) : c)*(q.y > 10. ? .72 : 1.) : vec3(.24,.17,.36); if (hp < 1.5 && i < hp && f < 10. && x >= 0. && q.y > 6. && q.y < 12. && fract(t*4.) < .5) k = vec3(1.); }
      if (dash < 1. && q.y >= 13.) { on = step(abs(p.x), 18.); float w = q.x - 6.; if (q.y < 15. && w >= 0. && w < 34.*dash) k = vec3(1.,.9,.5); }
      if (ammo > 0. && q.y < 5.) { float x = p.x + ammo*4. ; float i = floor(x/8.); float f = floor(x - i*8.); on = step(0., x)*step(i, ammo - .5)*step(1., f)*step(f, 6.); if (f > 1. && f < 6. && q.y > 0. && q.y < 4.) k = vec3(ar, ag, ab); }
      if (on < .5) discard; gl_FragColor = vec4(k, 1.); }`, { hp: 4, dash: 1, ammo: 0, ar: 1, ag: 1, ab: 1 }).color(team.main)
  const stars = [0, 1, 2].map(() => quad(13, 13, 1200, 'void main(){ vec2 q = abs(p); float d = q.x + q.y + min(q.x, q.y)*1.6; if (d > 6.5) discard; gl_FragColor = vec4(d < 4. ? vec3(1.,.98,.7) : vec3(1.,.72,.2), 1.); }'))
  const ammoColor = {}
  for (const [k, v] of Object.entries(ITEMS)) ammoColor[k] = new stage.THREE.Color().setStyle(v.color, stage.THREE.LinearSRGBColorSpace)

  const pose = { hull: 0, squash: 0, push: 0, kick: 0, flash: 0, hurt: 0, ang: 0, pop: 1, roll: 0, dust: 0, ghost: 0, dead: 0 }
  let ghostAt = 0
  // 中彈時車身沿彈道被頂開、歪一下再彈回
  const kx = createSway({ stiff: 300, damp: 18, max: 0.4 })
  const ky = createSway({ stiff: 300, damp: 18, max: 0.4 })
  const tip = createSway({ stiff: 280, damp: 15, max: 0.3 })
  const api = {
    pose, x: 0, y: 0,
    reset(t) {
      for (const q of [kx, ky, tip]) q.reset()
      Object.assign(pose, { hull: t.dir, squash: 0, push: 0, kick: 0, flash: 0, hurt: 0, pop: 1, dead: 0 })
      wreck.show(false)
      for (const q of ghosts) { q.life = 0; q.s.show(false) }
    },
    fire(big) { pose.kick = big ? 1.6 : 1; pose.push = big ? 4 : 2 },
    hit(ang, crit) { pose.flash = 0.09; pose.hurt = crit ? 0.34 : 0.22; pose.ang = ang; pose.push = -4; const k = crit ? 8 : 5; kx.push(Math.cos(ang) * k); ky.push(-Math.sin(ang) * k); tip.push(-Math.sin(ang + Math.PI / 4) * k * 0.7) },
    die(x, y) { pose.dead = 1; wreck.frame('wreck').at(mx(x), my(y)).show(true) },
    spawn(t) { pose.pop = 0; pose.hull = t.dir; pose.dead = 0; wreck.show(false) },
    update(t, dt, alpha, now, fx) {
      const x = lerp(t.px ?? t.x, t.x, alpha)
      const y = lerp(t.py ?? t.y, t.y, alpha)
      const sp = Math.hypot(t.vx, t.vy)
      pose.hull = turn(pose.hull, t.dir, 1 - Math.exp(-dt * 24))
      pose.kick = Math.max(0, pose.kick - dt * 6.5)
      pose.flash -= dt
      pose.hurt = Math.max(0, pose.hurt - dt)
      pose.pop = Math.min(1, pose.pop + dt * 4)
      pose.push += (-pose.squash * 420 - pose.push * 17) * dt
      pose.squash = Math.max(-0.14, Math.min(0.14, pose.squash + pose.push * dt))
      pose.roll += sp * dt * (Math.cos(t.dir) * t.vx + Math.sin(t.dir) * t.vy < -1 ? -1 : 1)

      for (const q of ghosts) {
        if (q.life <= 0) continue
        q.life -= dt
        q.s.u.alpha.value = Math.max(0, q.life / 0.22) * 0.6
        if (q.life <= 0) q.s.show(false)
      }
      const on = t.alive
      for (const s of [hull, turret, shade, halo]) s.show(on)
      shield.show(on && t.shield > 0 && (t.shield > 2.5 || Math.floor(now * 8) % 2 === 0))
      bar.show(on && !t.hidden)
      stars.forEach((s) => s.show(on && t.stun > 0))
      if (!on) return

      const c = Math.cos(t.dir)
      const s = Math.sin(t.dir)
      const jx = (t.stun > 0 ? Math.sin(now * 60) * 0.04 : 0) + (t.charge > 0 ? (Math.random() - 0.5) * t.charge * 0.06 : 0) + kx.step(dt)
      const X = mx(x) + jx - c * pose.kick * 0.09
      const Y = my(y) + s * pose.kick * 0.09 + ky.step(dt)
      const lean = tip.step(dt)
      api.x = X
      api.y = Y
      const d = facing(pose.hull)
      const pop = pose.pop < 1 ? 0.5 + 0.5 * (1 - (1 - pose.pop) ** 3) + Math.sin(pose.pop * Math.PI) * 0.2 : 1
      hull.frame('hull', d * 4 + (((Math.floor(pose.roll / 5) % 4) + 4) % 4)).at(X, Y)
      turret.frame('turret', d * 2 + (pose.kick > 0.35 ? 1 : 0)).at(X, Y)
      halo.at(mx(x), my(y) - 0.08)
      halo.u.a.value = t.hidden ? 0 : 0.8 + Math.sin(now * 5) * 0.2
      const blink = t.safe > 0 && Math.floor(now * 14) % 2 === 0
      for (const m of [hull, turret]) {
        m.u.scale.value.set((1 + pose.squash) * pop, (1 - pose.squash) * pop)
        m.u.rot.value = lean
        m.u.alpha.value = blink ? 0.5 : t.hidden ? 0.6 : 1
        if (pose.flash > 0) m.flash('#ffffff', 0.85)
        else if (pose.hurt > 0.04) m.flash('#ff3a3a', pose.hurt * 2)
        else if (t.charge >= 1) m.flash('#fff0b0', 0.18 + Math.sin(now * 40) * 0.18)
        else m.flash('#ffffff', 0)
        m.edge(t.gauge >= 100 ? '#ffd24a' : team.light, t.gauge >= 100 ? 0.55 + Math.sin(now * 9) * 0.4 : 0)
      }
      hull.mesh.renderOrder = 20 + y + 2
      turret.mesh.renderOrder = 20 + y + 2.5
      shade.at(mx(x) + 0.06, my(y) - 0.12)
      shield.at(X, Y + 0.18)
      shield.u.a.value = 0.8 + Math.sin(now * 6) * 0.2
      stars.forEach((q, i) => { const a = now * 7 + i * 2.1; q.at(X + Math.cos(a) * 0.5, Y + 0.62 + Math.sin(a) * 0.14) })

      bar.at(Math.max(0.6, Math.min(24.4, X)), Y + (y < 40 ? -0.85 : 0.98))
      const u = bar.u
      u.t.value = now
      u.hp.value = t.hearts / (RULES.hearts / 4)
      u.dash.value = t.dashCd > 0 ? 1 - t.dashCd / DASH_CD : 1
      u.ammo.value = t.weapon ? t.ammo : 0
      if (t.weapon) { const k = ammoColor[t.weapon]; u.ar.value = k.r; u.ag.value = k.g; u.ab.value = k.b }

      stage.light(X + c * 0.9, Y - s * 0.9, t.gauge >= 100 ? '#ffd24a' : team.light, 2, 0.22 + t.charge * 0.6)
      if (dt <= 0) return
      // 履帶痕、揚塵、衝刺殘影、蓄力聚光
      pose.dust += sp * dt
      if (pose.dust > 8 && sp > 30) {
        pose.dust = 0
        world.track(t.x, t.y, pose.hull)
        if (t.dash > 0 || Math.random() < 0.3) fx.puff(X - c * 0.5, Y + s * 0.5 - 0.12, t.dash > 0 ? 0.2 : 0.09, world.theme.dust, { vx: -c, vy: s, life: 0.35 })
      }
      pose.ghost -= dt
      if (t.dash > 0 && pose.ghost <= 0) {
        pose.ghost = 0.045
        const q = ghosts[ghostAt]
        ghostAt = (ghostAt + 1) % ghosts.length
        q.s.copy(hull).flash(team.main, 0.9).show(true)
        q.life = 0.22
      }
      if (t.charging && t.charge > 0.12 && Math.random() < dt * 46) fx.gather(X + c * 0.8, Y - s * 0.8 + 0.25, t.charge >= 1 ? 'gold' : team.ramp, 0.9)
      if (t.gauge >= 100 && Math.random() < dt * 16) fx.dot({ x: X + fx.R(-0.5, 0.5), y: Y + fx.R(-0.3, 0.3), vy: 1.6, life: 0.5, size: 2, ramp: 'gold', glow: 0.7 })
      if (t.hearts === 1 && Math.random() < dt * 9) fx.puff(X - c * 0.3, Y + 0.45, 0.1, ['#8a7a98', '#5a4a68', '#3a2c48', '#241a30'], { vy: 1.3, vx: 0.3, life: 0.6 })
    }
  }
  return api
}
