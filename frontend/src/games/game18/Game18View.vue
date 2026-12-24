<template>
  <ArcadeGame :game="game" />
</template>

<script setup>
import ArcadeGame from '@/shared/arcade/ArcadeGame.vue'
import { assetUrl } from '@/utils/assetUrl'
import { isTouch } from '@/shared/touch/device'
import { createSim, RULES, TWISTS } from './sim'
import { createBot } from './bot'
import { createView } from './view'
import { createSounds, playBeat } from './sound'

const SUPER_NAMES = ['薔薇三連星', '蒼星三連星']
const WHY = { early: '太早閃，落地時中彈', late: '太晚閃，再早一點點', slow: '慢了一步' }
let sounds = null

const sec = (v) => (v ? `${v.toFixed(3)} 秒` : '–')
// 血量下方的一行提示，跟著情況告訴玩家現在能做什麼
function note(sim, p) {
  if (p.why && (sim.phase === 'hit' || sim.phase === 'over')) return WHY[p.why]
  if (sim.phase === 'hit' || sim.phase === 'over') return p.last ? `拔槍 ${sec(p.last)}` : ''
  if (sim.twist === 'code' && ['intro', 'stand'].includes(sim.phase)) return `暗號「${sim.code}」才開槍`
  if (sim.phase === 'stand') return p.feints ? `別開槍！假動作 ${p.feints} 次` : '別開槍！'
  if (sim.phase === 'clash') return '狂按開槍！'
  if (p.jam > 0) return '卡彈！快閃！'
  if (p.gold > 0 && sim.phase === 'live') return '黃金子彈！快開槍！'
  if (p.reloading) return '換彈中'
  return p.last ? `拔槍 ${sec(p.last)}` : ''
}

// 子彈快到時把閃避鍵點亮
const incoming = (sim, i) => sim.bullets.some((b) => b.from !== i && b.launched)

const game = {
  id: 'game18',
  title: '拔槍對決',
  heading: '聽到鐘響再拔槍',
  blurb: `招牌出現「開槍！」就搶先開火，子彈飛來時還能翻身閃開再反擊。每人 ${RULES.hp} 滴血，先打光對手的人獲勝。`,
  overText: '一槍定勝負！',
  theme: { pixel: true, page: '#2a1838', chip: '#5a2f58' },
  portraits: [1, 2].map((i) => assetUrl(`/assets/G18/pixel/face${i}.png`)),
  gaugeName: '神射能量',
  ownMusic: true,
  controls: [
    ['attack', '開槍。訊號前開槍算偷跑，會卡彈'],
    ['power', '訊號前：假動作，騙對手偷跑'],
    ['power', '訊號後：後空翻閃子彈']
  ],
  solo: {
    goal: '等招牌出現「開槍！」再按，太早按會卡彈',
    keys: { attack: 'space a', power: 's' },
    controls: [
      ['space a', '開槍。訊號前開槍算偷跑，會卡彈'],
      ['s', '訊號前：假動作，騙對手偷跑'],
      ['s', '訊號後：後空翻閃子彈']
    ]
  },
  tips: [
    '看清楚招牌上的字：「開飯！」「開會！」都是假的。第 3 回合起，假招牌會和真的同樣顏色。',
    '子彈快打到時才閃是「完美閃避」，接著的反擊是兩滴血的黃金子彈。太早閃會站不穩。',
    '兩人幾乎同時開槍，子彈會在中間相撞，這時狂按開槍把子彈推向對手。',
    '用假動作騙到對手偷跑，會得到大量神射能量。能量滿時，下一槍自動變成三連發。',
    '從第 2 回合起，會隨機遇到特別回合。「暗號對決」換成別的字才是真訊號；「一發入魂」只有一顆子彈，中了扣兩滴血。看不清楚時，用聽的：真訊號是鐘聲。'
  ],
  touch: {
    goal: '等招牌出現「開槍！」再點，太早點會卡彈',
    layout: 'split',
    duo: { layout: 'duel' },
    help: [['右邊：開槍', '看到真訊號才按，太早會卡彈'], ['左邊：假動作', '訊號前按，騙對手偷跑'], ['左邊：閃避', '開打後按，後空翻閃子彈'], ['狂按開槍', '子彈相撞時，推向對手'], ['兩人一起玩', '各按自己那側的兩顆，大的開槍、小的閃避']],
    buttons: [
      { keys: ['attack'], text: (sim) => (sim.phase === 'clash' ? '狂按！' : '開槍'), lit: (sim, i) => sim.phase === 'clash' || (sim.phase === 'live' && sim.duel[i].gold > 0) },
      { keys: ['power'], text: (sim) => (['live', 'clash', 'hit'].includes(sim.phase) ? '閃避' : '假動作'), lit: incoming }
    ]
  },
  createSim,
  createBot,
  createView,
  hud: (sim) => ({
    clock: '',
    plates: sim.duel.map((p) => ({
      value: p.hp, unit: '血', hp: p.hp, hpMax: RULES.hp, hpCells: RULES.hp, heat: (1 - p.hp / RULES.hp) * 150, gauge: Math.floor(p.gauge), ready: isTouch ? '三連發' : '下一槍三連發', pips: p.ammo, pipsMax: RULES.chambers, note: note(sim, p)
    }))
  }),
  result: (sim) => {
    const [a, b] = sim.duel.map((p) => p.stats)
    const row = (label, key) => ({ label, a: a[key], b: b[key] })
    // 拔槍時間越短越好，所以不放進「數字大者為優」的表格，改用手速分數
    const speed = (s) => (s.best ? Math.max(1, Math.round(1000 - s.best * 1000)) : 0)
    return {
      scores: sim.duel.map((p) => p.hp),
      rows: [
        { label: '剩餘血量', a: sim.duel[0].hp, b: sim.duel[1].hp },
        { label: '手速分數', a: speed(a), b: speed(b) },
        row('閃過子彈', 'dodges'), row('完美閃避', 'perfects'), row('騙到偷跑', 'baits'), row('拚彈獲勝', 'clashes')
      ]
    }
  },
  onEvent(e, { say, cutin, combo, sfx, audio, slowMo, rumble, sim }) {
    sounds ??= createSounds(audio)
    const s = sounds
    switch (e.type) {
      case 'beat': playBeat(audio, e, sim.duel.some((p) => p.hp <= 2)); break
      case 'round':
        if (!e.replay) {
          say(e.twist ? TWISTS[e.twist] : e.final ? '決勝時刻！' : `第 ${e.n} 回合`, e.twist || e.final ? 'hot' : '', 1000)
          if (e.final) s.final()
          else s.round()
        }
        break
      case 'decoy': if (e.kind === 'sign') s.pop(); else if (e.kind === 'crow') s.caw(); else s.roll(); break
      case 'draw': s.bell(); rumble(0, 0.4, 90); rumble(1, 0.4, 90); break
      case 'feint': s.whoosh(); s.click(); break
      case 'foul': s.click(); sfx.guardBreak(); if (e.baited) say('中計了！', 'small', 900); break
      case 'bothFoul': sfx.guardBreak(); say('都偷跑，重來！', 'small', 1000); break
      case 'fire': s.shot(e.super || e.gold); rumble(e.id, 0.5, 90); break
      case 'super': sfx.superStart(); cutin(e.id, SUPER_NAMES[e.id]); break
      case 'brink': s.brink(); slowMo(0.32, 0.5); rumble(e.id, 0.6, 400); break
      case 'volley': s.shot(false); break
      case 'click': s.click(); break
      case 'duck': s.whoosh(); break
      case 'dodge': s.ricochet(); if (e.perfect || e.clutch) { sfx.parry(); slowMo(0.3, e.clutch ? 0.5 : 0.32) } break
      case 'clash': sfx.clash(); sfx.boom(); say('狂按開槍！', 'small', 1100); rumble(0, 0.8, 300); rumble(1, 0.8, 300); break
      case 'mash': s.mash(Math.min(1, Math.abs(e.push))); break
      case 'clashDraw': sfx.boom(); say('不分上下！', 'small', 800); break
      case 'deflect': sfx.clash(); break
      case 'hit':
        sfx.hit(e.dmg > 1 ? 1 : 0.7)
        s.thud()
        if (e.streak > 1 && !e.ko) combo(e.by, e.streak, '連中')
        rumble(e.id, 1, 300)
        if (e.ko) { sfx.ko(); slowMo(0.16, 1.1) } else slowMo(0.06, 0.13)
        break
      case 'gaugeFull': sfx.full(); break
      case 'reload': s.reload(); break
      case 'hurry': sfx.tick(); break
      default:
    }
  }
}
</script>

<style scoped>
/* 像素版名牌的提示固定佔最下面一整行，不換行、不撐高 */
:deep(.note) { grid-column: 1 / -1; justify-self: stretch; white-space: nowrap; }
:deep(.plate-2 .note) { text-align: right; }
</style>
