import { motion, useReducedMotion } from 'framer-motion'
import { useLang } from '../../lib/i18n'
import { PhishingDeck } from './PhishingLab'

const EASE = [0.22, 1, 0.36, 1]

// Aşama 02: hikâyedeki KargoNet maili destenin ilk kartı; ardından 8 vaka daha.
export default function Stage02Phishing() {
  const { t } = useLang()
  const reduced = useReducedMotion()

  return (
    <section id="oltalama" className="section-alt relative overflow-x-clip px-6 py-24 md:px-12 md:py-32">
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
              'LinkedIn’den bulduğu 48 çalışana aynı e-posta gidiyor. Tek bir kişinin tıklaması yeterli. Desteki 9 mesajı incele: hangisi gerçek, hangisi tuzak?',
              'The same email goes to the 48 employees found on LinkedIn. One click is enough. Inspect the 9 messages in the deck: which are real, which are traps?'
            )}
          </p>
        </motion.div>

        <PhishingDeck />
      </div>
    </section>
  )
}
