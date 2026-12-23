// Q 版紙娃娃角色：把造型圖組成可擺姿勢的骨架。動作由各遊戲決定，這裡只負責關節與表情。
import { drawArm, drawBackHair, drawBoot, drawCollar, drawFrontHair, drawHand, drawHead, drawLeg, drawScarf, drawTorso, drawWeapon, FACES, LOOKS } from './looks'

const SHOULDER_F = [0.02, 0.17]
const SHOULDER_B = [0.1, 0.18]

export function createAvatar(paint, id, { order = 100, weapon = true } = {}) {
  const { THREE } = paint
  const flash = { value: new THREE.Vector4(1, 1, 1, 0) }
  const mk = (w, h, draw, o, extra = {}) => paint.layer(w, h, draw, { order: order + o, flash, ...extra })
  const group = (...c) => { const g = new THREE.Group(); if (c.length) g.add(...c); return g }

  const root = group()
  const flip = group() // 左右翻面
  const pivot = group() // 以腰部旋轉
  const body = group()
  root.add(flip)
  flip.add(pivot)
  pivot.add(body)
  pivot.position.y = 0.62

  const torso = group(mk(150, 130, (x) => drawTorso(x, id), 20, { oy: 66 }))
  body.add(torso)
  // 圍巾
  const collar = mk(100, 70, (x) => drawCollar(x, id), 24)
  collar.position.set(0, 0.235, 0)
  const tails = []
  let at = torso
  for (let i = 0; i < 3; i += 1) {
    const j = group(mk(90, 60, (x) => drawScarf(x, id, i), 12 - i, { ox: 72 }))
    j.position.set(i ? -0.2 : -0.1, i ? 0 : 0.22, 0)
    at.add(j)
    tails.push(j)
    at = j
  }
  torso.add(collar)

  // 頭
  const head = group()
  head.position.set(0.02, 0.27, 0)
  torso.add(head)
  const skull = group()
  skull.position.y = 0.27
  head.add(skull)
  const backHair = group(mk(260, 280, (x) => drawBackHair(x, id), 5, { ox: 170, oy: 120 }))
  skull.add(backHair, mk(160, 160, drawHead, 30))
  const faces = {}
  for (const k in FACES) {
    faces[k] = mk(130, 100, (x) => FACES[k](x, LOOKS[id]), 31, { ox: 50, oy: 42 })
    skull.add(faces[k])
  }
  const frontHair = group(mk(220, 240, (x) => drawFrontHair(x, id), 32, { ox: 110, oy: 150 }))
  skull.add(frontHair)

  // 四肢：手臂與腿在肩、髖與手腳位置之間拉伸
  const limb = (draw, o, back) => {
    const m = mk(110, 110, (x) => draw(x, id, back), o)
    pivot.add(m)
    return m
  }
  const armF = limb(drawArm, 44)
  const armB = limb(drawArm, 10, true)
  const legF = limb(drawLeg, 18)
  const legB = limb(drawLeg, 14, true)
  const end = (draw, o, back) => {
    const g = group(mk(100, 100, (x) => draw(x, id, back), o))
    pivot.add(g)
    return g
  }
  const handF = end(drawHand, 46)
  const handB = end(drawHand, 11, true)
  const footF = end(drawBoot, 19)
  const footB = end(drawBoot, 15, true)
  const arms = group()
  if (weapon) {
    arms.add(mk(280, 110, (x) => drawWeapon(x, id), 45, { ox: 80 }))
    pivot.add(arms)
  }

  const reach = (m, ax, ay, bx, by, len, axis) => {
    const dx = bx - ax
    const dy = by - ay
    const d = Math.max(0.05, Math.hypot(dx, dy))
    m.position.set(ax, ay, 0)
    m.rotation.z = Math.atan2(dy, dx) + (axis === 'y' ? Math.PI / 2 : 0)
    const s = d / len
    const thin = Math.max(0.72, Math.min(1.12, 1 / Math.sqrt(s)))
    m.scale.set(axis === 'y' ? thin : s, axis === 'y' ? s : thin, 1)
    return m.rotation.z
  }

  return {
    root, flip, pivot, body, torso, skull, head, backHair, frontHair, tails, faces, handF, handB, footF, footB, weapon: arms, flash,
    face(name) { for (const k in faces) faces[k].visible = k === name },
    // p：hf hb ff fb = [x, y, 角度?]；w = 武器角度
    pose(p, lean = 0) {
      const c = Math.cos(lean)
      const s = Math.sin(lean)
      const sh = ([x, y]) => [x * c - y * s, x * s + y * c + body.position.y]
      const a = sh(SHOULDER_F)
      const b = sh(SHOULDER_B)
      const ra = reach(armF, a[0], a[1], p.hf[0], p.hf[1], 0.27)
      const rb = reach(armB, b[0], b[1], p.hb[0], p.hb[1], 0.27)
      handF.position.set(p.hf[0], p.hf[1], 0)
      handB.position.set(p.hb[0], p.hb[1], 0)
      handF.rotation.z = ra
      handB.rotation.z = rb
      arms.position.set(p.hf[0] + Math.cos(ra) * 0.05, p.hf[1] + Math.sin(ra) * 0.05, 0)
      arms.rotation.z = p.w
      reach(legF, 0.06, -0.1, p.ff[0], p.ff[1] + 0.05, 0.2, 'y')
      reach(legB, -0.08, -0.1, p.fb[0], p.fb[1] + 0.05, 0.2, 'y')
      footF.position.set(p.ff[0], p.ff[1], 0)
      footB.position.set(p.fb[0], p.fb[1], 0)
      footF.rotation.z = p.ff[2] ?? 0
      footB.rotation.z = p.fb[2] ?? 0
    }
  }
}
