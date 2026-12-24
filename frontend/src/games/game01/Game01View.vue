<template>
  <div class="g01">
    <ArcadeGame :game="game">
      <template #options><div class="g01-opts"><GameOptions :settings="settings" @change="changed" @faces="openFaces" /></div></template>
    </ArcadeGame>
    <Teleport v-if="!isTouch" defer to=".g01 .bar">
      <div class="g01-opts"><GameOptions :settings="settings" @change="changed" @faces="openFaces" /></div>
    </Teleport>
    <dialog ref="dialogRef" class="g01-faces" @keydown.stop @close="applyFaces">
      <h2>自訂牌面</h2>
      <p>選幾張照片或圖片，會自動轉成像素風的牌面，依序換掉原本的符文。圖片只存在這台電腦。</p>
      <div class="g01-pics">
        <button v-for="(f, i) in settings.faces" :key="i" type="button" :aria-label="`移除第 ${i + 1} 張`" title="點一下移除" @click="settings.faces.splice(i, 1)"><img :src="f" alt=""></button>
        <label class="g01-add">加入圖片<input type="file" accept="image/*" multiple @change="addFiles"></label>
      </div>
      <form class="g01-url" @submit.prevent="addUrl">
        <input v-model="url" type="url" placeholder="或貼上圖片網址" aria-label="圖片網址">
        <button type="submit">加入</button>
      </form>
      <p v-if="note" role="status">{{ note }}</p>
      <div class="g01-row">
        <button type="button" :disabled="!settings.faces.length" @click="settings.faces = []">全部恢復</button>
        <button type="button" class="ok" @click="dialogRef.close()">完成</button>
      </div>
    </dialog>
  </div>
</template>

<script setup>
import { onBeforeUnmount, ref } from 'vue'
import { withKey } from '@/shared/arcade/solo'
import ArcadeGame from '@/shared/arcade/ArcadeGame.vue'
import { isTouch } from '@/shared/touch/device'
import GameOptions from './GameOptions.vue'
import { TWO_PLAYER_KEYS } from '@/shared/arcade/input'
import { assetUrl } from '@/utils/assetUrl'
import { createSim, RULES } from './sim'
import { createBot } from './bot'
import { createScene } from './render/scene'
import { createCardInput } from './input'
import { createSounds } from './sfx'
import { useSettings } from './settings'

const { settings, stop } = useSettings()
const dialogRef = ref(null)
const url = ref('')
const note = ref('')
let view = null
let canvas = null
let sounds = null

const SUPER_NAMES = ['紅蓮連斬', '蒼雷審判']
const game = {
  id: 'game01',
  title: '翻牌對決',
  theme: { pixel: true, page: '#1c1440', chip: '#3d2a6e' },
  portraits: [1, 2].map((i) => assetUrl(`/assets/G19/pixel/face${i}.png`)),
  heading: '記住牌，轟倒對手',
  blurb: '兩人同時翻同一副牌。湊成一對就會施放法術攻擊對手，先把對方的 100 點體力打光就獲勝。',
  goText: '開始！',
  overText: '分出勝負！',
  // 共用按鍵的「上」叫 jump，這裡拿來移動游標
  keys: TWO_PLAYER_KEYS.map(({ jump, ...k }) => ({ ...k, up: jump })),
  keyNames: [
    { move: 'WASD', flip: 'F', guard: 'G', super: 'F+G' },
    { move: '方向鍵', flip: '.', guard: '/', super: '.+/' }
  ],
  controls: [
    ['move', '選牌'],
    ['flip', '翻牌（也可用滑鼠點）'],
    ['guard', '格擋（滑鼠點自己的角色）'],
    ['super', '能量滿時同時按：必殺技']
  ],
  solo: {
    goal: '翻出兩張一樣的牌就能攻擊，先把電腦打到 0 血',
    keys: { left: 'left', right: 'right', up: 'up', down: 'down', attack: 'space a', power: 's', super: 'd' },
    chord: ['attack', 'power'],
    controls: [
      ['left right up down', '選牌'],
      ['space a', '翻牌（也可用滑鼠點）'],
      ['s', '格擋（滑鼠點自己的角色）'],
      ['d', '能量滿時：必殺技']
    ]
  },
  tips: [
    '翻開的牌對手也看得到。對手亮著一張時，你翻到另一半就能直接搶走，傷害還更高。',
    '攻擊飛過來時，圈圈縮到貼身再按格擋。抓得準會把攻擊彈回去，還能互相對打。',
    '牌框顏色就是效果：紅色攻擊、綠色補血、藍色冰凍、金色護盾、紫色透視或讓牌互換位置。',
    '兩側掛出懸賞牌時，先湊成那一對的人會打出加倍的攻擊。',
    '對手的攻擊還在飛時趕快配對，兩發法術會在中間對撞，威力強的那發繼續前進。',
    '頭上的對話框是那個人正在找的牌。知道另一半在哪就去搶。',
    '收走半副牌之後，亮起箭頭的那一排會整排移動一格，看清楚方向再翻。',
    '體力剩 30 以下會進入背水一戰，立刻補能量，攻擊也變強。',
    '連續配對不失誤，傷害會一直往上加。翻錯會停頓一下，連續次數也歸零。',
    '被凍住時狂按翻牌鍵可以提早掙脫。',
    '上方可以換盤面大小、改成輪流翻牌，或放自己的照片當牌面。'
  ],
  // 手機兩人同機時固定輪流翻，才不會搶著點同一塊螢幕
  createSim: ({ seed, solo }) => createSim({ seed, size: settings.size, mode: isTouch && solo === false ? 'turn' : settings.mode, mouse: isTouch ? 0 : settings.mouse }),
  touch: {
    blurb: '翻開兩張一樣的牌就會施法攻擊對手，先把對方的 100 點體力打光就獲勝。',
    help: [['點牌', '翻牌，湊成一對就攻擊'], ['格擋', '攻擊飛來、圈圈縮到貼身時按'], ['必殺', '能量滿時出現'], ['兩人玩', '輪流翻牌，左右各一組按鍵']],
    buttons: [
      { keys: ['power'], text: '格擋', lit: (sim, i) => sim.incoming(i) < 1 },
      { keys: ['attack', 'power'], text: '必殺', super: true }
    ],
    duo: {}
  },
  createBot,
  createView(THREE, el, opts) {
    canvas = el
    view = createScene(THREE, el, opts)
    view.cards.setFaces([...settings.faces])
    return view
  },
  createInput: createCardInput(() => view, () => canvas),
  hud: (sim) => ({
    clock: sim.sudden ? '驟死' : Math.ceil(sim.mode === 'turn' ? sim.turnLeft : sim.left),
    hurry: sim.mode === 'turn' ? sim.turnLeft < 4 : sim.frenzy,
    plates: sim.players.map((p, i) => ({ value: p.hp, heat: (RULES.hp - p.hp) * 1.4, gauge: Math.floor(p.gauge), ready: isTouch ? '必殺可用' : withKey('必殺', i, ['F+G', '.+/'], 'D'), hp: p.hp, hpMax: RULES.hp, hpCells: 5 }))
  }),
  result(sim) {
    const [a, b] = sim.players
    const row = (label, k) => ({ label, a: a.stats[k], b: b.stats[k] })
    return {
      scores: [a.stats.pairs, b.stats.pairs],
      rows: [{ label: '剩餘體力', a: a.hp, b: b.hp }, row('配對', 'pairs'), row('搶走對手的牌', 'steals'), row('搶下懸賞牌', 'bounties'), row('最多連續配對', 'maxCombo'), row('完美反彈', 'parries'), row('總傷害', 'dealt')]
    }
  },
  onEvent(e, { say, sfx, slowMo, rumble, combo, cutin, audio, names }) {
    sounds ??= createSounds(audio)
    const s = sounds
    switch (e.type) {
      case 'move': s.move(); break
      case 'flip': s.flip(e.second); break
      case 'cover': s.cover(); break
      case 'deal': s.deal(); if (e.n > 1) say('新的一副牌', 'small', 1100); break
      case 'deny': s.deny(); break
      case 'miss': s.miss(); rumble(e.id, 0.2, 90); break
      case 'match': s.match(e.combo, e.steal); s.cast(); if (e.bounty) s.bountyWin(); combo(e.id, e.combo, '連續配對'); break
      case 'bounty': s.bounty(); say('懸賞牌出現！', 'small', 900); break
      case 'clash': s.clash(); slowMo(0.4, 0.22); rumble(0, 0.5, 140); rumble(1, 0.5, 140); break
      case 'last': s.last(); rumble(e.id, 0.5, 200); break
      case 'shiftWarn': s.shiftWarn(); break
      case 'shift': s.shift(); break
      case 'heal': s.heal(); break
      case 'ward': s.ward(); break
      case 'reveal': s.reveal(); break
      case 'chaos': s.chaos(); break
      case 'freeze': s.freeze(); break
      case 'thaw': s.thaw(); break
      case 'struggle': s.struggle(); break
      case 'guard': sfx.swing(); break
      case 'block': case 'wardHit': sfx.guard(); break
      case 'parry': s.parry(e.n); slowMo(0.35, 0.25); rumble(e.id, 0.5, 120); break
      case 'hit': sfx.hit(Math.min(1, 0.2 + e.k * 0.7)); rumble(e.id, 0.3 + e.k * 0.6, 90 + e.k * 200); break
      case 'gaugeFull': sfx.full(); break
      case 'super': sfx.superStart(); cutin(e.id, SUPER_NAMES[e.id]); break
      case 'rush': e.last ? sfx.boom() : sfx.rush(e.n); break
      case 'turn': s.turn(e.id); say(`換${names[e.id]}`, 'small', 650); break
      case 'late': s.miss(); break
      case 'frenzy': say('狂熱時間！', 'hot', 1300); audio.setHot(true); break
      case 'sudden': say('驟死戰！', 'hot', 1500); sfx.go(); break
      case 'ko': sfx.ko(); slowMo(0.25, 1.1); rumble(e.id, 1, 450); break
      default:
    }
  }
}

// 選單背景的示範立刻換成新設定；正在進行的對戰不受影響，下一場才生效
function changed(e) {
  e?.target?.blur?.()
  if (view?.sim?.demo) view.sim.phase = 'over'
}
function openFaces() {
  // 對戰中打開會先暫停
  window.dispatchEvent(new Event('blur'))
  note.value = ''
  dialogRef.value.showModal()
}
// 先縮小再存，瀏覽器才放得下
async function shrink(file) {
  const bmp = await createImageBitmap(file)
  const c = document.createElement('canvas')
  c.width = c.height = 96
  const s = Math.min(bmp.width, bmp.height)
  c.getContext('2d').drawImage(bmp, (bmp.width - s) / 2, (bmp.height - s) / 2, s, s, 0, 0, 96, 96)
  return c.toDataURL('image/png')
}
async function addFiles(e) {
  const files = [...e.target.files]
  e.target.value = ''
  const done = await Promise.allSettled(files.map(shrink))
  settings.faces = [...settings.faces, ...done.filter((r) => r.status === 'fulfilled').map((r) => r.value)].slice(0, 32)
  const bad = done.filter((r) => r.status === 'rejected').length
  note.value = bad ? `有 ${bad} 個檔案不是能讀取的圖片。` : ''
}
function addUrl() {
  if (!url.value.trim()) return
  settings.faces = [...settings.faces, url.value.trim()].slice(0, 32)
  url.value = ''
}
async function applyFaces() {
  const bad = await view?.cards.setFaces([...settings.faces])
  if (!bad) return
  note.value = `有 ${bad} 張圖片讀取失敗，那個網站可能不允許外部使用。請先下載，再用「加入圖片」選檔。`
  dialogRef.value?.showModal()
}

onBeforeUnmount(stop)
</script>

<style>
.g01 { min-height: 100vh; background: #1c1440; }
.g01 .bar { flex-wrap: wrap; }
.g01 .bar-actions { order: 2; }
/* 體力到三位數也放得進血條框 */
.g01 .brawl.pixel .plate .pct { font-size: 7.6cqh; min-width: 2.1em; }
.g01-opts { order: 1; margin-left: auto; display: flex; flex-wrap: wrap; gap: 8px 14px; align-items: center; font-size: 14px; font-weight: 700; }
.g01-opts + .bar-actions, .g01 .bar:has(.g01-opts) .bar-actions { margin-left: 0; }
.g01-opts label { display: flex; align-items: center; gap: 6px; }
.g01-opts :is(select, button), .g01-faces button, .g01-add {
  padding: 7px 10px; color: #fff4e0; background: #3d2a6e; border: 2px solid #120a24; font: inherit; font-weight: 700; line-height: 1.2; cursor: pointer;
}
.g01-opts :is(select, button):hover, .g01-faces button:hover, .g01-add:hover { filter: brightness(1.15); }
.g01-opts :is(select, button):focus-visible, .g01-faces :is(button, input):focus-visible, .g01-add:focus-within { outline: 4px solid #ffc83a; outline-offset: 2px; }
.g01-faces { margin: auto; width: min(560px, 92vw); padding: 24px 28px; color: #fff4e0; background: #1e1238; border: 4px solid #6a4ab0; box-shadow: 0 0 0 4px #120a24; font-family: 'Noto Sans TC', 'Microsoft JhengHei', 'PingFang TC', system-ui, sans-serif; }
.g01-faces::backdrop { background: rgb(8 4 20 / 0.7); }
.g01-faces h2 { margin: 0 0 6px; color: #ffc83a; }
.g01-faces p { line-height: 1.6; }
.g01-pics { margin-top: 12px; display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 14px; }
.g01-pics button { padding: 0; width: 56px; height: 56px; }
.g01-pics img { display: block; width: 100%; height: 100%; object-fit: cover; }
.g01-add { display: grid; place-items: center; min-height: 56px; padding: 0 14px; }
.g01-add input { position: absolute; width: 1px; height: 1px; opacity: 0; }
.g01-url { display: flex; gap: 8px; }
.g01-url input { flex: 1; min-width: 0; padding: 8px 10px; font: inherit; color: #120a24; background: #fff4e0; border: 2px solid #120a24; }
.g01-row { display: flex; justify-content: flex-end; gap: 10px; margin-top: 18px; }
.g01-faces .ok { color: #120a24; background: #ffc83a; }
.g01-faces button:disabled { opacity: 0.45; cursor: default; }
@media (max-width: 760px) {
  .g01 .bar { gap: 8px; }
  .g01 .bar h1 { font-size: 19px; }
  .g01-opts { order: 3; margin: 0; gap: 8px; font-size: 0; }
  .g01-opts :is(select, button) { font-size: 14px; }
  .g01 .brawl:not(.phone) .stage { height: calc(100vh - 130px); }
  .g01 .brawl:not(.phone).pixel .plate { width: 46cqw; padding: 6px 8px; gap: 4px 6px; grid-template: 'name pct' auto 'hp pct' auto 'gauge pct' auto / minmax(0, 1fr) auto; }
  .g01 .brawl:not(.phone).pixel .plate-2 { grid-template: 'pct name' auto 'pct hp' auto 'pct gauge' auto / auto minmax(0, 1fr); }
  .g01 .brawl:not(.phone).pixel .combo { top: 15cqh; font-size: 7cqw; }
  .g01 .brawl:not(.phone).pixel .hp { height: 12px; border-width: 2px; }
  .g01 .brawl:not(.phone).pixel .gauge { height: 11px; border-width: 2px; }
  .g01 .brawl:not(.phone).pixel .portrait { display: none; }
  .g01 .brawl:not(.phone).pixel .plate .pct { font-size: 7.6cqw; min-width: 0; }
  .g01 .brawl:not(.phone).pixel .plate .plate-name { font-size: 12px; }
  .g01 .brawl:not(.phone).pixel .gauge span { font-size: 9px; line-height: 1.2; }
  .g01 .brawl:not(.phone).pixel .clock { top: 84px; font-size: 9cqw; }
  .g01 .brawl:not(.phone).pixel .callout { font-size: 13cqw; }
  .g01 .brawl:not(.phone).pixel .cutin { font-size: 11cqw; }
}
</style>
