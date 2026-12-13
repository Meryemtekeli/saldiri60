// PhishGuard AI — Meryem'in "AI-Based Phishing Detection & Risk Analysis" projesinin
// tarayıcıya taşınmış hâli. URL özellik çıkarımı (Zelal'in url_features.py, 21 özellik)
// Python ile birebir aynı mantıkla yazıldı; Random Forest (40 ağaç, derinlik ≤10)
// projenin 51.044 URL'lik veri setiyle eğitilip JSON olarak dışa aktarıldı.

const CC2 = new Set(['com', 'net', 'org', 'edu', 'gov', 'co', 'ac', 'gen', 'bel', 'k12', 'av', 'bbs', 'biz', 'info', 'mil', 'name', 'pol', 'tel', 'web', 'or', 'ne', 'go'])
const SUS = ['login', 'verify', 'secure', 'update', 'account', 'banking', 'confirm', 'password', 'signin', 'paypal', 'ebay', 'webscr', 'cmd', 'submit', 'redirect', 'click', 'download', 'free', 'bonus', 'winner', 'urgent', 'suspend', 'limited', 'expire', 'alert', 'customer', 'support', 'service']
const SHORT = ['bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'ow.ly', 'is.gd', 'buff.ly', 'short.link']
const TRUST = ['.edu.tr', '.gov.tr', '.edu', '.gov', '.mil', '.ac.uk', '.edu.au', '.ac.jp']

export const FEATURE_KEYS = ['url_length', 'has_https', 'has_at', 'dash_count', 'has_ip', 'subdomain_count', 'special_char_count', 'has_port', 'digit_count', 'has_redirect', 'suspicious_keyword_count', 'domain_length', 'is_suspicious_tld', 'path_length', 'url_entropy', 'is_shortened', 'dot_count', 'digit_ratio', 'has_double_extension', 'https_in_domain', 'is_trusted_tld']

export const FEATURE_LABELS = {
  url_length: { tr: 'URL uzunluğu', en: 'URL length' },
  has_https: { tr: 'HTTPS', en: 'HTTPS' },
  has_at: { tr: '"@" işareti', en: '"@" sign' },
  dash_count: { tr: 'Tire sayısı', en: 'Dash count' },
  has_ip: { tr: 'IP adresi', en: 'IP address' },
  subdomain_count: { tr: 'Alt alan sayısı', en: 'Subdomain count' },
  special_char_count: { tr: 'Özel karakter (?=&%#)', en: 'Special chars (?=&%#)' },
  has_port: { tr: 'Port numarası', en: 'Port number' },
  digit_count: { tr: 'Rakam sayısı', en: 'Digit count' },
  has_redirect: { tr: 'Yönlendirme (//)', en: 'Redirect (//)' },
  suspicious_keyword_count: { tr: 'Şüpheli kelime', en: 'Suspicious keywords' },
  domain_length: { tr: 'Alan adı uzunluğu', en: 'Domain length' },
  is_suspicious_tld: { tr: 'Şüpheli uzantı', en: 'Suspicious TLD' },
  path_length: { tr: 'Yol uzunluğu', en: 'Path length' },
  url_entropy: { tr: 'Entropi', en: 'Entropy' },
  is_shortened: { tr: 'Kısaltılmış link', en: 'Shortened link' },
  dot_count: { tr: 'Nokta sayısı', en: 'Dot count' },
  digit_ratio: { tr: 'Rakam oranı', en: 'Digit ratio' },
  has_double_extension: { tr: 'Çift uzantı', en: 'Double extension' },
  https_in_domain: { tr: '"https" alan adında', en: '"https" in domain' },
  is_trusted_tld: { tr: 'Güvenilir uzantı', en: 'Trusted TLD' },
}

function parse(url) {
  const m = url.match(/^([a-zA-Z][a-zA-Z0-9+.-]*):/)
  const scheme = m ? m[1].toLowerCase() : ''
  let rest = m ? url.slice(m[0].length) : url
  let netloc = ''
  let path = rest
  if (rest.startsWith('//')) {
    const r2 = rest.slice(2)
    let i = r2.length
    for (const ch of '/?#') {
      const j = r2.indexOf(ch)
      if (j !== -1 && j < i) i = j
    }
    netloc = r2.slice(0, i)
    path = r2.slice(i)
  }
  for (const ch of '?#') {
    const j = path.indexOf(ch)
    if (j !== -1) path = path.slice(0, j)
  }
  const hostport = netloc.split('@').pop()
  let host = hostport
  let port = null
  const pm = hostport.match(/^(.*):(\d+)$/)
  if (pm) { host = pm[1]; port = parseInt(pm[2], 10) }
  return { scheme, netloc, host: host.toLowerCase(), port, path }
}

export function splitDomain(url, host) {
  let h = host
  if (!h) h = url.split('@').pop().split(/[/?#:]/, 1)[0].toLowerCase()
  if (/^(\d{1,3}\.){3}\d{1,3}$/.test(h)) return { sub: '', dom: h, suf: '' }
  const parts = h.split('.').filter(Boolean)
  if (parts.length < 2) return { sub: '', dom: h, suf: '' }
  if (parts.length >= 3 && parts[parts.length - 1].length === 2 && CC2.has(parts[parts.length - 2])) {
    return { sub: parts.slice(0, -3).join('.'), dom: parts[parts.length - 3], suf: parts.slice(-2).join('.') }
  }
  return { sub: parts.slice(0, -2).join('.'), dom: parts[parts.length - 2], suf: parts[parts.length - 1] }
}

function entropy(t) {
  if (!t) return 0
  const c = new Map()
  for (const ch of t) c.set(ch, (c.get(ch) || 0) + 1)
  const n = [...t].length
  let e = 0
  for (const v of c.values()) { const p = v / n; e -= p * Math.log2(p) }
  return e
}

const r4 = (x) => Math.round(x * 1e4) / 1e4
const count = (s, sub) => s.split(sub).length - 1
const isDigit = (c) => /\p{Nd}/u.test(c)

export function extractFeatures(url) {
  const { scheme, host, port, path } = parse(url)
  const { sub, dom, suf } = splitDomain(url, host)
  const hasIp = /(\d{1,3}\.){3}\d{1,3}/.test(url) ? 1 : 0
  const low = url.toLowerCase()
  const chars = [...url]
  const digits = chars.filter(isDigit).length
  const hostForTrust = host || splitDomain(url, '').dom
  const f = {
    url_length: chars.length,
    has_https: scheme === 'https' ? 1 : 0,
    has_at: url.includes('@') ? 1 : 0,
    dash_count: count(url, '-'),
    has_ip: hasIp,
    subdomain_count: hasIp ? 0 : (sub ? sub.split('.').length : 0),
    special_char_count: [...'?=&%#'].reduce((a, c) => a + count(url, c), 0),
    has_port: port ? 1 : 0,
    digit_count: digits,
    has_redirect: path.includes('//') ? 1 : 0,
    suspicious_keyword_count: SUS.filter((w) => low.includes(w)).length,
    domain_length: [...dom].length,
    is_suspicious_tld: ['xyz', 'tk', 'ml', 'ga', 'cf'].includes(suf) ? 1 : 0,
    path_length: [...path].length,
    url_entropy: r4(entropy(url)),
    is_shortened: SHORT.some((s) => low.includes(s)) ? 1 : 0,
    dot_count: count(url, '.'),
    digit_ratio: chars.length ? r4(digits / chars.length) : 0,
    has_double_extension: /\.(com|net|org|edu|gov|verify|secure)\./.test(low) ? 1 : 0,
    https_in_domain: dom.includes('https') || sub.includes('https') ? 1 : 0,
    is_trusted_tld: TRUST.some((t) => hostForTrust.endsWith(t) || ('.' + suf).endsWith(t)) ? 1 : 0,
  }
  return { vector: FEATURE_KEYS.map((k) => f[k]), map: f }
}

// Random Forest çıkarımı: her ağaç yaprak olasılığı döndürür, ortalaması sınıf olasılığıdır
function treeProb(tree, x) {
  let n = 0
  while (tree.l[n] !== -1) n = x[tree.f[n]] <= tree.t[n] ? tree.l[n] : tree.r[n]
  return tree.p[n]
}

export function rfPredict(model, x) {
  let s = 0
  for (const tr of model.rf) s += treeProb(tr, x)
  return s / model.rf.length
}

// Açıklama: aynı veriyle eğitilmiş lojistik regresyonun standardize katkıları (w·z)
export function lrExplain(model, x) {
  const { mean, scale, coef, intercept } = model.lr
  const contrib = FEATURE_KEYS.map((k, i) => ({ key: k, value: x[i], w: coef[i] * ((x[i] - mean[i]) / (scale[i] || 1)) }))
  const z = intercept + contrib.reduce((a, c) => a + c.w, 0)
  return { z, p: 1 / (1 + Math.exp(-z)), contrib: contrib.sort((a, b) => Math.abs(b.w) - Math.abs(a.w)) }
}

let cache = null
export function loadModel() {
  if (!cache) cache = fetch('/models/phishguard-rf.json').then((r) => r.json())
  return cache
}
