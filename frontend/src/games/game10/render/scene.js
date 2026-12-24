// 像素畫面：盤面先畫在一張低解析畫布，再交給共用像素舞台放大；特效用共用像素特效。
// 只讀模擬狀態與事件，換美術時整個 render/ 可直接替換。
import { createPixelStage } from '@/shared/pixel/stage'
import { createPixelFx, RAMPS } from '@/shared/pixel/fx'
import { COLS, HIDDEN, ROWS, RULES, SHAPES, landing, pendingOf } from '../sim'
import { isTouch as SOLO } from '@/shared/touch/device'
import { createDuel, FLOOR } from './duel'
import { CELL, COLORS, SKILL_COLOR, createTiles, sheet } from './tiles'

// 手機單人（SOLO）：自己的盤面放大到整個畫面高，對手縮成右側的小盤面
const MINI = 5
const W = 1000
const H = 440
const VIEW = 420
const TOP = 104 // 第一個可見列的 y
const BW = COLS * CELL
// 爭奪任務的面板：手機放在右側小盤面上方
const QUEST = SOLO ? { x: W / 2 + 151, y: TOP + 48, w: 96 } : { x: W / 2, y: TOP + 4, w: 124 }
const MINI_TOP = TOP + 100
const BX = SOLO ? [W / 2 - BW / 2, W / 2 + BW / 2 + 28] : [W / 2 - 250, W / 2 + 90] // 兩個盤面的左緣
const BH = (ROWS - HIDDEN) * CELL
const TEAM = [['#ffb0a0', '#ff5a5a', '#8c2444'], ['#b8e4ff', '#4aa8ff', '#24489c']]
const HUE = ['fire', 'ice']
const LABEL = { fog: '濃霧', mirror: '左右顛倒', heavy: '重壓', junk: '掉包', quake: '地裂' }
const SKILL_RAMP = Object.fromEntries(Object.entries(SKILL_COLOR).map(([k, c]) => [k, ['#ffffff', c, c, '#4a3a70']]))
const cellRamp = (t) => { const c = COLORS[t] ?? COLORS.G; return [c[0], c[1], c[1], c[2]] }
const { min, max, round, floor, sin, abs, exp, PI } = Math

export function createScene(THREE, canvas, { calm = false } = {}) {
  const stage = createPixelStage(THREE, canvas, { calm, bloom: 0.3 })
  const fx = createPixelFx(stage)
  const tiles = createTiles()
  const ppm = stage.ppm
  // 畫布像素 → 世界公尺
  const wx = (px) => (px - W / 2) / ppm
  const wy = (py) => (H / 2 - py) / ppm

  function layer(z) {
    const [c, x] = sheet(W, H)
    const tex = stage.prepare(new THREE.CanvasTexture(c))
    const m = new THREE.Mesh(new THREE.PlaneGeometry(W / ppm, H / ppm), new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, uniforms: { map: { value: tex } },
      vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
      fragmentShader: 'varying vec2 v; uniform sampler2D map; void main(){ vec4 t = texture2D(map, v); if (t.a < .01) discard; gl_FragColor = t; }'
    }))
    m.renderOrder = z
    m.frustumCulled = false
    stage.scene.add(m)
    return { x, tex }
  }
  const duel = createDuel(stage, fx)
  const front = layer(10)
  stage.cam.y = 0

  const make = () => ({ off: Array(ROWS).fill(0), glow: [], kick: { x: 0, y: 0, vx: 0, vy: 0 }, px: 0, py: 0, piece: null, rowT: 0, alarm: 0, dead: 0, shown: 0 })
  let looks = [make(), make()]
  let clock = 0
  let trail = 0

  const small = (id) => SOLO && id === 1
  const size = (id) => (small(id) ? MINI : CELL)
  const top = (id) => (small(id) ? MINI_TOP : TOP)
  const cx = (id, col) => wx(BX[id] + (col + 0.5) * size(id))
  const cy = (id, row) => wy(top(id) + (row - HIDDEN + 0.5) * size(id))
  const mid = (id) => wx(BX[id] + (COLS * size(id)) / 2)
  const midY = (id) => wy(top(id) + ((ROWS - HIDDEN) * size(id)) / 2)
  const low = (id, up) => wy(top(id) + (ROWS - HIDDEN) * size(id) - (small(id) ? up / 3 : up))
  const questAt = [wx(QUEST.x), wy(QUEST.y + 20)]
  const gaugeX = (id) => wx(small(id) ? BX[1] + 25 : id ? BX[1] - 10 : BX[0] + BW + 10)
  const kick = (id, x, y) => { if (calm) return; looks[id].kick.vx += x; looks[id].kick.vy += y }

  function drawPiece(x, set, type, rot, px, py, n) {
    for (const [a, b] of SHAPES[type][rot]) x.drawImage(set[type], round(px + a * n), round(py + b * n))
  }
  function boxed(x, set, type, x0, y0, w, h, n, dim) {
    if (!type) return
    const c = SHAPES[type][0]
    const xs = c.map((k) => k[0])
    const ys = c.map((k) => k[1])
    x.globalAlpha = dim ? 0.4 : 1
    drawPiece(x, set, type, 0, x0 + w / 2 - ((min(...xs) + max(...xs) + 1) * n) / 2, y0 + h / 2 - ((min(...ys) + max(...ys) + 1) * n) / 2, n)
    x.globalAlpha = 1
  }
  function frameBox(x, id, a, b, w, h) {
    x.fillStyle = '#120a24'; x.fillRect(a - 3, b - 3, w + 6, h + 6)
    x.fillStyle = TEAM[id][2]; x.fillRect(a - 2, b - 2, w + 4, h + 4)
    x.fillStyle = '#0c0820'; x.fillRect(a, b, w, h)
  }

  function drawSide(x, s, l, sim, dt) {
    const { id } = s
    // 盤面受力後彈回，兩邊各自獨立，不影響對手的畫面
    const k = l.kick
    const h = min(dt, 0.03)
    k.vx += (-k.x * 900 - k.vx * 26) * h
    k.vy += (-k.y * 900 - k.vy * 26) * h
    k.x += k.vx * h
    k.y += k.vy * h
    const ox = BX[id] + round(k.x)
    const oy = TOP + round(k.y)
    const yOf = (row) => oy + (row - HIDDEN) * CELL

    x.fillStyle = '#120a24'; x.fillRect(ox - 5, oy - 1, BW + 10, BH + 6)
    x.fillStyle = s.danger && floor(clock * 6) % 2 ? '#ff4a4a' : TEAM[id][1]; x.fillRect(ox - 4, oy, BW + 8, BH + 4)
    x.fillStyle = TEAM[id][2]; x.fillRect(ox - 2, oy, BW + 4, BH + 2)
    x.fillStyle = '#0d0922'; x.fillRect(ox, oy, BW, BH)
    x.fillStyle = '#17112f'
    for (let c = 0; c < COLS; c += 2) x.fillRect(ox + c * CELL, oy, CELL, BH)
    x.fillStyle = '#241b46'
    for (let c = 1; c < COLS; c += 1) for (let r = 1; r < 20; r += 1) x.fillRect(ox + c * CELL, oy + r * CELL, 1, 1)

    x.save()
    x.beginPath()
    x.rect(ox, oy - CELL * 2, BW, BH + CELL * 2)
    x.clip()
    // 落點欄位微亮，方便對準
    const p = s.piece
    if (p && !s.dead) {
      const cells = SHAPES[p.type][p.rot]
      const cols = [...new Set(cells.map((c) => c[0]))]
      x.fillStyle = COLORS[p.type][1]
      x.globalAlpha = 0.08
      cols.forEach((c) => x.fillRect(ox + (p.x + c) * CELL, oy, CELL, BH))
      x.globalAlpha = 1
    }
    // 已固定的方塊
    const clearing = s.clearT > 0 ? s.clearRows : []
    l.rowT = clearing.length ? min(1, l.rowT + dt * 4.2) : 0
    for (let r = HIDDEN - 2; r < ROWS; r += 1) {
      l.off[r] = abs(l.off[r]) < 0.5 ? 0 : l.off[r] * exp(-dt * 20)
      const y = yOf(r) + round(l.off[r])
      const gone = clearing.includes(r)
      for (let c = 0; c < COLS; c += 1) {
        const t = s.board[r][c]
        if (!t) continue
        if (gone && abs(c - 4.5) < l.rowT * 6) continue
        x.drawImage(tiles.big[t], ox + c * CELL, y)
        if (gone) { x.fillStyle = '#ffffff'; x.fillRect(ox + c * CELL, y, CELL, CELL) }
      }
    }
    // 剛固定的閃光
    l.glow = l.glow.filter((g) => { g.t -= dt; return g.t > 0 })
    for (const g of l.glow) { x.globalAlpha = min(0.85, g.t * 6); x.fillStyle = '#ffffff'; g.cells.forEach(([c, r]) => x.fillRect(ox + c * CELL + 1, yOf(r) + 1, CELL - 2, CELL - 2)); x.globalAlpha = 1 }

    if (p && !s.dead) {
      const gy = landing(s)
      const [, main, low] = COLORS[p.type]
      for (const [a, b] of SHAPES[p.type][p.rot]) {
        const gx = ox + (p.x + a) * CELL
        const yy = yOf(gy + b)
        const has = (i, j) => SHAPES[p.type][p.rot].some(([m, n]) => m === a + i && n === b + j)
        x.fillStyle = low; x.globalAlpha = 0.35; x.fillRect(gx, yy, CELL, CELL); x.globalAlpha = 1
        x.fillStyle = main
        if (!has(0, -1)) x.fillRect(gx, yy, CELL, 1)
        if (!has(0, 1)) x.fillRect(gx, yy + CELL - 1, CELL, 1)
        if (!has(-1, 0)) x.fillRect(gx, yy, 1, CELL)
        if (!has(1, 0)) x.fillRect(gx + CELL - 1, yy, 1, CELL)
      }
      // 操作中的方塊快速滑到定位，看起來平順但不延遲判定
      if (l.piece !== p) { l.piece = p; l.px = p.x; l.py = p.y }
      const e = 1 - exp(-dt * 45)
      l.px += (p.x - l.px) * e
      l.py += (p.y - l.py) * e
      if (abs(l.py - p.y) > 3) l.py = p.y
      const dx = ox + l.px * CELL
      const dy = oy + (l.py - HIDDEN) * CELL
      drawPiece(x, tiles.big, p.type, p.rot, dx, dy, CELL)
      if (s.lockT > 0) { x.globalAlpha = min(0.55, (s.lockT / RULES.lock) * 0.55); x.fillStyle = '#ffffff'; SHAPES[p.type][p.rot].forEach(([a, b]) => x.fillRect(round(dx + a * CELL) + 1, round(dy + b * CELL) + 1, CELL - 2, CELL - 2)); x.globalAlpha = 1 }
    }
    // 濃霧：只看得到操作中方塊附近
    if (s.fog > 0) {
      const a = min(1, s.fog * 2, (6 - s.fog) * 3)
      const py = p ? p.y + 1 : -9
      for (let r = HIDDEN + 3; r < ROWS; r += 1) for (let c = 0; c < COLS; c += 1) {
        const near = p && abs(r - py) < 3 && abs(c - p.x - 1) < 3
        const wave = sin(clock * 2 + c * 0.9 + r * 1.3) * 3
        if (near || (a < 1 && (c * 7 + r * 5) % 10 > a * 10)) continue
        x.fillStyle = (c + r) % 2 ? '#5c5f8c' : '#6a6e9c'
        x.fillRect(ox + c * CELL + round(wave) - 2, yOf(r) - 1, CELL + 4, CELL + 2)
        x.fillStyle = '#8a90bc'
        x.fillRect(ox + c * CELL + round(wave) + 2, yOf(r) + 3, 9, 2)
      }
    }
    if (s.heavy > 0) {
      x.fillStyle = '#ff6a5a'
      x.globalAlpha = 0.5
      for (let i = 0; i < 12; i += 1) { const y = (i * 53 + clock * 420) % BH; x.fillRect(ox + ((i * 37) % BW), oy + y, 1, 18) }
      x.globalAlpha = 1
    }
    if (s.dead) {
      l.dead = min(20, l.dead + dt * 26)
      for (let i = 0; i < floor(l.dead); i += 1) for (let c = 0; c < COLS; c += 1) if (s.board[ROWS - 1 - i][c]) x.drawImage(tiles.big.G, ox + c * CELL, yOf(ROWS - 1 - i))
    }
    x.restore()

    // 垃圾行預告：黃色在路上，紅色下次落子就會頂上來
    const g = id ? ox - 16 : ox + BW + 6
    x.fillStyle = '#120a24'; x.fillRect(g - 1, oy, 12, BH + 4)
    let y = oy + BH
    for (const q of s.incoming) for (let i = 0; i < q.n && y > oy; i += 1) {
      const live = q.t <= 0
      const blink = live && floor(clock * 8) % 2
      x.fillStyle = blink ? '#ffffff' : live ? '#ff4a4a' : '#ffc83a'
      x.fillRect(g + 1, y - 13, 8, 12)
      x.fillStyle = live ? '#a81c3c' : '#c9801e'
      x.fillRect(g + 1, y - 4, 8, 3)
      y -= CELL
    }
    const pend = pendingOf(s)
    if (pend) tiles.number(x, pend, g + 5, max(oy - 14, y - 14), 2, s.incoming[0].t <= 0 ? '#ff7a6a' : '#ffe27a')

    // 保留與接下來的方塊
    const side = id ? ox + BW + 12 : ox - 58
    frameBox(x, id, side, oy, 46, 34)
    boxed(x, tiles.small, s.hold, side, oy, 46, 34, 9, s.held)
    frameBox(x, id, side, oy + 48, 46, 40)
    boxed(x, tiles.small, s.queue[0], side, oy + 48, 46, 40, 9)
    frameBox(x, id, side, oy + 98, 46, 112)
    for (let i = 1; i < RULES.next; i += 1) boxed(x, tiles.small, s.queue[i], side, oy + 98 + (i - 1) * 28, 46, 28, 9)
    // 絕招圖示：能量由下往上填滿
    const sy = oy + 226
    frameBox(x, id, side, sy, 46, 46)
    const lit = s.gauge >= 100
    const fill = round((s.gauge / 100) * 46)
    x.fillStyle = lit && floor(clock * 6) % 2 ? '#6a4a10' : '#33245c'
    x.fillRect(side, sy + 46 - fill, 46, fill)
    tiles.icon(x, s.skill, side + 7, sy + 7, 4, lit ? SKILL_COLOR[s.skill] : '#6a5c94')
    // 中招剩餘時間
    let n = 0
    for (const name of ['fog', 'mirror', 'heavy']) {
      if (s[name] <= 0) continue
      const ty = sy + 56 + n * 14
      tiles.icon(x, name, side, ty, 1, SKILL_COLOR[name])
      x.fillStyle = '#120a24'; x.fillRect(side + 11, ty + 1, 36, 6)
      x.fillStyle = SKILL_COLOR[name]; x.fillRect(side + 12, ty + 2, round((s[name] / 6) * 34), 4)
      n += 1
    }
  }

  // 手機上的對手盤面：只看得出堆多高、來襲幾行、絕招集多少
  function drawMini(x, s) {
    const { id } = s
    const ox = BX[id]
    const w = COLS * MINI
    const h = (ROWS - HIDDEN) * MINI
    frameBox(x, id, ox, MINI_TOP, w, h)
    if (s.danger && floor(clock * 6) % 2) { x.fillStyle = '#5c1830'; x.fillRect(ox, MINI_TOP, w, h) }
    const cell = (t, c, r) => {
      if (r < HIDDEN) return
      const a = ox + c * MINI
      const b = MINI_TOP + (r - HIDDEN) * MINI
      x.fillStyle = COLORS[t][2]; x.fillRect(a, b, MINI, MINI)
      x.fillStyle = COLORS[t][1]; x.fillRect(a, b, MINI - 1, MINI - 1)
    }
    for (let r = HIDDEN; r < ROWS; r += 1) for (let c = 0; c < COLS; c += 1) if (s.board[r][c]) cell(s.dead ? 'G' : s.board[r][c], c, r)
    if (s.piece && !s.dead) for (const [a, b] of SHAPES[s.piece.type][s.piece.rot]) cell(s.piece.type, s.piece.x + a, s.piece.y + b)
    const n = min(20, pendingOf(s))
    x.fillStyle = s.incoming[0]?.t <= 0 ? '#ff4a4a' : '#ffc83a'
    if (n) x.fillRect(ox - 7, MINI_TOP + h - n * MINI, 3, n * MINI)
    // 右側：絕招與能量
    const lit = s.gauge >= 100
    frameBox(x, id, ox + w + 8, MINI_TOP, 24, 24)
    x.fillStyle = '#33245c'; x.fillRect(ox + w + 8, MINI_TOP + 24 - round(s.gauge * 0.24), 24, round(s.gauge * 0.24))
    tiles.icon(x, s.skill, ox + w + 12, MINI_TOP + 4, 2, lit ? SKILL_COLOR[s.skill] : '#6a5c94')
  }

  // 中央爭奪任務：左右兩條進度往中間推，下方是剩餘時間
  function drawQuest(x, q) {
    if (!q) return
    const { w, y: b } = QUEST
    const a = QUEST.x - w / 2
    x.fillStyle = '#120a24'; x.fillRect(a - 2, b - 2, w + 4, 42)
    x.fillStyle = floor(clock * 4) % 2 ? '#ffe27a' : '#ffb02a'; x.fillRect(a - 1, b - 1, w + 2, 40)
    x.fillStyle = '#1e1238'; x.fillRect(a, b, w, 38)
    const t = tiles.word(q.text, SOLO ? 12 : 14, '#fff3c0')
    x.drawImage(t, round(QUEST.x - t.width / 2), b + 1)
    const cell = floor((w / 2 - 10) / q.goal)
    for (const id of [0, 1]) for (let i = 0; i < q.goal; i += 1) {
      const px = id ? a + w - 6 - (i + 1) * cell : a + 6 + i * cell
      x.fillStyle = '#0c0820'; x.fillRect(px, b + 22, cell - 2, 8)
      if (i < q.got[id]) { x.fillStyle = TEAM[id][1]; x.fillRect(px, b + 22, cell - 2, 8); x.fillStyle = TEAM[id][0]; x.fillRect(px, b + 22, cell - 2, 2) }
    }
    x.fillStyle = q.t < 5 ? '#ff4a4a' : '#ffc83a'; x.fillRect(a + 6, b + 33, round((q.t / RULES.questTime) * (w - 12)), 2)
  }

  function flyShots(x, sim, dt) {
    trail += dt
    for (const o of sim.shots) {
      const u = 1 - o.t / o.dur
      const middle = (id) => BX[id] + (COLS * size(id)) / 2
      const ax = middle(o.from)
      const bx = middle(o.to)
      const px = ax + (bx - ax) * u
      const py = 215 - sin(u * PI) * 60
      x.fillStyle = '#120a24'; x.fillRect(round(px) - 19, round(py) - 19, 38, 38)
      x.fillStyle = SKILL_COLOR[o.skill]; x.fillRect(round(px) - 17, round(py) - 17, 34, 34)
      x.fillStyle = '#1e1238'; x.fillRect(round(px) - 15, round(py) - 15, 30, 30)
      tiles.icon(x, o.skill, round(px) - 12, round(py) - 12, 3, floor(clock * 14) % 2 ? '#ffffff' : SKILL_COLOR[o.skill])
      // 還要消幾行才能打回去
      const hint = tiles.word(`消 ${o.need} 行打回`, 12, '#ffffff')
      x.fillStyle = '#120a24'; x.fillRect(round(px) - hint.width / 2 - 2, round(py) + 21, hint.width + 4, 17)
      x.drawImage(hint, round(px - hint.width / 2), round(py) + 20)
      if (trail > 0.016 && dt > 0) fx.sparks(wx(px), wy(py), 2, SKILL_RAMP[o.skill], { angle: o.to ? PI : 0, spread: 0.7, speed: 4, life: 0.4, g: 0, from: 0.4 })
    }
    if (trail > 0.016) trail = 0
  }

  // 攻擊能量飛到對手的預告條；數量越多越粗
  const balls = []
  function throwBall(id, n, y0) {
    duel.play(id, n >= 4 ? 'smash' : n >= 2 ? 'slash' : 'jab')
    balls.push({ x0: duel.at(id)[0], y0, x1: gaugeX(1 - id), y1: low(1 - id, 40), t: 0, dur: 0.34, n, id })
  }
  function flyBalls(dt) {
    for (let i = balls.length - 1; i >= 0; i -= 1) {
      const b = balls[i]
      b.t += dt
      const u = min(1, b.t / b.dur)
      const e = u * u
      const x = b.x0 + (b.x1 - b.x0) * e
      const y = b.y0 + (b.y1 - b.y0) * e + sin(u * PI) * 2.2
      if (dt > 0) for (let k = 0; k < 2 + min(5, b.n); k += 1) fx.dot({ x: x + fx.R(-0.1, 0.1), y: y + fx.R(-0.1, 0.1), vx: fx.R(-1, 1), vy: fx.R(-1, 1), size: 3 + min(6, b.n), life: 0.24, ramp: HUE[b.id] })
      if (u < 1) continue
      balls.splice(i, 1)
      fx.star(x, y, 0.5 + b.n * 0.12, HUE[b.id])
      fx.sparks(x, y, 8 + b.n * 4, HUE[b.id], { speed: 8 })
      fx.glow(x, y, 0.9 + b.n * 0.12, HUE[b.id], { light: 0 })
      kick(1 - b.id, (b.id ? -1 : 1) * min(130, 35 + b.n * 14), 0)
    }
  }

  const word = (str, x, y, size, c = 'gold', o = {}) => fx.text(str, x, y, { size, top: (RAMPS[c] ?? c)[1], bottom: (RAMPS[c] ?? c)[2], life: 0.75, vy: 1.6, g: 2, ...o })

  // 小盤面上的特效要跟著縮小，只留看得出攻守的部分
  function miniEvent(e) {
    const x = mid(e.id)
    const y = midY(e.id)
    const pop = (ramp, r = 0.7) => { fx.ring(x, y, r, ramp, { thick: 3 }); fx.sparks(x, y, 10, ramp, { speed: 5, life: 0.35 }) }
    switch (e.type) {
      case 'clear': e.rows.forEach((r) => fx.sparks(x, cy(e.id, r), 6, HUE[e.id], { speed: 5, life: 0.3 })); if (e.big) pop('gold', 1); break
      case 'send': throwBall(e.id, e.n, FLOOR + 1.2); break
      case 'cancel': duel.play(e.id, 'parry'); break
      case 'rise': duel.play(e.id, e.n >= 4 ? 'heavyHurt' : 'hurt'); fx.star(...duel.at(e.id), 0.6 + e.n * 0.12, HUE[1 - e.id]); word(`+${e.n}`, x, y, 15, 'fire'); break
      case 'skill': duel.play(e.id, 'cast'); pop(SKILL_RAMP[e.skill]); break
      case 'quake': pop('fire', 1); break
      case 'bounce': duel.play(e.id, 'smash'); pop(HUE[e.id]); break
      case 'questWin': duel.play(e.id, 'smash'); word('被搶走！', ...questAt, 16, HUE[e.id], { life: 1 }); break
      case 'skillHit': duel.play(e.id, 'heavyHurt'); word(LABEL[e.skill], x, y, 16, SKILL_RAMP[e.skill]); pop(SKILL_RAMP[e.skill], 1); break
      case 'ko': fx.star(x, y, 1.8, 'fire', { n: 16, life: 0.4 }); stage.flash(0.4); stage.shake(0.6); break
      default:
    }
  }

  const api = {
    stage,
    ready: stage.loaded(),
    resize(w, h, ratio) { api.aspect = w / h; stage.resize(w, h, ratio) },
    reset() { looks = [make(), make()]; balls.length = 0; duel.reset() },
    event(e, sim) {
      const l = looks[e.id]
      const s = sim.sides[e.id]
      if (small(e.id) && e.type !== 'clash') { miniEvent(e); return }
      switch (e.type) {
        case 'round': api.reset(); break
        case 'move': break
        case 'turn': if (e.spin) { fx.sparks(cx(e.id, s.piece.x + 1), cy(e.id, s.piece.y + 1), 10, 'violet', { speed: 6, life: 0.25 }) } break
        case 'drop': kick(e.id, 0, 40 + min(20, e.dist) * 5); break
        case 'lock': {
          l.glow.push({ cells: e.cells, t: 0.14 })
          if (!e.dropped) break
          const cols = new Map()
          e.cells.forEach(([c, r]) => cols.set(c, [min(cols.get(c)?.[0] ?? 99, r), max(cols.get(c)?.[1] ?? 0, r)]))
          for (const [c, [a, b]] of cols) {
            // 瞬降殘影與落地塵土
            for (let k = 0; k < min(e.dropped, 12); k += 1) fx.dot({ x: cx(e.id, c) + fx.R(-0.15, 0.15), y: cy(e.id, a - k * 0.9), vy: -2, size: 2, streak: 0.12, life: 0.12 + (12 - k) * 0.012, ramp: cellRamp(e.piece) })
            fx.sparks(cx(e.id, c), cy(e.id, b) - 0.18, 3, cellRamp(e.piece), { angle: PI / 2, spread: 1.2, speed: 5, life: 0.25 })
          }
          break
        }
        case 'clear': {
          const c = e.big ? (e.spin ? 'violet' : 'gold') : HUE[e.id]
          const y = cy(e.id, (e.rows[0] + e.rows.at(-1)) / 2)
          for (const r of e.rows) for (let k = 0; k < COLS; k += 1) {
            const side = k < 5 ? -1 : 1
            for (let q = 0; q < (e.big ? 4 : 2); q += 1) fx.dot({ x: cx(e.id, k), y: cy(e.id, r), vx: side * fx.R(1, 7), vy: fx.R(-1, 6), g: 16, drag: 1, size: fx.R(2, 6) | 0, life: fx.R(0.3, 0.7), glow: 0.1, ramp: cellRamp(s.board[r][k]) })
          }
          e.rows.forEach((r) => fx.pillar(mid(e.id), cy(e.id, r), 2.1, 0.42, 0, c, 0.24))
          e.rows.forEach((r) => fx.pillar(mid(e.id), cy(e.id, r), 2.1, 0.42, PI, c, 0.24))
          kick(e.id, 0, 25 * e.rows.length)
          if (e.big) {
            fx.ring(mid(e.id), y, 3.2, c, { thick: 6, life: 0.45 })
            fx.star(mid(e.id), y, 2.2, c, { n: 16, life: 0.3 })
            fx.sparks(mid(e.id), y, 36, c, { speed: 15, life: 0.5 })
            stage.shake(0.35)
            stage.split(1.5)
          }
          const name = e.spin ? `T 旋轉 ×${e.rows.length}` : ['', '', '雙行', '三行', '四行消除！'][e.rows.length]
          if (name) word(name, mid(e.id), y + 0.5, e.big ? 22 : 15, c)
          if (e.combo > 1) word(`${e.combo} 連消`, mid(e.id), y - 0.6, 13 + min(8, e.combo), 'fire', { life: 0.8 })
          if (e.b2b) word('連續大招 +1', mid(e.id), y + 1.4, 12, 'violet')
          if (e.perfect) { word('全部清空！', mid(e.id), 0.6, 26, 'gold', { life: 1.6 }); stage.flash(0.35) }
          break
        }
        case 'spin': fx.star(cx(e.id, e.cells[1][0]), cy(e.id, e.cells[1][1]), 0.8, 'violet'); break
        case 'collapse': {
          // 上方的方塊由原位滑下來
          let n = 0
          const from = l.off.slice()
          let r = ROWS - 1
          for (let old = ROWS - 1; old >= 0; old -= 1) { if (e.rows.includes(old)) n += 1; else { l.off[r] = from[old] - n * CELL; r -= 1 } }
          break
        }
        case 'send': throwBall(e.id, e.n, FLOOR + 1.2); if (e.counter) { word('反擊 +1', mid(e.id), -1.6, 16, HUE[e.id]); fx.ring(gaugeX(e.id), wy(TOP + BH - 40), 1.6, HUE[e.id]) } break
        case 'cancel': duel.play(e.id, 'parry'); fx.sparks(gaugeX(e.id), wy(TOP + BH - 30), 10 + e.n * 4, 'white', { speed: 8 }); fx.text(`抵銷 ${e.n}`, gaugeX(e.id), wy(TOP + BH - 70), { size: 12, top: '#ffffff', bottom: '#c0d0ff' }); break
        case 'rise':
          for (let i = 0; i < ROWS; i += 1) l.off[i] += e.n * CELL
          kick(e.id, 0, -60 - e.n * 14)
          duel.play(e.id, e.n >= 4 ? 'heavyHurt' : 'hurt')
          fx.star(...duel.at(e.id), 0.6 + e.n * 0.12, HUE[1 - e.id])
          stage.shake(0.12 + e.n * 0.03)
          for (let k = 0; k < COLS; k += 1) fx.puff(cx(e.id, k), wy(TOP + BH) + 0.1, 0.16, 'dust', { vy: 1.4 })
          fx.text(`+${e.n}`, mid(e.id), wy(TOP + BH - 50), { size: 20, top: '#ffb0a0', bottom: '#ff4a4a' })
          break
        case 'gaugeFull': word(`${LABEL[e.skill]} 就緒`, mid(e.id), 1.2, 15, SKILL_RAMP[e.skill]); fx.ring(wx(e.id ? BX[1] + BW + 35 : BX[0] - 35), wy(TOP + 249), 1.2, SKILL_RAMP[e.skill]); break
        case 'skill': duel.play(e.id, 'cast'); fx.star(mid(e.id), 0, 1.6, SKILL_RAMP[e.skill], { n: 14, life: 0.3 }); fx.ring(mid(e.id), 0, 2.4, SKILL_RAMP[e.skill], { thick: 5 }); break
        case 'quake':
          for (const r of e.rows) for (let k = 0; k < COLS; k += 1) { fx.dot({ x: cx(e.id, k), y: cy(e.id, r), vx: fx.R(-7, 7), vy: fx.R(3, 12), g: 24, size: fx.R(4, 9) | 0, life: fx.R(0.4, 0.8), glow: 0, ramp: cellRamp(s.board[r][k]) }) }
          fx.crack(mid(e.id), wy(TOP + BH - 20), 4, 'fire', 0.7)
          kick(e.id, 0, 170)
          stage.shake(0.5)
          break
        case 'bounce': duel.play(e.id, 'smash'); word('打回去！', mid(e.id), 0.2, 20, HUE[e.id]); fx.ring(mid(e.id), 0, 2.2, HUE[e.id], { thick: 6 }); break
        case 'chip': word(`再 ${e.need} 行！`, mid(e.id), 0.2, 16, HUE[e.id]); fx.sparks(mid(e.id), 0, 16, HUE[e.id], { speed: 9 }); break
        case 'quest': fx.ring(...questAt, SOLO ? 1.2 : 2, 'gold', { thick: 5 }); fx.sparks(...questAt, 20, 'gold', { speed: 8 }); break
        case 'questWin': duel.play(e.id, 'smash'); word('搶到！', mid(e.id), 1, 24, 'gold', { life: 1 }); fx.star(...questAt, SOLO ? 1.2 : 1.8, HUE[e.id], { n: 16, life: 0.3 }); fx.ring(mid(e.id), 0.6, 2.6, 'gold', { thick: 6 }); fx.sparks(...questAt, 40, 'gold', { speed: 13, life: 0.5 }); stage.shake(0.2); break
        case 'clash': duel.play(e.id, 'smash'); word('抵銷！', 0, 0.6, 22, 'white'); fx.star(0, 0, 2.4, 'gold', { n: 18, life: 0.35 }); fx.ring(0, 0, 3, 'white', { thick: 6 }); fx.sparks(0, 0, 50, 'gold', { speed: 16 }); stage.shake(0.35); break
        case 'skillHit': duel.play(e.id, 'heavyHurt'); word(LABEL[e.skill], mid(e.id), 0.4, 24, SKILL_RAMP[e.skill]); fx.ring(mid(e.id), 0, 2.8, SKILL_RAMP[e.skill], { thick: 6 }); fx.sparks(mid(e.id), 0, 30, SKILL_RAMP[e.skill], { speed: 12 }); kick(e.id, e.id ? 150 : -150, 0); break
        case 'ko':
          for (let r = HIDDEN; r < ROWS; r += 1) for (let c = 0; c < COLS; c += 1) {
            const t = s.board[r][c]
            if (t && (r + c) % 2) fx.dot({ x: cx(e.id, c), y: cy(e.id, r), vx: fx.R(-8, 8), vy: fx.R(2, 14), g: 26, size: fx.R(4, 10) | 0, life: fx.R(0.7, 1.3), glow: 0, ramp: cellRamp(t) })
          }
          fx.star(mid(e.id), 0.5, 3.2, 'fire', { n: 18, life: 0.4 })
          fx.ring(mid(e.id), 0.5, 5, 'fire', { thick: 9, life: 0.6 })
          stage.flash(0.4); stage.shake(0.9); stage.split(3)
          break
        default:
      }
    },
    frame(sim, dt, alpha, real) {
      clock += dt
      duel.update(sim, dt, clock)
      const { x } = front
      x.clearRect(0, 0, W, H)
      sim.sides.forEach((s, i) => (small(i) ? drawMini(x, s) : drawSide(x, s, looks[i], sim, dt)))
      drawQuest(x, sim.quest)
      flyShots(x, sim, dt)
      flyBalls(dt)
      front.tex.needsUpdate = true
      fx.update(dt)
      if (SOLO) stage.look(0, wy(TOP + BH / 2 - 5), BH + 28, 60)
      else stage.look(0, 0, max(VIEW, 640 / (api.aspect || 1.78)), 60)
      stage.render(dt, real)
    },
    dispose() { front.tex.dispose(); stage.dispose() }
  }
  return api
}
