// 手繪風自然景物：葉叢、草緣、土石、雲、樹、蘑菇屋。所有函式畫在傳入的 Canvas context 上。
import { cel, mixHex, rgba, stroke } from './paint'

export function createNature(seed = 7) {
  let s = seed
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  const R = (a, b) => a + rnd() * (b - a)
  const pick = (a) => a[Math.floor(rnd() * a.length)]

  // 葉叢：由暗到亮一層層疊上葉片，受光在左上
  const GREEN = ['#1f6b4a', '#2f8f4e', '#4fb354', '#86d05a', '#c9ee7a']
  function foliage(x, blobs, { tones = GREEN, leaf = 12, line = '#174a3c', density = 1 } = {}) {
    x.fillStyle = line
    for (const [cx, cy, r] of blobs) {
      for (let i = 0; i < r * 0.5; i += 1) {
        const a = R(0, 6.283)
        leafAt(x, cx + Math.cos(a) * r * 0.98, cy + Math.sin(a) * r * 0.9, leaf * 1.2, a)
      }
    }
    tones.forEach((tone, k) => {
      const u = k / (tones.length - 1)
      for (const [cx, cy, r] of blobs) {
        const rr = r * (1 - u * 0.62)
        x.fillStyle = tone
        if (!k) { x.beginPath(); x.arc(cx, cy, r * 0.96, 0, 7); x.fill() }
        const n = Math.round(((rr * rr) / (leaf * leaf)) * (k ? 1.9 : 1.2) * density)
        for (let i = 0; i < n; i += 1) {
          const a = R(0, 6.283)
          const d = Math.sqrt(rnd()) * rr
          leafAt(x, cx - r * 0.3 * u + Math.cos(a) * d, cy - r * 0.36 * u + Math.sin(a) * d * 0.88, leaf * R(0.7, 1.15) * (1 - u * 0.25), 0.9 + (Math.cos(a) * d) / r + R(-0.7, 0.7))
        }
      }
    })
  }
  function leafAt(x, px, py, r, a) {
    x.save()
    x.translate(px, py)
    x.rotate(a)
    x.beginPath()
    x.moveTo(-r, 0)
    x.quadraticCurveTo(0, -r * 0.8, r, 0)
    x.quadraticCurveTo(0, r * 0.8, -r, 0)
    x.fill()
    x.restore()
  }

  // 草葉：一撮往上長的葉片
  function tuft(x, px, py, h, tones = ['#2f8f4e', '#58bd52', '#a5e05f'], n = 7) {
    for (let k = 0; k < tones.length; k += 1) {
      x.fillStyle = tones[k]
      for (let i = 0; i < n; i += 1) {
        const u = (i + 0.5) / n - 0.5 + R(-0.06, 0.06)
        const hh = h * (1 - Math.abs(u) * 0.8) * (1 - k * 0.2) * R(0.75, 1.1)
        const bx = px + u * h * 0.7
        const tx = bx + u * h * 0.9
        x.beginPath()
        x.moveTo(bx - h * 0.07, py)
        x.quadraticCurveTo(bx - h * 0.03 + (tx - bx) * 0.3, py - hh * 0.6, tx, py - hh)
        x.quadraticCurveTo(bx + h * 0.06 + (tx - bx) * 0.4, py - hh * 0.4, bx + h * 0.07, py)
        x.fill()
      }
    }
  }
  function flower(x, px, py, r, color, stem = 0) {
    if (stem) stroke(x, `M ${px} ${py} q ${R(-4, 4)} ${stem / 2} 0 ${stem}`, '#3a9a4c', r * 0.32)
    for (let k = 0; k < 2; k += 1) {
      x.fillStyle = k ? color : mixHex(color, '#5a2050', 0.45)
      for (let i = 0; i < 5; i += 1) {
        const a = i * 1.257 - 1.57
        x.beginPath()
        x.arc(px + Math.cos(a) * r * 0.62, py + Math.sin(a) * r * 0.62, r * (k ? 0.42 : 0.56), 0, 7)
        x.fill()
      }
    }
    x.fillStyle = '#ffd94f'
    x.beginPath()
    x.arc(px, py, r * 0.36, 0, 7)
    x.fill()
  }

  // 浮島：深色土壤、鑲嵌石塊與藤蔓，上緣是層層草葉
  function island(x, half, depth, { flowers = 8 } = {}) {
    const w = half
    const n = Math.max(6, Math.round(half / 55))
    // 底部輪廓：越靠中央越深的岩塊
    const pts = [[-w, 14]]
    for (let i = 0; i <= n; i += 1) {
      const u = (i / n) * 2 - 1
      pts.push([u * w * 0.95, 26 + depth * (1 - Math.abs(u) ** 1.7) * R(0.72, 1) + R(0, 16)])
    }
    pts.push([w, 14])
    let d = `M ${-w} 0 `
    pts.forEach(([a, b], i) => {
      const [c, e] = pts[i + 1] ?? [w, 0]
      d += `Q ${a} ${b} ${(a + c) / 2} ${(b + e) / 2 + R(-4, 10)} `
    })
    d += `L ${w} 0 Z`
    const soil = ['#c98a4e', '#a8683a', '#7a4632', '#543040']
    cel(x, d, { fill: soil, y: [0, depth + 30], line: '#3e2130', lw: 5, inner: () => {
      // 筆觸
      for (let i = 0; i < half * 0.5; i += 1) {
        const px = R(-w, w)
        const py = R(20, depth)
        x.fillStyle = pick(['rgba(255,205,130,.16)', 'rgba(70,25,40,.16)', 'rgba(255,170,90,.12)'])
        x.beginPath()
        x.ellipse(px, py, R(10, 38), R(4, 11), R(-0.4, 0.4), 0, 7)
        x.fill()
      }
      // 石塊
      for (let i = 0; i < half / 26; i += 1) {
        const px = R(-w * 0.92, w * 0.92)
        const py = 46 + (depth - 40) * (1 - Math.abs(px / w) ** 1.7) * R(0.05, 0.9)
        const r = R(9, 25)
        const c = pick(['#e0b27a', '#b98a72', '#d49a62', '#9c7a80'])
        cel(x, `M ${px - r} ${py + r * 0.3} Q ${px - r * 0.9} ${py - r * 0.7} ${px - r * 0.1} ${py - r * 0.75} Q ${px + r} ${py - r * 0.6} ${px + r} ${py + r * 0.2} Q ${px + r * 0.6} ${py + r * 0.75} ${px - r * 0.1} ${py + r * 0.65} Q ${px - r * 0.8} ${py + r * 0.7} ${px - r} ${py + r * 0.3} Z`, { fill: [mixHex(c, '#fff2d0', 0.4), c, mixHex(c, '#4a2438', 0.45)], y: [py - r, py + r], line: 'rgba(62,28,40,.75)', lw: 2 })
      }
      // 草皮投影
      const g = x.createLinearGradient(0, 0, 0, 72)
      g.addColorStop(0, 'rgba(50,20,40,.75)')
      g.addColorStop(1, 'rgba(50,20,40,0)')
      x.fillStyle = g
      x.fillRect(-w - 10, 0, w * 2 + 20, 72)
    } })
    // 垂下的藤
    for (let i = 0; i < half / 150; i += 1) {
      const px = R(-w * 0.85, w * 0.85)
      const len = R(50, 110)
      stroke(x, `M ${px} 20 q ${R(-14, 14)} ${len * 0.5} ${R(-8, 8)} ${len}`, '#2c7a48', 3.5)
      for (let k = 0; k < len; k += 13) { x.fillStyle = pick(['#58bd52', '#3fa050', '#a5e05f']); leafAt(x, px + (k % 2 ? 7 : -7), 24 + k, 8, k % 2 ? 0.6 : 2.5) }
    }
    // 草緣：下垂葉片三層，最上面是受光草面
    const drape = (tone, len, step, jitter) => {
      x.fillStyle = tone
      for (let px = -w - 6; px < w + 6; px += step) {
        const l = len * R(0.55, 1.2)
        const bw = step * R(1, 1.7)
        x.beginPath()
        x.moveTo(px - bw, 2)
        x.quadraticCurveTo(px - bw * 0.7, l * 0.75, px + R(-jitter, jitter), l)
        x.quadraticCurveTo(px + bw * 0.9, l * 0.6, px + bw, 2)
        x.fill()
      }
    }
    drape('#1d5a40', 50, 13, 6)
    drape('#2f9150', 42, 12, 6)
    drape('#59c056', 31, 11, 5)
    drape('#9be25c', 18, 10, 4)
    cel(x, `M ${-w - 8} 6 Q ${-w - 12} -9 ${-w + 12} -9 L ${w - 12} -9 Q ${w + 12} -9 ${w + 8} 6 Q 0 12 ${-w - 8} 6 Z`, { fill: ['#e2ff9a', '#9fe35e', '#6cca57'], y: [-10, 9] })
    for (let px = -w; px < w; px += R(20, 44)) tuft(x, px, 0, R(13, 24), ['#3fa050', '#74cf57', '#cdf47e'], 5)
    for (let i = 0; i < flowers; i += 1) flower(x, R(-w * 0.94, w * 0.94), R(-17, -10), R(6, 9), pick(['#ffffff', '#ff9dbd', '#ffd25a', '#b9a0ff']), 12)
  }

  function cloud(x, w, h, tones = ['#a9d3f5', '#d3ebff', '#ffffff']) {
    const puffs = []
    for (let i = 0; i < 9; i += 1) {
      const u = i / 8 - 0.5
      puffs.push([u * w * 0.62, -(0.25 - u * u) * h * 1.5 * R(0.7, 1), (0.36 - Math.abs(u) * 0.3) * h * R(0.95, 1.2)])
    }
    tones.forEach((c, k) => {
      for (const [px, py, r] of puffs) {
        const g = x.createRadialGradient(px - r * 0.15 * k, py - r * 0.24 * k, r * 0.2, px - r * 0.15 * k, py - r * 0.24 * k, r * (1 - k * 0.15))
        g.addColorStop(0, c)
        g.addColorStop(0.78, c)
        g.addColorStop(1, rgba(c, 0))
        x.fillStyle = g
        x.beginPath()
        x.arc(px - r * 0.15 * k, py - r * 0.24 * k, r, 0, 7)
        x.fill()
      }
    })
    x.save()
    x.globalCompositeOperation = 'destination-out'
    const g = x.createLinearGradient(0, h * 0.02, 0, h * 0.34)
    g.addColorStop(0, 'rgba(0,0,0,0)')
    g.addColorStop(1, 'rgba(0,0,0,1)')
    x.fillStyle = g
    x.fillRect(-w, 0, w * 2, h)
    x.restore()
  }

  function tree(x, px, py, h, { tones, line } = {}) {
    const t = h * 0.085
    cel(x, `M ${px - t * 2} ${py + 4} Q ${px - t} ${py - h * 0.1} ${px - t * 0.8} ${py - h * 0.5} L ${px - t * 2.6} ${py - h * 0.68} L ${px - t * 1.8} ${py - h * 0.73} L ${px} ${py - h * 0.6} L ${px + t * 2.4} ${py - h * 0.76} L ${px + t * 2.9} ${py - h * 0.7} L ${px + t * 0.9} ${py - h * 0.48} Q ${px + t} ${py - h * 0.1} ${px + t * 2.2} ${py + 4} Q ${px} ${py + 10} ${px - t * 2} ${py + 4} Z`, { fill: ['#6e4136', '#a56b45', '#8a5238'], y: [py - h * 0.7, py], line: '#442330', lw: 4, inner: () => {
      for (let i = 0; i < 14; i += 1) stroke(x, `M ${px + R(-t * 1.6, t * 1.6)} ${py - R(0, h * 0.6)} q ${R(-5, 5)} ${h * 0.05} 0 ${h * 0.12}`, pick(['rgba(60,25,35,.35)', 'rgba(255,200,130,.35)']), R(2, 5))
    } })
    const r = h * 0.25
    foliage(x, [[px, py - h * 0.86, r * 1.15], [px - r * 1.15, py - h * 0.68, r * 0.88], [px + r * 1.2, py - h * 0.7, r * 0.92], [px - r * 0.2, py - h * 0.62, r * 0.8]], { tones, line, leaf: h * 0.026 })
  }

  function mushroomHouse(x, px, py, k, cap = '#ff7a5c') {
    x.save()
    x.translate(px, py)
    x.scale(k, k)
    cel(x, 'M -62 0 Q -74 -60 -50 -112 L 52 -112 Q 74 -60 62 0 Q 0 12 -62 0 Z', { fill: ['#e9cfa0', '#fff3d6', '#f2d9ae'], y: [-112, 0], line: '#5e3438', lw: 5, dark: [['M -80 0 L -80 -120 L 80 -120 L 80 -84 Q 0 -62 -36 -84 Q -44 -40 -34 10 Z', 'rgba(170,100,80,.35)']] })
    cel(x, 'M -20 4 L -20 -44 Q 0 -72 22 -44 L 22 4 Z', { fill: ['#b06a3c', '#7d4430'], y: [-60, 0], line: '#472429', lw: 4 })
    stroke(x, 'M 1 -56 L 1 2 M -20 -26 L 22 -26', '#5d3227', 3)
    x.fillStyle = '#ffd95a'
    x.beginPath(); x.arc(14, -16, 4, 0, 7); x.fill()
    for (const wx of [-42, 45]) {
      cel(x, `M ${wx - 12} -62 a 12 13 0 1 0 24 0 a 12 13 0 1 0 -24 0 Z`, { fill: ['#fff3a0', '#ffc14a'], y: [-76, -48], line: '#6b3b30', lw: 4 })
      stroke(x, `M ${wx} -74 L ${wx} -50 M ${wx - 11} -62 L ${wx + 11} -62`, '#6b3b30', 3)
    }
    cel(x, 'M -124 -98 C -128 -190 -66 -236 2 -236 C 74 -236 130 -186 126 -98 Q 96 -78 60 -88 Q 26 -74 -4 -86 Q -40 -74 -66 -88 Q -98 -78 -124 -98 Z', { fill: [mixHex(cap, '#fff0b0', 0.45), cap, mixHex(cap, '#6a1040', 0.42)], y: [-236, -84], line: mixHex(cap, '#30102c', 0.75), lw: 5.5, inner: () => {
      for (const [cx, cy, r] of [[-62, -168, 25], [6, -204, 21], [70, -164, 28], [2, -130, 19], [-104, -118, 15], [112, -112, 14]]) {
        x.fillStyle = rgba(mixHex(cap, '#50103c', 0.5), 0.4)
        x.beginPath(); x.ellipse(cx + 3, cy + 4, r, r * 0.84, 0, 0, 7); x.fill()
        x.fillStyle = '#fff6df'
        x.beginPath(); x.ellipse(cx, cy, r, r * 0.84, 0, 0, 7); x.fill()
      }
      x.fillStyle = 'rgba(255,255,255,.28)'
      x.beginPath(); x.ellipse(-44, -206, 46, 14, -0.45, 0, 7); x.fill()
    } })
    x.restore()
  }
  function mushroom(x, px, py, k, cap) {
    x.save()
    x.translate(px, py)
    x.scale(k, k)
    cel(x, 'M -11 2 Q -7 -20 -10 -34 L 11 -34 Q 8 -20 13 2 Q 0 7 -11 2 Z', { fill: ['#f0d6b8', '#fff6e4'], y: [-34, 2], line: '#6b3f42', lw: 3 })
    cel(x, 'M -36 -28 C -36 -62 -16 -72 1 -72 C 22 -72 38 -58 37 -28 Q 0 -16 -36 -28 Z', { fill: [mixHex(cap, '#fff0b0', 0.5), cap, mixHex(cap, '#6a1040', 0.35)], y: [-72, -22], line: mixHex(cap, '#30102c', 0.72), lw: 3.5, light: [['M -20 -48 a 8 7 0 1 0 16 0 a 8 7 0 1 0 -16 0 Z M 6 -58 a 6 5 0 1 0 12 0 a 6 5 0 1 0 -12 0 Z M 14 -38 a 7 6 0 1 0 14 0 a 7 6 0 1 0 -14 0 Z', '#fff8e4']] })
    x.restore()
  }
  function fence(x, x0, x1, py) {
    for (const h of [-46, -24]) cel(x, `M ${x0} ${py + h} L ${x1} ${py + h + 3} L ${x1} ${py + h + 12} L ${x0} ${py + h + 9} Z`, { fill: ['#d99a5c', '#a3663c'], y: [py + h, py + h + 12], line: '#4e2a2c', lw: 3 })
    for (let px = x0; px <= x1; px += 42) cel(x, `M ${px - 8} ${py + 3} L ${px - 7} ${py - 58} L ${px} ${py - 68} L ${px + 8} ${py - 58} L ${px + 8} ${py + 3} Z`, { fill: ['#f0b674', '#b8743f'], y: [py - 68, py], line: '#4e2a2c', lw: 3 })
  }
  return { rnd, R, pick, foliage, leafAt, tuft, flower, island, cloud, tree, mushroomHouse, mushroom, fence }
}
