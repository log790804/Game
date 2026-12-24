<template>
  <ArcadeGame :game="game">
    <template #options><GradeOptions :settings="settings" /></template>
    <template #pc-options><GradeOptions :settings="settings" /></template>
  </ArcadeGame>
</template>

<script setup>
import ArcadeGame from '@/shared/arcade/ArcadeGame.vue'
import { assetUrl } from '@/utils/assetUrl'
import GradeOptions from './GradeOptions.vue'
import { createBot } from './bot'
import { playBeat } from './music'
import { createPointerInput } from './pointer'
import { createScene } from './render/scene'
import { useSettings } from './settings'
import { createSim, RULES, thinking } from './sim'

const settings = useSettings()
const picking = (sim) => sim.mode === 'pick'

const game = {
  id: 'game23',
  title: '偵探對決',
  theme: { pixel: true, page: '#241542', chip: '#4a2f78' },
  portraits: [1, 2].map((i) => assetUrl(`/assets/G23/pixel/face${i}.png`)),
  heading: '12 個嫌疑人，1 個兇手，2 個騙子',
  blurb: '兩人輪流提出關於兇手的證詞，每一句都可以偷偷說假話。只有你知道自己哪句是假的，看穿對手，搶先指認兇手！',
  goText: '開始辦案！',
  overText: '勝負已分！',
  ownMusic: true,
  keys: [
    { left: ['KeyA'], right: ['KeyD'], down: ['KeyS'], up: ['KeyW'], attack: ['KeyF'], power: ['KeyG'], skip: ['KeyR'] },
    { left: ['ArrowLeft'], right: ['ArrowRight'], down: ['ArrowDown'], up: ['ArrowUp'], attack: ['Period', 'Numpad1'], power: ['Slash', 'Numpad2'], skip: ['Comma', 'Numpad3'] }
  ],
  keyNames: [
    { move: 'W A S D', attack: 'F', power: 'G', skip: 'R' },
    { move: '↑ ↓ ← →', attack: '.', power: '/', skip: ',' }
  ],
  pad: { attack: [0, 2], power: [1, 3], skip: [4, 5] },
  createInput: createPointerInput,
  controls: [
    ['move', '選問題、移動游標'],
    ['attack', '出證詞時：說真話'],
    ['power', '出證詞時：說假話'],
    ['attack', '推理時：畫記號'],
    ['power', '推理時：長按指認兇手，或拆穿對手的證詞'],
    ['skip', '推理好了，提早進下一回合']
  ],
  solo: {
    strip: { maxWidth: '58%' },
    keys: { left: 'left', right: 'right', up: 'up', down: 'down', attack: 'space a', power: 's', skip: 'f' },
    controls: [
      ['up down left right', '選問題、移動游標'],
      ['space a', '真話、指認：出證詞時說真話；推理時長按，指認兇手或拆穿電腦'],
      ['s', '假話、記號：出證詞時說假話；推理時畫記號'],
      ['f', '推理好了，提早進下一回合'],
      ['1 2 3', '直接選問題']
    ],
    note: '也可以全用滑鼠：移過去比對，按住左鍵指認，右鍵畫記號。'
  },
  tips: [
    '單人練習可以全用滑鼠：移到嫌疑人身上比對，按住左鍵指認，按右鍵畫記號。',
    '記住自己第幾句說了假話：把它反過來，就是只有你知道的真相。',
    '真話和假話的按鍵可以一直改按，最後一次才算。多按幾下，對手偷看你的手也沒用。',
    '兩句話如果不可能同時成立，其中一定有一句是假的。',
    '測謊機會公布兩邊各說了幾句假話。拿嫌疑人一個一個比對，句數對得上的才可能是兇手。',
    `測謊前破案，對手扣 ${RULES.early} 滴血；測謊後只扣 ${RULES.late} 滴。`,
    `冤枉好人扣 ${RULES.wrong} 滴血，而且 ${RULES.lock} 秒內不能再指認。`,
    `每件案子可以拆穿對手一次：是假話，對手扣 ${RULES.lie} 滴血；是真話，自己扣 ${RULES.lie} 滴血。`,
    '全說假話或全說真話，測謊後就會被看光。真假混著說最難猜。',
    '記號和游標對手都看得到，故意劃掉你真正懷疑的人，也是一種騙術。'
  ],
  createSim: (o) => createSim({ ...o, solo: !!o.solo, grade: 'solo' in o ? settings.grade : 'normal' }),
  createBot,
  createView: createScene,
  touch: {
    blurb: '你和電腦各提出證詞，每句都可能是假話。看穿電腦，搶先指認兇手！',
    help: [['出證詞', '點一個問題，再按真話或假話'], ['推理', '點嫌疑人，矛盾的證詞會出現 ✗'], ['指認', '選好人後長按，指錯會扣血'], ['拆穿', '選電腦的證詞後長按，每案一次']],
    buttons: [
      { keys: ['power'], text: (sim, i) => (picking(sim) ? '說假話' : sim.players[i].at.zone === 't' ? '拆穿' : '指認'), show: (sim) => picking(sim) || thinking(sim), lit: (sim, i) => picking(sim) || sim.players[i].hold > 0 },
      { keys: ['attack'], text: (sim) => (picking(sim) ? '說真話' : '記號'), show: (sim) => picking(sim) || thinking(sim), lit: picking },
      { keys: ['skip'], text: '好了', show: thinking, lit: (sim, i) => sim.players[i].ready }
    ]
  },
  hud: (sim) => ({
    clock: sim.phase === 'fight' && (picking(sim) || thinking(sim)) ? Math.ceil(sim.left) : '',
    hurry: sim.left <= 5,
    plates: sim.players.map((p) => ({ value: p.hp, heat: (RULES.hp - p.hp) * 30, hp: p.hp, hpMax: RULES.hp, hpCells: RULES.hp }))
  }),
  result: (sim) => {
    const [a, b] = sim.players
    const row = (label, key) => ({ label, a: a.stats[key], b: b.stats[key] })
    return {
      scores: [a.hp, b.hp],
      rows: [{ label: '剩餘血量', a: a.hp, b: b.hp }, row('破案', 'solved'), row('拆穿假話', 'exposed'), row('說過的假話', 'lies'), row('騙對手抓錯人', 'fooled'), { label: '冤枉好人', a: a.stats.wrong, b: b.stats.wrong }]
    }
  },
  onEvent(e, { say, sfx: s, audio, cutin, slowMo, rumble, names }) {
    const { tone, hiss } = audio
    switch (e.type) {
      case 'beat': playBeat(audio, e); break
      case 'case':
        say(`第 ${e.n} 案`, 'start', 1100)
        for (let k = 0; k < 12; k += 1) hiss({ t: 0.05, v: 0.16, f: 2400 + k * 90, to: 900, at: 0.15 + k * 0.09 })
        tone({ f: 220, to: 110, t: 0.8, type: 'triangle', v: 0.2 })
        break
      case 'pick': [392, 523].forEach((f, i) => tone({ f, t: 0.16, type: 'triangle', v: 0.15, at: i * 0.08 })); break
      case 'choose': tone({ f: 620, t: 0.03, type: 'triangle', v: 0.09 }); break
      // 真話和假話的聲音一樣，不能洩漏
      case 'seal': tone({ f: 190, to: 80, t: 0.09, v: 0.45 }); hiss({ t: 0.05, v: 0.25, f: 1200, to: 400 }); break
      case 'reveal':
        for (let k = 0; k < 2; k += 1) { hiss({ t: 0.18, v: 0.35, f: 3400, to: 900, at: 0.25 + k * 0.8 }); tone({ f: 330 + k * 110, to: 660 + k * 110, t: 0.2, type: 'triangle', v: 0.2, at: 0.4 + k * 0.8 }) }
        break
      case 'move': tone({ f: e.id ? 700 : 560, t: 0.025, type: 'triangle', v: 0.06 }); break
      case 'mark': tone({ f: e.on ? 520 : 380, to: e.on ? 760 : 300, t: 0.07, type: 'square', v: 0.07 }); break
      case 'ready': s.guard(); break
      case 'aim': tone({ f: 180, to: 720, t: RULES.hold, type: 'sawtooth', v: 0.09 }); break
      case 'deny': tone({ f: 150, t: 0.12, type: 'square', v: 0.1 }); break
      case 'hurry': s.tick(); break
      case 'accuse':
        cutin(e.id, `兇手就是 ${e.i + 1} 號！`)
        s.clash()
        ;[0, 0.27, 0.54, 0.81, 0.95, 1.05, 1.13].forEach((at) => tone({ f: 130, to: 48, t: 0.16, v: 0.6, at: 0.25 + at }))
        rumble(e.id, 0.5, 200)
        break
      case 'caught':
        s.boom(); s.ko()
        ;[523, 659, 784, 1046].forEach((f, i) => tone({ f, t: 0.35, type: 'square', v: 0.09, at: 0.25 + i * 0.1 }))
        slowMo(0.35, 0.5)
        rumble(1 - e.by, 1, 400)
        break
      case 'wrong':
        s.guardBreak()
        tone({ f: 330, to: 90, t: 0.7, type: 'sawtooth', v: 0.16 })
        say(e.fooled ? '中計！' : '冤枉好人！', 'small', 1200)
        rumble(e.by, 0.9, 300)
        break
      case 'expose': cutin(e.id, '這句是假的！'); hiss({ t: 0.9, v: 0.2, f: 500, to: 5000 }); tone({ f: 300, to: 900, t: 1, type: 'triangle', v: 0.14 }); break
      case 'exposed':
        if (e.right) { s.parry(); s.boom(); slowMo(0.4, 0.3); say('拆穿！', 'hot', 900); rumble(1 - e.by, 0.9, 260) } else { s.guardBreak(); say('他說的是真話', 'small', 1100); rumble(e.by, 0.7, 220) }
        break
      case 'poly':
        for (let k = 0; k < 14; k += 1) tone({ f: 700 + (k % 3) * 160, t: 0.05, type: 'square', v: 0.05, at: 0.4 + k * 0.08 })
        ;[1.5, 2.05].forEach((at) => { tone({ f: 170, to: 60, t: 0.25, v: 0.6, at }); tone({ f: 1046, t: 0.3, type: 'triangle', v: 0.18, at }) })
        break
      case 'think': if (e.final) { say('找出唯一的兇手！', 'small', 1100); s.go() } else tone({ f: 440, to: 660, t: 0.12, type: 'triangle', v: 0.12 }); break
      case 'solved': say(`${names[e.by]}破案！`, 'small', 1500); break
      case 'cold': say('兇手逃走了！', 'small', 1500); s.fall(); break
      default:
    }
  }
}
</script>
