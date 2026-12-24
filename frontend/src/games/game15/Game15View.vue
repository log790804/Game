<template>
  <ArcadeGame :game="game" />
</template>

<script setup>
import { withKey } from '@/shared/arcade/solo'
import ArcadeGame from '@/shared/arcade/ArcadeGame.vue'
import { createSim, MOVE, RULES } from './sim'
import { createBot } from './bot'
import { createScene } from './render/scene'
import { createSounds } from './sounds'
import { art } from './render/art'

const READY = (i) => withKey('必殺', i, ['F+G', '.+/'], 'D')
const SUPER_NAMES = ['赤鱗狂宴', '蒼海雷域']
let snd = null
let rung = 0 // 單人連勝時對手會一場比一場強，輸了就降一級

const game = {
  id: 'game15',
  title: '大魚吃小魚',
  theme: { pixel: true, page: '#0e1a44', chip: '#24407e' },
  portraits: [art('face1'), art('face2')],
  heading: '吃到比對手大，然後吞掉他',
  blurb: `畫面跟著你的魚走。綠邊的魚吃得下，紅邊的會咬你。比對手高一階就能吞掉他，${RULES.seconds} 秒後分數高的人獲勝。`,
  goText: '開吃！',
  overText: '時間到！',
  controls: [
    ['left right', '左右游動'],
    ['up down', '上下游動'],
    ['attack', '衝刺咬，會消耗體力'],
    ['power', '按住吸水，把前方的魚吸過來'],
    ['power', '吸飽後放開，吐出泡泡砲困住對手'],
    ['attack power', '能量滿時同時按：必殺技']
  ],
  solo: {
    goal: '綠邊的魚可以吃，紅邊的要躲開',
    keys: { left: 'left', right: 'right', jump: 'up', down: 'down', attack: 'space a', power: 's', super: 'd' },
    chord: ['attack', 'power'],
    controls: [
      ['left right up down', '游動'],
      ['space a', '衝刺咬，會消耗體力'],
      ['s', '按住吸水，把前方的魚吸過來；吸飽後放開，吐出泡泡砲'],
      ['d', '能量滿時：必殺技']
    ]
  },
  tips: [
    '綠邊的魚吃得下，紅邊的會咬人，暗色的還太大。',
    '越深的地方魚越大。先在上層吃小魚進化，再往下找大魚。',
    '連吃 10 條會進入狂吃模式：游得更快，還會把小魚吸過來。',
    '畫面邊緣的頭像指向對手：綠色可以去吞他，紅色要快逃。',
    '被叼住時快速連按攻擊就能掙脫，叼人的一方也可以連按來更快吞下。',
    '從後面衝刺咬對手的尾巴會咬下大量肉塊，體型小也能把大魚咬瘦。',
    '對手咬過來的瞬間往旁邊衝刺，就能完美閃避，對手會撲空發暈，正好反擊。',
    '珍珠出現時含住就會一直得分，被咬或被困住會掉出來，搶回來就好。',
    '泡泡砲困住對手時，同一階也能把他吞掉。',
    '粉紅海葵叢只有一、二階的小魚鑽得進去，被追時可以躲進去。',
    '紅色警告帶代表巨鯊要衝過來。避開牠的嘴巴，衝刺咬尾巴可以拿到高分。',
    '落後時吞掉領先的對手，可以搶走更多分數。',
    '最後 20 秒分數加倍。落後的一方會長得比較快。'
  ],
  touch: {
    stick: true,
    help: [['左邊滑動', '往哪推就往哪游'], ['衝刺咬', '撲向獵物；被叼住時狂按掙脫'], ['吸水', '按住把魚吸過來，放開吐泡泡砲'], ['必殺', '能量滿時出現']],
    buttons: [
      { keys: ['attack'], text: (sim, i) => ({ held: '掙脫！', hold: '吞下！' }[sim.players[i].state] ?? '衝刺咬'), lit: (sim, i) => ['held', 'hold'].includes(sim.players[i].state) },
      { keys: ['power'], text: (sim, i) => (sim.players[i].suck >= MOVE.suck.full ? '放開' : '吸水'), lit: (sim, i) => sim.players[i].suck >= MOVE.suck.full },
      { keys: ['attack', 'power'], text: '必殺', super: true }
    ]
  },
  createSim,
  createBot: (id, o) => createBot(id, { ...o, level: o.level + rung * 0.04 }),
  createView: createScene,
  hud: (sim) => ({
    clock: Math.ceil(sim.left),
    hurry: sim.frenzy,
    plates: sim.players.map((p, i) => ({ value: p.score, gauge: Math.floor(p.gauge), ready: READY(i), pips: p.level, pipsMax: 5 }))
  }),
  result: (sim) => {
    const [a, b] = sim.players
    const row = (label, k) => ({ label, a: a.stats[k], b: b.stats[k] })
    return {
      scores: [a.score, b.score],
      rows: [{ label: '分數', a: a.score, b: b.score }, row('吃掉的魚', 'eaten'), row('吞掉對手', 'swallows'), row('咬中對手', 'bites'), row('完美閃避', 'dodges'), row('成功掙脫', 'escapes'), row('最長連吃', 'chain')]
    }
  },
  onEvent(e, { say, sfx, slowMo, rumble, combo, cutin, audio, sim }) {
    snd ??= createSounds(audio)
    switch (e.type) {
      case 'eat': snd.eat(e.rank, e.chain, e.kind === 'gold'); if (e.chain >= 3) combo(e.id, e.chain, '連吃'); if (e.rank >= 3) rumble(e.id, 0.3, 80); break
      case 'go': if (sim.solo) say(`開吃！對手 ${rung + 1} 級`, 'start'); break
      case 'over': if (sim.solo) rung = Math.max(0, Math.min(6, rung + (sim.winner === 0 ? 1 : -1))); break
      case 'gorge': snd.gorge(); rumble(e.id, 0.4, 200); break
      case 'orb': snd.orb(); break
      case 'dash': snd.dash(); break
      case 'tired': snd.tired(); break
      case 'suck': snd.suck(); break
      case 'loaded': snd.loaded(); break
      case 'spit': snd.spit(e.k); break
      case 'trap': snd.trap(); rumble(e.id, 0.5, 200); break
      case 'trapFish': snd.pop(); break
      case 'pop': snd.pop(); break
      case 'bite': snd.bite(e.crit); rumble(e.id, 0.8, 200); break
      case 'nip': snd.bite(false); break
      case 'hurt': snd.bite(true); rumble(e.id, 0.8, 250); break
      case 'clash': snd.clash(); rumble(0, 0.7, 160); rumble(1, 0.7, 160); break
      case 'grab': snd.grab(); rumble(e.id, 1, 300); slowMo(0.35, 0.3); break
      case 'struggle': snd.struggle(); break
      case 'dodge': snd.dodge(); rumble(e.id, 0.4, 120); slowMo(0.3, 0.28); break
      case 'pearl': snd.pearl(); say('珍珠爭奪！', 'hot', 1400); break
      case 'pearlGet': snd.pearlGet(); break
      case 'pearlTick': snd.pearlTick(); break
      case 'pearlDrop': snd.pearlDrop(); break
      case 'pearlEnd': e.id >= 0 ? snd.pearl() : snd.pop(); break
      case 'escape': snd.escape(); rumble(e.by, 0.7, 250); break
      case 'swallow': snd.swallow(); rumble(e.id, 1, 500); slowMo(0.35, 0.5); break
      case 'level': e.up ? snd.level(e.level) : snd.shrink(); break
      case 'alert': snd.alert(); break
      case 'sting': snd.sting(); break
      case 'gold': sfx.item(); break
      case 'warn': snd.warn(); say('巨鯊來襲！', 'lost', 1300); break
      case 'shark': snd.shark(); break
      case 'sharkBite': snd.bite(true); break
      case 'devoured': snd.swallow(); rumble(e.id, 1, 600); slowMo(0.4, 0.4); break
      case 'super': sfx.superStart(); cutin(e.id, SUPER_NAMES[e.id]); break
      case 'storm': snd.thunder(); rumble(0, 1, 350); break
      case 'gaugeFull': sfx.full(); break
      case 'frenzy': say('分數加倍！', 'hot', 1500); audio.setHot(true); sfx.go(); break
      default:
    }
  }
}
</script>
