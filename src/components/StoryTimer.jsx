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
    <nav
      aria-label={t('Üst menü ve saldırı zaman çizelgesi', 'Top bar and attack timeline')}
      className="fixed inset-x-0 top-0 z-50 border-b border-line bg-ink/80 backdrop-blur-sm"
    >
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4 md:gap-8 md:px-12">
        <a href="#giris" className="flex items-center gap-2.5" aria-label={t('Başa dön', 'Back to top')}>
          <span className="grid h-7 w-7 place-items-center border border-gold/60 font-mono text-[11px] text-gold" aria-hidden>60</span>
          <span className="display hidden text-lg text-paper sm:inline">Saldırı/60</span>
        </a>

        {inStory && (
          <>
            <span className={`font-mono text-sm tabular-nums tracking-wider ${danger ? 'text-danger' : 'text-safe'}`}>
              T+00:{String(sec).padStart(2, '0')}
            </span>
            <ol className="hidden items-center gap-6 lg:flex">
              {STAGES.map((s) => (
                <li key={s.id}>
                  <a
                    href={`#${s.id}`}
                    className={`block border-b py-1 font-mono text-[11px] tracking-[0.22em] transition-colors ${
                      active.id === s.id ? 'border-gold text-gold' : 'border-transparent text-mute hover:text-paper'
                    }`}
                  >
                    {upper(t(s.tr, s.en))}
                  </a>
                </li>
              ))}
            </ol>
            <span className="font-mono text-[11px] tracking-[0.22em] text-gold lg:hidden">{upper(t(active.tr, active.en))}</span>
          </>
        )}

        <div className="ml-auto flex items-center gap-4 font-mono text-[11px] tracking-[0.2em]">
          <div className="flex items-center" role="group" aria-label={t('Dil', 'Language')}>
            {['tr', 'en'].map((l, i) => (
              <span key={l} className="flex items-center">
                {i > 0 && <span className="px-1 text-line" aria-hidden>·</span>}
                <button
                  type="button"
                  onClick={() => { setLang(l); sfx.click() }}
                  aria-pressed={lang === l}
                  className={`min-h-11 px-1.5 transition-colors ${lang === l ? 'text-gold' : 'text-mute hover:text-paper'}`}
                >
                  {l.toUpperCase()}
                </button>
              </span>
            ))}
          </div>
          <button
            type="button"
            onClick={toggleSound}
            aria-pressed={soundOn}
            aria-label={soundOn ? t('Sesi kapat', 'Mute sound') : t('Sesi aç', 'Turn sound on')}
            className={`flex min-h-11 items-center gap-1.5 transition-colors ${soundOn ? 'text-gold' : 'text-mute hover:text-paper'}`}
          >
            {t('SES', 'SOUND')} <span aria-hidden>{soundOn ? '●' : '○'}</span>
          </button>
        </div>
      </div>
      {/* İlerleme çizgisi: hikâye boyunca 1px altın */}
      {inStory && (
        <motion.div
          style={{ scaleX: progress }}
          className={`absolute inset-x-0 -bottom-px h-px origin-left ${danger ? 'bg-gold' : 'bg-safe'}`}
        />
      )}
    </nav>
  )
}
