import BgVideo from '../BgVideo'
import { useEffect, useRef, useState } from 'react'
import { motion, useInView, useReducedMotion } from 'framer-motion'
import { useLang } from '../../lib/i18n'
import { sfx } from '../../lib/sound'

const EASE = [0.22, 1, 0.36, 1]
const SAFE = '#2ed39a'
const DANGER = '#c8143f'

const LAYERS = [
  { tr: 'Çok faktörlü doğrulama', en: 'Multi-factor authentication', dtr: 'Çalınan parola tek başına yetmez.', den: 'A stolen password alone is not enough.' },
  { tr: 'Oltalama eğitimi', en: 'Phishing training', dtr: 'Ayşe tıklamak yerine “Bildir”e bastı.', den: 'Ayşe hit “Report” instead of clicking.' },
  { tr: 'Ağ segmentasyonu', en: 'Network segmentation', dtr: 'Bir cihaz düşse de yayılma orada durur.', den: 'Even if one device falls, the spread stops there.' },
  { tr: 'Çevrimdışı yedek', en: 'Offline backup', dtr: 'Fidye istenirse veri zaten güvende.', den: 'If ransom is demanded, the data is already safe.' },
]

function Shield() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke={SAFE} strokeWidth="1" aria-hidden="true">
      <path d="M12 2.5 4 5.5v6c0 5 3.4 8.6 8 10 4.6-1.4 8-5 8-10v-6l-8-3Z" />
      <path d="m8.5 12 2.5 2.5 4.5-5" />
    </svg>
  )
}

export default function Stage04Defense() {
  const { t } = useLang()
  const reduce = useReducedMotion()
  const panelRef = useRef(null)
  const inView = useInView(panelRef, { once: true, amount: 0.4 })
  const [active, setActive] = useState(0) // etkinleşen katman sayısı
  const [compare, setCompare] = useState(false)

  useEffect(() => {
    if (!inView) return
    if (reduce) { setActive(LAYERS.length); setCompare(true); return }
    let n = 0
    const id = setInterval(() => {
      n += 1
      setActive(n)
      sfx.click()
      if (n >= LAYERS.length) {
        clearInterval(id)
        setTimeout(() => { setCompare(true); sfx.success() }, 600)
      }
    }, 550)
    return () => clearInterval(id)
  }, [inView, reduce])

  return (
    <section id="savunma" className="isolate overflow-hidden section-alt relative px-6 py-24 md:px-12 md:py-32">
      <BgVideo name="shield" opacity={0.55} />
      <div className="mx-auto grid max-w-6xl items-start gap-12 md:grid-cols-12">
        <motion.div
          className="md:col-span-5"
          initial={reduce ? false : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 0.8, ease: EASE }}
        >
          <p className="kicker" style={{ color: SAFE }}>{t('AŞAMA 04 — SAVUNMA · T+00:45', 'STAGE 04 — DEFENSE · T+00:45')}</p>
          <div className="mt-4 h-px w-16" style={{ background: SAFE, opacity: 0.6 }} />
          <h2 className="display mt-6 text-4xl md:text-6xl">
            {t('Aynı saldırı.', 'Same attack.')}
            <br />
            <em>{t('Farklı son.', 'Different ending.')}</em>
          </h2>
          <p className="mt-6 max-w-xl text-base leading-relaxed text-paper/80 md:text-lg">
            {t(
              'Aynı 60 saniyeyi, hazırlıklı bir ekiple yeniden oynatıyoruz. Dört katman; her biri saldırı zincirinin bir halkasını koparıyor.',
              'We replay the same 60 seconds with a prepared team. Four layers; each one breaks a link in the attack chain.'
            )}
          </p>
        </motion.div>

        <div className="md:col-span-7">
          <div ref={panelRef} className="panel hud p-5 md:p-8">
            <div className="flex items-center justify-between border-b border-line pb-4 font-mono text-[11px] uppercase tracking-[0.18em]">
              <span className="flex items-center gap-2 text-mute">
                <Shield />
                {t('Savunma katmanları', 'Defense layers')}
              </span>
              <span className="tabular-nums" style={{ color: SAFE }}>{active}/{LAYERS.length}</span>
            </div>

            <ul>
              {LAYERS.map((l, i) => {
                const on = active > i
                return (
                  <li key={l.en} className="flex items-center gap-4 border-b border-line py-4">
                    <span className="relative grid h-4 w-4 shrink-0 place-items-center rounded-full border" style={{ borderColor: on ? SAFE : '#3a3170' }}>
                      <motion.span
                        className="h-2 w-2 rounded-full"
                        initial={false}
                        animate={{ scale: on ? 1 : 0, opacity: on ? 1 : 0 }}
                        transition={{ duration: 0.35, ease: EASE }}
                        style={{ background: SAFE }}
                      />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className={`font-mono text-sm transition-colors ${on ? 'text-paper' : 'text-mute'}`}>{t(l.tr, l.en)}</p>
                      <p className="mt-1 text-sm text-mute">{t(l.dtr, l.den)}</p>
                    </div>
                    <motion.span
                      className="font-mono text-[11px] uppercase tracking-[0.18em]"
                      initial={false}
                      animate={{ opacity: on ? 1 : 0.25 }}
                      style={{ color: on ? SAFE : '#b7bbd2' }}
                    >
                      {on ? t('ETKİN', 'ACTIVE') : t('BEKLİYOR', 'PENDING')}
                    </motion.span>
                  </li>
                )
              })}
            </ul>

            <motion.div
              className="mt-8 grid grid-cols-2 gap-6"
              initial={false}
              animate={{ opacity: compare ? 1 : 0.15, y: compare ? 0 : 8 }}
              transition={{ duration: 0.7, ease: EASE }}
            >
              <div>
                <p className="kicker" style={{ color: DANGER }}>{t('SAVUNMASIZ', 'UNDEFENDED')}</p>
                <div className="relative mt-3 inline-block">
                  <span className="font-mono text-3xl tabular-nums md:text-4xl" style={{ color: DANGER }}>4.2 GB</span>
                  <motion.span
                    className="absolute left-0 top-1/2 h-px"
                    style={{ background: '#ece6d8' }}
                    initial={false}
                    animate={{ width: compare ? '100%' : '0%' }}
                    transition={{ duration: 0.6, delay: 0.3, ease: EASE }}
                  />
                </div>
                <p className="mt-2 text-sm text-mute">{t('kaybedilen veri', 'data lost')}</p>
              </div>
              <div>
                <p className="kicker" style={{ color: SAFE }}>{t('SAVUNMALI', 'DEFENDED')}</p>
                <p className="display mt-1 text-5xl md:text-6xl" style={{ color: SAFE }}>0 MB</p>
                <p className="mt-2 text-sm text-mute">{t('kaybedilen veri', 'data lost')}</p>
              </div>
            </motion.div>
          </div>

          <div className="mt-10">
            <a href="#oyun" className="btn">{t('Sıra sende — savunmayı üstlen', 'Your turn — take the defense')} →</a>
          </div>
        </div>
      </div>
    </section>
  )
}
