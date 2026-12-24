<template>
  <ArcadeGame class="tower" :game="game" />
</template>

<script setup>
import { withKey } from '@/shared/arcade/solo'
import ArcadeGame from '@/shared/arcade/ArcadeGame.vue'
import { isTouch } from '@/shared/touch/device'
import { createSim, RULES } from './sim'
import { createBot } from './bot'
import { createScene } from './render/scene'
import { picture } from './render/art'

const READY = (i) => (isTouch ? '搶樓可用' : withKey('搶樓', i, ['G', '/'], 'D'))
// 連續完美時一路往上的五聲音階
const SCALE = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568]

const game = {
  id: 'game03',
  title: '高樓疊疊樂',
  heading: '疊得高，還要守得住',
  blurb: `${RULES.seconds} 秒內蓋得比較高的人獲勝。疊得準就能丟鐵球砸對手，甚至直接搶走對手的樓層。`,
  goText: '開工！',
  overText: '完工！',
  portraits: [picture('hat0'), picture('hat1')],
  gaugeName: '工程能量',
  theme: { pixel: true, page: '#2a1d47', chip: '#4a3a86' },
  controls: [
    ['left right', '移動吊車'],
    ['attack', '放下樓層（按下也可以）'],
    ['up', '收起這塊，換成備用樓層'],
    ['power', `丟鐵球（能量 ${RULES.ballCost}）`],
    ['power', '鐵球飛來時：揮錘打回去'],
    ['power', '能量全滿：搶對手的樓層']
  ],
  solo: {
    keys: { left: 'left', right: 'right', jump: 'up f', down: 'down', attack: 'space a', power: 's d' },
    controls: [
      ['left right', '移動吊車'],
      ['space a', '放下樓層'],
      ['up', '換備用樓層，把手上這塊收起來'],
      ['f', '換備用樓層'],
      ['s', `丟鐵球（能量 ${RULES.ballCost}）；鐵球飛來時揮錘打回去`],
      ['d', '能量全滿：搶對手的樓層']
    ]
  },
  tips: [
    '看樓頂的影子，那是現在放手會落下的位置。影子變綠就是完美。',
    `完美落地會把歪掉的樓拉直。連續 ${RULES.bonusEvery} 次完美，免費加蓋一層。`,
    '樓的重心偏出去會開始倒數。照提示往另一邊補一層，就能救回來。',
    '鐵球飛來時，等外圈縮到球的大小再揮錘。每次回擊球都更快，兩回合後威力也會增加。',
    '鋼骨樓層會把樓拉直，還能擋下一次鐵球。先收進備用，鐵球飛來或快倒時再換出來。',
    '中間的縮圖是兩棟樓的全貌，閃白的地方就是快倒的接縫。',
    '搶樓時雙方狂按放下鍵。防守方按得比較多就能守住，還會把樓拉直。',
    '黃金樓層出現時，先成功疊上去的人多得一層。',
    '往擺動的反方向推吊車，可以讓樓層晃得小一點。'
  ],
  createSim,
  // 電腦對手調弱：實際表現約為調整前的八成
  createBot: (id, o) => createBot(id, { ...o, level: o.level * 0.78 }),
  createView: createScene,
  touch: {
    stick: true,
    help: [['搖桿', '左右移動吊車'], ['放下', '放下手上的樓層'], ['換', '收起這塊，換成備用樓層'], ['鐵球', '能量夠就能砸對手；飛來時變成揮錘'], ['搶樓', '能量全滿時，搶走對手的樓層'], ['狂按', '搶樓時狂按放下鍵']],
    buttons: [
      { keys: ['attack'], text: (sim) => (sim.tug ? '狂按！' : '放下'), lit: (sim) => !!sim.tug },
      {
        keys: ['power'],
        text: (sim, i) => (sim.ball?.to === i ? '揮錘' : sim.players[i].gauge >= 100 ? '搶樓' : '鐵球'),
        lit: (sim, i) => sim.ball?.to === i || (!sim.ball && sim.players[i].gauge >= RULES.ballCost)
      },
      { keys: ['jump'], text: '換' }
    ]
  },
  hud: (sim) => ({
    clock: Math.ceil(sim.sudden ? sim.suddenLeft : sim.left),
    hurry: sim.rush,
    plates: sim.players.map((p, i) => ({ value: p.score, unit: '層', heat: Math.min(140, p.combo * 35), gauge: Math.floor(p.gauge), ready: READY(i) }))
  }),
  result: (sim) => {
    const [a, b] = sim.players
    const row = (label, key) => ({ label, a: a.stats[key], b: b.stats[key] })
    return {
      scores: [a.score, b.score],
      rows: [{ label: '最後樓高', a: a.score, b: b.score }, row('完美落地', 'perfect'), row('最長連續完美', 'best'), row('打回鐵球', 'bats'), row('鋼骨擋下', 'blocks'), row('搶到的樓層', 'stolen'), row('失去的樓層', 'lost')]
    }
  },
  onEvent(e, { say, sfx: s, slowMo, rumble, audio }) {
    const { tone, hiss } = audio
    switch (e.type) {
      case 'drop': tone({ f: 420, to: 180, t: 0.16, type: 'triangle', v: 0.12 }); hiss({ t: 0.05, v: 0.12, f: 3000 }); break
      case 'land':
        // 水泥落地的重量感：低頻撞擊加碎石聲
        tone({ f: 125, to: 42, t: 0.17, v: 0.55 })
        hiss({ t: 0.1, v: 0.26, f: 900, to: 220 })
        if (e.grade === 'perfect') {
          const f = SCALE[Math.min(SCALE.length - 1, e.combo - 1)]
          tone({ f, t: 0.28, type: 'triangle', v: 0.26 })
          tone({ f: f * 1.5, t: 0.24, type: 'triangle', v: 0.15, at: 0.06 })
          rumble(e.id, 0.5, 70)
        } else {
          if (e.grade === 'ok') tone({ f: 190, to: 150, t: 0.12, type: 'square', v: 0.06 })
          rumble(e.id, 0.25, 50)
        }
        break
      case 'bonus': [784, 1047, 1319, 1568].forEach((f, i) => tone({ f, t: 0.18, type: 'square', v: 0.09, at: 0.1 + i * 0.06 })); break
      case 'hold': tone({ f: 520, to: 780, t: 0.09, type: 'square', v: 0.08 }); tone({ f: 780, to: 1040, t: 0.09, type: 'square', v: 0.07, at: 0.07 }); break
      case 'steel': [310, 466, 932].forEach((f, i) => tone({ f, to: f * 0.98, t: 0.4 - i * 0.08, type: 'triangle', v: 0.16, at: i * 0.02 })); hiss({ t: 0.12, v: 0.2, f: 5000 }); break
      case 'block': s.parry(); tone({ f: 233, to: 180, t: 0.5, type: 'triangle', v: 0.3 }); slowMo(0.4, 0.2); rumble(e.id, 0.6, 160); break
      case 'mark': [659, 784, 1047, 1319].forEach((f, i) => tone({ f, t: 0.2, type: 'square', v: 0.09, at: i * 0.07 })); break
      case 'lead': tone({ f: 587, to: 880, t: 0.16, type: 'square', v: 0.08 }); break
      case 'miss': tone({ f: 330, to: 90, t: 0.35, type: 'sawtooth', v: 0.12 }); if (e.graze) s.hit(0.3); break
      case 'danger': [0, 0.14, 0.28].forEach((at) => tone({ f: 740, to: 700, t: 0.09, type: 'square', v: 0.1, at })); break
      case 'saved': s.parry(); break
      case 'collapse':
        s.boom()
        hiss({ t: 0.7, v: 0.4, f: 1600, to: 200, at: 0.08 })
        if (e.why === 'tilt') slowMo(0.4, 0.4)
        rumble(e.id, 1, 320)
        break
      case 'throw': s.bigSwing(); tone({ f: 700, to: 300, t: 0.4, type: 'triangle', v: 0.12 }); break
      case 'swing': s.swing(); break
      case 'bat':
        s.hit(0.5 + Math.min(0.4, e.rally * 0.08))
        tone({ f: 620 + e.rally * 90, to: 480, t: 0.2, type: 'square', v: 0.12 })
        if (e.perfect) { s.parry(); slowMo(0.35, 0.16) }
        rumble(e.id, 0.7, 110)
        break
      case 'ballHit': s.hit(1); if (e.power > 1) slowMo(0.3, 0.4); break
      case 'gaugeFull': s.full(); break
      case 'deny': tone({ f: 170, to: 140, t: 0.08, type: 'square', v: 0.06 }); break
      case 'tug': s.superStart(); break
      case 'pull': tone({ f: 240 + e.n * 22, t: 0.05, type: 'square', v: 0.07 }); rumble(e.id, 0.3, 40); break
      case 'steal': s.boom(); s.item(); rumble(1 - e.id, 1, 260); break
      case 'tugHold': s.guardBreak(); s.parry(); rumble(e.id, 0.7, 180); break
      case 'goldStart': say('黃金樓層！先疊先贏', 'small', 1200); s.item(); break
      case 'gold': [1047, 1319, 1568, 2093].forEach((f, i) => tone({ f, t: 0.22, type: 'triangle', v: 0.18, at: i * 0.05 })); break
      case 'rush': say('最後衝刺！', 'hot', 1300); audio.setHot(true); s.go(); break
      case 'sudden': say('先完美的人贏！', 'small', 1700); s.go(); break
      default:
    }
  }
}
</script>

<style scoped>
/* 視窗偏矮時維持 16:9，不讓舞台變扁而切掉樓頂（84px 與共用外殼的舞台高度一致） */
.tower :deep(.stage) { max-width: min(1500px, calc((100vh - 84px) * 16 / 9)); }
</style>
