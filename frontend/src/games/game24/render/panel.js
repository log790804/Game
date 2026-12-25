// 下方的面板：錢、升級、大招與七張兵卡，加上最上方的天色牌。
import { createText } from '@/shared/pixel/text'
import { play } from '@/shared/arcade/solo'
import { isTouch } from '@/shared/touch/device'
import { boosted, ECONOMY, frontFoe, GROUPS, incomeOf, KIND, matchup, nextUp, SKY, TROOPS, whyNot } from '../sim'
import { BOTTOM, PANEL, slots, WIDE } from '../layout'

const { ceil, floor, max, min, round, sin } = Math
const px = (v) => v / 40
const TEAM = ['#ff5a5a', '#4aa8ff']
const DUO_KEYS = [
  { tower: 'W', income: 'S', soup: 'G', treat: 'R', card: 'F' },
  { tower: '↑', income: '↓', soup: '/', treat: ',', card: '.' }
]
const SOLO_KEYS = { tower: '↑', income: '↓', soup: 'D', treat: 'F', card: '空白' }
const DENY = { cd: '還在準備，等一下', money: '錢不夠', full: '場上已經 12 個兵', max: '已經升到最高', ult: '大招還沒好' }
// 告訴玩家現在該派誰：最前面的敵人是什麼、哪些兵剋牠
const adviceOf = (foe) => {
  const good = TROOPS.filter((t) => matchup(t, foe.t) > 0).map((t) => t.name)
  return good.length ? `最前面是${foe.t.name}（${GROUPS[foe.t.group].name}），派${good.join('、')}剋牠` : `最前面是${foe.t.name}，沒有屬性，派誰都可以`
}
const beatsText = (t) => (t.group === 'none' ? '沒有屬性' : `剋${GROUPS[GROUPS[t.group].beats].name}`)

export function createPanel(kit, stage, fx, quad, sheets) {
  const { THREE } = stage
  const label = createText(stage)
  const colour = (c) => new THREE.Color().setStyle(c, THREE.LinearSRGBColorSpace)
  const TEAMC = TEAM.map(colour)
  const GROUPC = Object.fromEntries(Object.entries(GROUPS).map(([k, g]) => [k, colour(g.color)]))
  const back = quad(1100, 170, 58, {}, `void main(){ vec2 q = floor(p); float e = s.y*.5 - q.y; vec3 k = mix(vec3(.10,.06,.19), vec3(.15,.09,.27), step(.5, fract((q.x + q.y)/16.))*.35); if (e < 2.) k = vec3(.07,.04,.14); else if (e < 5.) k = vec3(.72,.42,.24); else if (e < 6.) k = vec3(.07,.04,.14); gl_FragColor = vec4(k, 1.); }`)
  back.visible = true
  const half = quad(4, 150, 59, {}, 'void main(){ gl_FragColor = vec4(vec3(.72,.42,.24)*(abs(p.x) > 1. ? .5 : 1.), 1.); }')
  half.position.set(px(WIDE / 2), px(-126), 0)

  const CARD = `void main(){ vec2 b = s*.5, q = abs(p); float ex = b.x - q.x, ey = b.y - q.y, e = min(ex, ey); if (e < 0. || (ex < 2. && ey < 2.)) discard;
    float x = p.x/s.x + .5, y = p.y/s.y + .5; vec3 k; float foot = 20.; float py = p.y + b.y;
    if (e < 1.) k = vec3(.07,.04,.14);
    else if (sel > .5 && e < 6.) k = e > 5. ? vec3(.07,.04,.14) : mix(c, vec3(1.), .22 + .22*sin(t*8.));
    else if (e < 3.) k = boost > .5 ? mix(vec3(1.,.74,.16), vec3(1.,.96,.6), .5 + .5*sin(t*5. + p.x*.08)) : g*.62;
    else if (py < foot) { k = x < fill ? (fill >= 1. ? vec3(.20,.52,.28) : vec3(.55,.32,.14)) : vec3(.13,.08,.23); if (py > foot - 1.5) k = vec3(.07,.04,.14); }
    else { k = mix(vec3(.20,.14,.33), g*.72 + .10, .30 + .45*floor(y*6. + bayer(gl_FragCoord.xy))/6.);
      if (boost > .5) { float a = atan(p.x, p.y - 6.); if (fract(a*1.273 + t*.25) < .5) k = mix(k, vec3(1.,.82,.28), .42); } }
    k = mix(k, vec3(1.), hot); gl_FragColor = vec4(k, 1.); }`
  const VEIL = `void main(){ vec2 b = s*.5; float y = p.y/s.y + .5; float v = y > 1. - cool ? .72 : dim; if (y < 1. - cool + .02 && y > 1. - cool && cool > .01) { gl_FragColor = vec4(vec3(1.,.9,.6)*.8, .8); return; } gl_FragColor = vec4(vec3(.04,.02,.09)*v, v); }`
  const BUTTON = `void main(){ vec2 b = s*.5, q = abs(p); float ex = b.x - q.x, ey = b.y - q.y, e = min(ex, ey); if (e < 0. || (ex < 2. && ey < 2.)) discard; float x = p.x/s.x + .5; vec3 k;
    if (e < 1.) k = vec3(.07,.04,.14); else if (e < 3.) k = on > .5 ? mix(c, vec3(1.,.97,.75), .5 + .5*sin(t*7.)) : c*.45;
    else { k = x < fill ? c*(on > .5 ? .62 : .36) : vec3(.15,.10,.26); if (p.y > b.y*.45) k *= 1.15; }
    if (hold > 0. && x < hold && e >= 1.) k = mix(vec3(1.,.96,.75), k, .25);
    k = mix(k, vec3(1.), hot); gl_FragColor = vec4(k, 1.); }`
  const CAP = 'void main(){ vec2 a = s*.5 - abs(p); float e = min(a.x, a.y); if (e < 0. || (a.x < 1.5 && a.y < 1.5)) discard; gl_FragColor = vec4(e < 1. ? vec3(.07,.04,.14) : p.y < -s.y*.5 + 4. ? vec3(.72,.62,.7) : vec3(1.,.96,.88), 1.); }'

  function build(id, solo) {
    const items = slots(id, solo).map((r) => {
      const o = { r, hot: 0, shake: 0 }
      if (r.kind === 'card') {
        const t = TROOPS[r.i]
        o.box = quad(r.w, r.h, 60, { g: colour(GROUPS[t.group].color), fill: 0, sel: 0, boost: 0, hot: 0 }, CARD)
        o.face = kit.sprite(sheets.troops, { z: 61, lit: false })
        o.badge = kit.sprite(sheets.mini, { z: 62, lit: false }).frame(`mini-${t.group}`)
        // 打最前面的敵人好不好：綠箭頭是剋牠，紅叉是被剋或打不到
        o.hint = quad(23, 21, 64, { good: 1 }, `void main(){ vec2 q = floor(p) + .5; float d = good > .5 ? max(abs(q.x) + q.y - 8., -q.y - (abs(q.x) < 4. ? 9. : 0.)) : max(min(abs(q.x - q.y), abs(q.x + q.y)) - 2.6, max(abs(q.x), abs(q.y)) - 7.);
          if (d > 2.) discard; gl_FragColor = vec4(d > .2 ? vec3(.07,.04,.14) : good > .5 ? vec3(.35,1.,.45) : vec3(1.,.30,.32), 1.); }`)
        o.veil = quad(r.w - 6, r.h - 6, 63, { cool: 0, dim: 0 }, VEIL)
        o.text = { name: label(64), price: label(64), cd: label(65), no: label(64), up: label(64) }
      } else {
        o.box = quad(r.w, r.h, 60, { fill: 0, on: 0, hold: 0, hot: 0 }, r.kind === 'money' ? CAP.replace('vec3(1.,.96,.88)', 'vec3(.12,.07,.21)').replace('vec3(.72,.62,.7)', 'vec3(.12,.07,.21)') : BUTTON)
        o.icon = kit.sprite(solo ? sheets.icons : sheets.mini, { z: 61, lit: false }).frame(`${solo ? 'icon' : 'mini'}-${r.kind === 'money' ? 'coin' : r.kind}`)
        o.cap = quad(17, 16, 62, {}, CAP)
        o.text = { a: label(63), b: label(63), key: label(64) }
      }
      return o
    })
    return { id, solo, items, note: label(48), strip: quad(470, 24, 47, {}, 'void main(){ float a = .78*smoothstep(0., 40., s.x*.5 - abs(p.x)); gl_FragColor = vec4(vec3(.07,.04,.14)*a, a); }'), warn: { text: '', t: 0 }, held: {}, bump: 0, cursor: -1, look: 0 }
  }
  const sets = { duo: [build(0, false), build(1, false)], solo: [build(0, true)] }
  const all = [...sets.duo, ...sets.solo]
  const show = (set, on) => set.items.forEach((o) => {
    o.box.visible = on
    if (o.veil) o.veil.visible = on
    o.face?.show(on)
    o.badge?.show(on)
    o.icon?.show(on)
    if (!on) { if (o.hint) o.hint.visible = false; if (o.cap) o.cap.visible = false; Object.values(o.text).forEach((l) => l.hide()) }
  })

  function drawCard(set, o, sim, p, time, foe) {
    const { r } = o
    const t = TROOPS[r.i]
    const big = set.solo
    const why = whyNot(sim, p, { deploy: r.i })
    const cd = p.cds[t.id]
    const sel = p.cursor === r.i && !(isTouch && set.solo)
    const up = boosted(sim, t.id)
    const y = r.y + (sel ? 4 : 0)
    const x = r.x + round(sin(o.shake * 60) * o.shake * 16)
    const u = o.box.u
    o.box.position.set(px(x), px(y), 0)
    u.c.value.copy(TEAMC[p.id])
    u.t.value = time
    u.fill.value = min(1, p.money / t.cost)
    u.sel.value = sel ? 1 : 0
    u.boost.value = up ? 1 : 0
    u.hot.value = max(0, o.hot) * 0.8
    o.veil.position.set(px(x), px(y), 0)
    o.veil.u.cool.value = cd / t.cd
    o.veil.u.dim.value = why ? 0.46 : 0
    const scale = big ? (t.id === 'dog' ? 0.85 : 1) : t.id === 'dog' ? 0.62 : t.id === 'egg' ? 0.76 : t.id === 'ball' ? 0.9 : 0.78
    o.face.frame(`${t.id}${p.id + 1}-idle`, why ? 0 : floor(time * 6 + r.i)).at(px(x + (big ? 2 : 1)), px(y - r.h / 2 + (big ? 45 : 35) + (t.air ? 3 + sin(time * 3) * 2 : 0) + max(0, o.hot) * 8))
    o.face.u.scale.value.set(scale, scale)
    o.badge.at(px(x - r.w / 2 + (big ? 17 : 15)), px(y + r.h / 2 - (big ? 18 : 16)))
    const good = foe && sim.phase === 'fight' ? matchup(t, foe.t) : 0
    o.hint.visible = good !== 0
    o.hint.u.good.value = good
    o.hint.position.set(px(x - r.w / 2 + (big ? 17 : 15)), px(y + r.h / 2 - (big ? 43 : 38) + (good > 0 ? round(Math.abs(sin(time * 5)) * 3) : 0)), 0)
    const T = o.text
    T.name.set(t.name, x, y - r.h / 2 + (big ? 31 : 28), { size: big ? 17 : 15 })
    T.price.set(`${t.cost} 元`, x, y - r.h / 2 + 11, { size: big ? 16 : 15, color: p.money >= t.cost ? '#d8ffb0' : '#ffb08a' })
    T.cd.set(cd > 0 ? `${ceil(cd)}` : '', x, y + 8, { size: 28 })
    T.up.set(up ? '變強' : '', x + r.w / 2 - (big ? 23 : 19), y + r.h / 2 - (big ? 15 : 13), { size: 14, color: '#ffe27a' })
    T.no.set(!up && play.solo && big ? `${r.i + 1}` : '', x + r.w / 2 - 12, y + r.h / 2 - 15, { size: 14, color: '#c8b8e8' })
  }

  function drawButton(set, o, sim, p, time) {
    const { r } = o
    const big = set.solo
    const x = r.x + round(sin(o.shake * 60) * o.shake * 16)
    const { y } = r
    const T = o.text
    o.box.position.set(px(x), px(y), 0)
    if (r.kind === 'money') {
      const k = max(0, set.bump)
      const full = p.money >= ECONOMY.max
      o.icon.at(px(big ? x : x - 32), px(big ? y + 38 + k * 8 : y + k * 5))
      T.a.set(`${floor(p.money)}`, big ? x : x + 12, big ? y + 2 : y + 7, { size: big ? 30 : 20, color: full ? '#ff9a7a' : k > 0.1 ? '#ffffff' : '#ffe27a' })
      T.b.set(full ? '錢包滿了' : `每秒 +${round(incomeOf(sim, p) * 10) / 10}`, big ? x : x + 12, big ? y - 26 : y - 9, { size: big ? 16 : 13, color: full ? '#ff9a7a' : p.cheer ? '#8affa0' : '#e8d8c0' })
      if (big) T.key.set(p.cheer ? '加油金！' : '', x, y - 50, { size: 14, color: '#8affa0' })
      return
    }
    const upgrade = r.kind === 'tower' || r.kind === 'income'
    const next = upgrade ? nextUp(p, r.kind) : null
    const why = whyNot(sim, p, upgrade ? { upgrade: r.kind } : { ult: r.kind })
    const u = o.box.u
    const tint = upgrade ? AMBER : r.kind === 'soup' ? ORANGE : PINK
    u.c.value.copy(tint)
    u.t.value = time
    u.on.value = why ? 0 : 1
    u.fill.value = upgrade ? (next ? min(1, p.money / next.cost) : 1) : 1 - p.ult / p.ultMax
    u.hold.value = upgrade ? max(0, p.hold[r.kind]) / ECONOMY.holdUpgrade : 0
    u.hot.value = max(0, o.hot) * 0.8
    o.icon.at(px(x - r.w / 2 + (big ? 27 : 16)), px(y + (big ? 1 : 0)))
    o.icon.u.mul.value.setScalar(why && !(upgrade && !next) ? 0.62 : 1)
    const key = isTouch ? '' : (big ? SOLO_KEYS : DUO_KEYS[p.id])[r.kind]
    const tx = x - r.w / 2 + (big ? 47 : 30)
    const name = { tower: '升塔', income: '升生意', soup: '潑湯', treat: '請客' }[r.kind]
    T.a.set(name, tx, y + (big ? 13 : 7), { size: big ? 17 : 15, align: -1 })
    const state = upgrade ? (next ? `${next.cost} 元` : '滿級') : p.ult > 0 ? `${ceil(p.ult)} 秒` : '可以放！'
    T.b.set(state, tx, y - (big ? 11 : 8), { size: big ? 17 : 14, align: -1, color: why && next !== undefined ? '#ffb08a' : '#d8ffb0' })
    o.cap.visible = !!key
    if (key) {
      const kx = x + r.w / 2 - (big ? 14 : 10)
      o.cap.position.set(px(kx + 0.5), px(y + (big ? 20 : 7)), 0)
      T.key.set(key, kx, y + (big ? 20 : 7), { size: /[↑↓.,/]/.test(key) ? 18 : 13, color: '#2c1838', ink: null })
    } else T.key.hide()
    // 只點一下升級鍵不會升，告訴玩家要按住
    if (upgrade) {
      const was = set.held[r.kind] ?? 0
      if (was > 0.01 && p.hold[r.kind] === 0 && !isTouch) set.warn = { text: `按住 ${key} 才會升級`, t: 1.2 }
      set.held[r.kind] = p.hold[r.kind]
    }
  }
  const AMBER = colour('#ffb83a')
  const ORANGE = colour('#ff7a3a')
  const PINK = colour('#ff7ab8')

  // ---- 天色牌 ----
  const plate = quad(384, 54, 50, { warn: 0, k: 0 }, `void main(){ vec2 b = s*.5, q = abs(p); float ex = b.x - q.x, ey = b.y - q.y, e = min(ex, ey); if (e < 0. || (ex < 2. && ey < 2.)) discard; float x = p.x/s.x + .5;
    vec3 k0 = e < 1. ? vec3(.07,.04,.14) : e < 3. ? (warn > .5 ? mix(vec3(.45,.30,.70), vec3(1.,.80,.25), .5 + .5*sin(t*9.)) : vec3(.45,.30,.70)) : vec3(.12,.07,.22); if (p.y < -b.y + 6. && e >= 3.) k0 = x < k ? vec3(1.,.78,.23) : vec3(.25,.17,.38); gl_FragColor = vec4(k0*.92, .92); }`)
  const skyIcon = [kit.sprite(sheets.icons, { z: 51, lit: false }), kit.sprite(sheets.mini, { z: 51, lit: false })]
  const skyFace = [0, 1, 2, 3].map(() => kit.sprite(sheets.troops, { z: 51, lit: false }))
  const skyText = [0, 1, 2, 3].map(() => label(52))
  let span = 30

  function drawSky(sim, time, top) {
    const { sky } = sim
    const on = sim.phase !== 'over'
    plate.visible = on
    for (const it of [...skyIcon, ...skyFace]) it.show(on)
    if (!on) { skyText.forEach((l) => l.hide()); return }
    if (sky.left > span || span > 40) span = sky.left
    const now = SKY[sky.id]
    const next = SKY[sky.next]
    const x = WIDE / 2
    const y = round(top - (top - BOTTOM) * 0.173 - 32)
    const warn = sky.warned
    plate.position.set(px(x), px(y), 0)
    plate.u.t.value = time
    plate.u.warn.value = warn ? 1 : 0
    plate.u.k.value = max(0, sky.left / span)
    skyIcon[0].frame(`icon-${sky.id}`).at(px(x - 168), px(y + 3)).show(true)
    skyText[0].set(now.name, x - 145, y + 13, { size: 17, align: -1, color: '#ffe27a' })
    skyText[1].set(now.boost.map((k) => KIND[k].name).join('、'), x - 145, y - 7, { size: 14, align: -1 })
    skyText[2].set(warn ? `${ceil(sky.left)} 秒後` : '下一個', x + 44, y + 13, { size: 14, align: -1, color: warn ? '#ffc83a' : '#c8b8e8' })
    skyIcon[1].frame(`mini-${sky.next}`).at(px(x + 55), px(y - 6)).show(true)
    skyText[3].set(next.name, x + 72, y - 6, { size: 14, align: -1, color: '#e8d8ff' })
    skyFace.forEach((s, i) => {
      const id = (i < 2 ? now : next).boost[i % 2]
      const small = i < 2 ? 0.45 : 0.42
      const k = id === 'dog' ? small * 0.72 : id === 'egg' ? small * 0.9 : small
      s.frame(`${id}1-idle`, i < 2 ? floor(time * 6) : 0).at(px(i < 2 ? x - 26 + i * 30 : x + 146 + (i - 2) * 26), px(y - (i < 2 ? 15 : 14))).show(true)
      s.u.scale.value.set(k, k)
      s.u.mul.value.setScalar(i < 2 ? 1 : 0.72)
    })
  }

  return {
    label,
    solo: (sim) => sim.solo || isTouch,
    // 錢包的位置，賞金會飛過去
    wallet(sim, id) {
      const r = slots(id, sim.solo || isTouch)[0]
      return r ? [px(r.x - 20), px(r.y)] : null
    },
    paid(sim, id) { const set = this.solo(sim) ? sets.solo[id] : sets.duo[id]; if (set) set.bump = 1 },
    press(sim, id, find, deny) {
      const set = this.solo(sim) ? sets.solo[id] : sets.duo[id]
      const o = set?.items.find((it) => find(it.r))
      if (!o) return
      if (deny) { o.shake = 0.4; set.warn = { text: DENY[deny], t: 1.1 } } else o.hot = 1
    },
    // 每位玩家目前選的兵；電腦的不顯示
    pickers(sim) { return this.solo(sim) ? [TROOPS[sim.players[0].cursor], null] : sim.players.map((p) => TROOPS[p.cursor]) },
    draw(sim, dt, time, top) {
      const solo = this.solo(sim)
      back.position.set(px(WIDE / 2), px((PANEL + BOTTOM) / 2 - 12), 0)
      half.visible = !solo
      for (const set of all) {
        const on = set.solo === solo
        show(set, on)
        set.strip.visible = on && sim.phase !== 'over'
        if (!on) { set.note.hide(); continue }
        const p = sim.players[set.id]
        set.bump = max(0, set.bump - dt * 4)
        set.warn.t -= dt
        // 剛換選的兵先看牠的說明，過一下再換回「現在該派誰」
        if (set.cursor !== p.cursor) { if (set.cursor >= 0) set.look = 2; set.cursor = p.cursor }
        set.look -= dt
        const foe = frontFoe(sim, set.id)
        for (const o of set.items) {
          o.hot = max(0, o.hot - dt * 4)
          o.shake = max(0, o.shake - dt)
          if (o.r.kind === 'card') drawCard(set, o, sim, p, time, foe)
          else drawButton(set, o, sim, p, time)
        }
        if (sim.phase === 'over') { set.note.hide(); continue }
        const t = TROOPS[p.cursor]
        const cx = solo ? WIDE / 2 : WIDE / 4 + (set.id * WIDE) / 2
        const text = set.warn.t > 0 ? set.warn.text : foe && (isTouch || set.look <= 0) ? adviceOf(foe) : `${t.name}　${beatsText(t)}　${t.desc}`
        set.strip.position.set(px(cx), px(PANEL + 13), 0)
        set.note.set(text, cx, PANEL + 12, { size: 16, color: set.warn.t > 0 ? '#ff9a8a' : '#fff4e0' })
      }
      drawSky(sim, time, top)
    },
    reset() { span = 99; all.forEach((s) => { s.warn.t = 0; s.held = {}; s.cursor = -1; s.look = 0 }) }
  }
}
