import { useEffect, useState } from 'react'

// Dosya indirmeden Web Audio ile üretilen kısa efektler. Varsayılan kapalı; kullanıcı açar.
let ctx = null
let enabled = false
const subs = new Set()

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return null
    ctx = new AC()
  }
  if (ctx.state === 'suspended') ctx.resume()
  return ctx
}

export function isSoundOn() { return enabled }
export function setSound(v) {
  enabled = v
  if (v) ensure()
  subs.forEach((f) => f(v))
}
export function useSoundOn() {
  const [on, setOn] = useState(enabled)
  useEffect(() => { subs.add(setOn); return () => subs.delete(setOn) }, [])
  return [on, setSound]
}

function tone({ freq = 440, type = 'square', dur = 0.08, vol = 0.05, slide = 0, delay = 0 }) {
  if (!enabled) return
  const c = ensure()
  if (!c) return
  const t0 = c.currentTime + delay
  const o = c.createOscillator()
  const g = c.createGain()
  o.type = type
  o.frequency.setValueAtTime(freq, t0)
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t0 + dur)
  g.gain.setValueAtTime(vol, t0)
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  o.connect(g).connect(c.destination)
  o.start(t0)
  o.stop(t0 + dur + 0.02)
}

export const sfx = {
  tick: () => tone({ freq: 1800, dur: 0.015, vol: 0.02 }),
  click: () => tone({ freq: 600, dur: 0.04, vol: 0.04 }),
  block: () => { tone({ freq: 880, dur: 0.06 }); tone({ freq: 1320, dur: 0.08, vol: 0.04, delay: 0.05 }) },
  hit: () => tone({ freq: 180, type: 'sawtooth', dur: 0.25, vol: 0.08, slide: -120 }),
  correct: () => { tone({ freq: 660, type: 'triangle', dur: 0.1, vol: 0.07 }); tone({ freq: 990, type: 'triangle', dur: 0.14, vol: 0.07, delay: 0.09 }) },
  wrong: () => { tone({ freq: 220, dur: 0.12, vol: 0.06 }); tone({ freq: 160, dur: 0.2, vol: 0.06, delay: 0.1 }) },
  alarm: () => { for (let i = 0; i < 3; i++) tone({ freq: 740, dur: 0.12, vol: 0.04, delay: i * 0.22 }) },
  whoosh: () => tone({ freq: 300, type: 'sine', dur: 0.4, vol: 0.05, slide: 600 }),
  success: () => [523, 659, 784, 1047].forEach((f, i) => tone({ freq: f, type: 'triangle', dur: 0.15, vol: 0.06, delay: i * 0.08 })),
}
