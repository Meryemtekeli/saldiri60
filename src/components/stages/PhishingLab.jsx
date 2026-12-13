import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, animate, motion, useInView, useReducedMotion } from 'framer-motion'

// ───────────────────────── Vaka verisi (tüm markalar kurgusaldır) ─────────────────────────
// parts: [{ t, flag?: 'bad' | 'good', note? }] — cevaptan sonra flag'li parçalar vurgulanır.
const RAW_CASES = [
  {
    id: 'nova-mail',
    type: 'email',
    brand: 'Nova Bank',
    verdict: 'phish',
    trick: 'Alt alan adı hilesi',
    meta: {
      from: [
        { t: 'Nova Bank Güvenlik <' },
        { t: 'guvenlik@novabank-destek.com', flag: 'bad', note: "Gerçek alan adı novabank.com.tr. Sona eklenen '-destek.com' sahte." },
        { t: '>' },
      ],
      subject: [{ t: 'Hesabınız askıya alındı!', flag: 'bad', note: 'Panik yaratan konu satırı: düşünmeden tıklaman isteniyor.' }],
      cta: {
        label: 'Hesabımı Doğrula',
        url: [
          { t: 'https://novabank.com.tr.' },
          { t: 'hesap-dogrula.xyz', flag: 'bad', note: "Alan adı sağdan okunur: asıl site 'hesap-dogrula.xyz'. Baştaki novabank.com.tr sadece süs." },
          { t: '/giris' },
        ],
      },
    },
    parts: [
      { t: 'Sayın Müşterimiz,', flag: 'bad', note: 'Bankan seni adınla tanır; genel hitap toplu gönderimin işaretidir.' },
      { t: '\n\nHesabınızda şüpheli bir giriş tespit edildi. ' },
      { t: '2 saat içinde doğrulama yapmazsanız hesabınız kalıcı olarak kapatılacaktır.', flag: 'bad', note: 'Aciliyet baskısı: süre sınırı kontrol etmeni engellemek için konur.' },
    ],
    explain: 'Gönderen ve link sahte alan adlarına gidiyor; aciliyet dili ve genel hitap da tipik oltalama işaretleri.',
  },
  {
    id: 'kargo-sms',
    type: 'sms',
    brand: 'KargoNet',
    verdict: 'safe',
    meta: { sender: [{ t: 'KARGONET', flag: 'good', note: 'Kayıtlı gönderici başlığı, rastgele bir numara değil.' }] },
    parts: [
      { t: 'Sayın Ayşe K.,', flag: 'good', note: 'Adınla hitap ediyor.' },
      { t: ' 4821 nolu gönderiniz bugün 14:00-18:00 arasında teslim edilecektir. ' },
      { t: 'Takip için KargoNet uygulamasını açabilirsiniz.', flag: 'good', note: 'Link yok; seni zaten kullandığın uygulamaya yönlendiriyor.' },
    ],
    explain: 'Bilgi veriyor, senden hiçbir şey istemiyor: link, şifre ya da ödeme yok.',
  },
  {
    id: 'stream-site',
    type: 'site',
    brand: 'StreamBox',
    verdict: 'phish',
    trick: 'Harf değişimi',
    meta: {
      secure: false,
      url: [
        { t: 'http://', flag: 'bad', note: "Bağlantı şifresiz (http) ve adres çubuğunda 'Güvenli değil' yazıyor." },
        { t: 'www.' },
        { t: 'strearnbox.com', flag: 'bad', note: "'rn' harfleri yan yana 'm' gibi görünür: streambox değil strearnbox." },
        { t: '/hediye' },
      ],
      title: 'Hesabına giriş yap',
      fields: ['E-posta', 'Şifre', 'Kart numarası'],
      button: 'Hediyemi al',
    },
    parts: [
      { t: '🎁 Tebrikler! 12 ay ücretsiz üyelik kazandınız.', flag: 'bad', note: 'Beklenmedik ödül: oltalamanın en eski yemi.' },
      { t: ' ' },
      { t: 'Hediyeni almak için kart bilgilerini doğrula.', flag: 'bad', note: 'Ücretsiz bir şey için kart bilgisi istenmez.' },
    ],
    explain: 'Taklit alan adı, şifresiz bağlantı ve "ücretsiz ama kartını gir" çelişkisi.',
  },
  {
    id: 'cloud-mail',
    type: 'email',
    brand: 'CloudDepo',
    verdict: 'safe',
    meta: {
      from: [
        { t: 'CloudDepo <' },
        { t: 'bildirim@clouddepo.com', flag: 'good', note: 'Markanın kendi alan adı, ek ya da harf oyunu yok.' },
        { t: '>' },
      ],
      subject: [{ t: 'Yeni bir cihazdan giriş yapıldı' }],
    },
    parts: [
      { t: 'Merhaba Ayşe,', flag: 'good', note: 'Kişisel hitap.' },
      { t: '\n\nHesabınıza Windows · Elazığ konumundan giriş yapıldı. ' },
      { t: 'Bu siz değilseniz uygulamadaki Güvenlik sekmesinden oturumu kapatabilirsiniz.', flag: 'good', note: 'Link vermiyor; işlemi kendi uygulamanda yapmanı söylüyor.' },
      { t: '\n\n' },
      { t: 'CloudDepo sizden asla e-postayla şifrenizi istemez.', flag: 'good', note: 'Gerçek kurumlar bu uyarıyı ekler.' },
    ],
    explain: 'Gerçek bir güvenlik bildirimi: doğru alan adı, kişisel hitap ve tıklanacak link yok.',
  },
  {
    id: 'market-sms',
    type: 'sms',
    brand: 'MarketPlus',
    verdict: 'phish',
    trick: 'Kısa link ve ödül',
    meta: { sender: [{ t: '+44 7700 900123', flag: 'bad', note: 'Türk bir marka yabancı bir cep numarasından SMS atmaz.' }] },
    parts: [
      { t: 'MarketPlus: ' },
      { t: '5.000 TL hediye çeki kazandınız!', flag: 'bad', note: 'Katılmadığın çekilişten ödül.' },
      { t: ' ' },
      { t: 'Son 3 saat:', flag: 'bad', note: 'Aciliyet baskısı.' },
      { t: ' ' },
      { t: 'kisa.lnk/mp5000', flag: 'bad', note: 'Kısa link gerçek adresi gizler; nereye gittiğini göremezsin.' },
    ],
    explain: 'Yabancı numara, ödül, süre baskısı ve adresi gizleyen kısa link bir arada.',
  },
  {
    id: 'nova-site',
    type: 'site',
    brand: 'Nova Bank',
    verdict: 'safe',
    meta: {
      secure: true,
      url: [
        { t: 'https://' },
        { t: 'www.novabank.com.tr', flag: 'good', note: 'Doğru alan adı, şifreli bağlantı (kilit simgesi).' },
        { t: '/bireysel/giris' },
      ],
      title: 'Bireysel İnternet Şubesi',
      fields: ['Müşteri No / T.C. Kimlik No', 'Şifre'],
      button: 'Giriş',
    },
    parts: [
      { t: 'Nova Bank çalışanları şifrenizi asla telefonla veya e-postayla sormaz.', flag: 'good', note: 'Gerçek banka sayfalarındaki standart uyarı.' },
    ],
    explain: 'Adres çubuğunda doğru alan adı ve kilit var; sayfada ödül ya da panik dili yok.',
  },
  {
    id: 'cloud-phish',
    type: 'email',
    brand: 'CloudDepo',
    verdict: 'phish',
    trick: 'Harf değişimi',
    meta: {
      from: [
        { t: 'CloudDepo Destek <destek@' },
        { t: 'c1ouddepo.com', flag: 'bad', note: "'l' yerine '1' yazılmış: c1ouddepo." },
        { t: '>' },
      ],
      subject: [{ t: 'Depolama alanınız doldu: dosyalarınız silinecek', flag: 'bad', note: 'Kayıp korkusuyla aciliyet yaratıyor.' }],
      cta: {
        label: 'Ücretsiz Alan Talep Et',
        url: [{ t: 'http://kisa.lnk/cd-depo', flag: 'bad', note: 'Şifresiz bağlantı ve gerçek adresi gizleyen kısa link.' }],
      },
    },
    parts: [
      { t: 'Değerli kullanıcı,', flag: 'bad', note: 'Genel hitap.' },
      { t: '\n\nDepolama alanınız %100 doldu. Dosyalarınızın silinmemesi için ücretsiz ek alanınızı hemen talep edin.' },
    ],
    explain: 'Tek harfi değiştirilmiş alan adı ve kısa link; gerçek servis seni uygulamaya yönlendirirdi.',
  },
  {
    id: 'market-mail',
    type: 'email',
    brand: 'MarketPlus',
    verdict: 'safe',
    meta: {
      from: [
        { t: 'MarketPlus <' },
        { t: 'siparis@marketplus.com.tr', flag: 'good', note: 'Markanın gerçek alan adı.' },
        { t: '>' },
      ],
      subject: [
        { t: 'Siparişiniz kargoya verildi ' },
        { t: '(#MP-20481)', flag: 'good', note: 'Gerçekten verdiğin siparişin numarası.' },
      ],
      cta: {
        label: 'Siparişimi görüntüle',
        url: [
          { t: 'https://' },
          { t: 'www.marketplus.com.tr', flag: 'good', note: 'Link markanın kendi alan adına gidiyor.' },
          { t: '/hesabim/siparisler' },
        ],
      },
    },
    parts: [
      { t: 'Merhaba Ayşe,', flag: 'good', note: 'Kişisel hitap.' },
      { t: '\n\nSipariş ettiğiniz 2 ürün bugün kargoya verildi. Tahmini teslim: 2 iş günü.' },
    ],
    explain: 'Beklediğin bir siparişle ilgili, doğru alan adından geliyor ve link de aynı alan adına gidiyor.',
  },
]

// Her vakadaki not taşıyan parçalara sırayla numara verir (rozet + açıklama listesi için)
function annotate(c) {
  let n = 0
  const notes = []
  const mark = (arr) =>
    (arr ?? []).map((p) => {
      if (p.flag && p.note) {
        n += 1
        notes.push({ n, flag: p.flag, note: p.note })
        return { ...p, n }
      }
      return p
    })
  const meta = { ...c.meta }
  if (meta.from) meta.from = mark(meta.from)
  if (meta.sender) meta.sender = mark(meta.sender)
  if (meta.url) meta.url = mark(meta.url)
  if (meta.subject) meta.subject = mark(meta.subject)
  const parts = mark(c.parts)
  if (meta.cta) meta.cta = { ...meta.cta, url: mark(meta.cta.url) }
  return { ...c, meta, parts, notes }
}

const CASES = RAW_CASES.map(annotate)

const BRAND_COLOR = {
  'Nova Bank': '#2563eb',
  KargoNet: '#f97316',
  StreamBox: '#e11d48',
  CloudDepo: '#0ea5e9',
  MarketPlus: '#16a34a',
}

function shuffle(arr) {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// ───────────────────────── Vurgulanabilir metin parçası ─────────────────────────
function Seg({ p, revealed, light, reduce }) {
  if (!revealed || !p.flag) return <span>{p.t}</span>
  const bad = p.flag === 'bad'
  const cls = light
    ? bad
      ? 'bg-rose-100 text-rose-700 decoration-rose-500'
      : 'bg-emerald-100 text-emerald-700 decoration-emerald-500'
    : bad
      ? 'bg-danger/20 text-rose-200 decoration-danger'
      : 'bg-safe/15 text-emerald-200 decoration-safe'
  return (
    <motion.span
      initial={reduce ? false : { opacity: 0.4 }}
      animate={{ opacity: 1 }}
      transition={{ delay: reduce ? 0 : (p.n ?? 0) * 0.18, duration: 0.3 }}
      className={`rounded px-0.5 underline decoration-2 underline-offset-4 ${cls}`}
    >
      {p.t}
      {p.n && (
        <motion.sup
          initial={reduce ? false : { scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ delay: reduce ? 0 : (p.n ?? 0) * 0.18 + 0.1, type: 'spring', stiffness: 400 }}
          className={`ml-0.5 inline-grid h-4 w-4 place-items-center rounded-full align-super font-mono text-[9px] font-semibold no-underline ${
            bad ? 'bg-danger text-white' : 'bg-safe text-ink'
          }`}
        >
          {p.n}
        </motion.sup>
      )}
    </motion.span>
  )
}

function Segs({ parts, ...rest }) {
  return (parts ?? []).map((p, i) => <Seg key={i} p={p} {...rest} />)
}

// ───────────────────────── Görünümler ─────────────────────────
function EmailView({ c, revealed, reduce }) {
  const { from, subject, cta } = c.meta
  return (
    <div className="overflow-hidden rounded-2xl bg-white text-slate-800 shadow-2xl shadow-black/40">
      <div className="border-b border-slate-200 bg-slate-50 px-5 py-4 text-sm">
        <p className="break-words">
          <span className="text-slate-500">Kimden: </span>
          <Segs parts={from} revealed={revealed} light reduce={reduce} />
        </p>
        <p className="mt-1 font-semibold break-words">
          <span className="font-normal text-slate-500">Konu: </span>
          <Segs parts={subject} revealed={revealed} light reduce={reduce} />
        </p>
      </div>
      <div className="px-5 py-5 text-[15px] leading-relaxed whitespace-pre-line">
        <Segs parts={c.parts} revealed={revealed} light reduce={reduce} />
      </div>
      {cta && (
        <div className="px-5 pb-5">
          <div
            aria-hidden="true"
            className="inline-block cursor-default rounded-lg px-4 py-2.5 text-sm font-semibold text-white"
            style={{ background: BRAND_COLOR[c.brand] }}
          >
            {cta.label}
          </div>
          <p className="mt-2 font-mono text-[11px] break-all text-slate-500">
            <span className="text-slate-400">bağlantı → </span>
            <Segs parts={cta.url} revealed={revealed} light reduce={reduce} />
          </p>
        </div>
      )}
      <p className="border-t border-slate-100 px-5 py-3 text-xs text-slate-400">{c.brand}</p>
    </div>
  )
}

function SmsView({ c, revealed, reduce }) {
  return (
    <div className="mx-auto w-full max-w-sm rounded-[2.2rem] border-4 border-slate-700 bg-black p-3 shadow-2xl shadow-black/50">
      <div className="mx-auto mb-3 h-5 w-24 rounded-full bg-slate-800" />
      <div className="flex flex-col items-center gap-1 border-b border-white/10 pb-3">
        <div className="grid h-10 w-10 place-items-center rounded-full bg-slate-700 font-display text-sm text-slate-200">
          {c.brand[0]}
        </div>
        <p className="font-mono text-xs text-slate-200">
          <Segs parts={c.meta.sender} revealed={revealed} reduce={reduce} />
        </p>
        <p className="text-[10px] text-slate-500">Kısa Mesaj · Bugün 10:42</p>
      </div>
      <div className="min-h-48 px-2 py-4">
        <div className="max-w-[85%] rounded-2xl rounded-bl-md bg-slate-800 px-4 py-3 text-sm leading-relaxed text-slate-100">
          <Segs parts={c.parts} revealed={revealed} reduce={reduce} />
        </div>
      </div>
    </div>
  )
}

function LockIcon() {
  return (
    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0" fill="currentColor" aria-hidden="true">
      <path d="M8 1a3 3 0 0 0-3 3v2H4a1 1 0 0 0-1 1v7a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V7a1 1 0 0 0-1-1h-1V4a3 3 0 0 0-3-3Zm-2 5V4a2 2 0 1 1 4 0v2H6Z" />
    </svg>
  )
}

function SiteView({ c, revealed, reduce }) {
  const { secure, url, title, fields, button } = c.meta
  const color = BRAND_COLOR[c.brand]
  return (
    <div className="overflow-hidden rounded-2xl border border-white/10 bg-panel shadow-2xl shadow-black/50">
      {/* Tarayıcı çubuğu */}
      <div className="flex items-center gap-3 border-b border-white/10 bg-[#161a33] px-3 py-2.5">
        <div className="hidden gap-1.5 sm:flex" aria-hidden="true">
          <span className="h-2.5 w-2.5 rounded-full bg-rose-400/80" />
          <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
        </div>
        <div className="flex min-w-0 flex-1 items-center gap-2 rounded-full bg-ink/80 px-3 py-1.5 font-mono text-[11px] text-slate-300">
          {secure ? (
            <span className="text-slate-400"><LockIcon /></span>
          ) : (
            <span className="shrink-0 rounded bg-danger/15 px-1.5 py-0.5 text-[10px] text-rose-300">⚠ Güvenli değil</span>
          )}
          <span className="min-w-0 truncate">
            <Segs parts={url} revealed={revealed} reduce={reduce} />
          </span>
        </div>
      </div>
      {/* Sahte sayfa: tamamen işlevsiz görsel */}
      <div className="pointer-events-none relative bg-slate-50 px-5 py-6 text-slate-800 select-none sm:px-8" aria-hidden={revealed ? undefined : undefined}>
        <span className="absolute top-3 right-3 rounded-full bg-slate-800 px-2 py-0.5 font-mono text-[9px] tracking-widest text-white">
          SİMÜLASYON
        </span>
        <p className="font-display text-xl font-bold" style={{ color }}>
          {c.brand}
        </p>
        <p className="mt-3 text-[15px] leading-relaxed">
          <Segs parts={c.parts} revealed={revealed} light reduce={reduce} />
        </p>
        <div className="mx-auto mt-5 max-w-sm rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="mb-4 font-semibold">{title}</p>
          {fields.map((f) => (
            <div key={f} className="mb-3">
              <div className="mb-1 text-xs text-slate-500">{f}</div>
              <div className="h-10 rounded-md border border-slate-300 bg-slate-50" />
            </div>
          ))}
          <div aria-hidden="true" className="mt-4 rounded-md py-2.5 text-center text-sm font-semibold text-white" style={{ background: color }}>
            {button}
          </div>
        </div>
      </div>
    </div>
  )
}

function CaseView(props) {
  if (props.c.type === 'sms') return <SmsView {...props} />
  if (props.c.type === 'site') return <SiteView {...props} />
  return <EmailView {...props} />
}

const TYPE_LABEL = { email: 'E-posta', sms: 'SMS', site: 'Web sitesi' }

function titleFor(score) {
  if (score >= 8) return 'Oltalama avcısı'
  if (score >= 6) return 'Keskin göz'
  if (score >= 4) return 'Dikkatli'
  return 'Kolay av'
}

// ───────────────────────── Ana bileşen ─────────────────────────
export default function PhishingLab() {
  const reduce = useReducedMotion()
  const sectionRef = useRef(null)
  const inView = useInView(sectionRef, { amount: 0.4 })
  const [order, setOrder] = useState(CASES)
  const [idx, setIdx] = useState(0)
  const [answers, setAnswers] = useState({}) // id -> { choice, correct }
  const [done, setDone] = useState(false)
  const [shown, setShown] = useState(0)

  const current = order[idx]
  const answer = current ? answers[current.id] : null
  const score = useMemo(() => Object.values(answers).filter((a) => a.correct).length, [answers])

  const choose = (choice) => {
    if (!current || answer || done) return
    setAnswers((prev) => ({ ...prev, [current.id]: { choice, correct: choice === current.verdict } }))
  }

  const next = () => {
    if (!answer) return
    if (idx < order.length - 1) setIdx((i) => i + 1)
    else setDone(true)
  }

  const restart = () => {
    setOrder(shuffle(CASES))
    setIdx(0)
    setAnswers({})
    setDone(false)
    setShown(0)
  }

  // Klavye: ← güvenli, → oltalama, Enter sonraki (yalnızca bölüm ekrandayken)
  useEffect(() => {
    if (!inView) return
    const onKey = (e) => {
      if (e.key === 'ArrowLeft') { e.preventDefault(); choose('safe') }
      else if (e.key === 'ArrowRight') { e.preventDefault(); choose('phish') }
      else if (e.key === 'Enter') { if (done) return; next() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // Sonuç sayacı
  useEffect(() => {
    if (!done) return
    if (reduce) { setShown(score); return }
    const ctrl = animate(0, score, { duration: 1.1, ease: 'easeOut', onUpdate: (v) => setShown(Math.round(v)) })
    return () => ctrl.stop()
  }, [done, score, reduce])

  // En çok kanılan hile türü
  const weakness = useMemo(() => {
    const missed = order.filter((c) => answers[c.id] && !answers[c.id].correct)
    const tricks = {}
    missed.filter((c) => c.verdict === 'phish').forEach((c) => { tricks[c.trick] = (tricks[c.trick] ?? 0) + 1 })
    const top = Object.entries(tricks).sort((a, b) => b[1] - a[1])[0]
    if (top) return `En çok kandığın hile: ${top[0]}`
    if (missed.length) return 'Hiçbir oltalamaya kanmadın, ama bazı gerçek mesajlara fazla şüpheyle yaklaştın.'
    return 'Hiçbir hileye kanmadın.'
  }, [answers, order])

  return (
    <section id="lab" ref={sectionRef} className="relative min-h-svh px-6 py-24">
      <div className="mx-auto max-w-5xl">
        <p className="font-mono text-xs tracking-[0.2em] text-slate-500">02B — OLTALAMA LABORATUVARI</p>
        <h2 className="mt-4 font-display text-4xl font-bold text-white md:text-5xl">
          Hangisi gerçek? <span className="text-danger">Sen karar ver.</span>
        </h2>
        <p className="mt-4 max-w-2xl text-slate-300">
          8 e-posta, SMS ve web sitesi. Bazıları gerçek, bazıları oltalama. Her birini incele ve karar ver; ardından
          neyi kaçırdığını işaretleriyle göstereceğiz.
        </p>

        <div className="mx-auto mt-10 max-w-xl">
          {/* İlerleme */}
          <div className="mb-5 flex items-center justify-between gap-4">
            <div className="flex gap-1.5" aria-label="İlerleme">
              {order.map((c, i) => {
                const a = answers[c.id]
                const color = a ? (a.correct ? 'bg-safe' : 'bg-danger') : i === idx && !done ? 'bg-violet' : 'bg-white/15'
                return (
                  <motion.span
                    key={c.id}
                    layout
                    className={`h-2 rounded-full ${color} ${i === idx && !done ? 'w-6' : 'w-2'}`}
                  />
                )
              })}
            </div>
            <span className="font-mono text-xs text-slate-400">
              {done ? `${order.length}/${order.length}` : `${idx + 1}/${order.length}`}
            </span>
          </div>

          <AnimatePresence mode="wait" initial={false}>
            {!done ? (
              <motion.div
                key={current.id}
                initial={reduce ? { opacity: 0 } : { opacity: 0, x: 60 }}
                animate={{ opacity: 1, x: 0 }}
                exit={reduce ? { opacity: 0 } : { opacity: 0, x: -60 }}
                transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              >
                <p className="mb-3 font-mono text-[11px] tracking-[0.15em] text-slate-500">
                  VAKA {idx + 1} · {TYPE_LABEL[current.type].toLocaleUpperCase('tr-TR')}
                </p>
                <CaseView c={current} revealed={!!answer} reduce={reduce} />

                {!answer ? (
                  <div className="mt-6 grid grid-cols-2 gap-3">
                    <button
                      onClick={() => choose('safe')}
                      className="rounded-xl border border-safe/40 bg-safe/10 py-4 font-semibold text-safe transition hover:bg-safe/20 focus-visible:ring-2 focus-visible:ring-safe focus-visible:outline-none"
                    >
                      ✓ Güvenli <span className="ml-1 hidden font-mono text-[10px] opacity-60 sm:inline">←</span>
                    </button>
                    <button
                      onClick={() => choose('phish')}
                      className="rounded-xl border border-danger/40 bg-danger/10 py-4 font-semibold text-danger transition hover:bg-danger/20 focus-visible:ring-2 focus-visible:ring-danger focus-visible:outline-none"
                    >
                      ⚠ Oltalama <span className="ml-1 hidden font-mono text-[10px] opacity-60 sm:inline">→</span>
                    </button>
                  </div>
                ) : (
                  <div className="mt-6">
                    <motion.div
                      initial={reduce ? false : { opacity: 0, y: 10 }}
                      animate={
                        reduce
                          ? { opacity: 1 }
                          : answer.correct
                            ? { opacity: 1, y: 0 }
                            : { opacity: 1, y: 0, x: [0, -8, 8, -6, 6, -3, 0] }
                      }
                      transition={{ duration: 0.45 }}
                      className={`rounded-xl border px-4 py-3 ${
                        answer.correct ? 'border-safe/40 bg-safe/10 text-safe' : 'border-danger/40 bg-danger/10 text-rose-300'
                      }`}
                      role="status"
                    >
                      <p className="font-semibold">
                        {answer.correct ? 'Doğru! ' : 'Yanlış. '}
                        Bu {current.verdict === 'phish' ? 'bir oltalama girişimiydi.' : 'gerçek ve güvenli bir mesajdı.'}
                      </p>
                      <p className="mt-1 text-sm text-slate-300">{current.explain}</p>
                    </motion.div>

                    <ol className="mt-4 space-y-2">
                      {current.notes.map((n) => (
                        <motion.li
                          key={n.n}
                          initial={reduce ? false : { opacity: 0, x: -10 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: reduce ? 0 : 0.2 + n.n * 0.12 }}
                          className="flex items-start gap-3 text-sm text-slate-300"
                        >
                          <span
                            className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full font-mono text-[10px] font-semibold ${
                              n.flag === 'bad' ? 'bg-danger text-white' : 'bg-safe text-ink'
                            }`}
                          >
                            {n.n}
                          </span>
                          {n.note}
                        </motion.li>
                      ))}
                    </ol>

                    <button
                      onClick={next}
                      className="mt-6 w-full rounded-xl bg-violet py-3.5 font-semibold text-white transition hover:brightness-110 focus-visible:ring-2 focus-visible:ring-violet focus-visible:outline-none"
                    >
                      {idx < order.length - 1 ? 'Sonraki →' : 'Sonucu gör →'}
                      <span className="ml-2 hidden font-mono text-[10px] opacity-70 sm:inline">Enter</span>
                    </button>
                  </div>
                )}
              </motion.div>
            ) : (
              <motion.div
                key="result"
                initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.4 }}
                className="rounded-2xl border border-white/10 bg-panel p-8 text-center"
              >
                <p className="font-mono text-xs tracking-[0.2em] text-slate-500">SONUÇ</p>
                <p className="mt-4 font-display text-7xl font-bold text-white tabular-nums">
                  {shown}
                  <span className="text-3xl text-slate-500">/{order.length}</span>
                </p>
                <p
                  className={`mt-3 font-display text-2xl font-bold ${
                    score >= 6 ? 'text-safe' : score >= 4 ? 'text-amber-400' : 'text-danger'
                  }`}
                >
                  {titleFor(score)}
                </p>
                <p className="mt-3 text-slate-300">{weakness}</p>
                <button
                  onClick={restart}
                  className="mt-8 rounded-xl border border-white/15 px-6 py-3 font-semibold text-white transition hover:bg-white/5 focus-visible:ring-2 focus-visible:ring-violet focus-visible:outline-none"
                >
                  ↻ Tekrar dene
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </section>
  )
}
