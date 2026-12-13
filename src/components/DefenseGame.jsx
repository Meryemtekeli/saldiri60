import { useCallback, useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'

const DURATION = 30 // saniye
const MAX_LIVES = 3
const TYPES = [
  { label: 'Oltalama', color: '#ff4d6d' },
  { label: 'DDoS', color: '#f59e0b' },
  { label: 'Zararlı Yazılım', color: '#22d3ee' },
  { label: 'Port Tarama', color: '#8b5cf6' },
]
const BEST_KEY = 'saldiri60-best'

function readBest() {
  try { return Number(localStorage.getItem(BEST_KEY)) || 0 } catch { return 0 }
}
function writeBest(v) {
  try { localStorage.setItem(BEST_KEY, String(v)) } catch { /* depolama kapalı olabilir */ }
}

function titleFor(pct) {
  if (pct >= 90) return 'Siber Kalkan'
  if (pct >= 70) return 'SOC Uzmanı'
  if (pct >= 40) return 'Analist'
  return 'Stajyer'
}

function newGame() {
  return { packets: [], bursts: [], score: 0, lives: MAX_LIVES, blocked: 0, total: 0, start: 0, lastSpawn: 0, flash: 0, nextId: 0 }
}

export default function DefenseGame() {
  const wrapRef = useRef(null)
  const canvasRef = useRef(null)
  const rafRef = useRef(0)
  const sizeRef = useRef({ w: 0, h: 0, dpr: 1, mobile: false })
  const gameRef = useRef(newGame())
  const phaseRef = useRef('idle')
  const lastHudRef = useRef(0)

  const [phase, setPhase] = useState('idle') // idle | playing | over
  const [hud, setHud] = useState({ time: DURATION, lives: MAX_LIVES, score: 0 })
  const [result, setResult] = useState(null)
  const [best, setBest] = useState(0)

  useEffect(() => { setBest(readBest()) }, [])

  // Canvas'ı kapsayıcıya ve ekran yoğunluğuna göre boyutlandır
  useEffect(() => {
    const resize = () => {
      const wrap = wrapRef.current
      const canvas = canvasRef.current
      if (!wrap || !canvas) return
      const mobile = window.innerWidth < 768
      const w = wrap.clientWidth
      const h = mobile ? Math.round(window.innerHeight * 0.7) : 600
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      canvas.style.width = `${w}px`
      canvas.style.height = `${h}px`
      sizeRef.current = { w, h, dpr, mobile }
    }
    resize()
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [])

  const finish = useCallback(() => {
    const g = gameRef.current
    phaseRef.current = 'over'
    const pct = g.total ? Math.round((g.blocked / g.total) * 100) : 0
    const prevBest = readBest()
    const isBest = g.score > prevBest
    if (isBest) { writeBest(g.score); setBest(g.score) }
    setResult({ score: g.score, blocked: g.blocked, total: g.total, pct, title: titleFor(pct), isBest })
    setHud({ time: 0, lives: g.lives, score: g.score })
    setPhase('over')
  }, [])

  // Ana döngü: oyun durumu ref'lerde, React yalnızca HUD için seyrek güncellenir
  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    let prev = performance.now()

    const spawn = (now, elapsed) => {
      const { w, h } = sizeRef.current
      const g = gameRef.current
      const interval = Math.max(260, 950 - elapsed * 26)
      if (now - g.lastSpawn < interval) return
      g.lastSpawn = now
      const side = Math.floor(Math.random() * 4)
      const r = Math.random()
      const pos = [
        { x: r * w, y: -10 },
        { x: w + 10, y: r * h },
        { x: r * w, y: h + 10 },
        { x: -10, y: r * h },
      ][side]
      const type = TYPES[Math.floor(Math.random() * TYPES.length)]
      const base = Math.min(w, h) / 6
      g.packets.push({ id: g.nextId++, x: pos.x, y: pos.y, speed: base + elapsed * (base / 18), ...type })
    }

    const loop = (now) => {
      const dt = Math.min((now - prev) / 1000, 0.05)
      prev = now
      const { w, h, dpr } = sizeRef.current
      const g = gameRef.current
      const cx = w / 2
      const cy = h / 2
      const coreR = Math.max(18, Math.min(w, h) * 0.05)
      const playing = phaseRef.current === 'playing'

      if (playing) {
        const elapsed = (now - g.start) / 1000
        spawn(now, elapsed)

        for (let i = g.packets.length - 1; i >= 0; i--) {
          const p = g.packets[i]
          const dx = cx - p.x
          const dy = cy - p.y
          const dist = Math.hypot(dx, dy)
          if (dist < coreR) {
            g.packets.splice(i, 1)
            g.lives -= 1
            g.total += 1
            g.flash = 1
            continue
          }
          p.x += (dx / dist) * p.speed * dt
          p.y += (dy / dist) * p.speed * dt
        }

        const timeLeft = Math.max(0, DURATION - elapsed)
        if (now - lastHudRef.current > 150) {
          lastHudRef.current = now
          setHud({ time: Math.ceil(timeLeft), lives: g.lives, score: g.score })
        }
        if (timeLeft <= 0 || g.lives <= 0) finish()
      }

      // Çizim
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)

      // Radar halkaları
      ctx.strokeStyle = 'rgba(139, 92, 246, 0.12)'
      ctx.lineWidth = 1
      for (let i = 1; i <= 4; i++) {
        ctx.beginPath()
        ctx.arc(cx, cy, coreR * 2.2 * i, 0, Math.PI * 2)
        ctx.stroke()
      }

      // Elazığ çekirdeği (nabız gibi atar)
      const pulse = 1 + Math.sin(now / 300) * 0.08
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, coreR * 2.6 * pulse)
      grad.addColorStop(0, 'rgba(62, 240, 176, 0.55)')
      grad.addColorStop(1, 'rgba(62, 240, 176, 0)')
      ctx.fillStyle = grad
      ctx.beginPath()
      ctx.arc(cx, cy, coreR * 2.6 * pulse, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#3ef0b0'
      ctx.beginPath()
      ctx.arc(cx, cy, coreR * pulse * 0.6, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = 'rgba(226, 232, 240, 0.8)'
      ctx.font = '600 12px "JetBrains Mono", monospace'
      ctx.textAlign = 'center'
      ctx.fillText('ELAZIĞ', cx, cy + coreR * 1.6)

      // Saldırı paketleri
      for (const p of g.packets) {
        ctx.shadowColor = p.color
        ctx.shadowBlur = 14
        ctx.fillStyle = p.color
        ctx.beginPath()
        ctx.arc(p.x, p.y, 7, 0, Math.PI * 2)
        ctx.fill()
        ctx.shadowBlur = 0
        ctx.fillStyle = 'rgba(226, 232, 240, 0.75)'
        ctx.font = '500 10px "JetBrains Mono", monospace'
        ctx.fillText(p.label, p.x, p.y - 13)
      }

      // Engelleme patlamaları
      for (let i = g.bursts.length - 1; i >= 0; i--) {
        const b = g.bursts[i]
        b.t += dt * 2.5
        if (b.t >= 1) { g.bursts.splice(i, 1); continue }
        ctx.strokeStyle = b.color
        ctx.globalAlpha = 1 - b.t
        ctx.lineWidth = 3
        ctx.beginPath()
        ctx.arc(b.x, b.y, 8 + b.t * 34, 0, Math.PI * 2)
        ctx.stroke()
        ctx.fillStyle = '#3ef0b0'
        ctx.font = '600 13px "JetBrains Mono", monospace'
        ctx.fillText('+10', b.x, b.y - 18 - b.t * 20)
        ctx.globalAlpha = 1
      }

      // Hasar flaşı
      if (g.flash > 0) {
        ctx.fillStyle = `rgba(255, 77, 109, ${g.flash * 0.28})`
        ctx.fillRect(0, 0, w, h)
        g.flash = Math.max(0, g.flash - dt * 3)
      }

      rafRef.current = requestAnimationFrame(loop)
    }

    rafRef.current = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(rafRef.current)
  }, [finish])

  // Dokunma/tıklama ile engelleme
  useEffect(() => {
    const canvas = canvasRef.current
    const onDown = (e) => {
      if (phaseRef.current !== 'playing') return
      const rect = canvas.getBoundingClientRect()
      const x = e.clientX - rect.left
      const y = e.clientY - rect.top
      const g = gameRef.current
      const hitR = sizeRef.current.mobile ? 36 : 24
      let bestIdx = -1
      let bestDist = hitR
      g.packets.forEach((p, i) => {
        const d = Math.hypot(p.x - x, p.y - y)
        if (d < bestDist) { bestDist = d; bestIdx = i }
      })
      if (bestIdx === -1) return
      const [p] = g.packets.splice(bestIdx, 1)
      g.score += 10
      g.blocked += 1
      g.total += 1
      g.bursts.push({ x: p.x, y: p.y, t: 0, color: p.color })
    }
    canvas.addEventListener('pointerdown', onDown)
    return () => canvas.removeEventListener('pointerdown', onDown)
  }, [])

  const start = () => {
    gameRef.current = newGame()
    gameRef.current.start = performance.now()
    lastHudRef.current = 0
    phaseRef.current = 'playing'
    setHud({ time: DURATION, lives: MAX_LIVES, score: 0 })
    setResult(null)
    setPhase('playing')
  }

  return (
    <section id="oyun" className="relative mx-auto max-w-6xl px-6 py-24">
      <p className="font-mono text-xs tracking-[0.2em] text-slate-500">05 — SIRA SENDE</p>
      <h2 className="mt-3 font-display text-4xl font-bold text-white md:text-5xl">Elazığ'ı sen koru</h2>
      <p className="mt-4 max-w-xl text-slate-300">
        Saldırı paketleri dört bir yandan geliyor. Hedefe ulaşmadan dokun, engelle. 30 saniyen ve 3 canın var.
      </p>

      <div ref={wrapRef} className="relative mt-10 overflow-hidden rounded-2xl border border-white/10 bg-panel">
        {/* HUD */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center justify-between px-5 py-4 font-mono text-sm">
          <span className="text-slate-300">⏱ {hud.time}s</span>
          <span className="text-danger" aria-label={`${hud.lives} can`}>
            {'♥'.repeat(Math.max(0, hud.lives))}
            <span className="text-slate-700">{'♥'.repeat(Math.max(0, MAX_LIVES - hud.lives))}</span>
          </span>
          <span className="text-safe">{hud.score} puan</span>
        </div>

        <canvas ref={canvasRef} className="block touch-none select-none" aria-label="Savunma oyunu alanı" />

        <AnimatePresence>
          {phase !== 'playing' && (
            <motion.div
              key={phase}
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.04 }}
              transition={{ duration: 0.35 }}
              className="absolute inset-0 z-20 grid place-items-center bg-ink/75 p-6 text-center backdrop-blur-sm"
            >
              {phase === 'idle' ? (
                <div>
                  <p className="font-display text-3xl font-bold text-white">Hazır mısın?</p>
                  <p className="mt-2 text-slate-400">Paketlere dokun, Elazığ'a ulaşmasınlar.</p>
                  {best > 0 && <p className="mt-2 font-mono text-xs text-slate-500">En iyi skorun: {best}</p>}
                  <button
                    onClick={start}
                    className="mt-6 rounded-full bg-safe px-8 py-3 font-display font-bold text-ink transition hover:scale-105 active:scale-95"
                  >
                    Başlat
                  </button>
                </div>
              ) : result && (
                <div>
                  <p className="font-mono text-xs tracking-[0.2em] text-slate-500">SİBER DİRENCİN</p>
                  <p className="mt-2 font-display text-7xl font-bold text-white">%{result.pct}</p>
                  <p className="mt-2 font-display text-2xl text-safe">{result.title}</p>
                  <div className="mt-6 flex justify-center gap-8 font-mono text-sm text-slate-300">
                    <span><b className="text-white">{result.score}</b> puan</span>
                    <span><b className="text-white">{result.blocked}</b>/{result.total} engellendi</span>
                  </div>
                  {result.isBest && <p className="mt-3 font-mono text-xs text-violet">★ Yeni rekor!</p>}
                  <button
                    onClick={start}
                    className="mt-7 rounded-full border border-white/20 px-8 py-3 font-display font-bold text-white transition hover:border-safe hover:text-safe"
                  >
                    Tekrar oyna
                  </button>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  )
}
