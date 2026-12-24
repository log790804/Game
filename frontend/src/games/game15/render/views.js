// 分割畫面：同一個場景畫一次或兩次，每個畫面有自己的鏡頭，永遠跟著自己的魚。
// 共用像素舞台只有一個鏡頭，這裡在每次繪製前後換上各自的鏡頭狀態。
const GAP = 4 // 兩個畫面中間的黑線（螢幕像素）

export function createViews(stage) {
  const { renderer, cam } = stage
  const fresh = () => ({ ...cam, x: 0, y: 0, trauma: 0, ft: 0, flash: 0, split: 0 })
  const views = [0, 1].map((id) => ({ id, cam: fresh(), snap: true }))
  let size = [1280, 720, 1]
  let count = 0
  let act = [] // 目前事件影響到的畫面
  let kept = []
  let lamps = []

  const base = { resize: stage.resize, shake: stage.shake, flash: stage.flash, split: stage.split, focus: stage.focus, light: stage.light }
  const load = (v) => Object.assign(cam, v.cam)
  const save = (v) => Object.assign(v.cam, cam)
  // 鏡頭效果只作用在相關的畫面，別人被咬時自己的畫面不會跟著晃
  for (const k of ['shake', 'flash', 'split', 'focus']) stage[k] = (...a) => { for (const v of act) { load(v); base[k](...a); save(v) } }
  // 只亮一格的燈每個畫面都要重放一次
  stage.light = (x, y, c, r, p, life = 0) => { if (life > 0) base.light(x, y, c, r, p, life); else lamps.push([x, y, c, r, p]) }

  function layout(n) {
    if (n === count) return
    count = n
    const [w, h, ratio] = size
    base.resize(w, h, ratio)
    if (n < 2) return
    // 只更新舞台記住的長寬比，不動畫布本身
    const { setSize, setPixelRatio } = renderer
    renderer.setSize = renderer.setPixelRatio = () => {}
    base.resize((w - GAP) / 2, h, ratio)
    Object.assign(renderer, { setSize, setPixelRatio })
  }
  stage.resize = (w, h, ratio) => { size = [w, h, ratio]; const n = count || 1; count = 0; layout(n) }

  return {
    views,
    get count() { return count },
    reset() { views.forEach((v) => { v.cam = fresh(); v.snap = true }) },
    // ids 是這個事件牽涉到的玩家；沒有指定時看事件發生在誰的畫面裡
    aim(ids, x, y) {
      act = views.slice(0, count || 1).filter((v) => count < 2 || ids.includes(v.id) || (x !== undefined && Math.hypot(x - v.cam.x, y - v.cam.y) < 6))
    },
    // 暫時只影響某位玩家自己的畫面
    only(id) { kept = act; act = views.slice(0, count || 1).filter((v) => v.id === id) },
    again() { act = kept },
    // goal(v) 回傳 [x, y, view, rate]；before(v) 在繪製前更新只屬於這個畫面的東西
    render(n, dt, real, goal, before) {
      layout(n)
      const [w, h] = size
      const half = (w - GAP) / 2
      renderer.setRenderTarget(null)
      renderer.setViewport(0, 0, w, h)
      renderer.clear()
      const all = lamps
      lamps = []
      for (const v of views.slice(0, n)) {
        load(v)
        const g = goal(v)
        if (v.snap) { Object.assign(cam, { x: g[0], y: g[1], view: g[2] }); v.snap = false }
        for (const l of all) if (Math.hypot(l[0] - cam.x, l[1] - cam.y) < 15) base.light(...l)
        stage.look(...g)
        before(v)
        if (n > 1) renderer.setViewport(v.id * (half + GAP), 0, half, h)
        stage.render(v.id ? 0 : dt, real)
        save(v)
      }
      renderer.setViewport(0, 0, w, h)
    }
  }
}
