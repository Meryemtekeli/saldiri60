import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'

const LINES = [
  { text: '> bağlantı kuruluyor…' },
  { text: '> 18 düğüm izleniyor' },
  { text: '> tehdit akışı: CANLI' },
  { text: '> hedef kilitlendi: ELAZIĞ', danger: true },
]
const TOTAL = LINES.reduce((n, l) => n + l.text.length, 0)
const CHAR_MS = 22 // ~2.2 sn yazım + bekleme ≈ 2.6 sn

function shouldShow(reduced) {
  if (reduced) return false
  try {
    if (sessionStorage.getItem('bootSeen')) return false
    sessionStorage.setItem('bootSeen', '1')
  } catch {
    /* depolama yoksa yine de göster */
  }
  return true
}

// Sinematik açılış: terminal satırları yazılır, ardından mor halka ekranı açar.
export default function BootIntro({ onDone }) {
  const reduced = useReducedMotion()
  const [show] = useState(() => shouldShow(reduced))
  const [phase, setPhase] = useState('typing') // typing | opening | done
  const [chars, setChars] = useState(0)
  const doneRef = useRef(false)

  const finish = useCallback(() => {
    if (doneRef.current) return
    doneRef.current = true
    onDone?.()
  }, [onDone])

  // Gösterilmeyecekse onDone'u bir kez çağır
  useEffect(() => {
    if (!show) finish()
  }, [show, finish])

  // Karakter karakter yazım
  useEffect(() => {
    if (!show || phase !== 'typing') return
    if (chars >= TOTAL) {
      const t = setTimeout(() => setPhase('opening'), 400)
      return () => clearTimeout(t)
    }
    const t = setTimeout(() => setChars((c) => c + 1), CHAR_MS)
    return () => clearTimeout(t)
  }, [show, phase, chars])

  // Halka genişledikten sonra katmanı kapat
  useEffect(() => {
    if (phase !== 'opening') return
    const t = setTimeout(() => setPhase('done'), 650)
    return () => clearTimeout(t)
  }, [phase])

  const skip = useCallback(() => setPhase('done'), [])

  useEffect(() => {
    if (!show) return
    const onKey = (e) => {
      if (e.key === 'Enter' || e.key === 'Escape') skip()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [show, skip])

  if (!show) return null

  let remaining = chars
  const rendered = LINES.map((line) => {
    const visible = line.text.slice(0, Math.max(0, remaining))
    remaining -= line.text.length
    return { ...line, visible, complete: visible.length === line.text.length }
  })
  const cursorLine = rendered.findIndex((l) => !l.complete)

  return (
    <AnimatePresence onExitComplete={finish}>
      {phase !== 'done' && (
        <motion.div
          key="boot"
          role="dialog"
          aria-label="Açılış animasyonu"
          className="fixed inset-0 z-[100] overflow-hidden bg-ink"
          exit={{ opacity: 0 }}
          transition={{ duration: 0.45, ease: 'easeOut' }}
        >
          {/* İnce grid */}
          <div
            aria-hidden
            className="absolute inset-0 opacity-[0.07]"
            style={{
              backgroundImage:
                'linear-gradient(#8b5cf6 1px, transparent 1px), linear-gradient(90deg, #8b5cf6 1px, transparent 1px)',
              backgroundSize: '48px 48px',
            }}
          />
          {/* Tarama çizgisi */}
          <motion.div
            aria-hidden
            className="absolute inset-x-0 h-24 bg-gradient-to-b from-transparent via-violet/15 to-transparent"
            initial={{ top: '-10%' }}
            animate={{ top: '110%' }}
            transition={{ duration: 2.2, repeat: Infinity, ease: 'linear' }}
          />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 opacity-20"
            style={{ backgroundImage: 'repeating-linear-gradient(0deg, rgba(255,255,255,0.04) 0 1px, transparent 1px 3px)' }}
          />

          {/* Terminal satırları */}
          <div className="relative grid h-full place-items-center px-6">
            <div className="w-full max-w-md font-mono text-sm leading-7 md:text-base">
              {rendered.map((l, i) =>
                l.visible ? (
                  <motion.p
                    key={i}
                    className={l.danger ? 'font-semibold text-danger' : 'text-slate-300'}
                    animate={l.danger && l.complete ? { opacity: [1, 0.25, 1] } : { opacity: 1 }}
                    transition={l.danger && l.complete ? { duration: 0.5, repeat: Infinity } : undefined}
                  >
                    {l.visible}
                    {i === cursorLine && <span className="ml-0.5 inline-block w-2 animate-pulse bg-slate-300">&nbsp;</span>}
                  </motion.p>
                ) : null
              )}
            </div>
          </div>

          {/* Açılış halkası */}
          {phase === 'opening' && (
            <div aria-hidden className="pointer-events-none absolute inset-0 grid place-items-center">
              <motion.div
                className="h-16 w-16 rounded-full border-2 border-violet shadow-[0_0_40px_#8b5cf6]"
                initial={{ scale: 0, opacity: 1 }}
                animate={{ scale: 30, opacity: 0 }}
                transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
              />
            </div>
          )}

          <button
            type="button"
            onClick={skip}
            className="absolute bottom-6 right-6 rounded-full border border-white/15 bg-panel/80 px-4 py-2 font-mono text-xs tracking-[0.15em] text-slate-300 transition-colors hover:border-violet hover:text-white"
          >
            GEÇ ⏎
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
