// 即時合成的音效與配樂，不需要任何音檔。
const MUTE_KEY = 'arcade.muted'

export function createAudio() {
  let ac = null
  let master = null
  let music = null
  let noise = null
  let timer = 0
  let nextNote = 0
  let beat = 0
  let hot = false
  let muted = false
  try { muted = localStorage.getItem(MUTE_KEY) === '1' } catch { /* 無法存取時預設開聲音 */ }

  // 瀏覽器規定要在使用者操作後才能出聲，所以由「開始」按鈕呼叫
  function unlock() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext
      if (!AC) return
      ac = new AC()
      const comp = ac.createDynamicsCompressor()
      comp.threshold.value = -14
      comp.connect(ac.destination)
      master = ac.createGain()
      master.gain.value = muted ? 0 : 0.8
      master.connect(comp)
      music = ac.createGain()
      music.gain.value = 0.16
      music.connect(master)
      noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate)
      const d = noise.getChannelData(0)
      for (let i = 0; i < d.length; i += 1) d[i] = Math.random() * 2 - 1
    }
    ac.resume()
  }

  function tone({ f = 440, to = f, t = 0.1, type = 'sine', v = 0.3, at = 0, out = master } = {}) {
    if (!ac) return
    const s = ac.currentTime + at
    const o = ac.createOscillator()
    const g = ac.createGain()
    o.type = type
    o.frequency.setValueAtTime(f, s)
    o.frequency.exponentialRampToValueAtTime(Math.max(20, to), s + t)
    g.gain.setValueAtTime(v, s)
    g.gain.exponentialRampToValueAtTime(0.001, s + t)
    o.connect(g).connect(out)
    o.start(s)
    o.stop(s + t + 0.02)
  }

  function hiss({ t = 0.1, v = 0.3, f = 1200, to = f, q = 0.8, type = 'bandpass', at = 0, out = master } = {}) {
    if (!ac) return
    const s = ac.currentTime + at
    const src = ac.createBufferSource()
    src.buffer = noise
    const flt = ac.createBiquadFilter()
    flt.type = type
    flt.Q.value = q
    flt.frequency.setValueAtTime(f, s)
    flt.frequency.exponentialRampToValueAtTime(Math.max(30, to), s + t)
    const g = ac.createGain()
    g.gain.setValueAtTime(v, s)
    g.gain.exponentialRampToValueAtTime(0.001, s + t)
    src.connect(flt).connect(g).connect(out)
    src.start(s, Math.random() * 0.5)
    src.stop(s + t + 0.02)
  }

  const sfx = {
    jump: () => tone({ f: 300, to: 620, t: 0.12, type: 'triangle', v: 0.18 }),
    doubleJump: () => tone({ f: 460, to: 940, t: 0.14, type: 'triangle', v: 0.18 }),
    land: () => hiss({ t: 0.07, v: 0.12, f: 500, to: 200 }),
    swing: () => hiss({ t: 0.09, v: 0.16, f: 900, to: 2600, q: 1.5 }),
    bigSwing: () => hiss({ t: 0.2, v: 0.3, f: 400, to: 2400, q: 1.2 }),
    charge: (lv) => tone({ f: 260 + lv * 160, to: 330 + lv * 190, t: 0.13, type: 'square', v: 0.07 }),
    // k: 0~1 打擊強度，越重越低沉、越長
    hit: (k) => {
      hiss({ t: 0.05 + k * 0.1, v: 0.35 + k * 0.3, f: 2600 - k * 1500, to: 300 })
      tone({ f: 260 - k * 110, to: 55, t: 0.1 + k * 0.2, v: 0.4 + k * 0.4 })
      if (k > 0.55) tone({ f: 1500, to: 380, t: 0.16, type: 'square', v: 0.09 })
    },
    guard: () => { tone({ f: 520, to: 400, t: 0.08, type: 'square', v: 0.1 }); hiss({ t: 0.05, v: 0.2, f: 3000 }) },
    parry: () => [1318, 1760, 2637].forEach((f, i) => tone({ f, t: 0.35, type: 'triangle', v: 0.2, at: i * 0.045 })),
    clash: () => { hiss({ t: 0.18, v: 0.4, f: 4200, to: 900 }); tone({ f: 980, to: 240, t: 0.25, type: 'sawtooth', v: 0.14 }) },
    guardBreak: () => { hiss({ t: 0.3, v: 0.4, f: 5000, to: 700 }); tone({ f: 700, to: 90, t: 0.4, type: 'sawtooth', v: 0.16 }) },
    boom: () => { hiss({ t: 0.6, v: 0.8, f: 900, to: 60, type: 'lowpass' }); tone({ f: 130, to: 28, t: 0.6, v: 0.8 }) },
    ko: () => { hiss({ t: 0.9, v: 0.7, f: 2400, to: 80, type: 'lowpass' }); tone({ f: 190, to: 30, t: 0.9, v: 0.8 }); tone({ f: 1200, to: 140, t: 0.55, type: 'sawtooth', v: 0.12 }) },
    superStart: () => { tone({ f: 90, to: 880, t: 0.7, type: 'sawtooth', v: 0.16 }); hiss({ t: 0.75, v: 0.35, f: 300, to: 6000 }); [880, 1318, 1760].forEach((f, i) => tone({ f, t: 0.4, type: 'square', v: 0.07, at: 0.1 + i * 0.07 })) },
    rush: (n) => { hiss({ t: 0.05, v: 0.45, f: 2200, to: 500 }); tone({ f: 200 + n * 16, to: 80, t: 0.08, v: 0.5 }) },
    beam: () => { hiss({ t: 1, v: 0.5, f: 700, to: 1800, q: 0.5 }); tone({ f: 170, to: 120, t: 0.95, type: 'sawtooth', v: 0.2 }) },
    full: () => [784, 988, 1318].forEach((f, i) => tone({ f, t: 0.16, type: 'triangle', v: 0.16, at: i * 0.07 })),
    grab: () => { hiss({ t: 0.06, v: 0.25, f: 900, to: 300 }); tone({ f: 240, to: 180, t: 0.07, type: 'square', v: 0.07 }) },
    fall: () => tone({ f: 900, to: 110, t: 0.55, type: 'triangle', v: 0.2 }),
    item: () => [660, 880, 1108].forEach((f, i) => tone({ f, t: 0.12, type: 'square', v: 0.08, at: i * 0.06 })),
    tick: () => tone({ f: 660, t: 0.12, type: 'square', v: 0.12 }),
    go: () => [523, 784, 1046].forEach((f) => tone({ f, t: 0.45, type: 'square', v: 0.09 })),
    win: () => [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone({ f, t: 0.24, type: 'square', v: 0.1, at: i * 0.12 }))
  }

  // 四小節循環：低音、和弦琶音、鼓。狂熱時間會加速並補上旋律。
  const ROOTS = [130.81, 110, 87.31, 98]
  const CHORDS = [[1, 1.26, 1.5, 2], [1, 1.189, 1.5, 2], [1, 1.26, 1.5, 2], [1, 1.26, 1.5, 1.782]]
  function schedule() {
    if (!ac || ac.state !== 'running') return
    const len = 60 / (hot ? 156 : 126) / 4
    if (nextNote < ac.currentTime - 0.3) nextNote = ac.currentTime + 0.05
    while (nextNote < ac.currentTime + 0.18) {
      const at = nextNote - ac.currentTime
      const bar = Math.floor(beat / 16) % 4
      const s = beat % 16
      const root = ROOTS[bar]
      if (s % 4 === 0) tone({ f: 120, to: 40, t: 0.13, v: 0.9, at, out: music })
      if (s % 8 === 4) hiss({ t: 0.1, v: 0.5, f: 1900, at, out: music })
      if (s % 2 === 0) hiss({ t: 0.03, v: 0.22, f: 7000, at, out: music })
      if ([0, 3, 6, 8, 11, 14].includes(s)) tone({ f: root / 2, t: len * 1.8, type: 'sawtooth', v: 0.42, at, out: music })
      const chord = CHORDS[bar]
      if (s % 2 === 0 || hot) tone({ f: root * 2 * chord[(s * 3 + bar) % 4], t: len * 1.5, type: 'square', v: 0.18, at, out: music })
      nextNote += len
      beat += 1
    }
  }

  return {
    unlock,
    sfx,
    // 自組音效用；at 為延遲秒數，與內建音效共用靜音與混音
    tone,
    hiss,
    get muted() { return muted },
    setMuted(v) {
      muted = v
      try { localStorage.setItem(MUTE_KEY, v ? '1' : '0') } catch { /* 忽略 */ }
      if (master) master.gain.setTargetAtTime(v ? 0 : 0.8, ac.currentTime, 0.02)
    },
    startMusic() {
      if (timer) return
      beat = 0
      nextNote = 0
      timer = setInterval(schedule, 40)
    },
    stopMusic() {
      clearInterval(timer)
      timer = 0
    },
    setHot(v) { hot = v },
    dispose() {
      this.stopMusic()
      ac?.close()
      ac = null
    }
  }
}
