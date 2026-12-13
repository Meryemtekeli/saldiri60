import { useState } from 'react'
import { motion, useMotionValueEvent, useScroll, useSpring, useTransform } from 'framer-motion'

const STAGES = [
  { id: 'kesif', label: 'Keşif', from: 0 },
  { id: 'oltalama', label: 'Oltalama', from: 15 },
  { id: 'sizma', label: 'Sızma', from: 30 },
  { id: 'savunma', label: 'Savunma', from: 45 },
]

// Hikâye bölümleri boyunca scroll ilerlemesini 0–60 saniyelik saldırı saatine çevirir.
// Amaç: kullanıcı kaydırdıkça zamanın aktığını hissetsin ve hangi aşamada olduğunu bilsin.
export default function StoryTimer({ targetRef }) {
  const { scrollYProgress } = useScroll({ target: targetRef, offset: ['start 0.6', 'end end'] })
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 30 })
  const seconds = useTransform(scrollYProgress, [0, 1], [0, 60])
  const visibility = useTransform(scrollYProgress, [0, 0.02, 0.98, 1], [0, 1, 1, 0])
  const [sec, setSec] = useState(0)

  useMotionValueEvent(seconds, 'change', (v) => setSec(Math.min(60, Math.max(0, Math.round(v)))))

  const active = [...STAGES].reverse().find((s) => sec >= s.from) ?? STAGES[0]
  const danger = sec < 45

  return (
    <motion.nav
      style={{ opacity: visibility }}
      aria-label="Saldırı zaman çizelgesi"
      className="fixed inset-x-0 top-0 z-50 border-b border-white/10 bg-ink/80 backdrop-blur-md"
    >
      <div className="mx-auto flex max-w-6xl items-center gap-4 px-6 py-3">
        <span className={`font-mono text-lg font-semibold tabular-nums ${danger ? 'text-danger' : 'text-safe'}`}>
          00:{String(sec).padStart(2, '0')}
        </span>
        <ol className="hidden flex-1 items-center gap-2 sm:flex">
          {STAGES.map((s) => (
            <li key={s.id}>
              <a
                href={`#${s.id}`}
                className={`rounded-full px-3 py-1 font-mono text-[11px] tracking-[0.15em] transition-colors ${
                  active.id === s.id ? 'bg-white/10 text-white' : 'text-slate-500 hover:text-slate-300'
                }`}
              >
                {s.label.toLocaleUpperCase('tr-TR')}
              </a>
            </li>
          ))}
        </ol>
        <span className="ml-auto font-mono text-xs text-slate-400 sm:hidden">{active.label}</span>
      </div>
      <motion.div
        style={{ scaleX: progress }}
        className={`h-0.5 origin-left ${danger ? 'bg-gradient-to-r from-violet to-danger' : 'bg-safe'}`}
      />
    </motion.nav>
  )
}
