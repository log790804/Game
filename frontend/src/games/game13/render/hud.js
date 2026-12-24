// 畫在世界裡的像素字與術法列。
import { keyFor } from '@/shared/arcade/solo'
import { isTouch } from '@/shared/touch/device'
import { TRAY } from '../layout'
import { RULES, SKILLS } from '../sim'

const skillKey = (id) => keyFor(id, ['G', '/'], 'S')

export function createLabels(stage) {
  const { THREE } = stage
  const cache = new Map()
  // 硬邊描邊字；同樣的字只畫一次
  function texture(text, size, color) {
    const key = `${text}|${size}|${color}`
    if (cache.has(key)) return cache.get(key)
    const c = document.createElement('canvas')
    const x = c.getContext('2d', { willReadFrequently: true })
    const font = `800 ${size}px "Noto Sans TC","Microsoft JhengHei","PingFang TC",sans-serif`
    x.font = font
    const w = Math.ceil(x.measureText(text).width) + 4
    const h = Math.ceil(size * 1.25) + 4
    c.width = w
    c.height = h
    x.font = font
    x.textBaseline = 'middle'
    x.fillText(text, 2, h / 2 + 1)
    const d = x.getImageData(0, 0, w, h)
    const on = (i, j) => i >= 0 && j >= 0 && i < w && j < h && d.data[(j * w + i) * 4 + 3] > 110
    const out = x.createImageData(w, h)
    const rgb = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16))
    for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) {
      const near = on(i, j) || on(i - 1, j) || on(i + 1, j) || on(i, j - 1) || on(i, j + 1)
      if (near) out.data.set([...(on(i, j) ? rgb : [18, 10, 36]), 255], (j * w + i) * 4)
    }
    x.putImageData(out, 0, 0)
    const g = { map: stage.prepare(new THREE.CanvasTexture(c)), w, h }
    cache.set(key, g)
    return g
  }
  return function label(z) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, uniforms: { map: { value: null }, dim: { value: 1 } },
      vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec2 v; uniform sampler2D map; uniform float dim; void main(){ vec4 t = texture2D(map, v); if (t.a < .5) discard; gl_FragColor = vec4(t.rgb*dim, 1.); }'
    }))
    m.renderOrder = z
    m.frustumCulled = false
    stage.scene.add(m)
    let last = ''
    return {
      set(text, x, y, { size = 12, color = '#fff4e0', dim = 1 } = {}) {
        const key = `${text}|${size}|${color}`
        if (key !== last) { last = key; const g = texture(text, size, color); m.material.uniforms.map.value = g.map; m.userData = g; m.scale.set(g.w / stage.ppm, g.h / stage.ppm, 1) }
        m.material.uniforms.dim.value = dim
        const { w, h } = m.userData
        m.position.set(stage.snap(x) + (w % 2) / 2 / stage.ppm, stage.snap(y) + (h % 2) / 2 / stage.ppm, 0)
        m.visible = true
      },
      hide() { m.visible = false }
    }
  }
}

// 每位玩家三個圖示：封印、推石、破石；對手的回合時，第三格換成催促
export function createTray(kit, quad, colour, label, art) {
  const RUSH = { id: 'rush', name: '催促', cost: RULES.rushCost }
  const items = [0, 1].map((id) => SKILLS.map((s, k) => {
    const x = (id ? 1 : -1) * TRAY.x + (k - 1) * TRAY.gap
    const box = quad(1.02, 1.02, 44, { hot: { value: 0 }, fill: { value: 0 } }, `
      void main(){ vec2 d = abs(p) - s*.5; float e = max(d.x, d.y); vec3 k = e > -2. ? vec3(.07,.04,.14) : e > -4. ? c*(.45 + .55*hot) : (p.y/s.y + .5 < fill ? c*.36 : vec3(.11,.07,.2)); gl_FragColor = vec4(k*.94, .94); }`)
    colour(box, id ? '#4aa8ff' : '#ff5a5a')
    box.position.set(x, TRAY.y, 0)
    box.visible = true
    const icon = (n) => kit.image(art(`icon_${n}`), 40, 40, { z: 45 })
    return { s, k, x, box, icons: [icon(s.id), k === 2 ? icon('rush') : null], name: label(46), key: label(47) }
  }))
  return function update(sim, clock) {
    items.forEach((row, id) => {
      const p = sim.players[id]
      const mine = sim.turn === id && sim.mode === 'turn'
      for (const it of row) {
        const rush = it.k === 2 && sim.turn !== id
        const what = rush ? RUSH : it.s
        const icon = it.icons[rush ? 1 : 0]
        if (it.icons[1]) it.icons[rush ? 0 : 1].show(false)
        icon.show(true)
        if (it.k === 1) icon.u.flip.value = id ? -1 : 1
        const can = p.gauge >= what.cost && !(rush && p.rushed)
        const usable = can && sim.mode === 'turn' && mine !== rush && (mine || it.k === 2)
        const chosen = !rush && mine && p.skill === it.k
        const bright = usable ? 1 : can ? 0.62 : 0.4
        const lift = chosen ? 0.12 + Math.round(Math.sin(clock * 9) * 2) / 40 : 0
        const u = it.box.material.uniforms
        u.hot.value = chosen ? 1 : usable ? 0.7 : 0
        u.fill.value = Math.min(1, p.gauge / what.cost)
        it.box.position.y = TRAY.y + lift
        icon.at(it.x, TRAY.y + lift + 0.03).u.mul.value.setScalar(bright)
        if (chosen) icon.flash('#ffffff', Math.max(0, Math.sin(clock * 9)) * 0.25)
        else icon.flash('#ffffff', 0)
        it.name.set(what.name, it.x, TRAY.y - 0.72, { size: 12, dim: Math.max(0.72, bright), color: chosen ? '#ffe27a' : '#fff4e0' })
        if (usable && !isTouch && skillKey(id)) it.key.set(skillKey(id), it.x - 0.36, TRAY.y + 0.44 + lift, { size: 12, color: '#ffe27a' })
        else it.key.hide()
      }
    })
  }
}
