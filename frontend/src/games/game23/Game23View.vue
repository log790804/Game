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
import { answering, CARDS, createSim, RULES, thinking } from './sim'

const settings = useSettings()
const myTurn = (sim, i) => answering(sim) && sim.turn.by === i
// 對手剛按下搶答的那一瞬間，還能用優先牌插隊
const steal = (sim, i) => sim.mode === 'buzz' && sim.turn.kind === 'buzz' && sim.turn.by !== i && !sim.players[i].lock && sim.players[i].hand.includes('first')

const DENY = {
  lock: '這回合不能搶答', clear: '他是清白的', open: '這句已經知道真假了', once: '這案拆穿過了，只能指出兇手', dare: '對手這回合不能作答', empty: '技能牌用完了'
}

const game = {
  id: 'game23',
  title: '偵探對決',
  theme: { pixel: true, page: '#241542', chip: '#4a2f78' },
  portraits: [1, 2].map((i) => assetUrl(`/assets/G23/pixel/face${i}.png`)),
  heading: '12 個嫌疑人，8 句證詞，誰在說謊？',
  blurb: '證人說的話有真有假，一開始就會公布總共有幾句假話。比對嫌疑人，想通了就搶答；答錯會少一回合搶答權！',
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
    ['move', '移動游標，比對嫌疑人和證詞'],
    ['power', '搶答；搶到後再按一次，指出兇手或一句假話'],
    ['attack', '畫記號：劃掉嫌疑人，或標記可疑的證詞'],
    ['skip', '點一下換技能牌，按住出牌']
  ],
  solo: {
    goal: '八句證詞裡有幾句是假的會先公布，比電腦先找出兇手',
    strip: { maxWidth: '58%', bottom: '0.3cqh' }, // 蓋住下方按鍵說明就好，不擋住案情
    keys: { left: 'left', right: 'right', up: 'up', down: 'down', power: 'space a', attack: 's', skip: 'f' },
    controls: [
      ['up down left right', '移動游標'],
      ['space a', '搶答：搶到後再按一次，指出兇手或一句假話'],
      ['s', '記號：劃掉嫌疑人，或標記可疑的證詞'],
      ['f', '換技能牌，按住出牌'],
      ['1 2 3', '直接打出那張技能牌']
    ],
    note: '也可以全用滑鼠：移過去比對，左鍵搶答與作答，右鍵畫記號，點技能牌就出牌。'
  },
  tips: [
    '先找互相矛盾的證詞，例如「是貓」和「是兔」：兩句不可能都是真的，其中至少有一句假話。',
    '拿一位嫌疑人比對全部證詞，數數看有幾句不符合。句數剛好等於公布的假話數，他就可能是兇手。',
    '「第 3 句是假話」這種證詞要連著看：它是真的，第 3 句就是假的；它是假的，第 3 句就是真的。',
    `最後一回合前破案，對手扣 ${RULES.early} 滴血；最後一回合只扣 ${RULES.late} 滴。沒把握時要賭還是要等，自己決定。`,
    `搶答時也可以指出一句假話，答對讓對手扣 ${RULES.lie} 滴血，每件案子一次。`,
    '答錯會少一回合搶答權：這回合剩下的時間和下一回合都不能搶答，對手可以慢慢想。',
    `優先搶答：${CARDS[0].long}。`,
    `激將：${CARDS[1].long}。`,
    '查證的結果兩個人都看得到。等自己只差一步時再用，才不會幫到對手。',
    '記號和游標對手都看得到。故意劃掉你真正懷疑的人，再用激將逼他作答，他就容易上當。'
  ],
  createSim: (o) => createSim({ ...o, solo: !!o.solo, grade: 'solo' in o ? settings.grade : 'normal' }),
  createBot,
  soloLapse: () => ({ easy: 0.6, normal: 0.45, hard: 0.3 })[settings.grade],
  createView: createScene,
  touch: {
    blurb: '證人的話有真有假，總共有幾句假話會先公布。比電腦早一步想通，搶先作答！',
    help: [['比對', '點嫌疑人或證詞，移動你的游標'], ['搶答', '搶到後點兇手或一句假話，再按確定'], ['答錯', '少一回合搶答權'], ['技能牌', '點左下角的牌選好，再按出牌']],
    buttons: [
      { keys: ['power'], text: (sim, i) => (myTurn(sim, i) ? '確定' : sim.players[i].armed ? '查這句' : '搶答'), show: (sim, i) => thinking(sim) || myTurn(sim, i), lit: (sim, i) => myTurn(sim, i) || (thinking(sim) && !sim.players[i].lock) },
      { keys: ['attack'], text: '記號', show: (sim) => thinking(sim) || answering(sim) },
      { keys: ['play'], text: (sim, i) => (steal(sim, i) ? '插隊' : '出牌'), show: (sim, i) => (thinking(sim) && sim.players[i].hand.length > 0) || steal(sim, i), lit: (sim, i) => sim.players[i].armed || steal(sim, i) }
    ]
  },
  hud: (sim) => ({
    clock: sim.phase === 'fight' && (answering(sim) || thinking(sim)) ? Math.ceil(sim.left) : '',
    hurry: sim.left <= 5,
    plates: sim.players.map((p) => ({ value: p.hp, heat: (RULES.hp - p.hp) * 30, hp: p.hp, hpMax: RULES.hp, hpCells: RULES.hp }))
  }),
  result: (sim) => {
    const [a, b] = sim.players
    const row = (label, key) => ({ label, a: a.stats[key], b: b.stats[key] })
    return {
      scores: [a.hp, b.hp],
      rows: [{ label: '剩餘血量', a: a.hp, b: b.hp }, row('破案', 'solved'), row('拆穿假話', 'exposed'), row('用掉的技能牌', 'cards'), row('激將成功', 'dared'), row('答錯', 'wrong')]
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
      case 'choose': tone({ f: 620, t: 0.03, type: 'triangle', v: 0.09 }); break
      case 'reveal':
        for (let k = 0; k < 2; k += 1) { hiss({ t: 0.18, v: 0.35, f: 3400, to: 900, at: 0.4 + k * 0.75 }); tone({ f: 330 + k * 110, to: 660 + k * 110, t: 0.2, type: 'triangle', v: 0.2, at: 0.55 + k * 0.75 }) }
        break
      case 'buzz':
        cutin(e.id, e.steal ? '優先插隊！' : { buzz: '搶答！', first: '優先搶答！', dare: '被激將了！' }[e.kind])
        s.clash()
        ;[880, 1175].forEach((f, i) => tone({ f, t: 0.3, type: 'square', v: 0.12, at: i * 0.09 }))
        rumble(e.id, 0.6, 180)
        break
      case 'answer': s.go(); break
      case 'card': hiss({ t: 0.35, v: 0.35, f: 900, to: 6000 }); tone({ f: 260, to: 1040, t: 0.35, type: 'triangle', v: 0.2 }); [784, 988, 1319].forEach((f, i) => tone({ f, t: 0.22, type: 'triangle', v: 0.12, at: 0.3 + i * 0.07 })); break
      case 'arm': tone({ f: e.on ? 700 : 420, t: 0.08, type: 'triangle', v: 0.14 }); break
      case 'free': tone({ f: 660, to: 990, t: 0.15, type: 'triangle', v: 0.12 }); break
      case 'check':
        for (let k = 0; k < 14; k += 1) tone({ f: 700 + (k % 3) * 160, t: 0.05, type: 'square', v: 0.05, at: 1.1 + k * 0.08 })
        break
      case 'checked': tone({ f: 170, to: 60, t: 0.25, v: 0.6 }); tone({ f: e.right ? 523 : 1046, t: 0.3, type: 'triangle', v: 0.18 }); s.parry(); break
      case 'miss': s.guardBreak(); say(e.dared ? '激將成功！' : '來不及了！', 'small', 1100); rumble(e.id, 0.8, 260); break
      case 'move': tone({ f: e.id ? 700 : 560, t: 0.025, type: 'triangle', v: 0.06 }); break
      case 'mark': tone({ f: e.on ? 520 : 380, to: e.on ? 760 : 300, t: 0.07, type: 'square', v: 0.07 }); break
      case 'deny':
        tone({ f: 150, t: 0.12, type: 'square', v: 0.1 })
        if (DENY[e.why]) say(DENY[e.why], 'small', 900)
        break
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
        say(e.dared ? '中了激將！' : '冤枉好人！', 'small', 1200)
        rumble(e.by, 0.9, 300)
        break
      case 'expose': cutin(e.id, '這句是假的！'); hiss({ t: 0.9, v: 0.2, f: 500, to: 5000 }); tone({ f: 300, to: 900, t: 1, type: 'triangle', v: 0.14 }); break
      case 'exposed':
        if (e.right) { s.parry(); s.boom(); slowMo(0.4, 0.3); say('拆穿！', 'hot', 900); rumble(1 - e.by, 0.9, 260) } else { s.guardBreak(); say('那句是真話', 'small', 1100); rumble(e.by, 0.7, 220) }
        break
      case 'think': if (e.last) { say('最後一回合！', 'small', 1100); s.go() } else tone({ f: 440, to: 660, t: 0.12, type: 'triangle', v: 0.12 }); break
      case 'solved': say(`${names[e.by]}破案！`, 'small', 1500); break
      case 'cold': say('兇手逃走了！', 'small', 1500); s.fall(); break
      default:
    }
  }
}
</script>
