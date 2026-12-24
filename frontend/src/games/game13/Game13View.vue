<template>
  <ArcadeGame :game="game" />
</template>

<script setup>
import ArcadeGame from '@/shared/arcade/ArcadeGame.vue'
import { assetUrl } from '@/utils/assetUrl'
import { createSim, RULES } from './sim'
import { createBot } from './bot'
import { createView } from './render/view'
import { createPointerInput } from './pointer'
import { playBeat } from './music'

const PLUCK = [293.66, 311.13, 392, 440, 466.16, 587.33, 622.25, 784]

const game = {
  id: 'game13',
  title: '五子棋',
  theme: { pixel: true, page: '#2a1636', chip: '#4a2a5e' },
  portraits: [1, 2].map((i) => assetUrl(`/assets/G13/pixel/face${i}.png`)),
  heading: '五子連線，靈石出擊',
  blurb: `先把五顆棋子連成一線的人贏一局，先拿 ${RULES.wins} 局獲勝。連成三或四會射出光彈，對手要抓準時機彈開。`,
  goText: '搶先手！',
  overText: '勝負已分！',
  gaugeName: '靈力',
  ownMusic: true,
  keys: [
    { left: ['KeyA'], right: ['KeyD'], down: ['KeyS'], up: ['KeyW'], attack: ['KeyF'], power: ['KeyG'], undo: ['KeyR'] },
    { left: ['ArrowLeft'], right: ['ArrowRight'], down: ['ArrowDown'], up: ['ArrowUp'], attack: ['Period', 'Numpad1'], power: ['Slash', 'Numpad2'], undo: ['Comma', 'Numpad3'] }
  ],
  keyNames: [
    { move: 'W A S D', attack: 'F', power: 'G', undo: 'R' },
    { move: '↑ ↓ ← →', attack: '.', power: '/', undo: ',' }
  ],
  pad: { attack: [0, 2], power: [1, 3], undo: [4, 5] },
  createInput: createPointerInput,
  controls: [
    ['move', '移動游標'],
    ['attack', '落子（也可用滑鼠點）'],
    ['power', '切換術法：封印、推石、破石'],
    ['attack', '對手回合：彈開光彈、預判落點'],
    ['power', '對手回合：催促'],
    ['undo', '剛落子後悔棋，每局一次']
  ],
  duoGoal: '先把五顆棋子連成一線；光彈飛來時按落子鍵彈開',
  solo: {
    goal: '先把五顆棋子連成一線；光彈飛來時按空白鍵彈開',
    strip: { maxWidth: '58%' }, // 開場按鍵列避開畫面上的資訊
    keys: { left: 'left', right: 'right', up: 'up', down: 'down', attack: 'space a', power: 's', undo: 'f' },
    controls: [
      ['up down left right', '移動游標'],
      ['space a', '落子（也可用滑鼠點）'],
      ['space a', '對手回合：彈開光彈、預判落點'],
      ['s', '切換術法；對手回合是催促'],
      ['f', '剛落子後悔棋，每局一次']
    ]
  },
  tips: [
    '開局搶先手：看棋子落回棋盤的瞬間按落子鍵，最接近的人先下，另一人得到靈力。',
    `連成三或四會射出光彈。圈縮到底時按落子鍵就能彈開並得到靈力；被打中的話，下一手會少 ${RULES.slow[0]} 到 ${RULES.slow[1]} 秒。`,
    '出招的人按住落子鍵可以晚一點放出光彈，騙對手太早出手。',
    `一局下到第 ${RULES.finale} 手還沒分出勝負，就進入決勝階段：除了五連，光彈先打中對手 ${RULES.finaleHits} 次也算贏。`,
    '下得快、連成三或四、擋住對手，都會累積靈力。',
    '封印（50）讓一個點三手之內誰都不能下，被活四逼住時可以救命。施術後仍然可以落子。',
    '推石（70）把對手一顆棋往對手那側推一格，後面有東西擋住就推不動。',
    '破石（100）打碎對手一顆棋子，留下的坑洞同樣封住三手。',
    '對手思考時按落子鍵標記一個點。對手真的下在那裡就會被看穿，靈力被你偷走；對手也看得到眼睛，所以也能拿來騙人。',
    `催促（${RULES.rushCost}）會大幅縮短對手這一手的時間，時間到就換人。`
  ],
  createSim,
  touch: {
    goal: '先把五顆棋子連成一線；光彈飛來時點畫面彈開',
    help: [['點棋盤', '第一下移動游標，再點同一格落子'], ['落子', '下在游標的位置'], ['點圖示', '選封印、推石或破石，再落子施放'], ['預判', '對手回合：猜對手會下哪裡'], ['光彈', '圈縮到底時點畫面就能彈開'], ['悔棋', '剛落子後可以收回，每局一次']],
    buttons: [
      { keys: ['attack'], text: (sim, i) => (sim.mode === 'volley' ? (sim.volley?.by === i ? '晚點放' : '彈開') : sim.mode === 'toss' ? '搶先手' : sim.turn !== i ? '預判' : sim.players[i].skill >= 0 ? '施放' : '落子'), lit: (sim, i) => sim.mode !== 'turn' || sim.turn === i },
      { keys: ['power'], text: '催促', show: (sim, i) => sim.mode === 'turn' && sim.turn !== i },
      { keys: ['undo'], text: '悔棋', show: (sim, i) => sim.undoable != null && sim.turn !== i }
    ],
    duo: {
      // 兩人共用一組按鍵：輪到誰就算誰按的；光彈飛來時算防守的人
      shared: (sim) => (sim.mode === 'volley' && sim.volley ? 1 - sim.volley.by : sim.turn),
      buttons: [{ keys: ['attack'], text: (sim, i) => (sim.mode === 'volley' ? '彈開' : sim.players[i].skill >= 0 ? '施放' : '落子'), show: (sim) => sim.mode !== 'toss' }]
    }
  },
  createBot,
  createView,
  hud: (sim) => ({
    clock: sim.phase === 'fight' && ['turn', 'settle', 'volley'].includes(sim.mode) ? Math.ceil(sim.left) : '',
    hurry: sim.left <= 5,
    plates: sim.players.map((p) => ({ value: Math.floor(p.gauge), heat: 0, gauge: Math.floor(p.gauge), ready: '破石可用', pips: p.wins, pipsMax: RULES.wins, note: sim.finale ? `被打中 ${p.hurt} / ${RULES.finaleHits}` : null }))
  }),
  result: (sim) => {
    const [a, b] = sim.players
    return {
      scores: [a.wins, b.wins],
      rows: [
        { label: '勝局', a: a.wins, b: b.wins },
        { label: '活三', a: a.stats.threes, b: b.stats.threes },
        { label: '四連以上', a: a.stats.fours, b: b.stats.fours },
        { label: '擋下攻勢', a: a.stats.blocks, b: b.stats.blocks },
        { label: '彈開光彈', a: a.stats.parries, b: b.stats.parries },
        { label: '看穿對手', a: a.stats.reads, b: b.stats.reads },
        { label: '使用術法', a: a.stats.skills, b: b.stats.skills }
      ]
    }
  },
  onEvent(e, { say, sfx: s, audio, cutin, slowMo, rumble, sim }) {
    const { tone, hiss } = audio
    switch (e.type) {
      case 'beat': playBeat(audio, e); break
      case 'move': tone({ f: 620, t: 0.025, type: 'triangle', v: 0.05 }); break
      case 'place': {
        // 木頭聲，連得越長音越高
        const at = 0.11
        hiss({ t: 0.03, v: 0.4, f: 2300, to: 900, at })
        tone({ f: 420, to: 150, t: 0.07, v: 0.5, at })
        tone({ f: 170, to: 75, t: 0.12, v: 0.35, at })
        tone({ f: PLUCK[Math.min(7, e.chain * 2 - 2 + (sim.ply % 2))], t: 0.4, type: 'triangle', v: 0.12, at })
        rumble(e.id, 0.2 + e.chain * 0.1, 60)
        break
      }
      case 'threat':
        for (let k = 0; k < e.n; k += 1) tone({ f: PLUCK[k + (e.n > 3 ? 3 : 1)], t: 0.35, type: 'triangle', v: 0.16, at: 0.14 + k * 0.05 })
        if (e.n > 3) { tone({ f: 150, to: 50, t: 0.35, v: 0.5, at: 0.12 }); rumble(1 - e.id, 0.6, 180) }
        if (e.double) { s.clash(); cutin(e.id, `${e.name}！`) }
        break
      case 'block': if (e.strong) s.parry(); else s.guard(); break
      case 'mark': tone({ f: 520, to: 780, t: 0.12, type: 'triangle', v: 0.14 }); break
      case 'launch': hiss({ t: 0.3, v: 0.3, f: 900, to: 4200 }); tone({ f: 300, to: 900, t: 0.3, type: 'triangle', v: 0.16 }); break
      case 'early': tone({ f: 240, to: 120, t: 0.16, type: 'square', v: 0.09 }); break
      case 'parry': s.parry(); s.clash(); slowMo(0.35, 0.22); rumble(e.id, 0.8, 140); break
      case 'hit': s.boom(); tone({ f: 190, to: 45, t: 0.3, v: 0.5 }); rumble(e.id, e.big ? 1 : 0.7, 240); break
      case 'tossPress': tone({ f: 880, t: 0.07, type: 'square', v: 0.1 }); break
      case 'toss': s.clash(); tone({ f: 170, to: 75, t: 0.2, v: 0.5 }); break
      case 'push': hiss({ t: 0.2, v: 0.4, f: 3800, to: 600 }); tone({ f: 300, to: 120, t: 0.12, v: 0.45, at: 0.05 }); rumble(1 - e.id, 0.5, 120); break
      case 'read': s.parry(); slowMo(0.4, 0.3); rumble(1 - e.id, 0.7, 200); break
      case 'select': tone({ f: e.skill < 0 ? 380 : 700 + e.skill * 180, t: 0.08, type: 'square', v: 0.07 }); break
      case 'seal': hiss({ t: 0.35, v: 0.3, f: 5200, to: 700 }); [466, 622, 932].forEach((f, i) => tone({ f, t: 0.4, type: 'triangle', v: 0.14, at: i * 0.05 })); break
      case 'smash': s.boom(); s.guardBreak(); slowMo(0.35, 0.3); rumble(0, 1, 250); rumble(1, 1, 250); break
      case 'unlock': tone({ f: 500, to: 260, t: 0.15, type: 'triangle', v: 0.1 }); break
      case 'rush': [0, 0.09, 0.18].forEach((at) => tone({ f: 900, t: 0.06, type: 'square', v: 0.12, at })); rumble(1 - e.id, 0.5, 200); break
      case 'hurry': s.tick(); break
      case 'timeout': s.fall(); break
      case 'undo': tone({ f: 700, to: 300, t: 0.2, type: 'triangle', v: 0.16 }); break
      case 'deny': tone({ f: 150, t: 0.09, type: 'square', v: 0.08 }); break
      case 'gaugeFull': s.full(); break
      case 'five':
        cutin(e.id, e.bolt ? '光彈決勝！' : '五連！')
        s.superStart()
        e.cells.forEach((_, k) => tone({ f: PLUCK[Math.min(7, k + 2)], t: 0.5, type: 'triangle', v: 0.22, at: 0.35 + k * 0.16 }))
        slowMo(0.3, 0.4)
        break
      case 'strike': s.ko(); rumble(1 - e.id, 1, 450); if (e.last) slowMo(0.25, 1); break
      case 'clear': hiss({ t: 0.7, v: 0.35, f: 500, to: 3000 }); break
      case 'round': say(e.decider ? '決勝局，搶先手！' : `第 ${e.n} 局`, 'start', 1000); s.go(); break
      case 'finale': say(`決勝階段：光彈打中 ${e.n} 次就贏`, 'small', 2000); s.go(); break
      case 'finaleHit': say(`再中 ${e.left} 發就輸！`, 'small', 1100); break
      case 'drawRound': say('和局，重新擺棋', 'small', 1500); break
      default:
    }
  }
}
</script>

<style scoped>
:deep(.note) { grid-column: 1 / -1; justify-self: stretch; white-space: nowrap; color: var(--gold); }
:deep(.plate-2 .note) { text-align: right; }
</style>
