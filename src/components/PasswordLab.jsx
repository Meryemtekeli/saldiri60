import { useEffect, useMemo, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { useLang } from '../lib/i18n'
import { sfx } from '../lib/sound'

// ─────────────────────────────────────────────────────────────
// Parola kırılma simülatörü. Hesap tamamen tarayıcıda yapılır;
// parola hiçbir yere yazılmaz, gönderilmez, saklanmaz.
// ─────────────────────────────────────────────────────────────

const EASE = [0.22, 1, 0.36, 1]

// En yaygın parolalar (sızıntı listelerinin başı + yerel favoriler)
const COMMON = [
  '123456', 'password', '123456789', '12345678', '12345', 'qwerty', '1234567', '111111', '123123', '1234567890',
  '000000', 'abc123', 'password1', 'iloveyou', '1q2w3e4r', 'qwerty123', 'admin', 'letmein', 'welcome', 'monkey',
  'dragon', 'football', 'sunshine', 'princess', 'master', 'superman', 'trustno1', 'baseball', 'shadow', '654321',
  'galatasaray', 'fenerbahce', 'besiktas', 'trabzonspor', 'sifre', 'parola', 'sifre123', 'parola123', 'asdasd', 'qweqwe',
  'asd123', 'zxcvbnm', 'turkiye', 'istanbul', 'ankara', 'elazig', 'askim', 'sevgilim', 'canim', 'aaaaaa',
]

// Sözlük kelimeleri: şehirler, takımlar, isimler, sık kelimeler (≈2^11 kelimelik sözlükten biri sayılır)
const DICT = [
  'elazig', 'istanbul', 'ankara', 'izmir', 'bursa', 'antalya', 'trabzon', 'malatya', 'diyarbakir', 'konya', 'adana', 'harput', 'firat',
  'galatasaray', 'fenerbahce', 'besiktas', 'trabzonspor', 'elazigspor', 'cimbom', 'fener', 'kartal', 'aslan', 'kanarya',
  'ahmet', 'mehmet', 'mustafa', 'ali', 'ayse', 'fatma', 'zeynep', 'elif', 'meryem', 'emre', 'burak', 'murat', 'can', 'deniz', 'ece',
  'sifre', 'parola', 'password', 'admin', 'qwerty', 'login', 'pass', 'user', 'root', 'test', 'welcome', 'hello', 'merhaba',
  'ask', 'askim', 'sevgi', 'sevgilim', 'canim', 'love', 'dragon', 'monkey', 'football', 'futbol', 'turkiye', 'turkey', 'dunya',
  'master', 'shadow', 'sunshine', 'princess', 'superman', 'batman', 'star', 'yildiz', 'gunes', 'ay', 'bebek', 'kedi', 'kopek',
]

const LEET = { '4': 'a', '@': 'a', '3': 'e', '1': 'i', '!': 'i', '0': 'o', '$': 's', '5': 's', '7': 't', '+': 't' }
const TR_ASCII = { 'ç': 'c', 'ğ': 'g', 'ı': 'i', 'ö': 'o', 'ş': 's', 'ü': 'u', 'Ç': 'c', 'Ğ': 'g', 'İ': 'i', 'Ö': 'o', 'Ş': 's', 'Ü': 'u' }
const KEY_ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm', '1234567890', 'qwertyuıopğü', 'asdfghjklşi']

const DICT_BITS = 11 // ~2048 kelimelik sözlükten bir kelime
const YEAR_BITS = 7 // ~128 olası yıl

// Aynı uzunlukta (1:1) normalize: küçük harf, Türkçe → ASCII, leetspeak → harf
function normalize(pw) {
  return [...pw].map((ch) => {
    const lo = ch.toLocaleLowerCase('tr-TR')
    return TR_ASCII[ch] ?? TR_ASCII[lo] ?? LEET[ch] ?? lo
  }).join('')
}

function poolOf(pw) {
  let pool = 0
  const classes = []
  if (/[a-z]/.test(pw)) { pool += 26; classes.push('lower') }
  if (/[A-Z]/.test(pw)) { pool += 26; classes.push('upper') }
  if (/[0-9]/.test(pw)) { pool += 10; classes.push('digit') }
  if (/[çğıöşüÇĞİÖŞÜ]/.test(pw)) { pool += 12; classes.push('turkish') }
  if (/[^a-zA-Z0-9çğıöşüÇĞİÖŞÜ]/.test(pw)) { pool += 33; classes.push('symbol') }
  return { pool: Math.max(pool, 1), classes }
}

// Asıl analiz: ham entropi ile örüntü tabanlı entropiyi hesaplar, küçük olanı alır
export function analyzePassword(pw) {
  const chars = [...pw]
  const len = chars.length
  const { pool, classes } = poolOf(pw)
  const perChar = Math.log2(pool)
  const raw = len * perChar
  const norm = normalize(pw)
  const lower = pw.toLocaleLowerCase('tr-TR')
  const weaknesses = []
  const strengths = []

  if (len === 0) return { len, pool, raw: 0, H: 0, classes, weaknesses, strengths, common: false }

  // 1) Yaygın parola (doğrudan ya da leetspeak/Türkçe normalize edilmiş hali)
  const stripped = norm.replace(/[^a-z0-9]/g, '')
  const rank = Math.max(COMMON.indexOf(lower), COMMON.indexOf(norm), COMMON.indexOf(stripped))
  if (rank >= 0) {
    weaknesses.push({ key: 'common', tr: 'En yaygın parolalar listesinde: saldırganın ilk denediği yüzlerce paroladan biri.', en: 'On the most-common passwords list: among the first few hundred an attacker tries.' })
    return { len, pool, raw, H: Math.log2(COMMON.length * 4), classes, weaknesses, strengths, common: true }
  }

  const covered = new Array(len).fill(false)
  let bits = 0
  const found = { words: [], years: [], seq: [], rep: [], leet: false }

  // 2) Sözlük kelimeleri (uzundan kısaya, en az 3 harf)
  const dictSorted = [...DICT].sort((a, b) => b.length - a.length)
  for (const word of dictSorted) {
    if (word.length < 3) continue
    let from = 0
    let idx
    while ((idx = norm.indexOf(word, from)) !== -1) {
      const end = idx + word.length
      if (!covered.slice(idx, end).some(Boolean)) {
        for (let i = idx; i < end; i++) covered[i] = true
        const seg = chars.slice(idx, end).join('')
        const capBits = /[A-ZÇĞİÖŞÜ]/.test(seg) ? (/^[A-ZÇĞİÖŞÜ][^A-ZÇĞİÖŞÜ]*$/.test(seg) ? 1 : 2) : 0
        const leetBits = seg.toLocaleLowerCase('tr-TR') !== word && /[4@31!0$57+]/.test(seg) ? 1 : 0
        bits += DICT_BITS + capBits + leetBits
        if (leetBits) found.leet = true
        found.words.push(seg)
      }
      from = idx + 1
    }
  }

  // 3) Yıl kalıbı (1950–2039)
  const yearRe = /(19[5-9]\d|20[0-3]\d)/g
  let m
  while ((m = yearRe.exec(pw)) !== null) {
    const s = m.index, e = s + 4
    if (!covered.slice(s, e).some(Boolean)) {
      for (let i = s; i < e; i++) covered[i] = true
      bits += YEAR_BITS
      found.years.push(m[0])
    }
  }

  // 4) Ardışık diziler (abc, 123, klavye sırası) — en az 3 karakter
  for (let i = 0; i < len - 2; i++) {
    if (covered[i]) continue
    let j = i + 1
    const step = lower.charCodeAt(i + 1) - lower.charCodeAt(i)
    const isKeyRun = (a, b) => KEY_ROWS.some((row) => row.includes(a + b))
    if (Math.abs(step) === 1) {
      while (j < len && !covered[j] && lower.charCodeAt(j) - lower.charCodeAt(j - 1) === step) j++
    } else {
      while (j < len && !covered[j] && isKeyRun(lower[j - 1], lower[j])) j++
    }
    if (j - i >= 3) {
      for (let k = i; k < j; k++) covered[k] = true
      bits += Math.log2(len * 2) + 1
      found.seq.push(chars.slice(i, j).join(''))
      i = j - 1
    }
  }

  // 5) Tekrarlar (aaa, 1111)
  for (let i = 0; i < len - 2; i++) {
    if (covered[i]) continue
    let j = i + 1
    while (j < len && !covered[j] && chars[j] === chars[i]) j++
    if (j - i >= 3) {
      for (let k = i; k < j; k++) covered[k] = true
      bits += perChar + Math.log2(j - i)
      found.rep.push(chars.slice(i, j).join(''))
      i = j - 1
    }
  }

  // 6) Kalan karakterler: her biri havuzdan bağımsız seçilmiş sayılır
  covered.forEach((c) => { if (!c) bits += perChar })
  const H = Math.min(raw, bits)

  // Açıklamalar
  if (found.words.length) weaknesses.push({ key: 'dict', tr: `Sözlük kelimesi: ${found.words.join(', ')}. Saldırgan kelime listesiyle dener; harf harf değil.`, en: `Dictionary word: ${found.words.join(', ')}. Attackers try word lists, not letter by letter.` })
  if (found.years.length) weaknesses.push({ key: 'year', tr: `Yıl kalıbı: ${found.years.join(', ')}. Sadece ~128 olası yıl var.`, en: `Year pattern: ${found.years.join(', ')}. Only ~128 plausible years.` })
  if (found.seq.length) weaknesses.push({ key: 'seq', tr: `Ardışık dizi: ${found.seq.join(', ')}. Kurallı saldırılar bunu ilk dakikada dener.`, en: `Sequence: ${found.seq.join(', ')}. Rule-based attacks try these first.` })
  if (found.rep.length) weaknesses.push({ key: 'rep', tr: `Tekrar: ${found.rep.join(', ')}. Tekrarlanan karakter neredeyse bilgi taşımaz.`, en: `Repetition: ${found.rep.join(', ')}. Repeated characters add almost no information.` })
  if (found.leet) weaknesses.push({ key: 'leet', tr: 'Harf yerine rakam/sembol (@, 3, 0…) bilinen bir hile; araçlar bunu otomatik çözer.', en: 'Swapping letters for symbols (@, 3, 0…) is a known trick; tools undo it automatically.' })
  if (/^[A-ZÇĞİÖŞÜ][^A-ZÇĞİÖŞÜ]*[0-9!.?]*$/.test(pw) && len > 3) weaknesses.push({ key: 'shape', tr: 'Tahmin edilebilir şekil: Büyük harfle başla, sona rakam/ünlem ekle.', en: 'Predictable shape: capital first, digits or ! at the end.' })
  if (len < 10) weaknesses.push({ key: 'short', tr: `Kısa: ${len} karakter. Her eksik karakter süreyi katlarca kısaltır.`, en: `Short: ${len} characters. Every missing character divides the time many times over.` })
  if (classes.length === 1) weaknesses.push({ key: 'oneclass', tr: 'Tek karakter türü kullanılmış.', en: 'Only one character type.' })

  if (len >= 14) strengths.push({ key: 'long', tr: `Uzun: ${len} karakter. Güvenliğin en büyük kaldıracı uzunluktur.`, en: `Long: ${len} characters. Length is the biggest lever.` })
  if (classes.length >= 3) strengths.push({ key: 'mix', tr: `Karışık karakter türleri (havuz: ${pool}).`, en: `Mixed character types (pool: ${pool}).` })
  if (!found.words.length && !found.years.length && !found.seq.length && len >= 8) strengths.push({ key: 'nopattern', tr: 'Bilinen kelime, yıl ya da dizi bulunamadı.', en: 'No known word, year or sequence found.' })
  if (classes.includes('turkish')) strengths.push({ key: 'tr', tr: 'Türkçe karakter havuzu büyütüyor (bazı sistemler kabul etmeyebilir).', en: 'Turkish characters enlarge the pool (some systems may reject them).' })
  if (pw.split(/[-_ .]/).filter((w) => w.length >= 3).length >= 3 && len >= 16) strengths.push({ key: 'phrase', tr: 'Parola cümlesi yapısı: hem uzun hem hatırlanabilir.', en: 'Passphrase structure: long and memorable.' })

  return { len, pool, raw, H, classes, weaknesses, strengths, common: false }
}

// Saldırı senaryoları (tahmin / saniye)
export const SCENARIOS = [
  { key: 'online', rate: 1e2, tr: 'Çevrimiçi saldırı (hız sınırlı)', en: 'Online attack (rate-limited)', trRate: '100 deneme/sn', enRate: '100 guesses/s' },
  { key: 'gpu', rate: 1e10, tr: 'Dizüstü GPU (sızmış hash)', en: 'Laptop GPU (leaked hash)', trRate: '10 milyar/sn', enRate: '10 billion/s' },
  { key: 'cluster', rate: 1e13, tr: 'GPU kümesi / bot ağı', en: 'GPU cluster / botnet', trRate: '10 trilyon/sn', enRate: '10 trillion/s' },
]

// Ortalama kırılma süresi (log10 saniye): yarı arama uzayı / hız
export const crackLog10 = (H, rate) => (Math.max(H, 0) - 1) * Math.LOG10E * Math.LN2 - Math.log10(rate)

const UNIVERSE_LOG10 = Math.log10(4.35e17)
const YEAR_S = 31557600

export function formatCrack(ls, lang) {
  const en = lang === 'en'
  const nf = (v, d = 0) => v.toLocaleString(en ? 'en-US' : 'tr-TR', { maximumFractionDigits: d })
  if (ls < 0) return en ? 'instantly' : 'anında'
  if (ls > UNIVERSE_LOG10) return en ? 'longer than the age of the universe' : 'evrenin yaşından uzun'
  const s = Math.pow(10, ls)
  if (s < 60) return en ? `${nf(s)} second${Math.round(s) === 1 ? '' : 's'}` : `${nf(s)} saniye`
  if (s < 3600) return en ? `${nf(s / 60)} minutes` : `${nf(s / 60)} dakika`
  if (s < 86400) return en ? `${nf(s / 3600)} hours` : `${nf(s / 3600)} saat`
  if (s < YEAR_S) return en ? `${nf(s / 86400)} days` : `${nf(s / 86400)} gün`
  const y = s / YEAR_S
  if (y < 100) return en ? `${nf(y)} years` : `${nf(y)} yıl`
  if (y < 1000) return en ? `${nf(y / 100)} centuries` : `${nf(y / 100)} yüzyıl`
  if (y < 1e6) return en ? `${nf(y / 1e3, 1)} thousand years` : `${nf(y / 1e3, 1)} bin yıl`
  if (y < 1e9) return en ? `${nf(y / 1e6, 1)} million years` : `${nf(y / 1e6, 1)} milyon yıl`
  return en ? `${nf(y / 1e9, 1)} billion years` : `${nf(y / 1e9, 1)} milyar yıl`
}

// Güç seviyesi: efektif entropiye göre 0–4
export const levelOf = (H) => (H < 30 ? 0 : H < 45 ? 1 : H < 60 ? 2 : H < 80 ? 3 : 4)
const LEVELS = [
  { tr: 'Çok zayıf', en: 'Very weak', color: '#e0204f' },
  { tr: 'Zayıf', en: 'Weak', color: '#b0103a' },
  { tr: 'Orta', en: 'Fair', color: '#d4af37' },
  { tr: 'Güçlü', en: 'Strong', color: '#ffd966' },
  { tr: 'Çok güçlü', en: 'Very strong', color: '#2ed39a' },
]
const SEG_COLORS = ['#800020', '#b0103a', '#d4af37', '#ffd966', '#2ed39a']

const EXAMPLES = ['123456', 'elazig2026', 'Elazig2026!', 'korkusuz-kalem-dag-23', 'Xq9#vL2$pR7!mZ']

// Arka planda kayan kaba kuvvet denemeleri (sadece görsel)
const BF_CHARS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%&*'
function randomGuess(n) {
  let s = ''
  for (let i = 0; i < n; i++) s += BF_CHARS[Math.floor(Math.random() * BF_CHARS.length)]
  return s
}

export default function PasswordLab() {
  const { t, lang } = useLang()
  const reduced = useReducedMotion()
  const [pw, setPw] = useState('')
  const [show, setShow] = useState(false)
  const [guesses, setGuesses] = useState([])
  const [tries, setTries] = useState(0)
  const prevLevel = useRef(null)

  const a = useMemo(() => analyzePassword(pw), [pw])
  const has = pw.length > 0
  const level = has ? levelOf(a.H) : null
  const worstLs = crackLog10(a.H, SCENARIOS[2].rate)

  // Seviye değişince ses
  useEffect(() => {
    if (!has) { prevLevel.current = null; return }
    if (prevLevel.current !== null && prevLevel.current !== level) {
      sfx.click()
      if (level === 0) sfx.alarm()
      if (level === 4) sfx.success()
    }
    prevLevel.current = level
  }, [level, has])

  // Kaba kuvvet akışı: yazarken sabit hızda deneme satırları
  useEffect(() => {
    if (!has || reduced) { setGuesses([]); return undefined }
    const n = Math.min(Math.max(pw.length, 4), 18)
    const id = setInterval(() => {
      setGuesses((g) => [randomGuess(n), ...g].slice(0, 9))
      setTries((x) => x + 1)
    }, 90)
    return () => clearInterval(id)
  }, [has, pw.length, reduced])

  const nf = (v, d = 1) => v.toLocaleString(lang === 'en' ? 'en-US' : 'tr-TR', { maximumFractionDigits: d, minimumFractionDigits: d })

  return (
    <section id="parola" className="relative px-6 py-24 md:px-12 md:py-32">
      <div className="mx-auto max-w-6xl">
        {/* Başlık bloğu */}
        <div className="max-w-2xl">
          <p className="kicker">{t('SİMÜLASYON 08 — PAROLA', 'SIMULATION 08 — PASSWORD')}</p>
          <div className="mt-4 h-px w-16 bg-gold/60" />
          <h2 className="display mt-6 text-4xl md:text-6xl">
            {lang === 'en' ? <>How fast does your password <em>fall?</em></> : <>Parolan kaç saniyede <em>düşer?</em></>}
          </h2>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-paper/80 md:text-lg">
            {t('Bir parola yaz; model örüntüleri çıkarsın, efektif entropiyi hesaplasın ve üç farklı saldırganın onu ne kadar sürede kıracağını göstersin.',
              'Type a password; the model extracts patterns, computes effective entropy and shows how long three different attackers would need.')}
          </p>
        </div>

        <div className="mt-14 grid gap-8 md:grid-cols-12">
          {/* Sol: giriş */}
          <div className="md:col-span-5">
            <div className="panel hud relative overflow-hidden p-6">
              {/* Kaba kuvvet akışı */}
              {guesses.length > 0 && (
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden px-6 pt-20 font-mono text-xs leading-5 text-gold/15">
                  {guesses.map((g, i) => (
                    <div key={`${tries}-${i}`} style={{ opacity: 1 - i / 10 }}>{g}</div>
                  ))}
                </div>
              )}
              <div className="relative">
                <label htmlFor="pw-input" className="kicker">{t('PAROLA', 'PASSWORD')}</label>
                <div className="mt-3 flex items-stretch border border-gold/40 bg-ink/70 focus-within:border-gold-2">
                  <input
                    id="pw-input"
                    type={show ? 'text' : 'password'}
                    value={pw}
                    onChange={(e) => setPw(e.target.value)}
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="off"
                    spellCheck={false}
                    placeholder={t('bir parola dene…', 'try a password…')}
                    className="min-h-14 w-full min-w-0 bg-transparent px-4 font-mono text-lg tracking-wider text-paper placeholder:text-mute/60 focus:outline-none md:text-xl"
                  />
                  <button
                    type="button"
                    onClick={() => setShow((v) => !v)}
                    className="shrink-0 border-l border-gold/30 px-4 font-mono text-[11px] tracking-[0.18em] text-gold hover:text-gold-2"
                    aria-pressed={show}
                  >
                    {show ? t('GİZLE', 'HIDE') : t('GÖSTER', 'SHOW')}
                  </button>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-mute">
                  {t('Parolan bu sayfadan çıkmaz; hesap tamamen tarayıcında yapılır. Yine de gerçek parolanı yazma — benzerini dene.',
                    'Your password never leaves this page; everything runs in your browser. Still, don’t type your real one — try something similar.')}
                </p>

                <p className="kicker mt-6 !text-mute">{t('ÖRNEKLER', 'EXAMPLES')}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {EXAMPLES.map((ex) => (
                    <button
                      key={ex}
                      type="button"
                      onClick={() => { setPw(ex); setShow(true) }}
                      className={`min-h-11 border px-3 font-mono text-xs transition-colors ${pw === ex ? 'border-gold-2 bg-gold/15 text-gold-2' : 'border-line text-paper/80 hover:border-gold hover:text-gold-2'}`}
                    >
                      {ex}
                    </button>
                  ))}
                </div>

                {has && (
                  <div className="mt-6 grid grid-cols-3 gap-3 border-t border-line pt-4 font-mono text-xs">
                    <div><p className="text-mute">{t('UZUNLUK', 'LENGTH')}</p><p className="mt-1 text-base text-paper tabular-nums">{a.len}</p></div>
                    <div><p className="text-mute">{t('HAVUZ', 'POOL')}</p><p className="mt-1 text-base text-paper tabular-nums">{a.pool}</p></div>
                    <div><p className="text-mute">{t('HAM ENTROPİ', 'RAW BITS')}</p><p className="mt-1 text-base text-paper tabular-nums">{nf(a.raw)}</p></div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Sağ: sonuç */}
          <div className="md:col-span-7">
            <div className="panel hud p-6 md:p-8">
              {!has ? (
                <div className="flex min-h-[320px] flex-col items-start justify-center">
                  <p className="kicker">{t('BEKLENİYOR', 'WAITING')}</p>
                  <p className="display mt-4 text-3xl text-paper/70 md:text-4xl">{t('Bir parola yaz ya da örnek seç.', 'Type a password or pick an example.')}</p>
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-baseline justify-between gap-3">
                    <p className="kicker">{t('EN KÖTÜ SENARYO · GPU KÜMESİ', 'WORST CASE · GPU CLUSTER')}</p>
                    <p className="font-mono text-xs tabular-nums text-gold-2">
                      {t('EFEKTİF ENTROPİ', 'EFFECTIVE ENTROPY')} {nf(a.H)} bit
                    </p>
                  </div>
                  <motion.p
                    key={formatCrack(worstLs, lang)}
                    initial={reduced ? false : { opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5, ease: EASE }}
                    className="display mt-4 text-4xl md:text-6xl"
                    style={{ color: LEVELS[level].color }}
                  >
                    {formatCrack(worstLs, lang)}
                  </motion.p>

                  {/* Güç ölçeği */}
                  <div className="mt-6">
                    <div className="grid grid-cols-5 gap-1.5">
                      {SEG_COLORS.map((c, i) => (
                        <motion.div
                          key={i}
                          className="h-2"
                          animate={{ backgroundColor: i <= level ? c : 'rgba(58,49,112,0.6)', boxShadow: i <= level ? `0 0 14px ${c}` : '0 0 0 transparent' }}
                          transition={{ duration: 0.4 }}
                        />
                      ))}
                    </div>
                    <p className="mt-2 font-mono text-xs tracking-[0.18em]" style={{ color: LEVELS[level].color }}>
                      {t(LEVELS[level]).toLocaleUpperCase(lang === 'en' ? 'en-US' : 'tr-TR')}
                    </p>
                  </div>

                  {/* Senaryolar: logaritmik çubuk */}
                  <div className="mt-8 space-y-5">
                    {SCENARIOS.map((sc) => {
                      const ls = crackLog10(a.H, sc.rate)
                      const pct = Math.min(Math.max((ls + 1) / 21, 0.015), 1) * 100
                      const col = ls < 0 ? '#e0204f' : ls < Math.log10(86400) ? '#b0103a' : ls < Math.log10(YEAR_S * 100) ? '#d4af37' : '#2ed39a'
                      return (
                        <div key={sc.key}>
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <p className="text-sm text-paper/90">{t(sc.tr, sc.en)} <span className="font-mono text-xs text-mute">· {t(sc.trRate, sc.enRate)}</span></p>
                            <p className="font-mono text-sm tabular-nums" style={{ color: col }}>{formatCrack(ls, lang)}</p>
                          </div>
                          <div className="relative mt-2 h-1.5 bg-line/60">
                            <motion.div
                              className="absolute inset-y-0 left-0"
                              style={{ backgroundColor: col, boxShadow: `0 0 12px ${col}` }}
                              initial={false}
                              animate={{ width: `${pct}%` }}
                              transition={{ duration: reduced ? 0 : 0.7, ease: EASE }}
                            />
                          </div>
                        </div>
                      )
                    })}
                    <p className="font-mono text-[10px] tracking-[0.15em] text-mute">
                      {t('ÖLÇEK LOGARİTMİK · 1 SN → 10²⁰ SN · SÜRE = 2^(H−1) / HIZ', 'LOG SCALE · 1 S → 10²⁰ S · TIME = 2^(H−1) / RATE')}
                    </p>
                  </div>
                </>
              )}
            </div>

            {/* Neden? */}
            {has && (
              <div className="mt-8">
                <p className="kicker">{t('NEDEN?', 'WHY?')}</p>
                <ul className="mt-3">
                  {a.weaknesses.map((w) => (
                    <li key={w.key} className="flex gap-3 border-t border-line py-3 text-sm leading-relaxed text-paper/85">
                      <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-danger shadow-[0_0_10px_#e0204f]" />
                      <span>{t(w)}</span>
                    </li>
                  ))}
                  {a.strengths.map((s) => (
                    <li key={s.key} className="flex gap-3 border-t border-line py-3 text-sm leading-relaxed text-paper/85">
                      <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-safe shadow-[0_0_10px_#2ed39a]" />
                      <span>{t(s)}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-4 border-t border-gold/40 pt-4">
                  <p className="kicker">{t('ÖNERİ', 'ADVICE')}</p>
                  <ul className="mt-2 space-y-1.5 text-sm text-paper/85">
                    <li>{t('— 4 rastgele kelimelik bir parola cümlesi kullan (ör. “kalem-bulut-çınar-tepsi”).', '— Use a passphrase of 4 random words (e.g. “pencil-cloud-maple-tray”).')}</li>
                    <li>{t('— Her site için farklı parola: bir parola yöneticisi bunu kolaylaştırır.', '— A different password per site: a password manager makes it easy.')}</li>
                    <li>{t('— MFA aç: parola sızsa bile tek başına yetmez.', '— Turn on MFA: a leaked password alone is no longer enough.')}</li>
                  </ul>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
