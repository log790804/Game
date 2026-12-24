<template>
  <ArcadeGame :game="game" />
</template>

<script setup>
import { withKey } from '@/shared/arcade/solo'
import ArcadeGame from '@/shared/arcade/ArcadeGame.vue'
import { ARENAS, createSim, kosOf, RULES } from './sim'
import { createBot } from './bot'
import { createScene } from './render/scene'
import { assetUrl } from '@/utils/assetUrl'

const READY = (i) => withKey('必殺', i, ['F+G', '.+/'], 'D')
const SUPER_NAMES = ['紅蓮百裂斬', '蒼雷魂砲']

const game = {
  id: 'game19',
  title: '平台爭霸',
  theme: { pixel: true, page: '#241640', chip: '#3d2a6e' },
  portraits: [1, 2].map((i) => assetUrl(`/assets/G19/pixel/face${i}.png`)),
  heading: '把對手打飛出場',
  blurb: `傷害 % 越高飛得越遠。每人 ${RULES.stocks} 條命，最後留在島上的人獲勝。`,
  goText: '開打！',
  overText: 'K.O.！',
  controls: [
    ['left right', '移動，快點兩下是衝刺；空中是閃避'],
    ['up', '跳躍，空中可再跳一次'],
    ['attack', '攻擊，連按三下是連段'],
    ['power', '按住蓄力，放開出重斬'],
    ['down', '防禦'],
    ['down attack', '地面上挑，空中下刺'],
    ['down power', '地面衝擊波'],
    ['attack power', '近身抓起對手，方向決定往哪丟；能量滿時變成必殺技']
  ],
  solo: {
    goal: '一直攻擊讓電腦的 % 變高，再把他打出場外',
    keys: { left: 'left', right: 'right', jump: 'space up', down: 'down', attack: 'a', power: 's', super: 'd' },
    chord: ['attack', 'power'], always: true,
    controls: [
      ['left right', '移動，快點兩下是衝刺；空中是閃避'],
      ['down', '防禦'],
      ['space', '跳躍，空中可再跳一次'],
      ['a', '攻擊，連按三下是連段'],
      ['s', '按住蓄力，放開出重斬'],
      ['down+a', '地面上挑，空中下刺'],
      ['down+s', '地面衝擊波'],
      ['d', '近身抓起對手，方向決定往哪丟；能量滿時變成必殺技']
    ]
  },
  tips: [
    '對手出招的瞬間按「下」是完美格擋，會讓對手暈眩。',
    '對手一直防禦就抓起來丟：按住前、後、上、下，丟的方向不同。被抓到的瞬間按攻擊可以掙脫。',
    '空中閃避的瞬間打不到你，每次離地只能用一次。地上衝刺中按攻擊是衝刺斬。',
    '蓄滿的重斬能打破防禦，但蓄力時容易被快攻打斷。',
    '打人和挨打都會累積能量，集滿後同時按攻擊和重斬放必殺技。能量在掉命後會保留。',
    '掉到島邊會抓住邊緣：往內推爬上去，按跳躍跳上去，按「下」放手。',
    '飛得更遠時，用二段跳、空中閃避和重斬衝回來。掉到畫面底部就少一條命，再從光盤上重新登場。'
  ],
  touch: {
    stick: true,
    help: [['左手滑動', '左右移動；往下推是防禦'], ['攻擊', '連按三下是連段；推下再按是上挑、下刺'], ['重斬', '按住蓄力放開；推下再按是衝擊波'], ['跳', '空中可再跳一次'], ['抓', '近身抓起對手，方向決定往哪丟；能量滿時變成必殺'], ['衝刺', '空中是閃避']],
    buttons: [
      { keys: ['attack'], text: '攻擊' },
      { keys: ['jump'], text: '跳' },
      { keys: ['power'], text: '重斬' },
      { keys: ['attack', 'power'], text: (sim, i) => (sim.fighters[i].gauge >= 100 ? '必殺' : '抓'), lit: (sim, i) => sim.fighters[i].gauge >= 100 },
      { keys: ['dash'], text: '衝刺' }
    ],
    // 左右跑時手指稍微偏下，不會誤觸防禦
    map([me]) { if (me.down && Math.abs(me.x) > Math.abs(me.y)) me.down = me.downPress = false }
  },
  createSim,
  createBot,
  createView: createScene,
  hud: (sim) => ({
    clock: sim.sudden ? '驟死' : Math.ceil(sim.left),
    hurry: sim.frenzy,
    plates: sim.fighters.map((f, i) => ({
      value: Math.round(f.damage), unit: '%', heat: f.damage, gauge: Math.floor(f.gauge), ready: READY(i), pips: Math.max(0, f.stocks), pipsMax: RULES.stocks
    }))
  }),
  result: (sim) => {
    const [a, b] = sim.fighters.map((f) => f.stats)
    const scores = [kosOf(sim, 0), kosOf(sim, 1)]
    return {
      scores,
      rows: [
        { label: '擊落', a: scores[0], b: scores[1] },
        { label: '總傷害', a: Math.round(a.dealt), b: Math.round(b.dealt) },
        { label: '最長連擊', a: a.maxCombo, b: b.maxCombo },
        { label: '完美格擋', a: a.parries, b: b.parries },
        { label: '必殺技', a: a.supers, b: b.supers }
      ]
    }
  },
  // 音量與手把震動都依打擊強度變化
  onEvent(e, ctx) {
    const { say, sfx: s, slowMo, rumble, combo, cutin, audio } = ctx
    switch (e.type) {
      case 'go': say(ARENAS[ctx.sim.arena].name, 'start', 1000); break
      case 'dash': s.swing(); s.jump(); break
      case 'grabbed': s.grab(); rumble(e.id, 0.4, 90); break
      case 'throw': s.bigSwing(); break
      case 'throwBreak': s.clash(); break
      case 'fatal':
        s.guardBreak()
        slowMo(e.last ? 0.14 : 0.25, e.last ? 0.7 : 0.4)
        rumble(e.id, 1, 300)
        break
      case 'jump': e.air ? s.doubleJump() : s.jump(); break
      case 'land': s.land(); break
      case 'swing': e.move === 'smash' || e.move === 'jab3' ? s.bigSwing() : s.swing(); break
      case 'charge': s.charge(e.lv); break
      case 'hit':
        s.hit(e.k)
        if (e.by >= 0) combo(e.by, e.combo)
        rumble(e.id, 0.3 + e.k * 0.7, 80 + e.k * 260)
        break
      case 'guard': case 'armor': s.guard(); break
      case 'parry': s.parry(); slowMo(0.3, 0.35); break
      case 'clash': s.clash(); rumble(0, 0.7, 150); rumble(1, 0.7, 150); break
      case 'guardBreak': s.guardBreak(); break
      case 'bombHit': s.hit(0.4); break
      case 'boom': s.boom(); break
      case 'item': case 'glove': s.item(); break
      case 'slam': case 'bounce': s.hit(0.3); break
      case 'super': s.superStart(); cutin(e.id, SUPER_NAMES[e.id]); break
      case 'superTick': s.rush(e.n); combo(e.by, e.combo); break
      case 'beam': s.beam(); break
      case 'gaugeFull': s.full(); break
      case 'wave': s.bigSwing(); s.hit(0.2); break
      case 'hang': s.grab(); break
      case 'downed': s.hit(0.25); break
      case 'frenzy': say('狂熱時間！', 'hot', 1500); audio.setHot(true); s.go(); break
      case 'sudden': say('驟死戰！', 'hot', 1700); s.go(); break
      case 'ko':
        if (!e.last) say(e.fell ? '掉出場外！' : '擊飛出場！', 'lost', 1000)
        if (e.fell) s.fall()
        s.ko()
        rumble(e.id, 1, 500)
        slowMo(e.last ? 0.22 : 0.45, e.last ? 1.3 : 0.35)
        break
      default:
    }
  }
}
</script>
