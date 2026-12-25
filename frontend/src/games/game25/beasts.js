// 五種怪獸的資料。數值是一階的；往上每升一階，血量與攻擊大約變兩倍多，招式也換成更大的。
export const STAGES = 4
export const KINDS = ['lion', 'turtle', 'bird', 'deer', 'dragon']
export const ROLE = { atk: '攻擊', def: '防禦' }

// range 射程、speed 走路速度、every 每次攻擊的間隔、wait 招式冷卻（秒）、siege 對塔的倍率
export const BEASTS = {
  lion: {
    role: 'atk', job: '近戰猛攻', color: '#ff8a2a', hp: 62, dmg: 12, range: 0.9, speed: 2.19, every: 0.8, wait: 5,
    names: ['火絨崽', '炎爪獅', '烈鬃獅', '日冕獅王'],
    skills: ['火爪', '三連火爪', '烈焰衝撞', '日冕隕落']
  },
  turtle: {
    role: 'def', job: '擋在前面', color: '#7ac050', hp: 145, dmg: 7, range: 0.9, speed: 1.38, every: 1.1, wait: 6,
    names: ['石殼崽', '岩甲龜', '山脊龜', '崑崙玄龜'],
    skills: ['縮殼', '震地', '岩刺陣', '崑崙降臨']
  },
  bird: {
    role: 'atk', job: '遠距射擊', color: '#ffd23a', hp: 36, dmg: 11, range: 4.2, speed: 1.88, every: 1.1, wait: 5.5,
    names: ['電絨雛', '雷羽鳥', '暴雷鷹', '天雷神鳥'],
    skills: ['電球', '連鎖閃電', '雷暴雲', '萬雷天牢']
  },
  deer: {
    role: 'def', job: '冰凍和護盾', color: '#8feaff', hp: 88, dmg: 6, range: 2.6, speed: 1.62, every: 1.1, wait: 6,
    names: ['霜團子', '霜角鹿', '冰晶鹿', '極光鹿王'],
    skills: ['冰息', '冰環', '霜晶護盾', '絕對零度']
  },
  dragon: {
    role: 'atk', job: '拆塔最快', color: '#b06aff', hp: 60, dmg: 13, range: 2.3, speed: 1.31, every: 1.5, wait: 6.5, siege: 1.35,
    names: ['龍蛋仔', '晶翼龍', '晶焰龍', '虛空龍皇'],
    skills: ['紫焰', '晶焰吐息', '晶爆三連', '虛空吞噬']
  }
}
export const GROW = { hp: 2.35, dmg: 2.15 }
export const SIZE = [0.75, 1.05, 1.5, 2.2] // 各階身高（公尺）
export const statOf = (kind, stage) => ({
  hp: Math.round(BEASTS[kind].hp * GROW.hp ** (stage - 1)),
  dmg: BEASTS[kind].dmg * GROW.dmg ** (stage - 1)
})
export const nameOf = (kind, stage) => BEASTS[kind].names[stage - 1]
export const skillOf = (kind, stage) => BEASTS[kind].skills[stage - 1]
