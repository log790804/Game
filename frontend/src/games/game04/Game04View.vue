<template>
  <ArcadeGame :game="game" />
</template>

<script setup>
import { keyFor, play } from '@/shared/arcade/solo'
import ArcadeGame from '@/shared/arcade/ArcadeGame.vue'
import { createSim, ITEMS, RULES } from './sim'
import { COURSES } from './track'
import { createBot } from './bot'
import { createScene } from './render/scene'
import { iconUrl } from './render/look'
import { isTouch } from '@/shared/touch/device'
import { assetUrl } from '@/utils/assetUrl'

const NAMES = Object.keys(ITEMS)
const seats = () => (isTouch || play.solo ? 1 : 2) // 有自己畫面的玩家數；單人不分割畫面
// 每比完一場換下一條賽道
let course = Math.floor(Math.random() * COURSES.length)

// 甩尾鍵在不同時機有不同作用，按鍵文字跟著換
function driftText(sim, i) {
  const k = sim.karts[i]
  if (k.spin > 0) return k.spin <= RULES.recover && !k.fumble && !k.air ? '回正' : '甩尾'
  return k.air && k.ramped ? '特技' : '甩尾'
}
function itemIcon(sim, i) {
  const k = sim.karts[i]
  const name = k.roll > 0 ? NAMES[Math.floor(sim.time * 12) % NAMES.length] : k.item
  return name ? iconUrl(name) : ''
}

const game = {
  id: 'game04',
  title: '毛毛蟲卡丁車',
  theme: { pixel: true, page: '#1e1440', chip: '#3d2a6e' },
  portraits: [0, 1].map((i) => assetUrl(`/assets/G04/pixel/face${i}.png`)),
  heading: '甩尾、咬尾巴、先衝線',
  blurb: `車子會自動加油，先跑完 ${RULES.laps} 圈的玩家獲勝（單人 ${RULES.soloLaps} 圈）。加速時撞上對手的尾巴，可以咬過來變成自己的，尾巴越長跑越快。`,
  goText: '出發！',
  overText: '衝線！',
  gaugeName: '狂衝能量',
  controls: [
    ['left right', '轉向'],
    ['drift', '按住甩尾，放開加速'],
    ['item', '使用道具'],
    ['dash', '能量滿時狂衝'],
    ['brake', '煞車、倒車']
  ],
  duoGoal: `車會自己跑，專心轉彎，比對手先跑完 ${RULES.laps} 圈`,
  solo: {
    goal: `車會自己跑，專心轉彎，比電腦先跑完 ${RULES.soloLaps} 圈`,
    strip: { top: '19cqh', bottom: 'auto' }, // 開場按鍵列避開畫面上的資訊
    keys: { left: 'left', right: 'right', brake: 'down', dash: 'up d', item: 'a', drift: 'space s' },
    controls: [
      ['left right', '轉向'],
      ['down', '煞車、倒車'],
      ['space s', '按住甩尾，放開加速'],
      ['a', '使用道具'],
      ['d', '能量滿時狂衝']
    ]
  },
  keys: [
    { left: ['KeyA'], right: ['KeyD'], brake: ['KeyS'], dash: ['KeyW'], item: ['KeyF'], drift: ['KeyG'] },
    { left: ['ArrowLeft'], right: ['ArrowRight'], brake: ['ArrowDown'], dash: ['ArrowUp'], item: ['Period', 'Numpad1'], drift: ['Slash', 'Numpad2'] }
  ],
  keyNames: [
    { left: 'A', right: 'D', brake: 'S', dash: 'W', item: 'F', drift: 'G' },
    { left: '←', right: '→', brake: '↓', dash: '↑', item: '.', drift: '/' }
  ],
  pad: { drift: [0, 5, 7], item: [2, 4], dash: [3], brake: [1, 6] },
  tips: [
    '轉彎時按住甩尾，輪胎火花會從藍、橘變成紫。顏色越後面，放開後的加速越久。',
    '「出發」出現前一瞬間按甩尾，可以完美起跑。跳台和斷崖飛起來時連按甩尾可以翻滾最多三次，落地加速更久。',
    '跟在前車正後方會吃到氣流而加速，剛好可以趁機咬掉對方的尾巴。遇到分隔島時，一邊有加速板，另一邊有道具箱。',
    '集滿能量按狂衝，可以撞飛所有人，一次咬走兩節尾巴。甩尾、咬尾巴和命中對手都會集氣。',
    '落後時容易抽到無敵星、蠶絲鉤和互換位置。領先時留著泡泡護盾，可以擋下任何一次攻擊。',
    '甲蟲、香蕉皮或狂衝快打到你的瞬間，按甩尾小跳可以完美閃避，還會加速。連續亂跳沒有用，要抓準時機。',
    '被打到打滑時，等指針進入綠色區再按甩尾，可以立刻回正並加速。太早按就只能等它轉完。',
    '甩尾加速後很快接上下一次甩尾，就會變成連甩，加速越來越久。撞牆或被打中會中斷。',
    '兩人靠得很近時會進入貼身對決，雙方能量都漲得更快。最後一圈的加速板也會更強。',
    '在身後放香蕉皮也能擋掉甲蟲。被花粉糊住時，加速可以更快甩乾淨。'
  ],
  touch: {
    blurb: `自動加油，先跑完 ${RULES.soloLaps} 圈就贏。加速撞上對手的尾巴可以咬過來，尾巴越長跑越快。`,
    stick: 'x',
    help: [['左邊滑動', '轉向，推越多轉越大'], ['甩尾', '轉彎時按住，放開就加速'], ['道具', '撿到箱子後，按圖示使用'], ['狂衝', '能量滿時出現'], ['煞車', '減速，按住會倒車']],
    buttons: [
      { keys: ['drift'], text: driftText, lit: (sim, i) => sim.karts[i].tier > 0 || driftText(sim, i) !== '甩尾' },
      { keys: ['item'], text: (sim, i) => (sim.karts[i].item ? '' : '道具'), icon: itemIcon, lit: (sim, i) => !!sim.karts[i].item },
      { keys: ['brake'], text: '煞車' },
      { keys: ['dash'], text: '狂衝', super: true }
    ]
  },
  createSim: ({ seed, solo }) => createSim({ seed, course, solo: isTouch || !!solo, cpuLevel: solo ? 0.3 : 0.75 }),
  createBot,
  createView: createScene,
  hud: (sim) => {
    const s = Math.floor(sim.elapsed)
    return {
      clock: `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`,
      hurry: sim.finalLap,
      plates: [0, 1].map((i) => {
        const k = sim.karts[i]
        return { value: k.rank, unit: '名', gauge: Math.floor(k.gauge), ready: isTouch ? '狂衝！' : `${keyFor(i, ['W', '↑'], 'D')} 狂衝`.trim(), pips: k.seg, pipsMax: RULES.maxSeg }
      })
    }
  },
  result: (sim) => {
    const [a, b] = sim.karts
    const done = (k) => (sim.winner === k.id ? 100 : Math.min(99, Math.max(0, Math.floor((k.total / (sim.laps * sim.track.len)) * 100))))
    const row = (label, f) => ({ label, a: f(a), b: f(b) })
    return {
      scores: [done(a), done(b)],
      rows: [
        row('完成度 %', done),
        row('最快一圈 秒', (k) => (k.best ? Number(k.best.toFixed(1)) : 0)),
        row('最高時速', (k) => Math.round(k.stats.topSpeed * 4)),
        row('甩尾秒數', (k) => Math.round(k.stats.drift)),
        row('命中次數', (k) => k.stats.hits),
        row('咬下尾巴', (k) => k.stats.bites),
        row('最長尾巴', (k) => k.stats.maxSeg)
      ]
    }
  },
  onEvent(e, { say, sfx: s, audio, slowMo, rumble, cutin, sim }) {
    if (e.type === 'duel') { audio.setHot(e.on || sim.finalLap); if (e.on) s.guard(); return }
    if (e.type === 'sprint') { s.go(); return }
    const mine = e.id < seats() || (e.type === 'item' && e.target >= 0 && e.target < seats())
    // 電腦車的聲音只留下重要的，避免蓋過玩家
    if (!mine && !['hit', 'pop', 'bump', 'bite', 'final', 'over', 'swap'].includes(e.type)) return
    switch (e.type) {
      // 引擎噗噗聲：兩台車音高不同，越快越高
      case 'rev': audio.tone({ f: (e.id ? 62 : 50) + e.v * 2.2, to: 40, t: 0.07, type: 'sawtooth', v: 0.035 }); break
      case 'skid': audio.hiss({ t: 0.12, v: 0.05, f: 1700 + e.tier * 300, q: 4 }); break
      case 'hop': audio.tone({ f: 260, to: 420, t: 0.08, type: 'triangle', v: 0.12 }); break
      case 'drift': audio.hiss({ t: 0.22, v: 0.12, f: 2200, to: 1500, q: 3 }); break
      case 'tier':
        audio.tone({ f: 520 + e.tier * 240, to: 700 + e.tier * 300, t: 0.14, type: 'square', v: 0.09 })
        rumble(e.id, 0.15 + e.tier * 0.1, 70)
        break
      case 'boost':
        audio.hiss({ t: 0.45, v: 0.34, f: 500, to: 3400, q: 0.7 })
        audio.tone({ f: 180, to: 620, t: 0.35, type: 'sawtooth', v: 0.1 })
        if (['mini3', 'launch', 'recover'].includes(e.kind)) s.full()
        rumble(e.id, 0.4, 160)
        break
      case 'dodge': s.parry(); audio.tone({ f: 700, to: 1900, t: 0.25, type: 'triangle', v: 0.16 }); slowMo(0.3, 0.16); rumble(e.id, 0.5, 140); break
      case 'fumble': audio.tone({ f: 220, to: 120, t: 0.12, type: 'square', v: 0.08 }); break
      case 'chain': for (let i = 0; i < Math.min(5, e.n); i += 1) audio.tone({ f: 520 * 1.122 ** (i * 2), t: 0.08, type: 'square', v: 0.08, at: i * 0.06 }); break
      case 'dash': s.superStart(); s.bigSwing(); cutin(e.id, '毛蟲狂衝'); rumble(e.id, 0.9, 400); break
      case 'ramp':
        s.doubleJump()
        audio.hiss({ t: e.seconds, v: 0.2, f: 500, to: 1600, q: 1.2 })
        if (e.big) { s.bigSwing(); audio.tone({ f: 300, to: 1100, t: 0.6, type: 'triangle', v: 0.14 }) }
        rumble(e.id, 0.5, 200)
        break
      case 'trick': s.item(); audio.tone({ f: 500 + e.n * 200, to: 1100 + e.n * 250, t: 0.22, type: 'square', v: 0.09 }); break
      case 'land': s.land(); if (e.big) { s.hit(0.5); rumble(e.id, 0.8, 220) } break
      case 'box': if (e.got) { for (let i = 0; i < 6; i += 1) audio.tone({ f: 500 + (i % 3) * 180, t: 0.06, type: 'square', v: 0.05, at: i * 0.12 }) } break
      case 'ready': s.item(); break
      case 'leaf': audio.tone({ f: e.big ? 880 : 1180, to: e.big ? 1320 : 1480, t: 0.08, type: 'triangle', v: 0.12 }); break
      case 'item':
        if (e.item === 'beetle') { audio.tone({ f: 180, to: 480, t: 0.4, type: 'sawtooth', v: 0.14 }); if (e.target >= 0 && e.target < 2) rumble(e.target, 0.3, 300) }
        if (e.item === 'mushroom') s.bigSwing()
        if (e.item === 'pollen') { s.swing(); audio.tone({ f: 900, to: 300, t: 0.8, type: 'triangle', v: 0.12 }) }
        if (e.item === 'silk') { s.swing(); audio.hiss({ t: 0.3, v: 0.25, f: 2600, to: 900, q: 5 }) }
        if (e.item === 'peel') s.grab()
        if (e.item === 'bubble') s.jump()
        if (e.item === 'star') s.full()
        if (e.item === 'swap') audio.tone({ f: 300, to: 1500, t: 0.9, type: 'square', v: 0.1 })
        break
      case 'swap': s.parry(); s.boom(); break
      case 'snare': s.grab(); rumble(e.id, 0.6, 250); break
      case 'pollen': s.hit(0.5); rumble(e.id, 0.8, 300); audio.hiss({ t: 0.3, v: 0.4, f: 700, to: 200, type: 'lowpass' }); break
      case 'hit':
        s.hit(mine ? 0.85 : 0.35)
        if (e.kind === 'beetle') s.boom()
        if (mine) { s.fall(); rumble(e.id, 1, 350); slowMo(0.25, 0.14) }
        break
      case 'block': s.guard(); break
      case 'pop': s.hit(0.3); break
      case 'bump':
        if (e.a < 2 || e.b < 2) s.hit(0.15 + e.k * 0.35)
        for (const i of [e.a, e.b]) if (i < 2) rumble(i, 0.3 + e.k * 0.4, 110)
        break
      case 'bite': s.grab(); audio.tone({ f: 700, to: 1200, t: 0.1, type: 'square', v: 0.09 }); if (e.from < 2) rumble(e.from, 0.5, 160); break
      case 'wall': if (e.k > 0.2) { s.hit(e.k * 0.4); rumble(e.id, e.k * 0.6, 120) } break
      case 'mud': audio.hiss({ t: 0.2, v: 0.25, f: 400, to: 150, type: 'lowpass' }); break
      case 'gaugeFull': s.full(); break
      case 'overtake': [660, 830, 990, 1320].forEach((f, i) => audio.tone({ f, t: 0.1, type: 'square', v: 0.09, at: i * 0.06 })); if (e.last) { s.full(); slowMo(0.4, 0.25) } break
      case 'lap': s.item(); break
      case 'final': say('最後一圈！加速板強化', 'small', 1500); audio.setHot(true); s.go(); break
      case 'over': slowMo(0.3, 1.2); s.ko(); course = (course + 1) % COURSES.length; break
      default:
    }
  }
}
</script>
