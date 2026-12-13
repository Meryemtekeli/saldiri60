import { useEffect, useMemo, useRef, useState } from 'react'
import { extractFeatures, rfPredict, lrExplain, loadModel, FEATURE_LABELS } from '../lib/phishguard'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useLang } from '../lib/i18n'
import { sfx } from '../lib/sound'

// ─────────────────────────────────────────────────────────────
// Açıklanabilir oltalama skoru: kural tabanlı özellik çıkarımı + lojistik fonksiyon.
// Tüm hesaplama tarayıcıda yapılır; girilen metin hiçbir yere gönderilmez.
// ─────────────────────────────────────────────────────────────

const BIAS = -1.2
const sigmoid = (z) => 1 / (1 + Math.exp(-z))

// Özellik ağırlıkları (pozitif = oltalama yönü, negatif = güvenli yönü)
const W = {
  noHttps: 0.9,
  ipHost: 1.6,
  brandMismatch: 1.8,
  manySubdomains: 0.6,
  badTld: 1.1,
  lookalike: 2.6,
  shortener: 1.2,
  atSign: 1.3,
  longUrl: 0.5,
  punycode: 1.4,
  manyHyphens: 0.6,
  keywords: 0.7,
  trusted: -2.6,
  urgency: 1.1,
  reward: 0.9,
  credentials: 1.3,
  genericGreeting: 0.6,
  safeNotice: -1.4,
  personalGreeting: -0.7,
  nonAscii: 2.4,
  badTldFormat: 1.6,
}

const NAMES = {
  nonAscii: { tr: 'Homoglif / ASCII dışı harf', en: 'Homoglyph / non-ASCII letter' },
  badTldFormat: { tr: 'Geçersiz uzantı biçimi', en: 'Invalid TLD format' },
  noHttps: { tr: 'HTTPS yok', en: 'No HTTPS' },
  ipHost: { tr: 'IP adresi ile bağlantı', en: 'Raw IP host' },
  brandMismatch: { tr: 'Marka adı ≠ kök alan adı', en: 'Brand ≠ root domain' },
  manySubdomains: { tr: 'Çok sayıda alt alan', en: 'Many subdomains' },
  badTld: { tr: 'Şüpheli uzantı', en: 'Suspicious TLD' },
  lookalike: { tr: 'Benzer harf hilesi', en: 'Look-alike domain' },
  shortener: { tr: 'Kısa bağlantı', en: 'URL shortener' },
  atSign: { tr: "URL'de '@'", en: "'@' in URL" },
  longUrl: { tr: 'Aşırı uzun URL', en: 'Very long URL' },
  punycode: { tr: 'Punycode (xn--)', en: 'Punycode (xn--)' },
  manyHyphens: { tr: 'Çok tire', en: 'Many hyphens' },
  keywords: { tr: 'Tuzak kelimeler', en: 'Bait keywords' },
  trusted: { tr: 'Güvenilir kök alan adı', en: 'Trusted root domain' },
  urgency: { tr: 'Aciliyet dili', en: 'Urgency language' },
  reward: { tr: 'Ödül / para vaadi', en: 'Reward / money bait' },
  credentials: { tr: 'Şifre / kimlik isteği', en: 'Credential request' },
  genericGreeting: { tr: 'Genel hitap', en: 'Generic greeting' },
  safeNotice: { tr: '"Şifrenizi asla sormayız"', en: '"We never ask your password"' },
  personalGreeting: { tr: 'Kişisel hitap', en: 'Personal greeting' },
}

const BRANDS = ['youtube', 'linkedin', 'yapikredi', 'isbank', 'kargonet', 'streambox', 'clouddepo', 'marketplus', 'paypal', 'google', 'apple', 'microsoft', 'amazon', 'netflix', 'instagram', 'facebook', 'whatsapp', 'garanti', 'akbank', 'ziraat', 'turkcell', 'trendyol', 'hepsiburada', 'edevlet', 'github']
const TRUSTED = ['novabank.com.tr', 'kargonet.com.tr', 'streambox.com', 'clouddepo.com', 'marketplus.com.tr', 'google.com', 'google.com.tr', 'github.com', 'amazon.com', 'amazon.com.tr', 'aws.amazon.com', 'microsoft.com', 'apple.com', 'paypal.com', 'turkiye.gov.tr', 'whatsapp.com', 'instagram.com', 'facebook.com', 'netflix.com', 'youtube.com', 'linkedin.com', 'x.com', 'twitter.com', 'trendyol.com', 'hepsiburada.com', 'turkcell.com.tr', 'ziraatbank.com.tr', 'garantibbva.com.tr', 'akbank.com', 'yapikredi.com.tr', 'isbank.com.tr', 'wikipedia.org']
const TRUSTED_SUFFIX = ['.gov.tr', '.edu.tr']
const BAD_TLDS = ['xyz', 'top', 'zip', 'click', 'ru', 'tk', 'ml', 'ga', 'cf', 'gq', 'work', 'support', 'loan', 'cam', 'rest', 'mov', 'icu', 'buzz']
const SHORTENERS = ['bit.ly', 'kisa.lnk', 'tinyurl.com', 't.co', 'goo.gl', 'is.gd', 'cutt.ly', 'ow.ly', 'rebrand.ly', 'kisa.link']
const KEYWORDS = ['login', 'giris', 'giriş', 'dogrula', 'doğrula', 'verify', 'secure', 'guvenlik', 'güvenlik', 'hesap', 'account', 'update', 'guncelle', 'güncelle', 'sifre', 'şifre', 'password', 'signin', 'confirm', 'odeme', 'ödeme', 'billing']
const TWO_PART_TLDS = ['com.tr', 'gov.tr', 'edu.tr', 'org.tr', 'net.tr', 'co.uk', 'com.au', 'co.jp']

function levenshtein(a, b) {
  const m = a.length, n = b.length
  if (!m) return n
  if (!n) return m
  const d = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)])
  for (let j = 1; j <= n; j++) d[0][j] = j
  for (let i = 1; i <= m; i++)
    for (let j = 1; j <= n; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
  return d[m][n]
}
// Harf-rakam değişimlerini geri çevir: 0→o, 1→l, rn→m …
const deconfuse = (s) => s.replace(/rn/g, 'm').replace(/0/g, 'o').replace(/1/g, 'l').replace(/3/g, 'e').replace(/5/g, 's').replace(/vv/g, 'w')

// URL'yi parçalarına ayır
export function parseUrl(raw) {
  const s = raw.trim()
  if (!s) return null
  const hasScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(s)
  const protocol = hasScheme ? s.split('://')[0].toLowerCase() : ''
  const rest = hasScheme ? s.slice(s.indexOf('://') + 3) : s
  const cut = rest.search(/[/?#]/)
  let hostPart = cut === -1 ? rest : rest.slice(0, cut)
  const path = cut === -1 ? '' : rest.slice(cut)
  const hadAt = hostPart.includes('@')
  if (hadAt) hostPart = hostPart.split('@').pop()
  const host = hostPart.replace(/:\d+$/, '').toLowerCase()
  if (!host || !/[a-z0-9]/.test(host)) return null
  const isIp = /^\d{1,3}(\.\d{1,3}){3}$/.test(host)
  const labels = host.split('.').filter(Boolean)
  let rootLen = 2
  if (labels.length >= 3 && TWO_PART_TLDS.includes(labels.slice(-2).join('.'))) rootLen = 3
  const root = isIp ? host : labels.slice(-rootLen).join('.')
  const subs = isIp ? [] : labels.slice(0, Math.max(0, labels.length - rootLen))
  const tld = isIp ? '' : labels[labels.length - 1] || ''
  return { raw: s, protocol, host, root, subs, tld, path, isIp, hadAt }
}

function urlFeatures(u) {
  const f = []
  if (!u) return f
  const rootName = u.root.split('.')[0] || ''
  const trusted = TRUSTED.includes(u.root) || TRUSTED.includes(u.host) || TRUSTED_SUFFIX.some((x) => u.host.endsWith(x))
  if (u.protocol === 'http' || (!u.protocol && !trusted)) f.push({ k: 'noHttps', part: 'protocol' })
  if (u.isIp) f.push({ k: 'ipHost', part: 'root' })
  const subStr = u.subs.join('.')
  const brandInSubs = BRANDS.find((b) => subStr.replace(/[-.]/g, '').includes(b) || (u.path || '').toLowerCase().includes(b))
  const brandInRoot = BRANDS.find((b) => rootName.includes(b) && rootName !== b)
  if (!trusted && (brandInSubs || brandInRoot)) f.push({ k: 'brandMismatch', part: brandInSubs ? 'subs' : 'root' })
  if (u.subs.length >= 3) f.push({ k: 'manySubdomains', part: 'subs' })
  if (BAD_TLDS.includes(u.tld)) f.push({ k: 'badTld', part: 'root' })
  if (!trusted && !u.isIp) {
    const plain = rootName.replace(/-/g, '')
    const de = deconfuse(plain)
    const parts = rootName.split('-')
    const hit = BRANDS.find(
      (b) =>
        b !== plain &&
        (de === b ||
          parts.some((pt) => pt !== b && (deconfuse(pt) === b || (pt.length >= 4 && Math.abs(b.length - pt.length) <= 2 && levenshtein(pt, b) <= 2))) ||
          (plain.length >= 4 && Math.abs(b.length - plain.length) <= 2 && levenshtein(plain, b) <= 2))
    )
    if (hit) f.push({ k: 'lookalike', part: 'root' })
  }
  if (SHORTENERS.includes(u.host) || SHORTENERS.includes(u.root)) f.push({ k: 'shortener', part: 'root' })
  if (u.hadAt) f.push({ k: 'atSign', part: 'root' })
  if (u.raw.length > 75) f.push({ k: 'longUrl', part: 'path' })
  if (u.host.includes('xn--')) f.push({ k: 'punycode', part: 'root' })
  // Homoglif: alan adında ASCII dışı harf (ör. 'conı', 'pаypal' Kiril 'а')
  if (/[^\x00-\x7F]/.test(u.host)) f.push({ k: 'nonAscii', part: 'root' })
  if (!u.isIp && u.tld && !/^[a-z]{2,24}$/.test(u.tld)) f.push({ k: 'badTldFormat', part: 'root' })
  if ((u.host.match(/-/g) || []).length >= 2) f.push({ k: 'manyHyphens', part: 'root' })
  const lowerAll = (u.host + u.path).toLowerCase()
  if (!trusted && KEYWORDS.some((w) => lowerAll.includes(w))) f.push({ k: 'keywords', part: 'path' })
  if (trusted && !u.isIp) f.push({ k: 'trusted', part: 'root' })
  return f
}

const URL_RE = /((?:https?:\/\/)[^\s<>"')]+|(?:www\.)[^\s<>"')]+)/gi

function textFeatures(text) {
  const low = text.toLocaleLowerCase('tr-TR')
  const f = []
  const safeNotice = /(asla sorma|never ask|şifrenizi (kimseyle )?paylaşmayın)/.test(low)
  if (/(24 saat|48 saat|hemen|acil|askıya|askiya|kapatılacak|kapatilacak|son gün|son gun|derhal|urgent|immediately|suspended|within 24 hours|will be closed)/.test(low)) f.push({ k: 'urgency' })
  if (/(kazandınız|kazandiniz|hediye|ödül|odul|iade|bedava|prize|winner|reward|refund|gift card)/.test(low)) f.push({ k: 'reward' })
  if (/(şifre|sifre|parola|tc kimlik|t\.c\. kimlik|kimlik numara|kart numara|cvv|password|credit card|pin kod)/.test(low) && !safeNotice) f.push({ k: 'credentials' })
  if (/(sayın müşterimiz|sayin musterimiz|değerli müşterimiz|degerli musterimiz|dear customer|dear user|valued customer)/.test(low)) f.push({ k: 'genericGreeting' })
  if (safeNotice) f.push({ k: 'safeNotice' })
  const first = text.trim().split('\n')[0]
  if (/^(merhaba|sayın|sevgili|dear|hi|hello)\s+\S+\s+\S+/i.test(first) && !/(müşterimiz|musterimiz|customer|user)/i.test(first)) f.push({ k: 'personalGreeting' })
  const urls = text.match(URL_RE) || []
  const seen = new Set(f.map((x) => x.k))
  const norm = (raw) => (raw.startsWith('www.') ? 'https://' + raw : raw)
  for (const raw of urls.slice(0, 3)) {
    for (const x of urlFeatures(parseUrl(norm(raw)))) if (!seen.has(x.k)) { seen.add(x.k); f.push({ k: x.k }) }
  }
  return { feats: f, firstUrl: urls[0] ? parseUrl(norm(urls[0])) : null }
}

export function analyze(input, mode) {
  const text = (input || '').trim()
  if (!text) return null
  let feats, url
  if (mode === 'url') {
    url = parseUrl(text.split(/\s+/)[0])
    if (!url) return { empty: true }
    feats = urlFeatures(url)
  } else {
    const r = textFeatures(text)
    feats = r.feats
    url = r.firstUrl
  }
  const contribs = feats.map((x) => ({ ...x, w: W[x.k] }))
  const z = BIAS + contribs.reduce((a, c) => a + c.w, 0)
  const p = sigmoid(z)
  const cls = p >= 0.65 ? 'phish' : p >= 0.35 ? 'suspicious' : 'safe'
  contribs.sort((a, b) => Math.abs(b.w) - Math.abs(a.w))
  return { z, p, cls, contribs, url }
}

const EXAMPLES = [
  { mode: 'url', label: 'novabank…hesap-dogrula.xyz', value: 'https://novabank.com.tr.hesap-dogrula.xyz/giris' },
  { mode: 'url', label: 'paypa1-guvenlik.com', value: 'http://paypa1-guvenlik.com/login' },
  { mode: 'url', label: 'kisa.lnk/x8Kq2', value: 'https://kisa.lnk/x8Kq2' },
  { mode: 'url', label: 'marketplus.com.tr', value: 'https://www.marketplus.com.tr/siparislerim' },
  {
    mode: 'text',
    label: { tr: 'Acil e-posta', en: 'Urgent e-mail' },
    value: {
      tr: 'Sayın müşterimiz,\nHesabınız askıya alındı. 24 saat içinde şifrenizi doğrulamazsanız hesabınız kalıcı olarak kapatılacaktır.\nHemen doğrulayın: http://n0vabank-guvenlik.top/dogrula',
      en: 'Dear customer,\nYour account has been suspended. If you do not verify your password within 24 hours it will be closed permanently.\nVerify now: http://n0vabank-guvenlik.top/verify',
    },
  },
  {
    mode: 'text',
    label: { tr: 'Gerçek bilgilendirme', en: 'Real notice' },
    value: {
      tr: 'Merhaba Ayşe Yılmaz,\nSiparişiniz kargoya verildi. Takip için uygulamamızı kullanabilirsiniz.\nNova Bank çalışanları şifrenizi asla sormaz.',
      en: 'Hello Ayse Yilmaz,\nYour order has shipped. You can track it in our app.\nNova Bank staff will never ask your password.',
    },
  },
]

const CLS = {
  safe: { tr: 'GÜVENLİ', en: 'SAFE', color: '#2ed39a' },
  suspicious: { tr: 'ŞÜPHELİ', en: 'SUSPICIOUS', color: '#ffd966' },
  phish: { tr: 'OLTALAMA', en: 'PHISHING', color: '#e0204f' },
}

function CountUp({ value, reduced }) {
  const [v, setV] = useState(value)
  const from = useRef(value)
  useEffect(() => {
    if (reduced) { setV(value); from.current = value; return }
    const start = performance.now(), a = from.current, b = value
    let raf
    const step = (now) => {
      const k = Math.min(1, (now - start) / 600)
      const e = 1 - Math.pow(1 - k, 3)
      setV(a + (b - a) * e)
      if (k < 1) raf = requestAnimationFrame(step)
      else from.current = b
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [value, reduced])
  return <>{Math.round(v)}</>
}

function UrlParts({ url, contribs, t }) {
  const risky = new Set(contribs.filter((c) => c.w > 0 && c.part).map((c) => c.part))
  const seg = (label, text, part, highlight) =>
    text ? (
      <div className="min-w-0">
        <p className="font-mono text-[10px] tracking-[0.2em] text-mute uppercase">{label}</p>
        <p
          className={`mt-1 break-all font-mono text-sm ${highlight ? 'border border-gold px-2 py-1 text-gold-2 shadow-[0_0_18px_-4px_rgba(255,217,102,.6)]' : 'text-paper/85'} ${risky.has(part) ? 'underline decoration-danger decoration-2 underline-offset-4' : ''}`}
        >
          {text}
        </p>
      </div>
    ) : null
  return (
    <div className="mt-6 grid gap-3 border-t border-line pt-5 sm:grid-cols-2">
      {seg(t('Protokol', 'Protocol'), url.protocol ? url.protocol + '://' : t('(yok)', '(none)'), 'protocol')}
      {seg(t('Alt alanlar', 'Subdomains'), url.subs.join('.'), 'subs')}
      {seg(t('Kök alan adı — asıl sahip', 'Root domain — real owner'), url.root, 'root', true)}
      {seg(t('Yol', 'Path'), url.path, 'path')}
    </div>
  )
}

export default function LinkAnalyzer() {
  const { t, lang } = useLang()
  const reduced = useReducedMotion()
  const [mode, setMode] = useState('url')
  const [input, setInput] = useState('')
  const [debounced, setDebounced] = useState('')
  const lastCls = useRef(null)

  useEffect(() => {
    const id = setTimeout(() => setDebounced(input), 250)
    return () => clearTimeout(id)
  }, [input])

  const [pg, setPg] = useState(null)
  useEffect(() => { loadModel().then(setPg).catch(() => setPg(null)) }, [])

  const result = useMemo(() => {
    const r = analyze(debounced, mode)
    if (!r || r.empty) return r
    // Meryem'in PhishGuard AI modeli: linkin kendisi ya da metindeki ilk link
    const target = mode === 'url' ? debounced.trim().split(/\s+/)[0] : r.url?.raw
    if (!pg || !target) return { ...r, rule: r.p }
    const x = extractFeatures(target).vector
    const rf = rfPredict(pg, x)
    const ex = lrExplain(pg, x)
    const p = 0.6 * r.p + 0.4 * rf
    const cls = p >= 0.65 ? 'phish' : p >= 0.35 ? 'suspicious' : 'safe'
    return { ...r, rule: r.p, rf, ex, p, cls }
  }, [debounced, mode, pg])

  // Ses: sadece sınıf değiştiğinde
  useEffect(() => {
    const c = result && !result.empty ? result.cls : null
    if (c && c !== lastCls.current) {
      if (c === 'safe') sfx.correct()
      else if (c === 'phish') sfx.alarm()
      else sfx.click()
    }
    lastCls.current = c
  }, [result])

  const pick = (ex) => {
    setMode(ex.mode)
    const v = typeof ex.value === 'object' ? ex.value[lang] ?? ex.value.tr : ex.value
    setInput(v)
    setDebounced(v)
  }

  const maxAbs = result?.contribs?.length ? Math.max(...result.contribs.map((c) => Math.abs(c.w)), 1) : 1
  const cls = result && !result.empty ? CLS[result.cls] : null
  const ease = [0.22, 1, 0.36, 1]

  return (
    <section id="analiz" className="section-alt relative px-6 py-24 md:px-12 md:py-32">
      <div className="mx-auto max-w-6xl">
        <p className="kicker">{t('CANLI MODEL 07 — KENDİN DENE', 'LIVE MODEL 07 — TRY IT YOURSELF')}</p>
        <div className="mt-4 h-px w-16 bg-gold/60" />
        <h2 className="display mt-6 text-4xl md:text-6xl">
          {t('Bir link yapıştır, ', 'Paste a link, ')}
          <em>{t('model karar versin.', 'let the model decide.')}</em>
        </h2>
        <p className="mt-5 max-w-xl text-base text-paper/80 md:text-lg">
          {t(
            'Aklına gelen herhangi bir bağlantıyı ya da şüphelendiğin bir e-postayı yaz. Model özellikleri çıkarır, her birinin karara katkısını gösterir.',
            'Type any link or paste a suspicious e-mail. The model extracts features and shows how much each one pushes the decision.'
          )}
        </p>

        <div className="mt-12 grid gap-8 md:grid-cols-12">
          {/* Giriş */}
          <div className="min-w-0 md:col-span-7">
            <div className="flex gap-2" role="tablist">
              {[
                ['url', t('LİNK', 'LINK')],
                ['text', t('E-POSTA METNİ', 'E-MAIL TEXT')],
              ].map(([m, label]) => (
                <button
                  key={m}
                  role="tab"
                  aria-selected={mode === m}
                  onClick={() => { setMode(m); sfx.click() }}
                  className={`min-h-11 border px-4 font-mono text-xs tracking-[0.18em] transition-colors ${mode === m ? 'border-gold bg-gold/15 text-gold-2' : 'border-line text-mute hover:text-paper'}`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="panel hud mt-4 p-5">
              <label htmlFor="analyzer-input" className="font-mono text-[10px] tracking-[0.2em] text-mute uppercase">
                {mode === 'url' ? t('Bağlantı', 'URL') : t('E-posta / SMS metni', 'E-mail / SMS text')}
              </label>
              {mode === 'url' ? (
                <input
                  id="analyzer-input"
                  type="text"
                  inputMode="url"
                  autoComplete="off"
                  spellCheck={false}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="https://…"
                  className="mt-2 w-full border-b border-line bg-transparent py-3 font-mono text-base text-paper outline-none placeholder:text-mute/60 focus:border-gold md:text-lg"
                />
              ) : (
                <textarea
                  id="analyzer-input"
                  rows={6}
                  spellCheck={false}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={t('Şüpheli mesajı buraya yapıştır…', 'Paste the suspicious message here…')}
                  className="mt-2 w-full resize-y border border-line bg-ink/40 p-3 font-mono text-sm text-paper outline-none placeholder:text-mute/60 focus:border-gold"
                />
              )}
              <p className="mt-3 font-mono text-[11px] text-mute">
                {t('Analiz tamamen tarayıcında yapılır; hiçbir veri gönderilmez.', 'Analysis runs entirely in your browser; nothing is sent anywhere.')}
              </p>
            </div>

            <p className="mt-6 font-mono text-[10px] tracking-[0.2em] text-mute uppercase">{t('Örnekler', 'Examples')}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {EXAMPLES.map((ex, i) => (
                <button
                  key={i}
                  onClick={() => { pick(ex); sfx.click() }}
                  className="min-h-10 max-w-full truncate border border-line px-3 font-mono text-[11px] text-paper/80 transition-colors hover:border-gold hover:text-gold-2"
                >
                  {typeof ex.label === 'object' ? t(ex.label) : ex.label}
                </button>
              ))}
            </div>

            {result?.url && result.contribs && <UrlParts url={result.url} contribs={result.contribs} t={t} />}
          </div>

          {/* Sonuç */}
          <div className="min-w-0 md:col-span-5">
            <div className="panel hud min-h-[22rem] p-6">
              <p className="kicker">{t('MODEL ÇIKTISI', 'MODEL OUTPUT')}</p>
              <>
                {!result || result.empty ? (
                  <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-10 text-center">
                    <div className="mx-auto h-20 w-20 rounded-full border border-gold/40 shadow-[0_0_40px_-10px_rgba(255,217,102,.5)]">
                      <div className="h-full w-full animate-pulse rounded-full border border-dashed border-gold/40" />
                    </div>
                    <p className="mt-6 font-mono text-xs tracking-[0.18em] text-mute uppercase">{t('Girdi bekleniyor…', 'Awaiting input…')}</p>
                    <p className="mt-2 text-sm text-paper/60">{t('Bir örneğe tıkla ya da kendi linkini yaz.', 'Tap an example or type your own link.')}</p>
                  </motion.div>
                ) : (
                  <motion.div key={"res-" + (result.rf != null ? "pg" : "r")} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease }}>
                    <div className="mt-4 flex items-end justify-between gap-4">
                      <div>
                        <p className="font-mono text-[10px] tracking-[0.2em] text-mute uppercase">{t('Oltalama olasılığı', 'Phishing probability')}</p>
                        <p className="display mt-1 text-6xl md:text-7xl" style={{ color: cls.color }}>
                          <CountUp value={result.p * 100} reduced={reduced} />
                          <span className="text-3xl">%</span>
                        </p>
                      </div>
                      <span className="stamp mb-3" style={{ color: cls.color, boxShadow: `0 0 24px -6px ${cls.color}` }}>
                        {t(cls)}
                      </span>
                    </div>

                    {/* Olasılık çubuğu, 0.35 ve 0.65 eşikleri işaretli */}
                    <div className="relative mt-5 h-2 bg-line/60">
                      <motion.div
                        className="absolute inset-y-0 left-0"
                        style={{ background: 'linear-gradient(90deg, #2ed39a, #ffd966 50%, #e0204f)' }}
                        initial={{ width: 0 }}
                        animate={{ width: `${result.p * 100}%` }}
                        transition={{ duration: reduced ? 0 : 0.7, ease }}
                      />
                      {[35, 65].map((x) => (
                        <span key={x} className="absolute -top-1 h-4 w-px bg-paper/70" style={{ left: `${x}%` }} />
                      ))}
                    </div>
                    <div className="relative mt-1 h-4 font-mono text-[10px] text-mute">
                      <span className="absolute left-0">0</span>
                      <span className="absolute -translate-x-1/2" style={{ left: '35%' }}>0.35</span>
                      <span className="absolute -translate-x-1/2" style={{ left: '65%' }}>0.65</span>
                      <span className="absolute right-0">100</span>
                    </div>

                    {/* İki modelin dökümü: kural katmanı + PhishGuard AI (Random Forest) */}
                    {result.rf != null && (
                      <div className="mt-6 border-t border-line pt-4">
                        <p className="font-mono text-[10px] tracking-[0.2em] text-mute uppercase">{t('Topluluk kararı', 'Ensemble decision')}</p>
                        {[
                          { k: 'rule', label: t('Kural katmanı (19 sinyal)', 'Rule layer (19 signals)'), v: result.rule, w: '×0.6' },
                          { k: 'rf', label: t('PhishGuard AI · Random Forest', 'PhishGuard AI · Random Forest'), v: result.rf, w: '×0.4' },
                        ].map((m) => (
                          <div key={m.k} className="mt-2">
                            <div className="flex justify-between font-mono text-[11px]">
                              <span className={m.k === 'rf' ? 'text-gold-2' : 'text-paper/85'}>{m.label}</span>
                              <span className="tabular-nums text-paper/85">{(m.v * 100).toFixed(0)}% <span className="text-mute">{m.w}</span></span>
                            </div>
                            <div className="relative mt-1 h-1.5 bg-line/50">
                              <motion.div className="absolute inset-y-0 left-0" style={{ background: m.k === 'rf' ? 'linear-gradient(90deg,#d4af37,#ffd966)' : 'linear-gradient(90deg,#7b4fd6,#9b6bff)' }} initial={{ width: 0 }} animate={{ width: `${m.v * 100}%` }} transition={{ duration: reduced ? 0 : 0.6, ease }} />
                            </div>
                          </div>
                        ))}
                        {result.ex && (
                          <div className="mt-4">
                            <p className="font-mono text-[10px] tracking-[0.2em] text-mute uppercase">{t('PhishGuard: modeli en çok etkileyen özellikler', 'PhishGuard: most influential features')}</p>
                            <ul className="mt-2 space-y-1">
                              {result.ex.contrib.slice(0, 4).map((c) => (
                                <li key={c.key} className="flex justify-between font-mono text-[11px]">
                                  <span className="text-paper/80">{t(FEATURE_LABELS[c.key])} <span className="text-mute">= {c.value}</span></span>
                                  <span className={c.w > 0 ? 'text-danger' : 'text-safe'}>{c.w > 0 ? '+' : '−'}{Math.abs(c.w).toFixed(2)}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    )}

                    {/* SHAP tarzı katkı çubukları */}
                    <p className="mt-6 font-mono text-[10px] tracking-[0.2em] text-mute uppercase">{t('Özellik katkıları', 'Feature contributions')}</p>
                    {result.contribs.length === 0 ? (
                      <p className="mt-3 text-sm text-paper/60">{t('Belirgin bir risk sinyali bulunamadı.', 'No notable risk signal found.')}</p>
                    ) : (
                      <ul className="mt-3 space-y-2">
                        {result.contribs.map((c, i) => {
                          const pct = (Math.abs(c.w) / maxAbs) * 50
                          const pos = c.w > 0
                          return (
                            <li key={c.k} className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1">
                              <span className="truncate font-mono text-[11px] text-paper/85">{t(NAMES[c.k])}</span>
                              <span className={`font-mono text-[11px] tabular-nums ${pos ? 'text-danger' : 'text-safe'}`}>
                                {pos ? '+' : '−'}
                                {Math.abs(c.w).toFixed(2)}
                              </span>
                              <div className="relative col-span-2 h-2 bg-line/40">
                                <span className="absolute -inset-y-[3px] left-1/2 w-px bg-paper/50" />
                                <motion.span
                                  className="absolute inset-y-0"
                                  style={{
                                    [pos ? 'left' : 'right']: '50%',
                                    background: pos ? '#e0204f' : '#2ed39a',
                                    boxShadow: `0 0 12px ${pos ? 'rgba(224,32,79,.6)' : 'rgba(46,211,154,.6)'}`,
                                  }}
                                  initial={{ width: 0 }}
                                  animate={{ width: `${pct}%` }}
                                  transition={{ duration: reduced ? 0 : 0.5, delay: reduced ? 0 : i * 0.08, ease }}
                                />
                              </div>
                            </li>
                          )
                        })}
                      </ul>
                    )}
                    <div className="mt-4 flex justify-between font-mono text-[10px] text-mute">
                      <span>← {t('güvenli', 'safe')}</span>
                      <span>z = {result.z.toFixed(2)}</span>
                      <span>{t('oltalama', 'phishing')} →</span>
                    </div>
                  </motion.div>
                )}
              </>
            </div>
            <p className="mt-4 font-mono text-[10px] leading-relaxed text-mute">
              {t(
                'Birleşik karar = 0.6 · kural katmanı (p = σ(−1.2 + Σw)) + 0.4 · PhishGuard AI. PhishGuard: 21 URL özelliği, 40 ağaçlı Random Forest, 51.044 URL ile eğitildi (test: doğruluk %85.9, duyarlılık %90.6, AUC 0.954); tarayıcıda JSON ağaçlardan çalışır. Açıklamalar aynı veriyle eğitilmiş lojistik regresyonun standart katkılarıdır.',
                'Ensemble = 0.6 · rule layer (p = σ(−1.2 + Σw)) + 0.4 · PhishGuard AI. PhishGuard: 21 URL features, 40-tree Random Forest trained on 51,044 URLs (test: accuracy 85.9%, recall 90.6%, AUC 0.954); runs in the browser from JSON trees. Explanations are standardized contributions of a logistic regression trained on the same data.'
              )}
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
