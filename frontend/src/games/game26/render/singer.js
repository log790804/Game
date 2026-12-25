// 舞台兩側的歌手：放歌時伴奏，選對時把歌聲轟向對手。
import { assetUrl } from '@/utils/assetUrl'
import { createSway } from '@/shared/pixel/swing'
import { clip } from '../../game19/render/clips'
// 沿用平台爭霸的角色圖集與節奏大師的演奏動作
import p1 from '../../game19/render/p1.json'
import p2 from '../../game19/render/p2.json'
import play1 from '../../game06/render/p1-play.json'
import play2 from '../../game06/render/p2-play.json'
import { GROUND, STAND } from '../layout'

const TINT = ['#ff4a5a', '#3f9dff']
const Y = GROUND / 40

export function createSinger(kit, id) {
  const body = kit.sprite(kit.sheet(assetUrl(`/assets/G19/pixel/p${id + 1}.png`), [p1, p2][id]), { z: 10 + id })
  const player = kit.sprite(kit.sheet(assetUrl(`/assets/G06/pixel/p${id + 1}-play.png`), [play1, play2][id]), { z: 10 + id })
  const side = id ? 1 : -1
  const home = (side * STAND) / 40
  const sway = createSway()
  let x = home
  let act = null
  let squash = 0
  let speed = 0
  let flash = 0
  let hop = 9
  let hits = 0

  const ACTS = {
    cast: (t) => (t < 0.55 ? [id ? 'cast' : 'charge', Math.floor(t * 14), home] : null),
    strike: (t) => (t < 0.5 ? [...clip(act.big ? 'smash' : 'upper', t, 0.5, 0.12), home - side * 0.5] : null),
    hurt: (t) => (t < 0.45 ? [...clip(act.gut ? 'gut' : 'hurt', t, 0.45), home + side * (t < 0.2 ? 0.45 : 0)] : null),
    fly: (t) => (t < 0.42 ? [...clip('fly', t, 0.42), home + side * 0.5] : t < 0.62 ? [...clip('down', t - 0.42, 0.2), home + side * 0.5] : t < 0.88 ? [...clip('stand', t - 0.62, 0.26), home] : null),
    down: (t) => (t < 0.45 ? [...clip('fly', t, 0.45), home + side * 0.5] : [...clip('down', t - 0.45, 1), home + side * 0.5]),
    win: (t) => ['win', Math.floor(t * 9), home]
  }
  return {
    get x() { return x },
    y: Y + 1.1,
    reset() { act = null; x = home; flash = 0 },
    play(name, o = {}) { if (act?.name !== 'down') act = { name, t: 0, gut: (hits += 1) % 2 === 0, ...o } },
    hop() { hop = 0; speed += 2.4 },
    hit(k) { flash = 1; speed -= 5; sway.push(side * (2 + k * 4)) },
    // mood：play 伴奏｜stun 選錯或被干擾｜idle 等待
    update(mood, beat, clock, dt, bet = false) {
      let pose = null
      if (act) {
        act.t += dt
        pose = ACTS[act.name](act.t)
        if (!pose) act = null
      }
      if (!pose) pose = mood === 'play' ? ['play', Math.floor(beat * 3), home] : mood === 'stun' ? ['dizzy', Math.floor(clock * 9), home] : ['idle', Math.floor(clock * 9), home]
      const [name, i, to] = pose
      x += (to - x) * (1 - Math.exp(-dt * 16))
      const cur = name === 'play' ? player : body
      player.show(cur === player)
      body.show(cur === body)
      cur.frame(name, i)
      cur.u.flip.value = -side
      for (let left = dt; left > 1e-6; left -= 1 / 120) {
        const h = Math.min(left, 1 / 120)
        speed += (-squash * 420 - speed * 20) * h
        squash += speed * h
      }
      const bob = !act && mood !== 'idle' ? 0.03 * Math.cos(beat * Math.PI * 2) : 0
      const k = Math.max(0.8, Math.min(1.22, 1 + squash - bob))
      cur.u.scale.value.set(1 / Math.sqrt(k), k)
      hop += dt
      const air = (act?.name === 'fly' || act?.name === 'down') && act.t < 0.42 ? Math.sin((act.t / 0.42) * Math.PI) * 0.8 : hop < 0.24 ? Math.sin((hop / 0.24) * Math.PI) * 0.22 : 0
      const lean = sway.step(dt)
      cur.u.rot.value = air > 0.3 || act?.name === 'down' ? 0 : -lean
      cur.at(x, Y + air)
      flash = Math.max(0, flash - dt * 7)
      cur.flash(flash > 0.55 ? '#ffffff' : '#ff3a3a', flash > 0.55 ? 0.8 : flash * 0.9)
      cur.edge(bet ? '#ffd45a' : TINT[id], bet ? 0.7 + 0.3 * Math.cos(clock * 10) : 0) // 加碼時發金光
    }
  }
}
