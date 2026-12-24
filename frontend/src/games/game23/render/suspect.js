// 嫌疑人：把衣服、頭、圍巾、眼鏡、帽子、手上的東西疊起來，再加上小動作。
import { reactOf } from './react.js'

export function createSuspect(kit, sheet, i) {
  const layer = (z) => kit.sprite(sheet, { z })
  const parts = { body: layer(10), head: layer(11), scarf: layer(12), glass: layer(13), hat: layer(14), item: layer(15) }
  const all = Object.values(parts)
  let blink = 1 + Math.random() * 4
  let clock = Math.random() * 9
  return {
    all,
    // o：{ x, y（像素）, mood, dim, flip（0~1 翻牌）, flash, color, alpha, hop, shake }
    draw(s, o, dt) {
      clock += dt
      blink -= dt
      if (blink < -0.13) blink = 2 + Math.random() * 4
      const { face, dx, dy, tilt, nod } = reactOf(o.mood, clock, i)
      const e = face === 'a' && blink < 0 ? 'b' : face
      parts.body.frame(`body${s.coat}`)
      parts.head.frame(`head${s.sp}${s.fur}${e}`)
      parts.scarf.frame('scarf')
      parts.glass.frame(`glass${s.sp}`)
      parts.hat.frame(`hat${s.sp}`)
      parts.item.frame(`item${s.item}`)
      const breath = Math.sin(clock * 1.9 + i) > 0.3 ? 1 : 0
      const X = o.x + dx
      const Y = o.y + (o.hop ?? 0) + dy
      const up = { body: 0, scarf: breath, head: breath + nod, glass: breath + nod, hat: breath + nod + (o.tip ?? 0), item: Math.sin(clock * 1.9 + i - 0.6) > 0.3 ? 1 : 0 }
      for (const k in parts) {
        const p = parts[k]
        const on = o.flip > 0.02 && o.alpha > 0 && (k === 'scarf' || k === 'glass' || k === 'hat' ? !!s[k] : true)
        p.show(on)
        if (!on) continue
        p.at(X / 40, (Y + up[k]) / 40)
        p.u.scale.value.set(o.flip, 1)
        p.u.rot.value = tilt
        p.u.alpha.value = o.alpha
        p.u.mul.value.setScalar(o.dim)
        p.flash(o.color ?? '#ffffff', o.flash ?? 0)
      }
    }
  }
}
