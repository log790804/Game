// 粒子、擬聲字與跳動分數。所有移動都用實際秒數計算，更新率不同結果也一樣。
import { INK, star, drawHelmet, drawCrown } from './art.js'

const TAU = Math.PI * 2
const FONT = '"Noto Sans TC", "Microsoft JhengHei", "PingFang TC", system-ui, sans-serif'
const R = (a, b) => a + Math.random() * (b - a)
const out = (t) => 1 - (1 - t) ** 3

export function createFx(calm) {
  let list = []
  const add = (kind, x, y, o = {}) => {
    if (list.length > 700) list.shift()
    list.push({ kind, x, y, vx: 0, vy: 0, g: 0, drag: 0, rot: 0, spin: 0, size: 10, life: 0.6, t: 0, delay: 0, color: '#fff', ...o })
  }
  function spray(kind, x, y, n, { v = [200, 500], a = [0, TAU], ...o }) {
    for (let i = 0; i < n; i += 1) {
      const ang = R(...a)
      const sp = R(...v)
      const p = {}
      for (const k in o) p[k] = Array.isArray(o[k]) ? (typeof o[k][0] === 'string' ? o[k][Math.floor(Math.random() * o[k].length)] : R(...o[k])) : o[k]
      add(kind, x, y, { vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, ...p })
    }
  }
  const UP = [-Math.PI * 0.95, -Math.PI * 0.05]

  const api = {
    add,
    spray,
    ring: (x, y, size, color, life = 0.35, width = 14) => add('ring', x, y, { size, color, life, width }),
    text: (text, x, y, o = {}) => add('text', x, y, { text, size: 48, life: 0.85, fill: ['#fff', '#ffe066'], vy: -90, drag: 2.5, ...o }),
    impact(x, y, k, power, colors) {
      add('burst', x, y, { size: 74 * k * power, color: '#fff', edge: colors[0], life: 0.16, rot: R(0, 1) })
      api.ring(x, y, 95 * k * power, colors[0], 0.3)
      spray('streak', x, y, Math.round(8 * power), { v: [520, 980], life: [0.14, 0.24], size: [5, 9], color: colors, drag: 5 })
      spray('star', x, y, Math.round(5 * power), { a: UP, v: [260, 560], g: 1100, life: [0.45, 0.8], size: [10, 18], color: colors, spin: [-9, 9] })
      spray('dot', x, y + 30 * k, Math.round(7 * power), { a: UP, v: [160, 430], g: 1500, life: [0.35, 0.6], size: [5, 11], color: ['#a9683f', '#dc9f6c', '#6fc25a'] })
      spray('puff', x, y + 34 * k, 5, { a: UP, v: [60, 190], drag: 3, life: [0.3, 0.5], size: [18, 32], color: '#f6e2c2' })
    },
    explode(x, y) {
      add('burst', x, y, { size: 260, color: '#fffbe0', edge: '#ff8a2e', life: 0.24, rot: R(0, 1) })
      api.ring(x, y, 330, '#ffcf4a', 0.5, 34)
      api.ring(x, y, 230, '#fff', 0.35, 22)
      add('scorch', x, y + 20, { size: 150, life: 2.6 })
      spray('fire', x, y, 24, { v: [80, 520], drag: 4, life: [0.35, 0.75], size: [38, 92], color: ['#ffef8a', '#ffb02e', '#ff6a3c'] })
      spray('puff', x, y - 20, 16, { a: UP, v: [80, 380], drag: 2.4, life: [0.8, 1.5], size: [46, 96], color: ['#6b5a78', '#8d7b98', '#514561'], delay: [0, 0.12] })
      spray('streak', x, y, 22, { v: [800, 1700], drag: 4, life: [0.2, 0.42], size: [8, 15], color: ['#fff2a0', '#ff9a3c'] })
      spray('dot', x, y, 18, { a: UP, v: [350, 900], g: 1700, life: [0.7, 1.1], size: [7, 15], color: ['#a9683f', '#6b4336', '#514561'] })
    },
    coins(x, y, n) { spray('coin', x, y, n, { a: [-2.5, -0.65], v: [420, 760], g: 1500, life: [0.7, 1], size: [13, 19], spin: [8, 16] }) },
    confetti(x, y, n) { spray('paper', x, y, n, { a: UP, v: [300, 1100], g: 620, drag: 1.4, life: [1.4, 2.6], size: [9, 16], spin: [-10, 10], color: ['#ff5f93', '#3f9dff', '#ffd24a', '#7be08c', '#c7a0ff'] }) },
    clear() { list = [] },
    update(dt) {
      for (const p of list) {
        if (p.delay > 0) { p.delay -= dt; continue }
        p.t += dt
        const k = Math.exp(-p.drag * dt)
        p.vx *= k
        p.vy = p.vy * k + p.g * dt
        p.x += p.vx * dt
        p.y += p.vy * dt
        p.rot += p.spin * dt
      }
      list = list.filter((p) => p.t < p.life)
    },
    draw(c, layer) {
      for (const p of list) {
        if (p.delay > 0 || (p.kind === 'text') !== (layer === 'text')) continue
        const k = p.t / p.life
        c.save()
        c.translate(p.x, p.y)
        draw(c, p, k)
        c.restore()
      }
    }
  }

  function draw(c, p, k) {
    switch (p.kind) {
      case 'burst':
        c.globalAlpha = calm ? 0.5 : 1 - k * k
        star(c, 0, 0, p.size * (0.7 + out(k) * 0.6), p.edge, 0, p.rot, 11, 0.52)
        star(c, 0, 0, p.size * (0.5 + out(k) * 0.4), p.color, 0, p.rot, 11, 0.5)
        break
      case 'ring':
        c.beginPath(); c.ellipse(0, 0, p.size * out(k), p.size * 0.72 * out(k), 0, 0, TAU)
        c.globalAlpha = 1 - k; c.lineWidth = p.width * (1 - k) + 1; c.strokeStyle = p.color; c.stroke()
        break
      case 'streak': {
        const a = Math.atan2(p.vy, p.vx)
        const len = Math.hypot(p.vx, p.vy) * 0.07
        c.rotate(a); c.fillStyle = p.color
        c.beginPath(); c.moveTo(len * 0.4, 0); c.lineTo(0, p.size * (1 - k) * 0.6); c.lineTo(-len, 0); c.lineTo(0, -p.size * (1 - k) * 0.6); c.fill()
        break
      }
      case 'star': star(c, 0, 0, p.size * (k > 0.7 ? (1 - k) / 0.3 : 1), p.color, 3.5, p.rot); break
      case 'dot': c.fillStyle = p.color; c.beginPath(); c.arc(0, 0, p.size * (1 - k * 0.7), 0, TAU); c.fill(); break
      case 'puff': c.globalAlpha = (1 - k) * 0.85; c.fillStyle = p.color; c.beginPath(); c.arc(0, 0, p.size * (0.5 + out(k) * 0.6), 0, TAU); c.fill(); break
      case 'fire': c.globalAlpha = 1 - k * k; c.fillStyle = k > 0.6 ? '#8d3b46' : p.color; c.beginPath(); c.arc(0, 0, p.size * (0.4 + out(k) * 0.6) * (1 - k * 0.5), 0, TAU); c.fill(); break
      case 'scorch': c.globalAlpha = Math.min(1, (1 - k) * 2) * 0.42; c.fillStyle = '#3a2430'; c.beginPath(); c.ellipse(0, 0, p.size, p.size * 0.46, 0, 0, TAU); c.fill(); break
      case 'coin':
        c.scale(Math.abs(Math.cos(p.rot)) * 0.9 + 0.1, 1)
        c.beginPath(); c.arc(0, 0, p.size, 0, TAU); c.fillStyle = '#ffce3a'; c.fill(); c.lineWidth = 4; c.strokeStyle = INK; c.stroke()
        c.beginPath(); c.arc(0, 0, p.size * 0.55, 0, TAU); c.fillStyle = '#fff0a0'; c.fill()
        break
      case 'paper': c.rotate(p.rot); c.scale(1, Math.cos(p.t * 9 + p.size)); c.globalAlpha = Math.min(1, (1 - k) * 3); c.fillStyle = p.color; c.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66); break
      case 'flame': {
        const s = p.size * (1 - k * 0.8)
        c.globalAlpha = 0.85 * (1 - k)
        for (const [q, col] of [[1, p.color], [0.55, '#fff3b0']]) {
          c.fillStyle = col
          c.beginPath(); c.moveTo(0, -s * 1.9 * q); c.quadraticCurveTo(s * q, -s * 0.2, s * 0.7 * q, s * 0.4 * q); c.quadraticCurveTo(0, s * 1.1 * q, -s * 0.7 * q, s * 0.4 * q); c.quadraticCurveTo(-s * q, -s * 0.2, 0, -s * 1.9 * q); c.fill()
        }
        break
      }
      case 'helmet': drawHelmet(c, 0, 0, p.rot); break
      case 'crown': drawCrown(c, 0, 0, p.size, p.rot); break
      case 'text': {
        const pop = p.t < 0.09 ? 0.4 + (p.t / 0.09) * 1 : p.t < 0.17 ? 1.4 - ((p.t - 0.09) / 0.08) * 0.4 : 1
        c.globalAlpha = Math.min(1, (1 - k) * 3.2)
        c.rotate(p.tilt ?? 0)
        c.scale(pop, pop)
        label(c, p.text, p.size, p.fill, p.edge)
        break
      }
      default:
    }
  }
  return api
}

export function label(c, text, size, fill, edge = INK) {
  c.font = `italic 900 ${size}px ${FONT}`
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.lineJoin = 'round'
  c.lineWidth = size * 0.32
  c.strokeStyle = edge
  c.strokeText(text, 0, size * 0.04)
  const g = c.createLinearGradient(0, -size * 0.5, 0, size * 0.45)
  g.addColorStop(0.3, fill[0]); g.addColorStop(0.72, fill[1])
  c.fillStyle = g
  c.fillText(text, 0, 0)
}
