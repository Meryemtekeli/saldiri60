import { useEffect, useRef, useState } from 'react'
import { animate, motion, useInView, useReducedMotion } from 'framer-motion'

const STEPS = [
  { title: 'MFA', text: 'MFA açık olsaydı parola yetmezdi.' },
  { title: 'Oltalama eğitimi', text: 'Ayşe şüpheli e-postayı "Bildir" butonuyla güvenlik ekibine iletir.' },
  { title: 'Ağ segmentasyonu', text: 'Ağ bölümlere ayrılınca yayılma ilk cihazda durur.' },
  { title: 'Güncel yedek', text: 'Veriler yedekten geri gelir; fidye ödemeye gerek kalmaz.' },
]

const LOST_MB = 4200

function formatSize(mb) {
  if (mb >= 1000) return `${(mb / 1000).toFixed(1)} GB`
  return `${Math.round(mb)} MB`
}

function Check({ delay, reduce }) {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6 shrink-0" aria-hidden="true">
      <motion.circle
        cx="12" cy="12" r="11" fill="none" stroke="#3ef0b0" strokeWidth="1.5"
        initial={{ pathLength: reduce ? 1 : 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: reduce ? 0 : 0.4, delay: reduce ? 0 : delay }}
      />
      <motion.path
        d="M7 12.5l3.2 3.2L17 9" fill="none" stroke="#3ef0b0" strokeWidth="2.2"
        strokeLinecap="round" strokeLinejoin="round"
        initial={{ pathLength: reduce ? 1 : 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: reduce ? 0 : 0.35, delay: reduce ? 0 : delay + 0.35 }}
      />
    </svg>
  )
}

export default function Stage04Defense() {
  const ref = useRef(null)
  const inView = useInView(ref, { once: true, amount: 0.35 })
  const reduce = useReducedMotion()
  const [lost, setLost] = useState(LOST_MB)
  const [defended, setDefended] = useState(false)

  const cardsDelay = reduce ? 0 : 1.0
  const lossDelay = reduce ? 0 : cardsDelay + STEPS.length * 0.35 + 1.2

  // Önce "savunma olmasaydı" kaybını göster, sonra savunma ile sıfıra indir
  useEffect(() => {
    if (!inView) return
    if (reduce) {
      setLost(0)
      setDefended(true)
      return
    }
    let controls
    const t = setTimeout(() => {
      controls = animate(LOST_MB, 0, {
        duration: 1.6,
        ease: [0.22, 1, 0.36, 1],
        onUpdate: (v) => setLost(v),
        onComplete: () => setDefended(true),
      })
    }, lossDelay * 1000)
    return () => {
      clearTimeout(t)
      controls?.stop()
    }
  }, [inView, reduce, lossDelay])

  return (
    <section id="savunma" ref={ref} className="relative min-h-svh px-6 py-24">
      <div className="mx-auto grid max-w-6xl items-center gap-12 md:grid-cols-2">
        <div className="flex flex-col items-center md:items-start">
          <p className="self-start font-mono text-xs tracking-[0.2em] text-slate-500">04 — SAVUNMA · 00:45–01:00</p>
          <h2 className="mt-4 self-start font-display text-4xl font-bold text-white md:text-5xl">
            Aynı saldırı, <span className="text-safe">farklı son.</span>
          </h2>
          <p className="mt-5 self-start text-slate-300 md:text-lg">
            Şimdi aynı 60 saniyeyi, ekibin hazırlıklı olduğu bir şirkette yeniden oynatalım.
          </p>

          <svg viewBox="0 0 120 140" className="mt-10 h-48 w-auto md:h-64" role="img" aria-label="Savunma kalkanı">
            <motion.path
              d="M60 6 L108 24 V66 C108 98 88 120 60 134 C32 120 12 98 12 66 V24 Z"
              fill="none"
              stroke="#3ef0b0"
              strokeWidth="3"
              strokeLinejoin="round"
              initial={{ pathLength: reduce ? 1 : 0 }}
              animate={inView ? { pathLength: 1 } : {}}
              transition={{ duration: reduce ? 0 : 1, ease: 'easeInOut' }}
            />
            <motion.path
              d="M60 6 L108 24 V66 C108 98 88 120 60 134 C32 120 12 98 12 66 V24 Z"
              fill="#3ef0b0"
              initial={{ opacity: 0 }}
              animate={inView ? { opacity: 0.12 } : {}}
              transition={{ duration: 0.6, delay: reduce ? 0 : 0.8 }}
            />
            <motion.path
              d="M40 70 l14 14 l28 -30"
              fill="none"
              stroke="#3ef0b0"
              strokeWidth="6"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: reduce ? 1 : 0 }}
              animate={inView ? { pathLength: 1 } : {}}
              transition={{ duration: reduce ? 0 : 0.5, delay: reduce ? 0 : 0.9 }}
            />
          </svg>
        </div>

        <div>
          <ul className="space-y-3">
            {STEPS.map((s, i) => {
              const delay = cardsDelay + i * 0.35
              return (
                <motion.li
                  key={s.title}
                  initial={{ opacity: 0, y: reduce ? 0 : 20 }}
                  animate={inView ? { opacity: 1, y: 0 } : {}}
                  transition={{ duration: reduce ? 0 : 0.45, delay }}
                  className="flex items-start gap-4 rounded-xl border border-safe/20 bg-panel/70 p-4"
                >
                  {inView && <Check delay={delay + 0.2} reduce={reduce} />}
                  <div>
                    <p className="font-display font-semibold text-white">{s.title}</p>
                    <p className="mt-1 text-sm text-slate-400">{s.text}</p>
                  </div>
                </motion.li>
              )
            })}
          </ul>

          <motion.div
            initial={{ opacity: 0 }}
            animate={inView ? { opacity: 1 } : {}}
            transition={{ duration: 0.5, delay: reduce ? 0 : cardsDelay + STEPS.length * 0.35 + 0.4 }}
            className={`mt-8 rounded-2xl border p-6 transition-colors duration-500 ${
              defended ? 'border-safe/40 bg-safe/5' : 'border-danger/40 bg-danger/5'
            }`}
            aria-live="polite"
          >
            <p className="font-mono text-xs tracking-[0.2em] text-slate-400">
              {defended ? 'SAVUNMA İLE' : 'SAVUNMA OLMASAYDI'} · KAYBEDİLEN VERİ
            </p>
            <p
              className={`mt-2 font-mono text-5xl font-semibold tabular-nums transition-colors duration-500 md:text-6xl ${
                defended ? 'text-safe' : 'text-danger'
              }`}
            >
              {formatSize(lost)}
            </p>
            <p className="mt-2 text-sm text-slate-400">
              {defended ? 'Bu 60 saniyede kaybedilen veri: 0 MB.' : 'Hazırlıksız bir şirketin aynı 60 saniyedeki kaybı.'}
            </p>
          </motion.div>

          <motion.a
            href="#oyun"
            initial={{ opacity: 0, y: reduce ? 0 : 10 }}
            animate={defended ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.5 }}
            whileHover={reduce ? undefined : { scale: 1.03 }}
            whileTap={reduce ? undefined : { scale: 0.98 }}
            className="mt-8 inline-flex items-center gap-2 rounded-full bg-safe px-6 py-3 font-display font-semibold text-ink shadow-[0_0_30px_rgba(62,240,176,0.35)]"
          >
            Şimdi sıra sende → Savunma modunu başlat
          </motion.a>
        </div>
      </div>
    </section>
  )
}
