import { useEffect, useRef, useState } from 'react'
import { motion, useInView, useReducedMotion } from 'framer-motion'
import { useLang } from '../../lib/i18n'
import { sfx } from '../../lib/sound'

const EASE = [0.22, 1, 0.36, 1]

const FLAGS = [
  { tr: 'Sahte gönderen', en: 'Fake sender', dtr: 'Gerçek alan adı değil: sona "-destek.co" eklenmiş.', den: 'Not the real domain: "-destek.co" was tacked on.' },
  { tr: 'Genel hitap', en: 'Generic greeting', dtr: 'Seni adınla tanımıyor; binlerce kişiye aynı mail gitti.', den: 'It does not know your name; the same mail went to thousands.' },
  { tr: 'Aciliyet baskısı', en: 'Urgency pressure', dtr: '"24 saat" düşünmeden hareket etmen için konuldu.', den: '"24 hours" is there so you act without thinking.' },
  { tr: 'Gizli link', en: 'Hidden link', dtr: 'Buton bambaşka bir adrese gidiyor.', den: 'The button points to a completely different address.' },
]

// İşaretli metin parçası: sırası gelince altına danger çizgi çizilir ve numara rozeti belirir
function Flag({ n, active, reduced, children }) {
  return (
    <span className="relative inline">
      <span className="relative">
        {children}
        <motion.span
          aria-hidden
          className="absolute -bottom-0.5 left-0 h-px w-full origin-left bg-danger"
          initial={{ scaleX: 0 }}
          animate={{ scaleX: active ? 1 : 0 }}
          transition={{ duration: reduced ? 0 : 0.6, ease: EASE }}
        />
      </span>
      <motion.sup
        className="ml-1 inline-flex h-4 w-4 items-center justify-center rounded-full border border-danger font-mono text-[9px] text-danger"
        initial={{ opacity: 0 }}
        animate={{ opacity: active ? 1 : 0 }}
        transition={{ duration: reduced ? 0 : 0.4, delay: reduced ? 0 : 0.3 }}
      >
        {n}
      </motion.sup>
    </span>
  )
}

export default function Stage02Phishing() {
  const { t } = useLang()
  const reduced = useReducedMotion()
  const mailRef = useRef(null)
  const inView = useInView(mailRef, { once: true, amount: 0.45 })
  const [step, setStep] = useState(0)
  const [choice, setChoice] = useState(null)

  // İşaretler 1'den 4'e sırayla yanar
  useEffect(() => {
    if (!inView) return
    if (reduced) { setStep(4); return }
    let i = 0
    const id = setInterval(() => {
      i += 1
      setStep(i)
      sfx.tick()
      if (i >= 4) clearInterval(id)
    }, 900)
    return () => clearInterval(id)
  }, [inView, reduced])

  const pick = (c) => {
    setChoice(c)
    if (c === 'report') sfx.correct(); else sfx.wrong()
  }

  return (
    <section id="oltalama" className="section-alt relative px-6 py-24 md:px-12 md:py-32">
      <div className="mx-auto max-w-6xl">
        {/* Başlık bloğu */}
        <motion.div
          className="max-w-2xl"
          initial={reduced ? false : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 0.8, ease: EASE }}
        >
          <p className="kicker">{t('AŞAMA 02 — OLTALAMA · T+00:15', 'STAGE 02 — PHISHING · T+00:15')}</p>
          <div className="mt-4 h-px w-16 bg-gold/50" />
          <h2 className="display mt-6 text-4xl md:text-6xl">
            {t('Kapı kapalıysa, ', 'If the door is shut, ')}<em>{t('birine açtırır.', 'it gets someone to open it.')}</em>
          </h2>
          <p className="mt-6 text-base leading-relaxed text-paper/80 md:text-lg">
            {t(
              'LinkedIn’den bulduğu 48 çalışana aynı e-posta gidiyor. Tek bir kişinin tıklaması yeterli.',
              'The same email goes to the 48 employees found on LinkedIn. One click is enough.'
            )}
          </p>
        </motion.div>

        <div className="mt-14 grid gap-10 md:grid-cols-12">
          {/* Odak: e-posta okuyucu */}
          <motion.div
            ref={mailRef}
            className="md:col-span-7"
            initial={reduced ? false : { opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.8, ease: EASE }}
          >
            <div className="panel hud">
              <div className="space-y-2 border-b border-line px-5 py-4 text-sm">
                <div className="flex flex-wrap gap-x-3">
                  <span className="kicker w-16 !text-mute">{t('KİMDEN', 'FROM')}</span>
                  <span className="text-paper/90">
                    KargoNet{' '}
                    <Flag n={1} active={step >= 1} reduced={reduced}>
                      <span className="font-mono text-[13px]">&lt;bildirim@kargonet-destek.co&gt;</span>
                    </Flag>
                  </span>
                </div>
                <div className="flex flex-wrap gap-x-3">
                  <span className="kicker w-16 !text-mute">{t('KONU', 'SUBJECT')}</span>
                  <span className="text-paper">{t('Paketiniz teslim edilemedi', 'Your parcel could not be delivered')}</span>
                </div>
              </div>
              <div className="space-y-4 px-5 py-6 text-[15px] leading-relaxed text-paper/85">
                <p>
                  <Flag n={2} active={step >= 2} reduced={reduced}>{t('Değerli müşterimiz,', 'Dear customer,')}</Flag>
                </p>
                <p>
                  {t('Adres bilgileriniz eksik olduğu için paketiniz depoda bekliyor. ', 'Your parcel is waiting at the depot because your address details are incomplete. ')}
                  <Flag n={3} active={step >= 3} reduced={reduced}>
                    {t('24 saat içinde adresinizi doğrulamazsanız paket iade edilecektir.', 'If you do not verify your address within 24 hours, the parcel will be returned.')}
                  </Flag>
                </p>
                <div className="pt-2">
                  <span className="inline-block border border-gold/60 px-4 py-2 font-mono text-xs uppercase tracking-[0.14em] text-gold">
                    {t('Adresimi doğrula', 'Verify my address')}
                  </span>
                  <div className="mt-3 font-mono text-xs text-mute">
                    → <Flag n={4} active={step >= 4} reduced={reduced}><span className="text-paper/80">http://kargonet-dogrula.xyz/giris?id=4812</span></Flag>
                  </div>
                </div>
                <p className="pt-2 text-xs text-mute">KargoNet {t('Müşteri Hizmetleri', 'Customer Service')}</p>
              </div>
            </div>
          </motion.div>

          {/* İşaret listesi + karar */}
          <div className="md:col-span-5">
            <ol>
              {FLAGS.map((f, i) => (
                <motion.li
                  key={i}
                  className="flex gap-4 border-t border-line py-4 last:border-b"
                  animate={{ opacity: step > i ? 1 : 0.35 }}
                  transition={{ duration: reduced ? 0 : 0.4 }}
                >
                  <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-danger font-mono text-[11px] text-danger">
                    {i + 1}
                  </span>
                  <div>
                    <p className="font-mono text-xs uppercase tracking-[0.14em] text-paper">{t(f.tr, f.en)}</p>
                    <p className="mt-1 text-sm leading-relaxed text-paper/70">{t(f.dtr, f.den)}</p>
                  </div>
                </motion.li>
              ))}
            </ol>

            <div className="mt-10">
              <p className="kicker">{t('SEN OLSAN?', 'WHAT WOULD YOU DO?')}</p>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => pick('click')}
                  className="btn-ghost min-h-11 border-danger/60 text-danger hover:bg-bordo hover:text-paper"
                >
                  {t('Tıkla', 'Click')}
                </button>
                <button
                  type="button"
                  onClick={() => pick('report')}
                  className="btn-ghost min-h-11 border-safe/60 text-safe hover:border-safe hover:text-safe"
                >
                  {t('Bildir', 'Report')}
                </button>
              </div>
              {choice && (
                <motion.p
                  key={choice}
                  initial={reduced ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, ease: EASE }}
                  className={`mt-4 text-sm leading-relaxed ${choice === 'report' ? 'text-safe' : 'text-danger'}`}
                  role="status"
                >
                  {choice === 'report'
                    ? t('Doğru. Bildirdiğin mail tüm şirkette engellendi; saldırgan bir kapı daha kaybetti.', 'Correct. The mail you reported was blocked company-wide; the attacker lost another door.')
                    : t('Tıkladın. Sahte sayfa açıldı ve saldırgan içeri girmek için ihtiyacı olanı aldı.', 'You clicked. A fake page opened and the attacker got what it needed to get in.')}
                </motion.p>
              )}
              <a href="#lab" className="mt-8 inline-block font-mono text-xs uppercase tracking-[0.14em] text-gold hover:text-gold-2">
                {t('Daha fazla vaka: Oltalama laboratuvarı →', 'More cases: Phishing lab →')}
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
