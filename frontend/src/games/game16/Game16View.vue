<template>
  <ArcadeGame :game="game" />
</template>

<script setup>
import { withKey } from '@/shared/arcade/solo'
import ArcadeGame from '@/shared/arcade/ArcadeGame.vue'
import { createSim, RULES } from './sim'
import { createBot } from './bot'
import { createScene } from './render/scene'
import { assetUrl } from '@/utils/assetUrl'

const READY = (i) => withKey('必殺', i, ['F+G', '.+/'], 'D')
const SUPER = [['櫻花流星灌籃', '蒼雷天降灌籃'], ['櫻吹雪震地', '蒼雷震地']]
const ITEM = { big: '大籃框！', wobble: '對手籃框亂飄！', wind: '疾風球鞋！' }

function note(sim, p) {
  if (p.fire) return '火燙手感'
  if (p.big > 0) return `大籃框 ${Math.ceil(p.big)}`
  if (p.wind > 0) return `疾風球鞋 ${Math.ceil(p.wind)}`
  if (sim.hoops[p.id].wobble > 0) return `籃框亂飄 ${Math.ceil(sim.hoops[p.id].wobble)}`
  if (sim.hasBall(p) && sim.shotLeft < 6) return `${Math.ceil(sim.shotLeft)} 秒內出手！`
  return p.streak > 1 ? `連進 ${p.streak} 球` : ''
}

const cheer = (audio, k) => {
  audio.hiss({ t: 0.5 + k * 0.6, v: 0.1 + k * 0.12, f: 700, to: 1500, q: 0.6 })
  audio.hiss({ t: 0.4 + k * 0.5, v: 0.06 + k * 0.08, f: 1800, to: 2600, q: 0.8, at: 0.08 })
}

const game = {
  id: 'game16',
  title: '投籃對決',
  theme: { pixel: true, page: '#1c1444', chip: '#3a2c7a' },
  portraits: [1, 2].map((i) => assetUrl(`/assets/G16/pixel/face${i}.png`)),
  heading: '一顆球，一對一鬥牛',
  blurb: `${RULES.seconds} 秒內得分高的人獲勝，最後 ${RULES.frenzy} 秒得分加倍。玩家 1 攻右邊，玩家 2 攻左邊。`,
  goText: '搶球！',
  overText: '比賽結束！',
  controls: [
    ['left right', '移動'],
    ['up', '跳躍'],
    ['power', '有球：按住集氣，指針到綠區時放開投籃'],
    ['up power', '有球：在籃框旁跳起後按，直接灌籃'],
    ['attack', '有球：過人。集氣中按是假動作'],
    ['down', '有球：背身護球，抄不走'],
    ['attack', '沒球：抄截，空中按是蓋火鍋'],
    ['power', '沒球：衝刺，可以把護球的人撞開'],
    ['attack power', '能量滿時同時按：必殺技']
  ],
  solo: {
    keys: { left: 'left', right: 'right', jump: 'space up', down: 'down', attack: 'a', power: 's', super: 'd' },
    chord: ['attack', 'power'],
    controls: [
      ['left right', '移動'],
      ['down', '有球：背身護球，抄不走'],
      ['space', '跳躍'],
      ['s', '有球：按住集氣，指針到綠區時放開投籃；籃框旁跳起後按是灌籃'],
      ['a', '有球：過人。集氣中按是假動作'],
      ['a', '沒球：抄截，空中按是蓋火鍋'],
      ['s', '沒球：衝刺，可以把護球的人撞開'],
      ['d', '能量滿時：必殺技']
    ]
  },
  tips: [
    '指針停在綠區就是完美出手，一定空心進籃。離籃框越遠、被貼身防守時，綠區越窄。',
    '護球剋抄截、衝刺撞人剋護球、過人剋衝刺，猜對手下一步出什麼。',
    '對手伸手抄球的瞬間按過人，會把他晃倒在地。',
    '球彈框時在籃下跳起來，按住集氣就能補扣，拿 3 分。',
    '連進 3 球進入火燙手感，綠區變寬而且不怕防守，直到對手得分。得分滅火的人會多拿能量。',
    '集氣後按攻擊是假動作。等對手跳起來封阻，再從他腳下過去。',
    '灌籃剛起跳就被蓋會直接掉球，晚一點則進入空中對決，雙方狂按攻擊，按得多的人贏。',
    '有球時的必殺技是長距離灌籃，拿 3 分。沒球時是震地，會把站在地上的對手震倒掉球，跳起來就能躲開。',
    '跳起來撞破場中央的泡泡可以拿到道具。12 秒內沒出手，球權歸對手。'
  ],
  createSim,
  createBot,
  createView: createScene,
  hud: (sim) => ({
    clock: Math.ceil(sim.left),
    hurry: sim.frenzy || sim.sudden,
    plates: sim.players.map((p, i) => ({ value: p.score, heat: Math.min(140, p.streak * 45), gauge: Math.floor(p.gauge), ready: READY(i), note: note(sim, p) }))
  }),
  result: (sim) => {
    const [a, b] = sim.players
    const row = (label, key) => ({ label, a: a.stats[key], b: b.stats[key] })
    return {
      scores: [a.score, b.score],
      rows: [{ label: '得分', a: a.score, b: b.score }, row('完美出手', 'perfect'), row('三分球', 'threes'), row('灌籃', 'dunks'), row('補扣', 'tips'), row('抄截', 'steals'), row('撞掉球', 'bumps'), row('蓋火鍋', 'blocks'), row('晃倒對手', 'ankles')]
    }
  },
  onEvent(e, { say, sfx: s, slowMo, rumble, combo, cutin, audio, sim }) {
    const { tone, hiss } = audio
    switch (e.type) {
      case 'jump': s.jump(); break
      case 'land': s.land(); break
      case 'bounce': tone({ f: 150, to: 70, t: 0.09, v: Math.min(0.4, e.v * 0.05) }); break
      case 'charge': tone({ f: 330, to: 700, t: 0.5, type: 'triangle', v: 0.09 }); break
      case 'shoot':
        hiss({ t: 0.12, v: 0.2, f: 900, to: 2400 })
        if (e.perfect) [988, 1319].forEach((f, i) => tone({ f, t: 0.16, type: 'triangle', v: 0.18, at: i * 0.05 }))
        break
      case 'rim':
        if (e.part === 'board') { tone({ f: 210, to: 110, t: 0.12, v: 0.4 }); hiss({ t: 0.06, v: 0.2, f: 800 }) } else { tone({ f: 620, to: 560, t: 0.28, type: 'triangle', v: 0.22 }); tone({ f: 1480, to: 1400, t: 0.2, v: 0.08 }) }
        break
      case 'cross': case 'dash': hiss({ t: 0.13, v: 0.22, f: 2400, to: 1200, q: 4 }); break
      case 'reach': case 'swat': s.swing(); break
      case 'steal': s.hit(0.25); s.item(); rumble(e.from, 0.5, 120); break
      case 'ankle': s.guardBreak(); slowMo(0.4, 0.35); cheer(audio, 0.4); rumble(e.id, 0.5, 200); break
      case 'guarded': s.guard?.(); tone({ f: 240, to: 130, t: 0.14, type: 'square', v: 0.16 }); rumble(e.by, 0.4, 140); break
      case 'bump':
        s.hit(e.broke ? 0.8 : 0.2)
        if (e.broke) { cheer(audio, 0.5); slowMo(0.4, 0.25); rumble(e.from, 0.8, 200) }
        break
      case 'fire':
        say('火燙手感！', 'small', 1200)
        cheer(audio, 1)
        ;[523, 659, 784, 1047].forEach((f, i) => tone({ f, t: 0.18, type: 'sawtooth', v: 0.1, at: 0.25 + i * 0.07 }))
        break
      case 'douse': hiss({ t: 0.7, v: 0.3, f: 5200, to: 900, q: 0.7, at: 0.2 }); break
      case 'block':
        s.hit(e.big ? 1 : 0.7)
        cheer(audio, 0.5)
        slowMo(0.35, e.big ? 0.45 : 0.28)
        rumble(e.from, 0.9, 220)
        break
      case 'dunkStart': s.bigSwing(); break
      case 'clash': s.clash(); say('狂按攻擊！', 'small', 1000); rumble(0, 0.7, 200); rumble(1, 0.7, 200); break
      case 'mash': tone({ f: 260 + e.n * 26, t: 0.06, type: 'square', v: 0.07 }); break
      case 'super': s.superStart(); cutin(e.id, SUPER[e.withBall ? 0 : 1][e.id]); break
      case 'shock': s.boom(); if (e.hit) rumble(1 - e.id, 1, 300); break
      case 'gaugeFull': s.full(); break
      case 'itemSpawn': tone({ f: 880, to: 1320, t: 0.18, type: 'triangle', v: 0.1 }); break
      case 'item': s.item(); say(ITEM[e.kind], 'small', 900); break
      case 'catch': if (e.how !== 'check') tone({ f: 190, to: 120, t: 0.07, v: 0.25 }); break
      case 'violation': say('超過 12 秒，換邊！', 'small', 1100); s.guardBreak(); break
      case 'frenzy': say('得分加倍！', 'hot', 1500); audio.setHot(true); s.go(); break
      case 'buzzer':
        if (sim.ball.kind === 'shot') slowMo(0.3, 0.6) // 壓哨球慢動作
        if (!sim.sudden || sim.left <= 0) tone({ f: 175, to: 165, t: 0.8, type: 'sawtooth', v: 0.2 })
        break
      case 'sudden': say('黃金進球！', 'hot', 1700); s.go(); break
      case 'score': {
        const big = ['dunk', 'super', 'tip'].includes(e.how)
        // 空心入網的「唰」
        hiss({ t: 0.24, v: 0.4, f: 3200, to: 1400, q: 1.4 })
        if (big) { s.boom(); slowMo(0.3, e.how === 'super' ? 0.7 : 0.4); rumble(e.id, 0.8, 260) } else [784, 988, 1175].slice(0, e.base).forEach((f, i) => tone({ f, t: 0.2, type: 'triangle', v: 0.2, at: 0.05 + i * 0.07 }))
        cheer(audio, big || e.base === 3 ? 1 : 0.5)
        if (e.buzzer) say('壓哨球！', 'hot', 1300)
        if (e.streak > 1) combo(e.id, e.streak, '連進')
        break
      }
      default:
    }
  }
}
</script>
