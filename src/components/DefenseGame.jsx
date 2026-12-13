import { useCallback, useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { useLang } from '../lib/i18n'
import { sfx } from '../lib/sound'

const DURATION = 30 // saniye
const MAX_LIVES = 3
const TYPES = [
  { label: { tr: 'OLTALAMA', en: 'PHISHING' }, color: '#ff2d55' },
  { label: { tr: 'DDOS', en: 'DDOS' }, color: '#d4af37' },
  { label: { tr: 'ZARARLI', en: 'MALWARE' }, color: '#9b6bff' },
  { label: { tr: 'PORT TARAMA', en: 'PORT SCAN' }, color: '#ffd966' },
]
const TITLES = [
  { min: 90, tr: 'Siber Kalkan', en: 'Cyber Shield' },
  { min: 70, tr: 'SOC Uzmanı', en: 'SOC Specialist' },
  { min: 40, tr: 'Analist', en: 'Analyst' },
  { min: 0, tr: 'Stajyer', en: 'Intern' },
]
const BEST_KEY = 'saldiri60-best'
const EASE = [0.22, 1, 0.36, 1]

function readBest() {
  try { return Number(localStorage.getItem(BEST_KEY)) || 0 } catch { return 0 }
}
function writeBest(v) {
  try { localStorage.setItem(BEST_KEY, String(v)) } catch { /* depolama kapalı olabilir */ }
}
const titleFor = (pct) => TITLES.find((x) => pct >= x.min)

function newGame() {
  return { packets: [], bursts: [], waves: [], score: 0, lives: MAX_LIVES, blocked: 0, total: 0, start: 0, lastSpawn: 0, flash: 0, nextId: 0 }
}

export default function DefenseGame() {
  const { t, lang } = useLang()
  const reduce = useReducedMotion()
  const wrapRef = useRef(null)
  const canvasRef = useRef(null)
  const rafRef = useRef(0)
  const sizeRef = useRef({ w: 0, h: 0, dpr: 1, mobile: false })
  const gameRef = useRef(newGame())
  const phaseRef = useRef('idle')
  const lastHudRef = useRef(0)
  const langRef = useRef(lang)

  const [phase, setPhase] = useState('idle') // idle | playing | over
  const [hud, setHud] = useState({ time: DURATION, lives: MAX_LIVES, score: 0 })
  const [result, setResult] = useState(null)
  const [best, setBest] = useState(0)

  useEffect(() => { langRef.current = lang }, [lang])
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
    if (pct >= 70) sfx.success()
    else sfx.alarm()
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
            g.waves.push({ t: 0 })
            sfx.hit()
            continue
          }
          p.trail = p.trail || []
          p.trail.push({ x: p.x, y: p.y })
          if (p.trail.length > 10) p.trail.shift()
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

      // Çizim: operasyon konsolu — lacivert zemin, hafif altın ızgara, radar
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.fillStyle = '#070d1f'
      ctx.fillRect(0, 0, w, h)
      // Merkezden yayılan bordo-mor ışık: sahne canlı dursun
      const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.65)
      glow.addColorStop(0, 'rgba(128, 0, 32, 0.55)')
      glow.addColorStop(0.45, 'rgba(123, 79, 214, 0.18)')
      glow.addColorStop(1, 'rgba(7, 13, 31, 0)')
      ctx.fillStyle = glow
      ctx.fillRect(0, 0, w, h)

      // Çok hafif altın ızgara
      ctx.strokeStyle = 'rgba(212, 175, 55, 0.09)'
      ctx.lineWidth = 1
      const step = 48
      ctx.beginPath()
      for (let x = (cx % step); x < w; x += step) { ctx.moveTo(Math.round(x) + 0.5, 0); ctx.lineTo(Math.round(x) + 0.5, h) }
      for (let y = (cy % step); y < h; y += step) { ctx.moveTo(0, Math.round(y) + 0.5); ctx.lineTo(w, Math.round(y) + 0.5) }
      ctx.stroke()

      // Eş merkezli ince halkalar
      const ringGap = coreR * 2.4
      ctx.lineWidth = 1
      ctx.strokeStyle = 'rgba(212, 175, 55, 0.35)'
      for (let i = 1; i <= 5; i++) {
        ctx.beginPath()
        ctx.arc(cx, cy, ringGap * i, 0, Math.PI * 2)
        ctx.stroke()
      }
      // Eksen çizgileri
      ctx.strokeStyle = 'rgba(212, 175, 55, 0.22)'
      ctx.beginPath()
      ctx.moveTo(cx - ringGap * 5, cy); ctx.lineTo(cx + ringGap * 5, cy)
      ctx.moveTo(cx, cy - ringGap * 5); ctx.lineTo(cx, cy + ringGap * 5)
      ctx.stroke()

      // Dönen tarama sektörü (radar), düşük opaklık
      const ang = (now / 2600) * Math.PI * 2
      const sweepR = ringGap * 5
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, sweepR)
      grad.addColorStop(0, 'rgba(255, 217, 102, 0.42)')
      grad.addColorStop(1, 'rgba(212, 175, 55, 0)')
      ctx.fillStyle = grad
      ctx.beginPath()
      ctx.moveTo(cx, cy)
      ctx.arc(cx, cy, sweepR, ang - 0.55, ang)
      ctx.closePath()
      ctx.fill()
      ctx.strokeStyle = 'rgba(255, 217, 102, 0.9)'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(cx, cy)
      ctx.lineTo(cx + Math.cos(ang) * sweepR, cy + Math.sin(ang) * sweepR)
      ctx.stroke()

      // İsabet dalgaları: merkez halkada bordo dalga
      for (let i = g.waves.length - 1; i >= 0; i--) {
        const wv = g.waves[i]
        wv.t += dt * 1.4
        if (wv.t >= 1) { g.waves.splice(i, 1); continue }
        ctx.strokeStyle = `rgba(200, 20, 63, ${0.8 * (1 - wv.t)})`
        ctx.lineWidth = 4
        ctx.beginPath()
        ctx.arc(cx, cy, coreR + wv.t * ringGap * 3, 0, Math.PI * 2)
        ctx.stroke()
      }

      // Elazığ çekirdeği: ince altın halka + içte küçük dolu altın daire
      const pulse = 1 + Math.sin(now / 420) * 0.05
      const hurt = g.waves.length > 0
      ctx.strokeStyle = hurt ? '#c8143f' : '#d4af37'
      ctx.lineWidth = 2.5
      ctx.shadowColor = hurt ? '#c8143f' : '#ffd966'
      ctx.shadowBlur = 28
      ctx.beginPath()
      ctx.arc(cx, cy, coreR * pulse, 0, Math.PI * 2)
      ctx.stroke()
      ctx.fillStyle = hurt ? '#c8143f' : '#ffd966'
      ctx.beginPath()
      ctx.arc(cx, cy, coreR * 0.45, 0, Math.PI * 2)
      ctx.fill()
      ctx.shadowBlur = 0
      ctx.fillStyle = 'rgba(236, 230, 216, 0.75)'
      ctx.font = '500 11px "IBM Plex Mono", monospace'
      ctx.textAlign = 'center'
      ctx.fillText(langRef.current === 'en' ? 'ELAZIG · 38.68N 39.22E' : 'ELAZIĞ · 38.68K 39.22D', cx, cy + coreR + 22)

      // Saldırı paketleri: küçük daire + kısa iz + mono etiket
      const lg = langRef.current
      for (const p of g.packets) {
        const tr = p.trail || []
        for (let k = 0; k < tr.length; k++) {
          ctx.globalAlpha = (k / tr.length) * 0.85
          ctx.fillStyle = p.color
          ctx.beginPath()
          ctx.arc(tr[k].x, tr[k].y, 2.4, 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.globalAlpha = 1
        ctx.fillStyle = p.color
        ctx.shadowColor = p.color
        ctx.shadowBlur = 18
        ctx.beginPath()
        ctx.arc(p.x, p.y, 6.5, 0, Math.PI * 2)
        ctx.fill()
        ctx.shadowBlur = 0
        ctx.strokeStyle = p.color
        ctx.globalAlpha = 0.7
        ctx.lineWidth = 1.5
        ctx.beginPath()
        ctx.arc(p.x, p.y, 12, 0, Math.PI * 2)
        ctx.stroke()
        ctx.globalAlpha = 0.85
        ctx.font = '600 11px "IBM Plex Mono", monospace'
        ctx.fillText(p.label[lg] ?? p.label.tr, p.x, p.y - 15)
        ctx.globalAlpha = 1
      }

      // Engelleme: altın genişleyen halka + "+10"
      for (let i = g.bursts.length - 1; i >= 0; i--) {
        const b = g.bursts[i]
        b.t += dt * 2.2
        if (b.t >= 1) { g.bursts.splice(i, 1); continue }
        ctx.globalAlpha = 1 - b.t
        ctx.strokeStyle = '#d4af37'
        ctx.lineWidth = 3
        ctx.shadowColor = '#ffd966'
        ctx.shadowBlur = 20
        ctx.beginPath()
        ctx.arc(b.x, b.y, 8 + b.t * 40, 0, Math.PI * 2)
        ctx.stroke()
        ctx.fillStyle = '#ffd966'
        ctx.shadowBlur = 0
        ctx.font = '700 16px "IBM Plex Mono", monospace'
        ctx.fillText('+10', b.x, b.y - 20 - b.t * 18)
        ctx.globalAlpha = 1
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
      sfx.block()
    }
    canvas.addEventListener('pointerdown', onDown)
    return () => canvas.removeEventListener('pointerdown', onDown)
  }, [])

  const start = () => {
    gameRef.current = newGame()
    gameRef.current.start = performance.now()
    lastHudRef.current = 0
    phaseRef.current = 'playing'
    sfx.whoosh()
    setHud({ time: DURATION, lives: MAX_LIVES, score: 0 })
    setResult(null)
    setPhase('playing')
  }

  const locale = lang === 'en' ? 'en-US' : 'tr-TR'

  const mm = String(Math.floor(hud.time / 60)).padStart(2, '0')
  const ss = String(hud.time % 60).padStart(2, '0')

  return (
    <section id="oyun" className="relative">
      <div className="mx-auto max-w-6xl px-6 py-24 md:px-12 md:py-32">
        <div className="grid gap-8 md:grid-cols-12 md:items-end">
          <div className="md:col-span-7">
            <p className="kicker">{t('Simülasyon 05 — Savunma modu', 'Simulation 05 — Defense mode')}</p>
            <div className="mt-4 h-px w-16 bg-gold/50" aria-hidden="true" />
            <h2 className="display mt-6 text-4xl text-paper md:text-6xl">
              {lang === 'en' ? <>Defend <em>Elazığ.</em></> : <>Elazığ'ı <em>sen koru.</em></>}
            </h2>
          </div>
          <p className="max-w-xl text-base leading-relaxed text-paper/80 md:col-span-5 md:text-lg">
            {t(
              'Paketler dört yönden hedefe ilerliyor; 30 saniye boyunca ulaşmadan dokunup engelle.',
              'Packets close in from every direction; tap them before they reach the target for 30 seconds.'
            )}
          </p>
        </div>

        <div className="relative mt-14 border border-line bg-ink">
          {/* HUD */}
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 border-b border-line px-4 py-3 font-mono text-[11px] tracking-[0.18em] text-mute md:px-6 md:text-xs">
            <span className="flex items-center gap-2">
              <span className={phase === 'playing' ? 'live-dot' : 'h-[7px] w-[7px] rounded-full bg-line'} aria-hidden="true" />
              T-<span className="tabular-nums text-paper">{mm}:{ss}</span>
            </span>
            <span aria-label={t(`${hud.lives} can`, `${hud.lives} lives`)}>
              {t('ENTEGRİTE', 'INTEGRITY')}{' '}
              <span aria-hidden="true">
                {Array.from({ length: MAX_LIVES }).map((_, i) => (
                  <span key={i} className={i < hud.lives ? 'text-gold' : 'text-line'}>●</span>
                ))}
              </span>
            </span>
            <span>
              {t('SKOR', 'SCORE')} <span className="tabular-nums text-gold">{hud.score.toLocaleString(locale)}</span>
            </span>
          </div>

          <div ref={wrapRef} className="relative overflow-hidden">
            <canvas ref={canvasRef} className="block touch-none select-none" aria-label={t('Savunma oyunu alanı', 'Defense game area')} />

            <AnimatePresence>
              {phase !== 'playing' && (
                <motion.div
                  key={phase}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.5, ease: EASE }}
                  className="absolute inset-0 z-20 grid place-items-center bg-ink/70 p-4 text-center md:p-6"
                >
                  <motion.div
                    initial={reduce ? false : { y: 16, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ duration: 0.7, ease: EASE, delay: 0.05 }}
                    className="panel hud w-full max-w-md p-7 md:p-9"
                  >
                    {phase === 'idle' ? (
                      <>
                        <p className="kicker">{t('Görev brifingi', 'Mission briefing')}</p>
                        <p className="display mt-4 text-4xl text-paper md:text-5xl">
                          {lang === 'en' ? <>Ready to <em>hold the line?</em></> : <>Hattı <em>tutmaya</em> hazır mısın?</>}
                        </p>
                        <p className="mt-4 text-paper/75">{t("Paketlere dokun; Elazığ'a ulaşmasınlar.", 'Tap the packets before they reach Elazığ.')}</p>
                        {best > 0 && (
                          <p className="mt-4 font-mono text-[11px] tracking-[0.18em] text-mute">
                            {t('EN İYİ SKOR', 'BEST SCORE')} · <span className="text-gold">{best.toLocaleString(locale)}</span>
                          </p>
                        )}
                        <button onClick={start} className="btn mt-8 min-h-11 w-full">
                          {t('Simülasyonu başlat', 'Start simulation')} →
                        </button>
                      </>
                    ) : result && (
                      <>
                        <p className="kicker">{t('Siber direnç', 'Cyber resilience')}</p>
                        <p className="display mt-3 text-7xl text-gold-2 tabular-nums md:text-8xl">%{result.pct}</p>
                        <p className={`mt-3 font-mono text-xs tracking-[0.22em] ${result.pct >= 70 ? 'text-safe' : result.pct >= 40 ? 'text-gold' : 'text-danger'}`}>
                          {t(result.title).toLocaleUpperCase(locale)}
                        </p>
                        <div className="mt-7 grid grid-cols-2 border-t border-line pt-5 font-mono text-[11px] tracking-[0.15em] text-mute">
                          <div>
                            <p className="text-2xl tracking-normal text-paper tabular-nums">{result.score.toLocaleString(locale)}</p>
                            <p className="mt-1">{t('PUAN', 'POINTS')}</p>
                          </div>
                          <div>
                            <p className="text-2xl tracking-normal text-paper tabular-nums">{result.blocked}/{result.total}</p>
                            <p className="mt-1">{t('ENGELLENDİ', 'BLOCKED')}</p>
                          </div>
                        </div>
                        {result.isBest && (
                          <p className="mt-5 font-mono text-[11px] tracking-[0.2em] text-gold-2">★ {t('YENİ REKOR', 'NEW RECORD')}</p>
                        )}
                        <button onClick={start} className="btn mt-7 min-h-11 w-full">
                          {t('Tekrar dene', 'Run again')} ↻
                        </button>
                      </>
                    )}
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  )
}
