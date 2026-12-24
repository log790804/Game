<template>
  <ArcadeGame :game="game" />
</template>

<script setup>
import ArcadeGame from '@/shared/arcade/ArcadeGame.vue'
import { isTouch } from '@/shared/touch/device'
import { assetUrl } from '@/utils/assetUrl'
import { createSim, CARDS, RULES } from './sim'
import { createBot } from './bot'
import { createPointerInput } from './pointer'
import { createView } from './render/view'

const icon = (c) => assetUrl(`/assets/G22/pixel/card_${c}.png`)
const active = (p) => Object.keys(CARDS).filter((k) => p.fx[k] > 0)

const game = {
  id: 'game22',
  title: '找不同',
  theme: { pixel: true, page: '#1e1440', chip: '#4a3486' },
  portraits: [1, 2].map((i) => assetUrl(`/assets/G22/pixel/face${i}.png`)),
  heading: '兩張圖，五處不同',
  blurb: `兩人的題目一樣，先找到就搶走。${RULES.diffs} 處裡先找到 ${RULES.need} 處就拿下這張圖，先拿下 ${RULES.wins} 張獲勝。`,
  goText: '開始找！',
  overText: '眼力冠軍！',
  keys: [
    { left: ['KeyA'], right: ['KeyD'], down: ['KeyS'], up: ['KeyW'], attack: ['KeyF'], power: ['KeyG'] },
    { left: ['ArrowLeft'], right: ['ArrowRight'], down: ['ArrowDown'], up: ['ArrowUp'], attack: ['Period', 'Numpad1'], power: ['Slash', 'Numpad2'] }
  ],
  keyNames: [{ move: 'W A S D', attack: 'F', power: 'G' }, { move: '↑ ↓ ← →', attack: '.', power: '/' }],
  pad: { attack: [0, 2], power: [1, 3] },
  createInput: createPointerInput,
  controls: [
    ['move', '移動放大鏡，按住越走越快'],
    ['attack', '圈出不同的地方，圈上下哪一張都可以'],
    ['power', '丟出干擾卡（每找到一處拿一張）']
  ],
  duoStrip: { top: '1cqh', bottom: 'auto' }, // 開場比分都是 0，蓋住比分比蓋住圖片好
  solo: {
    goal: '上下兩張圖有五處不同，比電腦先找到三處',
    keys: { left: 'left', right: 'right', up: 'up', down: 'down', attack: 'space a', power: 'd s' },
    controls: [
      ['up down left right', '移動放大鏡，按住越走越快'],
      ['space a', '圈出不同的地方'],
      ['d', '丟出干擾卡（每找到一處拿一張）']
    ],
    note: '用滑鼠更快：直接點不同的地方，按右鍵丟干擾卡。'
  },
  tips: [
    '兩人對戰時兩邊都用鍵盤；單人練習可以直接用滑鼠點，按右鍵丟干擾卡，或用方向鍵、空白鍵與 D。',
    '點錯會暫停一下，連續點錯會停更久，看準再出手。',
    '不同可能是少了東西、換了顏色、樣子變了、左右相反，或是挪了位置。',
    '畫面被霧蓋住時，移動放大鏡就能擦掉。',
    '熄燈時只看得到放大鏡旁邊，慢慢掃過去比較快。',
    '看到「有一處是假的」就要小心：被改的那一件點下去會上當，暫停更久。',
    '對方的干擾正飛過來時，馬上丟出自己的卡，兩張會在空中抵銷。',
    `${RULES.hintAfter} 秒沒人找到，畫面會出現越縮越小的光圈，答案就在裡面。`,
    '輸掉一張圖的人，下一張一開始就有一張干擾卡。'
  ],
  createSim: (o) => Object.assign(createSim({ ...o, touch: isTouch }), { solo: !!o.solo }),
  createBot,
  createView,
  touch: {
    blurb: `左右兩張圖有 ${RULES.diffs} 處不同，和電腦比誰先找到。先找到 ${RULES.need} 處拿下一張圖，先拿下 ${RULES.wins} 張獲勝。`,
    goal: '左右兩張圖有五處不同，比電腦先找到三處',
    help: [['點一下', '圈出不同的地方，點左圖或右圖都可以'], ['按住滑動', '移動放大鏡，可以擦掉霧、照亮暗處'], ['干擾卡', '找到一處就拿一張，按右下角丟給電腦'], ['點錯', '會暫停一下，看準再點']],
    buttons: [{ keys: ['power'], text: (sim, i) => CARDS[sim.players[i].cards[0]]?.name ?? '', icon: (sim, i) => (sim.players[i].cards[0] ? icon(sim.players[i].cards[0]) : ''), show: (sim, i) => sim.players[i].cards.length > 0, lit: () => true }]
  },
  hud: (sim) => ({
    clock: '',
    plates: sim.players.map((p) => {
      const on = active(p)
      return { value: p.finds, unit: `/${RULES.need}`, heat: p.finds * 45, gauge: null, pips: p.wins, pipsMax: RULES.wins, note: p.stun > 0 ? '點錯了，暫停中' : on.length ? `中了：${CARDS[on[0]].name}` : `拿下 ${p.wins} 張圖` }
    })
  }),
  result: (sim) => {
    const [a, b] = sim.players
    const row = (label, key) => ({ label, a: a.stats[key], b: b.stats[key] })
    // 結算表把數字大的標亮，所以每一列都用「越大越好」的項目
    const sure = (p) => Math.round((p.stats.finds / Math.max(1, p.stats.finds + p.stats.misses)) * 100)
    return { scores: [a.wins, b.wins], rows: [{ label: '拿下圖片', a: a.wins, b: b.wins }, row('找到', 'finds'), { label: '準確率 %', a: sure(a), b: sure(b) }, row('丟出干擾', 'casts'), { label: '騙到對手', a: b.stats.fooled, b: a.stats.fooled }] }
  },
  onEvent(e, { say, sfx: s, audio, combo, cutin, slowMo, rumble, names, sim }) {
    const { tone, hiss } = audio
    switch (e.type) {
      case 'open': hiss({ t: 0.5, v: 0.2, f: 700, to: 4200 }); [392, 523, 659, 784].forEach((f, i) => tone({ f, t: 0.16, type: 'triangle', v: 0.12, at: i * 0.07 })); break
      case 'hunt': if (sim.round) say('找！', 'start', 600); s.go(); audio.setHot(sim.players.some((p) => p.wins === RULES.wins - 1)); break
      case 'find':
        ;[659, 880, 1174, 1568].slice(0, 2 + e.n).forEach((f, i) => tone({ f, t: 0.22, type: 'triangle', v: 0.2, at: i * 0.055 }))
        s.hit(0.35)
        if (e.chain > 1) combo(e.id, e.chain, '連找')
        rumble(e.id, 0.5, 120)
        break
      case 'miss': if (e.fooled) { s.guardBreak(); say('上當了！', 'small', 900) } else { tone({ f: 220, to: 110, t: 0.25, type: 'square', v: 0.12 }); tone({ f: 165, to: 80, t: 0.3, type: 'square', v: 0.1, at: 0.08 }) } rumble(e.id, 0.6, 200); break
      case 'again': case 'empty': tone({ f: 200, t: 0.07, type: 'square', v: 0.07 }); break
      case 'wake': tone({ f: 500, to: 760, t: 0.1, type: 'triangle', v: 0.12 }); break
      case 'wipe': hiss({ t: 0.18, v: 0.2, f: 2600, to: 900 }); break
      case 'card': s.item(); break
      case 'cast': s.bigSwing(); tone({ f: 420, to: 1200, t: 0.4, type: 'sawtooth', v: 0.09 }); break
      case 'clash': s.clash(); s.parry(); slowMo(0.35, 0.3); rumble(0, 0.8, 180); rumble(1, 0.8, 180); break
      case 'strike':
        s.boom()
        if (e.card === 'fog') hiss({ t: 1, v: 0.25, f: 500, to: 1600 })
        if (e.card === 'dark') tone({ f: 600, to: 60, t: 0.6, type: 'triangle', v: 0.25 })
        if (e.card === 'mirror') [900, 700, 900, 1200].forEach((f, i) => tone({ f, t: 0.1, type: 'triangle', v: 0.14, at: i * 0.07 }))
        if (e.card === 'mosaic') for (let i = 0; i < 6; i += 1) tone({ f: 1200 - i * 150, t: 0.05, type: 'square', v: 0.07, at: i * 0.05 })
        if (e.card === 'decoy') [330, 311, 294, 277].forEach((f, i) => tone({ f, t: 0.14, type: 'sawtooth', v: 0.09, at: i * 0.11 }))
        rumble(e.id, 0.9, 260)
        break
      case 'hint': s.full(); say('答案在光圈裡！', 'small', 1200); break
      case 'take': s.superStart(); s.ko(); cutin(e.id, e.last ? '眼力王！' : `${names[e.id]} 拿下！`); slowMo(0.35, 0.5); rumble(e.id, 0.9, 300); break
      case 'mouse': say('雙人對戰請用鍵盤', 'small', 900); break
      default:
    }
    if (sim.phase === 'over') audio.setHot(false)
  }
}
</script>

<style scoped>
:deep(.note) { grid-area: gauge; justify-self: stretch; white-space: nowrap; color: var(--gold); }
:deep(.plate-2 .note) { text-align: right; }
</style>
