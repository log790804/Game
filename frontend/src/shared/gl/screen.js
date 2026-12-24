// 全站共用的一張 WebGL 畫布。每換一款遊戲就重開 WebGL，會讓顯示卡的負擔一直累積，
// 所以只開一次：離開遊戲時刪掉裡面所有東西，下一款接著用。
const KINDS = ['Texture', 'Buffer', 'Framebuffer', 'Renderbuffer', 'Program', 'Shader', 'VertexArray']

// 記住還沒刪掉的顯示卡資源，離開時才能確定全部清空
export function trackResources(gl) {
  const live = new Map(KINDS.map((k) => [k, new Set()]))
  for (const [kind, set] of live) {
    const create = gl[`create${kind}`]
    const remove = gl[`delete${kind}`]
    gl[`create${kind}`] = function (...a) {
      const o = create.apply(gl, a)
      if (o) set.add(o)
      return o
    }
    gl[`delete${kind}`] = function (o) {
      set.delete(o)
      return remove.call(gl, o)
    }
  }
  return {
    count: () => Object.fromEntries([...live].map(([k, s]) => [k, s.size])),
    // 回傳遊戲自己沒清掉、由這裡補刪的數量
    clear() {
      let n = 0
      for (const [kind, set] of live) for (const o of [...set]) { gl[`delete${kind}`](o); n += 1 }
      return n
    }
  }
}

// 記住掛在畫布上的監聽，歸還時全部拿掉，不會影響下一款
export function trackListeners(el) {
  const list = []
  const add = el.addEventListener
  el.addEventListener = function (type, fn, o) {
    list.push([type, fn, o])
    return add.call(el, type, fn, o)
  }
  return () => { for (const a of list.splice(0)) el.removeEventListener(...a) }
}

// 要求哪一顆顯示卡。預設用效能較好的；啟動失敗後重試時改由瀏覽器自己選
let power = 'high-performance'
let screen = null

export function takeCanvas() {
  if (screen?.gl?.isContextLost()) dropCanvas()
  if (!screen) {
    const canvas = document.createElement('canvas')
    screen = { canvas, gl: null, res: null, unlisten: trackListeners(canvas) }
  }
  return screen.canvas
}

// 每款遊戲有自己的 renderer，但共用同一個 WebGL
export function openRenderer(THREE, canvas) {
  const s = screen
  if (s?.canvas !== canvas) throw new Error('畫布已經歸還')
  if (!s.gl) {
    s.gl = canvas.getContext('webgl2', { alpha: false, depth: true, stencil: false, antialias: false, powerPreference: power })
    if (!s.gl) throw new Error('Error creating WebGL context.')
    s.res = trackResources(s.gl)
  }
  const renderer = new THREE.WebGLRenderer({ canvas, context: s.gl, antialias: false })
  // 上一款留下的混色、遮罩等狀態先還原成預設值
  renderer.resetState()
  return renderer
}

// 離開遊戲：清空顯示卡資源與監聽，畫布縮到最小等下一款
export function releaseCanvas() {
  if (!screen) return
  const { canvas, gl, res, unlisten } = screen
  unlisten()
  canvas.remove()
  canvas.removeAttribute('style')
  if (!gl) return
  if (gl.isContextLost()) { dropCanvas(); return }
  gl.useProgram(null)
  gl.bindVertexArray(null)
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  res.clear()
  // 圖片上傳的設定不在 resetState 的範圍，要自己還原
  for (const k of ['UNPACK_FLIP_Y_WEBGL', 'UNPACK_PREMULTIPLY_ALPHA_WEBGL', 'UNPACK_ROW_LENGTH', 'UNPACK_IMAGE_HEIGHT', 'UNPACK_SKIP_PIXELS', 'UNPACK_SKIP_ROWS', 'UNPACK_SKIP_IMAGES']) gl.pixelStorei(gl[k], 0)
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4)
  canvas.width = canvas.height = 1
}

// 啟動失敗或顯示卡中斷過的畫布不能再用，整張丟掉
export function dropCanvas(failed = false) {
  if (failed) power = 'default'
  if (!screen) return
  const { canvas, gl, unlisten } = screen
  screen = null
  unlisten()
  canvas.remove()
  gl?.getExtension('WEBGL_lose_context')?.loseContext()
}

export const screenStats = () => screen?.res?.count() ?? null
