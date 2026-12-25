// 招式特效。每一種怪獸一個色系，階級越高層數越多、範圍越大。
import { SIZE } from '../beasts'
import { FIELD } from '../sim'
import { GROUND } from '../layout'

const G = GROUND / 40
const TOP = 3.9 // 戰場畫面的頂端（公尺）
export const RAMP = { lion: 'fire', turtle: ['#fbffd8', '#b8f06a', '#5aa84a', '#5a4030'], bird: ['#ffffff', '#fff27a', '#ffc02a', '#7a5aff'], deer: 'ice', dragon: ['#fff0ff', '#ff9af4', '#b04aff', '#4a1a9a'], tower: 'white' }
const dirOf = (id) => (id ? -1 : 1)

export function createSkills(stage, fx) {
  const { R } = fx
  // 尖刺：由地面竄出，最後碎掉
  const shard = fx.pool(16, `void main(){ float u = p.y/s.y + .5; float up = min(1., t*7.); float w = (1. - u/max(up, .01))*.5; float x = p.x/s.x; if (u > up || abs(x) > w || hash(floor(p) + seed) < (t - .6)*2.5) discard;
    vec3 c = abs(x) > w - 1.6/s.x ? c3 : x < -w*.25 ? c1 : x < w*.35 ? c2 : mix(c2, c3, .6); if (u > up - .12) c = c0; gl_FragColor = vec4(c, 1.); }`)
  // 山：砸下來之後裂開
  const hill = fx.pool(2, `void main(){ float u = p.y/s.y + .5; float n = vnoise(vec2(p.y*.09, seed)) - .5; float w = pow(1. - u, .8)*.5; float x = p.x/s.x + n*.09*(1. - u); if (abs(x) > w || u < 0.) discard;
    if (t > .5 && vnoise(p*.13 + seed) < (t - .5)*2.2) discard; float k = x/w + (vnoise(p*.11 + seed) - .5)*1.3; float snow = u + (vnoise(p*.16) - .5)*.25;
    vec3 rock = k < -.25 ? vec3(.62,.58,.72) : k < .3 ? vec3(.44,.40,.56) : vec3(.27,.23,.40); vec3 c = snow > .68 ? (k < .1 ? vec3(1.) : vec3(.76,.86,1.)) : u < .16 + n*.1 ? (k < 0. ? c2 : c2*.6) : rock; if (abs(x) > w - 2./s.x) c = vec3(.1,.07,.18); gl_FragColor = vec4(c, 1.); }`)
  // 黑洞：旋臂往中央收
  const hole = fx.pool(2, `void main(){ vec2 q = vec2(p.x, p.y*1.5); float r = length(q)/(s.x*.5), a = atan(q.y, q.x); float g = min(1., t*5.)*(1. - smoothstep(.9, 1., t)); r /= max(g, .01); if (r > 1.) discard;
    float arm = sin(a*3. + log(r + .05)*7. + t*46.); float v = (1. - r)*1.2 + arm*.4 + bayer(gl_FragCoord.xy)*.3; if (r < .30) { gl_FragColor = vec4(r > .25 ? c0 : vec3(.03,.0,.08), 1.); return; }
    if (v < .28) discard; gl_FragColor = vec4(v > 1. ? c0 : v > .75 ? c1 : v > .5 ? c2 : c3, .92); }`)
  // 極光簾幕
  const veil = fx.pool(2, `void main(){ float u = p.y/s.y + .5; float x = p.x/40.; float a = 0.; vec3 c = vec3(0.); for (int i = 0; i < 3; i++) { float f = float(i); float y = .2 + f*.14 + .12*sin(x*.55 + f*2. + t*5.) + .06*sin(x*1.6 - t*7. + f); float h = u - y; float k = step(0., h)*exp(-h*(3.6 - f*.4))*(.55 + .45*vnoise(vec2(x*3.4 + f*9., t*6.)));
      c += (i == 0 ? vec3(.30, 1., .78) : i == 1 ? vec3(.38,.66,1.) : vec3(.85,.42,1.))*k; a += k; } float g = min(1., t*6.)*(1. - smoothstep(.7, 1., t)); float v = ditherStep(a*g, 6.); if (v <= 0.) discard; gl_FragColor = vec4(c/max(a, .01)*v*1.05, v*.35); }`, {}, undefined, 4)
  // 雷雲
  const cloud = fx.pool(2, `void main(){ float n = fbm(p*.045 + vec2(seed + t*3., seed)); vec2 q = p/s*2.; float d = length(q*vec2(1., 1.1)) + (n - .5)*1.3; float g = min(1., t*7.)*(1. - smoothstep(.85, 1., t)); if (d > .82*g) discard;
    float l = q.y*.7 + n + bayer(gl_FragCoord.xy)*.16; float z = step(.93, hash(vec2(floor(t*26.), seed))); vec3 c = l > .95 ? vec3(.62,.56,.86) : l > .6 ? vec3(.38,.32,.62) : l > .3 ? vec3(.24,.19,.44) : vec3(.15,.11,.30); gl_FragColor = vec4(mix(c, c1, z*.65), 1.); }`)
  // 隕石
  const rock = fx.pool(8, `void main(){ vec2 q = p; float r = s.x*.17; q.y += s.y*.5 - r - 3.; float n = vnoise(p*.2 + vec2(seed, -t*30.)); if (length(q) < r) { float k = (q.x - q.y)/r + n; gl_FragColor = vec4(k < -.2 ? c0 : k < .5 ? c1 : k < 1.1 ? c2 : c3, 1.); return; }
    float u = q.y/(s.y - r); if (u < 0.) discard; float w = r*1.35*(1. - u)*(.6 + n*.8); float d = abs(q.x)/max(w, .1) + u*.5; if (d > 1.) discard; gl_FragColor = vec4(d < .3 ? c0 : d < .55 ? c1 : d < .8 ? c2 : c3, .9); }`)
  // 吐息：往前噴的火焰錐
  const breath = fx.pool(3, `void main(){ float u = p.x/s.x + .5; float n = fbm(vec2(p.x*.05 - t*22., p.y*.1 + seed)); float w = s.y*.5*(.12 + .88*u); float d = abs(p.y)/w + (n - .5)*1.1 + smoothstep(.75, 1., u)*.5; float g = smoothstep(.75, 1., t); if (u > t*6. || d > 1. - g) discard;
    d += bayer(gl_FragCoord.xy)*.12; gl_FragColor = vec4(d < .25 ? c0 : d < .5 ? c1 : d < .75 ? c2 : c3, .9); }`)
  // 魔法陣：躺在地上的雙圈
  const seal = fx.pool(5, `void main(){ vec2 q = vec2(p.x, p.y*3.4); float r = length(q)/(s.x*.5), a = atan(q.y, q.x) + t*2.5; float g = min(1., t*5.); r /= g; bool on = abs(r - .94) < .035 || abs(r - .74) < .025 || (r > .74 && r < .94 && sin(a*12.) > .55) || (r < .72 && abs(r*cos(mod(a, TAU/6.) - TAU/12.) - .60) < .03); if (!on || t > .75 && hash(floor(p)) < (t - .75)*4.) discard; gl_FragColor = vec4(t < .2 ? c0 : c1, .6); }`, {}, undefined, 6)
  // 光柱
  const beam = fx.pool(8, `void main(){ float x = abs(p.x)/(s.x*.5); float g = (1. - t)*min(1., t*9.); float d = x/max(g, .01) + (vnoise(vec2(p.x*.4, p.y*.06 - t*20.)) - .5)*.35; if (d > 1.) discard; gl_FragColor = vec4((d < .3 ? c0 : d < .65 ? c1 : c2)*.9, d < .3 ? .9 : .4); }`)

  const px = (m) => m * 40
  const pillar = (x, w, ramp, life = 0.6) => beam({ x, y: G + 2.1, w, h: 168, ramp, life })
  const circle = (x, r, ramp, life = 1) => seal({ x, y: G, w: px(r) * 2, h: (px(r) * 2) / 3.2, ramp, life })
  function boom(x, y, k, ramp) {
    fx.star(x, y, 0.9 * k, ramp, { n: 12, life: 0.26 })
    fx.ring(x, y, 1.25 * k, ramp, { life: 0.4, thick: 4 })
    fx.glow(x, y, 1.9 * k, ramp, { life: 0.35 })
    fx.sparks(x, y, Math.round(10 * k), ramp, { speed: 7 * k, life: 0.45, ground: G })
  }
  function thunder(x, k, ramp) {
    fx.bolt(x + R(-0.8, 0.8), TOP, x, G, '#fffbd0', { w: 3 * k, life: 0.2 })
    fx.bolt(x + R(-1.2, 1.2), TOP, x, G, '#b08aff', { w: 1.5 * k, life: 0.26 })
    boom(x, G + 0.25, 0.75 * k, ramp)
    fx.crack(x, G, 1.6 * k, ramp, 0.5)
  }

  const fly = { orb: 'bird', ice: 'deer', fire: 'dragon' }
  return {
    boom, pillar, circle,
    event(e) {
      const d = dirOf(e.id)
      switch (e.type) {
        case 'bite': {
          const h = SIZE[e.stage - 1]
          if (e.kind === 'lion') fx.slash(e.x - d * 0.2, G + h * 0.5, { from: 70, to: -50, r: 0.45 + h * 0.35, width: 0.22, ramp: 'fire', facing: d, life: 0.18 })
          else { fx.star(e.x, G + h * 0.35, 0.35 + h * 0.2, RAMP.turtle, { n: 8, life: 0.18 }); fx.dust(e.x, G, 2 + e.stage, 0.5) }
          break
        }
        case 'burst': { const h = 0.35 + e.stage * 0.13; boom(e.x, G + 0.45, h * (e.kind === 'dragon' ? 1.35 : 1), RAMP[fly[e.look]]); break }
        // ---- 獅 ----
        case 'claw': {
          const big = 0.8 + e.stage * 0.35
          const from = [[75, -55], [-70, 60], [100, -80]][(e.n - 1) % 3]
          for (let k = 0; k < 3; k += 1) fx.slash(e.x - d * (0.35 + k * 0.05), G + 0.35 + k * 0.17, { from: from[0], to: from[1], r: big * (0.7 + k * 0.14), width: 0.15, ramp: 'fire', facing: d, life: 0.24, delay: k * 0.02 })
          fx.sparks(e.x, G + 0.5, 8 + e.stage * 3, 'fire', { angle: d > 0 ? 0 : Math.PI, spread: 0.9, speed: 9 })
          break
        }
        case 'rush': {
          const len = Math.abs(e.to - e.x)
          fx.pillar(e.x, G + 0.65, len + 0.8, 1.7, d > 0 ? 0 : Math.PI, 'fire', 0.55)
          for (let k = 0; k < 7; k += 1) { const x = e.x + d * (len * k) / 6; fx.star(x, G + 0.3, 0.6, 'fire', { delay: k * 0.05 }); fx.puff(x, G + 0.2, 0.3, 'fire', { delay: k * 0.05, vy: 1.2, life: 0.5 }) }
          fx.crack((e.x + e.to) / 2, G, len, 'fire', 0.9)
          stage.shake(0.25)
          break
        }
        case 'meteor': {
          const k = e.big ? 2.3 : 1.15
          const h = 116 * k
          const land = G + h / 80
          rock({ x: e.x - d * 1.4, y: land + 3.2, w: 50 * k, h, ramp: 'fire', life: 0.35, rot: d * 0.4, fn: (it, dt) => { it.m.position.x += (d * 1.4 * dt) / 0.35; it.m.position.y -= (3.2 * dt) / 0.35 } })
          circle(e.x, e.big ? 1.8 : 0.9, 'fire', 0.5)
          break
        }
        case 'impact':
          boom(e.x, G + 0.35, e.big ? 2.6 : 1.3, 'fire')
          pillar(e.x, e.big ? 100 : 40, 'fire', e.big ? 0.7 : 0.4)
          fx.crack(e.x, G, e.big ? 4 : 1.8, 'fire', 0.9)
          for (let k = 0; k < (e.big ? 9 : 3); k += 1) fx.puff(e.x + R(-1, 1) * (e.big ? 1.6 : 0.6), G + R(0.1, 0.8), R(0.25, 0.5), 'fire', { vy: 1.6, life: 0.6 })
          stage.shake(e.big ? 0.65 : 0.25)
          if (e.big) stage.flash(0.22, '#ffb04a')
          break
        // ---- 龜 ----
        case 'quake': fx.ring(e.x, G + 0.1, e.r, RAMP.turtle, { squash: 0.3, thick: 6 }); fx.crack(e.x, G, e.r * 2, RAMP.turtle, 0.8); fx.dust(e.x, G, 10, 1.4); stage.shake(0.3); break
        case 'spike':
          shard({ x: e.x, y: G + 0.7 + e.k * 0.07, w: 24 + e.k * 3, h: 56 + e.k * 6, ramp: ['#e8fff4', '#8affd0', '#3aa88a', '#1c4a5a'], life: 0.8 })
          shard({ x: e.x + 0.28, y: G + 0.42, w: 15, h: 34, ramp: ['#f4f0ff', '#a89cc8', '#6a6090', '#2c2448'], life: 0.7 })
          fx.dust(e.x, G, 4, 1); fx.glow(e.x, G + 0.4, 0.9, RAMP.turtle, { life: 0.3 }); stage.shake(0.12)
          break
        case 'peak':
          circle(e.x, 3.2, RAMP.turtle, 1.3)
          // 前 0.55 秒落下，之後留在原地碎裂
          { let v = 0; hill({ x: e.x, y: G + 1.7 + 4.4, w: 190, h: 136, ramp: RAMP.turtle, life: 1.7, fn: (it, dt) => { v += dt; const u = Math.min(1, v / 0.55); it.m.position.y = G + 1.7 + 4.4 * (1 - u * u) } }) }
          break
        case 'peakLand':
          boom(e.x, G + 0.3, 2.6, RAMP.turtle); fx.crack(e.x, G, 8, RAMP.turtle, 1.2)
          for (let k = 1; k < 4; k += 1) fx.ring(e.x, G + 0.1, 1.4 + k * 1.2, RAMP.turtle, { squash: 0.28, thick: 7, life: 0.55, delay: k * 0.07 })
          for (let k = -4; k <= 4; k += 1) if (k) shard({ x: e.x + k * 0.72, y: G + 0.5, w: 22, h: 40, ramp: ['#e8fff4', '#8affd0', '#3aa88a', '#1c4a5a'], life: 0.9, delay: Math.abs(k) * 0.05 })
          fx.dust(e.x, G, 16, 2.6); stage.shake(0.8); stage.flash(0.2, '#d8ffb0')
          break
        // ---- 鳥 ----
        case 'arc': { const y = G + 0.7; fx.bolt(e.x, y, e.to, y - 0.15, '#fff8a0', { w: 3, life: 0.24 }); fx.bolt(e.x, y + 0.1, e.to, y, '#8ad8ff', { w: 1.5, life: 0.3 }); boom(e.to, y - 0.1, 0.8, RAMP.bird); break }
        case 'cloud': cloud({ x: e.x, y: G + 3.15, w: 170, h: 62, ramp: RAMP.bird, life: 1.8 }); circle(e.x, 1.7, RAMP.bird, 1.7); break
        case 'thunder': thunder(e.x, e.stage > 3 ? 1.35 : 1, RAMP.bird); stage.shake(e.stage > 3 ? 0.2 : 0.14); if (e.stage > 3) stage.flash(0.1, '#fff6b0'); break
        case 'cage':
          for (let k = -1; k <= 1; k += 1) cloud({ x: e.x + k * 4 + d * 2.5, y: G + 3.4, w: 230, h: 70, ramp: RAMP.bird, life: 1.6, delay: Math.abs(k) * 0.08 })
          circle(e.x, 2, RAMP.bird, 1.3); pillar(e.x, 46, RAMP.bird, 0.8)
          for (let k = 0; k < 3; k += 1) fx.bolt(e.x, G + 1.2, e.x + R(-2.5, 2.5), TOP, '#fff8a0', { w: 2.5, life: 0.4 })
          break
        // ---- 鹿 ----
        case 'frost':
          fx.ring(e.x, G + 0.15, e.r, 'ice', { squash: 0.32, thick: 7, life: 0.5 }); circle(e.x, e.r, 'ice', 0.8)
          for (let k = 0; k < 7; k += 1) shard({ x: e.x + (k - 3) * 0.72, y: G + 0.28, w: 13, h: 22 + (k % 3) * 6, ramp: 'ice', life: 0.7, delay: Math.abs(k - 3) * 0.04 })
          break
        case 'ward':
          circle(e.x, 3.6, 'ice', 1.3); pillar(e.x, 70, 'ice', 0.8); fx.glow(e.x, G + 0.8, 3.4, 'ice', { life: 0.7 })
          for (let k = 0; k < 26; k += 1) fx.dot({ x: e.x + R(-3.6, 3.6), y: G + R(0, 0.4), vy: R(1.4, 3.6), life: R(0.6, 1.2), size: 3, sway: 6, ramp: 'ice', glow: 0.8 })
          break
        case 'aurora': veil({ x: 0, y: G + 2.6, w: 860, h: 180, ramp: 'ice', life: 2.5 }); circle(e.x, 2.6, 'ice', 1.4); pillar(e.x, 90, 'ice', 0.9); break
        case 'zero':
          for (let k = 0; k < 22; k += 1) shard({ x: -FIELD.tower + 0.8 + k * 0.76, y: G + 0.24, w: 14, h: 20 + (k % 4) * 6, ramp: 'ice', life: 1.6, delay: Math.abs(k - (e.id ? 21 : 0)) * 0.014 })
          for (let k = 0; k < 60; k += 1) fx.dot({ x: R(-9, 9), y: R(G + 1, TOP), vx: d * R(1, 4), vy: R(-1.6, -0.4), life: R(0.8, 1.8), size: 3, sway: 7, ramp: 'ice', glow: 0.7 })
          stage.flash(0.3, '#c8f8ff'); stage.shake(0.4)
          break
        // ---- 龍 ----
        case 'breath': breath({ x: e.x + d * 1.85, y: G + 0.65, w: 124, h: 62, ramp: RAMP.dragon, life: 0.62, rot: d > 0 ? 0 : Math.PI }); fx.glow(e.x + d * 1.6, G + 0.6, 2, RAMP.dragon, { life: 0.5 }); break
        case 'gem':
          for (let k = -1; k <= 1; k += 1) shard({ x: e.x + k * 0.42, y: G + 0.6 - Math.abs(k) * 0.15, w: 18, h: 46 - Math.abs(k) * 14, ramp: RAMP.dragon, life: 0.55 })
          boom(e.x, G + 0.5, 1.3 + e.k * 0.35, RAMP.dragon); stage.shake(0.2 + e.k * 0.08)
          break
        case 'hole':
          hole({ x: e.x, y: G + 1.2, w: 210, h: 140, ramp: RAMP.dragon, life: 1.6, fn: () => fx.gather(e.x, G + 1.2, RAMP.dragon, 3, 2) })
          circle(e.x, 2.9, RAMP.dragon, 1.6)
          break
        case 'nova':
          boom(e.x, G + 1.1, 3, RAMP.dragon); boom(e.x, G + 1.1, 1.8, 'white'); pillar(e.x, 130, RAMP.dragon, 0.8)
          fx.ring(e.x, G + 0.1, 4.6, RAMP.dragon, { squash: 0.3, thick: 9, life: 0.6 }); fx.crack(e.x, G, 7, RAMP.dragon, 1.1)
          for (let k = 0; k < 6; k += 1) fx.bolt(e.x, G + 1.1, e.x + R(-3.5, 3.5), G + R(0, 3), '#ff9af4', { w: 2, life: 0.35 })
          stage.shake(0.85); stage.flash(0.3, '#e0a0ff')
          break
        default:
      }
    }
  }
}
