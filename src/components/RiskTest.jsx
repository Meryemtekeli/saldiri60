import { useCallback, useEffect, useState } from 'react'
import { AnimatePresence, animate, motion, useReducedMotion } from 'framer-motion'
import { useLang } from '../lib/i18n'
import { sfx } from '../lib/sound'

const EASE = [0.2, 0.8, 0.2, 1]

// Her seçenek 0 / 50 / 100 puan; toplam skor ortalamadır (0–100)
const QUESTIONS = [
  {
    key: 'mfa',
    area: { tr: 'Çok faktörlü doğrulama', en: 'Multi-factor authentication' },
    q: {
      tr: 'Kurumda e-posta ve kritik sistemlerde MFA (çok faktörlü doğrulama) kullanılıyor mu?',
      en: 'Is MFA (multi-factor authentication) used for email and critical systems?',
    },
    options: [
      { t: { tr: 'Hayır, sadece parola', en: 'No, password only' }, p: 0 },
      { t: { tr: 'Bazı hesaplarda', en: 'On some accounts' }, p: 50 },
      { t: { tr: 'Tüm hesaplarda zorunlu', en: 'Required on all accounts' }, p: 100 },
    ],
    tip: {
      tr: 'E-posta ve VPN başta olmak üzere tüm hesaplarda MFA’yı zorunlu yapın. Çalınan parola tek başına yetmez.',
      en: 'Enforce MFA on every account, starting with email and VPN. A stolen password alone is then not enough.',
    },
  },
  {
    key: 'training',
    area: { tr: 'Oltalama eğitimi', en: 'Phishing training' },
    q: {
      tr: 'Çalışanlar ne sıklıkla oltalama farkındalık eğitimi alıyor?',
      en: 'How often do employees receive phishing awareness training?',
    },
    options: [
      { t: { tr: 'Hiç almadı', en: 'Never' }, p: 0 },
      { t: { tr: 'Yılda bir kez', en: 'Once a year' }, p: 50 },
      { t: { tr: 'Düzenli + simülasyon testleri', en: 'Regularly + simulation tests' }, p: 100 },
    ],
    tip: {
      tr: 'Üç ayda bir kısa eğitim ve sahte oltalama simülasyonu yapın. Tıklama oranını ölçüp takip edin.',
      en: 'Run short training and a simulated phishing test every quarter. Measure and track the click rate.',
    },
  },
  {
    key: 'backup',
    area: { tr: 'Yedekleme', en: 'Backups' },
    q: { tr: 'Yedekleriniz nasıl tutuluyor?', en: 'How are your backups kept?' },
    options: [
      { t: { tr: 'Düzenli yedek yok', en: 'No regular backups' }, p: 0 },
      { t: { tr: 'Var ama aynı ağda', en: 'Yes, but on the same network' }, p: 50 },
      { t: { tr: 'Çevrimdışı ve geri dönüşü test edilmiş', en: 'Offline, with tested restores' }, p: 100 },
    ],
    tip: {
      tr: '3-2-1 kuralı: 3 kopya, 2 farklı ortam, 1 tanesi çevrimdışı. Geri yüklemeyi ayda bir deneyin.',
      en: 'The 3-2-1 rule: 3 copies, 2 different media, 1 offline. Test a restore once a month.',
    },
  },
  {
    key: 'updates',
    area: { tr: 'Yazılım güncellemeleri', en: 'Software updates' },
    q: {
      tr: 'İşletim sistemi ve yazılım güncellemeleri ne zaman yapılıyor?',
      en: 'When are operating system and software updates applied?',
    },
    options: [
      { t: { tr: 'Hatırlayınca', en: 'When someone remembers' }, p: 0 },
      { t: { tr: 'Ayda bir toplu', en: 'In a monthly batch' }, p: 50 },
      { t: { tr: 'Otomatik, kritikler hemen', en: 'Automatically, critical ones immediately' }, p: 100 },
    ],
    tip: {
      tr: 'Otomatik güncellemeyi açın. Kritik güvenlik yamaları için 48 saatlik bir hedef belirleyin.',
      en: 'Turn on automatic updates. Set a 48-hour target for critical security patches.',
    },
  },
  {
    key: 'password',
    area: { tr: 'Parola yönetimi', en: 'Password management' },
    q: { tr: 'Çalışanlar parolalarını nasıl yönetiyor?', en: 'How do employees manage their passwords?' },
    options: [
      { t: { tr: 'Aynı parola her yerde', en: 'Same password everywhere' }, p: 0 },
      { t: { tr: 'Tarayıcıya kaydediyor', en: 'Saved in the browser' }, p: 50 },
      { t: { tr: 'Kurumsal parola yöneticisi', en: 'Company password manager' }, p: 100 },
    ],
    tip: {
      tr: 'Kurumsal bir parola yöneticisi kullanın. Her hesaba benzersiz, uzun parola üretilsin.',
      en: 'Use a company password manager so every account gets a unique, long password.',
    },
  },
  {
    key: 'report',
    area: { tr: 'Bildirme kanalı', en: 'Reporting channel' },
    q: {
      tr: 'Şüpheli bir e-posta gelince çalışan ne yapıyor?',
      en: 'What does an employee do with a suspicious email?',
    },
    options: [
      { t: { tr: 'Bilmiyor / siliyor', en: "Doesn't know / deletes it" }, p: 0 },
      { t: { tr: 'BT’ye mesaj atıyor', en: 'Messages IT' }, p: 50 },
      { t: { tr: 'Tek tıkla “Bildir” butonu var', en: 'One-click “Report” button' }, p: 100 },
    ],
    tip: {
      tr: 'E-posta istemcisine tek tıkla “Oltalama bildir” butonu ekleyin. Erken bildirim yayılmayı durdurur.',
      en: 'Add a one-click “Report phishing” button to the email client. Early reports stop the spread.',
    },
  },
]

const LEVELS = {
  critical: { tr: 'Kritik', en: 'Critical', color: '#ff3b30', cls: 'text-danger' },
  medium: { tr: 'Orta', en: 'Medium', color: '#ffd400', cls: 'text-ink' },
  strong: { tr: 'Güçlü', en: 'Strong', color: '#00d26a', cls: 'text-safe' },
}
function levelOf(score) {
  if (score < 40) return LEVELS.critical
  if (score < 70) return LEVELS.medium
  return LEVELS.strong
}

function drawShareCard(score, level, lang) {
  const en = lang === 'en'
  const S = 1080
  const c = document.createElement('canvas')
  c.width = S
  c.height = S
  const ctx = c.getContext('2d')
  const DISPLAY = '"Archivo", "Arial Narrow", sans-serif'
  const MONO = '"JetBrains Mono", monospace'

  ctx.fillStyle = '#0a0a0a'
  ctx.fillRect(0, 0, S, S)

  // Üst ve alt çapraz uyarı şeritleri
  const stripe = (y, h) => {
    ctx.save()
    ctx.beginPath()
    ctx.rect(0, y, S, h)
    ctx.clip()
    ctx.fillStyle = '#ffd400'
    ctx.fillRect(0, y, S, h)
    ctx.fillStyle = '#0a0a0a'
    for (let x = -h; x < S + h; x += 64) {
      ctx.beginPath()
      ctx.moveTo(x, y + h)
      ctx.lineTo(x + 32, y + h)
      ctx.lineTo(x + 32 + h, y)
      ctx.lineTo(x + h, y)
      ctx.closePath()
      ctx.fill()
    }
    ctx.restore()
  }
  stripe(0, 70)
  stripe(S - 70, 70)

  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'left'
  ctx.fillStyle = '#ffd400'
  ctx.font = `800 30px ${MONO}`
  ctx.fillText(en ? 'CYBER RESILIENCE CARD' : 'SİBER DİRENÇ KARTI', 80, 160)

  // Dev dar kalın başlık
  ctx.fillStyle = '#f2efe6'
  ctx.font = `900 160px ${DISPLAY}`
  const word = en ? 'ATTACK' : 'SALDIRI'
  ctx.fillText(word, 72, 330)
  ctx.fillStyle = '#ffd400'
  ctx.fillText('/60', 72 + ctx.measureText(word).width + 8, 330)

  // Skor kutusu
  ctx.strokeStyle = '#f2efe6'
  ctx.lineWidth = 6
  ctx.strokeRect(80, 400, S - 160, 400)
  ctx.fillStyle = '#ffd400'
  ctx.fillRect(96, 416, 24, 24)

  ctx.fillStyle = '#ffd400'
  ctx.font = `900 300px ${DISPLAY}`
  ctx.fillText(String(score), 120, 700)
  ctx.fillStyle = '#f2efe6'
  ctx.font = `800 36px ${MONO}`
  ctx.fillText('/100', 120 + ctx.measureText(String(score)).width + 0, 700)

  // Seviye damgası
  ctx.save()
  ctx.translate(760, 600)
  ctx.rotate(-0.08)
  ctx.strokeStyle = level.color
  ctx.fillStyle = level.color
  ctx.lineWidth = 8
  ctx.font = `900 72px ${DISPLAY}`
  const lbl = (en ? level.en : level.tr).toLocaleUpperCase(en ? 'en-US' : 'tr-TR')
  const lw = ctx.measureText(lbl).width
  ctx.strokeRect(-lw / 2 - 24, -70, lw + 48, 100)
  ctx.textAlign = 'center'
  ctx.fillText(lbl, 0, 8)
  ctx.restore()

  // Alt bilgi
  ctx.textAlign = 'left'
  ctx.fillStyle = 'rgba(242,239,230,0.7)'
  ctx.font = `600 28px ${MONO}`
  ctx.fillText(new Date().toLocaleDateString(en ? 'en-US' : 'tr-TR', { day: 'numeric', month: 'long', year: 'numeric' }), 80, 880)
  ctx.fillText(en ? 'How secure is your organization? Take the test.' : 'Kurumun ne kadar güvende? Testi sen de çöz.', 80, 930)

  const a = document.createElement('a')
  a.href = c.toDataURL('image/png')
  a.download = en ? 'cyber-resilience.png' : 'siber-direnc.png'
  a.click()
}

// Büyük yatay ölçek: bölgeli şerit + ilerleyen ibre + dev skor
function ScoreScale({ score, level, reduce, t }) {
  const [shown, setShown] = useState(reduce ? score : 0)

  useEffect(() => {
    if (reduce) {
      setShown(score)
      return
    }
    const controls = animate(0, score, { duration: 1.4, ease: EASE, onUpdate: (v) => setShown(Math.round(v)) })
    return () => controls.stop()
  }, [score, reduce])

  return (
    <div>
      <div className="flex items-end justify-between gap-4">
        <p className="display text-[6.5rem] leading-none tabular-nums text-ink md:text-[10rem]">
          {shown}
          <span className="font-mono text-2xl font-extrabold tracking-normal text-ink/50 md:text-3xl">/100</span>
        </p>
        <p className={`stamp mb-4 text-2xl md:text-4xl ${level.cls}`} style={level === LEVELS.medium ? { background: '#ffd400' } : undefined}>
          {t(level)}
        </p>
      </div>
      <div className="relative mt-6 pb-8">
        {/* İbre */}
        <motion.div
          aria-hidden="true"
          className="absolute -top-5 z-10 -translate-x-1/2"
          initial={{ left: reduce ? `${score}%` : '0%' }}
          animate={{ left: `${score}%` }}
          transition={{ duration: reduce ? 0 : 1.4, ease: EASE }}
        >
          <div className="h-0 w-0 border-x-[10px] border-t-[14px] border-x-transparent border-t-ink" />
          <div className="mx-auto h-14 w-[3px] bg-ink" />
        </motion.div>
        <div className="grid h-10 grid-cols-[40fr_30fr_30fr] border-2 border-ink" role="img" aria-label={`${score}/100`}>
          <div className="hazard-red border-r-2 border-ink" />
          <div className="border-r-2 border-ink bg-hazard" />
          <div className="bg-safe" />
        </div>
        <div className="mt-2 grid grid-cols-[40fr_30fr_30fr] font-mono text-[11px] font-semibold uppercase tracking-[0.15em] text-ink/70">
          <span>0 · {t(LEVELS.critical)}</span>
          <span>40 · {t(LEVELS.medium)}</span>
          <span>70 · {t(LEVELS.strong)}</span>
        </div>
      </div>
    </div>
  )
}

export default function RiskTest() {
  const { t, lang } = useLang()
  const reduce = useReducedMotion()
  const [step, setStep] = useState(0)
  const [dir, setDir] = useState(1)
  const [answers, setAnswers] = useState([])
  const done = step >= QUESTIONS.length

  const choose = useCallback(
    (idx) => {
      if (done) return
      const opt = QUESTIONS[step].options[idx]
      if (!opt) return
      sfx.click()
      setDir(1)
      setAnswers((a) => {
        const next = [...a]
        next[step] = opt.p
        return next
      })
      setStep((s) => s + 1)
    },
    [step, done]
  )

  const back = () => {
    if (step === 0) return
    sfx.click()
    setDir(-1)
    setStep((s) => s - 1)
  }

  const restart = () => {
    sfx.click()
    setDir(-1)
    setAnswers([])
    setStep(0)
  }

  // Klavye: 1/2/3 ile seçim
  useEffect(() => {
    const onKey = (e) => {
      if (done) return
      const tag = e.target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return
      if (['1', '2', '3'].includes(e.key)) {
        const section = document.getElementById('test')
        if (!section) return
        const rect = section.getBoundingClientRect()
        // Sadece bölüm ekrandayken tepki ver
        if (rect.top < window.innerHeight * 0.6 && rect.bottom > window.innerHeight * 0.4) {
          choose(Number(e.key) - 1)
        }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [choose, done])

  const score = done ? Math.round(answers.reduce((s, p) => s + p, 0) / QUESTIONS.length) : 0
  const level = levelOf(score)
  const weakest = done
    ? QUESTIONS.map((q, i) => ({ ...q, p: answers[i] }))
        .filter((q) => q.p < 100)
        .sort((a, b) => a.p - b.p)
        .slice(0, 2)
    : []

  // Sonuç ekranı açılınca sonuca göre ses
  useEffect(() => {
    if (!done) return
    if (score >= 70) sfx.success()
    else if (score < 40) sfx.alarm()
    else sfx.correct()
  }, [done, score])

  const variants = {
    enter: (d) => ({ opacity: 0, x: reduce ? 0 : d * 60 }),
    center: { opacity: 1, x: 0 },
    exit: (d) => ({ opacity: 0, x: reduce ? 0 : d * -60 }),
  }

  const current = Math.min(step, QUESTIONS.length)

  return (
    <section id="test" className="paper relative">
      <div className="hazard-thin h-3 w-full" aria-hidden="true" />
      <div className="mx-auto max-w-7xl px-6 py-20 md:px-10 md:py-28">
        <div className="grid gap-8 md:grid-cols-12 md:items-end">
          <div className="md:col-span-8">
            <div className="flex items-end gap-5">
              <span aria-hidden="true" className="display text-[7rem] leading-none text-ink md:text-[11rem]">06</span>
              <p className="kicker mb-4 text-ink/70">{t('Test · 6 soru · 1 dakika', 'Test · 6 questions · 1 minute')}</p>
            </div>
            <h2 className="display mt-2 text-5xl text-ink sm:text-6xl md:text-8xl">
              {t('Kurumun ne kadar', 'How secure is')}
              <br />
              <span className="bg-ink px-2 text-hazard">{t('güvende?', 'your org?')}</span>
            </h2>
          </div>
          <p className="max-w-prose text-lg leading-snug text-ink/70 md:col-span-4">
            {t(
              'Az önce izlediğin saldırı senin kurumunda olsaydı ne olurdu? Dürüst cevapla, skorunu ve önceliklerini gör.',
              'What if the attack you just watched hit your organization? Answer honestly to see your score and priorities.'
            )}
          </p>
        </div>

        <div className="brut-card-paper mx-auto mt-12 max-w-4xl p-5 md:p-10">
          {/* İlerleme: 6 kare */}
          <div className="mb-8 flex items-center gap-4">
            <div className="flex flex-1 gap-1.5" aria-hidden="true">
              {QUESTIONS.map((q, i) => (
                <span
                  key={q.key}
                  className={`h-4 flex-1 border-2 border-ink transition-colors ${
                    i < current ? 'bg-ink' : i === current && !done ? 'bg-hazard' : 'bg-transparent'
                  }`}
                />
              ))}
            </div>
            <span className="font-mono text-sm font-extrabold tabular-nums text-ink">
              {String(Math.min(step + (done ? 0 : 1), QUESTIONS.length)).padStart(2, '0')}/{String(QUESTIONS.length).padStart(2, '0')}
            </span>
          </div>

          <div className="relative min-h-[360px] overflow-hidden">
            <AnimatePresence mode="wait" custom={dir} initial={false}>
              {!done ? (
                <motion.div
                  key={step}
                  custom={dir}
                  variants={variants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: reduce ? 0 : 0.35, ease: EASE }}
                >
                  <p className="kicker text-ink/60">{t(QUESTIONS[step].area)}</p>
                  <h3 className="mt-3 text-2xl font-extrabold leading-tight text-ink md:text-3xl">{t(QUESTIONS[step].q)}</h3>
                  <div className="mt-7 grid gap-3">
                    {QUESTIONS[step].options.map((o, i) => (
                      <button
                        key={o.t.tr}
                        type="button"
                        onClick={() => choose(i)}
                        className={`group flex min-h-14 w-full items-stretch border-2 border-ink text-left transition-colors hover:bg-ink hover:text-paper focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-hazard ${
                          answers[step] === o.p ? 'bg-ink text-paper' : 'bg-transparent text-ink'
                        }`}
                      >
                        <span className="grid w-14 shrink-0 place-items-center border-r-2 border-ink bg-hazard font-mono text-2xl font-extrabold text-ink">
                          {i + 1}
                        </span>
                        <span className="flex items-center px-4 py-3 text-lg font-semibold">{t(o.t)}</span>
                      </button>
                    ))}
                  </div>
                  <div className="mt-6 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={back}
                      disabled={step === 0}
                      className="min-h-11 font-mono text-sm font-semibold uppercase tracking-[0.15em] text-ink/70 hover:text-ink disabled:opacity-30"
                    >
                      ← {t('Geri', 'Back')}
                    </button>
                    <span className="hidden font-mono text-xs uppercase tracking-[0.15em] text-ink/50 sm:inline">
                      {t('Klavye', 'Keyboard')}: 1 · 2 · 3
                    </span>
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="result"
                  custom={dir}
                  variants={variants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: reduce ? 0 : 0.4, ease: EASE }}
                >
                  <p className="kicker text-ink/60">{t('Siber direnç skorun', 'Your cyber resilience score')}</p>
                  <ScoreScale score={score} level={level} reduce={reduce} t={t} />

                  {weakest.length > 0 ? (
                    <div className="mt-6 grid gap-5 md:grid-cols-2">
                      {weakest.map((w, i) => (
                        <motion.div
                          key={w.key}
                          initial={reduce ? { opacity: 0 } : { opacity: 0, clipPath: 'inset(0% 100% 0% 0%)' }}
                          animate={reduce ? { opacity: 1 } : { opacity: 1, clipPath: 'inset(0% 0% 0% 0%)' }}
                          transition={{ delay: reduce ? 0 : 0.9 + i * 0.15, duration: 0.5, ease: EASE }}
                          className="flex border-2 border-ink bg-paper"
                        >
                          <span className="display grid w-16 shrink-0 place-items-center border-r-2 border-ink bg-ink text-5xl text-hazard">
                            {i + 1}
                          </span>
                          <div className="p-4">
                            <p className="kicker text-danger">{t('Öncelik', 'Priority')} {i + 1}</p>
                            <h4 className="mt-1 text-xl font-extrabold text-ink">{t(w.area)}</h4>
                            <p className="mt-2 leading-snug text-ink/70">{t(w.tip)}</p>
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-6 text-lg font-semibold text-ink">
                      {t(
                        'Tüm alanlarda güçlüsün. Bu seviyeyi korumak için düzenli test etmeyi unutma.',
                        "You're strong in every area. Keep testing regularly to stay there."
                      )}
                    </p>
                  )}

                  <div className="mt-8 flex flex-wrap gap-4">
                    <button
                      type="button"
                      onClick={() => { sfx.click(); drawShareCard(score, level, lang) }}
                      className="brut-btn min-h-11 text-lg !shadow-[5px_5px_0_#0a0a0a]"
                    >
                      ↓ {t('Kartı indir', 'Download card')}
                    </button>
                    <button type="button" onClick={restart} className="brut-btn-ghost min-h-11 text-lg text-ink hover:!bg-ink hover:!text-paper">
                      ↻ {t('Tekrar başla', 'Start over')}
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  )
}
