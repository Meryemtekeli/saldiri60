import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useInView, useReducedMotion } from 'framer-motion'
import { useLang } from '../../lib/i18n'
import { sfx } from '../../lib/sound'

// Ağ düğümleri. infectStep: zararlının o düğüme ulaştığı adım
const NODES = [
  { id: 0, label: { tr: 'LAPTOP-AYŞE', en: 'LAPTOP-AYSE' }, x: 70, y: 60, infectStep: 0 },
  { id: 1, label: { tr: 'E-POSTA SUN.', en: 'MAIL SERVER' }, x: 210, y: 40, infectStep: 3 },
  { id: 2, label: { tr: 'ROUTER', en: 'ROUTER' }, x: 210, y: 165, infectStep: 1 },
  { id: 3, label: { tr: 'DOSYA SUN.', en: 'FILE SERVER' }, x: 350, y: 60, infectStep: 4 },
  { id: 4, label: { tr: 'MUHASEBE PC', en: 'FINANCE PC' }, x: 70, y: 270, infectStep: 5 },
  { id: 5, label: { tr: 'YAZICI', en: 'PRINTER' }, x: 70, y: 165, infectStep: 2 },
  { id: 6, label: { tr: 'VERİTABANI', en: 'DATABASE' }, x: 350, y: 270, infectStep: 6 },
  { id: 7, label: { tr: 'YEDEKLEME', en: 'BACKUP' }, x: 350, y: 165, infectStep: 7 },
]

// Bağlantılar. step: yayılmanın bu hattan geçtiği adım (null = yayılma yok)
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
const EASE = [0.2, 0.8, 0.2, 1]
const PAPER = '#f2efe6'
const DANGER = '#ff3b30'
const INK = '#0a0a0a'

export default function Stage03Breach() {
  const { t } = useLang()
  const ref = useRef(null)
  const inView = useInView(ref, { once: true, amount: 0.4 })
  const reduce = useReducedMotion()
  const [step, setStep] = useState(-1)
  const [flash, setFlash] = useState(false)

  // Enfeksiyonu adım adım ilerlet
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

  // Her düşen cihazda ses; hepsi düşünce alarm ve kenar flaşı
  useEffect(() => {
    if (step < 0) return
    if (step >= TOTAL - 1) {
      sfx.alarm()
      if (!reduce) {
        setFlash(true)
        const id = setTimeout(() => setFlash(false), 1400)
        return () => clearTimeout(id)
      }
    } else {
      sfx.hit()
    }
  }, [step, reduce])

  const infectedCount = NODES.filter((n) => n.infectStep <= step).length
  const done = infectedCount === TOTAL

  return (
    <section id="sizma" ref={ref} className="relative min-h-svh overflow-hidden bg-ink/40">
      <div className="hazard-red h-3 w-full" aria-hidden="true" />

      {/* Tüm cihazlar düşünce kısa alarm çerçevesi */}
      <AnimatePresence>
        {flash && (
          <motion.div
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-40 border-[10px] border-danger"
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 1, 0.3, 1, 0] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.3, ease: 'linear' }}
          />
        )}
      </AnimatePresence>

      <div className="mx-auto max-w-7xl px-6 py-20 md:px-10 md:py-28">
        <div className="flex flex-wrap items-end gap-x-6 gap-y-2">
          <span
            className="display text-[7rem] leading-none text-transparent md:text-[11rem]"
            style={{ WebkitTextStroke: `2px ${DANGER}` }}
            aria-hidden="true"
          >
            03
          </span>
          <p className="kicker mb-4 text-danger">{t('AŞAMA 03 · 00:30–00:45', 'STAGE 03 · 00:30–00:45')}</p>
        </div>

        <div className="mt-8 grid gap-12 md:grid-cols-12 md:gap-8">
          <div className="md:col-span-6">
            <motion.h2
              className="display text-5xl text-paper sm:text-6xl md:text-7xl lg:text-8xl"
              initial={{ clipPath: reduce ? 'inset(0% 0% 0% 0%)' : 'inset(0% 100% 0% 0%)' }}
              animate={inView ? { clipPath: 'inset(0% 0% 0% 0%)' } : {}}
              transition={{ duration: 0.6, ease: EASE }}
            >
              {t('Bir tık.', 'One click.')}
              <br />
              <span className="text-danger">{t('Sekiz cihaz.', 'Eight devices.')}</span>
            </motion.h2>
            <p className="mt-6 max-w-prose text-lg leading-snug text-paper/70">
              {t(
                'Ayşe linke tıkladı ve dizüstü bilgisayarına küçük bir zararlı yerleşti. Saldırgan artık şirketin içinde; gerisi dakikalar değil, saniyeler sürüyor.',
                'Ayşe clicked the link and a small piece of malware landed on her laptop. The attacker is now inside the company; the rest takes seconds, not minutes.'
              )}
            </p>

            <div className="mt-10 space-y-6">
              {[
                {
                  title: t('Yanal hareket', 'Lateral movement'),
                  text: t(
                    'Saldırgan ele geçirdiği ilk cihazdan aynı ağdaki diğer cihazlara atlayarak ilerler.',
                    'From the first compromised device, the attacker hops to other machines on the same network.'
                  ),
                },
                {
                  title: t('Yetki yükseltme', 'Privilege escalation'),
                  text: t(
                    'Sıradan bir kullanıcı hesabından yönetici yetkilerine geçip sunuculara ve yedeklere ulaşır.',
                    'From an ordinary user account, the attacker gains admin rights and reaches servers and backups.'
                  ),
                },
              ].map((c, i) => (
                <motion.div
                  key={i}
                  className="brut-card p-5 shadow-[8px_8px_0_#ff3b30] md:mr-6"
                  initial={{ opacity: 0, x: reduce ? 0 : -24 }}
                  animate={inView ? { opacity: 1, x: 0 } : {}}
                  transition={{ duration: 0.45, ease: EASE, delay: reduce ? 0 : 0.3 + i * 0.15 }}
                >
                  <p className="kicker text-danger">{t('KAVRAM', 'CONCEPT')} 0{i + 1}</p>
                  <p className="display mt-2 text-3xl text-paper">{c.title}</p>
                  <p className="mt-2 text-base leading-snug text-paper/70">{c.text}</p>
                </motion.div>
              ))}
            </div>
          </div>

          <div className="md:col-span-6 md:-mt-6">
            <div className="flex items-end justify-between border-b-2 border-paper pb-3">
              <span className="kicker text-paper/70">{t('ELE GEÇİRİLEN CİHAZ', 'DEVICES COMPROMISED')}</span>
              <span
                className={`font-mono text-6xl font-extrabold leading-none tabular-nums md:text-7xl ${done ? 'text-danger' : 'text-paper'}`}
                aria-live="polite"
              >
                {Math.max(infectedCount, 0)}/{TOTAL}
              </span>
            </div>

            <div className="mt-6 border-2 border-paper bg-ink p-3 shadow-[8px_8px_0_#ff3b30] md:p-5">
              <svg
                viewBox="0 0 420 320"
                className="h-auto w-full"
                role="img"
                aria-label={t(
                  'Zararlının şirket ağında yayılmasını gösteren ağ diyagramı',
                  'Network diagram showing malware spreading through the company network'
                )}
              >
                {EDGES.map((e, i) => {
                  const a = NODES[e.from]
                  const b = NODES[e.to]
                  const d = `M ${a.x} ${a.y} L ${b.x} ${b.y}`
                  const active = e.step !== null && step >= e.step
                  return (
                    <g key={i}>
                      <path d={d} stroke="rgba(242,239,230,0.35)" strokeWidth="2" strokeDasharray="6 6" fill="none" />
                      {e.step !== null && (
                        <motion.path
                          d={d}
                          stroke={DANGER}
                          strokeWidth="5"
                          fill="none"
                          initial={{ pathLength: 0, opacity: 0 }}
                          animate={active ? { pathLength: 1, opacity: 1 } : { pathLength: 0, opacity: 0 }}
                          transition={{ duration: reduce ? 0 : STEP_MS / 1000, ease: 'linear' }}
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
                        <motion.rect
                          x={n.x - 18}
                          y={n.y - 18}
                          width="36"
                          height="36"
                          fill="none"
                          stroke={DANGER}
                          strokeWidth="2"
                          initial={{ scale: 1, opacity: 0.9 }}
                          animate={{ scale: 1.7, opacity: 0 }}
                          style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
                          transition={{ duration: 1.2, repeat: Infinity, ease: 'easeOut' }}
                        />
                      )}
                      <motion.rect
                        x={n.x - 16}
                        y={n.y - 16}
                        width="32"
                        height="32"
                        strokeWidth="2"
                        animate={{ fill: infected ? DANGER : INK, stroke: infected ? DANGER : PAPER }}
                        transition={{ duration: 0.25 }}
                      />
                      <motion.text
                        x={n.x}
                        y={n.y + 5}
                        textAnchor="middle"
                        fontSize="13"
                        fontWeight="800"
                        fontFamily="JetBrains Mono, monospace"
                        animate={{ fill: infected ? INK : PAPER }}
                      >
                        {infected ? '✕' : '●'}
                      </motion.text>
                      <text
                        x={n.x}
                        y={n.y + 34}
                        textAnchor="middle"
                        fontSize="10"
                        fontWeight="600"
                        fontFamily="JetBrains Mono, monospace"
                        fill={infected ? DANGER : PAPER}
                        letterSpacing="0.5"
                      >
                        {t(n.label)}
                      </text>
                    </g>
                  )
                })}
              </svg>
            </div>
            <p className="kicker mt-5 text-paper/60">
              {t(
                'Kırmızı hatlar zararlının yolunu, kırmızı kutular düşen cihazları gösterir.',
                'Red lines trace the malware’s path; red boxes mark fallen devices.'
              )}
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
