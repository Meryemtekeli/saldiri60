import { useEffect, useRef, useState } from 'react'
import { motion, useInView, useReducedMotion } from 'framer-motion'

// Ağ düğümleri — infectStep: zararlının o düğüme ulaştığı adım
const NODES = [
  { id: 0, label: 'Laptop-Ayşe', x: 60, y: 60, infectStep: 0 },
  { id: 1, label: 'E-posta Sunucusu', x: 200, y: 40, infectStep: 3 },
  { id: 2, label: 'Router', x: 200, y: 160, infectStep: 1 },
  { id: 3, label: 'Dosya Sunucusu', x: 340, y: 60, infectStep: 4 },
  { id: 4, label: 'Muhasebe PC', x: 60, y: 260, infectStep: 5 },
  { id: 5, label: 'Yazıcı', x: 60, y: 160, infectStep: 2 },
  { id: 6, label: 'Veritabanı', x: 340, y: 260, infectStep: 6 },
  { id: 7, label: 'Yedekleme', x: 340, y: 160, infectStep: 7 },
]

// Bağlantılar — step: bu hat üzerinden yayılmanın gerçekleştiği adım (null = yayılma yok)
const EDGES = [
  { from: 0, to: 2, step: 1 },
  { from: 2, to: 5, step: 2 },
  { from: 2, to: 1, step: 3 },
  { from: 2, to: 3, step: 4 },
  { from: 2, to: 4, step: 5 },
  { from: 3, to: 6, step: 6 },
  { from: 6, to: 7, step: 7 },
  { from: 0, to: 1, step: null },
  { from: 4, to: 6, step: null },
]

const TOTAL = NODES.length
const STEP_MS = 650

export default function Stage03Breach() {
  const ref = useRef(null)
  const inView = useInView(ref, { once: true, amount: 0.4 })
  const reduce = useReducedMotion()
  const [step, setStep] = useState(-1)

  useEffect(() => {
    if (!inView) return
    if (reduce) {
      setStep(TOTAL - 1)
      return
    }
    setStep(0)
    const id = setInterval(() => {
      setStep((s) => {
        if (s >= TOTAL - 1) {
          clearInterval(id)
          return s
        }
        return s + 1
      })
    }, STEP_MS)
    return () => clearInterval(id)
  }, [inView, reduce])

  const infectedCount = NODES.filter((n) => n.infectStep <= step).length
  const done = infectedCount === TOTAL

  return (
    <section id="sizma" ref={ref} className="relative min-h-svh px-6 py-24">
      <div className="mx-auto grid max-w-6xl items-center gap-12 md:grid-cols-2">
        <div>
          <p className="font-mono text-xs tracking-[0.2em] text-slate-500">03 — SIZMA · 00:30–00:45</p>
          <h2 className="mt-4 font-display text-4xl font-bold text-white md:text-5xl">
            Bir tık. <span className="text-danger">Sekiz cihaz.</span>
          </h2>
          <p className="mt-5 text-slate-300 md:text-lg">
            Ayşe linke tıkladı ve dizüstü bilgisayarına küçük bir zararlı yerleşti. Saldırgan artık şirketin içinde;
            gerisi dakikalar değil, saniyeler sürüyor.
          </p>

          <div className="mt-8 space-y-4">
            <div className="rounded-xl border border-white/10 bg-panel/70 p-4">
              <p className="font-display font-semibold text-white">Yanal hareket</p>
              <p className="mt-1 text-sm text-slate-400">
                Saldırgan ele geçirdiği ilk cihazdan aynı ağdaki diğer cihazlara atlayarak ilerler.
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-panel/70 p-4">
              <p className="font-display font-semibold text-white">Yetki yükseltme</p>
              <p className="mt-1 text-sm text-slate-400">
                Sıradan bir kullanıcı hesabından yönetici yetkilerine geçip sunuculara ve yedeklere ulaşır.
              </p>
            </div>
          </div>
        </div>

        <div>
          <div className="mb-4 flex items-baseline justify-between font-mono text-sm">
            <span className="text-slate-400">Ele geçirilen cihaz</span>
            <span className={`text-2xl font-semibold tabular-nums ${done ? 'text-danger' : 'text-white'}`}>
              {Math.max(infectedCount, 0)}/{TOTAL}
            </span>
          </div>

          <div className="rounded-2xl border border-white/10 bg-panel/60 p-4">
            <svg viewBox="0 0 400 320" className="h-auto w-full" role="img" aria-label="Zararlının şirket ağında yayılmasını gösteren ağ diyagramı">
              {EDGES.map((e, i) => {
                const a = NODES[e.from]
                const b = NODES[e.to]
                const d = `M ${a.x} ${a.y} L ${b.x} ${b.y}`
                const active = e.step !== null && step >= e.step
                return (
                  <g key={i}>
                    <path d={d} stroke="rgba(148,163,184,0.25)" strokeWidth="1.5" strokeDasharray="4 4" fill="none" />
                    {e.step !== null && (
                      <motion.path
                        d={d}
                        stroke="#ff4d6d"
                        strokeWidth="2.5"
                        fill="none"
                        initial={{ pathLength: 0, opacity: 0 }}
                        animate={active ? { pathLength: 1, opacity: 1 } : { pathLength: 0, opacity: 0 }}
                        transition={{ duration: reduce ? 0 : STEP_MS / 1000, ease: 'easeInOut' }}
                      />
                    )}
                  </g>
                )
              })}

              {NODES.map((n) => {
                const infected = step >= n.infectStep
                return (
                  <g key={n.id}>
                    {infected && !reduce && (
                      <motion.circle
                        cx={n.x}
                        cy={n.y}
                        fill="none"
                        stroke="#ff4d6d"
                        strokeWidth="2"
                        initial={{ r: 16, opacity: 0.7 }}
                        animate={{ r: 30, opacity: 0 }}
                        transition={{ duration: 1.4, repeat: Infinity, ease: 'easeOut' }}
                      />
                    )}
                    <motion.circle
                      cx={n.x}
                      cy={n.y}
                      r="16"
                      fill="#0d1024"
                      strokeWidth="2.5"
                      animate={{ stroke: infected ? '#ff4d6d' : '#8b5cf6' }}
                      transition={{ duration: 0.3 }}
                    />
                    <motion.circle
                      cx={n.x}
                      cy={n.y}
                      r="5"
                      animate={{ fill: infected ? '#ff4d6d' : '#3ef0b0' }}
                      transition={{ duration: 0.3 }}
                    />
                    <text
                      x={n.x}
                      y={n.y + 32}
                      textAnchor="middle"
                      fontSize="10"
                      fontFamily="JetBrains Mono, monospace"
                      fill={infected ? '#fda4af' : '#94a3b8'}
                    >
                      {n.label}
                    </text>
                  </g>
                )
              })}
            </svg>
          </div>
          <p className="mt-3 font-mono text-xs text-slate-500">
            Kırmızı hatlar zararlının izlediği yolu, nabız atan düğümler ele geçirilen cihazları gösterir.
          </p>
        </div>
      </div>
    </section>
  )
}
