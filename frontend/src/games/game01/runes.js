// 符文牌的種類與效果。攻擊以外的牌也會附帶一點傷害，所以每次配對都有感。
export const KINDS = {
  attack: { name: '攻擊', text: '火力全開', color: '#ff5a4a', ramp: 'fire', dmg: 9 },
  heal: { name: '治療', text: '回復生命', color: '#6fe06a', ramp: 'leaf', dmg: 4, heal: 10 },
  frost: { name: '冰凍', text: '凍住對手', color: '#5fc8ff', ramp: 'ice', dmg: 5, freeze: 1.6 },
  ward: { name: '護盾', text: '抵擋下一擊', color: '#ffc83a', ramp: 'gold', dmg: 4 },
  reveal: { name: '透視', text: '翻開六張牌', color: '#c08aff', ramp: 'violet', dmg: 4 },
  chaos: { name: '混亂', text: '牌的位置互換', color: '#c08aff', ramp: 'violet', dmg: 4 }
}

// 順序同時是圖集裡的格號
export const RUNES = [
  ['sword', 'attack'], ['flame', 'attack'], ['bolt', 'attack'], ['sun', 'attack'], ['star', 'attack'], ['paw', 'attack'],
  ['heart', 'heal'], ['potion', 'heal'], ['clover', 'heal'],
  ['crystal', 'frost'], ['moon', 'frost'],
  ['shield', 'ward'], ['crown', 'ward'],
  ['eye', 'reveal'], ['key', 'reveal'],
  ['skull', 'chaos']
].map(([name, kind], id) => ({ id, name, kind }))

export const SIZES = {
  '4x4': { cols: 4, rows: 4 },
  '6x4': { cols: 6, rows: 4 },
  '6x6': { cols: 6, rows: 6 },
  '8x8': { cols: 8, rows: 8 }
}

// 小盤面從各類抽固定張數，避免整盤都是同一種效果
const QUOTA = { 8: { attack: 4, heal: 1, frost: 1, ward: 1, trick: 1 }, 12: { attack: 5, heal: 2, frost: 2, ward: 1, trick: 2 } }
const group = (r) => (r.kind === 'reveal' || r.kind === 'chaos' ? 'trick' : r.kind)

export function shuffle(list, rnd) {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// 回傳 pairs 個不重複的牌面：{ rune, dark }。超過 16 種時加入深色牌面的版本
export function pickFaces(pairs, rnd) {
  const quota = QUOTA[pairs]
  if (quota) {
    const left = { ...quota }
    return shuffle(RUNES, rnd).filter((r) => left[group(r)]-- > 0).map((r) => ({ rune: r.id, dark: false }))
  }
  const all = RUNES.map((r) => ({ rune: r.id, dark: false }))
  const dark = shuffle(RUNES, rnd).map((r) => ({ rune: r.id, dark: true }))
  return [...all, ...dark].slice(0, pairs)
}
