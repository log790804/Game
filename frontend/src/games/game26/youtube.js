// YouTube 官方嵌入播放器（IFrame Player API）。每 80 毫秒看一次規則想播什麼，再把實際播放狀態回報給規則。
const API = 'https://www.youtube.com/iframe_api'
const BACK = 1.2 // 秒
let api = null
function loadApi() {
  api ??= new Promise((ok, bad) => {
    if (window.YT?.Player) { ok(window.YT); return }
    const before = window.onYouTubeIframeAPIReady
    window.onYouTubeIframeAPIReady = () => { before?.(); ok(window.YT) }
    const s = document.createElement('script')
    s.src = API
    s.onerror = () => { api = null; s.remove(); bad(new Error('YouTube 載入失敗')) }
    document.head.append(s)
  })
  return api
}

// getSim：目前這一場；muted：是否靜音
export function createTube(box, getSim, { muted = () => false } = {}) {
  let player = null
  let opened = false
  let since = 0
  let ready = false
  let dead = false
  let broken = false
  let seq = -1
  let owner = null
  let bad = false
  let lastTime = -1
  let still = 0
  let frames = 0
  let frame = 0
  let arrived = false
  let quiet = -1
  let backed = -1
  let goal = 0
  let adT = 0
  let adAt = 0
  let wasMuted = null

  async function open() {
    try {
      const YT = await loadApi()
      if (dead) return
      const slot = document.createElement('div')
      box.append(slot)
      player = new YT.Player(slot, {
        width: '100%', height: '100%',
        playerVars: { autoplay: 1, controls: 0, disablekb: 1, playsinline: 1, rel: 0, fs: 0, iv_load_policy: 3, cc_load_policy: 0, origin: window.location.origin },
        events: { onReady: () => { ready = true }, onError: () => { bad = true } }
      })
    } catch { broken = true }
  }
  // 影片自帶的 CC 字幕常常提早出現下一句，每次播放或暫停都關掉
  const noCaption = () => { try { player.unloadModule?.('captions') } catch { /* 沒有字幕可關 */ } }
  function stop() { if (ready) { player.pauseVideo(); noCaption() } }
  // 用畫面更新次數判斷遊戲有沒有暫停；看時間的話，畫面一卡就會誤判
  const count = () => { frames += 1; frame = requestAnimationFrame(count) }
  frame = requestAnimationFrame(count)

  const timer = setInterval(() => {
    const sim = getSim()
    if (!sim?.tube || sim.phase === 'over') { if (ready && player.getPlayerState() === 1) stop(); return }
    if (!opened) { opened = true; since = Date.now(); open() }
    if (owner !== sim) { owner = sim; seq = -1; backed = -1 }
    const { want } = sim
    if (broken) { sim.media = { seq: want.seq, playing: false, t: 0, failed: true }; return }
    // 播放器一直沒準備好，多半是網路擋住 YouTube
    if (!ready && Date.now() - since > 12000) { broken = true; return }
    if (!ready || !want.seq) return
    // 遊戲暫停時規則的時間不會走，影片也要跟著停
    if (sim.time !== lastTime) { lastTime = sim.time; still = frames }
    const paused = document.hidden || frames - still > 20
    if (want.seq !== seq && !paused) {
      const same = player.getVideoData?.()?.video_id === want.id && !bad
      bad = false
      if (same) { player.seekTo(want.at, true); player.playVideo() } else player.loadVideoById({ videoId: want.id, startSeconds: want.at })
      seq = want.seq
      goal = want.at
      arrived = !same
    }
    if (muted() !== wasMuted) { wasMuted = muted(); if (wasMuted) player.mute(); else player.unMute() }
    const state = player.getPlayerState()
    const go = want.play && !paused
    if (state === 1 && !go) stop()
    // 停下來之後倒回上一句的畫面，就算下一句的字幕剛好冒出來，也不會停在答案上
    if (sim.mode === 'pick' && backed !== seq && !paused) { backed = seq; player.pauseVideo(); player.seekTo(Math.max(0, sim.ask.stop - BACK), true) }
    else if (state === 2 && go && seq === want.seq) player.playVideo()
    const t = player.getCurrentTime() || 0
    // 廣告播放時影片狀態是「尚未開始」，但時間會一直走
    if (state === -1 && t !== adT) adAt = Date.now()
    adT = t
    const ad = state === -1 && t > 0 && t < goal && Date.now() - adAt < 1500
    const data = player.getVideoData?.()
    if (data?.video_id === want.id) {
      // 倒帶需要一點時間，還沒跳到位之前不能用舊的播放位置
      if (!arrived && t < goal + 4) arrived = true
      if (state === 1 && seq !== quiet) { quiet = seq; noCaption() }
      sim.media = arrived ? { seq, playing: state === 1, t, failed: bad || state === 0, ad } : { seq, playing: false, t: 0, failed: bad, ad }
    } else sim.media = { seq, playing: false, t: 0, failed: bad, ad }
  }, 80)
  return { dispose() { dead = true; clearInterval(timer); cancelAnimationFrame(frame); player?.destroy?.() } }
}
