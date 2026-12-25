// 成語庫：把 idioms.js 的字串拆開，並算出每個成語後面還能接幾條，出題時才不會太快接到死路。
import { COMMON, RARE } from './idioms.js'

export const PACKS = [['common', '常見成語'], ['all', '加入少見']]
export const DEEP = 8

const parse = (s) => s.split(' ').map((x) => ({
  text: x.slice(0, 4),
  typos: (x.slice(4).match(/../gu) ?? []).map((t) => ({ at: +t[0], ch: t[1] }))
}))
export const misspell = (word, { at, ch }) => word.text.slice(0, at) + ch + word.text.slice(at + 1)

function build(list) {
  const heads = new Map()
  for (const w of list) {
    if (!heads.has(w.text[0])) heads.set(w.text[0], [])
    heads.get(w.text[0]).push(w)
  }
  const from = (ch) => heads.get(ch) ?? []
  let depth = new Map(list.map((w) => [w.text, 0]))
  for (let k = 0; k < DEEP; k += 1) depth = new Map(list.map((w) => [w.text, from(w.text[3]).reduce((m, n) => (n === w ? m : Math.max(m, 1 + depth.get(n.text))), 0)]))
  return { list, from, depth: (w) => depth.get(w.text), starts: list.filter((w) => depth.get(w.text) >= DEEP) }
}

const cache = new Map()
export function usePack(name) {
  if (!cache.has(name)) cache.set(name, build(parse(name === 'all' ? `${COMMON} ${RARE}` : COMMON)))
  return cache.get(name)
}
