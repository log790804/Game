<template>
  <ArcadeGame :game="game" />
</template>

<script setup>
import ArcadeGame from '@/shared/arcade/ArcadeGame.vue'
import { assetUrl } from '@/utils/assetUrl'
import { STAGES } from './beasts'
import { createBot } from './bot'
import { createPointerInput } from './pointer'
import { createView } from './render/view'
import { createSim, nextPair, RULES } from './sim'

const DENY = { pair: '沒有兩隻一樣的，再等一下', top: '四階是最強的，直接召喚吧', empty: '這格是空的', crowd: '戰場滿了，先等一下' }
const pct = (p) => Math.ceil((p.hp / RULES.hp) * 100)

const game = {
  id: 'game25',
  title: '合成召喚大戰',
  theme: { pixel: true, page: '#241542', chip: '#4a2f78' },
  portraits: [1, 2].map((i) => assetUrl(`/assets/G25/pixel/face${i}.png`)),
  heading: '合成進化，召喚攻塔！',
  blurb: '怪獸會自動掉到你的合成盤。兩隻一樣的合成一隻更強的，最高四階；再召喚到上面的戰場，打倒對面的塔。',
  goText: '開始合成！',
  overText: '塔倒了！',
  keys: [
    { left: ['KeyA'], right: ['KeyD'], down: ['KeyS'], up: ['KeyW'], attack: ['KeyF'], power: ['KeyG'] },
    { left: ['ArrowLeft'], right: ['ArrowRight'], down: ['ArrowDown'], up: ['ArrowUp'], attack: ['Period', 'Numpad1'], power: ['Slash', 'Numpad2'] }
  ],
  keyNames: [{ move: 'W A S D', attack: 'F', power: 'G' }, { move: '↑ ↓ ← →', attack: '.', power: '/' }],
  pad: { attack: [0, 2], power: [1, 3] },
  createInput: createPointerInput,
  controls: [
    ['move', '在合成盤上選怪獸'],
    ['attack', '合成：把一樣的兩隻合成高一階，按住會一直合'],
    ['power', '召喚：把選到的怪獸派上戰場']
  ],
  duoStrip: { top: '20cqh', bottom: 'auto' }, // 放在戰場上，開場時還沒有怪獸，不擋合成盤
  solo: {
    goal: '把一樣的怪獸合成進化，再召喚出去打倒電腦的塔',
    strip: { top: '20cqh', bottom: 'auto' },
    keys: { left: 'left', right: 'right', up: 'up', down: 'down', attack: 'space a', power: 's d' },
    controls: [
      ['left right up down', '選怪獸'],
      ['space a', '合成：把一樣的兩隻合成高一階，按住會一直合'],
      ['s d', '召喚：把選到的怪獸派上戰場']
    ],
    note: '也可以全用滑鼠：把怪獸拖到一樣的上面合成，拖到戰場上召喚。'
  },
  tips: [
    '只按兩顆鍵也能玩：合成鍵會自動找一對來合，召喚鍵會派出選到的怪獸，派完自動換下一隻最強的。',
    '框線最亮、在跳動的那兩隻，就是按下合成會合的一對。想先合別的，用方向鍵選。',
    '一隻二階比兩隻一階更強，四階還會放出蓋滿戰場的大招。但是存太久，塔會先被打爆。',
    '石龜和霜鹿是防禦型，先派牠們擋在前面，後面的雷鳥和龍才能安心輸出。',
    '紫色的龍打塔特別痛；雷鳥射得最遠，但是很脆弱。',
    '合成盤滿了就不會再掉怪獸。快滿時先派幾隻弱的出去。',
    '塔的血量掉到三分之二和三分之一時會怒吼，震退敵人，並送你一隻二階怪獸，可以趁機反攻。',
    `最後 ${RULES.late} 秒怪獸掉得更快。時間到時，塔剩比較多血的人獲勝。`
  ],
  createSim,
  createBot,
  createView,
  touch: {
    blurb: '把一樣的怪獸拖在一起，合成更強的一隻，最高四階；再拖到上面的戰場，打倒電腦的塔。',
    goal: '把一樣的怪獸拖在一起進化，再拖到戰場打倒電腦的塔',
    help: [['拖到一樣的', '兩隻合成一隻，進化一階'], ['拖到戰場', '召喚出去，自己走去打塔'], ['合成鍵', '自動找一對來合，按住會一直合'], ['召喚鍵', '派出選到的那一隻']],
    buttons: [
      { keys: ['attack'], text: '合成', lit: (sim, i) => !!nextPair(sim.players[i]) },
      { keys: ['power'], text: '召喚', lit: (sim, i) => (sim.players[i].board[sim.players[i].at]?.stage ?? 0) > 1 }
    ]
  },
  hud: (sim) => ({
    clock: Math.ceil(sim.left),
    hurry: sim.left <= 20,
    plates: sim.players.map((p) => ({ value: pct(p), unit: '%', heat: 100 - pct(p), hp: p.hp, hpMax: RULES.hp }))
  }),
  result: (sim) => {
    const [a, b] = sim.players
    const row = (label, key) => ({ label, a: Math.round(a.stats[key]), b: Math.round(b.stats[key]) })
    return { scores: [pct(a), pct(b)], rows: [{ label: '塔剩餘 %', a: pct(a), b: pct(b) }, row('合成', 'merges'), row('召喚', 'summons'), row('最高階', 'best'), row('四階登場', 'king'), row('打倒怪獸', 'kills')] }
  },
  onEvent(e, { say, sfx: s, audio, slowMo, rumble, names, sim }) {
    const { tone, hiss } = audio
    const notes = (list, o = {}) => list.forEach((f, i) => tone({ f, t: 0.16, type: 'triangle', v: 0.15, at: i * 0.055, ...o }))
    switch (e.type) {
      case 'move': tone({ f: e.id ? 700 : 560, t: 0.025, type: 'triangle', v: 0.06 }); break
      case 'drop': tone({ f: 420, to: 300, t: 0.05, type: 'triangle', v: 0.05 }); break
      case 'deny': tone({ f: 160, t: 0.1, type: 'square', v: 0.08 }); if (DENY[e.why] && !(e.id && names[1] === '電腦')) say(DENY[e.why], 'small', 700); break
      // 階級越高、連續合成越多次，音越高
      case 'merge': {
        const up = 2 ** ((Math.min(e.chain, 8) - 1) / 12)
        notes([523, 659, 784, 1046, 1318].slice(0, e.stage + 1).map((f) => f * up))
        if (e.stage === STAGES) { s.full(); hiss({ t: 0.5, v: 0.2, f: 900, to: 6000 }) }
        rumble(e.id, 0.15 + e.stage * 0.12, 80)
        break
      }
      case 'summon': hiss({ t: 0.25, v: 0.2, f: 500, to: 3200 }); tone({ f: 200, to: 420 + e.stage * 120, t: 0.22, type: 'sawtooth', v: 0.08 }); if (e.stage === STAGES) { s.superStart(); s.boom(); rumble(e.id, 0.8, 260) } break
      case 'skill': if (e.stage === STAGES) s.superStart(); else if (e.stage === 3) tone({ f: 260, to: 900, t: 0.35, type: 'sawtooth', v: 0.09 }); break
      case 'bite': hiss({ t: 0.06, v: 0.1, f: 1500, to: 500 }); break
      case 'claw': s.swing(); tone({ f: 420, to: 120, t: 0.1, type: 'sawtooth', v: 0.08 }); break
      case 'rush': s.bigSwing(); hiss({ t: 0.5, v: 0.35, f: 500, to: 2200 }); break
      case 'impact': if (e.big) s.boom(); else { hiss({ t: 0.25, v: 0.35, f: 1100, to: 120, type: 'lowpass' }); tone({ f: 150, to: 45, t: 0.22, v: 0.35 }) } break
      case 'quake': tone({ f: 110, to: 38, t: 0.35, v: 0.5 }); hiss({ t: 0.3, v: 0.25, f: 500, to: 100, type: 'lowpass' }); break
      case 'spike': tone({ f: 300 + e.k * 70, to: 90, t: 0.12, type: 'square', v: 0.09 }); hiss({ t: 0.08, v: 0.2, f: 2600 }); break
      case 'peakLand': s.boom(); s.ko(); slowMo(0.45, 0.25); break
      case 'arc': case 'thunder': hiss({ t: 0.16, v: 0.24, f: 5200, to: 700 }); tone({ f: 1300, to: 90, t: 0.14, type: 'sawtooth', v: 0.08 }); break
      case 'cage': hiss({ t: 0.8, v: 0.3, f: 200, to: 90, type: 'lowpass' }); break
      case 'frost': case 'ward': notes([1568, 2093, 2637], { v: 0.09, t: 0.4 }); hiss({ t: 0.4, v: 0.12, f: 6000 }); break
      case 'aurora': notes([523, 784, 1046, 1568, 2093], { t: 0.7, v: 0.1, at: undefined }); break
      case 'zero': s.guardBreak(); notes([2637, 2093, 3136], { v: 0.1, t: 0.5 }); slowMo(0.45, 0.25); break
      case 'breath': hiss({ t: 0.55, v: 0.32, f: 600, to: 1700, q: 0.5 }); break
      case 'gem': tone({ f: 900 - e.k * 160, to: 80, t: 0.25, type: 'square', v: 0.09 }); hiss({ t: 0.22, v: 0.3, f: 1500, to: 150, type: 'lowpass' }); break
      case 'hole': tone({ f: 60, to: 260, t: 1.4, type: 'sawtooth', v: 0.15 }); hiss({ t: 1.4, v: 0.2, f: 200, to: 1800 }); break
      case 'nova': s.boom(); s.ko(); slowMo(0.4, 0.3); break
      case 'shield': tone({ f: 880, to: 1320, t: 0.12, type: 'triangle', v: 0.05 }); break
      case 'die': tone({ f: 420 - e.stage * 60, to: 70, t: 0.12 + e.stage * 0.06, type: 'square', v: 0.05 + e.stage * 0.015 }); break
      case 'tower': tone({ f: 190, to: 80, t: 0.07, v: 0.18 }); if (e.big) { s.hit(0.6); rumble(e.id, 0.5, 120) } break
      case 'rage': s.boom(); s.guardBreak(); rumble(e.id, 1, 350); break
      case 'hot': say('最後一分鐘！', 'small', 1200); s.go(); audio.setHot(true); break
      case 'fall': s.ko(); s.boom(); slowMo(0.25, 0.9); rumble(e.id, 1, 500); break
      default:
    }
    if (sim.phase === 'over') audio.setHot(false)
  }
}
</script>
