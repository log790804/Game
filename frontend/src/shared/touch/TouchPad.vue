<template>
  <div class="pad" :class="[layout, `p${id + 1}`]" @contextmenu.prevent>
    <div v-if="stick === 'keys'" class="zone arrows" @pointerdown.prevent="slide" @pointermove="slide" @pointerup="lift" @pointercancel="lift" @lostpointercapture="lift">
      <i v-for="(sign, k) in ARROWS" :key="k" :class="[k, { held: arrow === k }]">{{ sign }}</i>
    </div>
    <div v-else-if="stick" class="zone" @pointerdown.prevent="grab" @pointermove="move" @pointerup="drop" @pointercancel="drop" @lostpointercapture="drop">
      <div class="base" :class="{ on: finger !== null }" :style="origin && { left: `${origin.x}px`, top: `${origin.y}px`, bottom: 'auto' }">
        <i :style="{ transform: `translate(${knob.x}px, ${knob.y}px)` }" />
      </div>
    </div>
    <div class="buttons">
      <button
        v-for="(b, i) in buttons"
        v-show="state[i].show"
        :key="i"
        type="button"
        tabindex="-1"
        :data-key="b.keys[0]"
        :class="[`b${i + 1}`, { lit: state[i].lit, down: downs[i] != null, super: b.super }]"
        @pointerdown.prevent="press(i, $event)"
        @pointerup="release(i, $event)"
        @pointercancel="release(i, $event)"
        @lostpointercapture="release(i, $event)"
      ><img v-if="state[i].icon" :src="state[i].icon" alt="">{{ state[i].text }}</button>
    </div>
  </div>
</template>

<script setup>
// 一位玩家的虛擬搖桿與按鍵。按下去的結果寫進 pad.js，由外殼併入遊戲輸入。
import { onBeforeUnmount, reactive, ref } from 'vue'

const props = defineProps({
  pad: { type: Object, required: true },
  id: { type: Number, default: 0 },
  layout: { type: String, default: 'solo' }, // solo：右下角一組｜side：靠自己那側排成一直排｜duel：兩人各自靠邊，下面一顆大的、上面一顆小的｜split：左右各一顆大按鍵｜lanes：左右各兩條音軌，第五顆在右上
  stick: { type: [Boolean, String], default: false }, // 'x'：只管左右，拇指上下偏掉也不影響｜'keys'：左右下三顆方向鍵
  buttons: { type: Array, required: true }, // [{ keys: ['attack'], … }]
  state: { type: Array, required: true } // [{ text, icon, lit, show }]，由外殼每格更新
})

const REACH = 46
const finger = ref(null)
const origin = ref(null)
const knob = reactive({ x: 0, y: 0 })
const downs = reactive({})

// 手指按在哪裡，搖桿就出現在哪裡，不用低頭找
function grab(e) {
  if (finger.value !== null) return
  finger.value = e.pointerId
  e.currentTarget.setPointerCapture(e.pointerId)
  const r = e.currentTarget.getBoundingClientRect()
  origin.value = { x: e.clientX - r.left, y: e.clientY - r.top, cx: e.clientX, cy: e.clientY }
}
function move(e) {
  if (e.pointerId !== finger.value) return
  const o = origin.value
  let dx = e.clientX - o.cx
  let dy = props.stick === 'x' ? 0 : e.clientY - o.cy
  const len = Math.hypot(dx, dy)
  // 推過頭時搖桿跟著手指走，往回推馬上有反應
  if (len > REACH) {
    const over = 1 - REACH / len
    o.x += dx * over; o.cx += dx * over
    o.y += dy * over; o.cy += dy * over
    dx -= dx * over
    dy -= dy * over
  }
  knob.x = dx
  knob.y = dy
  props.pad.stick(props.id, dx / REACH, -dy / REACH)
}
function drop(e) {
  if (e.pointerId !== finger.value) return
  finger.value = origin.value = null
  knob.x = knob.y = 0
  props.pad.stick(props.id, 0, 0)
}

// 方向鍵：手指不用離開螢幕，滑到哪一顆就換成哪一顆
const ARROWS = { left: '◀', right: '▶', down: '▼' }
const arrow = ref('')
function hold(k) {
  if (k === arrow.value) return
  if (arrow.value) props.pad.release(props.id, [arrow.value])
  if (k) props.pad.press(props.id, [k])
  arrow.value = k
}
function slide(e) {
  if (e.type === 'pointerdown' && finger.value === null) {
    finger.value = e.pointerId
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  if (e.pointerId !== finger.value) return
  const box = e.currentTarget.getBoundingClientRect()
  const row = e.currentTarget.querySelector('.down').getBoundingClientRect()
  const left = e.currentTarget.querySelector('.left').getBoundingClientRect()
  const right = e.currentTarget.querySelector('.right').getBoundingClientRect()
  hold(e.clientY > row.top + 6 && e.clientY <= box.bottom + 40 ? 'down' : e.clientX < (left.right + right.left) / 2 ? 'left' : 'right')
}
function lift(e) {
  if (e.pointerId !== finger.value) return
  finger.value = null
  hold('')
}

function press(i, e) {
  if (downs[i] != null) return
  downs[i] = e.pointerId
  e.currentTarget.setPointerCapture(e.pointerId)
  props.pad.press(props.id, props.buttons[i].keys)
}
function release(i, e) {
  if (downs[i] !== e.pointerId) return
  downs[i] = null
  props.pad.release(props.id, props.buttons[i].keys)
}
onBeforeUnmount(() => props.pad.clear())
</script>

<style scoped>
.pad, .pad * { touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent; }
.pad { position: absolute; inset: 0; pointer-events: none; font-family: 'Arial Black', 'Noto Sans TC', 'PingFang TC', sans-serif; }
.zone { position: absolute; left: 0; bottom: 0; width: 44%; height: 74%; pointer-events: auto; }
.base {
  position: absolute; left: calc(84px + env(safe-area-inset-left)); bottom: calc(26px + env(safe-area-inset-bottom)); width: 112px; height: 112px; margin-left: -56px;
  border: 3px solid rgb(255 244 224 / 0.45); border-radius: 50%; background: rgb(18 10 36 / 0.32); opacity: 0.75;
}
.base.on { margin-top: -56px; opacity: 1; }
.base i { position: absolute; left: 50%; top: 50%; width: 52px; height: 52px; margin: -26px; border: 3px solid #120a24; border-radius: 50%; background: #fff4e0; opacity: 0.85; }

button {
  position: absolute; display: grid; place-items: center; width: 70px; height: 70px; padding: 4px; pointer-events: auto; color: #fff4e0; font-family: inherit; font-weight: 900; font-size: 16px; line-height: 1.15;
  background: rgb(74 58 134 / 0.46); border: 3px solid rgb(18 10 36 / 0.8); border-radius: 50%; box-shadow: inset 0 0 0 2px rgb(255 244 224 / 0.5);
  text-shadow: 0 0 3px #120a24, 0 0 3px #120a24, 0 0 5px #120a24; /* 底色半透明才看得到後面的角色，字靠描邊看清楚 */
}
button img { width: 46px; height: 46px; image-rendering: pixelated; pointer-events: none; }
button.lit { color: #120a24; text-shadow: none; background: rgb(255 200 58 / 0.8); box-shadow: inset 0 0 0 2px #fff6c8; }
button.super { color: #120a24; text-shadow: none; background: #ffc83a; animation: call 0.5s steps(3) infinite alternate; }
button.down { transform: scale(0.9); filter: brightness(1.35); }
.solo button { right: calc(var(--x) + env(safe-area-inset-right)); bottom: calc(var(--y) + env(safe-area-inset-bottom)); }
.solo .b1 { --x: 20px; --y: 20px; width: 88px; height: 88px; font-size: 19px; }
/* 兩人共用時往上移，不蓋住玩家 2 的圖示 */
.solo.shared .b1 { --y: 118px; }
.solo .b2 { --x: 120px; --y: 14px; }
.solo .b3 { --x: 24px; --y: 120px; }
.solo .b4 { --x: 108px; --y: 98px; }
.solo .b5 { --x: 198px; --y: 58px; width: 62px; height: 62px; font-size: 15px; }
.arrows { width: calc(196px + env(safe-area-inset-left)); height: 186px; }
.arrows i {
  position: absolute; display: grid; place-items: center; width: 84px; height: 78px; color: #fff4e0; font-style: normal; font-size: 26px; font-variant-emoji: text;
  background: rgb(74 58 134 / 0.78); border: 3px solid #120a24; border-radius: 18px; box-shadow: inset 0 0 0 2px rgb(255 244 224 / 0.4);
}
.arrows .left { left: calc(10px + env(safe-area-inset-left)); bottom: calc(82px + env(safe-area-inset-bottom) / 2); }
.arrows .right { left: calc(104px + env(safe-area-inset-left)); bottom: calc(82px + env(safe-area-inset-bottom) / 2); }
.arrows .down { left: calc(52px + env(safe-area-inset-left)); width: 94px; height: 62px; bottom: calc(10px + env(safe-area-inset-bottom) / 2); }
.arrows i.held { filter: brightness(1.5); }
.split button { bottom: calc(8px + env(safe-area-inset-bottom) / 2); width: 100px; height: 100px; font-size: 20px; }
/* 搶快的遊戲：按到按鍵周圍也算 */
.split button::before { content: ''; position: absolute; inset: -100px -40px -30px; }
.split .b1 { right: calc(24px + env(safe-area-inset-right)); }
.split .b2 { left: calc(24px + env(safe-area-inset-left)); }
.lanes button { bottom: calc(10px + env(safe-area-inset-bottom) / 2); width: 96px; height: 104px; border-radius: 20px; font-size: 18px; }
.lanes .b1 { left: calc(10px + env(safe-area-inset-left)); background: rgb(196 46 106 / 0.8); }
.lanes .b2 { left: calc(114px + env(safe-area-inset-left)); background: rgb(24 128 184 / 0.8); }
.lanes .b3 { right: calc(114px + env(safe-area-inset-right)); background: rgb(66 150 40 / 0.8); }
.lanes .b4 { right: calc(10px + env(safe-area-inset-right)); background: rgb(112 58 196 / 0.8); }
/* 看著音符時手指會飄，按鍵上方與外側也算 */
.lanes :is(.b1, .b2, .b3, .b4)::before { content: ''; position: absolute; inset: -80px -4px -30px; }
.lanes .b1::before { left: -80px; }
.lanes .b4::before { right: -80px; }
.lanes .b2::before { right: -40px; }
.lanes .b3::before { left: -40px; }
.lanes .b5 { right: calc(18px + env(safe-area-inset-right)); top: 62px; bottom: auto; width: 74px; height: 74px; border-radius: 50%; font-size: 17px; z-index: 1; }
.side .buttons { position: absolute; top: 24%; bottom: 0; display: flex; flex-direction: column; justify-content: center; gap: 14px; }
.side.p1 .buttons { left: calc(8px + env(safe-area-inset-left)); }
.side.p2 .buttons { right: calc(8px + env(safe-area-inset-right)); }
.side button { position: static; width: 64px; height: 64px; font-size: 15px; }
.side.p1 button:not(.lit, .super) { background: rgb(150 40 60 / 0.8); }
.side.p2 button:not(.lit, .super) { background: rgb(36 84 160 / 0.8); }
/* 兩人搶快：各自的拇指在自己那側，按鍵外圍也算，但不會碰到對方 */
.duel .b1 { bottom: calc(8px + env(safe-area-inset-bottom) / 2); width: 104px; height: 104px; font-size: 20px; }
.duel .b2 { bottom: calc(126px + env(safe-area-inset-bottom) / 2); width: 80px; height: 80px; font-size: 16px; }
.duel.p1 .b1 { left: calc(10px + env(safe-area-inset-left)); }
.duel.p1 .b2 { left: calc(22px + env(safe-area-inset-left)); }
.duel.p2 .b1 { right: calc(10px + env(safe-area-inset-right)); }
.duel.p2 .b2 { right: calc(22px + env(safe-area-inset-right)); }
.duel button::before { content: ''; position: absolute; inset: -7px -60px -30px; }
.duel .b2::before { inset: -30px -60px -7px; }
.duel.p1 button:not(.lit, .super) { background: rgb(150 40 60 / 0.8); }
.duel.p2 button:not(.lit, .super) { background: rgb(36 84 160 / 0.8); }
@media (max-width: 720px) {
  .lanes button { width: 86px; }
  .lanes .b1 { left: calc(6px + env(safe-area-inset-left)); }
  .lanes .b2 { left: calc(98px + env(safe-area-inset-left)); }
  .lanes .b3 { right: calc(98px + env(safe-area-inset-right)); }
  .lanes .b4 { right: calc(6px + env(safe-area-inset-right)); }
}
@keyframes call { to { filter: brightness(1.25); } }
@media (prefers-reduced-motion: reduce) { button.super { animation: none; } }
</style>
