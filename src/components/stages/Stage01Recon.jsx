import { useEffect, useRef, useState } from 'react'
import { motion, useInView, useReducedMotion } from 'framer-motion'

// Sahte tarama çıktısı (kurgu hedef: Hazar Lojistik)
const LINES = [
  { text: '$ nmap -sV hazarlojistik.example', tone: 'cmd' },
  { text: 'Starting scan... hedef: Hazar Lojistik', tone: 'muted' },
  { text: '22/tcp    kapalı   ssh', tone: 'muted' },
  { text: '80/tcp    açık     http', tone: 'ok' },
  { text: '443/tcp   açık     https', tone: 'ok' },
  { text: '3389/tcp  AÇIK!!   uzak masaüstü (RDP)', tone: 'danger' },
  { text: '$ osint --kaynak linkedin "Hazar Lojistik"', tone: 'cmd' },
  { text: '48 çalışan bulundu · e-posta formatı: ad.soyad@', tone: 'muted' },
  { text: '>> Zayıf nokta: çalışanların e-postaları LinkedIn\'de açık', tone: 'alert' },
]

const TONE = {
  cmd: 'text-violet-300',
  muted: 'text-slate-400',
  ok: 'text-safe',
  danger: 'text-danger font-semibold',
  alert: 'text-danger font-semibold',
}

const LEARN = [
  { title: 'OSINT', text: 'Açık kaynaklardan (LinkedIn, web sitesi) hedef hakkında bilgi toplamak.' },
  { title: 'Port tarama', text: 'Sunucuda hangi kapıların açık olduğunu tek tek denemek.' },
  { title: 'Saldırı yüzeyi', text: 'Saldırganın deneyebileceği tüm giriş noktalarının toplamı.' },
]

export default function Stage01Recon() {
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
      if (i >= LINES.length) clearInterval(timer)
    }, 420)
    return () => clearInterval(timer)
  }, [inView, reduce])

  return (
    <section id="kesif" className="relative min-h-svh px-6 py-24">
      <div className="mx-auto max-w-6xl">
        <p className="font-mono text-xs tracking-[0.2em] text-slate-500">01 — KEŞİF · 00:00–00:15</p>

        <div className="mt-6 grid items-center gap-10 md:grid-cols-2">
          <motion.div
            initial={reduce ? false : { opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.4 }}
            transition={{ duration: 0.6 }}
          >
            <h2 className="font-display text-4xl font-bold leading-tight text-white md:text-5xl">
              Önce kapıları <span className="text-violet-400">tek tek yokluyor.</span>
            </h2>
            <p className="mt-5 text-base text-slate-300 md:text-lg">
              Saldırgan hedefini seçti: kurgusal bir şirket olan Hazar Lojistik. Henüz hiçbir şeye dokunmadı;
              sadece hangi kapıların açık olduğuna ve kimin orada çalıştığına bakıyor.
            </p>
            <p className="mt-3 text-base text-slate-400">
              Bu aşama sessizdir. Çoğu şirket taranıldığını fark etmez bile.
            </p>
          </motion.div>

          <div
            ref={panelRef}
            className="overflow-hidden rounded-xl border border-white/10 bg-panel shadow-[0_0_60px_-20px_rgba(139,92,246,0.5)]"
          >
            <div className="flex items-center gap-2 border-b border-white/10 px-4 py-2">
              <span className="h-2.5 w-2.5 rounded-full bg-danger/70" />
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400/70" />
              <span className="h-2.5 w-2.5 rounded-full bg-safe/70" />
              <span className="ml-2 font-mono text-[11px] text-slate-500">saldirgan@kali: ~</span>
            </div>
            <div className="min-h-[300px] space-y-1.5 p-4 font-mono text-xs md:text-sm" aria-live="polite">
              {LINES.slice(0, shown).map((line, idx) => (
                <motion.p
                  key={idx}
                  initial={reduce ? false : { opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.25 }}
                  className={`${TONE[line.tone]} ${line.tone === 'alert' ? 'mt-3 rounded bg-danger/10 px-2 py-1' : ''}`}
                >
                  {line.text}
                </motion.p>
              ))}
              {shown < LINES.length && (
                <span className="inline-block h-4 w-2 animate-pulse bg-slate-300 align-middle" />
              )}
            </div>
          </div>
        </div>

        <div className="mt-14 grid gap-4 sm:grid-cols-3">
          {LEARN.map((c, idx) => (
            <motion.div
              key={c.title}
              initial={reduce ? false : { opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.5 }}
              transition={{ duration: 0.4, delay: idx * 0.1 }}
              className="rounded-lg border border-white/10 bg-panel/60 p-4"
            >
              <p className="font-mono text-[11px] tracking-[0.2em] text-violet-300">ÖĞRENDİN</p>
              <p className="mt-1 font-display text-lg font-semibold text-white">{c.title}</p>
              <p className="mt-1 text-sm text-slate-400">{c.text}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}
