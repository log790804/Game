// 平台爭霸角色圖集的一次性動作。記憶對戰、節奏對戰、冰球與方塊對戰也用同一套圖集，
// 格數有變動時只要改這裡。
import { reactFrame, spread, swingFrame } from '../../../shared/pixel/swing.js'

// 出招類：[起手格數, 收招格數]。動作表在 art/pixel/isle_moves.py
export const SWING = { jab1: [3, 3], jab2: [3, 3], jab3: [4, 5], upper: [4, 5], smash: [4, 5], wave: [4, 5], dashHit: [3, 5], grab: [3, 2] }
const LOOP = { idle: 10, win: 9, dizzy: 14, caught: 26, fly: 32, run: 32, charge: 14, cast: 14, beam: 16 }

// name：動作；t：經過秒數；dur：整段秒數；hit：出招類揮出的時間。傳回 [圖集動作, 第幾格]
export function clip(name, t, dur, hit = dur * 0.22) {
  if (SWING[name]) return [name, swingFrame(t, hit, hit + dur * 0.16, dur, SWING[name][0], 0, SWING[name][1])]
  // 受擊分打頭（hurt）與打肚子（gut）
  if (name === 'hurt' || name === 'gut') return ['hurt', (name === 'gut' ? 5 : 0) + reactFrame(t, t, dur)]
  if (name === 'guard') {
    const edge = Math.min(t, dur - t)
    return edge < 0.06 ? ['guardIn', edge < 0.03 ? 0 : 1] : ['guard', Math.floor(t * 6)]
  }
  // 被打飛：折起身子後翻轉
  if (name === 'fly') return t < 0.1 ? ['launch', spread(t, 0, 0.1, 0, 2)] : ['fly', Math.floor((t - 0.1) * LOOP.fly)]
  if (name === 'down') return ['down', t < 0.05 ? 0 : t < 0.14 ? 1 : t < 0.2 ? 2 : 3]
  if (name === 'flip') return ['flip', spread(t, 0, dur, 0, 11)]
  if (name === 'land') return ['land', spread(t, 0, dur, 0, 3)]
  if (name === 'stand') return ['stand', spread(t, 0, dur, 0, 5)]
  return [name, Math.floor(t * (LOOP[name] ?? 8))]
}
