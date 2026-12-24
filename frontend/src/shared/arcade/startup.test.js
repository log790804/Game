import test from 'node:test'
import assert from 'node:assert/strict'
import { explain, LOST, SLOW_TRIES, SLOW_WAIT } from './startup.js'

test('啟動失敗會分辨真正的原因，並保留原文', () => {
  const kind = (m, r) => explain(new Error(m), r).kind
  assert.equal(kind('Error creating WebGL context.'), 'webgl')
  assert.equal(kind('Error creating WebGL context.', 'Web page caused context loss and was blocked'), 'blocked')
  assert.equal(kind(LOST), 'blocked')
  assert.equal(kind('圖片載入失敗：/assets/G20/pixel/sky.png'), 'network')
  assert.equal(kind('Failed to fetch dynamically imported module: x'), 'network')
  assert.equal(kind("Cannot read properties of null (reading 'x')"), 'code')
  assert.match(explain(new Error('Error creating WebGL context.'), 'GPU disabled').detail, /GPU disabled/)
  assert.equal(explain(null).kind, 'code')
})

test('自動重試的總時間超過瀏覽器停用 3D 的 2 分鐘', () => {
  assert.ok(SLOW_TRIES * SLOW_WAIT > 130000)
})
