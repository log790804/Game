// 接歌對決的畫面：中央大點唱機播歌詞，下方兩組菱形選字牌，兩側是歌手。
import { assetUrl } from '@/utils/assetUrl'
import { keyFor, play } from '@/shared/arcade/solo'
import { createPixelFx } from '@/shared/pixel/fx'
import { createSpriteKit } from '@/shared/pixel/sprite'
import { createPixelStage } from '@/shared/pixel/stage'
import { isTouch } from '@/shared/touch/device'
import { GROUND, PLATE, RECORD, ROW_Y, rowX, SCREEN, STAND, tilePos, VIEW, WIDE } from '../layout'
import { RULES } from '../sim'
import { lineText } from '../songs'
import { createSinger } from './singer'
import { createWords, fit } from './words'

const art = (n) => assetUrl(`/assets/G26/pixel/${n}.png`)
const TINT = ['#ff4a5a', '#3f9dff']
const RAMP = ['fire', 'ice']
const KEYS = [['A', 'W', 'D', 'S'], ['←', '↑', '→', '↓']]
const GOLD = '#ffd45a'
const PALE = '#fff4e0'
const DIM = '#9a86c8'
const m = (px) => px / 40
const { PI } = Math

export function createScene(THREE, canvas, { calm = false } = {}) {
  const stage = createPixelStage(THREE, canvas, { calm, minView: 400, bloom: 0.4 })
  const kit = createSpriteKit(stage)
  const fx = createPixelFx(stage)
  const words = createWords(stage)
  const { label } = words

  const hall = kit.image(art('hall'), 1040, 470, { z: -20, normal: true }).at(0, 0)
  const juke = kit.image(art('juke'), 600, 410, { z: -10, normal: true }).at(0, m(5))
  const disc = kit.image(art('disc'), 72, 72, { z: -8, normal: true }).at(m(RECORD.x), m(RECORD.y))
  const ball = kit.image(art('ball'), 64, 64, { z: -12, normal: true }).at(m(-328), m(94))
  const wire = new THREE.Mesh(new THREE.PlaneGeometry(m(2), m(140)), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: 'void main(){ gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'void main(){ gl_FragColor = vec4(.55,.38,.2,1.); }' }))
  wire.renderOrder = -13
  wire.position.set(m(-328), m(192), 0)
  stage.scene.add(wire)
  if (!isTouch) for (const s of [-1, 1]) kit.image(art('mic'), 36, 92, { z: 14, normal: true }).at((s * (STAND - 44)) / 40, m(GROUND + 38))
  const singers = [0, 1].map((i) => createSinger(kit, i))
  const boards = [0, 1].map((id) => ({
    tiles: [0, 1, 2, 3].map((k) => ({
      s: kit.image(art(`tile${k}`), 96, 44, { z: 15, normal: true }), text: label(17), second: label(17), key: label(18), pop: 0, good: 0, shake: 0
    })),
    dots: words.row(17, 14), state: label(19)
  }))
  const head = label(12)
  const lines = [words.row(12, 14), words.row(12, 14)]
  const foot = label(12)

  let clock = 0
  let beat = 0
  let spin = 0
  let sung = null // 正在唱的字：[第幾句, 第幾個字, 彈跳剩餘]
  let told = ''
  const waiting = []
  const soon = (t, fn) => waiting.push({ t, fn })
  const en = (sim) => sim.song?.pack === 'en'

  // ---- 大螢幕 ----
  function karaoke(sim, i, row, y, size) {
    const line = sim.song.lines[i]
    row.set(line.units.map((u, k) => {
      const on = sung && (i < sung.line || (i === sung.line && k <= sung.unit))
      const now = sung && i === sung.line && k === sung.unit
      return { text: u.text, color: on ? GOLD : PALE, lift: now ? Math.round(sung.pop * 6) : 0 }
    }), SCREEN.x, y, { size, gap: en(sim) ? 7 : 4, max: SCREEN.w })
  }
  function blanks(sim, y) {
    const { units } = sim.target
    const [a, b] = sim.players
    // 單人時直接顯示玩家自己接到哪裡；雙人時只顯示兩人都接過的字，才不會被對手抄答案
    const open = play.solo || isTouch ? a.at : Math.min(a.at, b.at)
    lines[1].set(units.map((u, k) => (k < open ? { text: u.text, color: GOLD } : { text: en(sim) ? '___' : '○', color: k === open ? PALE : DIM })), SCREEN.x, y, { size: en(sim) ? 22 : 30, gap: en(sim) ? 8 : 6, max: SCREEN.w })
  }
  function screen(sim) {
    const { song, mode, kind } = sim
    const { x, y } = SCREEN
    const clear = () => { head.hide(); foot.hide(); lines.forEach((l) => l.hide()) }
    if (!song || sim.buzz) { clear(); return }
    const last = sim.n >= RULES.rounds
    if (sim.phase === 'over') { clear(); return }
    if (mode === 'intro') {
      head.set(last ? `最後一首，傷害加倍！` : `第 ${sim.n} 首 / 共 ${RULES.rounds} 首`, x, y + 42, { size: 15, color: last ? '#ff9a5a' : DIM })
      const name = kind === 'name' ? '猜猜這是哪一首' : song.title
      lines[0].set([{ text: name, color: GOLD }], x, y + 6, { size: 34, max: SCREEN.w })
      lines[1].hide()
      foot.set(kind === 'name' ? (song.own ? '看歌詞，搶答名稱' : '聽旋律，搶答歌名') : `${song.by}　聽完接下一句`, x, y - 34, { size: 15, color: PALE })
      return
    }
    if (mode === 'play' || mode === 'cut') {
      const i = sung?.line ?? sim.from
      head.set(song.title, x, y + 44, { size: 13, color: DIM })
      karaoke(sim, i, lines[0], y + 12, 32)
      const next = i + 1 < sim.cut ? sim.song.lines[i + 1].units.map((u) => ({ text: u.text, color: DIM })) : sim.target.units.map(() => ({ text: en(sim) ? '___' : '○', color: '#ff9ac8' }))
      lines[1].set(next, x, y - 30, { size: 21, gap: en(sim) ? 7 : 4, max: SCREEN.w })
      foot.hide()
      return
    }
    if (mode === 'race') {
      head.set(song.title, x, y + 44, { size: 13, color: DIM })
      lines[0].set(song.lines[sim.cut - 1].units.map((u) => ({ text: u.text, color: DIM })), x, y + 20, { size: 20, gap: en(sim) ? 6 : 3, max: SCREEN.w })
      blanks(sim, y - 18)
      foot.hide()
      return
    }
    if (mode === 'name') {
      head.set(song.own ? '這是哪一首？看出來就搶答！' : '這是哪一首？聽出來就搶答！', x, y + 44, { size: 14, color: '#ff9ac8' })
      foot.hide()
      if (!song.own || !sung) {
        lines[1].hide()
        // 隨著旋律跳動的音符
        lines[0].set(Array.from({ length: 7 }, (_, k) => ({ text: '♪', color: ['#ff9ac8', GOLD, '#8fe9ff', '#9ae07a'][k % 4], lift: Math.round(Math.sin(clock * 5 + k * 0.9) * 7 + (sung?.pop ?? 0) * (k % 2 ? 6 : -6)) })), x, y - 6, { size: 34, gap: 16 })
        return
      }
      const show = (i, row, at, size) => {
        const u = song.lines[i].units
        row.set(u.map((w, k) => ({ text: i < sung.line || k <= sung.unit ? w.text : '○', color: i < sung.line ? DIM : k <= sung.unit ? GOLD : '#5a4a88' })), x, at, { size, gap: 4, max: SCREEN.w })
      }
      if (sung.line > sim.from) show(sung.line - 1, lines[1], y + 18, 20)
      else lines[1].hide()
      show(sung.line, lines[0], y - 16, 32)
      return
    }
    // 公布答案
    const i = kind === 'name' ? 0 : sim.cut
    head.set(`${song.title}　${song.by}`, x, y + 44, { size: 14, color: kind === 'name' ? GOLD : DIM })
    if (kind === 'name') {
      lines[0].set([{ text: song.title, color: GOLD }], x, y + 10, { size: 34, max: SCREEN.w })
      lines[1].set([{ text: lineText(song.lines[i]), color: PALE }], x, y - 26, { size: 18, max: SCREEN.w })
      foot.hide()
    } else {
      karaoke(sim, i, lines[0], y + 8, 34)
      lines[1].hide()
      foot.set(told, x, y - 34, { size: 17, color: PALE })
    }
  }

  // ---- 選字牌 ----
  function board(sim, id, dt) {
    const b = boards[id]
    const p = sim.players[id]
    const card = sim.card(p)
    const live = !!card && sim.phase === 'fight'
    const hide = isTouch || sim.buzz
    const idle = !live || p.done >= 0 || p.out
    b.tiles.forEach((t, k) => {
      t.pop = Math.max(0, t.pop - dt * 6)
      t.good = Math.max(0, t.good - dt * 4)
      t.shake = Math.max(0, t.shake - dt * 3)
      if (hide) { t.s.show(false); [t.text, t.second, t.key].forEach((l) => l.hide()); return }
      const i = sim.slot(p, k)
      const bad = live && p.bad.includes(i)
      const [px, py] = tilePos(id, k)
      const jam = p.jam > 0
      const x = px + Math.round(Math.sin(clock * 60) * t.shake * 5)
      const y = py + (jam ? Math.round(Math.sin(clock * 9 + k * 1.6) * 3) : 0)
      const s = 1 + Math.sin(t.pop * PI) * 0.12
      t.s.show(true).at(m(x), m(y))
      t.s.u.scale.value.set(s, s)
      const lum = t.good > 0 ? 1 : idle ? 0.42 : bad ? 0.3 : p.stun > 0 ? 0.6 : 1
      t.s.u.mul.value.set(lum * (jam ? 0.9 : 1), lum * (jam ? 0.62 : 1), lum)
      t.s.flash(t.good > 0 ? '#ffffff' : '#ff3a3a', t.good > 0.5 ? 0.6 : t.shake * 0.45)
      const word = idle && !(live && p.done < 0) ? '' : card.list[i]
      const ink = { color: bad ? '#7a6a90' : '#2a1640', ink: null, dim: 1 }
      if (!word) { t.text.hide(); t.second.hide() } else {
        // 很長的英文歌名拆成兩行
        const cut = word.length > 12 && word.includes(' ') ? [...word.matchAll(/ /g)].map((q) => q.index).reduce((a, c) => (Math.abs(c - word.length / 2) < Math.abs(a - word.length / 2) ? c : a)) : -1
        if (cut > 0) {
          const two = [word.slice(0, cut), word.slice(cut + 1)]
          const size = Math.min(...two.map((w) => fit(w, 12, PLATE.w)))
          t.text.set(two[0], x, y + 7, { ...ink, size })
          t.second.set(two[1], x, y - 7, { ...ink, size })
        } else {
          t.text.set(word, x, y, { ...ink, size: fit(word, word.length < 3 ? 25 : 20, PLATE.w) })
          t.second.hide()
        }
      }
      const cap = live && !idle ? keyFor(id, KEYS, KEYS[1])[k] : ''
      if (cap) t.key.set(cap, x, y + 28, { size: 12, color: '#ffffff' })
      else t.key.hide()
    })

    // 進度燈與狀態
    const rx = isTouch ? (id ? 1 : -1) * 118 : rowX(id)
    const n = sim.target?.units.length ?? 0
    const racing = sim.mode === 'race' || (sim.kind === 'line' && sim.mode === 'sing')
    if (racing && sim.phase === 'fight') b.dots.set(Array.from({ length: n }, (_, k) => ({ text: k < p.at ? '●' : '○', color: k < p.at ? TINT[id] : DIM })), rx, ROW_Y, { size: 14, gap: 2, max: 190 })
    else b.dots.hide()
    const note = !live ? '' : p.out ? '答錯了，等下一首' : p.done >= 0 ? (sim.first === id ? '唱完了！' : '跟上了！') : p.jam > 0 ? '走音中！' : ''
    if (note) b.state.set(note, rx, isTouch ? ROW_Y - 20 : PLATE.y, { size: 18, color: p.out ? '#ff9a9a' : p.done >= 0 ? GOLD : '#e0a8ff' })
    else b.state.hide()
  }

  const chest = (id) => [singers[id].x, singers[id].y]
  // 歌聲化成音符，沿弧線飛向對手
  function shout(by, big, land) {
    const [x0, y0] = chest(by)
    const [x1, y1] = chest(1 - by)
    const n = big ? 26 : 18
    for (let i = 0; i < n; i += 1) soon(i * 0.012, () => {
      const u = i / (n - 1)
      const x = x0 + (x1 - x0) * u
      const y = y0 + (y1 - y0) * u + Math.sin(u * PI) * 1.5
      fx.glow(x, y, big ? 1 : 0.7, RAMP[by], { life: 0.26, power: 1, light: 0.5 })
      if (i % 3 === 0) fx.text('♪', x, y, { size: big ? 26 : 20, vy: fx.R(1, 3), g: 6, life: 0.5, top: '#ffffff', bottom: TINT[by] })
      fx.sparks(x, y, 3, RAMP[by], { speed: 4, life: 0.3, g: 3 })
      if (i === n - 1) land()
    })
  }

  return {
    stage,
    ready: stage.loaded(),
    resize(w, h, ratio) {
      stage.resize(w, h, ratio)
      const view = Math.max(VIEW, (WIDE * h) / w)
      stage.look(0, 0, view, 20)
      Object.assign(stage.cam, { x: 0, y: 0, view })
    },
    reset() { singers.forEach((s) => s.reset()); waiting.length = 0; sung = null; told = ''; beat = 0 },
    event(e, sim) {
      const { id } = e
      switch (e.type) {
        case 'song':
          sung = null
          told = ''
          fx.ring(m(RECORD.x), m(RECORD.y), 1.6, 'violet', { life: 0.4 })
          fx.sparks(m(RECORD.x), m(RECORD.y), 14, 'violet', { speed: 6, life: 0.4 })
          if (e.last) stage.flash(0.3, '#ff9a5a')
          break
        case 'beat': beat = e.n / 2; break
        case 'pulse': beat = e.n; break
        case 'note':
          sung = { line: e.line, unit: e.unit, pop: 1 }
          if (sim.mode !== 'name') fx.dot({ x: fx.R(-4.6, 4.6), y: m(SCREEN.y - 58), vx: fx.R(-0.4, 0.4), vy: fx.R(1, 2.2), sway: 3, life: 0.9, size: 2, ramp: fx.pick(['gold', 'violet', 'ice']), glow: 0.7 })
          break
        case 'cut':
          fx.sparks(m(RECORD.x), m(RECORD.y), 20, 'gold', { speed: 8, life: 0.4 })
          stage.shake(0.12)
          break
        case 'right': {
          const t = boards[id].tiles[e.k]
          t.pop = t.good = 1
          singers[id].hop()
          if (isTouch) { const [x, y] = chest(id); fx.sparks(x, y + 0.6, 8, RAMP[id], { angle: PI / 2, spread: 0.9, speed: 7, life: 0.35 }); break }
          const [x, y] = tilePos(id, e.k).map(m)
          fx.ring(x, y, 1.1, RAMP[id], { life: 0.26, thick: 3, squash: 0.6 })
          fx.sparks(x, y, 9, RAMP[id], { angle: PI / 2, spread: 0.8, speed: 8, life: 0.35 })
          break
        }
        case 'wrong': {
          boards[id].tiles[e.k].shake = 1
          const [x, y] = isTouch ? chest(id) : tilePos(id, e.k).map(m)
          fx.text('唱錯了', x, y + 0.7, { size: 14, vy: 1.4, g: 1, life: 0.6, top: '#ffd0d0', bottom: '#ff4a5a' })
          singers[id].hit(0.1)
          break
        }
        case 'finish': {
          const [x, y] = chest(id)
          fx.ring(x, y, 2, 'gold', { life: 0.4 })
          fx.sparks(x, y, 22, 'gold', { angle: PI / 2, spread: 1, speed: 9, life: 0.5 })
          if (e.first) { fx.text(e.clean ? '一字不差！' : '先唱完！', m(isTouch ? (id ? 1 : -1) * 118 : rowX(id)), m(ROW_Y) + 0.5, { size: 21, vy: 1.3, g: 1, life: 1 }); stage.shake(0.12) }
          break
        }
        case 'named': {
          const t = boards[id].tiles[e.k]
          t.pop = t.good = 1
          const [x, y] = chest(id)
          fx.ring(x, y, 2.4, 'gold', { life: 0.45, thick: 6 })
          fx.sparks(x, y, 26, 'gold', { speed: 10, life: 0.5 })
          break
        }
        case 'settle': told = e.winner < 0 ? '兩個人都沒接上' : ''; sung = { line: sim.cut, unit: -1, pop: 0 }; break
        case 'jam': {
          const [x, y] = chest(id)
          const foe = 1 - id
          singers[id].play('cast')
          fx.star(x, y, 2, RAMP[id], { n: 14, life: 0.35 })
          for (let i = 0; i < 6; i += 1) {
            const [tx, ty] = isTouch ? chest(foe) : tilePos(foe, i % 4).map(m)
            soon(i * 0.04, () => { fx.bolt(x, y + 0.6, tx, ty, '#e0a8ff', { w: 3, life: 0.28 }); fx.puff(tx + fx.R(-0.5, 0.5), ty, 0.5, 'violet', { life: 0.5 }) })
          }
          if (e.back) fx.text('反彈！', x, y + 1.6, { size: 24, vy: 1.8, g: 2 })
          stage.shake(0.25)
          break
        }
        case 'spin': boards[id].tiles.forEach((t) => { t.pop = 1 }); break
        case 'noSkill': fx.text('能量不足', singers[id].x, singers[id].y + 1.4, { size: 13, life: 0.5, bottom: '#a8a0c8' }); break
        case 'gaugeFull': { const [x, y] = chest(id); fx.ring(x, y, 2, 'gold', { life: 0.5 }); fx.sparks(x, y, 18, 'gold', { speed: 8, life: 0.5, g: 4 }); break }
        case 'buzz': { const [x, y] = chest(id); fx.star(x, y, 2, RAMP[id], { n: 14, life: 0.3 }); fx.ring(x, y, 2.6, 'gold', { life: 0.45, thick: 6 }); fx.sparks(x, y, 26, RAMP[id], { speed: 10, life: 0.5 }); singers[id].hop(); stage.shake(0.25); break }
        case 'draw': if (!sim.buzz) fx.text('誰都沒搶到', 0, m(ROW_Y), { size: 18, vy: 0.8, g: 0.5, life: 1.2, bottom: '#c8b8e8' }); break
        case 'hit': {
          const big = e.n >= 22 || e.last
          const self = e.why === 'self'
          const land = () => {
            const [x, y] = chest(id)
            const dir = id ? 1 : -1
            singers[id].hit(e.n / 30)
            singers[id].play(e.last ? 'down' : big ? 'fly' : 'hurt')
            fx.star(x, y, big ? 2.2 : 1.4, RAMP[1 - id], { n: big ? 16 : 10, life: 0.24 })
            fx.sparks(x, y, big ? 40 : 20, RAMP[1 - id], { angle: dir > 0 ? 0.3 : PI - 0.3, spread: 0.9, speed: 13 })
            fx.glow(x, y, big ? 3 : 2, RAMP[1 - id], { life: 0.3 })
            if (big) fx.ring(x, y, 3, RAMP[1 - id], { life: 0.4, thick: 6 })
            fx.text(`-${e.n}`, x - dir * 0.4, y + 1.2, { size: big ? 34 : 26, vy: 3.4, g: 7, life: 1, top: '#fffbe0', bottom: big ? '#ff5a3a' : '#ffb02a' })
            stage.shake(self ? 0.12 : big ? 0.5 : 0.25)
            if (big) stage.split(1.4)
            if (e.last) { stage.flash(0.6); fx.sparks(x, y, 50, 'gold', { speed: 16, life: 0.9, size: 3 }) }
          }
          if (self) { land(); break }
          singers[e.by].play('strike', { big })
          shout(e.by, big, land)
          break
        }
        case 'over':
          if (e.winner >= 0) soon(0.9, () => singers[e.winner].play('win'))
          for (let i = 0; i < 6; i += 1) soon(0.5 + i * 0.3, () => { const x = fx.R(-7, 7); const y = fx.R(0, 4); const c = fx.pick(['gold', 'fire', 'ice', 'violet']); fx.star(x, y, 1.2, c, { n: 12 }); fx.sparks(x, y, 26, c, { speed: 8, life: 0.8, g: 8 }) })
          break
        default:
      }
    },
    frame(sim, dt, alpha, real) {
      clock += dt
      for (let i = waiting.length - 1; i >= 0; i -= 1) {
        waiting[i].t -= dt
        if (waiting[i].t <= 0) waiting.splice(i, 1)[0].fn()
      }
      if (sung) sung.pop = Math.max(0, sung.pop - dt * 6)
      const playing = (!!sim.tune || sim.mode === 'listen') && sim.phase === 'fight'
      spin += (playing ? 1 : 0.12) * dt * 3.4
      disc.u.rot.value = -spin
      const flow = beat + (playing ? clock % 1 : 0)
      const pulse = 0.5 + 0.5 * Math.cos(clock * 7)
      const hot = sim.mode === 'race' && sim.left < 4 ? 1 : 0
      juke.u.mul.value.set(1, 1, 1).multiplyScalar(playing ? 0.94 + (sung?.pop ?? 0) * 0.12 : 0.92)
      hall.u.mul.value.set(0.86 + hot * 0.2 * pulse, 0.86, 0.92)
      ball.u.mul.value.set(1, 1, 1).multiplyScalar(0.85 + 0.3 * pulse)
      // 兩側燈光分別打在歌手身上，輪到接唱時更亮
      const live = !!sim.card(sim.players[0]) || sim.mode === 'buzz'
      stage.light(singers[0].x, singers[0].y + 1.4, '#ff6a8a', 4.4, live ? 0.95 : 0.6)
      stage.light(singers[1].x, singers[1].y + 1.4, '#4fb0ff', 4.4, live ? 0.95 : 0.6)
      stage.light(0, m(SCREEN.y), '#d0a0ff', 7, 0.4 + (sung?.pop ?? 0) * 0.3)
      if (dt > 0 && Math.random() < dt * 9) fx.dot({ x: fx.R(-9, 9), y: fx.R(-4, 5), vx: fx.R(-0.3, 0.3), vy: fx.R(-0.5, -0.1), sway: 2, life: fx.R(1, 2.4), size: 1.6, ramp: fx.pick(['violet', 'ice', 'gold']), glow: 0.8 })

      singers.forEach((s, i) => {
        const p = sim.players[i]
        const mood = p.stun > 0 || p.out ? 'stun' : sim.buzz && sim.mode === 'sing' ? (sim.by === i ? 'play' : 'idle') : playing && !live ? 'play' : live ? 'sing' : 'idle'
        s.update(p, mood, flow, clock, dt)
      })
      boards.forEach((_, i) => board(sim, i, dt))
      screen(sim)
      fx.update(dt)
      stage.render(dt, real)
    },
    dispose: stage.dispose
  }
}
