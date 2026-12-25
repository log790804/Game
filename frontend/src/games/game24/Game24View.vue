<template>
  <ArcadeGame :game="game" />
</template>

<script setup>
import ArcadeGame from '@/shared/arcade/ArcadeGame.vue'
import { assetUrl } from '@/utils/assetUrl'
import { createBot } from './bot'
import { createPointerInput } from './pointer'
import { createScene } from './render/scene'
import { createSim, hpRate, KIND, SKY } from './sim'

// 出兵時每種兵的叫聲：音高、終點、波形
const VOICE = { ball: [520, 760, 'triangle'], egg: [170, 130, 'square'], squid: [420, 300, 'triangle'], dog: [300, 460, 'sawtooth'], tofu: [240, 180, 'sawtooth'], cloud: [880, 1180, 'sine'], tea: [640, 960, 'sine'] }
let coin = 0

const game = {
  id: 'game24',
  title: '雙塔大戰',
  theme: { pixel: true, page: '#241542', chip: '#5a2f4a' },
  portraits: [1, 2].map((i) => assetUrl(`/assets/G24/pixel/face${i}.png`)),
  heading: '派出小吃大軍，拆掉對面的塔！',
  blurb: '錢會自己進來，擊敗對方的兵也有賞金。要出兵、升塔還是升生意，由你分配。七種兵有剪刀石頭布的互剋，天色變了還會有兵變強！',
  goText: '開店！',
  overText: '收攤！',
  gaugeName: '大招冷卻',
  keys: [
    { left: ['KeyA'], right: ['KeyD'], up: ['KeyW'], down: ['KeyS'], attack: ['KeyF'], power: ['KeyG'], skill: ['KeyR'] },
    { left: ['ArrowLeft'], right: ['ArrowRight'], up: ['ArrowUp'], down: ['ArrowDown'], attack: ['Period', 'Numpad1'], power: ['Slash', 'Numpad2'], skill: ['Comma', 'Numpad3'] }
  ],
  keyNames: [
    { left: 'A', right: 'D', up: 'W', down: 'S', attack: 'F', power: 'G', skill: 'R' },
    { left: '←', right: '→', up: '↑', down: '↓', attack: '.', power: '/', skill: ',' }
  ],
  pad: { attack: [0, 2], power: [1, 3], skill: [4, 5] },
  createInput: createPointerInput,
  controls: [
    ['left right', '選兵'],
    ['attack', '派出選到的兵，按住會一直派'],
    ['up', '按住升塔：血更多、打更痛，新派的兵也變強'],
    ['down', '按住升生意：每秒賺更多'],
    ['power', '大招潑湯：一波熱湯把敵人全部沖走'],
    ['skill', '大招請客：全隊補血，暫時只受一半傷害']
  ],
  duoGoal: '派兵拆掉對手的塔，塔先倒的人輸',
  solo: {
    goal: '派兵拆掉電腦的塔，別讓自己的塔先倒',
    strip: { bottom: '60cqh' },
    keys: { left: 'left', right: 'right', up: 'up', down: 'down', attack: 'space a', power: 'd', skill: 'f' },
    controls: [
      ['left right', '選兵'],
      ['up', '按住升塔'],
      ['down', '按住升生意'],
      ['space a', '派出選到的兵，按住會一直派'],
      ['d', '大招潑湯：把敵人全部沖走'],
      ['f', '大招請客：全隊補血，暫時只受一半傷害'],
      ['1 2 3 4 5 6 7', '直接派出那張卡的兵']
    ],
    note: '也可以用滑鼠直接點卡片和按鈕。'
  },
  duoStrip: { bottom: '55cqh' },
  tips: [
    '石頭剋剪刀、剪刀剋布、布剋石頭。卡片上的綠色箭頭代表剋得了最前面的敵人，紅色叉叉代表打不動或打不到。',
    '棉花糖會飛，地瓜球、茶葉蛋和臭豆腐都打不到牠。看到牠就派烤魷魚或香腸狗。',
    '珍奶沒有屬性，躲在隊友後面補血。前面先放一顆茶葉蛋，牠才活得久。',
    '最上方的牌子會先告訴你下一個天色。換天色前先存錢，一換就派變強的兵。',
    '先升生意會越賺越多，但前面的兵會變少，對手可能馬上攻過來。先看對方派了什麼再決定。',
    '升塔之後有 5 秒在施工，這段時間塔不會攻擊。對方兵很多時先別升。',
    '兩個大招共用冷卻。對手的大鍋開始傾斜時馬上請客，你的兵就不會被沖走。',
    '兩分鐘後進入收攤大特價：賺錢變快、塔也更容易倒。先存一點錢，這時一口氣推過去。'
  ],
  createSim,
  createBot,
  createView: createScene,
  touch: {
    blurb: '錢會自己進來，擊敗敵人也有賞金。點卡片出兵，點右邊的按鈕升級或放大招，先拆掉對面的塔就贏！',
    goal: '點卡片出兵，拆掉右邊電腦的塔',
    help: [['出兵', '點下面的卡片，綠色價格代表錢夠'], ['升級', '點「升塔」或「升生意」，升塔時會停止攻擊 5 秒'], ['互剋', '綠箭頭的卡片剋得了最前面的敵人，紅叉的別派'], ['大招', '潑湯沖走敵人，請客幫全隊補血，兩招共用冷卻']],
    strip: { top: '35cqh' },
    buttons: []
  },
  hud: (sim) => ({
    clock: sim.phase === 'over' ? '' : `${Math.floor(Math.ceil(sim.left) / 60)}:${String(Math.ceil(sim.left) % 60).padStart(2, '0')}`,
    hurry: sim.rush,
    plates: sim.players.map((p) => ({
      value: Math.ceil(hpRate(p) * 100), unit: '%', heat: (1 - hpRate(p)) * 120, hp: p.hp, hpMax: p.hpMax,
      gauge: Math.floor((1 - p.ult / p.ultMax) * 100), ready: '大招可以放了'
    }))
  }),
  result: (sim) => {
    const [a, b] = sim.players
    const row = (label, key) => ({ label, a: Math.round(a.stats[key]), b: Math.round(b.stats[key]) })
    const left = sim.players.map((p) => Math.round(hpRate(p) * 100))
    return {
      scores: left,
      rows: [{ label: '塔剩下幾 %', a: left[0], b: left[1] }, row('擊敗士兵', 'kills'), row('賞金', 'bounty'), row('派出士兵', 'sent'), row('剋到對手', 'strong'), row('升級次數', 'upgrades')]
    }
  },
  onEvent(e, { say, cutin, sfx: s, audio, slowMo, rumble, names, sim }) {
    const { tone, hiss } = audio
    switch (e.type) {
      case 'go': audio.setHot(false); break
      case 'select': tone({ f: e.id ? 700 : 560, t: 0.025, type: 'triangle', v: 0.07 }); break
      case 'deploy': {
        const [f, to, type] = VOICE[e.kind]
        tone({ f, to, t: 0.13, type, v: 0.14 })
        hiss({ t: 0.06, v: 0.1, f: 1800 })
        break
      }
      case 'deny': tone({ f: 150, t: 0.11, type: 'square', v: 0.1 }); break
      case 'upgrade':
        ;[523, 659, 784, 1046].forEach((f, i) => tone({ f, t: 0.18, type: 'square', v: 0.08, at: i * 0.06 }))
        if (e.what === 'tower') for (let i = 0; i < 5; i += 1) hiss({ t: 0.05, v: 0.3, f: 2600, to: 900, at: 0.2 + i * 0.14 })
        break
      case 'built': s.full(); break
      case 'hit':
        if (e.strong) { tone({ f: 940, to: 1500, t: 0.09, type: 'square', v: 0.08 }); s.hit(0.35) } else hiss({ t: 0.05, v: 0.1, f: 1500, to: 500 })
        break
      case 'towerShot': tone({ f: 340, to: 150, t: 0.08, type: 'triangle', v: 0.09 }); break
      case 'towerHit': s.hit(Math.min(0.6, e.dmg / 160)); if (e.dmg > 60) rumble(e.id, 0.4, 120); break
      case 'die':
        s.hit(0.45)
        tone({ f: 420, to: 120, t: 0.16, type: 'triangle', v: 0.12 })
        // 連續擊敗時金幣聲越來越高
        if (e.pay > 0) { coin = (coin + 1) % 6; ;[988, 1319].forEach((f, i) => tone({ f: f * (1 + coin * 0.06), t: 0.14, type: 'square', v: 0.05, at: 0.5 + i * 0.06 })) }
        break
      case 'boom': hiss({ t: 0.35, v: 0.5, f: 1200, to: 120, type: 'lowpass' }); tone({ f: 200, to: 60, t: 0.3, type: 'sawtooth', v: 0.16 }); break
      case 'heal': tone({ f: 880, to: 1320, t: 0.12, type: 'sine', v: 0.06 }); break
      case 'warn': say(`快變天了：${SKY[e.next].name}`, 'small', 1300); s.tick(); break
      case 'sky':
        say(`${SKY[e.id].boost.map((k) => KIND[k].name).join('、')}變強！`, 'small', 1600)
        if (e.id === 'rain') { hiss({ t: 1.6, v: 0.3, f: 3200, to: 2400 }); s.boom() } else [659, 880, 1175].forEach((f, i) => tone({ f, t: 0.4, type: 'triangle', v: 0.12, at: i * 0.1 }))
        break
      case 'ultReady': s.full(); break
      case 'soupStart':
        cutin(e.id, '潑大鍋湯！')
        s.superStart()
        break
      case 'soup': s.boom(); hiss({ t: 1.3, v: 0.55, f: 500, to: 2400, q: 0.5 }); slowMo(0.45, 0.35); rumble(1 - e.id, 1, 380); break
      case 'treatStart': cutin(e.id, '老闆請客！'); break
      case 'treat': [523, 659, 784, 1046, 1319].forEach((f, i) => tone({ f, t: 0.4, type: 'triangle', v: 0.14, at: i * 0.05 })); break
      case 'block': s.guard(); break
      case 'rush': say('收攤大特價！', 'hot', 1700); audio.setHot(true); s.go(); break
      case 'cease': say('兩座塔沒瓦斯了，不再攻擊', 'small', 1800); s.fall(); break
      case 'fall': s.boom(); s.ko(); slowMo(0.3, 1); rumble(e.id, 1, 600); if (sim.winner >= 0) say(`${names[1 - e.id]}拆掉塔了！`, 'small', 1600); break
      default:
    }
  }
}
</script>
