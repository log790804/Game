// 暫代特效：塵土、火花、衝擊環、文字、掉落的樓層。
// id 為玩家編號時畫在該玩家的半邊，-1 則畫在整個畫面上層。
const INK = '#1a1026'
const R = (a, b) => a + Math.random() * (b - a)

export function createEffects({ calm = false } = {}) {
  let list = []
  const add = (o) => { if (list.length < 700) list.push({ t: 0, life: 0.5, ...o }) }
  const many = (n) => Math.ceil(n * (calm ? 0.4 : 1))
  const ease = (u) => 1 - (1 - u) ** 3

  const draw = {
    dot(c, o, u) {
      const s = Math.max(2, Math.round(o.size * (1 - u * u)))
      c.fillStyle = u < 0.2 ? '#ffffff' : o.color
      c.fillRect(Math.round(o.x - s / 2), Math.round(o.y - s / 2), s, s)
    },
    ring(c, o, u) {
      c.globalAlpha = 1 - u
      c.strokeStyle = o.color
      c.lineWidth = 16 * (1 - u) + 1
      c.beginPath()
      c.ellipse(o.x, o.y, o.r * ease(u), o.r * ease(u) * 0.7, 0, 0, 7)
      c.stroke()
    },
    text(c, o, u) {
      const pop = u < 0.12 ? 1.7 - (u / 0.12) * 0.7 : 1
      c.globalAlpha = u > 0.7 ? (1 - u) / 0.3 : 1
      c.save()
      c.translate(o.x, o.y - ease(u) * 26)
      c.scale(pop, pop)
      c.font = `900 ${o.size}px "Arial Black","Noto Sans TC","Microsoft JhengHei",sans-serif`
      c.textAlign = 'center'
      c.lineJoin = 'round'
      c.lineWidth = o.size * 0.26
      c.strokeStyle = INK
      c.strokeText(o.str, 0, 0)
      c.fillStyle = o.color
      c.fillText(o.str, 0, 0)
      c.restore()
    },
    block(c, o, u, art) {
      // 以樓層中心旋轉
      const half = o.u * 32
      c.save()
      c.translate(o.x, o.y - half)
      c.rotate(o.rot)
      art(o.kind, o.art, 0, half, o.w, o.u, { gold: o.gold })
      c.restore()
    },
    fly(c, o, u, art) {
      const k = ease(u)
      art('normal', o.art, o.x0 + (o.x1 - o.x0) * k, o.y0 + (o.y1 - o.y0) * k - Math.sin(k * Math.PI) * 120, 3.2, 1, { gold: true, rot: (1 - k) * 0.5 })
    }
  }

  return {
    clear() { list = [] },
    dust(id, x, y, dir) {
      for (let i = 0; i < many(9); i += 1) add({ kind: 'dot', id, x, y: y - R(0, 8), vx: dir * R(40, 260), vy: -R(10, 110), g: 160, drag: 4, size: R(5, 13), life: R(0.25, 0.55), color: '#c9bedd' })
    },
    sparks(id, x, y, n, color, spread) {
      for (let i = 0; i < many(n); i += 1) {
        const a = R(0, 6.283)
        const v = R(90, 460)
        add({ kind: 'dot', id, x: x + R(-spread, spread), y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, g: 700, drag: 1.6, size: R(4, 10), life: R(0.35, 0.85), color })
      }
    },
    trail(x, y, color, size) { add({ kind: 'dot', id: -1, x, y, vx: R(-20, 20), vy: R(-20, 20), g: 0, drag: 1, size, life: 0.28, color }) },
    ring(id, x, y, color, r) { add({ kind: 'ring', id, x, y, color, r, life: 0.38 }) },
    text(id, str, x, y, size, color, life = 0.85) { add({ kind: 'text', id, str, x, y, size, color, life }) },
    debris(id, { kind, ...o }) { add({ rot: 0, g: 1500, drag: 0.2, life: 1.6, ...o, kind: 'block', id, floor: kind }) },
    fly(x0, y0, x1, y1, art) { add({ kind: 'fly', id: -1, x0, y0, x1, y1, art, life: 0.42 }) },
    update(dt) {
      for (const o of list) {
        o.t += dt
        if (o.vx === undefined) continue
        const k = Math.exp(-o.drag * dt)
        o.vx *= k
        o.vy = o.vy * k + o.g * dt
        o.x += o.vx * dt
        o.y += o.vy * dt
        if (o.spin) o.rot += o.spin * dt
      }
      list = list.filter((o) => o.t < o.life)
    },
    draw(c, id, art) {
      for (const o of list) {
        if (o.id !== id) continue
        draw[o.kind](c, o.kind === 'block' ? { ...o, kind: o.floor } : o, o.t / o.life, art)
        c.globalAlpha = 1
      }
    }
  }
}
