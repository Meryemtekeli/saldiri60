import { useCallback, useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { useLang } from '../lib/i18n'
import { sfx } from '../lib/sound'

const DURATION = 30 // saniye
const MAX_LIVES = 3
const TYPES = [
  { label: { tr: 'OLTALAMA', en: 'PHISHING' }, color: '#ff3b30' },
  { label: { tr: 'DDOS', en: 'DDOS' }, color: '#ffd400' },
  { label: { tr: 'ZARARLI', en: 'MALWARE' }, color: '#f2efe6' },
  { label: { tr: 'PORT TARAMA', en: 'PORT SCAN' }, color: '#ff8a00' },
]
const TITLES = [
  { min: 90, tr: 'Siber Kalkan', en: 'Cyber Shield' },
  { min: 70, tr: 'SOC Uzmanı', en: 'SOC Specialist' },
  { min: 40, tr: 'Analist', en: 'Analyst' },
  { min: 0, tr: 'Stajyer', en: 'Intern' },
]
const BEST_KEY = 'saldiri60-best'
const EASE = [0.2, 0.8, 0.2, 1]

function readBest() {
  try { return Number(localStorage.getItem(BEST_KEY)) || 0 } catch { return 0 }
}
function writeBest(v) {
  try { localStorage.setItem(BEST_KEY, String(v)) } catch { /* depolama kapalı olabilir */ }
}
const titleFor = (pct) => TITLES.find((x) => pct >= x.min)

function newGame() {
  return { packets: [], bursts: [], score: 0, lives: MAX_LIVES, blocked: 0, total: 0, start: 0, lastSpawn: 0, flash: 0, nextId: 0 }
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
            g.flash = 1
            sfx.hit()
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
      ctx.fillStyle = '#0a0a0a'
      ctx.fillRect(0, 0, w, h)

      // İnce kare ızgara
      ctx.strokeStyle = 'rgba(242, 239, 230, 0.06)'
      ctx.lineWidth = 1
      const step = 32
      ctx.beginPath()
      for (let x = (cx % step); x < w; x += step) { ctx.moveTo(Math.round(x) + 0.5, 0); ctx.lineTo(Math.round(x) + 0.5, h) }
      for (let y = (cy % step); y < h; y += step) { ctx.moveTo(0, Math.round(y) + 0.5); ctx.lineTo(w, Math.round(y) + 0.5) }
      ctx.stroke()

      // Köşeli radar halkaları (kareler)
      ctx.lineWidth = 1.5
      for (let i = 1; i <= 4; i++) {
        const s = coreR * 2.2 * i
        ctx.strokeStyle = `rgba(255, 212, 0, ${0.28 - i * 0.05})`
        ctx.strokeRect(cx - s, cy - s, s * 2, s * 2)
      }
      // Tarama çizgisi
      const sweep = (now / 1400) % 1
      const sweepS = coreR * 2.2 * 4 * sweep
      ctx.strokeStyle = `rgba(255, 212, 0, ${0.35 * (1 - sweep)})`
      ctx.lineWidth = 2
      ctx.strokeRect(cx - sweepS, cy - sweepS, sweepS * 2, sweepS * 2)

      // Elazığ çekirdeği: dönen sarı elmas
      const pulse = 1 + Math.sin(now / 300) * 0.06
      ctx.save()
      ctx.translate(cx, cy)
      ctx.rotate(now / 1600)
      const cs = coreR * 0.8 * pulse
      ctx.fillStyle = '#ffd400'
      ctx.fillRect(-cs, -cs, cs * 2, cs * 2)
      ctx.strokeStyle = '#ffd400'
      ctx.lineWidth = 2
      ctx.strokeRect(-cs * 1.6, -cs * 1.6, cs * 3.2, cs * 3.2)
      ctx.restore()
      ctx.fillStyle = '#0a0a0a'
      ctx.fillRect(cx - 4, cy - 4, 8, 8)
      ctx.fillStyle = '#f2efe6'
      ctx.font = '800 12px "JetBrains Mono", monospace'
      ctx.textAlign = 'center'
      ctx.fillText(langRef.current === 'en' ? 'ELAZIG' : 'ELAZIĞ', cx, cy + coreR * 2.1)

      // Saldırı paketleri: kare piksel + mono etiket
      const lg = langRef.current
      for (const p of g.packets) {
        ctx.fillStyle = p.color
        ctx.fillRect(Math.round(p.x) - 6, Math.round(p.y) - 6, 12, 12)
        ctx.strokeStyle = '#0a0a0a'
        ctx.lineWidth = 2
        ctx.strokeRect(Math.round(p.x) - 6, Math.round(p.y) - 6, 12, 12)
        ctx.fillStyle = p.color
        ctx.font = '700 10px "JetBrains Mono", monospace'
        ctx.fillText(p.label[lg] ?? p.label.tr, p.x, p.y - 13)
      }

      // Engelleme patlamaları: genişleyen kare çerçeve
      for (let i = g.bursts.length - 1; i >= 0; i--) {
        const b = g.bursts[i]
        b.t += dt * 2.5
        if (b.t >= 1) { g.bursts.splice(i, 1); continue }
        const s = 8 + b.t * 30
        ctx.globalAlpha = 1 - b.t
        ctx.strokeStyle = '#ffd400'
        ctx.lineWidth = 3
        ctx.strokeRect(b.x - s, b.y - s, s * 2, s * 2)
        ctx.fillStyle = '#ffd400'
        ctx.font = '800 14px "JetBrains Mono", monospace'
        ctx.fillText('+10', b.x, b.y - 22 - b.t * 20)
        ctx.globalAlpha = 1
      }

      // Hasar flaşı: kenarlarda kırmızı çerçeve
      if (g.flash > 0) {
        const fw = 18 * g.flash
        ctx.fillStyle = `rgba(255, 59, 48, ${0.85 * g.flash})`
        ctx.fillRect(0, 0, w, fw)
        ctx.fillRect(0, h - fw, w, fw)
        ctx.fillRect(0, 0, fw, h)
        ctx.fillRect(w - fw, 0, fw, h)
        ctx.fillStyle = `rgba(255, 59, 48, ${0.12 * g.flash})`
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

  return (
    <section id="oyun" className="relative bg-ink">
      <div className="hazard-thin h-3 w-full" aria-hidden="true" />
      <div className="mx-auto max-w-7xl px-6 py-20 md:px-10 md:py-28">
        <div className="grid gap-8 md:grid-cols-12 md:items-end">
          <div className="md:col-span-8">
            <div className="flex items-end gap-5">
              <span
                aria-hidden="true"
                className="display text-[7rem] leading-none text-transparent [-webkit-text-stroke:2px_#f2efe6] md:text-[11rem]"
              >
                05
              </span>
              <p className="kicker mb-4 text-hazard">{t('Sıra sende · 30 saniye', 'Your turn · 30 seconds')}</p>
            </div>
            <h2 className="display mt-2 text-6xl text-paper md:text-8xl">
              {t("Elazığ'ı", 'Defend')}
              <br />
              <span className="text-hazard">{t('sen koru.', 'Elazığ.')}</span>
            </h2>
          </div>
          <p className="max-w-prose text-lg leading-snug text-paper/70 md:col-span-4">
            {t(
              'Saldırı paketleri dört bir yandan geliyor. Hedefe ulaşmadan dokun, engelle. 30 saniyen ve 3 canın var.',
              'Attack packets are coming from every side. Tap them before they reach the target. You have 30 seconds and 3 lives.'
            )}
          </p>
        </div>

        <div className="relative mt-12 border-2 border-paper bg-ink shadow-[10px_10px_0_#ffd400]">
          {/* HUD */}
          <div className="flex items-stretch justify-between border-b-2 border-paper bg-ink font-mono text-hazard">
            <div className="flex flex-col px-4 py-3 md:px-6">
              <span className="text-[10px] tracking-[0.2em] text-paper/60">{t('SÜRE', 'TIME')}</span>
              <span className="text-2xl font-extrabold tabular-nums md:text-3xl">{String(hud.time).padStart(2, '0')}s</span>
            </div>
            <div className="flex flex-col items-center border-x-2 border-paper px-4 py-3 md:px-6" aria-label={t(`${hud.lives} can`, `${hud.lives} lives`)}>
              <span className="text-[10px] tracking-[0.2em] text-paper/60">{t('CAN', 'LIVES')}</span>
              <span className="flex gap-1.5 pt-2" aria-hidden="true">
                {Array.from({ length: MAX_LIVES }).map((_, i) => (
                  <span key={i} className={`h-4 w-4 border-2 border-hazard md:h-5 md:w-5 ${i < hud.lives ? 'bg-hazard' : 'bg-transparent'}`} />
                ))}
              </span>
            </div>
            <div className="flex flex-col items-end px-4 py-3 md:px-6">
              <span className="text-[10px] tracking-[0.2em] text-paper/60">{t('SKOR', 'SCORE')}</span>
              <span className="text-2xl font-extrabold tabular-nums md:text-3xl">{hud.score.toLocaleString(locale)}</span>
            </div>
          </div>

          <div ref={wrapRef} className="relative overflow-hidden">
            <canvas ref={canvasRef} className="block touch-none select-none" aria-label={t('Savunma oyunu alanı', 'Defense game area')} />

            <AnimatePresence>
              {phase !== 'playing' && (
                <motion.div
                  key={phase}
                  initial={reduce ? { opacity: 0 } : { opacity: 0, clipPath: 'inset(0% 100% 0% 0%)' }}
                  animate={reduce ? { opacity: 1 } : { opacity: 1, clipPath: 'inset(0% 0% 0% 0%)' }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.45, ease: EASE }}
                  className="absolute inset-0 z-20 grid place-items-center bg-ink/80 p-4 text-center md:p-6"
                >
                  {phase === 'idle' ? (
                    <div className="brut-card w-full max-w-md p-6 md:p-8">
                      <p className="kicker text-hazard">{t('Görev', 'Mission')}</p>
                      <p className="display mt-3 text-5xl text-paper md:text-6xl">{t('Hazır mısın?', 'Ready?')}</p>
                      <p className="mt-3 text-paper/70">{t("Paketlere dokun, Elazığ'a ulaşmasınlar.", "Tap the packets before they reach Elazığ.")}</p>
                      {best > 0 && (
                        <p className="mt-3 font-mono text-xs tracking-[0.15em] text-paper/50">
                          {t('EN İYİ SKORUN', 'YOUR BEST')}: <span className="text-hazard">{best.toLocaleString(locale)}</span>
                        </p>
                      )}
                      <button onClick={start} className="brut-btn mt-7 min-h-11 w-full text-xl">
                        {t('Başlat', 'Start')} →
                      </button>
                    </div>
                  ) : result && (
                    <div className="brut-card w-full max-w-md p-6 md:p-8">
                      <p className="kicker text-hazard">{t('Siber direncin', 'Your cyber resilience')}</p>
                      <p className="display mt-2 text-[6rem] leading-none text-paper md:text-[8rem]">%{result.pct}</p>
                      <p className={`stamp mt-3 text-2xl ${result.pct >= 70 ? 'text-safe' : result.pct >= 40 ? 'text-hazard' : 'text-danger'}`}>
                        {t(result.title)}
                      </p>
                      <div className="mt-6 grid grid-cols-2 border-2 border-paper font-mono text-sm">
                        <div className="border-r-2 border-paper p-3">
                          <p className="text-2xl font-extrabold text-hazard">{result.score.toLocaleString(locale)}</p>
                          <p className="text-[10px] tracking-[0.15em] text-paper/60">{t('PUAN', 'POINTS')}</p>
                        </div>
                        <div className="p-3">
                          <p className="text-2xl font-extrabold text-hazard">{result.blocked}/{result.total}</p>
                          <p className="text-[10px] tracking-[0.15em] text-paper/60">{t('ENGELLENDİ', 'BLOCKED')}</p>
                        </div>
                      </div>
                      {result.isBest && (
                        <p className="mt-4 bg-hazard px-2 py-1 font-mono text-xs font-extrabold tracking-[0.15em] text-ink">
                          ★ {t('YENİ REKOR', 'NEW RECORD')}
                        </p>
                      )}
                      <button onClick={start} className="brut-btn mt-6 min-h-11 w-full text-xl">
                        {t('Tekrar oyna', 'Play again')} ↻
                      </button>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  )
}
