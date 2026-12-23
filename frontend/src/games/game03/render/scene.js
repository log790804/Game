// 疊樓的暫代畫面（Canvas 2D，沿用 G03 原有圖檔）。
// 只讀取 sim 的狀態與事件，不影響規則；畫風定案後可整個換掉。
import { assetUrl } from '../../../utils/assetUrl.js'
import { KINDS, RULES } from '../sim.js'
import { createEffects } from './effects.js'

const PX = 40 // 1 公尺 = 40 像素
const VH = 630 // 畫面高度（邏輯像素）
const BEAM_Y = 122 // 吊臂在畫面上的位置，讓開上方 HUD
const MID = 56 // 中央高度表寬度
const TEAM = ['#ff5a5a', '#4aa8ff']
const INK = '#1a1026'
const { H } = RULES

export function createScene(_, canvas, { calm = false } = {}) {
  const c = canvas.getContext('2d')
  const loads = []
  const img = (name) => {
    const i = new Image()
    loads.push(new Promise((ok, bad) => { i.onload = ok; i.onerror = () => bad(new Error(`圖片載入失敗：${name}`)) }))
    i.src = assetUrl(`/assets/G03/${name}.png`)
    return i
  }
  const floors = ['a', 'b', 'c', 'd', 'e', 'f'].map((k) => img(`block-floor-${k}`))
  const glass = img('block-floor-glass')
  const neon = img('block-floor-neon')
  const city = img('bg-city-night')
  const hook = img('crane-hook')

  let W = 1120
  let scale = 1
  let time = 0
  const fx = createEffects({ calm })
  const side = () => ({ beam: null, shake: 0, squash: 0, pop: 0, throwT: 0, hot: 0 })
  let sides = [side(), side()]

  const stars = Array.from({ length: 90 }, (_n, i) => [((i * 733) % 997) / 997, ((i * 389) % 991) / 991, i % 7 === 0 ? 3 : 2])

  // 某位玩家的公尺座標換成畫面座標
  const cx = (id) => (id ? W * 0.75 + MID / 4 : W * 0.25 - MID / 4)
  const sx = (id, x) => cx(id) + x * PX
  const sy = (id, y) => BEAM_Y + ((sides[id].beam ?? 8.3) - y) * PX

  function floorArt(kind, art, x, y, w, u, { gold = false, bonus = false, rot = 0, flash = 0, red = 0 } = {}) {
    const pw = w * PX
    const one = H * PX
    c.save()
    c.translate(x, y)
    c.rotate(rot)
    for (let i = 0; i < u; i += 1) c.drawImage(bonus ? neon : kind === 'tall' ? glass : floors[art], Math.round(-pw / 2), Math.round(-(i + 1) * one), Math.round(pw), one)
    const over = (color, a) => { c.globalAlpha = a; c.fillStyle = color; c.fillRect(-pw / 2, -u * one, pw, u * one); c.globalAlpha = 1 }
    if (gold) {
      over('#ffc83a', 0.5)
      c.strokeStyle = '#fff2a8'
      c.lineWidth = 4
      c.strokeRect(-pw / 2 + 2, -u * one + 2, pw - 4, u * one - 4)
    }
    if (red > 0) over('#ff2a3a', red)
    if (flash > 0) over('#ffffff', flash)
    c.restore()
  }

  function text(str, x, y, size, color = '#fff4e0', align = 'center') {
    c.font = `900 ${size}px "Arial Black","Noto Sans TC","Microsoft JhengHei",sans-serif`
    c.textAlign = align
    c.lineJoin = 'round'
    c.lineWidth = Math.max(4, size * 0.24)
    c.strokeStyle = INK
    c.strokeText(str, x, y)
    c.fillStyle = color
    c.fillText(str, x, y)
  }

  function background(id, x0, w) {
    const lift = (sides[id].beam ?? 8.3) - 8.3
    const k = Math.max(W / 1280, VH / 720)
    const y = VH - 720 * k + lift * 7
    c.fillStyle = '#2f2a41'
    c.fillRect(x0, 0, w, VH)
    c.fillStyle = '#d8d0f0'
    for (const [a, b, s] of stars) {
      const yy = ((b * 900 + lift * 7) % 900) - 40
      if (yy < y + 30) c.fillRect(Math.round(a * W), Math.round(yy), s, s)
    }
    if (y < VH) c.drawImage(city, 0, y, 1280 * k, 720 * k)
    // 暗化背景，讓樓層跳出來
    c.fillStyle = 'rgba(24, 14, 44, 0.32)'
    c.fillRect(x0, 0, w, VH)
  }

  function ground(id) {
    const y = sy(id, 0)
    if (y > VH + 10) return
    c.fillStyle = INK
    c.fillRect(0, y, W, VH - y)
    c.fillStyle = '#4b3a66'
    c.fillRect(0, y, W, 8)
    c.fillStyle = '#8b7aa8'
    c.fillRect(sx(id, -2.7), y - 8, 5.4 * PX, 16)
    c.fillStyle = TEAM[id]
    c.fillRect(sx(id, -2.7), y - 8, 5.4 * PX, 5)
  }

  function tower(sim, p) {
    const id = p.id
    const s = sides[id]
    let y = 0
    const tug = sim.tug && sim.tug.by !== id ? sim.tug : null
    p.floors.forEach((f, i) => {
      const top = p.floors.length - 1 - i
      const x = f.x + sim.swayAt(p, y)
      let py = sy(id, y)
      if (py > -140 && py < VH + 140) {
        const red = p.danger > 0 && i >= p.joint ? 0.25 + 0.3 * Math.abs(Math.sin(time * 14)) : 0
        let px = sx(id, x)
        if (tug && top < tug.n) {
          const lead = tug.hits[tug.by] - tug.hits[id]
          py -= 12 + Math.max(0, Math.min(34, 10 + lead * 5)) + (calm ? 0 : Math.sin(time * 60) * 3)
          px += calm ? 0 : Math.sin(time * 47) * 3
        }
        // 落地的壓扁回彈，越上面越明顯
        const q = top < 4 ? s.squash * (1 - top * 0.25) : 0
        const sq = Math.sin(Math.min(1, q) * Math.PI * 2.2) * q * 0.16
        c.save()
        c.translate(px, py)
        c.scale(1 + sq, 1 - sq)
        floorArt(f.kind, f.art, 0, 0, f.w, f.u, { gold: f.gold, bonus: f.bonus, red, flash: top === 0 ? s.pop * 0.7 : 0 })
        c.restore()
      }
      y += f.u * H
    })
    if (tug) giantHook(sim, p, tug)
  }

  function giantHook(sim, p, t) {
    const x = sx(p.id, sim.topX(p))
    const y = sy(p.id, sim.topY(p)) - 40
    const color = TEAM[t.by]
    c.fillStyle = INK
    c.fillRect(x - 9, 0, 18, y - 20)
    c.fillStyle = color
    c.fillRect(x - 5, 0, 10, y - 20)
    c.strokeStyle = INK
    c.lineWidth = 26
    c.beginPath(); c.moveTo(x - 80, y + 60); c.lineTo(x - 80, y); c.lineTo(x, y - 26); c.lineTo(x + 80, y); c.lineTo(x + 80, y + 60); c.stroke()
    c.strokeStyle = color
    c.lineWidth = 15
    c.stroke()
  }

  function crane(sim, p, alpha) {
    const id = p.id
    const mix = (o) => [(o.px ?? o.x) + (o.x - (o.px ?? o.x)) * alpha, (o.py ?? o.y) + (o.y - (o.py ?? o.y)) * alpha]
    const by = sy(id, p.beam)
    const left = sx(id, -RULES.range - 1.4)
    const len = (RULES.range + 1.4) * 2 * PX
    c.fillStyle = INK
    c.fillRect(left - 3, by - 15, len + 6, 20)
    c.fillStyle = '#e0a83a'
    c.fillRect(left, by - 12, len, 5)
    c.fillRect(left, by - 3, len, 5)
    for (let i = 0; i < len; i += 24) c.fillRect(left + i, by - 12, 4, 12)
    const tx = sx(id, p.tx)
    c.fillStyle = INK
    c.fillRect(tx - 24, by - 20, 48, 26)
    c.fillStyle = TEAM[id]
    c.fillRect(tx - 20, by - 16, 40, 18)

    const [hx, hy] = mix(p.hang)
    const k = KINDS[p.kind]
    const g = Math.min(1, p.grow)
    const px = sx(id, hx)
    const py = sy(id, hy)
    const ready = sim.canDrop(p)
    const gold = !!sim.gold
    // 落點影子：完美範圍內變綠
    if (sim.phase === 'fight' && !sim.tug && ready) {
      const at = sim.predict(p)
      const top = sim.topY(p)
      const off = Math.abs(at.x - (p.floors.length ? sim.topX(p) : 0))
      const good = off <= RULES.perfect
      const gx = sx(id, at.x)
      const gy = sy(id, top)
      c.globalAlpha = good ? 0.55 : 0.24
      c.fillStyle = good ? '#7dff9a' : '#ffffff'
      c.fillRect(gx - k.w * PX / 2, gy - k.u * H * PX, k.w * PX, k.u * H * PX)
      c.globalAlpha = 1
      c.fillRect(gx - k.w * PX / 2, gy - 4, k.w * PX, 4)
    }
    const topY = py - k.u * H * PX * g
    c.strokeStyle = INK
    c.lineWidth = 7
    c.beginPath(); c.moveTo(tx, by + 6); c.lineTo(px, topY); c.stroke()
    c.strokeStyle = '#c9bedd'
    c.lineWidth = 3
    c.stroke()
    c.drawImage(hook, px - 16, topY - 40, 32, 52)
    c.save()
    c.translate(px, topY)
    c.scale(g, g)
    c.translate(0, k.u * H * PX)
    floorArt(p.kind, p.art, 0, 0, k.w, k.u, { gold, rot: -p.a * 0.22 })
    c.restore()

    if (p.fall) {
      const [fx0, fy0] = mix(p.fall)
      const f = p.fall
      const kf = KINDS[f.kind]
      c.fillStyle = 'rgba(255,255,255,0.16)'
      const trail = Math.min(120, -f.vy * 7)
      c.fillRect(sx(id, fx0) - kf.w * PX / 2 + 10, sy(id, fy0) - kf.u * H * PX - trail, kf.w * PX - 20, trail)
      floorArt(f.kind, f.art, sx(id, fx0), sy(id, fy0), kf.w, kf.u, { gold: !!sim.gold && f.gold === sim.gold })
    }
  }

  // 高樓內側的擊球錘：被鐵球攻擊時伸出來
  const inner = (id) => (id ? -1 : 1)
  function contact(sim, id) {
    const p = sim.players[id]
    return [sx(id, sim.topX(p) + inner(id) * 2.2), sy(id, Math.max(0.8, sim.topY(p) - 0.8))]
  }
  function hammer(sim, p) {
    const aimed = sim.ball?.to === p.id
    if (!aimed && p.batRest <= 0) return
    const [x, y] = contact(sim, p.id)
    const d = inner(p.id)
    const swing = p.batRest > 0 ? 1 - p.batRest / RULES.batRest : 0
    const rot = p.batRest > 0 ? -1.2 + Math.min(1, swing * 3.2) * 2.3 : -1.2
    c.save()
    c.translate(x - d * 34, y + 40)
    c.scale(d, 1)
    c.rotate(rot)
    c.fillStyle = INK
    c.fillRect(-7, -66, 14, 72)
    c.fillStyle = '#c98a4a'
    c.fillRect(-4, -64, 8, 68)
    c.fillStyle = INK
    c.fillRect(-26, -92, 52, 36)
    c.fillStyle = p.bat > 0 ? '#fff6c8' : TEAM[p.id]
    c.fillRect(-22, -88, 44, 28)
    c.restore()
  }
  function ball(sim) {
    const b = sim.ball
    if (!b) return
    const [x0, y0] = contact(sim, b.from)
    const [x1, y1] = contact(sim, b.to)
    const u = Math.min(1, b.t / b.time)
    const arc = 190 - Math.min(110, b.rally * 18)
    const x = x0 + (x1 - x0) * u
    const y = y0 + (y1 - y0) * u - Math.sin(u * Math.PI) * arc
    const r = 17 + b.power * 5
    // 收縮圈：碰到球框時揮錘
    const left = 1 - u
    c.strokeStyle = left * b.time < 0.17 ? '#7dff9a' : '#fff4e0'
    c.lineWidth = 5
    c.beginPath(); c.arc(x1, y1, r + 4 + left * 95, 0, 7); c.stroke()
    fx.trail(x, y, b.power > 1 ? '#ff7a3a' : '#ffc83a', r * 0.6)
    c.fillStyle = INK
    c.beginPath(); c.arc(x, y, r + 4, 0, 7); c.fill()
    c.fillStyle = ['#8a86a8', '#c0603a', '#ff3a3a'][b.power - 1]
    c.beginPath(); c.arc(x, y, r, 0, 7); c.fill()
    c.fillStyle = '#ffffff'
    c.fillRect(x - r * 0.5, y - r * 0.6, 8, 8)
  }

  function warnings(sim, p) {
    const id = p.id
    const x = sx(id, sim.topX(p))
    if (p.danger > 0) {
      const y = sy(id, sim.topY(p)) + 26
      const to = -Math.sign(p.ratio)
      const k = p.danger / RULES.dangerTime
      c.fillStyle = INK
      c.fillRect(x - 84, y - 4, 168, 18)
      c.fillStyle = '#ff3a4a'
      c.fillRect(x - 80, y, 160 * k, 10)
      const push = 150 + Math.abs(Math.sin(time * 9)) * 14
      text(to > 0 ? '往右補！' : '往左補！', x + to * push, y + 16, 24, '#ffd24a')
    }
    if (sim.tug) {
      const t = sim.tug
      const y = VH * 0.47
      text(t.by === id ? '狂按搶樓！' : '狂按守住！', cx(id), y, 34, '#ffd24a')
      text(String(t.hits[id]), cx(id), y + 62, 58, TEAM[id])
    }
  }

  function meter(sim) {
    const x = W / 2 - MID / 2
    c.fillStyle = INK
    c.fillRect(x, 0, MID, VH)
    const top = 116
    const bottom = VH - 20
    const max = Math.max(24, ...sim.players.map((p) => p.score + 4))
    const y = (n) => bottom - (n / max) * (bottom - top)
    c.fillStyle = '#4b3a66'
    for (let n = 0; n <= max; n += 10) c.fillRect(x + 6, Math.round(y(n)), MID - 12, 2)
    sim.players.forEach((p, i) => {
      const bx = x + 9 + i * 21
      c.fillStyle = p.danger > 0 && Math.sin(time * 20) > 0 ? '#ffffff' : TEAM[i]
      c.fillRect(bx, y(p.score), 17, bottom - y(p.score))
      c.fillStyle = 'rgba(26,16,38,0.45)'
      for (let n = 1; n < p.score; n += 1) c.fillRect(bx, Math.round(y(n)), 17, 1)
    })
    if (Math.abs(sim.wind) > 0.35) {
      const d = Math.sign(sim.wind)
      const n = Math.ceil(Math.abs(sim.wind) / 0.9)
      for (const id of [0, 1]) text(`風 ${(d > 0 ? '›' : '‹').repeat(n)}`, id ? W - 20 : 20, VH - 18, 20, '#bfe8ff', id ? 'right' : 'left')
    }
  }

  function clipSide(id, fn) {
    const x0 = id ? W / 2 + MID / 2 : 0
    const w = W / 2 - MID / 2
    c.save()
    c.beginPath(); c.rect(x0, 0, w, VH); c.clip()
    const s = sides[id]
    const k = s.shake ** 2 * 16
    if (k > 0.1) c.translate(Math.sin(time * 91) * k, Math.sin(time * 77 + 1) * k)
    fn(x0, w)
    c.restore()
  }

  const at = (e) => [sx(e.id, e.x), sy(e.id, e.y)]
  function event(e, sim) {
    const s = sides[e.id]
    const hit = (k) => { s.shake = Math.min(1, s.shake + k * (calm ? 0.25 : 1)) }
    switch (e.type) {
      case 'land': {
        const [x, y] = at(e)
        const w = e.w * PX
        s.squash = 1
        s.pop = e.grade === 'perfect' ? 1 : 0.3
        hit(e.grade === 'perfect' ? 0.42 : 0.3)
        fx.dust(e.id, x - w / 2, y, -1)
        fx.dust(e.id, x + w / 2, y, 1)
        if (e.grade === 'perfect') {
          fx.ring(e.id, x, y - 32, '#fff2a8', 130 + Math.min(5, e.combo) * 16)
          fx.sparks(e.id, x, y, 14 + Math.min(6, e.combo) * 4, '#ffd24a', w / 2)
          fx.text(e.id, e.combo > 1 ? `完美 x${e.combo}` : '完美！', x, y - 92, 32 + Math.min(5, e.combo) * 3, '#ffe27a')
        } else fx.text(e.id, e.grade === 'great' ? '不錯' : e.off > 0 ? '偏右' : '偏左', x, y - 84, 22, e.grade === 'great' ? '#bfffd0' : '#ffd0b0')
        break
      }
      case 'bonus': {
        const [x, y] = at(e)
        s.squash = 1
        fx.ring(e.id, x, y, '#7dffe0', 190)
        fx.sparks(e.id, x, y - 60, 30, '#7dffe0', 70)
        fx.text(e.id, '三連完美，加蓋一層！', x, y - 130, 26, '#7dffe0', 1.3)
        break
      }
      case 'gold': {
        const [x, y] = at(e)
        fx.sparks(e.id, x, y - 60, 46, '#ffd24a', 90)
        fx.text(e.id, '黃金樓層 +1', x, y - 160, 32, '#ffd24a', 1.4)
        hit(0.4)
        break
      }
      case 'miss': {
        const [x, y] = at(e)
        fx.debris(e.id, { x, y, w: e.w, u: e.u, kind: e.kind, art: e.art, vx: e.dir * (e.graze ? 170 : 40), vy: e.graze ? -190 : -e.vy * PX, spin: e.dir * 4 })
        fx.text(e.id, '沒疊上', x + e.dir * 40, y - 70, 26, '#ff8a8a')
        if (e.graze) { hit(0.4); fx.dust(e.id, x, y, e.dir) }
        break
      }
      case 'collapse':
        e.pieces.forEach((f, i) => {
          const x = sx(e.id, f.x)
          const y = sy(e.id, f.y)
          fx.debris(e.id, { x, y, w: f.w, u: f.u, kind: f.kind, art: f.art, gold: f.gold, vx: e.dir * (150 + i * 70), vy: -130 - i * 70, spin: e.dir * (2 + i) })
          fx.sparks(e.id, x, y - 30, 16, '#ff9a5a', 60)
        })
        hit(0.85)
        fx.text(e.id, e.why === 'tilt' ? `倒塌！-${e.n} 層` : `-${e.n} 層`, cx(e.id), VH * 0.52, 46, '#ff5a5a', 1.2)
        break
      case 'saved': fx.text(e.id, '穩住了！', cx(e.id), VH * 0.5, 30, '#bfffd0'); break
      case 'throw': fx.ring(-1, ...contact(sim, e.id), TEAM[e.id], 80); break
      case 'bat': {
        const [x, y] = contact(sim, e.id)
        fx.ring(-1, x, y, '#ffffff', e.perfect ? 170 : 110)
        fx.sparks(-1, x, y, e.perfect ? 40 : 22, '#fff2a8', 20)
        fx.text(-1, e.perfect ? '完美回擊！' : `回擊 ${e.rally}`, x, y - 70, e.perfect ? 34 : 26, '#fff2a8')
        hit(0.5)
        break
      }
      case 'ballHit': {
        const [x, y] = contact(sim, e.id)
        fx.ring(-1, x, y, '#ff7a3a', 220)
        fx.ring(-1, x, y, '#ffffff', 120)
        fx.sparks(-1, x, y, 44, '#ffb04a', 30)
        hit(1)
        break
      }
      case 'pull': s.shake = Math.max(s.shake, 0.35); break
      case 'steal': {
        const from = 1 - e.id
        const p = sim.players[e.id]
        for (let i = 0; i < e.n; i += 1) fx.fly(sx(from, 0), sy(from, e.fromY) - i * 64, sx(e.id, sim.topX(p)), sy(e.id, e.y) - i * 64, i % 6)
        fx.text(e.id, `搶到 ${e.n} 層！`, cx(e.id), VH * 0.5, 44, '#ffd24a', 1.3)
        fx.text(from, `被搶 ${e.n} 層`, cx(from), VH * 0.5, 32, '#ff8a8a', 1.3)
        s.squash = 1
        hit(0.8)
        break
      }
      case 'tugHold': fx.text(e.id, '守住了！', cx(e.id), VH * 0.5, 46, '#bfffd0', 1.3); fx.ring(e.id, sx(e.id, 0), VH * 0.6, '#bfffd0', 240); hit(0.5); break
      case 'gaugeFull': fx.text(e.id, '可以搶樓了！', cx(e.id), VH * 0.42, 26, '#ffd24a', 1.1); break
      case 'over':
        if (e.winner >= 0) for (let i = 0; i < 6; i += 1) fx.sparks(e.winner, cx(e.winner) + (i - 2.5) * 70, VH * 0.35, 26, ['#ffd24a', '#7dffe0', '#ff8ac0'][i % 3], 50)
        break
      default:
    }
  }

  function frame(sim, dt, alpha, real) {
    time += dt
    sim.players.forEach((p, i) => {
      const s = sides[i]
      if (s.beam === null) s.beam = p.beam
      s.beam += (p.beam - s.beam) * (1 - Math.exp(-real * 7))
      s.shake = Math.max(0, s.shake - real * 2.4)
      s.squash = Math.max(0, s.squash - dt * 3.2)
      s.pop = Math.max(0, s.pop - dt * 6)
    })
    fx.update(dt)
    c.setTransform(scale, 0, 0, scale, 0, 0)
    c.imageSmoothingEnabled = false
    sim.players.forEach((p, i) => clipSide(i, (x0, w) => {
      background(i, x0, w)
      ground(i)
      tower(sim, p)
      crane(sim, p, alpha)
      fx.draw(c, i, floorArt)
      warnings(sim, p)
      if (p.danger > 0) {
        c.strokeStyle = `rgba(255, 50, 70, ${0.4 + 0.4 * Math.sin(time * 14)})`
        c.lineWidth = 14
        c.strokeRect(x0, 0, w, VH)
      }
    }))
    meter(sim)
    sim.players.forEach((p) => hammer(sim, p))
    ball(sim)
    fx.draw(c, -1, floorArt)
  }

  return {
    ready: Promise.all(loads),
    event,
    frame,
    reset() { sides = [side(), side()]; fx.clear() },
    resize(w, h, ratio) {
      canvas.width = Math.round(w * ratio)
      canvas.height = Math.round(h * ratio)
      // 太窄的畫面以寬度為準，兩座高樓都要完整看到
      scale = Math.min(canvas.height / VH, canvas.width / 860)
      W = canvas.width / scale
    },
    dispose() { fx.clear() }
  }
}
