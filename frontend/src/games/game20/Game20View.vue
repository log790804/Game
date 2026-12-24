<template>
  <ArcadeGame class="fight" :game="game" />
</template>

<script setup>
import ArcadeGame from '@/shared/arcade/ArcadeGame.vue'
import { isTouch } from '@/shared/touch/device'
import { createSim as build, RULES } from './sim'
import { createBot } from './bot'
import { createView } from './render/view'
import { FIGHTERS, FIGHTER_IDS } from './moves'

// 再戰時記得上次選的角色
let live = null
let picks = ['flame', 'volt']
const createSim = ({ seed }) => {
  const sim = build({ seed, kinds: picks, select: true, tap: isTouch ? 0.38 : 0.24 }) // 搖桿推兩下比按鍵慢，放寬一點
  picks = sim.kinds
  live = sim
  return sim
}

const P = 10 // 畫面上的傷害數字放大十倍，打起來更過癮

const game = {
  id: 'game20',
  title: '雙人格鬥',
  heading: `先贏 ${RULES.wins} 局`,
  blurb: `先選鬥士，再上擂台。每局 ${RULES.seconds} 秒，先贏 ${RULES.wins} 局的人獲勝。`,
  goText: '開打！',
  overText: '勝負揭曉！',
  theme: { pixel: true, page: '#241640', chip: '#3d2a6e' },
  keys: [
    { left: ['KeyA'], right: ['KeyD'], down: ['KeyS'], jump: ['KeyW'], attack: ['KeyF'], power: ['KeyG'], skill: ['KeyH'] },
    { left: ['ArrowLeft'], right: ['ArrowRight'], down: ['ArrowDown'], jump: ['ArrowUp'], attack: ['Comma', 'Numpad1'], power: ['Period', 'Numpad2'], skill: ['Slash', 'Numpad3'] }
  ],
  keyNames: [
    { left: 'A', right: 'D', up: 'W', down: 'S', attack: 'F', power: 'G', skill: 'H' },
    { left: '←', right: '→', up: '↑', down: '↓', attack: ',', power: '.', skill: '/' }
  ],
  controls: [
    ['left right', '移動，連按兩下衝刺'],
    ['up', '跳躍'],
    ['down', '防禦'],
    ['attack', '拳，連按三下是連段'],
    ['power', '腳，拳拳腳接迴旋踢'],
    ['down attack', '昇拳，把人打上天'],
    ['down power', '掃堂腿'],
    ['attack power', '靠近時摔投'],
    ['skill', '技能，用一格能量'],
    ['up skill', '空中技能，用一格能量'],
    ['down skill', '奧義，用三格能量']
  ],
  solo: {
    goal: '靠近電腦出拳出腳，先把他打倒兩次',
    strip: { bottom: '9cqh' }, // 開場按鍵列避開畫面上的資訊
    keys: { left: 'left', right: 'right', jump: 'space up', down: 'down', attack: 'a', power: 's', skill: 'd', super: 'f' },
    chord: ['attack', 'power'], always: true,
    controls: [
      ['left right', '移動，連按兩下衝刺'],
      ['down', '防禦'],
      ['space', '跳躍'],
      ['a', '拳，連按三下是連段'],
      ['s', '腳，拳拳腳接迴旋踢'],
      ['down+a', '昇拳，把人打上天'],
      ['down+s', '掃堂腿'],
      ['f', '靠近時摔投'],
      ['d', '技能，用一格能量；空中也能放'],
      ['down+d', '奧義，用三格能量']
    ]
  },
  tips: [
    '攻擊快打到你時才按「下」，就是完美格擋：對手會僵住，電球還會彈回去。',
    '對手一直防禦時，用摔投。被抓住的瞬間也按拳加腳，可以拆招。',
    '兩人的重招互撞會進入拚招，狂按拳和腳，按得多的人把對手轟飛。',
    '擂台會掉下炸彈，用拳腳把它打向對手，來回越打越快。看準時機按「下」也能彈回去。',
    '被連打時按技能鍵可以爆氣脫身，用一格能量，每局只有一次。',
    '昇拳打上天後還能追擊，把人打到擂台邊會撞牆反彈。',
    '天上會落下肉包（回血）、氣瓶（一格能量）和辣椒（攻擊變強），先搶先贏。'
  ],
  touch: {
    stick: true,
    help: [['左手滑動', '左右移動，快推兩下衝刺；往下推是防禦'], ['拳、腳', '拳連按三下是連段，拳拳腳接迴旋踢'], ['推下加拳', '昇拳，把人打上天；加腳是掃堂腿'], ['摔', '靠近時摔投，專門對付防禦'], ['技能', '用一格能量，空中也能放'], ['奧義', '三格能量都滿時，技能鍵會變成奧義']],
    buttons: [
      { keys: ['attack'], text: (sim) => (sim.phase === 'select' ? '確定' : '拳'), lit: (sim) => sim.phase === 'select' || !!sim.duel },
      { keys: ['jump'], text: '跳', show: (sim) => sim.phase !== 'select' },
      { keys: ['power'], text: '腳', show: (sim) => sim.phase !== 'select', lit: (sim) => !!sim.duel },
      { keys: ['skill'], text: (sim, i) => (sim.canBurst(sim.fighters[i]) ? '爆氣' : sim.fighters[i].gauge >= RULES.gauge ? '奧義' : '技能'), show: (sim) => sim.phase !== 'select', lit: (sim, i) => sim.fighters[i].gauge >= RULES.bar },
      { keys: ['attack', 'power'], text: '摔', show: (sim) => sim.phase !== 'select' }
    ],
    // 左右走時手指稍微偏下，不會誤觸防禦
    map([me]) {
      if (me.down && Math.abs(me.x) > Math.abs(me.y)) me.down = me.downPress = false
      const f = live?.fighters[0]
      if (me.skillPress && f?.gauge >= RULES.gauge && !live.canBurst(f)) me.down = true // 奧義不用再推下
    }
  },
  createSim,
  createBot,
  createView(THREE, canvas, opts) {
    const view = createView(THREE, canvas, opts)
    if (!isTouch) return view
    const tap = (e) => { const kind = view.cardAt(e.clientX, e.clientY); if (kind) live?.choose(0, kind) }
    canvas.addEventListener('pointerdown', tap)
    const { dispose } = view
    view.dispose = () => { canvas.removeEventListener('pointerdown', tap); dispose() }
    return view
  },
  hud: (sim) => ({
    clock: sim.phase === 'select' ? '' : sim.sudden ? '驟死' : Math.ceil(sim.left),
    hurry: sim.phase === 'fight' && sim.left <= 10,
    plates: [{ value: '' }, { value: '' }]
  }),
  result: (sim) => {
    const [a, b] = sim.fighters.map((f) => f.stats)
    return {
      scores: [...sim.wins],
      rows: [
        { label: '勝局', a: sim.wins[0], b: sim.wins[1] },
        { label: '總傷害', a: Math.round(a.dealt * P), b: Math.round(b.dealt * P) },
        { label: '最長連擊', a: a.maxCombo, b: b.maxCombo },
        { label: '完美格擋', a: a.parries, b: b.parries },
        { label: '摔投', a: a.throws, b: b.throws },
        { label: '炸彈命中', a: a.bombs, b: b.bombs },
        { label: '拚招獲勝', a: a.clashes, b: b.clashes }
      ]
    }
  },
  onEvent(e, { say, sfx: s, slowMo, rumble, combo, cutin, audio }) {
    const { tone, hiss } = audio
    switch (e.type) {
      case 'pick': tone({ f: 520 + FIGHTER_IDS.indexOf(e.kind) * 90, t: 0.08, type: 'square', v: 0.1 }); break
      case 'picked': s.item(); break
      case 'round': if (e.n > 1) say(`第 ${e.n} 局`, 'small', 700); audio.setHot(false); break
      case 'jump': s.jump(); break
      case 'land': s.land(); break
      case 'dash': hiss({ t: 0.12, v: 0.2, f: 500, to: 1900 }); break
      case 'swing': ['hook', 'spin', 'upper', 'fly'].includes(e.move) ? s.bigSwing() : s.swing(); break
      case 'hit':
        s.hit(e.k)
        // 重擊多一層清脆的爆裂聲
        if (e.heavy) hiss({ t: 0.05, v: 0.35, f: 5200, to: 1800, q: 0.6 })
        if (e.elem === 'flame') hiss({ t: 0.45, v: 0.35, f: 700, to: 200, type: 'lowpass' })
        if (e.elem === 'volt') tone({ f: 1900, to: 240, t: 0.18, type: 'sawtooth', v: 0.1 })
        if (e.combo > 1) combo(e.by, e.combo)
        rumble(e.id, 0.3 + e.k * 0.7, 80 + e.k * 240)
        if (e.dead) slowMo(0.25, 1.1)
        break
      case 'flurry': s.rush(e.n); combo(e.by, e.combo); break
      case 'guard': case 'armor': s.guard(); break
      case 'parry': s.parry(); slowMo(0.35, 0.35); break
      case 'reflect': tone({ f: 700, to: 1500, t: 0.18, type: 'square', v: 0.12 }); break
      case 'clash': s.clash(); rumble(0, 0.6, 120); rumble(1, 0.6, 120); break
      case 'duel': s.clash(); say('拚招！狂按拳和腳', 'small', 1200); break
      case 'duelMash': tone({ f: e.id ? 420 : 360, to: 700, t: 0.05, type: 'square', v: 0.07 }); break
      case 'guardBreak': s.guardBreak(); break
      case 'grab': s.grab(); break
      case 'tech': s.clash(); break
      case 'slam': s.hit(0.2 + e.k * 0.15); break
      case 'wall': s.hit(0.6); rumble(e.id, 0.8, 140); break
      case 'special': s.charge(3); s.bigSwing(); break
      case 'airSkill': s.charge(3); s.swing(); break
      case 'blast': e.kind === 'volt' ? (hiss({ t: 0.3, v: 0.5, f: 6000, to: 300 }), tone({ f: 1800, to: 90, t: 0.25, type: 'sawtooth', v: 0.14 })) : s.boom(); break
      case 'burst': s.guardBreak(); s.bigSwing(); hiss({ t: 0.4, v: 0.45, f: 300, to: 3200 }); rumble(1 - e.id, 0.8, 200); break
      case 'bombDrop': say('打飛炸彈！', 'small', 1000); tone({ f: 1400, to: 500, t: 0.6, type: 'triangle', v: 0.14 }); break
      case 'bombLand': s.land(); break
      case 'bombHit': s.hit(0.6); tone({ f: 420 + Math.min(8, e.rally) * 90, to: 900 + Math.min(8, e.rally) * 120, t: 0.1, type: 'square', v: 0.12 }); break
      case 'boom': s.boom(); hiss({ t: 0.7, v: 0.5, f: 900, to: 90, type: 'lowpass' }); rumble(0, 1, 280); rumble(1, 1, 280); slowMo(0.35, 0.25); break
      case 'noGauge': tone({ f: 200, to: 140, t: 0.1, type: 'square', v: 0.08 }); break
      case 'ultimate': s.superStart(); cutin(e.id, FIGHTERS[e.kind].ultimate); break
      case 'shoot': e.kind === 'orb' ? tone({ f: 900, to: 300, t: 0.25, type: 'sawtooth', v: 0.12 }) : e.kind === 'quake' ? s.boom() : hiss({ t: 1.6, v: 0.35, f: 400, to: 1500, q: 1.4 }); break
      case 'beam': s.beam(); break
      case 'quake': s.boom(); rumble(0, 1, 300); rumble(1, 1, 300); break
      case 'gaugeFull': s.full(); break
      case 'itemDrop': tone({ f: 880, to: 1320, t: 0.2, type: 'triangle', v: 0.14 }); break
      case 'item': s.item(); break
      case 'sudden': say('驟死戰！', 'hot', 1500); audio.setHot(true); s.go(); break
      case 'ko':
        s.ko()
        say(e.winner < 0 ? '同時倒下！' : e.byTime ? '時間到！' : e.perfect ? '完美勝利！' : 'K.O.！', e.winner < 0 || e.byTime ? 'lost' : 'start', 1700)
        break
      default:
    }
  }
}
</script>

<style scoped>
/* 血條與能量畫在自己的像素介面上，不顯示共用的面板 */
.fight :deep(.plate) { display: none; }
.fight :deep(.combo) { top: 20cqh; }
/* 手機的暫停鍵移到右側血條下，不蓋住血條與角色卡 */
.fight :deep(.pause) { left: auto; right: calc(8px + env(safe-area-inset-right)); top: 76px; margin: 0; transform: none; }
.fight :deep(.pause:active) { transform: none; }
</style>
