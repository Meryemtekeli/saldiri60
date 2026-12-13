import { useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence, useInView, useReducedMotion } from 'framer-motion'

// Tehlike işaretleri, görünme sırasına göre
const FLAGS = [
  { id: 'domain', title: 'Sahte gönderen', text: 'Gerçek alan adı değil: "-destek.co" eklenmiş.' },
  { id: 'greeting', title: 'Genel hitap', text: 'Seni adınla tanımıyor; binlerce kişiye aynı mail gitti.' },
  { id: 'urgency', title: 'Aciliyet baskısı', text: '"24 saat" düşünmeden hareket etmen için konuldu.' },
  { id: 'link', title: 'Gizli link', text: 'Buton bambaşka bir adrese gidiyor.' },
]

function Mark({ active, children, reduce }) {
  return (
    <span className="relative inline">
      <span className={active ? 'text-danger' : ''}>{children}</span>
      <motion.span
        aria-hidden
        className="absolute -bottom-0.5 left-0 h-[2px] w-full origin-left bg-danger"
        initial={false}
        animate={{ scaleX: active ? 1 : 0 }}
        transition={{ duration: reduce ? 0 : 0.5 }}
      />
    </span>
  )
}

export default function Stage02Phishing() {
  const cardRef = useRef(null)
  const inView = useInView(cardRef, { once: true, amount: 0.5 })
  const reduce = useReducedMotion()
  const [step, setStep] = useState(0)
  const [choice, setChoice] = useState(null)

  useEffect(() => {
    if (!inView) return
    if (reduce) {
      setStep(FLAGS.length)
      return
    }
    let i = 0
    const timer = setInterval(() => {
      i += 1
      setStep(i)
      if (i >= FLAGS.length) clearInterval(timer)
    }, 1100)
    return () => clearInterval(timer)
  }, [inView, reduce])

  const on = (id) => FLAGS.findIndex((f) => f.id === id) < step

  return (
    <section id="oltalama" className="relative min-h-svh px-6 py-24">
      <div className="mx-auto max-w-6xl">
        <p className="font-mono text-xs tracking-[0.2em] text-slate-500">02 — OLTALAMA · 00:15–00:30</p>

        <div className="mt-6 grid items-start gap-10 md:grid-cols-2">
          <motion.div
            initial={reduce ? false : { opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.4 }}
            transition={{ duration: 0.6 }}
          >
            <h2 className="font-display text-4xl font-bold leading-tight text-white md:text-5xl">
              Kapı kapalıysa, <span className="text-danger">birine açtırır.</span>
            </h2>
            <p className="mt-5 text-base text-slate-300 md:text-lg">
              LinkedIn'den bulduğu 48 çalışana aynı e-posta gidiyor. Tek bir kişinin tıklaması yeterli.
              Maili incele: tehlike işaretleri tek tek yanacak.
            </p>

            <ol className="mt-8 space-y-3">
              {FLAGS.map((f, idx) => (
                <motion.li
                  key={f.id}
                  initial={false}
                  animate={{ opacity: idx < step ? 1 : 0.25, x: idx < step ? 0 : -6 }}
                  transition={{ duration: reduce ? 0 : 0.4 }}
                  className="flex gap-3 rounded-lg border border-white/10 bg-panel/60 p-3"
                >
                  <span className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full font-mono text-xs ${idx < step ? 'bg-danger text-white' : 'bg-white/10 text-slate-400'}`}>
                    {idx + 1}
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-white">{f.title}</p>
                    <p className="text-sm text-slate-400">{f.text}</p>
                  </div>
                </motion.li>
              ))}
            </ol>
          </motion.div>

          <div>
            <div ref={cardRef} className="overflow-hidden rounded-xl border border-white/10 bg-white text-slate-800 shadow-[0_0_60px_-20px_rgba(255,77,109,0.5)]">
              <div className="border-b border-slate-200 bg-slate-50 px-5 py-3 text-sm">
                <p>
                  <span className="text-slate-500">Kimden: </span>
                  KargoNet <span className="text-slate-500">&lt;</span>
                  <Mark active={on('domain')} reduce={reduce}>bildirim@kargonet-destek.co</Mark>
                  <span className="text-slate-500">&gt;</span>
                </p>
                <p className="mt-1 font-semibold">Konu: Paketiniz teslim edilemedi</p>
              </div>
              <div className="space-y-3 px-5 py-5 text-sm leading-relaxed">
                <p><Mark active={on('greeting')} reduce={reduce}>Değerli müşterimiz,</Mark></p>
                <p>
                  Adres bilgileriniz eksik olduğu için paketiniz depoda bekliyor.{' '}
                  <Mark active={on('urgency')} reduce={reduce}>24 saat içinde adresinizi doğrulamazsanız paket iade edilecektir.</Mark>
                </p>
                <div className="pt-2">
                  <span className="inline-block rounded-md bg-amber-500 px-4 py-2 font-semibold text-white">Adresimi Doğrula</span>
                  <AnimatePresence>
                    {on('link') && (
                      <motion.p
                        initial={reduce ? false : { opacity: 0, y: -6 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="mt-2 inline-block rounded bg-slate-900 px-2 py-1 font-mono text-[11px] text-danger"
                      >
                        → http://kargonet-dogrula.xyz/giris?id=4812
                      </motion.p>
                    )}
                  </AnimatePresence>
                </div>
                <p className="text-xs text-slate-400">KargoNet Müşteri Hizmetleri</p>
              </div>
            </div>

            <div className="mt-6 rounded-xl border border-white/10 bg-panel/70 p-5">
              <p className="font-display text-lg font-semibold text-white">Sen olsan tıklar mısın?</p>
              <div className="mt-3 flex gap-3">
                <button
                  type="button"
                  onClick={() => setChoice('click')}
                  className="flex-1 rounded-lg border border-danger/40 bg-danger/10 px-4 py-2 text-sm font-semibold text-danger transition hover:bg-danger/20 focus-visible:outline-2 focus-visible:outline-danger"
                >
                  Tıkla
                </button>
                <button
                  type="button"
                  onClick={() => setChoice('report')}
                  className="flex-1 rounded-lg border border-safe/40 bg-safe/10 px-4 py-2 text-sm font-semibold text-safe transition hover:bg-safe/20 focus-visible:outline-2 focus-visible:outline-safe"
                >
                  Bildir
                </button>
              </div>
              <AnimatePresence mode="wait">
                {choice && (
                  <motion.p
                    key={choice}
                    initial={reduce ? false : { opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1, x: choice === 'click' && !reduce ? [0, -6, 6, -4, 4, 0] : 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.4 }}
                    role="status"
                    className={`mt-4 rounded-lg px-3 py-2 text-sm ${choice === 'report' ? 'bg-safe/10 text-safe' : 'bg-danger/10 text-danger'}`}
                  >
                    {choice === 'report'
                      ? 'Doğru! Bildirdiğin mail tüm şirkette engellendi. Saldırgan bir kapıyı daha kaybetti.'
                      : 'Tıkladın. Sahte giriş sayfası şifreni istedi; saldırgan artık içeride.'}
                  </motion.p>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
