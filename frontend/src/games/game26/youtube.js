// YouTube 官方嵌入播放器（IFrame Player API）。每 80 毫秒看一次規則想播什麼，再把實際播放狀態回報給規則。
const API = 'https://www.youtube.com/iframe_api'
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
export function createTube(box, getSim, { muted = () => false, onTitle } = {}) {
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
  function stop() { if (ready) player.pauseVideo() }

  const timer = setInterval(() => {
    const sim = getSim()
    if (!sim?.buzz || sim.phase === 'over') { if (ready && player.getPlayerState() === 1) stop(); return }
    if (!opened) { opened = true; since = Date.now(); open() }
    if (owner !== sim) { owner = sim; seq = -1 }
    const { want } = sim
    if (broken) { sim.media = { seq: want.seq, playing: false, t: 0, failed: true }; return }
    // 播放器一直沒準備好，多半是網路擋住 YouTube
    if (!ready && Date.now() - since > 12000) { broken = true; return }
    if (!ready || !want.seq) return
    // 遊戲暫停時規則的時間不會走，影片也要跟著停
    still = sim.time === lastTime ? still + 1 : 0
    lastTime = sim.time
    const paused = still > 4
    if (want.seq !== seq && !paused) {
      const same = player.getVideoData?.()?.video_id === want.id && !bad
      bad = false
      if (same) { player.seekTo(want.at, true); player.playVideo() } else player.loadVideoById({ videoId: want.id, startSeconds: want.at })
      seq = want.seq
    }
    if (muted() !== wasMuted) { wasMuted = muted(); if (wasMuted) player.mute(); else player.unMute() }
    const state = player.getPlayerState()
    const go = want.play && !paused
    if (state === 1 && !go) stop()
    else if (state === 2 && go && seq === want.seq) player.playVideo()
    const data = player.getVideoData?.()
    if (data?.video_id === want.id) {
      if (data.title) onTitle?.(want.id, data.title)
      sim.media = { seq, playing: state === 1, t: player.getCurrentTime() || 0, failed: bad || state === 0 }
    } else sim.media = { seq, playing: false, t: 0, failed: bad }
  }, 80)
  return { dispose() { dead = true; clearInterval(timer); player?.destroy?.() } }
}
