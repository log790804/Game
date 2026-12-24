<template>
  <ArcadeGame :game="game">
    <template #options><AssistOptions :settings="settings" /></template>
    <template #pc-options><AssistOptions :settings="settings" /></template>
  </ArcadeGame>
</template>

<script setup>
import { withKey } from '@/shared/arcade/solo'
import ArcadeGame from '@/shared/arcade/ArcadeGame.vue'
import { isTouch } from '@/shared/touch/device'
import { onBeforeUnmount, onMounted } from 'vue'
import AssistOptions from './AssistOptions.vue'
import { ACTS } from './assist'
import { createMatch } from './match'
import { useSettings } from './settings'
import { RULES } from './sim'
import { createBot } from './bot'
import { createScene } from './render/scene'
import { assetUrl } from '@/utils/assetUrl'

const READY = (i) => (isTouch ? '必殺可用' : withKey('必殺', i, ['F+G', '.+/'], 'D'))
const KEYS = [{ jump: 'W', attack: 'F', power: 'G', both: 'F+G' }, { jump: '↑', attack: '.', power: '/', both: '. /' }]
const SOLO_KEYS = { jump: '空白鍵', attack: 'A', power: 'S', both: 'D' }
const SUPER = ['赤焰流星殺', '怒濤鯊牙擊']

const settings = useSettings()
let easy = false // 這一場是不是單人而且輔助全開
const told = (sim) => sim.guide?.tips()[0] ?? { act: '', now: false }
// 只提示時，三顆按鈕各自在該按的時候亮起來
const lit = (...acts) => (sim) => { const a = told(sim); return a.now && acts.includes(a.act) }
const ONE = [{ keys: ['smart'], text: (sim) => (told(sim).got ? '好！' : ACTS[told(sim).act]?.text ?? '等球'), lit: (sim) => told(sim).now }]
const ALL = [
  { keys: ['attack'], text: (sim, i) => (sim.players[i].ground ? '撲球' : '殺球'), lit: lit('spike', 'dive') },
  { keys: ['jump'], text: '跳', lit: lit('jump') },
  { keys: ['power'], text: (sim, i) => (sim.players[i].ground ? '托球' : '攔網'), lit: lit('set', 'block') },
  { keys: ['attack', 'power'], text: '必殺', super: true }
]

// 輔助全開時不用找鍵：空白鍵、滑鼠點畫面任何地方、手機點右半邊都算「打」
let tapAt = -1e9
const playing = (el) => easy && !document.querySelector('.stage .panel') && !el?.closest?.('button, a, .zone, .panel')
function onTap(e) {
  if (e.type === 'keydown' ? e.code !== 'Space' && e.code !== 'Enter' : !e.target.closest?.('.stage')) return
  if (e.repeat || !playing(e.target)) return
  e.preventDefault()
  tapAt = performance.now()
}
function tapped() {
  const hit = performance.now() - tapAt < 150
  tapAt = -1e9
  return hit
}
onMounted(() => { window.addEventListener('pointerdown', onTap); window.addEventListener('keydown', onTap) })
onBeforeUnmount(() => { window.removeEventListener('pointerdown', onTap); window.removeEventListener('keydown', onTap) })

const cheer = (audio, k) => {
  audio.hiss({ t: 0.5 + k * 0.6, v: 0.1 + k * 0.12, f: 700, to: 1500, q: 0.6 })
  audio.hiss({ t: 0.4 + k * 0.5, v: 0.06 + k * 0.08, f: 1800, to: 2600, q: 0.8, at: 0.08 })
}
const pointNow = (sim) => sim.phase === 'fight' && sim.players.some((p) => sim.matchPoint(p))

function note(sim, p) {
  if (p.armed) return '必殺蓄勢中'
  if (sim.phase === 'fight' && sim.matchPoint(p)) return '賽末點'
  if (sim.side === p.id && sim.touches >= 3) return `碰球 ${Math.min(sim.touches, RULES.touches)}/${RULES.touches}`
  return p.streak > 1 ? `連得 ${p.streak} 分` : ''
}

const game = {
  id: 'game21',
  title: '雙人排球',
  theme: { pixel: true, page: '#2a1448', chip: '#5a2c7a' },
  portraits: [1, 2].map((i) => assetUrl(`/assets/G21/pixel/face${i}.png`)),
  heading: '夕陽沙灘，一對一排球',
  blurb: `別讓球落在自己這邊！先得 ${RULES.target} 分獲勝，平分時要領先 2 分，最多打到 ${RULES.cap} 分。`,
  goText: '開球！',
  overText: '比賽結束！',
  controls: [
    ['left right', '移動，身體碰到球就會頂起來'],
    ['up', '跳躍'],
    ['attack', '空中：殺球，搭配方向鍵改變角度'],
    ['attack', '地面：撲球，救遠處的球'],
    ['power', '地面：托球，可以按住等球；加朝網方向會高吊過網'],
    ['power', '空中：攔網，可以按住；球不快時是輕吊'],
    ['attack power', '能量滿時同時按：蓄勢，下一球變必殺']
  ],
  solo: {
    keys: { left: 'left', right: 'right', jump: 'space up', down: 'down', attack: 'a', power: 's', super: 'd' },
    chord: ['attack', 'power'],
    get controls() {
      return settings.level === 'full'
        ? [['space', '打球：每顆球按一下，會自動殺球、托球、撲球、攔網（也可以點滑鼠）'], ['left right up down', '調整殺球角度；平常會自動跑位，可以不碰']]
        : [
            ['left right', '移動，身體碰到球就會頂起來'], ['up down', '殺球時按住，改變角度'], ['space', '跳躍'],
            ['a', '空中：殺球。地面：撲球'], ['s', '地面：托球，可以按住等球。空中：攔網'], ['d', '能量滿時：蓄勢，下一球變必殺']
          ]
    }
  },
  tips: [
    '空中殺球時按住方向：朝網是平射、下是重扣、朝網加下是斜殺、放開再按上是高吊。打到球之前還能改方向。',
    '球在頭頂前方、手伸到最高時才按殺球，會打出更快的「重砲」。',
    '地上的虛線圈是球的落點，先跑到那裡再出手。',
    '離網越近、跳得越高，球才能打得越陡。離網遠時會自動抬高到剛好過網。',
    '對手殺球過來時，在球碰到你的瞬間按托球就是完美接球，會多拿能量。',
    '看到對手在網前起跳，跟著跳起來攔網，可以把殺球直接打回去。',
    '對手退到後場等殺球時，用輕吊讓球掉在網子後面。',
    '兩邊的竹牆會反彈，可以打牆讓球轉彎。',
    `同一邊最多連續碰 ${RULES.touches} 次，再碰就算對手得分。`,
    '來回越多拍，球速越快。',
    '必殺球碰到身體會把人轟飛，要用完美接球或攔網才擋得住。'
  ],
  createSim: (o) => {
    easy = !!o.solo && settings.level === 'full'
    return createMatch({ ...o, level: 'solo' in o ? settings.level : 'off', learned: settings.learned, tapped, keys: isTouch ? null : o.solo ? [SOLO_KEYS, SOLO_KEYS] : KEYS, onLearn: (act) => { settings.learned[act] = true } })
  },
  createBot,
  createView: createScene,
  touch: {
    stick: true,
    get help() {
      return settings.level === 'full'
        ? [['打球', '點右半邊畫面任何地方，每顆球按一下，會自動殺球、托球、撲球、攔網'], ['搖桿', '可以不碰，會自動跑到球下面；殺球時推上下左右能改變角度']]
        : [['搖桿', '左右移動，殺球時推上下改變角度'], ['跳', '跳起來，再按殺球'], ['殺球', '地面變成撲球，救遠處的球'], ['托球', '把球托高；空中變成攔網'], ['必殺', '能量滿時出現，下一球變必殺']]
    },
    get buttons() { return settings.level === 'full' ? ONE : ALL }
  },
  hud: (sim) => ({
    clock: sim.rally > 5 ? `${sim.rally} 拍` : pointNow(sim) ? '賽末點' : '',
    hurry: pointNow(sim),
    plates: sim.players.map((p, i) => ({ value: p.score, heat: Math.min(140, p.streak * 40), gauge: p.armed ? 100 : Math.floor(p.gauge), ready: p.armed ? '蓄勢！' : READY(i), note: note(sim, p) }))
  }),
  result: (sim) => {
    const [a, b] = sim.players
    const row = (label, key) => ({ label, a: a.stats[key], b: b.stats[key] })
    return {
      scores: [a.score, b.score],
      rows: [{ label: '得分', a: a.score, b: b.score }, row('殺球', 'spikes'), row('重砲', 'crisp'), row('殺球得分', 'aces'), row('攔網', 'blocks'), row('完美接球', 'perfect'), row('撲救', 'dives'), row('輕吊', 'tips'), row('必殺球', 'supers'), { label: '最長來回', a: `${sim.best} 拍`, b: `${sim.best} 拍` }]
    }
  },
  onEvent(e, { say, sfx: s, slowMo, rumble, cutin, combo, audio, sim }) {
    const { tone, hiss } = audio
    const pop = (f, v = 0.4) => { tone({ f, to: f * 0.45, t: 0.09, v }); hiss({ t: 0.04, v: v * 0.6, f: 1800, to: 700 }) }
    switch (e.type) {
      case 'jump': s.jump(); break
      case 'land': hiss({ t: 0.09, v: 0.13, f: 700, to: 250 }); break
      case 'serve':
        tone({ f: 1960, t: 0.16, type: 'square', v: 0.06 })
        tone({ f: 2090, t: 0.16, type: 'square', v: 0.05, at: 0.02 })
        audio.setHot(e.point[0] || e.point[1])
        if (e.point[0] && e.point[1]) say('決勝球！', 'hot', 1300)
        else if (e.point[0] || e.point[1]) say('賽末點！', 'hot', 1100)
        break
      case 'swing': case 'reach': s.swing(); break
      case 'bump': pop(e.hot ? 330 : 270, e.hot ? 0.5 : 0.35); if (e.hot) rumble(e.id, 0.4, 100); break
      case 'set':
        pop(340, 0.35)
        if (e.perfect) { s.parry(); rumble(e.id, 0.5, 120); if (e.big) { slowMo(0.35, 0.35); cheer(audio, 0.8) } }
        break
      case 'tip': tone({ f: 620, to: 420, t: 0.07, type: 'triangle', v: 0.25 }); break
      case 'spike':
        if (e.big) { s.superStart(); s.boom(); cutin(e.id, SUPER[e.id]); rumble(e.id, 1, 300); cheer(audio, 0.8) } else if (e.soft) pop(300, 0.35)
        else { s.hit(e.crisp ? 0.85 : 0.55); if (e.crisp) tone({ f: 1400, to: 500, t: 0.16, type: 'square', v: 0.1 }); pop(200, 0.5); hiss({ t: 0.22, v: 0.22, f: 3200, to: 700, q: 1.2, at: 0.05 }); rumble(e.id, 0.5, 110) }
        break
      case 'block': s.hit(e.big ? 1 : 0.75); s.clash(); cheer(audio, e.big ? 1 : 0.5); slowMo(0.35, e.big ? 0.45 : 0.25); rumble(e.id, 0.9, 220); break
      case 'dive': hiss({ t: 0.26, v: 0.26, f: 1400, to: 350, q: 0.7 }); break
      case 'save': pop(250, 0.45); cheer(audio, 0.35); rumble(e.id, 0.4, 100); break
      case 'blast': s.hit(1); s.boom(); slowMo(0.4, 0.3); rumble(e.id, 1, 320); break
      case 'wall': tone({ f: 240, to: 150, t: 0.12, type: 'triangle', v: Math.min(0.45, e.v * 0.025) }); tone({ f: 520, to: 380, t: 0.06, type: 'triangle', v: 0.14, at: 0.02 }); break
      case 'net': case 'tape': hiss({ t: 0.12, v: 0.22, f: 900, to: 400, q: 1.5 }); break
      case 'arm': s.full(); tone({ f: 130, to: 520, t: 0.5, type: 'sawtooth', v: 0.14 }); hiss({ t: 0.5, v: 0.25, f: 400, to: 4000 }); rumble(e.id, 0.6, 240); break
      case 'gaugeFull': s.full(); break
      case 'fault': s.guardBreak(); break
      case 'point': {
        const k = e.how === 'super' ? 1 : e.how === 'spike' ? 0.6 : 0.3
        hiss({ t: 0.25 + k * 0.3, v: 0.35 + k * 0.3, f: 900, to: 120, type: 'lowpass' })
        if (k === 1) { s.boom(); rumble(1 - e.id, 1, 320) }
        if (k > 0.5 || e.won) slowMo(0.3, e.won ? 0.8 : 0.4)
        ;[784, 988, 1175].forEach((f, i) => tone({ f, t: 0.2, type: 'triangle', v: 0.18, at: 0.12 + i * 0.07 }))
        cheer(audio, Math.max(k, e.rally > 11 ? 1 : 0.4))
        if (e.streak > 1) combo(e.id, e.streak, '連得')
        break
      }
      default:
    }
    if (sim.phase === 'over') audio.setHot(false)
  }
}
</script>
