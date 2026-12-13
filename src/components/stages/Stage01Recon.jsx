import { useEffect, useRef, useState } from 'react'
import { motion, useInView, useReducedMotion } from 'framer-motion'
import { useLang } from '../../lib/i18n'
import { sfx } from '../../lib/sound'

const EASE = [0.2, 0.8, 0.2, 1]

// Sahte tarama çıktısı (kurgu hedef: Hazar Lojistik)
const LINES = [
  { text: { tr: '$ nmap -sV hazarlojistik.example', en: '$ nmap -sV hazarlojistik.example' }, tone: 'cmd' },
  { text: { tr: 'Tarama başladı... hedef: Hazar Lojistik', en: 'Starting scan... target: Hazar Lojistik' }, tone: 'muted' },
  { text: { tr: '22/tcp    kapalı   ssh', en: '22/tcp    closed   ssh' }, tone: 'muted' },
  { text: { tr: '80/tcp    açık     http', en: '80/tcp    open     http' }, tone: 'ok' },
  { text: { tr: '443/tcp   açık     https', en: '443/tcp   open     https' }, tone: 'ok' },
  { text: { tr: '3389/tcp  AÇIK!!   uzak masaüstü (RDP)', en: '3389/tcp  OPEN!!   remote desktop (RDP)' }, tone: 'danger' },
  { text: { tr: '$ osint --kaynak linkedin "Hazar Lojistik"', en: '$ osint --source linkedin "Hazar Lojistik"' }, tone: 'cmd' },
  { text: { tr: '48 çalışan bulundu · e-posta formatı: ad.soyad@', en: '48 employees found · email format: name.surname@' }, tone: 'muted' },
  { text: { tr: '>> Zayıf nokta: çalışanların e-postaları LinkedIn\'de açık', en: '>> Weak spot: employee emails are public on LinkedIn' }, tone: 'alert' },
]

const TONE = {
  cmd: 'text-hazard',
  muted: 'text-paper/55',
  ok: 'text-paper',
  danger: 'my-1 bg-danger px-2 py-1 font-extrabold text-paper',
  alert: 'mt-3 border-2 border-hazard px-2 py-1 font-extrabold text-hazard',
}

const LEARN = [
  {
    title: { tr: 'OSINT', en: 'OSINT' },
    text: { tr: 'Açık kaynaklardan (LinkedIn, web sitesi) hedef hakkında bilgi toplamak.', en: 'Gathering intel about the target from open sources (LinkedIn, website).' },
  },
  {
    title: { tr: 'Port tarama', en: 'Port scanning' },
    text: { tr: 'Sunucuda hangi kapıların açık olduğunu tek tek denemek.', en: 'Trying each door on the server to see which ones are open.' },
  },
  {
    title: { tr: 'Saldırı yüzeyi', en: 'Attack surface' },
    text: { tr: 'Saldırganın deneyebileceği tüm giriş noktalarının toplamı.', en: 'The sum of every entry point an attacker can try.' },
  },
]

export default function Stage01Recon() {
  const { t } = useLang()
  const panelRef = useRef(null)
  const inView = useInView(panelRef, { once: true, amount: 0.4 })
  const reduce = useReducedMotion()
  const [shown, setShown] = useState(0)

  useEffect(() => {
    if (!inView) return
    if (reduce) {
      setShown(LINES.length)
      return
    }
    let i = 0
    const timer = setInterval(() => {
      i += 1
      setShown(i)
      const line = LINES[i - 1]
      if (line?.tone === 'danger') sfx.alarm()
      else sfx.tick()
      if (i >= LINES.length) clearInterval(timer)
    }, 420)
    return () => clearInterval(timer)
  }, [inView, reduce])

  return (
    <section id="kesif" className="relative min-h-svh overflow-x-clip">
      <div className="hazard-thin h-3 w-full" aria-hidden />
      <div className="mx-auto max-w-7xl px-6 py-20 md:px-10 md:py-28">
        <div className="flex items-end gap-4 md:gap-6">
          <span
            aria-hidden
            className="display text-[7rem] leading-none text-transparent [-webkit-text-stroke:2px_#f2efe6] md:text-[11rem]"
          >
            01
          </span>
          <p className="kicker pb-3 text-hazard md:pb-6">{t('AŞAMA 01 · 00:00–00:15', 'STAGE 01 · 00:00–00:15')}</p>
        </div>

        <div className="mt-6 grid gap-10 md:grid-cols-12 md:gap-8">
          <motion.div
            className="md:col-span-6"
            initial={reduce ? false : { opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.4 }}
            transition={{ duration: 0.5, ease: EASE }}
          >
            <h2 className="display text-6xl text-paper md:text-8xl">
              {t('Önce kapıları', 'First, it tries')}{' '}
              <span className="bg-hazard px-2 text-ink">{t('yokluyor.', 'the doors.')}</span>
            </h2>
            <p className="mt-8 max-w-prose text-lg leading-snug text-paper/80">
              {t(
                'Saldırgan hedefini seçti: kurgusal bir şirket olan Hazar Lojistik. Henüz hiçbir şeye dokunmadı; sadece hangi kapıların açık olduğuna ve kimin orada çalıştığına bakıyor.',
                'The attacker has picked a target: Hazar Lojistik, a fictional company. Nothing has been touched yet; it is only checking which doors are open and who works there.'
              )}
            </p>
            <p className="mt-4 max-w-prose border-l-4 border-hazard pl-4 text-lg leading-snug text-paper/60">
              {t('Bu aşama sessizdir. Çoğu şirket taranıldığını fark etmez bile.', 'This stage is silent. Most companies never notice they were scanned.')}
            </p>
          </motion.div>

          <motion.div
            ref={panelRef}
            className="min-w-0 md:col-span-6 md:-mt-10"
            initial={reduce ? false : { clipPath: 'inset(0% 100% 0% 0%)' }}
            whileInView={{ clipPath: 'inset(0% 0% 0% 0%)' }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.6, ease: EASE }}
          >
            <div className="border-2 border-paper bg-ink shadow-[8px_8px_0_#ffd400]">
              <div className="flex items-center justify-between gap-2 bg-hazard px-3 py-2 font-mono text-[11px] font-extrabold tracking-[0.12em] text-ink md:text-xs">
                <span className="truncate">{t('HAZAR-LOJİSTİK // TARAMA', 'HAZAR-LOGISTICS // SCAN')}</span>
                <span aria-hidden>■ ■ ■</span>
              </div>
              <div className="min-h-[320px] space-y-1.5 overflow-x-auto p-4 font-mono text-[11px] sm:text-xs md:text-sm" aria-live="polite">
                {LINES.slice(0, shown).map((line, idx) => (
                  <motion.p
                    key={idx}
                    initial={reduce ? false : { opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.2, ease: EASE }}
                    className={`whitespace-pre-wrap break-words ${TONE[line.tone]}`}
                  >
                    {t(line.text)}
                  </motion.p>
                ))}
                {shown < LINES.length && <span className="inline-block h-4 w-2 animate-pulse bg-hazard align-middle" />}
              </div>
            </div>
          </motion.div>
        </div>

        <div className="mt-20 grid gap-8 sm:grid-cols-3">
          {LEARN.map((c, idx) => (
            <motion.div
              key={idx}
              initial={reduce ? false : { opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.5 }}
              transition={{ duration: 0.4, delay: idx * 0.08, ease: EASE }}
              className="brut-card relative p-5 pt-7"
            >
              <span className="absolute -top-4 left-4 grid h-8 w-8 place-items-center bg-hazard font-mono text-sm font-extrabold text-ink">
                {idx + 1}
              </span>
              <p className="kicker text-hazard">{t('ÖĞRENDİN', 'YOU LEARNED')}</p>
              <p className="display mt-2 text-3xl text-paper">{t(c.title)}</p>
              <p className="mt-2 text-base leading-snug text-paper/70">{t(c.text)}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}
