// 招式與角色資料。時間單位是秒，距離是像素（擂台寬 1040，角色高約 118）。
// reach 是從角色中心往前的攻擊距離，lo / hi 是攻擊涵蓋的高度。
export const MOVES = {
  jab1: { name: '刺拳', wind: 0.05, live: 0.06, rest: 0.13, dmg: 3, reach: 74, lo: 40, hi: 100, push: 120, lift: 0, stun: 0.24, stop: 0.05, guard: 5, step: 90, next: { attack: 'jab2', power: 'spin' } },
  jab2: { name: '直拳', wind: 0.05, live: 0.06, rest: 0.15, dmg: 3, reach: 80, lo: 40, hi: 100, push: 130, lift: 0, stun: 0.27, stop: 0.055, guard: 5, step: 120, next: { attack: 'hook', power: 'spin' } },
  hook: { name: '重勾拳', wind: 0.1, live: 0.08, rest: 0.26, dmg: 7, reach: 86, lo: 34, hi: 110, push: 420, lift: 330, stun: 0.4, stop: 0.1, guard: 14, step: 190, heavy: true, fly: true },
  kick: { name: '側踢', wind: 0.1, live: 0.08, rest: 0.2, dmg: 7, reach: 98, lo: 30, hi: 92, push: 270, lift: 0, stun: 0.3, stop: 0.08, guard: 13, step: 80, heavy: true, next: { power: 'spin' } },
  spin: { name: '迴旋踢', wind: 0.13, live: 0.1, rest: 0.27, dmg: 9, reach: 104, lo: 34, hi: 112, push: 620, lift: 260, stun: 0.45, stop: 0.12, guard: 18, step: 170, heavy: true, fly: true },
  upper: { name: '昇拳', wind: 0.07, live: 0.13, rest: 0.33, dmg: 8, reach: 70, lo: 30, hi: 168, push: 90, lift: 690, stun: 0.6, stop: 0.11, guard: 14, step: 60, heavy: true, fly: true, rise: 330 },
  sweep: { name: '掃堂腿', wind: 0.12, live: 0.09, rest: 0.24, dmg: 6, reach: 104, lo: 0, hi: 34, push: 110, lift: 240, stun: 0.4, stop: 0.08, guard: 12, step: 110, heavy: true, fly: true },
  rush: { name: '衝肘', wind: 0.07, live: 0.12, rest: 0.22, dmg: 7, reach: 78, lo: 30, hi: 96, push: 380, lift: 90, stun: 0.36, stop: 0.09, guard: 14, step: 460, heavy: true },
  fly: { name: '飛踢', wind: 0.09, live: 0.18, rest: 0.24, dmg: 9, reach: 90, lo: 24, hi: 92, push: 560, lift: 260, stun: 0.45, stop: 0.12, guard: 18, step: 560, heavy: true, fly: true, rise: 230 },
  airJab: { name: '空中拳', air: true, wind: 0.05, live: 0.1, rest: 0.12, dmg: 5, reach: 78, lo: 10, hi: 98, push: 170, lift: 250, stun: 0.34, stop: 0.07, guard: 8, step: 0 },
  dive: { name: '流星腳', air: true, wind: 0.09, live: 0.6, rest: 0.14, dmg: 8, reach: 66, lo: -14, hi: 70, push: 300, lift: 160, stun: 0.4, stop: 0.1, guard: 15, step: 0, heavy: true, plunge: true }
}

export const THROW = { wind: 0.06, live: 0.07, rest: 0.34, reach: 72, tech: 0.2, dmg: 13 }

// special、air（空中）：一格能量；ultimate：三格能量
export const FIGHTERS = {
  flame: {
    name: '阿焰', title: '熱血火拳', tip: '最均衡，追擊快', speed: 1, power: 1, tough: 1,
    special: '烈焰衝拳', air: '隕火腳', ultimate: '炎龍百裂拳', color: '#ff6a3d', glow: '#ffd257'
  },
  wind: {
    name: '小嵐', title: '旋風舞者', tip: '動作快，擅長空戰', speed: 1.14, power: 0.98, tough: 0.97,
    special: '旋風連踢', air: '旋風升空', ultimate: '青嵐龍捲', color: '#2fc48d', glow: '#b9ffd9'
  },
  volt: {
    name: '雷雷', title: '電光射手', tip: '能遠攻，貼身較弱', speed: 1.02, power: 1.01, tough: 1,
    special: '奔雷電球', air: '天雷', ultimate: '萬雷天光砲', color: '#7a6bff', glow: '#fff27a'
  },
  rock: {
    name: '大磐', title: '震地力士', tip: '慢而重，能硬吃一拳', speed: 0.88, power: 1, tough: 1.04,
    special: '裂地波', air: '泰山壓頂', ultimate: '崩山落岩', color: '#d08a3a', glow: '#ffe0a3'
  }
}
export const FIGHTER_IDS = Object.keys(FIGHTERS)
