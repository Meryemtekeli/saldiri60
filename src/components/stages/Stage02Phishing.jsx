import { useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence, useInView, useReducedMotion } from 'framer-motion'
import { useLang } from '../../lib/i18n'
import { sfx } from '../../lib/sound'

const EASE = [0.2, 0.8, 0.2, 1]

// Tehlike işaretleri, görünme sırasına göre
const FLAGS = [
  {
    id: 'domain', critical: true,
    title: { tr: 'Sahte gönderen', en: 'Fake sender' },
    text: { tr: 'Gerçek alan adı değil: "-destek.co" eklenmiş.', en: 'Not the real domain: "-destek.co" was tacked on.' },
  },
  {
    id: 'greeting',
    title: { tr: 'Genel hitap', en: 'Generic greeting' },
    text: { tr: 'Seni adınla tanımıyor; binlerce kişiye aynı mail gitti.', en: 'It does not know your name; thousands got the same mail.' },
  },
  {
    id: 'urgency',
    title: { tr: 'Aciliyet baskısı', en: 'Urgency pressure' },
    text: { tr: '"24 saat" düşünmeden hareket etmen için konuldu.', en: '"24 hours" is there so you act without thinking.' },
  },
  {
    id: 'link', critical: true,
    title: { tr: 'Gizli link', en: 'Hidden link' },
    text: { tr: 'Buton bambaşka bir adrese gidiyor.', en: 'The button goes somewhere completely different.' },
  },
]

// Fosforlu kalem efekti: arka plan soldan sağa boyanır, kritikse kırmızı alt çizgi
function Mark({ active, n, critical, children, reduce }) {
  return (
    <span className="relative">
      <motion.span
        className={`box-decoration-clone bg-no-repeat ${critical && active ? 'underline decoration-danger decoration-[3px] underline-offset-4' : ''}`}
        style={{ backgroundImage: 'linear-gradient(#ffd400, #ffd400)', backgroundPosition: '0 85%' }}
        initial={false}
        animate={{ backgroundSize: active ? '100% 70%' : '0% 70%' }}
        transition={{ duration: reduce ? 0 : 0.55, ease: EASE }}
      >
        {children}
      </motion.span>
      <AnimatePresence>
        {active && (
          <motion.sup
            initial={reduce ? false : { scale: 0 }}
            animate={{ scale: 1 }}
            className="ml-1 inline-grid h-5 w-5 place-items-center bg-ink align-top font-mono text-[10px] font-extrabold not-italic text-hazard"
          >
            {n}
          </motion.sup>
        )}
      </AnimatePresence>
    </span>
  )
}

export default function Stage02Phishing() {
  const { t } = useLang()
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
      sfx.tick()
      if (i >= FLAGS.length) clearInterval(timer)
    }, 1100)
    return () => clearInterval(timer)
  }, [inView, reduce])

  const idx = (id) => FLAGS.findIndex((f) => f.id === id)
  const on = (id) => idx(id) < step
  const markProps = (id) => ({ active: on(id), n: idx(id) + 1, critical: FLAGS[idx(id)].critical, reduce })

  const choose = (c) => {
    setChoice(c)
    if (c === 'report') sfx.correct()
    else sfx.wrong()
  }

  return (
    <section id="oltalama" className="paper relative min-h-svh overflow-x-clip">
      <div className="hazard-thin h-3 w-full" aria-hidden />
      <div className="mx-auto max-w-7xl px-6 py-20 md:px-10 md:py-28">
        <div className="flex items-end gap-4 md:gap-6">
          <span aria-hidden className="display text-[7rem] leading-none text-ink md:text-[11rem]">02</span>
          <p className="kicker pb-3 text-ink md:pb-6">
            <span className="bg-ink px-2 py-1 text-hazard">{t('AŞAMA 02 · 00:15–00:30', 'STAGE 02 · 00:15–00:30')}</span>
          </p>
        </div>

        <div className="mt-6 grid gap-12 md:grid-cols-12 md:gap-8">
          <motion.div
            className="md:col-span-5"
            initial={reduce ? false : { opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.5, ease: EASE }}
          >
            <h2 className="display text-6xl text-ink md:text-8xl">
              {t('Kapı kapalıysa,', 'Door locked?')}{' '}
              <span className="text-danger">{t('birine açtırır.', 'Get someone to open it.')}</span>
            </h2>
            <p className="mt-8 max-w-prose text-lg leading-snug text-ink/75">
              {t(
                "LinkedIn'den bulduğu 48 çalışana aynı e-posta gidiyor. Tek bir kişinin tıklaması yeterli. Maili incele: tehlike işaretleri tek tek yanacak.",
                'The same email goes to all 48 employees found on LinkedIn. One click is all it takes. Study the mail: the red flags will light up one by one.'
              )}
            </p>

            <ol className="mt-10 border-t-2 border-ink">
              {FLAGS.map((f, i) => (
                <motion.li
                  key={f.id}
                  initial={false}
                  animate={{ opacity: i < step ? 1 : 0.3 }}
                  transition={{ duration: reduce ? 0 : 0.35 }}
                  className="flex gap-4 border-b-2 border-ink py-4"
                >
                  <span className={`grid h-9 w-9 shrink-0 place-items-center font-mono text-sm font-extrabold ${i < step ? 'bg-ink text-hazard' : 'border-2 border-ink text-ink'}`}>
                    {i + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="display text-2xl text-ink">{t(f.title)}</p>
                    <p className="mt-1 text-base leading-snug text-ink/70">{t(f.text)}</p>
                  </div>
                </motion.li>
              ))}
            </ol>
          </motion.div>

          <div className="min-w-0 md:col-span-7 md:pl-6 md:pt-16">
            <motion.div
              ref={cardRef}
              className="brut-card-paper relative bg-white"
              initial={reduce ? false : { clipPath: 'inset(0% 0% 100% 0%)' }}
              whileInView={{ clipPath: 'inset(0% 0% 0% 0%)' }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.6, ease: EASE }}
            >
              <span className="stamp absolute -top-5 right-3 z-10 bg-paper text-lg text-danger md:right-6 md:text-2xl">
                {t('ŞÜPHELİ', 'SUSPICIOUS')}
              </span>
              <div className="border-b-2 border-ink px-4 py-4 text-sm md:px-6 md:text-base">
                <p className="break-words">
                  <span className="kicker text-ink/50">{t('Kimden', 'From')}: </span>
                  KargoNet &lt;<Mark {...markProps('domain')}>bildirim@kargonet-destek.co</Mark>&gt;
                </p>
                <p className="mt-2 font-bold">
                  <span className="kicker font-semibold text-ink/50">{t('Konu', 'Subject')}: </span>
                  {t('Paketiniz teslim edilemedi', 'Your package could not be delivered')}
                </p>
              </div>
              <div className="space-y-4 px-4 py-6 text-base leading-relaxed md:px-6">
                <p><Mark {...markProps('greeting')}>{t('Değerli müşterimiz,', 'Dear customer,')}</Mark></p>
                <p>
                  {t('Adres bilgileriniz eksik olduğu için paketiniz depoda bekliyor.', 'Your package is waiting at the depot because your address details are missing.')}{' '}
                  <Mark {...markProps('urgency')}>
                    {t('24 saat içinde adresinizi doğrulamazsanız paket iade edilecektir.', 'If you do not verify your address within 24 hours, the package will be returned.')}
                  </Mark>
                </p>
                <div className="pt-1">
                  <span className="inline-block border-2 border-ink bg-[#ff8a00] px-4 py-2 font-bold text-ink">
                    {t('Adresimi Doğrula', 'Verify my address')}
                  </span>
                  <AnimatePresence>
                    {on('link') && (
                      <motion.p
                        initial={reduce ? false : { opacity: 0, y: -6 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="mt-3 flex max-w-full items-start gap-2 bg-ink px-3 py-2 font-mono text-[11px] text-hazard md:text-xs"
                      >
                        <span className="grid h-5 w-5 shrink-0 place-items-center bg-hazard font-extrabold text-ink">{idx('link') + 1}</span>
                        <span className="break-all underline decoration-danger decoration-2 underline-offset-4">→ http://kargonet-dogrula.xyz/giris?id=4812</span>
                      </motion.p>
                    )}
                  </AnimatePresence>
                </div>
                <p className="text-sm text-ink/50">{t('KargoNet Müşteri Hizmetleri', 'KargoNet Customer Service')}</p>
              </div>
            </motion.div>

            <div className="mt-12 border-2 border-ink bg-ink text-paper">
              <div className="p-5 md:p-6">
                <p className="display text-4xl md:text-5xl">{t('Sen olsan tıklar mısın?', 'Would you click?')}</p>
                <div className="mt-5 grid grid-cols-2 gap-4">
                  <button type="button" onClick={() => choose('click')} className="brut-btn min-h-[52px] !bg-danger text-lg !text-paper">
                    {t('Tıkla', 'Click')}
                  </button>
                  <button type="button" onClick={() => choose('report')} className="brut-btn min-h-[52px] !bg-safe text-lg !text-ink">
                    {t('Bildir', 'Report')}
                  </button>
                </div>
              </div>
              <AnimatePresence mode="wait">
                {choice && (
                  <motion.div
                    key={choice}
                    initial={reduce ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0, x: choice === 'click' && !reduce ? [0, -6, 6, -4, 4, 0] : 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.4, ease: EASE }}
                    role="status"
                  >
                    <div className={`${choice === 'report' ? 'hazard-thin' : 'hazard-red'} h-3`} aria-hidden />
                    <p className={`px-5 py-4 text-base font-bold md:px-6 ${choice === 'report' ? 'bg-safe text-ink' : 'bg-danger text-paper'}`}>
                      {choice === 'report'
                        ? t('Doğru! Bildirdiğin mail tüm şirkette engellendi. Saldırgan bir kapıyı daha kaybetti.', 'Correct! The mail you reported was blocked company-wide. The attacker just lost another door.')
                        : t('Tıkladın. Sahte giriş sayfası şifreni istedi; saldırgan artık içeride.', 'You clicked. The fake login page asked for your password; the attacker is now inside.')}
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="mt-8 flex justify-end">
              <a href="#lab" className="brut-btn-ghost min-h-[48px] text-ink">
                {t('Daha fazlasını dene → Oltalama Laboratuvarı', 'Try more → Phishing Lab')}
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
