import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'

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

function LiveFeed({ items }) {
  return (
    <div className="pointer-events-none absolute bottom-10 right-8 z-20 hidden w-72 flex-col gap-2 md:flex">
      <p className="font-mono text-[11px] tracking-[0.2em] text-slate-500">CANLI AKIŞ</p>
      <AnimatePresence initial={false}>
        {items.map((a) => (
          <motion.div
            key={a.id}
            layout
            initial={{ opacity: 0, x: 40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
            className="rounded-lg border border-white/10 bg-panel/70 backdrop-blur px-3 py-2 font-mono text-xs"
          >
            <span style={{ color: a.color }}>● {a.type}</span>
            <span className="text-slate-400"> {a.from} → </span>
            <span className={a.to === 'Elazığ' ? 'text-safe font-semibold' : 'text-slate-200'}>{a.to}</span>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}

export default function App() {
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
    setFeed((f) => [a, ...f].slice(0, 6))
  }, [])

  return (
    <main className="relative">
      {!booted && <BootIntro onDone={onBootDone} />}
      <StoryTimer targetRef={storyRef} />
      {/* HERO */}
      {/* Sabit arka plan: dünya tüm hikâye boyunca ekranda kalır, kamera aşamaya göre hareket eder */}
      <div className="fixed inset-0 z-0 bg-[radial-gradient(ellipse_at_center,#1a1040_0%,#05060f_65%)]">
        <motion.div
          className="absolute inset-0 md:left-[30%]"
          animate={{ opacity: phase === 'after' ? 0 : 1 }}
          transition={{ duration: 0.8 }}
        >
          <Suspense fallback={<div className="grid h-full place-items-center font-mono text-sm text-slate-500">Dünya yükleniyor…</div>}>
            <AttackGlobe onAttack={handleAttack} phase={phase} />
          </Suspense>
        </motion.div>
        {/* Hikâye sırasında metin okunabilsin diye dünyayı karart */}
        <motion.div
          className="pointer-events-none absolute inset-0 bg-ink"
          animate={{ opacity: phase === 'hero' ? 0 : phase === 'after' ? 0.9 : 0.55 }}
          transition={{ duration: 0.8 }}
        />
      </div>

      <section id="giris" className="relative z-10 h-svh overflow-hidden">

        {/* Okunabilirlik için alt ve sol karartma */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink via-transparent to-ink/40" />
        <div className="pointer-events-none absolute inset-y-0 left-0 hidden w-1/2 bg-gradient-to-r from-ink/80 to-transparent md:block" />

        <div className="pointer-events-none relative z-10 mx-auto flex h-full max-w-7xl items-end justify-between gap-8 px-6 pb-16 md:items-center md:pb-0">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={booted ? { opacity: 1, y: 0 } : { opacity: 0, y: 30 }}
            transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
            className="max-w-xl"
          >
            <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-danger/40 bg-danger/10 px-3 py-1 font-mono text-[11px] tracking-[0.2em] text-danger">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-danger" /> CANLI SİMÜLASYON
            </p>
            <h1 className="font-display text-5xl font-bold leading-[0.95] text-white md:text-7xl">
              Bir Saldırının<br />
              <span className="bg-gradient-to-r from-violet to-danger bg-clip-text text-transparent">60 Saniyesi</span>
            </h1>
            <p className="mt-5 max-w-md text-base text-slate-300 md:text-lg">
              Şu an dünyada bir yerden bir yere saldırı paketi uçuyor. Birini seçtik ve hedefi Elazığ.
              Aşağı kaydır, saniye saniye izle.
            </p>
            <div className="mt-8 flex items-baseline gap-3">
              <span className="font-mono text-4xl font-semibold tabular-nums text-white">{count.toLocaleString('tr-TR')}</span>
              <span className="text-sm text-slate-400">saldırı, sen bu sayfayı açtığından beri</span>
            </div>
          </motion.div>

          </div>

        <LiveFeed items={feed} />

        <motion.a
          href="#kesif"
          aria-label="Hikâyeye başla"
          className="absolute bottom-6 left-1/2 z-10 -translate-x-1/2 font-mono text-xs tracking-[0.2em] text-slate-400"
          animate={{ y: [0, 8, 0] }}
          transition={{ repeat: Infinity, duration: 1.8 }}
        >
          KAYDIR ↓
        </motion.a>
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

      <footer className="relative z-10 border-t border-white/10 px-6 py-10 text-center font-mono text-xs text-slate-500">
        Tüm saldırılar ve kurumlar temsilidir · AWS Fırat Front-End Hackathon 2026
      </footer>
    </main>
  )
}
