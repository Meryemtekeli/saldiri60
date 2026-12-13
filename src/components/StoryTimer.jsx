import { useState } from 'react'
import { motion, useMotionValueEvent, useScroll, useSpring, useTransform } from 'framer-motion'
import { useLang } from '../lib/i18n'
import { sfx, useSoundOn } from '../lib/sound'

const STAGES = [
  { id: 'kesif', tr: 'Keşif', en: 'Recon', from: 0 },
  { id: 'oltalama', tr: 'Oltalama', en: 'Phishing', from: 15 },
  { id: 'sizma', tr: 'Sızma', en: 'Breach', from: 30 },
  { id: 'savunma', tr: 'Savunma', en: 'Defense', from: 45 },
]

// Sabit üst bar: logo, dil ve ses her zaman; hikâye boyunca 00:SS saldırı saati ve aşama sekmeleri.
// Scroll ilerlemesi 0–60 saniyeye çevrilir: kullanıcı kaydırdıkça zamanın aktığını hisseder.
export default function StoryTimer({ targetRef, phase }) {
  const { t, lang, setLang } = useLang()
  const [soundOn, setSoundOn] = useSoundOn()
  const { scrollYProgress } = useScroll({ target: targetRef, offset: ['start 0.6', 'end end'] })
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 30 })
  const seconds = useTransform(scrollYProgress, [0, 1], [0, 60])
  const [sec, setSec] = useState(0)
  const [inStory, setInStory] = useState(false)

  useMotionValueEvent(seconds, 'change', (v) => setSec(Math.min(60, Math.max(0, Math.round(v)))))
  useMotionValueEvent(scrollYProgress, 'change', (v) => setInStory(v > 0.005 && v < 0.995))

  // Aktif sekme ekrandaki bölümden gelir (laboratuvar gibi ek bölümler de doğru aşamada görünsün)
  const active = STAGES.find((s) => s.id === phase) ?? [...STAGES].reverse().find((s) => sec >= s.from) ?? STAGES[0]
  const danger = sec < 45
  const upper = (s) => s.toLocaleUpperCase(lang === 'en' ? 'en-US' : 'tr-TR')

  const toggleSound = () => {
    const next = !soundOn
    setSoundOn(next)
    if (next) sfx.click()
  }

  return (
    <nav aria-label={t('Üst menü ve saldırı zaman çizelgesi', 'Top bar and attack timeline')} className="fixed inset-x-0 top-0 z-50 bg-ink">
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-3 px-4 md:gap-6 md:px-10">
        <a href="#giris" className="flex items-center gap-2" aria-label={t('Başa dön', 'Back to top')}>
          <span className="h-4 w-4 bg-hazard" aria-hidden />
          <span className="display text-2xl leading-none text-paper">SALDIRI/60</span>
        </a>

        {inStory && (
          <>
            <span className={`font-mono text-lg font-extrabold tabular-nums md:text-xl ${danger ? 'text-danger' : 'text-safe'}`}>
              00:{String(sec).padStart(2, '0')}
            </span>
            <ol className="hidden items-stretch lg:flex">
              {STAGES.map((s) => (
                <li key={s.id}>
                  <a
                    href={`#${s.id}`}
                    className={`kicker block border-2 px-3 py-1.5 transition-colors ${
                      active.id === s.id ? 'border-hazard bg-hazard text-ink' : 'border-transparent text-paper/50 hover:text-paper'
                    }`}
                  >
                    {upper(t(s.tr, s.en))}
                  </a>
                </li>
              ))}
            </ol>
            <span className="kicker text-paper/70 lg:hidden">{upper(t(active.tr, active.en))}</span>
          </>
        )}

        <div className="ml-auto flex items-center gap-2">
          <div className="flex border-2 border-paper" role="group" aria-label={t('Dil', 'Language')}>
            {['tr', 'en'].map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => { setLang(l); sfx.click() }}
                aria-pressed={lang === l}
                className={`kicker min-h-9 px-2.5 ${lang === l ? 'bg-hazard text-ink' : 'text-paper hover:bg-paper/10'}`}
              >
                {l.toUpperCase()}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={toggleSound}
            aria-pressed={soundOn}
            className={`kicker flex min-h-9 items-center gap-2 border-2 px-2.5 ${soundOn ? 'border-hazard bg-hazard text-ink' : 'border-paper text-paper hover:bg-paper/10'}`}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" />
              {soundOn ? <path d="M16 8a5 5 0 0 1 0 8M19 5a9 9 0 0 1 0 14" /> : <path d="M17 9l5 6M22 9l-5 6" />}
            </svg>
            <span className="hidden sm:inline">{soundOn ? t('SES: AÇIK', 'SOUND: ON') : t('SES: KAPALI', 'SOUND: OFF')}</span>
          </button>
        </div>
      </div>
      {/* Alt kenar: uyarı şeridi; hikâye sırasında üstünde ilerleme çubuğu */}
      <div className="relative h-2 hazard-thin">
        {inStory && (
          <motion.div
            style={{ scaleX: progress }}
            className={`absolute inset-0 origin-left ${danger ? 'bg-hazard' : 'bg-safe'}`}
          />
        )}
      </div>
    </nav>
  )
}
