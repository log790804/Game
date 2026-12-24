import test from 'node:test'
import assert from 'node:assert/strict'
import { trackListeners, trackResources } from './screen.js'

test('離開遊戲時，沒刪掉的顯示卡資源會全部補刪', () => {
  const gone = []
  const gl = {}
  for (const k of ['Texture', 'Buffer', 'Framebuffer', 'Renderbuffer', 'Program', 'Shader', 'VertexArray']) {
    gl[`create${k}`] = (t) => ({ k, t })
    gl[`delete${k}`] = (o) => gone.push(o)
  }
  const res = trackResources(gl)
  const a = gl.createTexture()
  gl.createTexture()
  assert.equal(gl.createShader('vertex').t, 'vertex')
  gl.createProgram()
  gl.deleteTexture(a)
  assert.equal(res.count().Texture, 1)
  assert.equal(res.clear(), 3)
  assert.equal(gone.length, 4)
  assert.ok(Object.values(res.count()).every((n) => n === 0))
  assert.equal(res.clear(), 0)
})

test('歸還畫布時，遊戲掛上的監聽全部拿掉，之後還能再掛', () => {
  const el = new EventTarget()
  let n = 0
  const off = trackListeners(el)
  el.addEventListener('tap', () => { n += 1 })
  el.dispatchEvent(new Event('tap'))
  off()
  el.dispatchEvent(new Event('tap'))
  assert.equal(n, 1)
  el.addEventListener('tap', () => { n += 1 })
  el.dispatchEvent(new Event('tap'))
  assert.equal(n, 2)
})
