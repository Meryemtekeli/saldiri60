import { useEffect, useRef, useState } from 'react'
import { motion, useInView, useReducedMotion } from 'framer-motion'
import { useLang } from '../../lib/i18n'
import { sfx } from '../../lib/sound'

const EASE = [0.22, 1, 0.36, 1]

// Terminal satırları: kind → renk. 'crit' satırı bir kez alarm çaldırır.
const LINES = [
  { kind: 'cmd', text: { tr: '$ nmap -sV hazarlojistik.example', en: '$ nmap -sV hazarlojistik.example' } },
  { kind: 'mute', text: { tr: 'Tarama başladı · hedef: Hazar Lojistik', en: 'Scan started · target: Hazar Lojistik' } },
  { kind: 'mute', text: { tr: '22/tcp    kapalı   ssh', en: '22/tcp    closed   ssh' } },
  { kind: 'open', text: { tr: '80/tcp    açık     http', en: '80/tcp    open     http' } },
  { kind: 'open', text: { tr: '443/tcp   açık     https', en: '443/tcp   open     https' } },
  { kind: 'crit', text: { tr: '3389/tcp  AÇIK     uzak masaüstü (RDP)', en: '3389/tcp  OPEN     remote desktop (RDP)' } },
  { kind: 'cmd', text: { tr: '$ osint --kaynak linkedin "Hazar Lojistik"', en: '$ osint --source linkedin "Hazar Lojistik"' } },
  { kind: 'mute', text: { tr: '48 çalışan bulundu · e-posta biçimi: ad.soyad@', en: '48 employees found · email format: first.last@' } },
]

const NOTES = [
  { k: 'OSINT', tr: 'Açık kaynaklardan (LinkedIn, web sitesi) hedef hakkında bilgi toplamak.', en: 'Collecting information about the target from open sources (LinkedIn, website).' },
  { k: { tr: 'PORT TARAMA', en: 'PORT SCAN' }, tr: 'Sunucuda hangi kapıların açık olduğunu tek tek denemek.', en: 'Probing the server one door at a time to see which ports are open.' },
  { k: { tr: 'SALDIRI YÜZEYİ', en: 'ATTACK SURFACE' }, tr: 'Saldırganın deneyebileceği tüm giriş noktalarının toplamı.', en: 'The sum of every entry point an attacker could try.' },
]

const lineColor = { cmd: 'text-paper', mute: 'text-mute', open: 'text-gold', crit: 'text-danger' }

export default function Stage01Recon() {
  const { t } = useLang()
  const reduced = useReducedMotion()
  const termRef = useRef(null)
  const inView = useInView(termRef, { once: true, amount: 0.4 })
  const [shown, setShown] = useState(0)
  const alarmed = useRef(false)

  // Bölüm görünür olunca satırlar tek tek akar
  useEffect(() => {
    if (!inView) return
    if (reduced) { setShown(LINES.length); return }
    let i = 0
    const id = setInterval(() => {
      i += 1
      setShown(i)
      sfx.tick()
      if (LINES[i - 1]?.kind === 'crit' && !alarmed.current) { alarmed.current = true; sfx.alarm() }
      if (i >= LINES.length) clearInterval(id)
    }, 420)
    return () => clearInterval(id)
  }, [inView, reduced])

  const done = shown >= LINES.length

  return (
    <section id="kesif" className="relative px-6 py-24 md:px-12 md:py-32">
      <div className="mx-auto max-w-6xl">
        <div className="grid gap-12 md:grid-cols-12 md:gap-10">
          {/* Başlık bloğu */}
          <motion.div
            className="md:col-span-5"
            initial={reduced ? false : { opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.4 }}
            transition={{ duration: 0.8, ease: EASE }}
          >
            <p className="kicker">{t('AŞAMA 01 — KEŞİF · T+00:00', 'STAGE 01 — RECON · T+00:00')}</p>
            <div className="mt-4 h-px w-16 bg-gold/50" />
            <h2 className="display mt-6 text-4xl md:text-6xl">
              {t('Önce kapıları ', 'First, it tries ')}<em>{t('yokluyor.', 'the doors.')}</em>
            </h2>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-paper/80 md:text-lg">
              {t(
                'Saldırgan kurgusal bir şirket olan Hazar Lojistik’i seçti. Henüz hiçbir şeye dokunmadı; sadece hangi kapıların açık olduğuna ve orada kimlerin çalıştığına bakıyor.',
                'The attacker picked a fictional company, Hazar Lojistik. Nothing has been touched yet; it is only checking which doors are open and who works there.'
              )}
            </p>
          </motion.div>

          {/* Odak: terminal */}
          <motion.div
            ref={termRef}
            className="md:col-span-7"
            initial={reduced ? false : { opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.8, delay: 0.1, ease: EASE }}
          >
            <div className="panel hud">
              <div className="flex items-center justify-between border-b border-line px-4 py-3">
                <span className="font-mono text-[11px] text-mute">recon@hazar-lojistik ~ nmap -sV</span>
                <span className="flex items-center gap-2 font-mono text-[11px] text-mute">
                  <span className="live-dot" /> {t('CANLI', 'LIVE')}
                </span>
              </div>
              <div className="min-h-[300px] space-y-1.5 overflow-x-auto px-4 py-5 font-mono text-[13px] leading-relaxed md:text-sm">
                {LINES.slice(0, shown).map((l, i) => (
                  <motion.div
                    key={i}
                    initial={reduced ? false : { opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.3, ease: EASE }}
                    className={`whitespace-pre ${lineColor[l.kind]} ${l.kind === 'crit' ? 'border-l-2 border-bordo bg-bordo/15 pl-3 -ml-3' : ''}`}
                  >
                    {t(l.text)}
                  </motion.div>
                ))}
                {!done && <span className="inline-block h-4 w-2 animate-pulse bg-gold/80 align-middle" />}
              </div>
              {done && (
                <motion.div
                  initial={reduced ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6, ease: EASE }}
                  className="mx-4 mb-5 border border-danger/60 px-4 py-3 font-mono text-xs text-danger md:text-[13px]"
                >
                  {t('BULGU › Zayıf nokta: çalışanların e-postaları LinkedIn’de açık', 'FINDING › Weak spot: employee emails are public on LinkedIn')}
                </motion.div>
              )}
            </div>
          </motion.div>
        </div>

        {/* 3 kısa not */}
        <div className="mt-16 grid gap-8 md:grid-cols-3">
          {NOTES.map((n, i) => (
            <motion.div
              key={i}
              className="border-t border-line pt-5"
              initial={reduced ? false : { opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.5 }}
              transition={{ duration: 0.6, delay: i * 0.1, ease: EASE }}
            >
              <p className="kicker">{typeof n.k === 'string' ? n.k : t(n.k)}</p>
              <p className="mt-3 text-sm leading-relaxed text-paper/75 md:text-base">{t(n.tr, n.en)}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}
