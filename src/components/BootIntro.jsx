import BgVideo from './BgVideo'
import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useLang } from '../lib/i18n'
import { sfx } from '../lib/sound'

const LINES = [
  { tr: 'BAĞLANTI KURULUYOR', en: 'ESTABLISHING LINK' },
  { tr: '18 DÜĞÜM İZLENİYOR', en: 'TRACKING 18 NODES' },
  { tr: 'HEDEF: ELAZIĞ  38.68°N 39.22°E', en: 'TARGET: ELAZIĞ  38.68°N 39.22°E' },
]
const LINE_MS = 520
const EASE = [0.22, 1, 0.36, 1]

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

// Sinematik açılış: konsol satırları sırayla belirir, ardından başlık kısa süre görünür;
// sonra katman yumuşak bir bulanıklıkla çözülür.
export default function BootIntro({ onDone }) {
  const { t } = useLang()
  const reduced = useReducedMotion()
  const [show] = useState(() => shouldShow(reduced))
  const [step, setStep] = useState(0) // 0..LINES.length: satırlar, LINES.length+1: başlık
  const [open, setOpen] = useState(false)
  const doneRef = useRef(false)

  const finish = useCallback(() => {
    if (doneRef.current) return
    doneRef.current = true
    onDone?.()
  }, [onDone])

  useEffect(() => {
    if (!show) finish()
  }, [show, finish])

  useEffect(() => {
    if (!show || open) return
    if (step < LINES.length) {
      const id = setTimeout(() => { setStep((s) => s + 1); sfx.tick() }, step === 0 ? 400 : LINE_MS)
      return () => clearTimeout(id)
    }
    if (step === LINES.length) {
      const id = setTimeout(() => setStep((s) => s + 1), 450)
      return () => clearTimeout(id)
    }
    const id = setTimeout(() => { setOpen(true); sfx.whoosh() }, 1300)
    return () => clearTimeout(id)
  }, [show, step, open])

  const skip = useCallback(() => setOpen(true), [])

  useEffect(() => {
    if (!show) return
    const onKey = (e) => { if (e.key === 'Enter' || e.key === 'Escape') skip() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [show, skip])

  if (!show) return null

  return (
    <AnimatePresence onExitComplete={finish}>
      {!open && (
        <motion.div
          key="boot"
          role="dialog"
          aria-label={t('Açılış animasyonu', 'Intro animation')}
          className="isolate fixed inset-0 z-[100] overflow-hidden bg-ink"
          exit={{ opacity: 0, filter: 'blur(8px)' }}
          transition={{ duration: 0.9, ease: EASE }}
        >
          <BgVideo name="globe" opacity={0.7} />
          <div className="grid-bg absolute inset-0 opacity-60" aria-hidden />
          {/* Yavaş yatay tarama çizgisi */}
          <motion.div
            aria-hidden
            className="absolute inset-x-0 h-px bg-gradient-to-r from-transparent via-gold/50 to-transparent"
            initial={{ top: '0%' }}
            animate={{ top: '100%' }}
            transition={{ duration: 3.2, ease: 'linear', repeat: Infinity }}
          />

          <div className="relative grid h-full place-items-center px-6">
            <div className="w-full max-w-xl">
              <div className="space-y-3">
                {LINES.slice(0, step).map((l, i) => (
                  <motion.p
                    key={i}
                    className="kicker flex items-center gap-3"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, ease: EASE }}
                  >
                    <span className="text-mute">{String(i + 1).padStart(2, '0')}</span>
                    <span className="whitespace-pre">{t(l)}</span>
                    <span className="ml-auto text-safe">OK</span>
                  </motion.p>
                ))}
              </div>
              <AnimatePresence>
                {step > LINES.length && (
                  <motion.p
                    className="display mt-10 text-5xl text-paper md:text-6xl"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.8, ease: EASE }}
                  >
                    {t('Bir saldırının', 'Sixty seconds')} <em>{t('60 saniyesi', 'of an attack')}</em>
                  </motion.p>
                )}
              </AnimatePresence>
            </div>
          </div>

          <button
            type="button"
            onClick={skip}
            className="btn-ghost absolute bottom-8 right-6 z-10 min-h-11 px-4 py-2"
          >
            {t('Geç', 'Skip')} ⏎
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
