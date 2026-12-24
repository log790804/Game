// 一場比賽：規則加上操作提示、輔助與教學。
// level：full 按一下就完成整個動作（只在單人時）｜hint 只提示｜off 都不要。雙人對戰兩邊永遠一樣，只有提示。
// tapped()：回傳這段時間有沒有用滑鼠、空白鍵或點畫面按過
import { createSim } from './sim.js'
import { createAdvisor, createCoach, createHelper } from './assist.js'

export function createMatch({ level = 'off', solo = false, learned = {}, onLearn, tapped, keys = null, ...rest } = {}) {
  const sim = createSim(rest)
  if (level === 'off') return sim
  const full = level === 'full' && solo
  const helper = full ? createHelper(0) : null
  // 畫面用的提示：誰要看、該按什麼
  const advisors = full ? [() => helper.tip] : solo ? [createAdvisor(0, 0.1)] : [createAdvisor(0), createAdvisor(1)]
  const coach = solo ? createCoach(full ? advisors[0] : createAdvisor(0), learned, onLearn, full) : null
  sim.guide = { keys, full, coach, tips: () => advisors.map((f) => f(sim)) }
  if (full) {
    sim.slow = 0.82
    sim.pace = sim.slow
  }
  const { step, update } = sim
  sim.update = (list) => update(helper ? [helper(sim, list[0]), ...list.slice(1)] : list)
  if (coach) {
    sim.step = (list) => {
      if (full && tapped?.()) list = [{ ...list[0], smartPress: true }, ...list.slice(1)]
      if (coach.hold(sim, list[0])) {
        for (const o of sim.moving()) { o.px = o.x; o.py = o.y }
        return
      }
      step(list)
    }
  }
  return sim
}
