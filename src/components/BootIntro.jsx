import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useLang } from '../lib/i18n'
import { sfx } from '../lib/sound'

const LINES = [
  { tr: 'BAĞLANTI KURULUYOR', en: 'ESTABLISHING LINK' },
  { tr: '18 DÜĞÜM İZLENİYOR', en: 'TRACKING 18 NODES' },
  { tr: 'HEDEF KİLİTLENDİ: ELAZIĞ', en: 'TARGET LOCKED: ELAZIĞ', lock: true },
]
const LINE_MS = 650
const EASE = [0.2, 0.8, 0.2, 1]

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

// Sinematik açılış: uyarı bantları kayarak girer, satırlar sırayla düşer,
// sonra ekran iki yatay panele bölünüp yukarı/aşağı açılır.
export default function BootIntro({ onDone }) {
  const { t } = useLang()
  const reduced = useReducedMotion()
  const [show] = useState(() => shouldShow(reduced))
  const [step, setStep] = useState(0) // gösterilen satır sayısı
  const [open, setOpen] = useState(false) // panellerin açılması
  const doneRef = useRef(false)

  const finish = useCallback(() => {
    if (doneRef.current) return
    doneRef.current = true
    onDone?.()
  }, [onDone])

  useEffect(() => {
    if (!show) finish()
  }, [show, finish])

  // Satırları sırayla göster, sonra perdeyi aç
  useEffect(() => {
    if (!show || open) return
    if (step < LINES.length) {
      const id = setTimeout(() => { setStep((s) => s + 1); sfx.tick() }, step === 0 ? 350 : LINE_MS)
      return () => clearTimeout(id)
    }
    const id = setTimeout(() => { setOpen(true); sfx.whoosh() }, 800)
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
          className="fixed inset-0 z-[100] overflow-hidden"
          exit={{ opacity: 0.99 }}
          transition={{ duration: 0.75 }}
        >
          {/* Üst ve alt panel: çıkışta ayrılır */}
          <motion.div
            className="absolute inset-x-0 top-0 h-1/2 bg-ink"
            exit={{ y: '-100%' }}
            transition={{ duration: 0.7, ease: EASE }}
          />
          <motion.div
            className="absolute inset-x-0 bottom-0 h-1/2 bg-ink"
            exit={{ y: '100%' }}
            transition={{ duration: 0.7, ease: EASE }}
          />

          {/* Kayan uyarı şeritleri */}
          <motion.div
            aria-hidden
            className="hazard absolute inset-x-0 top-0 h-8"
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ y: '-200%' }}
            transition={{ duration: 0.5, ease: EASE }}
          />
          <motion.div
            aria-hidden
            className="hazard absolute inset-x-0 bottom-0 h-8"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ y: '200%' }}
            transition={{ duration: 0.5, ease: EASE }}
          />

          <motion.div
            className="relative grid h-full place-items-center px-6"
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <div className="w-full max-w-5xl">
              <p className="kicker mb-6 text-paper/50">{t('SİSTEM // CANLI TEHDİT AKIŞI', 'SYSTEM // LIVE THREAT FEED')}</p>
              {LINES.slice(0, step).map((l, i) => (
                <motion.p
                  key={i}
                  className="overflow-hidden"
                  initial={{ clipPath: 'inset(0% 100% 0% 0%)' }}
                  animate={{ clipPath: 'inset(0% 0% 0% 0%)' }}
                  transition={{ duration: 0.45, ease: EASE }}
                >
                  {l.lock ? (
                    <motion.span
                      className="display mt-2 inline-block bg-hazard px-3 text-[clamp(2.2rem,7vw,6rem)] text-ink"
                      animate={{ opacity: [1, 0.35, 1] }}
                      transition={{ duration: 0.5, repeat: Infinity, delay: 0.45 }}
                    >
                      {t(l)}
                    </motion.span>
                  ) : (
                    <span className="display block text-[clamp(2.2rem,7vw,6rem)] text-paper">{t(l)}</span>
                  )}
                </motion.p>
              ))}
            </div>
          </motion.div>

          <button
            type="button"
            onClick={skip}
            className="brut-btn-ghost absolute bottom-12 right-6 z-10 min-h-11 px-4 py-2 text-sm text-paper"
          >
            {t('GEÇ ⏎', 'SKIP ⏎')}
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
