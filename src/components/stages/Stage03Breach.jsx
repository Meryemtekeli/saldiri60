import { useEffect, useRef, useState } from 'react'
import { motion, useInView, useReducedMotion } from 'framer-motion'
import { useLang } from '../../lib/i18n'
import { sfx } from '../../lib/sound'

const EASE = [0.22, 1, 0.36, 1]
const DANGER = '#d4485f'
const GOLD = '#c9a55c'

// Ağ topolojisi (viewBox 600x430). Sıra = enfeksiyonun yayılma sırası.
const NODES = [
  { id: 'laptop', x: 90, y: 80, tr: 'Laptop · Ayşe', en: 'Laptop · Ayşe' },
  { id: 'router', x: 300, y: 200, tr: 'Router', en: 'Router' },
  { id: 'mail', x: 300, y: 60, tr: 'E-posta sunucusu', en: 'Mail server' },
  { id: 'printer', x: 90, y: 300, tr: 'Yazıcı', en: 'Printer' },
  { id: 'files', x: 510, y: 90, tr: 'Dosya sunucusu', en: 'File server' },
  { id: 'acct', x: 190, y: 380, tr: 'Muhasebe PC', en: 'Accounting PC' },
  { id: 'db', x: 510, y: 300, tr: 'Veritabanı', en: 'Database' },
  { id: 'backup', x: 410, y: 380, tr: 'Yedekleme', en: 'Backup' },
]
// Kenar i, düğüm i+1'i enfekte eder
const EDGES = [
  ['laptop', 'router'],
  ['router', 'mail'],
  ['router', 'printer'],
  ['router', 'files'],
  ['printer', 'acct'],
  ['files', 'db'],
  ['db', 'backup'],
]
const byId = Object.fromEntries(NODES.map((n) => [n.id, n]))

export default function Stage03Breach() {
  const { t } = useLang()
  const reduce = useReducedMotion()
  const panelRef = useRef(null)
  const inView = useInView(panelRef, { once: true, amount: 0.4 })
  const [step, setStep] = useState(-1) // -1: başlamadı, 0..7: ele geçirilen son düğüm
  const done = step >= NODES.length - 1

  useEffect(() => {
    if (!inView) return
    if (reduce) { setStep(NODES.length - 1); return }
    setStep(0)
    sfx.hit()
    let s = 0
    const id = setInterval(() => {
      s += 1
      setStep(s)
      if (s >= NODES.length - 1) {
        clearInterval(id)
        setTimeout(() => sfx.alarm(), 500)
      } else {
        sfx.hit()
      }
    }, 750)
    return () => clearInterval(id)
  }, [inView, reduce])

  const count = Math.max(0, step + 1)

  return (
    <section id="sizma" className="relative px-6 py-24 md:px-12 md:py-32">
      <div className="mx-auto grid max-w-6xl items-center gap-12 md:grid-cols-12">
        <motion.div
          className="md:col-span-5"
          initial={reduce ? false : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 0.8, ease: EASE }}
        >
          <p className="kicker" style={{ color: DANGER }}>{t('AŞAMA 03 — SIZMA · T+00:30', 'STAGE 03 — BREACH · T+00:30')}</p>
          <div className="mt-4 h-px w-16" style={{ background: DANGER, opacity: 0.6 }} />
          <h2 className="display mt-6 text-4xl md:text-6xl">
            {t('Bir tık.', 'One click.')}
            <br />
            <em style={{ color: DANGER }}>{t('Sekiz cihaz.', 'Eight devices.')}</em>
          </h2>
          <p className="mt-6 max-w-xl text-base leading-relaxed text-paper/80 md:text-lg">
            {t(
              'Ayşe linke tıkladı; dizüstü bilgisayarına küçük bir zararlı yerleşti. Saldırgan artık içeride ve ağ boyunca ilerliyor.',
              'Ayşe clicked the link; a small piece of malware landed on her laptop. The attacker is inside now, moving across the network.'
            )}
          </p>

          <ul className="mt-10 space-y-6">
            {[
              {
                h: t('Yanal hareket', 'Lateral movement'),
                p: t('Ele geçirilen ilk cihazdan aynı ağdaki diğerlerine atlamak.', 'Jumping from the first compromised device to others on the same network.'),
              },
              {
                h: t('Yetki yükseltme', 'Privilege escalation'),
                p: t('Sıradan bir hesaptan yönetici yetkisine geçip sunuculara ulaşmak.', 'Going from an ordinary account to admin rights to reach the servers.'),
              },
            ].map((n) => (
              <li key={n.h} className="border-t border-line pt-4">
                <p className="font-mono text-xs uppercase tracking-[0.18em] text-paper">{n.h}</p>
                <p className="mt-2 text-sm leading-relaxed text-mute">{n.p}</p>
              </li>
            ))}
          </ul>
        </motion.div>

        <div className="md:col-span-7">
          <div
            ref={panelRef}
            className="panel hud grid-bg p-4 transition-colors duration-700 md:p-6"
            style={{ borderColor: done ? DANGER : undefined }}
          >
            <div className="mb-3 flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.18em]">
              <span className="flex items-center gap-2 text-mute">
                <span className="live-dot" />
                {t('Ağ topolojisi · Hazar Lojistik', 'Network topology · Hazar Logistics')}
              </span>
              <span className="tabular-nums" style={{ color: count > 0 ? DANGER : GOLD }}>
                {t('ELE GEÇİRİLDİ', 'COMPROMISED')} {count}/{NODES.length}
              </span>
            </div>

            <svg viewBox="0 0 600 430" className="h-auto w-full" role="img" aria-label={t('Zararlının ağda yayılması', 'Malware spreading across the network')}>
              {/* Statik bağlantılar */}
              {EDGES.map(([a, b]) => (
                <line key={`${a}-${b}`} x1={byId[a].x} y1={byId[a].y} x2={byId[b].x} y2={byId[b].y} stroke="#26315a" strokeWidth="1" />
              ))}

              {/* Enfekte bağlantılar + akan paket */}
              {EDGES.map(([a, b], i) => {
                if (step < i + 1) return null
                const A = byId[a]
                const B = byId[b]
                return (
                  <g key={`hot-${a}-${b}`}>
                    <motion.line
                      x1={A.x} y1={A.y} x2={B.x} y2={B.y}
                      stroke={DANGER} strokeWidth="1.5"
                      initial={reduce ? false : { pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={{ duration: 0.55, ease: EASE }}
                    />
                    {!reduce && (
                      <motion.circle
                        r="4" fill={DANGER}
                        initial={{ cx: A.x, cy: A.y, opacity: 1 }}
                        animate={{ cx: B.x, cy: B.y, opacity: [1, 1, 0] }}
                        transition={{ duration: 0.6, ease: 'easeInOut' }}
                      />
                    )}
                  </g>
                )
              })}

              {/* Düğümler */}
              {NODES.map((n, i) => {
                const infected = step >= i
                const labelBelow = n.y < 215
                return (
                  <g key={n.id}>
                    {infected && !reduce && (
                      <motion.circle
                        cx={n.x} cy={n.y} r="12" fill="none" stroke={DANGER} strokeWidth="1"
                        initial={{ r: 12, opacity: 0.7 }}
                        animate={{ r: 24, opacity: 0 }}
                        transition={{ duration: 1.6, repeat: Infinity, ease: 'easeOut', delay: 0.4 }}
                      />
                    )}
                    <circle cx={n.x} cy={n.y} r="12" fill="#070d1f" stroke={infected ? DANGER : GOLD} strokeWidth="1" />
                    <motion.circle
                      cx={n.x} cy={n.y} r="6"
                      initial={false}
                      animate={{ fill: infected ? DANGER : '#15204a' }}
                      transition={{ duration: 0.4, delay: reduce ? 0 : 0.45 }}
                    />
                    <text
                      x={n.x} y={labelBelow ? n.y + 32 : n.y - 22}
                      textAnchor="middle"
                      className="font-mono"
                      fontSize="11"
                      letterSpacing="1.5"
                      fill={infected ? '#ece6d8' : '#8d93ad'}
                    >
                      {t(n.tr, n.en).toLocaleUpperCase(t('tr-TR', 'en-US'))}
                    </text>
                  </g>
                )
              })}
            </svg>

            <p className="mt-3 font-mono text-[11px] uppercase tracking-[0.18em] text-mute">
              {done
                ? <span style={{ color: DANGER }}>{t('Ağın tamamı ele geçirildi · T+00:44', 'Entire network compromised · T+00:44')}</span>
                : t('Yayılma izleniyor…', 'Tracking the spread…')}
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
