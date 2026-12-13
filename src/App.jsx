import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { useLang } from './lib/i18n'

// 3D dünya ağır bir bileşen: ilk boyamayı geciktirmemek için ayrı paket olarak yüklenir
const AttackGlobe = lazy(() => import('./components/AttackGlobe'))
import StoryTimer from './components/StoryTimer'
import Stage01Recon from './components/stages/Stage01Recon'
import Stage02Phishing from './components/stages/Stage02Phishing'
import Stage03Breach from './components/stages/Stage03Breach'
import Stage04Defense from './components/stages/Stage04Defense'
import DefenseGame from './components/DefenseGame'
import PasswordLab from './components/PasswordLab'
import BgVideo from './components/BgVideo'
import BootIntro from './components/BootIntro'
import SocDashboard from './components/SocDashboard'
import LinkAnalyzer from './components/LinkAnalyzer'

// Saldırı türü ve şehir adlarının İngilizce karşılıkları (kayan bant için)
const TYPE_EN = { Oltalama: 'Phishing', DDoS: 'DDoS', 'Port Tarama': 'Port Scan', 'Zararlı Yazılım': 'Malware' }
const CITY_EN = { İstanbul: 'Istanbul', Londra: 'London', Moskova: 'Moscow', Singapur: 'Singapore', Pekin: 'Beijing', Sidney: 'Sydney', Kahire: 'Cairo', Seul: 'Seoul' }
const TYPE_DOT = { Oltalama: 'bg-danger', DDoS: 'bg-gold', 'Port Tarama': 'bg-plum', 'Zararlı Yazılım': 'bg-danger' }
const EASE = [0.22, 1, 0.36, 1]

// Hero altındaki sakin tehdit akışı bandı: son saldırılar
function Ticker({ items }) {
  const { t, lang } = useLang()
  const city = (c) => (lang === 'en' ? CITY_EN[c] ?? c : c)
  const list = items.length ? [...items, ...items] : []
  const row = (k) => (
    <div key={k} className="flex shrink-0 items-center" aria-hidden={k === 'b'}>
      {list.length === 0 ? (
        <span className="px-6">{t('Tehdit akışı başlıyor…', 'Threat feed starting…')}</span>
      ) : (
        list.map((a, i) => (
          <span key={`${k}-${a.id}-${i}`} className="flex items-center gap-2 whitespace-nowrap px-6">
            <span className={`h-1.5 w-1.5 rounded-full ${a.blocked ? 'bg-safe' : TYPE_DOT[a.type] ?? 'bg-danger'}`} />
            <span className="text-paper/70">{lang === 'en' ? TYPE_EN[a.type] ?? a.type : a.type}</span>
            <span>{city(a.from)} → {city(a.to)}</span>
          </span>
        ))
      )}
    </div>
  )
  return (
    <div className="relative z-10 overflow-hidden border-y border-line bg-ink-2/90 py-2 font-mono text-[11px] tracking-wider text-mute">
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
      transition={{ duration: 0.9, delay: show ? delay : 0, ease: EASE }}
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
  // Kategoriler: ana sayfa, 60 saniye hikâyesi, canlı SOC, AI analiz, siber lab
  const [view, setViewRaw] = useState('home')
  const setView = useCallback((v) => {
    setViewRaw(v)
    setPhase(v === 'home' ? 'hero' : v === 'story' ? 'kesif' : 'after')
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [])
  const [booted, setBooted] = useState(false)
  const onBootDone = useCallback(() => setBooted(true), [])

  // Ekranın ortasındaki bölüm hangisiyse dünya o aşamaya geçer
  useEffect(() => {
    const map = { giris: 'hero', kesif: 'kesif', oltalama: 'oltalama', lab: 'oltalama', sizma: 'sizma', savunma: 'savunma', oyun: 'after', test: 'after', soc: 'after', analiz: 'after', parola: 'after' }
    const els = Object.keys(map).map((id) => document.getElementById(id)).filter(Boolean)
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setPhase(map[e.target.id])),
      { rootMargin: '-50% 0px -50% 0px' }
    )
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [view])

  const handleAttack = useCallback((a) => {
    setCount((c) => c + 1)
    setFeed((f) => [a, ...f].slice(0, 10))
  }, [])

  return (
    <main className="relative">
      {!booted && <BootIntro onDone={onBootDone} />}
      {/* Sabit üst bar: logo, dil, ses ve hikâye boyunca 60 sn saati */}
      <div className="film-grain" aria-hidden="true" />
      <StoryTimer targetRef={storyRef} phase={phase} view={view} setView={setView} />

      {/* Sabit arka plan: dünya tüm hikâye boyunca ekranda kalır, kamera aşamaya göre hareket eder */}
      <div className="fixed inset-0 z-0">
        <motion.div
          className="absolute inset-0 md:left-[20%]"
          animate={{ opacity: phase === 'after' ? 0 : 1 }}
          transition={{ duration: 0.8 }}
        >
          <Suspense fallback={<div className="kicker grid h-full place-items-center text-mute">{t('DÜNYA YÜKLENİYOR…', 'LOADING GLOBE…')}</div>}>
            <AttackGlobe onAttack={handleAttack} phase={phase} />
          </Suspense>
        </motion.div>
        {/* Sinematik katmanlar: bordo ışık hüzmesi, vinyet, film greni */}
        <div className="beam pointer-events-none absolute inset-0" />
        <div className="vignette pointer-events-none absolute inset-0" />
        {/* Hikâye sırasında metin okunabilsin diye dünyayı karart */}
        <motion.div
          className="pointer-events-none absolute inset-0 bg-ink"
          animate={{ opacity: phase === 'hero' ? 0 : phase === 'after' ? 0.92 : 0.82 }}
          transition={{ duration: 0.8 }}
        />
      </div>

      {/* HERO: sakin, görkemli giriş — dünya sağda, başlık solda */}
      {view === 'home' && (<>
      <section id="giris" className="relative z-10 flex min-h-svh flex-col pt-14">
        {/* Okunabilirlik için sol ve alt karartma */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-ink/90 via-ink/40 to-transparent md:via-ink/10" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-ink to-transparent" />

        <div className="pointer-events-none relative mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-6 py-16 md:px-12">
          <motion.p
            className="kicker flex items-center gap-3"
            initial={{ opacity: 0 }}
            animate={booted ? { opacity: 1 } : { opacity: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
          >
            <span className="live-dot" aria-hidden />
            {t('CANLI SİMÜLASYON · ELAZIĞ / TR', 'LIVE SIMULATION · ELAZIĞ / TR')}
          </motion.p>
          <motion.span
            aria-hidden
            className="mt-5 block h-px w-16 origin-left bg-gold/60"
            initial={{ scaleX: 0 }}
            animate={{ scaleX: booted ? 1 : 0 }}
            transition={{ duration: 0.8, delay: 0.2, ease: EASE }}
          />
          <h1 className="display mt-6 text-6xl text-paper md:text-8xl">
            <CurtainLine show={booted} delay={0.15} className="pb-1">
              {t('Bir saldırının', 'Sixty seconds')}
            </CurtainLine>
            <CurtainLine show={booted} delay={0.4} className="pb-2">
              <em>{t('60 saniyesi', 'of an attack')}</em>
            </CurtainLine>
          </h1>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={booted ? { opacity: 1, y: 0 } : { opacity: 0, y: 16 }}
            transition={{ duration: 0.8, delay: 0.75, ease: EASE }}
          >
            <p className="mt-6 max-w-md text-base leading-relaxed text-paper/75 md:text-lg">
              {t(
                'Şu an dünyanın dört bir yanında saldırı paketleri uçuyor. Birini seçtik; hedefi Elazığ. Kaydır ve saniye saniye izle.',
                'Right now, attack packets are crossing the globe. We followed one; its target is Elazığ. Scroll and watch it second by second.'
              )}
            </p>

            <dl className="mt-8 flex flex-wrap gap-x-10 gap-y-4 border-t border-line pt-5 font-mono">
              <div>
                <dt className="kicker text-mute">{t('AKTİF SALDIRI', 'ACTIVE ATTACKS')}</dt>
                <dd className="mt-1 text-2xl tabular-nums text-gold-2">{count.toLocaleString(lang === 'en' ? 'en-US' : 'tr-TR')}</dd>
              </div>
              <div>
                <dt className="kicker text-mute">{t('HEDEF', 'TARGET')}</dt>
                <dd className="mt-1 text-2xl tabular-nums text-paper">38.68°N 39.22°E</dd>
              </div>
            </dl>

            <div className="pointer-events-auto mt-9 flex flex-wrap gap-3">
              <button type="button" onClick={() => setView('story')} className="btn min-h-12">{t('Simülasyonu başlat', 'Start simulation')} →</button>
              <button type="button" onClick={() => setView('ai')} className="btn-ghost min-h-12">{t('Bir link analiz et', 'Analyze a link')}</button>
            </div>
          </motion.div>
        </div>

        {/* İnce HUD okumaları */}
        <div className="pointer-events-none relative mx-auto hidden w-full max-w-6xl justify-between px-6 pb-4 font-mono text-[10px] tracking-[0.25em] text-mute md:flex md:px-12">
          <span>SYS.STATUS <span className="text-safe">ONLINE</span></span>
          <span>FPS 60 · NODES 18</span>
        </div>

        <Ticker items={feed} />
      </section>


      {/* Ana sayfa: kategori kartları */}
      <section className="relative z-10 px-6 pb-24 md:px-12">
        <div className="mx-auto max-w-6xl">
          <p className="kicker">{t('DENEYİMİN AKIŞI', 'THE EXPERIENCE')}</p>
          <h2 className="display mt-4 text-4xl md:text-6xl">{t('Bir saldırı.', 'One attack.')} <em>{t('Dört kapı.', 'Four doors.')}</em></h2>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { v: 'story', k: '01', tr: ['60 Saniye', 'Keşiften savunmaya, saldırıyı saniye saniye izle ve karar ver.'], en: ['60 Seconds', 'From recon to defense — watch the attack second by second.'] },
              { v: 'soc', k: '02', tr: ['Canlı SOC', 'Bir güvenlik merkezinin ekranı: olaylar, grafikler, tehdit seviyesi.'], en: ['Live SOC', 'A security center screen: events, charts, threat level.'] },
              { v: 'ai', k: '03', tr: ['AI Analiz', 'PhishGuard AI: bir link yapıştır, model karar versin.'], en: ['AI Analysis', 'PhishGuard AI: paste a link, let the model decide.'] },
              { v: 'lab', k: '04', tr: ['Siber Lab', 'Savunma oyunu ve parola kırılma simülatörü.'], en: ['Cyber Lab', 'Defense game and password crack simulator.'] },
            ].map((c) => (
              <button key={c.v} type="button" onClick={() => setView(c.v)} className="panel hud group p-6 text-left">
                <p className="kicker">{c.k} / {t(c.tr[0], c.en[0]).toLocaleUpperCase(lang === 'en' ? 'en-US' : 'tr-TR')}</p>
                <h3 className="display mt-4 text-3xl">{t(c.tr[0], c.en[0])}</h3>
                <p className="mt-3 text-sm text-paper/80">{t(c.tr[1], c.en[1])}</p>
                <span className="mt-6 inline-block font-mono text-[11px] tracking-[0.2em] text-gold transition-transform group-hover:translate-x-1">{t('AÇ →', 'OPEN →')}</span>
              </button>
            ))}
          </div>
        </div>
      </section>
      </>)}

      {/* storyRef her zaman DOM'da kalır (scroll takibi için); içerik sadece 60 Saniye görünümünde */}
      <div ref={storyRef} className={view === 'story' ? 'relative z-10 pt-14' : 'hidden'}>
      {view === 'story' && (
        <>
          <Stage01Recon />
          <Stage02Phishing />
          <Stage03Breach />
          <Stage04Defense />
          <div className="mx-auto flex max-w-6xl justify-end px-6 pb-20 md:px-12">
            <button type="button" onClick={() => setView('soc')} className="btn">{t('Sonraki: Canlı SOC →', 'Next: Live SOC →')}</button>
          </div>
        </>
      )}
      </div>

      {view === 'soc' && (
        <div className="relative z-10 pt-14"><SocDashboard /></div>
      )}

      {view === 'ai' && (
        <div className="relative isolate z-10 overflow-hidden pt-14">
          <BgVideo name="globe" opacity={0.4} />
          <LinkAnalyzer />
        </div>
      )}

      {view === 'lab' && (
        <div className="relative isolate z-10 overflow-hidden pt-14">
          <BgVideo name="shield" opacity={0.35} />
          <DefenseGame />
          <PasswordLab />
        </div>
      )}

      <footer className="relative z-10 border-t border-line bg-ink-2 px-6 py-12 md:px-12">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="flex items-center gap-3">
              <span className="grid h-8 w-8 place-items-center border border-gold/60 font-mono text-xs text-gold">60</span>
              <span className="display text-2xl text-paper">Saldırı/60</span>
            </p>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-mute">
              {t(
                'Tüm saldırılar, kurumlar ve markalar kurgusaldır; eğitim amaçlı bir simülasyondur.',
                'All attacks, organizations and brands are fictional; this is an educational simulation.'
              )}
            </p>
          </div>
          <p className="font-mono text-[11px] tracking-[0.2em] text-mute">AWS FIRAT · CTRL+ALT+DESIGN 2026</p>
        </div>
      </footer>
    </main>
  )
}
