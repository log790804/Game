// 手繪風技能特效：發光粒子、劍光、衝擊閃光、落雷、魔法陣與跳動的傷害數字。全部使用物件池。
import { cel, mixHex as mix, rgba, stroke } from './paint'

const MAX = 700
const CELL = { glow: 0, flare: 1, smoke: 2, petal: 3, shard: 4, star: 5, drop: 6, leaf: 7 }
export const FONT = '"Baloo 2","Arial Rounded MT Bold","Noto Sans TC","Microsoft JhengHei","PingFang TC",sans-serif'
const R = (a, b) => a + Math.random() * (b - a)
const out = (u) => 1 - (1 - u) ** 3

export function createFx(paint, scene) {
  const { THREE, blend } = paint

  // ---- 粒子：單一 InstancedMesh，圖集的 R 通道染色、G 通道是白色核心 ----
  const atlas = paint.texture(512, 256, (x) => {
    const at = (i, draw) => { x.save(); x.translate(64 + (i % 4) * 128, 64 + (i >> 2) * 128); x.beginPath(); x.rect(-63, -63, 126, 126); x.clip(); draw(); x.restore() }
    const radial = (stops, r = 60) => { const g = x.createRadialGradient(0, 0, 0, 0, 0, r); stops.forEach(([a, c]) => g.addColorStop(a, c)); x.fillStyle = g; x.fillRect(-64, -64, 128, 128) }
    at(0, () => radial([[0, 'rgba(255,255,0,1)'], [0.2, 'rgba(255,150,0,.9)'], [0.5, 'rgba(255,0,0,.35)'], [1, 'rgba(255,0,0,0)']]))
    at(1, () => {
      radial([[0, 'rgba(255,60,0,.7)'], [0.6, 'rgba(255,0,0,.12)'], [1, 'rgba(255,0,0,0)']])
      for (const [k, c] of [[1, 'rgb(255,60,0)'], [0.62, 'rgb(255,255,0)']]) { x.fillStyle = c; x.fill(new Path2D(`M 0 ${-60 * k} Q ${6 * k} ${-6 * k} ${60 * k} 0 Q ${6 * k} ${6 * k} 0 ${60 * k} Q ${-6 * k} ${6 * k} ${-60 * k} 0 Q ${-6 * k} ${-6 * k} 0 ${-60 * k} Z`)) }
    })
    at(2, () => {
      for (const [dx, dy, r, c] of [[0, 4, 44, 'rgb(205,0,0)'], [-22, 10, 28, 'rgb(205,0,0)'], [24, 12, 27, 'rgb(205,0,0)'], [-6, -8, 34, 'rgb(255,40,0)'], [-24, 2, 19, 'rgb(255,60,0)'], [16, 0, 20, 'rgb(255,50,0)'], [-10, -16, 18, 'rgb(255,170,0)']]) { x.fillStyle = c; x.beginPath(); x.arc(dx, dy, r, 0, 7); x.fill() }
    })
    at(3, () => { cel(x, 'M -46 0 C -30 -40 22 -44 48 -14 Q 36 -4 48 12 C 22 40 -30 36 -46 0 Z', { fill: 'rgb(255,60,0)', line: 'rgb(150,0,0)', lw: 3 }); stroke(x, 'M -36 0 Q 0 -8 32 -2', 'rgb(255,200,0)', 6) })
    at(4, () => cel(x, 'M 0 -58 L 18 -8 L 0 58 L -18 -8 Z', { fill: 'rgb(255,60,0)', line: 'rgb(170,0,0)', lw: 3, light: [['M 0 -52 L -14 -8 L 0 40 Z', 'rgb(255,230,0)']] }))
    at(5, () => {
      let d = ''
      for (let i = 0; i < 10; i += 1) { const a = (i * Math.PI) / 5 - Math.PI / 2; const r = i % 2 ? 24 : 52; d += `${i ? 'L' : 'M'} ${Math.cos(a) * r} ${Math.sin(a) * r} ` }
      cel(x, `${d}Z`, { fill: 'rgb(255,70,0)', line: 'rgb(140,0,0)', lw: 5, light: [['M -30 -30 Q 0 -50 20 -20 Q -6 -20 -20 6 Z', 'rgb(255,220,0)']] })
    })
    at(6, () => cel(x, 'M 0 -54 Q 34 0 28 24 Q 18 48 0 48 Q -18 48 -28 24 Q -34 0 0 -54 Z', { fill: 'rgb(255,40,0)', line: 'rgb(150,0,0)', lw: 3, light: [['M -8 -20 Q -22 10 -14 26 Q -4 14 -8 -20 Z', 'rgb(255,240,0)']] }))
    at(7, () => { cel(x, 'M -52 0 Q 0 -42 52 0 Q 0 42 -52 0 Z', { fill: 'rgb(255,40,0)', line: 'rgb(140,0,0)', lw: 3 }); stroke(x, 'M -46 0 L 44 0', 'rgb(170,0,0)', 3) })
  }, { ox: 0, oy: 0, res: 1 })
  atlas.premultiplyAlpha = false
  atlas.generateMipmaps = false
  atlas.minFilter = THREE.LinearFilter
  function pool(order) {
    const geo = new THREE.InstancedBufferGeometry()
    const q = new THREE.PlaneGeometry(2, 2)
    geo.index = q.index
    geo.setAttribute('position', q.attributes.position)
    geo.setAttribute('uv', q.attributes.uv)
    const A = {}
    for (const [k, n] of [['iPos', 3], ['iShape', 4], ['iColor', 4], ['iMode', 2]]) {
      A[k] = new THREE.InstancedBufferAttribute(new Float32Array(MAX * n), n)
      A[k].setUsage(THREE.DynamicDrawUsage)
      geo.setAttribute(k, A[k])
    }
    geo.instanceCount = 0
    const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      ...blend, uniforms: { map: { value: atlas } },
      vertexShader: `attribute vec3 iPos; attribute vec4 iShape, iColor; attribute vec2 iMode; varying vec2 v; varying vec4 c; varying float add;
        void main(){ float s = sin(iShape.z), k = cos(iShape.z); vec2 p = position.xy*iShape.xy; p = vec2(p.x*k-p.y*s, p.x*s+p.y*k);
        v = (vec2(mod(iMode.x,4.), 1.-floor(iMode.x/4.)) + uv)*vec2(.25,.5); c = iColor; add = iMode.y;
        gl_Position = projectionMatrix*modelViewMatrix*vec4(iPos+vec3(p,0.),1.); }`,
      fragmentShader: `uniform sampler2D map; varying vec2 v; varying vec4 c; varying float add;
        void main(){ vec4 t = texture2D(map, v); float a = t.a*c.a; gl_FragColor = vec4(mix(c.rgb*t.r, vec3(1.), t.g)*a, a*(1.-add)); }`
    }))
    mesh.frustumCulled = false
    mesh.renderOrder = order
    scene.add(mesh)
    const list = []
    const col = new THREE.Color()
    return {
      add(cell, o) {
        if (list.length >= MAX) list.shift()
        const p = { x: 0, y: 0, z: 0, vx: 0, vy: 0, g: 0, drag: 0, size: 0.2, asp: 1, grow: 0, spin: 0, a: R(0, 6), life: 0.4, add: 0, sway: 0, alpha: 1, cell: CELL[cell], ...o }
        p.max = p.life
        col.setStyle(o.color ?? '#ffffff', THREE.LinearSRGBColorSpace)
        p.r = col.r; p.gr = col.g; p.b = col.b
        list.push(p)
      },
      update(dt) {
        let n = 0
        for (const p of list) {
          p.life -= dt
          if (p.life <= 0) continue
          const k = Math.exp(-p.drag * dt)
          p.vx = p.vx * k + (p.sway ? Math.sin(p.life * 7 + p.max * 20) * p.sway * dt : 0)
          p.vy = p.vy * k - p.g * dt
          p.x += p.vx * dt
          p.y += p.vy * dt
          p.a += p.spin * dt
          const u = p.life / p.max
          const s = p.size * (1 + p.grow * (1 - u)) * Math.min(1, u * 3) * Math.min(1, 0.4 + (1 - u) * 6)
          A.iPos.setXYZ(n, p.x, p.y, p.z)
          A.iShape.setXYZW(n, s * p.asp, s, p.aim ? Math.atan2(p.vy, p.vx) : p.a, 0)
          A.iColor.setXYZW(n, p.r, p.gr, p.b, p.alpha * Math.min(1, u * 2.2))
          A.iMode.setXY(n, p.cell, p.add)
          list[n] = p
          n += 1
        }
        list.length = n
        geo.instanceCount = n
        for (const k in A) A[k].needsUpdate = true
      }
    }
  }
  const back = pool(90)
  const front = pool(210)

  // ---- 一次性圖形 ----
  const shots = []
  function shotPool(n, make) {
    const items = Array.from({ length: n }, () => {
      const o = make()
      o.visible = false
      scene.add(o)
      const it = { o, t: 0, life: 0, fn: null }
      shots.push(it)
      return it
    })
    let i = 0
    return (life, setup, fn) => {
      const it = items[i]
      i = (i + 1) % n
      Object.assign(it, { t: 0, life, fn })
      it.o.visible = true
      setup(it.o)
      fn(it.o, 0)
      return it
    }
  }
  const U = (o) => o.material.uniforms
  const tint = (o, c) => U(o).tint.value.setStyle(c, THREE.LinearSRGBColorSpace)
  const alpha = (o, a) => { U(o).opacity.value = a }

  const ringTex = paint.texture(256, 256, (x) => {
    const g = x.createRadialGradient(0, 0, 70, 0, 0, 126)
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.55, 'rgba(255,255,255,.28)'); g.addColorStop(0.82, '#fff'); g.addColorStop(0.9, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)')
    x.fillStyle = g
    x.fillRect(-128, -128, 256, 256)
  }, { res: 1 })
  const ringShot = shotPool(18, () => paint.sprite(ringTex, { unit: 126, order: 205, add: 0.75 }))
  const glowTex = paint.texture(256, 256, (x) => {
    const g = x.createRadialGradient(0, 0, 0, 0, 0, 126)
    g.addColorStop(0, '#fff'); g.addColorStop(0.3, 'rgba(255,255,255,.6)'); g.addColorStop(1, 'rgba(255,255,255,0)')
    x.fillStyle = g
    x.fillRect(-128, -128, 256, 256)
  }, { res: 1 })
  const glowShot = shotPool(16, () => paint.sprite(glowTex, { unit: 126, order: 92, add: 1 }))

  // 打擊閃光：不規則星芒，外橘內白
  const spike = (x, n, r0, r1, seed) => {
    let d = ''
    let s = seed
    const rr = () => ((s = (s * 16807) % 2147483647) / 2147483647)
    for (let i = 0; i < n * 2; i += 1) {
      const a = (i / n) * Math.PI
      const r = i % 2 ? r1 * (0.8 + rr() * 0.4) : r0 * (0.55 + rr() * 0.5)
      d += `${i ? 'L' : 'M'} ${Math.cos(a) * r} ${Math.sin(a) * r} `
    }
    return `${d}Z`
  }
  const flashTex = [0, 1, 2].map((i) => paint.texture(300, 300, (x) => {
    const g = x.createRadialGradient(0, 0, 10, 0, 0, 148)
    g.addColorStop(0, 'rgba(255,190,60,.95)'); g.addColorStop(0.5, 'rgba(255,120,30,.4)'); g.addColorStop(1, 'rgba(255,90,20,0)')
    x.fillStyle = g
    x.fillRect(-150, -150, 300, 300)
    for (const [k, c] of [[1, '#ff7a1c'], [0.82, '#ffd23e'], [0.56, '#fffbe2']]) { x.fillStyle = c; x.fill(new Path2D(spike(x, 11, 146 * k, 46 * k, 31 + i * 77))) }
  }, { res: 1 }))
  let flashI = 0
  const flash = shotPool(10, () => paint.sprite(flashTex[flashI++ % 3], { unit: 146, order: 206, add: 0.25 }))

  // 劍光：前緣銳利、尾端拖出筆刷紋的新月
  const slashCache = {}
  const slashTex = (color) => (slashCache[color] ??= paint.texture(420, 420, (x) => {
    const A0 = -1.9
    const A1 = 1.25
    for (let i = 0; i < 46; i += 1) {
      const k = i / 46
      const r = 200 - k * 92 + Math.sin(i * 5.3) * 1.6
      const w = 1 - k
      const from = A0 + k * 0.75 + (Math.sin(i * 12.9) * 0.5 + 0.5) * 0.35
      const g = x.createConicGradient(A0, 0, 0)
      const m = (A1 - A0) / 6.283
      const tone = k < 0.1 ? '#ffffff' : k < 0.3 ? rgba(color, 1) : color
      const hex = tone.startsWith('#') ? tone : color
      g.addColorStop(0, rgba(hex, 0)); g.addColorStop(m * 0.6, rgba(hex, 0.12 + w * 0.2)); g.addColorStop(m * 0.97, rgba(hex, 0.25 + w * 0.6)); g.addColorStop(m, rgba(hex, 0)); g.addColorStop(1, rgba(hex, 0))
      x.strokeStyle = g
      x.lineWidth = 6.5
      x.beginPath()
      x.arc(0, 0, r, from, A1 - k * 0.55)
      x.stroke()
    }
    const g = x.createConicGradient(A0, 0, 0)
    const m = (A1 - A0) / 6.283
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(m * 0.8, 'rgba(255,255,255,.95)'); g.addColorStop(m, '#fff'); g.addColorStop(Math.min(1, m + 0.01), 'rgba(255,255,255,0)')
    x.strokeStyle = g
    x.lineWidth = 9
    x.beginPath(); x.arc(0, 0, 198, A0, A1); x.stroke()
  }, { res: 1 }))
  const blank = paint.texture(4, 4, () => {})
  blank.userData = { w: 420, h: 420, ox: 210, oy: 210 }
  const slashShot = shotPool(10, () => paint.sprite(blank, { unit: 200, order: 204, add: 0.55 }))

  const streakTex = paint.texture(256, 32, (x) => {
    const g = x.createLinearGradient(-128, 0, 128, 0)
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.7, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)')
    x.fillStyle = g
    x.fill(new Path2D('M -128 0 Q 60 -15 128 0 Q 60 15 -128 0 Z'))
  }, { ox: 0, res: 1 })
  streakTex.userData.ox = 0
  const streak = shotPool(34, () => paint.sprite(streakTex, { unit: 256, order: 207, add: 0.5 }))

  const boltTex = paint.texture(256, 110, (x) => {
    const d = 'M 0 0 L 48 -26 L 62 8 L 112 -30 L 128 14 L 176 -18 L 192 12 L 254 0'
    x.shadowColor = '#5cc2ff'; x.shadowBlur = 16
    stroke(x, d, 'rgba(110,200,255,.9)', 11); stroke(x, d, '#fff', 5)
    stroke(x, 'M 62 8 L 84 34 L 104 26 M 176 -18 L 196 -42 L 214 -36', 'rgba(200,240,255,.9)', 3)
  }, { ox: 0, res: 1 })
  const boltShot = shotPool(12, () => paint.sprite(boltTex, { unit: 256, order: 208, add: 0.6 }))

  const crackTex = paint.texture(320, 90, (x) => {
    for (const d of ['M 0 0 L -44 10 L -80 2 L -140 18', 'M 0 0 L 50 12 L 88 0 L 146 14', 'M -10 0 L -30 26 L -60 30', 'M 12 2 L 34 28 L 70 34', 'M 0 0 L 4 22 L -6 38']) { stroke(x, d, 'rgba(60,25,40,.85)', 7); stroke(x, d, 'rgba(255,230,150,.9)', 2 ) }
  }, { oy: 20, res: 1 })
  const crackShot = shotPool(6, () => paint.sprite(crackTex, { unit: 150, order: 62 }))

  // 魔法陣：必殺技與重生
  const circleTex = paint.texture(512, 512, (x) => {
    x.shadowColor = '#fff'; x.shadowBlur = 10
    x.strokeStyle = '#fff'
    for (const [r, w] of [[246, 6], [228, 2.5], [176, 4], [96, 3]]) { x.lineWidth = w; x.beginPath(); x.arc(0, 0, r, 0, 7); x.stroke() }
    for (const o of [0, Math.PI / 6]) for (let i = 0; i < 3; i += 1) {
      const p = (k) => [Math.cos(o + (i + k) * 2.0944) * 228, Math.sin(o + (i + k) * 2.0944) * 228]
      const [a, b] = [p(0), p(1)]
      stroke(x, `M ${a[0]} ${a[1]} L ${b[0]} ${b[1]}`, 'rgba(255,255,255,.8)', 3)
    }
    x.fillStyle = '#fff'
    for (let i = 0; i < 24; i += 1) {
      x.save(); x.rotate((i * Math.PI) / 12); x.translate(202, 0)
      x.fill(new Path2D(i % 3 === 0 ? 'M -11 0 L 0 -15 L 11 0 L 0 15 Z' : i % 3 === 1 ? 'M -9 -9 h 5 v 18 h -5 Z M 3 -9 h 5 v 7 h -5 Z M 3 3 h 5 v 6 h -5 Z' : 'M -6 -6 h 12 v 4 h -4 v 9 h -4 v -9 h -4 Z'))
      x.restore()
    }
  }, { res: 1 })
  const circleShot = shotPool(4, () => paint.sprite(circleTex, { unit: 256, order: 88, add: 0.8 }))

  const pillarTex = paint.texture(256, 64, (x) => {
    const g = x.createLinearGradient(0, -32, 0, 32)
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.35, 'rgba(255,255,255,.65)'); g.addColorStop(0.5, '#fff'); g.addColorStop(0.65, 'rgba(255,255,255,.65)'); g.addColorStop(1, 'rgba(255,255,255,0)')
    x.fillStyle = g
    x.fillRect(0, -32, 256, 64)
    x.globalCompositeOperation = 'destination-in'
    const h = x.createLinearGradient(0, 0, 256, 0)
    h.addColorStop(0, '#fff'); h.addColorStop(0.5, 'rgba(255,255,255,.8)'); h.addColorStop(1, 'rgba(255,255,255,0)')
    x.fillStyle = h
    x.fillRect(0, -32, 256, 64)
  }, { ox: 0, res: 1 })
  const pillar = shotPool(6, () => {
    const g = new THREE.Group()
    for (const k of [1, 0.45]) { const m = paint.sprite(pillarTex, { unit: 256, order: 209, add: 0.8 }); m.scale.y = k; g.add(m) }
    return g
  })

  // ---- 擬聲字與傷害數字 ----
  function lettering(x, text, px, py, size, top, bottom, line) {
    x.font = `900 ${size}px ${FONT}`
    x.textAlign = 'center'
    x.textBaseline = 'middle'
    x.lineWidth = size * 0.3
    x.strokeStyle = line
    x.strokeText(text, px, py + size * 0.03)
    x.lineWidth = size * 0.15
    x.strokeStyle = '#fff'
    x.strokeText(text, px, py)
    const g = x.createLinearGradient(0, py - size * 0.42, 0, py + size * 0.42)
    g.addColorStop(0, top); g.addColorStop(1, bottom)
    x.fillStyle = g
    x.fillText(text, px, py)
  }
  const words = {}
  const label = shotPool(8, () => {
    const m = paint.sprite(blank, { unit: 256, order: 220 })
    m.geometry = new THREE.PlaneGeometry(2, 1)
    return m
  })
  const numbers = shotPool(22, () => {
    const t = paint.texture(320, 128, () => {}, { ox: 0, oy: 0, res: 1 })
    t.generateMipmaps = false
    t.minFilter = THREE.LinearFilter
    const m = paint.sprite(t, { unit: 128, order: 222 })
    m.geometry = new THREE.PlaneGeometry(2.5, 1)
    m.userData.tex = t
    return m
  })
  const NUM = { p1: ['#ffb0cc', '#ff2f78', '#7a1240'], p2: ['#a6e4ff', '#1f6ff5', '#12306f'], crit: ['#fff36a', '#ff3a1e', '#6b1210'], none: ['#fff', '#ffb43a', '#6b3410'] }

  const api = {
    CELL,
    front, back,
    glow(x, y, size, color, life = 0.3) {
      glowShot(life, (o) => { o.position.set(x, y, 0); tint(o, color) }, (o, u) => { o.scale.setScalar(size * (0.6 + 0.5 * out(u))); alpha(o, (1 - u) ** 1.5) })
    },
    ring(x, y, size, color, life = 0.3, flat = false) {
      ringShot(life, (o) => { o.position.set(x, y, 0); tint(o, color) }, (o, u) => {
        const s = 0.2 + size * out(u)
        o.scale.set(s, flat ? s * 0.2 : s, 1)
        alpha(o, (1 - u) ** 1.3)
      })
    },
    circle(x, y, size, color, life = 1.1, flat = false) {
      circleShot(life, (o) => { o.position.set(x, y, 0); tint(o, color) }, (o, u) => {
        const s = size * out(Math.min(1, u * 4))
        o.rotation.set(flat ? -1.25 : 0, 0, u * 3)
        o.scale.setScalar(s)
        alpha(o, Math.min(1, (1 - u) * 3))
      })
    },
    burst(x, y, size, color) {
      flash(0.2, (o) => { o.position.set(x, y, 0); o.rotation.z = R(0, 6) }, (o, u) => {
        o.scale.setScalar(size * (u < 0.2 ? 0.5 + u * 3 : 1.1 - (u - 0.2) ** 2 * 0.9))
        alpha(o, u > 0.45 ? 1 - (u - 0.45) / 0.55 : 1)
      })
      api.glow(x, y, size * 2.1, color ?? '#ffb040', 0.28)
    },
    word(text, color, x, y, size = 2) {
      const key = text + color
      words[key] ??= paint.texture(512, 256, (c) => {
        c.font = `900 150px ${FONT}`
        lettering(c, text, 256, 132, Math.min(150, (150 * 420) / c.measureText(text).width), mix(color, '#ffffff', 0.3), mix(color, '#d01c2c', 0.3), '#3a1838')
      }, { ox: 0, oy: 0, res: 1 })
      label(0.7, (o) => { U(o).map.value = words[key]; o.rotation.z = R(-0.18, 0.18); o.position.set(x, y, 0) }, (o, u) => {
        o.scale.setScalar(size * (u < 0.15 ? 0.4 + u * 6 : 1.3 - Math.min(0.3, (u - 0.15) * 2.2)))
        alpha(o, u > 0.72 ? 1 - (u - 0.72) / 0.28 : 1)
      })
    },
    // 傷害數字：跳起、停頓、上飄淡出；stack 讓連段往上疊
    number(x, y, value, { by = -1, crit = false, stack = 0 } = {}) {
      const [a, b, c] = crit ? NUM.crit : NUM[['p1', 'p2'][by]] ?? NUM.none
      const text = String(value)
      numbers(crit ? 1 : 0.85, (o) => {
        const t = o.userData.tex
        const cx = t.image.getContext('2d')
        cx.clearRect(0, 0, 320, 128)
        const size = 92
        cx.font = `900 ${size}px ${FONT}`
        cx.lineJoin = 'round'
        const w = [...text].map((k) => cx.measureText(k).width * 0.9)
        let px = 160 - w.reduce((p, q) => p + q, 0) / 2
        // 每個數字稍微錯位，像手寫跳動
        ;[...text].forEach((k, i) => { lettering(cx, k, px + w[i] / 2, 64 + (i % 2 ? 5 : -5), size, a, b, c); px += w[i] })
        t.needsUpdate = true
      }, (o, u) => {
        const pop = u < 0.1 ? 0.5 + u * 9 : 1.4 - Math.min(0.4, (u - 0.1) * 3.5)
        o.scale.setScalar((crit ? 1.35 : 0.88) * pop)
        o.position.set(x, y + stack * 0.62 + out(Math.min(1, u * 5)) * 0.35 + Math.max(0, u - 0.45) * 1.7, 0)
        alpha(o, u > 0.6 ? 1 - (u - 0.6) / 0.4 : 1)
      })
    },
    // 名牌：放在角色腳下
    nameTag(text, color) {
      const w = [...text].reduce((a, c) => a + (c.charCodeAt(0) > 255 ? 27 : 15), 26)
      return paint.layer(w + 8, 44, (c) => {
        cel(c, `M ${-w / 2 + 12} -18 L ${w / 2 - 12} -18 Q ${w / 2} -18 ${w / 2} -6 L ${w / 2} 6 Q ${w / 2} 18 ${w / 2 - 12} 18 L ${-w / 2 + 12} 18 Q ${-w / 2} 18 ${-w / 2} 6 L ${-w / 2} -6 Q ${-w / 2} -18 ${-w / 2 + 12} -18 Z`, { fill: 'rgba(36,20,48,.78)' })
        c.font = `900 25px ${FONT}`
        c.textAlign = 'center'
        c.textBaseline = 'middle'
        c.fillStyle = color
        c.fillText(text, 0, 2)
      }, { order: 196, res: 2 })
    },
    lines(x, y, dir, n, len, color, spread = 0.7) {
      for (let i = 0; i < n; i += 1) {
        const a = dir + R(-spread, spread)
        const l = len * R(0.5, 1.25)
        streak(0.24, (o) => { o.rotation.z = a; tint(o, color) }, (o, u) => {
          const d = 0.25 + l * 0.9 * out(u)
          o.position.set(x + Math.cos(a) * d, y + Math.sin(a) * d, 0)
          o.scale.set(l * (1 - u * 0.75), 1.7 * (1 - u), 1)
          alpha(o, 1)
        })
      }
    },
    slash(x, y, { size = 1.5, dir = 1, from = 1.2, to = -0.5, squash = 0.8, color = '#ff86ac', life = 0.2, follow } = {}) {
      slashShot(life, (o) => { U(o).map.value = slashTex(color) }, (o, u) => {
        const e = out(Math.min(1, u * 1.9))
        o.position.set(follow ? follow.x : x, follow ? follow.y + y : y, 0)
        const s = size * (0.86 + 0.22 * e)
        o.scale.set(s * dir, s * squash, 1)
        o.rotation.z = dir * (from + (to - from) * e)
        alpha(o, u < 0.45 ? 1 : 1 - (u - 0.45) / 0.55)
      })
    },
    crack(x, y, size) {
      crackShot(1.5, (o) => { o.position.set(x, y, 0) }, (o, u) => { o.scale.setScalar(size * Math.min(1, 0.5 + u * 12)); alpha(o, Math.min(1, (1 - u) * 2.5)) })
    },
    bolt(x, y, angle, len, color = '#ffffff') {
      boltShot(0.16, (o) => { o.position.set(x, y, 0); o.rotation.z = angle; tint(o, color) }, (o, u) => {
        o.scale.set(len, len * R(0.6, 1.2) * (Math.random() < 0.5 ? -1 : 1), 1)
        alpha(o, 1 - u * 0.7)
      })
    },
    sweat(x, y, dir, n) {
      for (let i = 0; i < n; i += 1) front.add('drop', { x, y: y + R(0, 0.5), vx: dir * R(1, 6), vy: R(3, 8), g: 24, drag: 0.6, size: R(0.09, 0.15), life: R(0.35, 0.6), color: '#9be0ff', a: R(-0.6, 0.6) })
    },
    petals(x, y, n, colors, speed = 7, cell = 'petal') {
      for (let i = 0; i < n; i += 1) {
        const a = R(0, 6.28)
        front.add(cell, { x, y, vx: Math.cos(a) * R(1, speed), vy: Math.sin(a) * R(1, speed) + 1.5, g: 3, drag: 2, sway: 12, size: R(0.1, 0.2), spin: R(-6, 6), life: R(0.6, 1.4), color: colors[i % colors.length] })
      }
    },
    steam(x, y) { front.add('smoke', { x: x + R(-0.25, 0.25), y, vx: R(-0.4, 0.4), vy: R(1.4, 2.4), drag: 1, size: R(0.12, 0.2), grow: 1, life: 0.6, color: '#ffffff', alpha: 0.7 }) },
    dust(x, y, n, power = 1, color = '#f4e2c4') {
      for (let i = 0; i < n; i += 1) {
        const s = i % 2 ? 1 : -1
        back.add('smoke', { x: x + s * R(0, 0.3), y: y + 0.12, vx: s * R(1, 4.2) * power, vy: R(0.4, 1.8) * power, drag: 5, size: R(0.15, 0.3) * (0.7 + power * 0.4), grow: 0.7, life: R(0.25, 0.5), color, alpha: 0.9, a: R(-0.4, 0.4), spin: R(-1, 1) })
      }
    },
    trail(x, y, size, color) {
      back.add('glow', { x: x + R(-0.12, 0.12), y: y + R(-0.2, 0.2), vy: R(-0.2, 0.8), size: size * 1.5, grow: 0.4, life: 0.36, color, add: 0.35, alpha: 0.75 })
      if (Math.random() < 0.35) back.add('flare', { x: x + R(-0.4, 0.4), y: y + R(-0.5, 0.5), vy: R(0, 1), size: size * 0.8, life: 0.45, color, add: 0.8, a: 0 })
    },
    glint(x, y, color) { front.add('flare', { x: x + R(-0.7, 0.7), y: y + R(-0.6, 0.7), vy: R(0.5, 1.6), size: R(0.16, 0.34), life: 0.45, a: 0, color, add: 0.8 }) },
    gather(x, y, color, lv) {
      const a = R(0, 6.28)
      const d = R(0.9, 1.7)
      front.add('glow', { x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, vx: -Math.cos(a) * d * 4.4, vy: -Math.sin(a) * d * 4.4, size: 0.14 + lv * 0.16, asp: 2.2, aim: true, life: 0.23, color, add: 0.8 })
    },
    hit(x, y, k, angle, color) {
      api.burst(x, y, 0.55 + k * 1.05, color)
      api.lines(x, y, angle, 4 + Math.round(k * 9), 1.3 + k * 3, '#fff6cf')
      const n = 5 + Math.round(k * 18)
      for (let i = 0; i < n; i += 1) {
        const a = angle + R(-0.9, 0.9)
        const s = R(4, 13) * (0.5 + k)
        const c = i % 3
        front.add(c ? 'shard' : 'star', { x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 14, drag: 2.4, size: R(0.09, 0.19) * (1 + k * 0.5), spin: R(-14, 14), life: R(0.3, 0.65), color: ['#ffd23e', '#ffe99a', color][c], add: c ? 0.5 : 0 })
      }
      if (k > 0.3) api.ring(x, y, 1 + k * 1.5, '#ffe9a0', 0.24)
    },
    boom(x, y) {
      api.burst(x, y, 2.6, '#ff8a2c')
      api.ring(x, y, 4.2, '#fff3c0', 0.4)
      api.ring(x, y, 3, '#ff9a3c', 0.55)
      for (let i = 0; i < 40; i += 1) {
        const a = R(0, 6.28)
        const s = R(1, 11)
        const hot = s < 6
        front.add(hot ? 'glow' : 'smoke', { x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s + 1.5, drag: 4.2, size: R(0.35, 0.85), grow: 0.6, life: R(0.35, 1), color: hot ? ['#ffd24a', '#ff8a3c', '#ff5b2a'][i % 3] : '#8a7086', add: hot ? 0.7 : 0, alpha: hot ? 1 : 0.8, a: R(-0.5, 0.5) })
      }
      for (let i = 0; i < 18; i += 1) {
        const a = R(0, 6.28)
        front.add('star', { x, y, vx: Math.cos(a) * R(8, 17), vy: Math.sin(a) * R(8, 17), g: 20, drag: 1.5, size: R(0.14, 0.26), spin: 12, life: R(0.4, 0.9), color: '#ffd24a' })
      }
    },
    ko(x, y, color, light) {
      const a = Math.atan2(3 - y, -x)
      pillar(0.85, (o) => { o.position.set(x, y, 0); o.rotation.z = a; tint(o.children[0], color); tint(o.children[1], '#ffffff') }, (o, u) => {
        o.scale.set(26 * out(Math.min(1, u * 3)), (u < 0.15 ? u / 0.15 : 1 - (u - 0.15) / 0.85) * 22, 1)
        o.children.forEach((m) => alpha(m, 1))
      })
      api.ring(x, y, 8, light, 0.6)
      api.ring(x, y, 5, '#fff6d8', 0.42)
      for (let i = 0; i < 70; i += 1) {
        const b = a + R(-0.75, 0.75)
        const s = R(6, 30)
        front.add(['star', 'shard', 'flare', 'petal'][i % 4], { x, y, vx: Math.cos(b) * s, vy: Math.sin(b) * s, g: 9, drag: 2, size: R(0.18, 0.42), spin: R(-10, 10), life: R(0.6, 1.4), color: [color, light, '#ffd24a', '#fffbe8'][(i >> 2) % 4], add: i % 4 === 2 ? 0.7 : 0 })
      }
    },
    confetti() {
      for (let i = 0; i < 4; i += 1) front.add(['petal', 'star', 'leaf'][i % 3], { x: R(-9, 9), y: 11, vx: R(-1, 1), vy: -1, g: 2, drag: 0.6, sway: 10, size: R(0.13, 0.24), spin: R(-5, 5), life: 3.4, color: ['#ff86ac', '#ffd24a', '#8fdc5a', '#6cc4ff'][Math.floor(R(0, 4))] })
    },
    update(dt) {
      back.update(dt)
      front.update(dt)
      for (const s of shots) {
        if (!s.o.visible) continue
        s.t += dt
        if (s.t >= s.life) s.o.visible = false
        else s.fn(s.o, s.t / s.life)
      }
    }
  }
  return api
}
