import { useCallback, useEffect, useState } from 'react'
import { AnimatePresence, animate, motion, useReducedMotion } from 'framer-motion'

// Her seçenek 0 / 50 / 100 puan; toplam skor ortalamadır (0–100)
const QUESTIONS = [
  {
    key: 'mfa',
    area: 'Çok faktörlü doğrulama',
    q: 'Kurumda e-posta ve kritik sistemlerde MFA (çok faktörlü doğrulama) kullanılıyor mu?',
    options: [
      { t: 'Hayır, sadece parola', p: 0 },
      { t: 'Bazı hesaplarda', p: 50 },
      { t: 'Tüm hesaplarda zorunlu', p: 100 },
    ],
    tip: 'E-posta ve VPN başta olmak üzere tüm hesaplarda MFA’yı zorunlu yapın. Çalınan parola tek başına yetmez.',
  },
  {
    key: 'training',
    area: 'Oltalama eğitimi',
    q: 'Çalışanlar ne sıklıkla oltalama farkındalık eğitimi alıyor?',
    options: [
      { t: 'Hiç almadı', p: 0 },
      { t: 'Yılda bir kez', p: 50 },
      { t: 'Düzenli + simülasyon testleri', p: 100 },
    ],
    tip: 'Üç ayda bir kısa eğitim ve sahte oltalama simülasyonu yapın. Tıklama oranını ölçüp takip edin.',
  },
  {
    key: 'backup',
    area: 'Yedekleme',
    q: 'Yedekleriniz nasıl tutuluyor?',
    options: [
      { t: 'Düzenli yedek yok', p: 0 },
      { t: 'Var ama aynı ağda', p: 50 },
      { t: 'Çevrimdışı ve geri dönüşü test edilmiş', p: 100 },
    ],
    tip: '3-2-1 kuralı: 3 kopya, 2 farklı ortam, 1 tanesi çevrimdışı. Geri yüklemeyi ayda bir deneyin.',
  },
  {
    key: 'updates',
    area: 'Yazılım güncellemeleri',
    q: 'İşletim sistemi ve yazılım güncellemeleri ne zaman yapılıyor?',
    options: [
      { t: 'Hatırlayınca', p: 0 },
      { t: 'Ayda bir toplu', p: 50 },
      { t: 'Otomatik, kritikler hemen', p: 100 },
    ],
    tip: 'Otomatik güncellemeyi açın. Kritik güvenlik yamaları için 48 saatlik bir hedef belirleyin.',
  },
  {
    key: 'password',
    area: 'Parola yönetimi',
    q: 'Çalışanlar parolalarını nasıl yönetiyor?',
    options: [
      { t: 'Aynı parola her yerde', p: 0 },
      { t: 'Tarayıcıya kaydediyor', p: 50 },
      { t: 'Kurumsal parola yöneticisi', p: 100 },
    ],
    tip: 'Kurumsal bir parola yöneticisi kullanın. Her hesaba benzersiz, uzun parola üretilsin.',
  },
  {
    key: 'report',
    area: 'Bildirme kanalı',
    q: 'Şüpheli bir e-posta gelince çalışan ne yapıyor?',
    options: [
      { t: 'Bilmiyor / siliyor', p: 0 },
      { t: 'BT’ye mesaj atıyor', p: 50 },
      { t: 'Tek tıkla “Bildir” butonu var', p: 100 },
    ],
    tip: 'E-posta istemcisine tek tıkla “Oltalama bildir” butonu ekleyin. Erken bildirim yayılmayı durdurur.',
  },
]

function levelOf(score) {
  if (score < 40) return { label: 'Kritik', color: '#ff4d6d' }
  if (score < 70) return { label: 'Orta', color: '#f59e0b' }
  return { label: 'Güçlü', color: '#3ef0b0' }
}

function drawShareCard(score, level) {
  const S = 1080
  const c = document.createElement('canvas')
  c.width = S
  c.height = S
  const ctx = c.getContext('2d')

  // Arka plan + mor parıltı
  ctx.fillStyle = '#05060f'
  ctx.fillRect(0, 0, S, S)
  const glow = ctx.createRadialGradient(S * 0.75, S * 0.2, 0, S * 0.75, S * 0.2, S * 0.8)
  glow.addColorStop(0, 'rgba(139,92,246,0.55)')
  glow.addColorStop(1, 'rgba(5,6,15,0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, S, S)

  // Nokta ızgarası
  ctx.fillStyle = 'rgba(167,139,250,0.12)'
  for (let x = 40; x < S; x += 40) for (let y = 40; y < S; y += 40) ctx.fillRect(x, y, 2, 2)

  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = '#ff4d6d'
  ctx.font = '600 28px "JetBrains Mono", monospace'
  ctx.fillText('● SİBER DİRENÇ KARTI', 80, 130)

  const title = ctx.createLinearGradient(80, 0, 700, 0)
  title.addColorStop(0, '#ffffff')
  title.addColorStop(1, '#c4b5fd')
  ctx.fillStyle = title
  ctx.font = '700 72px "Space Grotesk", sans-serif'
  ctx.fillText('Bir Saldırının', 80, 230)
  const accent = ctx.createLinearGradient(80, 0, 600, 0)
  accent.addColorStop(0, '#8b5cf6')
  accent.addColorStop(1, '#ff4d6d')
  ctx.fillStyle = accent
  ctx.fillText('60 Saniyesi', 80, 310)

  // Skor halkası
  const cx = S / 2
  const cy = 640
  const r = 190
  ctx.lineWidth = 26
  ctx.strokeStyle = 'rgba(255,255,255,0.08)'
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.stroke()
  ctx.strokeStyle = level.color
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * score) / 100)
  ctx.stroke()

  ctx.textAlign = 'center'
  ctx.fillStyle = '#ffffff'
  ctx.font = '700 150px "Space Grotesk", sans-serif'
  ctx.fillText(String(score), cx, cy + 45)
  ctx.fillStyle = level.color
  ctx.font = '600 40px "JetBrains Mono", monospace'
  ctx.fillText(level.label.toLocaleUpperCase('tr-TR'), cx, cy + 110)

  ctx.fillStyle = 'rgba(203,213,225,0.7)'
  ctx.font = '400 26px "JetBrains Mono", monospace'
  ctx.fillText(new Date().toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' }), cx, 960)
  ctx.fillText('Kurumun ne kadar güvende? · Testi sen de çöz', cx, 1005)

  const a = document.createElement('a')
  a.href = c.toDataURL('image/png')
  a.download = 'siber-direnc.png'
  a.click()
}

function ScoreRing({ score, color, reduce }) {
  const R = 80
  const C = 2 * Math.PI * R
  const [shown, setShown] = useState(reduce ? score : 0)

  useEffect(() => {
    if (reduce) {
      setShown(score)
      return
    }
    const controls = animate(0, score, { duration: 1.4, ease: 'easeOut', onUpdate: (v) => setShown(Math.round(v)) })
    return () => controls.stop()
  }, [score, reduce])

  return (
    <div className="relative mx-auto h-52 w-52">
      <svg viewBox="0 0 200 200" className="h-full w-full -rotate-90">
        <circle cx="100" cy="100" r={R} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="14" />
        <motion.circle
          cx="100"
          cy="100"
          r={R}
          fill="none"
          stroke={color}
          strokeWidth="14"
          strokeLinecap="round"
          strokeDasharray={C}
          initial={{ strokeDashoffset: reduce ? C - (C * score) / 100 : C }}
          animate={{ strokeDashoffset: C - (C * score) / 100 }}
          transition={{ duration: reduce ? 0 : 1.4, ease: 'easeOut' }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">
        <span className="font-display text-6xl font-bold tabular-nums text-white">{shown}</span>
      </div>
    </div>
  )
}

export default function RiskTest() {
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
    setDir(-1)
    setStep((s) => s - 1)
  }

  const restart = () => {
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

  const variants = {
    enter: (d) => ({ opacity: 0, x: reduce ? 0 : d * 60 }),
    center: { opacity: 1, x: 0 },
    exit: (d) => ({ opacity: 0, x: reduce ? 0 : d * -60 }),
  }

  const progress = Math.min(step, QUESTIONS.length) / QUESTIONS.length

  return (
    <section id="test" className="relative px-6 py-24">
      <div className="mx-auto max-w-3xl">
        <p className="font-mono text-xs tracking-[0.2em] text-slate-500">06 — KURUMUN NE KADAR GÜVENDE?</p>
        <h2 className="mt-3 font-display text-4xl font-bold text-white md:text-5xl">Siber direncini ölç</h2>
        <p className="mt-3 max-w-xl text-slate-400">
          Az önce izlediğin saldırı senin kurumunda olsaydı ne olurdu? 6 soru, 1 dakika.
        </p>

        <div className="mt-8 rounded-2xl border border-white/10 bg-panel p-6 md:p-8">
          {/* İlerleme */}
          <div className="mb-6 flex items-center gap-4">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
              <motion.div
                className="h-full rounded-full bg-gradient-to-r from-violet to-danger"
                animate={{ width: `${progress * 100}%` }}
                transition={{ duration: reduce ? 0 : 0.4 }}
              />
            </div>
            <span className="font-mono text-xs tabular-nums text-slate-400">
              {Math.min(step + (done ? 0 : 1), QUESTIONS.length)}/{QUESTIONS.length}
            </span>
          </div>

          <div className="relative min-h-[320px] overflow-hidden">
            <AnimatePresence mode="wait" custom={dir} initial={false}>
              {!done ? (
                <motion.div
                  key={step}
                  custom={dir}
                  variants={variants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: reduce ? 0 : 0.3, ease: 'easeOut' }}
                >
                  <p className="font-mono text-xs tracking-[0.15em] text-violet">
                    {QUESTIONS[step].area.toLocaleUpperCase('tr-TR')}
                  </p>
                  <h3 className="mt-2 font-display text-xl font-semibold text-white md:text-2xl">{QUESTIONS[step].q}</h3>
                  <div className="mt-6 grid gap-3">
                    {QUESTIONS[step].options.map((o, i) => (
                      <button
                        key={o.t}
                        type="button"
                        onClick={() => choose(i)}
                        className={`group flex items-center gap-4 rounded-xl border px-4 py-3 text-left transition-colors hover:border-violet/60 hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-violet ${
                          answers[step] === o.p ? 'border-violet/60 bg-white/5' : 'border-white/10'
                        }`}
                      >
                        <kbd className="grid h-7 w-7 shrink-0 place-items-center rounded-md border border-white/15 font-mono text-xs text-slate-400 group-hover:text-white">
                          {i + 1}
                        </kbd>
                        <span className="text-slate-200">{o.t}</span>
                      </button>
                    ))}
                  </div>
                  <div className="mt-5 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={back}
                      disabled={step === 0}
                      className="font-mono text-xs text-slate-500 hover:text-slate-300 disabled:opacity-30"
                    >
                      ← Geri
                    </button>
                    <span className="hidden font-mono text-[11px] text-slate-600 sm:inline">Klavye: 1 · 2 · 3</span>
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
                  transition={{ duration: reduce ? 0 : 0.35 }}
                  className="text-center"
                >
                  <ScoreRing score={score} color={level.color} reduce={reduce} />
                  <p className="mt-4 font-mono text-sm tracking-[0.2em]" style={{ color: level.color }}>
                    SEVİYE: {level.label.toLocaleUpperCase('tr-TR')}
                  </p>

                  {weakest.length > 0 ? (
                    <div className="mt-8 grid gap-4 text-left md:grid-cols-2">
                      {weakest.map((w, i) => (
                        <motion.div
                          key={w.key}
                          initial={{ opacity: 0, y: reduce ? 0 : 16 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: reduce ? 0 : 0.8 + i * 0.15 }}
                          className="rounded-2xl border border-white/10 bg-ink/60 p-5"
                        >
                          <p className="font-mono text-[11px] tracking-[0.15em] text-danger">ÖNCELİK {i + 1}</p>
                          <h4 className="mt-1 font-display text-lg font-semibold text-white">{w.area}</h4>
                          <p className="mt-2 text-sm text-slate-400">{w.tip}</p>
                        </motion.div>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-6 text-slate-300">Tüm alanlarda güçlüsün. Bu seviyeyi korumak için düzenli test etmeyi unutma.</p>
                  )}

                  <div className="mt-8 flex flex-wrap justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => drawShareCard(score, level)}
                      className="rounded-full bg-gradient-to-r from-violet to-danger px-6 py-3 font-display font-semibold text-white transition-transform hover:scale-[1.03]"
                    >
                      Kartı indir
                    </button>
                    <button
                      type="button"
                      onClick={restart}
                      className="rounded-full border border-white/15 px-6 py-3 font-display font-semibold text-slate-200 hover:bg-white/5"
                    >
                      Tekrar başla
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
