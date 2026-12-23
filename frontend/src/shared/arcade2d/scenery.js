// 共用的手繪多層背景：天空、陽光、雲、遠山城堡、蘑菇村丘陵、谷中雲海、光束與花粉。
// 給透視鏡頭用（鏡頭在 z 正向看向 z = 0），各層深度不同，鏡頭移動時自動有視差。
import { cel, mixHex, rgba, stroke } from './paint'

export function createScenery(paint, scene, n) {
  const { THREE } = paint
  const { R, pick } = n
  const tinted = []
  const put = (m, x, y, z, hue = 1) => {
    m.position.set(x, y, z)
    scene.add(m)
    tinted.push([m.material, hue])
    return m
  }

  // 天空
  put(paint.layer(64, 512, (x) => {
    const g = x.createLinearGradient(0, 0, 0, 512)
    ;[['#2f7fe4', 0], ['#5cb0f6', 0.3], ['#a5defb', 0.52], ['#e8f9ec', 0.66], ['#fff3cf', 0.76]].forEach(([c, a]) => g.addColorStop(a, c))
    x.fillStyle = g
    x.fillRect(0, 0, 64, 512)
  }, { ox: 0, oy: 0, unit: 5, order: 0, res: 1 }), 0, 0, 0).geometry = new THREE.PlaneGeometry(210, 110)
  tinted[0][0].uniforms.opacity.value = 1
  const skyMesh = scene.children[scene.children.length - 1]
  skyMesh.position.set(0, 8, -130)
  // 太陽光暈
  const glow = (c, r) => paint.layer(256, 256, (x) => {
    const g = x.createRadialGradient(0, 0, 0, 0, 0, 126)
    g.addColorStop(0, rgba(c, 1)); g.addColorStop(0.25, rgba(c, 0.45)); g.addColorStop(1, rgba(c, 0))
    x.fillStyle = g
    x.fillRect(-128, -128, 256, 256)
  }, { unit: 256 / r, order: 1, res: 1, add: 1 })
  put(glow('#fff2b8', 62), 24, 31, -125)

  // 雲
  const cloudTex = [0, 1, 2].map(() => paint.texture(520, 260, (x) => n.cloud(x, 480, 190), { oy: 190, res: 1 }))
  const clouds = []
  for (let i = 0; i < 13; i += 1) {
    const z = i < 7 ? -112 : -72
    const k = R(0.7, 1.3)
    const m = put(paint.sprite(cloudTex[i % 3], { unit: 15 / k, order: i < 7 ? 2 : 6, opacity: i < 7 ? 0.85 : 0.95 }), 0, i < 7 ? R(6, 30) : R(4, 20), z)
    clouds.push({ m, x: (i * 41) % 150, v: R(0.35, 0.8) * (i < 7 ? 1 : 1.5) })
  }

  // 遠山與水晶城堡
  put(paint.layer(2000, 760, (x) => {
    const ridge = (base, amp, tones, seedStep) => {
      let d = `M -1000 400 L -1000 ${base}`
      for (let px = -1000; px <= 1000; px += seedStep) d += ` Q ${px + seedStep * 0.3} ${base - amp * R(0.4, 1.1)} ${px + seedStep * 0.5} ${base - amp * R(0.5, 1)} T ${px + seedStep} ${base - amp * R(0, 0.35)}`
      cel(x, `${d} L 1000 400 Z`, { fill: tones, y: [base - amp, base + 210] })
    }
    ridge(-40, 260, ['#8fc0ee', '#a9d8f0', '#c9ecea'], 330)
    // 山頂雪光
    ridge(30, 190, ['#79b9d8', '#8ed0cf', '#b4e6c6'], 250)
    // 城堡
    x.save()
    x.translate(215, 52)
    x.scale(0.72, 0.72)
    const tower = (px, w, h, roof) => {
      cel(x, `M ${px - w} 60 L ${px - w} ${-h} L ${px + w} ${-h} L ${px + w} 60 Z`, { fill: ['#f7f3ff', '#c7cfee'], y: [-h, 60], line: '#6f86bd', lw: 2.5, dark: [[`M ${px + w * 0.2} 60 L ${px + w * 0.2} ${-h} L ${px + w} ${-h} L ${px + w} 60 Z`, 'rgba(120,140,205,.4)']] })
      cel(x, `M ${px - w * 1.4} ${-h} L ${px} ${-h - w * 3.4} L ${px + w * 1.4} ${-h} Z`, { fill: [mixHex(roof, '#ffffff', 0.35), roof], y: [-h - w * 3, -h], line: '#5e6aa8', lw: 2.5 })
      x.fillStyle = '#ffe79a'
      x.fillRect(px - 4, -h + 18, 8, 13)
      stroke(x, `M ${px} ${-h - w * 3.4} l 0 -18`, '#5e6aa8', 2.5)
      x.fillStyle = '#ff8fa5'
      x.fill(new Path2D(`M ${px} ${-h - w * 3.4 - 18} l 20 6 l -20 7 Z`))
    }
    tower(-62, 20, 70, '#7f9bea'); tower(62, 20, 82, '#7f9bea'); tower(-28, 24, 118, '#8fa8f0'); tower(30, 22, 100, '#8fa8f0'); tower(2, 27, 168, '#ff9db5')
    cel(x, 'M -90 260 L -90 10 L 90 10 L 90 260 Z', { fill: ['#f7f3ff', '#c3cdec'], y: [10, 70], line: '#6f86bd', lw: 2.5 })
    x.restore()
    ridge(110, 120, ['#7cc7a8', '#8fd6a0', '#c0eeb0'], 200)
  }, { unit: 14, order: 4, res: 1 }), 0, 3, -100)

  // 蘑菇村丘陵
  const village = put(paint.layer(2200, 900, (x) => {
    const hill = (cx, top, w, tones) => cel(x, `M ${cx - w} 460 Q ${cx - w * 0.55} ${top} ${cx} ${top} Q ${cx + w * 0.55} ${top} ${cx + w} 460 Z`, { fill: tones, y: [top, 460], inner: () => {
      for (let i = 0; i < 90; i += 1) { x.fillStyle = pick(['rgba(230,255,150,.22)', 'rgba(40,130,90,.16)']); x.beginPath(); x.ellipse(cx + R(-w, w), top + R(10, 380), R(20, 70), R(4, 10), R(-0.2, 0.2), 0, 7); x.fill() }
    } })
    hill(-760, 20, 620, ['#a6e27c', '#6cc472', '#4aa878'])
    hill(820, -10, 660, ['#a6e27c', '#6cc472', '#4aa878'])
    hill(40, 90, 760, ['#bdec84', '#7ccc70', '#53b078'])
    const far = ['#3b9468', '#55b06c', '#7cc970', '#aee07a']
    for (const [px, py, h] of [[-1010, 60, 210], [-560, 48, 170], [-330, 120, 140], [330, 118, 150], [610, 30, 190], [1040, 26, 230]]) n.tree(x, px, py, h, { tones: far, line: '#2f7f64' })
    n.mushroomHouse(x, -790, 44, 0.8, '#ff7a5c')
    n.mushroomHouse(x, 860, 12, 0.92, '#ff9a3c')
    n.mushroomHouse(x, 480, 92, 0.5, '#a98bf5')
    n.mushroomHouse(x, -200, 112, 0.44, '#4fb7e8')
    // 往山谷淡出成霧
    const g = x.createLinearGradient(0, 150, 0, 440)
    g.addColorStop(0, 'rgba(205,245,235,0)'); g.addColorStop(1, 'rgba(205,245,235,1)')
    x.globalCompositeOperation = 'source-atop'
    x.fillStyle = g
    x.fillRect(-1100, 150, 2200, 320)
  }, { unit: 24, order: 8, res: 1 }), 0, -2.5, -55)
  village.material.uniforms.flash.value.set(0.8, 0.95, 0.93, 0.24)
  const mist = put(paint.layer(16, 16, (x) => { x.fillStyle = '#cdf5eb'; x.fillRect(-8, -8, 16, 16) }, { unit: 1, order: 9, res: 1 }), 0, -29.5, -56)
  mist.scale.set(14, 1.6, 1)

  // 谷中雲海
  for (let i = 0; i < 9; i += 1) {
    const m = put(paint.sprite(cloudTex[i % 3], { unit: 26, order: 9, opacity: 0.92 }), 0, -13 + R(-1.5, 1.5), -34)
    clouds.push({ m, x: i * 17, v: 0.7 })
  }

  // 光束與漂浮的花粉
  const rays = [0, 1, 2].map((i) => {
    const m = paint.layer(220, 1000, (x) => {
      const g = x.createLinearGradient(0, -500, 0, 480)
      g.addColorStop(0, 'rgba(255,246,190,.55)'); g.addColorStop(1, 'rgba(255,246,190,0)')
      x.fillStyle = g
      x.filter = 'blur(10px)'
      x.fill(new Path2D('M -30 -500 L 40 -500 L 90 480 L -90 480 Z'))
    }, { unit: 38, order: 30, res: 0.5, add: 1, opacity: 0.4 })
    m.position.set(4 + i * 6, 9, -8)
    m.rotation.z = -0.5
    scene.add(m)
    return m
  })
  const mote = paint.texture(32, 32, (x) => { const g = x.createRadialGradient(0, 0, 0, 0, 0, 15); g.addColorStop(0, '#fffbd0'); g.addColorStop(0.3, 'rgba(255,246,170,.7)'); g.addColorStop(1, 'rgba(255,240,150,0)'); x.fillStyle = g; x.fillRect(-16, -16, 32, 32) }, { res: 1 })
  const motes = Array.from({ length: 22 }, () => {
    const m = paint.sprite(mote, { unit: R(110, 220), order: 195, add: 1 })
    m.userData = { x: R(-13, 13), y: R(-1, 9), a: R(0, 6), v: R(0.15, 0.5) }
    scene.add(m)
    return m
  })

  const dusk = new THREE.Color(1, 0.66, 0.6)
  const day = new THREE.Color(1, 1, 1)
  return {
    put,
    // 空氣感：把圖層往霧色推，讓背景物件退到後面；k 為 0 到 1
    haze(m, k) { m.material.uniforms.flash.value.set(0.8, 0.95, 0.93, k); return m },
    tinted, // [材質, 比例]：加進來的圖層會跟著 hot 染成夕陽色
    // hot：0 白天，1 夕陽
    update(time, hot = 0) {
      for (const [m, k] of tinted) m.uniforms.tint.value.copy(day).lerp(dusk, hot * k)
      for (const c of clouds) c.m.position.x = ((c.x + time * c.v) % 150) - 75
      rays.forEach((m, i) => { m.material.uniforms.opacity.value = 0.28 + Math.sin(time * 0.7 + i * 2) * 0.12 })
      for (const m of motes) {
        const u = m.userData
        m.position.set(u.x + Math.sin(time * u.v + u.a) * 1.5, u.y + Math.sin(time * u.v * 1.7 + u.a) * 0.8, 0)
        m.material.uniforms.opacity.value = 0.5 + 0.5 * Math.sin(time * 2 + u.a)
      }
    }
  }
}
