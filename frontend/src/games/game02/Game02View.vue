<template>
  <ArcadeGame class="g02" :class="{ phone: isTouch }" :game="game" />
</template>

<script setup>
import ArcadeGame from '@/shared/arcade/ArcadeGame.vue'
import { isTouch } from '@/shared/touch/device'
import { createSim, RULES, BEAM } from './sim'
import { createBot } from './bot'
import { createView } from './render/view'
import { PORTRAITS } from './render/art'
import { createSounds } from './sounds'

let sounds = null

const game = {
  id: 'game02',
  title: '空戰射擊',
  heading: '把敵機炸到對手那邊',
  blurb: `兩人各守一片空域。連環爆炸會把敵機變成彗星，砸向對手。先贏 ${RULES.wins} 回合的人獲勝。`,
  goText: '起飛！',
  overText: '空戰結束！',
  theme: { pixel: true, page: '#171033', chip: '#3d2a6e' },
  plates: 'sides',
  portraits: PORTRAITS,
  gaugeName: '能量',
  keys: [
    { left: ['KeyA'], right: ['KeyD'], down: ['KeyS'], up: ['KeyW'], attack: ['KeyF'], power: ['KeyG'], skill: ['KeyH'] },
    { left: ['ArrowLeft'], right: ['ArrowRight'], down: ['ArrowDown'], up: ['ArrowUp'], attack: ['Comma', 'Numpad1'], power: ['Period', 'Numpad2'], skill: ['Slash', 'Numpad3'] }
  ],
  keyNames: [
    { left: 'A', right: 'D', up: 'W', down: 'S', move: 'WASD', attack: 'F', power: 'G', skill: 'H' },
    { left: '←', right: '→', up: '↑', down: '↓', move: '方向鍵', attack: ',', power: '.', skill: '/' }
  ],
  pad: { attack: [0, 2, 7], power: [1, 3], skill: [4, 5, 6] },
  controls: [
    ['move', '飛行'],
    ['attack', '按住連射'],
    ['skill', '翻滾：無敵，並把子彈彈回去'],
    ['power', `能量 ${BEAM.cost}：貫通光束`],
    ['power', '能量 100：派母艦進攻']
  ],
  solo: {
    strip: { left: '74%', maxWidth: '40%' }, // 放在電腦那半邊，不擋住自己的飛機
    goal: '打敵機讓爆炸連起來，把彗星砸到電腦那邊',
    keys: { left: 'left', right: 'right', up: 'up', down: 'down', attack: 'space a', skill: 's', power: 'd' },
    controls: [
      ['left right up down', '飛行'],
      ['space a', '按住連射'],
      ['s', '翻滾：無敵，並把子彈彈回去'],
      ['d', `能量 ${BEAM.cost}：貫通光束`],
      ['d', '能量 100：派母艦進攻']
    ]
  },
  tips: [
    `一串爆炸炸到第 ${RULES.sendFrom} 架，就開始送彗星給對手；炸到第 ${RULES.meteorAt} 架，再送一顆巨型隕石。先把裝甲機打殘，再引爆旁邊的小飛機。`,
    '對手送來的彗星，捲進你的連環爆炸或用翻滾撞上，就會更快地飛回去。',
    '快被打中的瞬間才翻滾，就是完美翻滾：清掉周圍子彈，還會化成彗星飛向對手。',
    '母艦在 15 秒內被打爆，會掉頭去攻擊原本的主人。在它旁邊引爆敵機，傷害更高。',
    '中央軌道的補給機兩邊都打得到，最後一擊的人拿走補給。',
    `${RULES.seconds} 秒後進入驟死戰：血量領先的人剩兩點，另一人剩一點，彗星越下越密。`
  ],
  touch: {
    stick: true,
    blurb: `左邊是你的空域，戰機會自動連射。連環爆炸會把敵機變成彗星，砸向電腦。先贏 ${RULES.wins} 回合的人獲勝。`,
    help: [['左手滑動', '飛行，會自動開火'], ['翻滾', '無敵，並把子彈彈回去'], ['光束', `能量 ${BEAM.cost} 時出現，貫通整排敵機`], ['母艦', '能量 100 時，派母艦進攻電腦']],
    buttons: [
      { keys: ['skill'], text: '翻滾', lit: (sim, i) => sim.players[i].rollCool <= 0 && sim.players[i].roll <= 0 },
      { keys: ['power'], text: (sim, i) => (sim.players[i].gauge >= 100 ? '母艦' : '光束'), show: (sim, i) => sim.players[i].gauge >= BEAM.cost, lit: () => true }
    ],
    map: (list) => { list[0].attack = true } // 手機自動連射，手指只管閃避
  },
  createSim,
  // 電腦閃得比人準，所以降低實力，讓第一次玩的人也打得贏
  createBot: (id, { level }) => createBot(id, { level: level * 0.5 }),
  createView,
  hud: (sim) => ({
    clock: sim.sudden ? '驟死' : Math.ceil(sim.left),
    hurry: sim.phase === 'fight' && sim.left <= 10,
    plates: sim.players.map((p, i) => ({
      value: sim.wins[i], unit: '勝', gauge: Math.floor(p.gauge), ready: '母艦', pips: p.hp, pipsMax: RULES.hp,
      note: p.gauge >= 100 ? '母艦待命' : p.gauge >= BEAM.cost ? '光束可用' : `火力 ${p.lv}`
    }))
  }),
  result: (sim) => {
    const [a, b] = sim.players.map((p) => p.stats)
    return {
      scores: [...sim.wins],
      rows: [
        { label: '勝回合', a: sim.wins[0], b: sim.wins[1] },
        { label: '擊落', a: a.kills, b: b.kills },
        { label: '最長連鎖', a: a.maxChain, b: b.maxChain },
        { label: '送出攻擊', a: a.sent, b: b.sent },
        { label: '彈回彗星', a: a.back, b: b.back },
        { label: '完美翻滾', a: a.perfect, b: b.perfect },
        { label: '擊破母艦', a: a.bosses, b: b.bosses }
      ]
    }
  },
  onEvent(e, { say, sfx, slowMo, rumble, combo, cutin, audio, names }) {
    sounds ??= createSounds(audio)
    switch (e.type) {
      case 'shot': sounds.shot(e.id); break
      case 'spark': sounds.spark(); break
      case 'boom':
        sounds.boom(e.n, e.kind === 'boss' ? 1 : e.kind === 'meteor' ? 0.8 : e.kind === 'heavy' ? 0.6 : 0.1)
        if (e.n >= 4) combo(e.id, e.n, '連鎖')
        break
      case 'send':
        if (e.kind === 'meteor') { sounds.meteor(); rumble(e.id, 0.5, 200) } else if (e.kind !== 'bolt') sounds.send()
        break
      case 'perfect': sounds.perfect(); rumble(e.id, 0.7, 120); break
      case 'counter': sounds.counter(); break
      case 'roll': sounds.roll(); break
      case 'reflect': sounds.reflect(); rumble(e.id, 0.3, 60); break
      case 'graze': sounds.graze(); break
      case 'missile': sounds.missile(); break
      case 'foeShot': sounds.foeShot(e.kind === 'boss'); break
      case 'empty': sounds.empty(); break
      case 'beam': sfx.beam(); rumble(e.id, 0.5, 900); break
      case 'summon': sfx.superStart(); cutin(e.id, e.id ? '蒼藍母艦 出擊' : '赤紅母艦 出擊'); break
      case 'bossIn': sounds.alarm(); break
      case 'bossDown': sounds.bossDown(); slowMo(0.35, 0.4); break
      case 'shieldBreak': sfx.guardBreak(); break
      case 'hurt': sounds.hurt(); rumble(e.id, 0.9, 260); break
      case 'down': sfx.ko(); slowMo(0.25, 1.1); rumble(e.id, 1, 600); break
      case 'supply': sfx.item(); break
      case 'supplyIn': sfx.full(); say('搶補給！', 'small', 1000); break
      case 'gaugeFull': sfx.full(); break
      case 'sudden': say('驟死戰！', 'hot', 1600); audio.setHot(true); sfx.go(); break
      case 'roundEnd':
        audio.setHot(false)
        if (!e.last) say(e.winner < 0 ? '同歸於盡！' : `${names[e.winner]} 拿下這回合`, 'small', 2000)
        break
      case 'round': say(`第 ${e.n} 回合`, 'start', 1100); sfx.go(); break
      default:
    }
  }
}
</script>

<style>
/* 兩側直式資訊欄：頭像、名稱、生命、能量由上往下排 */
.brawl.g02 .stage .plate {
  top: 50%; transform: translateY(-50%); width: 17cqh; padding: 1.4cqh 1cqh; box-sizing: border-box;
  display: flex; flex-direction: column; align-items: center; gap: 1.4cqh;
}
.brawl.g02 .stage .plate-1 { left: 1cqh; }
.brawl.g02 .stage .plate-2 { right: 1cqh; }
.brawl.g02 .portrait { width: 11cqh; height: 11cqh; object-fit: contain; }
.brawl.g02 .stage .plate .pct { font-size: 8cqh; min-width: 0; text-align: center; }
.brawl.g02 .stage .plate .gauge { width: 100%; }
.brawl.g02 .stage .gauge::after { content: ''; position: absolute; left: 50%; top: 0; bottom: 0; width: 0.35cqh; background: var(--ink); }
.brawl.g02 .stage .gauge.full::after { display: none; }
.brawl.g02 .stage .plate .lives { justify-content: center; }
.brawl.g02 .note { font-size: 2.5cqh; white-space: nowrap; }
.brawl.g02 .stage .combo { top: 14cqh; }
.brawl.g02 .stage .combo-1 { left: 13%; }
.brawl.g02 .stage .combo-2 { right: 13%; }
.brawl.g02 .stage .clock { top: 1.5cqh; font-size: 6cqh; }
/* 橫幅縮小並移到上方，不擋住玩家閃子彈的區域 */
.brawl.g02 .stage .cutin { top: 20%; bottom: auto; padding: 0.4cqh 0; font-size: 6cqh; -webkit-text-stroke-width: 1cqh; border-block-width: 0.5cqh; }
/* 手機：資訊欄移到上方兩角、避開瀏海，下方留給搖桿與按鍵 */
.brawl.g02.phone .stage .plate { top: 6px; transform: none; width: 64px; gap: 3px; padding: 5px 4px; }
.brawl.g02.phone .stage .plate-1 { left: calc(6px + env(safe-area-inset-left)); }
.brawl.g02.phone .stage .plate-2 { right: calc(6px + env(safe-area-inset-right)); }
.brawl.g02.phone .portrait { display: none; }
.brawl.g02.phone .stage .combo { top: 2cqh; }
.brawl.g02.phone .stage .combo-1 { left: 20%; }
.brawl.g02.phone .stage .combo-2 { right: 20%; }
.brawl.g02.phone .pad .b2 { --x: 29px; --y: 118px; }
</style>
