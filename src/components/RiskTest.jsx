import { useCallback, useEffect, useState } from 'react'
import { AnimatePresence, animate, motion, useReducedMotion } from 'framer-motion'
import { useLang } from '../lib/i18n'
import { sfx } from '../lib/sound'

const EASE = [0.22, 1, 0.36, 1]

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
  critical: { tr: 'Kritik', en: 'Critical', color: '#c8143f', cls: 'text-danger' },
  medium: { tr: 'Orta', en: 'Moderate', color: '#d4af37', cls: 'text-gold' },
  strong: { tr: 'Güçlü', en: 'Strong', color: '#2ed39a', cls: 'text-safe' },
}
function levelOf(score) {
  if (score < 40) return LEVELS.critical
  if (score < 70) return LEVELS.medium
  return LEVELS.strong
}

// Paylaşım kartı: lacivert zemin, ince altın çerçeve ve köşe braketleri, serif skor
function drawShareCard(score, level, lang) {
  const en = lang === 'en'
  const S = 1080
  const c = document.createElement('canvas')
  c.width = S
  c.height = S
  const ctx = c.getContext('2d')
  const SERIF = '"Fraunces", Georgia, "Times New Roman", serif'
  const MONO = '"IBM Plex Mono", ui-monospace, monospace'
  const GOLD = '#d4af37'
  const GOLD2 = '#ffd966'
  const PAPER = '#ece6d8'

  ctx.fillStyle = '#070d1f'
  ctx.fillRect(0, 0, S, S)
  // Hafif mor ve bordo ışık
  const g1 = ctx.createRadialGradient(S * 0.85, 0, 0, S * 0.85, 0, S * 0.8)
  g1.addColorStop(0, 'rgba(123, 79, 214,0.22)')
  g1.addColorStop(1, 'rgba(123, 79, 214,0)')
  ctx.fillStyle = g1
  ctx.fillRect(0, 0, S, S)
  const g2 = ctx.createRadialGradient(0, S, 0, 0, S, S * 0.7)
  g2.addColorStop(0, 'rgba(128, 0, 32,0.22)')
  g2.addColorStop(1, 'rgba(128, 0, 32,0)')
  ctx.fillStyle = g2
  ctx.fillRect(0, 0, S, S)

  // Hafif ızgara
  ctx.strokeStyle = 'rgba(212, 175, 55,0.05)'
  ctx.lineWidth = 1
  ctx.beginPath()
  for (let x = 0; x <= S; x += 54) { ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, S) }
  for (let y = 0; y <= S; y += 54) { ctx.moveTo(0, y + 0.5); ctx.lineTo(S, y + 0.5) }
  ctx.stroke()

  // İnce altın çerçeve + köşe braketleri
  const m = 60
  ctx.strokeStyle = 'rgba(212, 175, 55,0.45)'
  ctx.lineWidth = 1.5
  ctx.strokeRect(m, m, S - 2 * m, S - 2 * m)
  ctx.strokeStyle = GOLD
  ctx.lineWidth = 3
  const b = 44
  const corners = [[m, m, 1, 1], [S - m, m, -1, 1], [m, S - m, 1, -1], [S - m, S - m, -1, -1]]
  for (const [x, y, dx, dy] of corners) {
    ctx.beginPath()
    ctx.moveTo(x, y + dy * b); ctx.lineTo(x, y); ctx.lineTo(x + dx * b, y)
    ctx.stroke()
  }

  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'left'
  ctx.fillStyle = GOLD
  ctx.font = `500 24px ${MONO}`
  ctx.fillText(en ? 'CYBER RESILIENCE ASSESSMENT' : 'SİBER DİRENÇ DEĞERLENDİRMESİ', 120, 170)
  ctx.fillStyle = 'rgba(212, 175, 55,0.5)'
  ctx.fillRect(120, 200, 80, 1.5)

  // Skor
  ctx.fillStyle = GOLD2
  ctx.font = `400 340px ${SERIF}`
  ctx.fillText(String(score), 110, 590)
  const sw = ctx.measureText(String(score)).width
  ctx.fillStyle = 'rgba(236,230,216,0.55)'
  ctx.font = `400 64px ${SERIF}`
  ctx.fillText('/100', 120 + sw, 590)

  // Ölçek
  const sx = 120
  const sy = 670
  const sl = S - 240
  const grad = ctx.createLinearGradient(sx, 0, sx + sl, 0)
  grad.addColorStop(0, '#800020')
  grad.addColorStop(0.5, GOLD)
  grad.addColorStop(1, '#2ed39a')
  ctx.fillStyle = grad
  ctx.fillRect(sx, sy, sl, 6)
  const px = sx + (sl * score) / 100
  ctx.fillStyle = PAPER
  ctx.fillRect(px - 1.5, sy - 18, 3, 42)

  // Seviye
  ctx.fillStyle = level.color
  ctx.font = `600 30px ${MONO}`
  const lbl = (en ? level.en : level.tr).toLocaleUpperCase(en ? 'en-US' : 'tr-TR')
  ctx.fillText(`● ${en ? 'LEVEL' : 'SEVİYE'} · ${lbl}`, 120, 770)

  // Alt bilgi
  ctx.fillStyle = PAPER
  ctx.font = `400 54px ${SERIF}`
  ctx.fillText(en ? 'Attack/60' : 'Saldırı/60', 120, 900)
  ctx.fillStyle = 'rgba(236,230,216,0.6)'
  ctx.font = `400 22px ${MONO}`
  ctx.textAlign = 'right'
  ctx.fillText(new Date().toLocaleDateString(en ? 'en-US' : 'tr-TR', { day: 'numeric', month: 'long', year: 'numeric' }), S - 120, 900)
  ctx.textAlign = 'left'
  ctx.fillText(en ? 'How ready is your organization? Take the test.' : 'Kurumun ne kadar hazır? Testi sen de çöz.', 120, 950)

  const a = document.createElement('a')
  a.href = c.toDataURL('image/png')
  a.download = en ? 'cyber-resilience.png' : 'siber-direnc.png'
  a.click()
}

// Sonuç: serif dev skor, ince gradyan ölçek ve üzerinde ince ibre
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
      <div className="flex flex-wrap items-end justify-between gap-4">
        <p className="display text-8xl leading-none tabular-nums text-gold-2 md:text-9xl">
          {shown}
          <span className="ml-2 text-3xl text-paper/50 md:text-4xl">/100</span>
        </p>
        <p className={`kicker mb-3 !text-[12px] ${level.cls}`}>
          ● {t('Seviye', 'Level')} · {t(level)}
        </p>
      </div>
      <div className="relative mt-10 pb-2">
        <motion.div
          aria-hidden="true"
          className="absolute -top-3 z-10 -translate-x-1/2"
          initial={{ left: reduce ? `${score}%` : '0%' }}
          animate={{ left: `${score}%` }}
          transition={{ duration: reduce ? 0 : 1.4, ease: EASE }}
        >
          <div className="mx-auto h-7 w-px bg-paper" />
        </motion.div>
        <div
          className="h-1 w-full bg-gradient-to-r from-bordo via-gold to-safe"
          role="img"
          aria-label={`${score}/100`}
        />
        <div className="mt-3 grid grid-cols-[40fr_30fr_30fr] font-mono text-[10px] uppercase tracking-[0.18em] text-mute">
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

  // Klavye: 1/2/3 ile seçim (yalnızca bölüm ekrandayken)
  useEffect(() => {
    const onKey = (e) => {
      if (done) return
      const tag = e.target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return
      if (['1', '2', '3'].includes(e.key)) {
        const section = document.getElementById('test')
        if (!section) return
        const rect = section.getBoundingClientRect()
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

  useEffect(() => {
    if (!done) return
    if (score >= 70) sfx.success()
    else if (score < 40) sfx.alarm()
    else sfx.correct()
  }, [done, score])

  const variants = {
    enter: (d) => ({ opacity: 0, x: reduce ? 0 : d * 24 }),
    center: { opacity: 1, x: 0 },
    exit: (d) => ({ opacity: 0, x: reduce ? 0 : d * -24 }),
  }

  const current = Math.min(step, QUESTIONS.length)

  return (
    <section id="test" className="section-alt relative">
      <div className="mx-auto max-w-6xl px-6 py-24 md:px-12 md:py-32">
        <div className="grid gap-8 md:grid-cols-12 md:items-end">
          <div className="md:col-span-7">
            <p className="kicker">{t('Değerlendirme 06', 'Assessment 06')}</p>
            <div className="mt-4 h-px w-16 bg-gold/50" aria-hidden="true" />
            <h2 className="display mt-6 text-4xl text-paper md:text-6xl">
              {lang === 'en' ? <>How <em>ready</em> is your organization?</> : <>Kurumun ne kadar <em>hazır?</em></>}
            </h2>
          </div>
          <p className="max-w-xl text-base leading-relaxed text-paper/80 md:col-span-5 md:text-lg">
            {t(
              'Az önce izlediğin saldırı senin kurumunda olsaydı? Altı soruyu dürüstçe yanıtla; skorunu ve ilk iki önceliğini gör.',
              'What if the attack you just watched hit your organization? Answer six questions honestly to see your score and top two priorities.'
            )}
          </p>
        </div>

        <div className="panel hud mx-auto mt-14 max-w-3xl p-6 md:p-10">
          {/* İlerleme: 6 ince segment */}
          <div className="mb-10 flex items-center gap-5">
            <div className="flex flex-1 gap-1.5" aria-hidden="true">
              {QUESTIONS.map((q, i) => (
                <span
                  key={q.key}
                  className={`h-[3px] flex-1 transition-colors duration-500 ${
                    i < current ? 'bg-gold' : i === current && !done ? 'bg-gold-2/60' : 'bg-line'
                  }`}
                />
              ))}
            </div>
            <span className="font-mono text-xs tabular-nums tracking-[0.18em] text-mute">
              {String(Math.min(step + (done ? 0 : 1), QUESTIONS.length)).padStart(2, '0')} / {String(QUESTIONS.length).padStart(2, '0')}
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
                  transition={{ duration: reduce ? 0 : 0.45, ease: EASE }}
                >
                  <p className="kicker">{t(QUESTIONS[step].area)}</p>
                  <h3 className="display mt-4 text-2xl leading-snug text-paper md:text-3xl">{t(QUESTIONS[step].q)}</h3>
                  <div className="mt-8 grid gap-3">
                    {QUESTIONS[step].options.map((o, i) => (
                      <button
                        key={o.t.tr}
                        type="button"
                        onClick={() => choose(i)}
                        className={`group flex min-h-14 w-full items-center gap-5 border px-5 py-3 text-left transition-colors duration-200 hover:border-gold focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-4 focus-visible:outline-gold-2 ${
                          answers[step] === o.p ? 'border-gold bg-gold/10' : 'border-line bg-transparent'
                        }`}
                      >
                        <span className="font-mono text-xs tracking-[0.18em] text-gold">{String(i + 1).padStart(2, '0')}</span>
                        <span className="text-base text-paper/90 group-hover:text-paper md:text-lg">{t(o.t)}</span>
                      </button>
                    ))}
                  </div>
                  <div className="mt-7 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={back}
                      disabled={step === 0}
                      className="min-h-11 font-mono text-xs uppercase tracking-[0.18em] text-mute transition-colors hover:text-paper disabled:opacity-30"
                    >
                      ← {t('Geri', 'Back')}
                    </button>
                    <span className="hidden font-mono text-[11px] uppercase tracking-[0.18em] text-mute sm:inline">
                      {t('Klavye', 'Keyboard')} · 1 2 3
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
                  transition={{ duration: reduce ? 0 : 0.5, ease: EASE }}
                >
                  <p className="kicker">{t('Siber direnç skorun', 'Your cyber resilience score')}</p>
                  <div className="mt-6">
                    <ScoreScale score={score} level={level} reduce={reduce} t={t} />
                  </div>

                  {weakest.length > 0 ? (
                    <ol className="mt-10 border-t border-line">
                      {weakest.map((w, i) => (
                        <motion.li
                          key={w.key}
                          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 12 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: reduce ? 0 : 1 + i * 0.15, duration: 0.6, ease: EASE }}
                          className="grid grid-cols-[auto_1fr] gap-5 border-b border-line py-5"
                        >
                          <span className="font-mono text-xs tracking-[0.18em] text-gold">{String(i + 1).padStart(2, '0')}</span>
                          <div>
                            <p className="text-lg text-paper">{t(w.area)}</p>
                            <p className="mt-1 leading-relaxed text-paper/70">{t(w.tip)}</p>
                          </div>
                        </motion.li>
                      ))}
                    </ol>
                  ) : (
                    <p className="mt-10 border-t border-line pt-6 text-lg text-paper/85">
                      {t(
                        'Tüm alanlarda güçlüsün. Bu seviyeyi korumak için düzenli test etmeyi unutma.',
                        "You're strong in every area. Keep testing regularly to stay there."
                      )}
                    </p>
                  )}

                  <div className="mt-9 flex flex-wrap gap-4">
                    <button
                      type="button"
                      onClick={() => { sfx.click(); drawShareCard(score, level, lang) }}
                      className="btn min-h-11"
                    >
                      ↓ {t('Kartı indir', 'Download card')}
                    </button>
                    <button type="button" onClick={restart} className="btn-ghost min-h-11">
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
