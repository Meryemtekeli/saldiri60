import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { useLang } from './lib/i18n'

// 3D dünya ağır bir bileşen: ilk boyamayı geciktirmemek için ayrı paket olarak yüklenir
const AttackGlobe = lazy(() => import('./components/AttackGlobe'))
import StoryTimer from './components/StoryTimer'
import Stage01Recon from './components/stages/Stage01Recon'
import Stage02Phishing from './components/stages/Stage02Phishing'
import PhishingLab from './components/stages/PhishingLab'
import Stage03Breach from './components/stages/Stage03Breach'
import Stage04Defense from './components/stages/Stage04Defense'
import DefenseGame from './components/DefenseGame'
import BootIntro from './components/BootIntro'
import RiskTest from './components/RiskTest'

// Saldırı türü ve şehir adlarının İngilizce karşılıkları (kayan bant için)
const TYPE_EN = { Oltalama: 'Phishing', DDoS: 'DDoS', 'Port Tarama': 'Port Scan', 'Zararlı Yazılım': 'Malware' }
const CITY_EN = { İstanbul: 'Istanbul', Londra: 'London', Moskova: 'Moscow', Singapur: 'Singapore', Pekin: 'Beijing', Sidney: 'Sydney', Kahire: 'Cairo', Seul: 'Seoul' }
const EASE = [0.2, 0.8, 0.2, 1]

// Hero altındaki kayan haber bandı: canlı akıştaki son saldırılar
function Ticker({ items }) {
  const { t, lang } = useLang()
  const up = (x) => x.toLocaleUpperCase(lang === 'en' ? 'en-US' : 'tr-TR')
  const city = (c) => (lang === 'en' ? CITY_EN[c] ?? c : c)
  const list = items.length ? [...items, ...items] : []
  const row = (k) => (
    <div key={k} className="flex shrink-0 items-center" aria-hidden={k === 'b'}>
      {list.length === 0 ? (
        <span className="px-6">{t('● CANLI TEHDİT AKIŞI BAŞLIYOR ///', '● LIVE THREAT FEED STARTING ///')}</span>
      ) : (
        list.map((a, i) => (
          <span key={`${k}-${a.id}-${i}`} className="whitespace-nowrap px-6">
            <span className={a.blocked ? 'text-safe' : 'text-danger'}>●</span>{' '}
            {up(lang === 'en' ? TYPE_EN[a.type] ?? a.type : a.type)}&nbsp;&nbsp;{up(city(a.from))} → {up(city(a.to))}&nbsp;&nbsp;///
          </span>
        ))
      )}
    </div>
  )
  return (
    <div className="relative z-10 overflow-hidden border-y-2 border-ink bg-hazard py-3 font-mono text-sm font-extrabold text-ink">
      <div className="marquee">
        {row('a')}
        {row('b')}
      </div>
    </div>
  )
}

// Başlık satırı: perde açılır gibi soldan sağa belirir
function CurtainLine({ show, delay, className, children }) {
  return (
    // key ile açılış bittiği anda yeniden mount edilir; animasyon her durumda baştan oynar
    <motion.span
      key={show ? 'on' : 'off'}
      className={`block ${className}`}
      initial={{ clipPath: 'inset(0% 100% 0% 0%)' }}
      animate={{ clipPath: show ? 'inset(0% 0% 0% 0%)' : 'inset(0% 100% 0% 0%)' }}
      transition={{ duration: 0.7, delay: show ? delay : 0, ease: EASE }}
    >
      {children}
    </motion.span>
  )
}

export default function App() {
  const { t, lang } = useLang()
  const [count, setCount] = useState(0)
  const [feed, setFeed] = useState([])
  const storyRef = useRef(null)
  const [phase, setPhase] = useState('hero')
  const [booted, setBooted] = useState(false)
  const onBootDone = useCallback(() => setBooted(true), [])

  // Ekranın ortasındaki bölüm hangisiyse dünya o aşamaya geçer
  useEffect(() => {
    const map = { giris: 'hero', kesif: 'kesif', oltalama: 'oltalama', lab: 'oltalama', sizma: 'sizma', savunma: 'savunma', oyun: 'after', test: 'after' }
    const els = Object.keys(map).map((id) => document.getElementById(id)).filter(Boolean)
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setPhase(map[e.target.id])),
      { rootMargin: '-50% 0px -50% 0px' }
    )
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [])

  const handleAttack = useCallback((a) => {
    setCount((c) => c + 1)
    setFeed((f) => [a, ...f].slice(0, 10))
  }, [])

  return (
    <main className="relative">
      {!booted && <BootIntro onDone={onBootDone} />}
      {/* Sabit üst bar: logo, dil, ses ve hikâye boyunca 60 sn saati */}
      <StoryTimer targetRef={storyRef} phase={phase} />

      {/* Sabit arka plan: dünya tüm hikâye boyunca ekranda kalır, kamera aşamaya göre hareket eder */}
      <div className="fixed inset-0 z-0 bg-ink">
        <motion.div
          className="absolute inset-0 md:left-[30%]"
          animate={{ opacity: phase === 'after' ? 0 : 1 }}
          transition={{ duration: 0.8 }}
        >
          <Suspense fallback={<div className="kicker grid h-full place-items-center text-paper/50">{t('DÜNYA YÜKLENİYOR…', 'LOADING GLOBE…')}</div>}>
            <AttackGlobe onAttack={handleAttack} phase={phase} />
          </Suspense>
        </motion.div>
        {/* Hikâye sırasında metin okunabilsin diye dünyayı karart */}
        <motion.div
          className="pointer-events-none absolute inset-0 bg-ink"
          animate={{ opacity: phase === 'hero' ? 0 : phase === 'after' ? 0.9 : 0.7 }}
          transition={{ duration: 0.8 }}
        />
      </div>

      {/* HERO: uyarı afişi */}
      <section id="giris" className="relative z-10 flex min-h-svh flex-col pt-16">
        <div className="hazard h-6 w-full" aria-hidden />

        {/* Okunabilirlik için sol ve alt karartma */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-ink via-ink/40 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-ink to-transparent" />

        <div className="pointer-events-none relative mx-auto flex w-full max-w-7xl flex-1 flex-col justify-between gap-8 px-6 py-8 md:px-10 md:py-12">
          <div>
            <motion.p
              className="mb-5"
              initial={{ opacity: 0 }}
              animate={booted ? { opacity: 1 } : { opacity: 0 }}
              transition={{ duration: 0.3, delay: 0.9 }}
            >
              <span className="stamp text-sm text-danger md:text-base">● {t('CANLI SİMÜLASYON', 'LIVE SIMULATION')}</span>
            </motion.p>
            <h1 className="display">
              <CurtainLine show={booted} delay={0.05} className="text-[clamp(2.6rem,8vw,7.5rem)] text-paper">
                {t('BİR SALDIRININ', '60 SECONDS')}
              </CurtainLine>
              <CurtainLine show={booted} delay={0.25} className="text-[clamp(3.5rem,13vw,13rem)] text-hazard">
                {t('60 SANİYESİ', 'OF AN ATTACK')}
              </CurtainLine>
            </h1>
          </div>

          <motion.div
            className="brut-card pointer-events-auto w-full max-w-md p-6"
            initial={{ opacity: 0, y: 24 }}
            animate={booted ? { opacity: 1, y: 0 } : { opacity: 0, y: 24 }}
            transition={{ duration: 0.5, delay: 0.6, ease: EASE }}
          >
            <p className="text-lg leading-snug text-paper/80">
              {t(
                'Şu an dünyada bir yerden bir yere saldırı paketi uçuyor. Birini seçtik: hedefi Elazığ. Saniye saniye izle.',
                'Right now, attack packets are flying across the globe. We picked one: its target is Elazığ. Watch it second by second.'
              )}
            </p>
            <div className="mt-5 flex items-end gap-3 border-t-2 border-paper/20 pt-4">
              <span className="font-mono text-5xl font-extrabold leading-none tabular-nums text-hazard">
                {count.toLocaleString(lang === 'en' ? 'en-US' : 'tr-TR')}
              </span>
              <span className="kicker pb-1 text-paper/60">{t('SALDIRI · SAYFAYI AÇTIĞINDAN BERİ', 'ATTACKS · SINCE YOU OPENED THIS PAGE')}</span>
            </div>
            <a href="#kesif" className="brut-btn mt-6 w-full">
              {t('HİKÂYEYİ BAŞLAT ↓', 'START THE STORY ↓')}
            </a>
          </motion.div>
        </div>

        <Ticker items={feed} />
      </section>

      {/* Hikâye: 60 saniyelik saldırı, scroll ile ilerler */}
      <div ref={storyRef} className="relative z-10">
        <Stage01Recon />
        <Stage02Phishing />
        <PhishingLab />
        <Stage03Breach />
        <Stage04Defense />
      </div>

      <div className="relative z-10">
        <DefenseGame />
        <RiskTest />
      </div>

      <footer className="paper relative z-10 border-t-2 border-ink px-6 py-14 md:px-10">
        <div className="mx-auto flex max-w-7xl flex-col gap-8 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="display text-[clamp(3.5rem,10vw,8rem)]">SALDIRI/60</p>
            <p className="mt-3 max-w-md text-lg leading-snug text-ink/70">
              {t(
                'Tüm saldırılar, kurumlar ve markalar kurgusaldır; eğitim amaçlı bir simülasyondur.',
                'All attacks, organizations and brands are fictional; this is an educational simulation.'
              )}
            </p>
          </div>
          <div className="flex flex-col items-start gap-3 md:items-end">
            <span className="stamp text-ink">{t('SİMÜLASYON', 'SIMULATION')}</span>
            <p className="kicker text-ink/70">AWS Fırat · Front-End Hackathon 2026</p>
          </div>
        </div>
      </footer>
    </main>
  )
}
