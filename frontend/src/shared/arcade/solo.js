// 電腦版單人模式的按鍵。右手只管方向鍵，其他功能全在左手，每款都用同一套分工。
// 不用 Shift：會切換中文輸入法，連按還會跳出 Windows 的相黏鍵。
import { isTouch } from '../touch/device.js'

const CODES = {
  left: ['ArrowLeft'], right: ['ArrowRight'], up: ['ArrowUp'], down: ['ArrowDown'],
  space: ['Space'], a: ['KeyA'], s: ['KeyS'], d: ['KeyD'], f: ['KeyF'], g: ['KeyG']
}
const CAPS = { left: '←', right: '→', up: '↑', down: '↓', space: '空白鍵', a: 'A', s: 'S', d: 'D', f: 'F', g: 'G' }
const DIRS = ['left', 'right', 'up', 'down']

// { 動作: 'space a' } 轉成輸入模組用的按鍵代碼
export const soloBindings = (keys) => Object.fromEntries(Object.entries(keys).map(([action, list]) => [action, list.split(' ').flatMap((k) => CODES[k] ?? [k])]))

// 說明分成左手與右手兩欄。每一列是 [按鍵, 說明]：空格代表哪一顆都可以，加號代表一起按
export function soloHelp(rows) {
  const cap = (k) => k.split('+').map((c) => CAPS[c] ?? c).join('＋')
  const right = ([keys]) => keys.split(/[ +]/).every((k) => DIRS.includes(k))
  const list = rows.map(([keys, text]) => ({ right: right([keys]), row: [keys.split(' ').map(cap), text] }))
  return [list.filter((r) => !r.right).map((r) => r.row), list.filter((r) => r.right).map((r) => r.row)]
}

// 現在是不是電腦版單人。畫面上的按鍵提示要跟著換，由外殼在開始與回到選單時設定
export const play = { solo: false }
// 雙人時顯示各自的按鍵；單人時只提示玩家自己，電腦那邊留白；手機沒有按鍵
export const keyFor = (i, duo, solo) => (isTouch ? '' : play.solo ? (i ? '' : solo) : duo[i])
// 「必殺 D」這類文字；電腦那邊只留名稱
export const withKey = (name, i, duo, solo) => `${name} ${keyFor(i, duo, solo)}`.trim()
