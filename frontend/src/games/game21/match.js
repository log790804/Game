// 一場比賽：規則加上操作提示、輔助與教學。
// level：full 自動跑位與放寬時機（只在單人時）｜hint 只提示｜off 都不要。雙人對戰兩邊永遠一樣，只有提示。
import { createSim } from './sim.js'
import { createAdvisor, createCoach, createHelper, LEAD } from './assist.js'

export function createMatch({ level = 'off', solo = false, learned = {}, onLearn, keys = null, ...rest } = {}) {
  const sim = createSim(rest)
  if (level === 'off') return sim
  const full = level === 'full' && solo
  const helper = solo ? createHelper(0, { assist: full }) : null
  const coach = solo ? createCoach(0, learned, onLearn) : null
  // 畫面用的提示：誰要看、該按什麼
  const advisors = solo ? [createAdvisor(0, full ? LEAD : 0)] : [createAdvisor(0), createAdvisor(1)]
  sim.guide = { keys, coach, tips: () => advisors.map((f) => f(sim)) }
  if (full) {
    sim.slow = 0.82
    sim.pace = sim.slow
  }
  const { step, update } = sim
  sim.update = (list) => update(helper ? [helper(sim, list[0]), ...list.slice(1)] : list)
  if (coach) {
    sim.step = (list) => {
      if (coach.hold(sim, list[0])) {
        for (const o of sim.moving()) { o.px = o.x; o.py = o.y }
        return
      }
      step(list)
    }
  }
  return sim
}
