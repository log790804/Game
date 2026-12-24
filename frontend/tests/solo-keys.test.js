import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { keyFor, play, soloBindings, soloHelp, withKey } from '../src/shared/arcade/solo.js'
import { createInput } from '../src/shared/arcade/input.js'

const GAMES = new URL('../src/games/', import.meta.url)
const views = readdirSync(GAMES).filter((d) => /^game\d+$/.test(d)).map((d) => [d, readFileSync(new URL(`${d}/Game${d.slice(4)}View.vue`, GAMES), 'utf8')])
const ARROWS = ['left', 'right', 'up', 'down']

test('單人按鍵：移動只用方向鍵，其他功能都在左手', () => {
  for (const [id, src] of views) {
    if (id === 'game22') continue // 找不同以點擊為主，按鍵寫在自己的 pointer.js
    const m = src.match(/\n  solo: \{[\s\S]*?keys: \{(.*?)\}/)
    assert.ok(m, `${id} 沒有單人按鍵`)
    for (const [, action, list] of m[1].matchAll(/(\w+): '([^']+)'/g)) {
      const keys = list.split(' ')
      const left = keys.filter((k) => !ARROWS.includes(k))
      assert.ok(left.every((k) => ['space', 'a', 's', 'd', 'f'].includes(k)), `${id} ${list}`)
      if (['left', 'right', 'up', 'brake'].includes(action)) assert.equal(left.length, 0, `${id} ${action}`)
      // 有些遊戲的「上」就叫 jump
      else if (!['jump', 'down'].includes(action)) assert.ok(left.length, `${id} ${action} 左手沒有按鍵`)
    }
  }
})

test('按鍵說明分成左右手，單人時電腦那邊不顯示按鍵', () => {
  assert.deepEqual(soloHelp([['left right', '移動'], ['space a', '跳'], ['down+a', '下刺']]), [[[['空白鍵', 'A'], '跳'], [['↓＋A'], '下刺']], [[['←', '→'], '移動']]])
  assert.equal(keyFor(1, ['G', '/'], 'D'), '/')
  play.solo = true
  assert.equal(withKey('必殺', 0, ['G', '/'], 'D'), '必殺 D')
  assert.equal(withKey('必殺', 1, ['G', '/'], 'D'), '必殺')
  play.solo = false
})

test('單鍵絕招等於同時按下兩顆鍵，能量不足時不作用；選單開著時不攔按鍵', () => {
  const on = {}
  const saved = [globalThis.window, globalThis.document]
  globalThis.window = { addEventListener: (t, f) => (on[t] = f), removeEventListener() {} }
  globalThis.document = { addEventListener() {}, removeEventListener() {} }
  let ready = false
  let active = true
  let blocked = 0
  const input = createInput([soloBindings({ attack: 'space a', power: 's', super: 'd' }), {}], { solo: () => true, active: () => active, chord: { keys: ['attack', 'power'], ready: () => ready } })
  // 中文輸入法開著時 key 是 Process，只有 code 能認出按了哪顆鍵
  const press = (code) => on.keydown({ code, key: 'Process', isComposing: true, preventDefault: () => blocked++ })
  press('KeyD')
  let r = input.read()[0]
  assert.ok(!r.attack && !r.power)
  on.keyup({ code: 'KeyD' })
  ready = true
  press('KeyD')
  r = input.read()[0]
  assert.ok(r.attackPress && r.powerPress)
  r = input.read()[0]
  assert.ok(r.attack && r.power && !r.attackPress)
  on.keyup({ code: 'KeyD' })
  active = false
  blocked = 0
  press('Space')
  assert.equal(blocked, 0)
  assert.ok(!input.read()[0].attack)
  input.dispose()
  ;[globalThis.window, globalThis.document] = saved
})
