import { useEffect, useRef, useState } from 'react'
import { motion, useInView, useReducedMotion } from 'framer-motion'
import { useLang } from '../../lib/i18n'
import { sfx } from '../../lib/sound'

const STEPS = [
  { title: { tr: 'MFA', en: 'MFA' }, text: { tr: 'MFA açık olsaydı çalınan parola tek başına yetmezdi.', en: 'With MFA on, a stolen password alone would not be enough.' } },
  { title: { tr: 'Oltalama eğitimi', en: 'Phishing training' }, text: { tr: 'Ayşe şüpheli e-postayı "Bildir" butonuyla güvenlik ekibine iletir.', en: 'Ayşe forwards the suspicious email to security with the "Report" button.' } },
  { title: { tr: 'Ağ segmentasyonu', en: 'Network segmentation' }, text: { tr: 'Ağ bölümlere ayrılınca yayılma ilk cihazda durur.', en: 'With a segmented network, the spread stops at the first device.' } },
  { title: { tr: 'Güncel yedek', en: 'Fresh backup' }, text: { tr: 'Veriler yedekten geri gelir; fidye ödemeye gerek kalmaz.', en: 'Data comes back from backup; no ransom to pay.' } },
]

const EASE = [0.2, 0.8, 0.2, 1]
const INK = '#0a0a0a'
const STEP_GAP = 0.45

// Kontrol listesi kutucuğu: işaretlenince kalın tik çizilir
function CheckBox({ checked, reduce }) {
  return (
    <svg viewBox="0 0 32 32" className="h-9 w-9 shrink-0" aria-hidden="true">
      <rect x="2" y="2" width="28" height="28" fill={checked ? '#ffd400' : 'transparent'} stroke={INK} strokeWidth="3" />
      <motion.path
        d="M7 16.5 L13.5 23 L25.5 9"
        fill="none"
        stroke={INK}
        strokeWidth="4.5"
        strokeLinecap="square"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: checked ? 1 : 0 }}
        transition={{ duration: reduce ? 0 : 0.3, ease: EASE }}
      />
    </svg>
  )
}

export default function Stage04Defense() {
  const { t } = useLang()
  const ref = useRef(null)
  const inView = useInView(ref, { once: true, amount: 0.3 })
  const reduce = useReducedMotion()
  const [checked, setChecked] = useState(0)
  const [struck, setStruck] = useState(false)
  const [defended, setDefended] = useState(false)

  // Sıra: kalkan çizilir → adımlar tek tek işaretlenir → 4.2 GB'ın üstü çizilir → 0 MB belirir
  useEffect(() => {
    if (!inView) return
    if (reduce) {
      setChecked(STEPS.length)
      setStruck(true)
      setDefended(true)
      return
    }
    const timers = []
    const start = 1100
    STEPS.forEach((_, i) => {
      timers.push(
        setTimeout(() => {
          setChecked(i + 1)
          sfx.click()
        }, start + i * STEP_GAP * 1000)
      )
    })
    const afterSteps = start + STEPS.length * STEP_GAP * 1000 + 500
    timers.push(setTimeout(() => setStruck(true), afterSteps))
    timers.push(
      setTimeout(() => {
        setDefended(true)
        sfx.success()
      }, afterSteps + 700)
    )
    return () => timers.forEach(clearTimeout)
  }, [inView, reduce])

  return (
    <section id="savunma" ref={ref} className="paper relative min-h-svh overflow-hidden">
      <div className="hazard-thin h-3 w-full" aria-hidden="true" />

      <div className="mx-auto max-w-7xl px-6 py-20 md:px-10 md:py-28">
        <div className="flex flex-wrap items-end gap-x-6 gap-y-2">
          <span className="display text-[7rem] leading-none text-ink md:text-[11rem]" aria-hidden="true">
            04
          </span>
          <p className="kicker mb-4 text-ink/70">{t('AŞAMA 04 · 00:45–01:00', 'STAGE 04 · 00:45–01:00')}</p>
        </div>

        <div className="mt-8 grid gap-12 md:grid-cols-12 md:gap-8">
          {/* Sol: başlık ve kalkan */}
          <div className="md:col-span-5">
            <motion.h2
              className="display text-5xl text-ink sm:text-6xl md:text-7xl"
              initial={{ clipPath: reduce ? 'inset(0% 0% 0% 0%)' : 'inset(0% 100% 0% 0%)' }}
              animate={inView ? { clipPath: 'inset(0% 0% 0% 0%)' } : {}}
              transition={{ duration: 0.6, ease: EASE }}
            >
              {t('Aynı saldırı.', 'Same attack.')}
              <br />
              <span className="bg-hazard px-2 [box-decoration-break:clone] [-webkit-box-decoration-break:clone]">
                {t('Farklı son.', 'Different ending.')}
              </span>
            </motion.h2>
            <p className="mt-6 max-w-prose text-lg leading-snug text-ink/70">
              {t(
                'Şimdi aynı 60 saniyeyi, ekibin hazırlıklı olduğu bir şirkette yeniden oynatalım.',
                'Now let’s replay the same 60 seconds at a company whose team was ready.'
              )}
            </p>

            {/* Köşeli rozet kalkan */}
            <svg viewBox="0 0 140 160" className="mt-10 h-48 w-auto md:h-64" role="img" aria-label={t('Savunma kalkanı', 'Defense shield')}>
              <motion.path
                d="M20 10 H120 V90 L70 150 L20 90 Z"
                fill="#ffd400"
                initial={{ opacity: 0 }}
                animate={inView ? { opacity: 1 } : {}}
                transition={{ duration: 0.3, delay: reduce ? 0 : 0.8 }}
              />
              <motion.path
                d="M20 10 H120 V90 L70 150 L20 90 Z"
                fill="none"
                stroke={INK}
                strokeWidth="6"
                strokeLinejoin="miter"
                initial={{ pathLength: reduce ? 1 : 0 }}
                animate={inView ? { pathLength: 1 } : {}}
                transition={{ duration: reduce ? 0 : 0.8, ease: EASE }}
              />
              <motion.path
                d="M42 70 L62 90 L100 48"
                fill="none"
                stroke={INK}
                strokeWidth="12"
                strokeLinecap="square"
                initial={{ pathLength: reduce ? 1 : 0 }}
                animate={inView ? { pathLength: 1 } : {}}
                transition={{ duration: reduce ? 0 : 0.4, delay: reduce ? 0 : 0.9, ease: EASE }}
              />
            </svg>
          </div>

          {/* Sağ: kontrol listesi ve veri kaybı */}
          <div className="md:col-span-7">
            <p className="kicker border-b-2 border-ink pb-3 text-ink">{t('SAVUNMA KONTROL LİSTESİ', 'DEFENSE CHECKLIST')}</p>
            <ul>
              {STEPS.map((s, i) => {
                const on = checked > i
                return (
                  <motion.li
                    key={i}
                    className="flex items-center gap-4 border-b-2 border-ink py-4"
                    initial={{ opacity: 0, x: reduce ? 0 : 20 }}
                    animate={inView ? { opacity: 1, x: 0 } : {}}
                    transition={{ duration: 0.4, ease: EASE, delay: reduce ? 0 : 0.6 + i * 0.08 }}
                  >
                    <CheckBox checked={on} reduce={reduce} />
                    <div className="min-w-0 flex-1">
                      <p className="display text-2xl text-ink md:text-3xl">{t(s.title)}</p>
                      <p className="mt-1 text-base leading-snug text-ink/70">{t(s.text)}</p>
                    </div>
                    <motion.span
                      className="stamp shrink-0 text-sm text-[#00a653] md:text-base"
                      initial={{ opacity: 0, scale: reduce ? 1 : 1.6 }}
                      animate={on ? { opacity: 1, scale: 1 } : { opacity: 0 }}
                      transition={{ duration: 0.25, ease: EASE }}
                    >
                      {t('AKTİF', 'ACTIVE')}
                    </motion.span>
                  </motion.li>
                )
              })}
            </ul>

            <div className="brut-card-paper mt-10 p-6 md:p-8" aria-live="polite">
              <p className="kicker text-ink/70">{t('BU 60 SANİYEDE KAYBEDİLEN VERİ', 'DATA LOST IN THESE 60 SECONDS')}</p>
              <div className="mt-4 flex flex-wrap items-end gap-x-6 gap-y-2">
                <span className="relative inline-block">
                  <span className="display text-6xl text-danger sm:text-7xl md:text-8xl">4.2 GB</span>
                  <motion.span
                    aria-hidden="true"
                    className="absolute left-[-4%] top-1/2 h-3 w-[108%] origin-left -translate-y-1/2 -rotate-3 bg-ink"
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: struck ? 1 : 0 }}
                    transition={{ duration: reduce ? 0 : 0.45, ease: EASE }}
                  />
                </span>
                <motion.span
                  className="display text-6xl text-ink sm:text-7xl md:text-8xl"
                  initial={{ opacity: 0, y: reduce ? 0 : 20 }}
                  animate={defended ? { opacity: 1, y: 0 } : {}}
                  transition={{ duration: 0.4, ease: EASE }}
                >
                  <span className="bg-safe px-2">0 MB</span>
                </motion.span>
              </div>
              <p className="mt-4 text-base leading-snug text-ink/70">
                {defended
                  ? t('Hazırlıklı ekip ile kayıp: sıfır.', 'With a prepared team, the loss: zero.')
                  : t('Hazırlıksız bir şirketin aynı 60 saniyedeki kaybı.', 'What an unprepared company loses in the same 60 seconds.')}
              </p>
            </div>

            <motion.a
              href="#oyun"
              className="brut-btn mt-10 !shadow-[5px_5px_0_#0a0a0a] text-lg"
              initial={{ opacity: 0, y: reduce ? 0 : 10 }}
              animate={defended ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.4, ease: EASE }}
              onClick={() => sfx.click()}
            >
              {t('Şimdi sıra sende → Savunma modu', 'Your turn → Defense mode')}
            </motion.a>
          </div>
        </div>
      </div>
    </section>
  )
}
