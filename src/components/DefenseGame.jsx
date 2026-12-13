import { useCallback, useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { useLang } from '../lib/i18n'
import { sfx } from '../lib/sound'

const DURATION = 30 // saniye
const MAX_LIVES = 3
const COMBO_WINDOW = 1200 // ms: bu sürede art arda engelleme kombo sayılır
const MAX_MULT = 5
const TYPES = [
  { kind: 'phish', label: { tr: 'OLTALAMA', en: 'PHISHING' }, color: '#ff2d55' },
  { kind: 'ddos', label: { tr: 'DDOS', en: 'DDOS' }, color: '#d4af37' },
  { kind: 'malware', label: { tr: 'ZARARLI', en: 'MALWARE' }, color: '#9b6bff' },
  { kind: 'scan', label: { tr: 'PORT TARAMA', en: 'PORT SCAN' }, color: '#ffd966' },
]
const WAVES = [
  { from: 0, name: { tr: 'DALGA 1', en: 'WAVE 1' }, banner: { tr: 'Dalga 1', en: 'Wave 1' }, interval: 820, speed: 1, burst: 1 },
  { from: 10, name: { tr: 'DALGA 2', en: 'WAVE 2' }, banner: { tr: 'Dalga 2', en: 'Wave 2' }, interval: 560, speed: 1.35, burst: 1 },
  { from: 20, name: { tr: 'DALGA 3 — BOT AĞI', en: 'WAVE 3 — BOTNET' }, banner: { tr: 'Dalga 3 · Bot ağı', en: 'Wave 3 · Botnet' }, interval: 700, speed: 1.55, burst: 3 },
]
const TITLES = [
  { min: 90, tr: 'Siber Kalkan', en: 'Cyber Shield' },
  { min: 70, tr: 'SOC Uzmanı', en: 'SOC Specialist' },
  { min: 40, tr: 'Analist', en: 'Analyst' },
  { min: 0, tr: 'Stajyer', en: 'Intern' },
]
// Savunma yetenekleri: bekleme (cd) ve etki süresi (dur) ms cinsinden
const ABILITIES = [
  { id: 'fw', key: '1', name: { tr: 'Güvenlik Duvarı', en: 'Firewall' }, cd: 10000, dur: 3000 },
  { id: 'ips', key: '2', name: { tr: 'IPS / IDS', en: 'IPS / IDS' }, cd: 8000, dur: 400 },
  { id: 'ta', key: '3', name: { tr: 'Trafik Analizi', en: 'Traffic Analysis' }, cd: 12000, dur: 4000 },
  { id: 'hp', key: '4', name: { tr: 'Bal Küpü', en: 'Honeypot' }, cd: 15000, dur: 5000 },
  { id: 'ad', key: '5', name: { tr: 'Anomali Tespiti', en: 'Anomaly Detection' }, cd: 14000, dur: 3000 },
]
const ABILITY_IDS = ABILITIES.map((a) => a.id)

function AbilityIcon({ id }) {
  const common = { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, 'aria-hidden': true }
  if (id === 'fw') return (<svg {...common}><rect x="3" y="5" width="18" height="14" /><path d="M3 9.7h18M3 14.3h18M9 5v4.7M15 5v4.7M6 9.7v4.6M12 9.7v4.6M18 9.7v4.6M9 14.3V19M15 14.3V19" /></svg>)
  if (id === 'ips') return (<svg {...common}><path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6l7-3z" /><path d="M9 12l2 2 4-4" /></svg>)
  if (id === 'ta') return (<svg {...common}><circle cx="10.5" cy="10.5" r="6" /><path d="M15 15l5.5 5.5" /><path d="M7 11l2-2 2 3 2-2" /></svg>)
  if (id === 'hp') return (<svg {...common}><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z" /><path d="M12 12l8-4.5M12 12L4 7.5M12 12v9" /></svg>)
  return (<svg {...common}><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="4.5" /><path d="M12 12l6-6" /><circle cx="12" cy="12" r="1" fill="currentColor" /></svg>)
}

const BEST_KEY = 'saldiri60-best'
const EASE = [0.22, 1, 0.36, 1]
const TAU = Math.PI * 2

function readBest() {
  try { return Number(localStorage.getItem(BEST_KEY)) || 0 } catch { return 0 }
}
function writeBest(v) {
  try { localStorage.setItem(BEST_KEY, String(v)) } catch { /* depolama kapalı olabilir */ }
}
const titleFor = (pct) => TITLES.find((x) => pct >= x.min)
const waveIndexFor = (elapsed) => (elapsed >= 20 ? 2 : elapsed >= 10 ? 1 : 0)

function newGame() {
  return {
    packets: [], particles: [], rings: [], shocks: [], floaters: [],
    score: 0, lives: MAX_LIVES, blocked: 0, total: 0, start: 0, lastSpawn: 0, nextId: 0,
    combo: 0, lastBlock: -1e9, wave: -1, banner: null, shake: 0,
    // Yetenekler: hazır olma zamanı, etki bitişleri, tuzak, lazerler, tehdit geçmişi
    cd: { fw: 0, ips: 0, ta: 0, hp: 0, ad: 0 },
    cdNote: { fw: true, ips: true, ta: true, hp: true, ad: true },
    fwUntil: 0, ipsUntil: 0, taUntil: 0, adUntil: 0, hp: null,
    lasers: [], lastHit: -1e9, threat: 0, hist: [],
  }
}

// Bir paketi engelle: elle (kombo artar) ya da yetenekle (sabit puan)
function blockPacket(g, idx, { combo = true, pts: fixedPts = 10, label = null, color = '#ffd966' } = {}, mobile = false, lang = 'tr') {
  const [p] = g.packets.splice(idx, 1)
  if (!p) return
  const now = performance.now()
  let pts = fixedPts
  let mult = 1
  if (combo) {
    g.combo = now - g.lastBlock < COMBO_WINDOW ? g.combo + 1 : 1
    g.lastBlock = now
    mult = Math.min(MAX_MULT, g.combo)
    pts = 10 * mult
  }
  g.score += pts
  g.blocked += 1
  g.total += 1
  g.rings.push({ x: p.x, y: p.y, t: 0 })
  const n = mobile ? 11 : 22
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU
    const sp = 80 + Math.random() * 220
    g.particles.push({
      x: p.x, y: p.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      life: 0.7 + Math.random() * 0.3, size: 2 + Math.random() * 2.5,
      color: Math.random() < 0.5 ? p.color : '#ffd966',
    })
  }
  g.floaters.push({ x: p.x, y: p.y - 18, t: 0, text: label || `+${pts}`, color, font: '700 16px "IBM Plex Mono", monospace' })
  if (combo && mult >= 2) {
    g.floaters.push({ x: p.x, y: p.y - 40, t: 0, text: `x${mult} ${lang === 'en' ? 'COMBO' : 'KOMBO'}`, color: '#ff2d55', font: '700 13px "IBM Plex Mono", monospace' })
  }
  return { p, mult }
}

// Kalkanın rengi can azaldıkça altından bordoya kayar
const shieldColor = (lives) => (lives >= 3 ? '#ffd966' : lives === 2 ? '#f0913a' : '#e0204f')

// Saldırı türüne göre ikon: zarf (oltalama), üçgen küme (DDoS), dikenli virüs (zararlı), elmas (tarama)
function drawIcon(ctx, kind, x, y, s) {
  ctx.beginPath()
  if (kind === 'phish') {
    ctx.rect(x - s, y - s * 0.7, s * 2, s * 1.4)
    ctx.moveTo(x - s, y - s * 0.7)
    ctx.lineTo(x, y + s * 0.15)
    ctx.lineTo(x + s, y - s * 0.7)
    ctx.stroke()
    return
  }
  if (kind === 'ddos') {
    const tri = (tx, ty, ts) => {
      ctx.moveTo(tx, ty - ts)
      ctx.lineTo(tx + ts * 0.87, ty + ts * 0.5)
      ctx.lineTo(tx - ts * 0.87, ty + ts * 0.5)
      ctx.closePath()
    }
    tri(x, y - s * 0.55, s * 0.55)
    tri(x - s * 0.6, y + s * 0.45, s * 0.55)
    tri(x + s * 0.6, y + s * 0.45, s * 0.55)
    ctx.fill()
    return
  }
  if (kind === 'malware') {
    ctx.arc(x, y, s * 0.62, 0, TAU)
    ctx.fill()
    ctx.beginPath()
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU
      ctx.moveTo(x + Math.cos(a) * s * 0.62, y + Math.sin(a) * s * 0.62)
      ctx.lineTo(x + Math.cos(a) * s * 1.15, y + Math.sin(a) * s * 1.15)
    }
    ctx.stroke()
    return
  }
  // scan: elmas
  ctx.moveTo(x, y - s * 1.1)
  ctx.lineTo(x + s * 0.8, y)
  ctx.lineTo(x, y + s * 1.1)
  ctx.lineTo(x - s * 0.8, y)
  ctx.closePath()
  ctx.fill()
}

// Arka plan katmanı: lacivert zemin, bordo-mor ışık ve düzenli altın nokta matrisi (her karede değil, boyut değişince çizilir)
function paintBackground(w, h, dpr) {
  const c = document.createElement('canvas')
  c.width = Math.round(w * dpr)
  c.height = Math.round(h * dpr)
  const b = c.getContext('2d')
  b.setTransform(dpr, 0, 0, dpr, 0, 0)
  const cx = w / 2, cy = h / 2
  b.fillStyle = 'rgba(6, 11, 28, 0.78)'
  b.fillRect(0, 0, w, h)
  const glow = b.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.7)
  glow.addColorStop(0, 'rgba(128, 0, 32, 0.45)')
  glow.addColorStop(0.4, 'rgba(123, 79, 214, 0.2)')
  glow.addColorStop(1, 'rgba(6, 11, 28, 0)')
  b.fillStyle = glow
  b.fillRect(0, 0, w, h)
  const step = 22
  const maxR = Math.hypot(cx, cy)
  for (let y = (cy % step); y < h; y += step) {
    for (let x = (cx % step); x < w; x += step) {
      const d = Math.hypot(x - cx, y - cy)
      const a = 0.05 + 0.3 * Math.max(0, 1 - d / (maxR * 0.85)) ** 2
      b.fillStyle = `rgba(212, 175, 55, ${a.toFixed(3)})`
      b.fillRect(x - 0.8, y - 0.8, 1.6, 1.6)
    }
  }
  return c
}

function makeStars(n) {
  return Array.from({ length: n }, () => ({
    a: Math.random() * TAU,
    r: 0.15 + Math.random() * 0.85,
    size: 0.6 + Math.random() * 1.4,
    phase: Math.random() * TAU,
    gold: Math.random() < 0.55,
  }))
}

export default function DefenseGame() {
  const { t, lang } = useLang()
  const reduce = useReducedMotion()
  const wrapRef = useRef(null)
  const canvasRef = useRef(null)
  const rafRef = useRef(0)
  const sizeRef = useRef({ w: 0, h: 0, dpr: 1, mobile: false })
  const bgRef = useRef(null)
  const starsRef = useRef([])
  const gameRef = useRef(newGame())
  const phaseRef = useRef('idle')
  const lastHudRef = useRef(0)
  const langRef = useRef(lang)
  const reduceRef = useRef(reduce)

  const [phase, setPhase] = useState('idle') // idle | playing | over
  const [hud, setHud] = useState({ time: DURATION, lives: MAX_LIVES, score: 0, mult: 1, wave: 0 })
  const [result, setResult] = useState(null)
  const [best, setBest] = useState(0)
  const initialOps = () => ({ abil: ABILITIES.map(() => ({ f: 1, active: false })), threat: 0, gbps: '0.0', hist: [], alarm: false, warn: false })
  const [ops, setOps] = useState(initialOps)
  const lastOpsRef = useRef(0)

  useEffect(() => { langRef.current = lang }, [lang])
  useEffect(() => { reduceRef.current = reduce }, [reduce])
  useEffect(() => { setBest(readBest()) }, [])

  // Canvas'ı kapsayıcıya ve ekran yoğunluğuna göre boyutlandır; sabit arka planı bir kez çiz
  useEffect(() => {
    const resize = () => {
      const wrap = wrapRef.current
      const canvas = canvasRef.current
      if (!wrap || !canvas) return
      const mobile = window.innerWidth < 768
      const w = wrap.clientWidth
      const h = mobile ? Math.round(window.innerHeight * 0.7) : 600
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      canvas.style.width = `${w}px`
      canvas.style.height = `${h}px`
      sizeRef.current = { w, h, dpr, mobile }
      bgRef.current = paintBackground(w, h, dpr)
      starsRef.current = makeStars(mobile ? 75 : 150)
    }
    resize()
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [])

  const finish = useCallback(() => {
    const g = gameRef.current
    phaseRef.current = 'over'
    const pct = g.total ? Math.round((g.blocked / g.total) * 100) : 0
    const prevBest = readBest()
    const isBest = g.score > prevBest
    if (isBest) { writeBest(g.score); setBest(g.score) }
    if (pct >= 70) sfx.success()
    else sfx.alarm()
    setResult({ score: g.score, blocked: g.blocked, total: g.total, pct, title: titleFor(pct), isBest })
    setHud((h) => ({ ...h, time: 0, lives: g.lives, score: g.score, mult: 1 }))
    setPhase('over')
  }, [])

  // Ana döngü: oyun durumu ref'lerde, React yalnızca HUD için seyrek güncellenir
  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    let prev = performance.now()
    let sweepA = 0 // radar tarama açısı (Anomali Tespiti'nde 3x hızlanır)

    const spawnOne = (elapsed, wave) => {
      const { w, h } = sizeRef.current
      const g = gameRef.current
      const side = Math.floor(Math.random() * 4)
      const r = Math.random()
      const pos = [
        { x: r * w, y: -16 },
        { x: w + 16, y: r * h },
        { x: r * w, y: h + 16 },
        { x: -16, y: r * h },
      ][side]
      const type = TYPES[Math.floor(Math.random() * TYPES.length)]
      const base = Math.min(w, h) / 6.5
      const speed = (base + elapsed * (base / 30)) * wave.speed * (0.85 + Math.random() * 0.3)
      g.packets.push({ id: g.nextId++, x: pos.x, y: pos.y, speed, lit: 0, trail: [], spin: Math.random() * TAU, ...type })
    }

    const spawn = (now, elapsed, wave) => {
      const g = gameRef.current
      if (now - g.lastSpawn < wave.interval) return
      g.lastSpawn = now
      // Bot ağı dalgasında aynı anda birden çok paket gelir
      const n = wave.burst > 1 ? 2 + Math.floor(Math.random() * wave.burst) : 1
      for (let i = 0; i < n; i++) spawnOne(elapsed, wave)
    }

    const loop = (now) => {
      const dt = Math.min((now - prev) / 1000, 0.05)
      prev = now
      const { w, h, dpr, mobile } = sizeRef.current
      const g = gameRef.current
      const still = reduceRef.current
      const playing = phaseRef.current === 'playing'
      const coreR = Math.max(18, Math.min(w, h) * 0.05)
      const maxDist = Math.hypot(w, h) / 2

      // Kalkan sarsıntısı: isabette kısa titreme
      g.shake = Math.max(0, g.shake - dt * 3)
      const sh = still ? 0 : g.shake * 6
      const cx = w / 2 + (sh ? (Math.random() - 0.5) * sh : 0)
      const cy = h / 2 + (sh ? (Math.random() - 0.5) * sh : 0)

      if (playing) {
        const elapsed = (now - g.start) / 1000
        const wi = waveIndexFor(elapsed)
        if (wi !== g.wave) {
          g.wave = wi
          g.banner = { text: WAVES[wi].banner, t: 0 }
          if (wi > 0) sfx.whoosh()
        }
        spawn(now, elapsed, WAVES[wi])

        const fwOn = now < g.fwUntil
        const taOn = now < g.taUntil
        const hpOn = g.hp && now < g.hp.until
        if (g.hp && !hpOn) g.hp = null
        const fwR = coreR * 3.2
        for (let i = g.packets.length - 1; i >= 0; i--) {
          const p = g.packets[i]
          const cdx = w / 2 - p.x
          const cdy = h / 2 - p.y
          const distC = Math.hypot(cdx, cdy)
          // Güvenlik Duvarı: kalkan halkasına değen paket otomatik engellenir (kombo artmaz)
          if (fwOn && distC < fwR) {
            blockPacket(g, i, { combo: false, pts: 10 }, mobile, langRef.current)
            sfx.block()
            continue
          }
          if (distC < coreR * 1.2) {
            g.packets.splice(i, 1)
            g.lives -= 1
            g.total += 1
            g.combo = 0
            g.lastHit = now
            g.shocks.push({ t: 0 })
            g.shake = 1
            sfx.hit()
            continue
          }
          // Bal Küpü açıksa paketler tuzağa yönelir
          const tx = hpOn ? g.hp.x : w / 2
          const ty = hpOn ? g.hp.y : h / 2
          const dx = tx - p.x
          const dy = ty - p.y
          const dist = Math.hypot(dx, dy) || 1
          if (hpOn && dist < 20) {
            blockPacket(g, i, { combo: false, pts: 5, label: langRef.current === 'en' ? 'TRAP +5' : 'TUZAK +5', color: '#9b6bff' }, mobile, langRef.current)
            continue
          }
          p.trail.push({ x: p.x, y: p.y })
          if (p.trail.length > 14) p.trail.shift()
          // Hedefe yaklaştıkça hızlanır
          const accel = 1 + 0.7 * (1 - Math.min(1, distC / maxDist))
          const slow = taOn ? 0.5 : 1
          p.x += (dx / dist) * p.speed * accel * slow * dt
          p.y += (dy / dist) * p.speed * accel * slow * dt
          p.spin += dt * 1.5
          p.lit = Math.max(0, p.lit - dt * 1.6)
          p.near = !hpOn && distC < coreR * 4.5
        }

        // Bekleme süresi dolan yetenek için kısa sinyal
        for (const id of ABILITY_IDS) {
          if (!g.cdNote[id] && now >= g.cd[id]) { g.cdNote[id] = true; sfx.tick() }
        }

        // Tehdit seviyesi: paket sayısı + merkeze yakınlık
        let close = 0
        for (const p of g.packets) close += Math.max(0, 1 - Math.hypot(p.x - w / 2, p.y - h / 2) / maxDist) ** 2
        g.threat = Math.min(100, Math.round(g.packets.length * 4 + close * 28))

        // Paneller ve yetenek butonları: saniyede en fazla 4 güncelleme
        if (now - lastOpsRef.current > 250) {
          lastOpsRef.current = now
          g.hist.push(g.threat)
          if (g.hist.length > 30) g.hist.shift()
          const untils = { fw: g.fwUntil, ips: g.ipsUntil, ta: g.taUntil, hp: g.hp ? g.hp.until : 0, ad: g.adUntil }
          const abil = ABILITIES.map((a) => ({
            f: g.cd[a.id] <= now ? 1 : 1 - (g.cd[a.id] - now) / a.cd,
            active: now < untils[a.id],
          }))
          const alarm = now - g.lastHit < 1000
          setOps({
            abil,
            threat: g.threat,
            gbps: (0.4 + g.packets.length * 0.11 + Math.random() * 0.06).toFixed(1),
            hist: g.hist.slice(),
            alarm,
            warn: now - g.lastHit < 2000 || g.threat > 70,
          })
        }

        const timeLeft = Math.max(0, DURATION - elapsed)
        if (now - lastHudRef.current > 150) {
          lastHudRef.current = now
          const mult = now - g.lastBlock < COMBO_WINDOW ? Math.min(MAX_MULT, Math.max(1, g.combo)) : 1
          setHud({ time: Math.ceil(timeLeft), lives: g.lives, score: g.score, mult, wave: Math.max(0, g.wave) })
        }
        if (timeLeft <= 0 || g.lives <= 0) finish()
      }

      // ── Çizim ──
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)
      if (bgRef.current) ctx.drawImage(bgRef.current, 0, 0, w, h)
      else { ctx.fillStyle = 'rgba(6, 11, 28, 0.78)'; ctx.fillRect(0, 0, w, h) }

      // Yavaşça dönen, titreşen yıldız alanı
      const rot = still ? 0 : now * 0.00003
      const R = maxDist
      for (const s of starsRef.current) {
        const a = s.a + rot
        const x = w / 2 + Math.cos(a) * s.r * R
        const y = h / 2 + Math.sin(a) * s.r * R
        const tw = 0.45 + 0.55 * Math.abs(Math.sin(now * 0.0015 + s.phase))
        ctx.globalAlpha = tw
        ctx.fillStyle = s.gold ? '#ffd966' : '#ece6d8'
        ctx.fillRect(x, y, s.size, s.size)
      }
      ctx.globalAlpha = 1

      // Radar halkaları ve eksenler
      const ringGap = coreR * 2.4
      ctx.lineWidth = 1
      ctx.strokeStyle = 'rgba(212, 175, 55, 0.3)'
      for (let i = 2; i <= 5; i++) {
        ctx.beginPath()
        ctx.arc(w / 2, h / 2, ringGap * i, 0, TAU)
        ctx.stroke()
      }
      ctx.strokeStyle = 'rgba(212, 175, 55, 0.16)'
      ctx.beginPath()
      ctx.moveTo(w / 2 - ringGap * 5, h / 2); ctx.lineTo(w / 2 + ringGap * 5, h / 2)
      ctx.moveTo(w / 2, h / 2 - ringGap * 5); ctx.lineTo(w / 2, h / 2 + ringGap * 5)
      ctx.stroke()

      // Derece pusulası: her 10°'de çentik, her 30°'de etiket (0° yukarı)
      const compR = Math.min(ringGap * 5, Math.min(w, h) / 2 - 16)
      ctx.strokeStyle = 'rgba(212, 175, 55, 0.55)'
      ctx.fillStyle = 'rgba(255, 217, 102, 0.7)'
      ctx.font = '500 10px "IBM Plex Mono", monospace'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.lineWidth = 1
      for (let d = 0; d < 360; d += 10) {
        const a = (d * Math.PI) / 180 - Math.PI / 2
        const major = d % 30 === 0
        const r0 = compR - (major ? 9 : 5)
        ctx.beginPath()
        ctx.moveTo(w / 2 + Math.cos(a) * r0, h / 2 + Math.sin(a) * r0)
        ctx.lineTo(w / 2 + Math.cos(a) * compR, h / 2 + Math.sin(a) * compR)
        ctx.stroke()
        if (major && !mobile) ctx.fillText(String(d), w / 2 + Math.cos(a) * (compR - 20), h / 2 + Math.sin(a) * (compR - 20))
      }
      ctx.textBaseline = 'alphabetic'
      // 270° ve 90° yönlerinde ince yay braketleri
      ctx.strokeStyle = 'rgba(255, 217, 102, 0.75)'
      ctx.lineWidth = 2
      for (const base of [Math.PI, 0]) {
        ctx.beginPath()
        ctx.arc(w / 2, h / 2, compR + 7, base - 0.32, base + 0.32)
        ctx.stroke()
      }
      // Merkezin iki yanında hareketli sinyal dalga formu
      if (!still) {
        ctx.strokeStyle = 'rgba(255, 217, 102, 0.35)'
        ctx.lineWidth = 1.4
        const inner = coreR * 2.6
        const outer = compR * 0.62
        for (const dir of [-1, 1]) {
          ctx.beginPath()
          for (let k = 0; k <= 60; k++) {
            const f = k / 60
            const x = w / 2 + dir * (inner + f * (outer - inner))
            const env = Math.sin(f * Math.PI) * (1 - f * 0.4)
            const y = h / 2 + Math.sin(f * 26 + now * 0.008 * dir) * coreR * 0.55 * env
            if (k === 0) ctx.moveTo(x, y)
            else ctx.lineTo(x, y)
          }
          ctx.stroke()
        }
      }

      // Dönen radar tarama sektörü; geçtiği paketleri kısa süre "tespit" eder
      const adOn = playing && now < g.adUntil
      sweepA = (sweepA + dt * (TAU / 2.6) * (adOn ? 3 : 1)) % TAU
      const ang = sweepA
      const sweepR = Math.max(w, h)
      const grad = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, ringGap * 5)
      grad.addColorStop(0, 'rgba(255, 217, 102, 0.38)')
      grad.addColorStop(1, 'rgba(255, 217, 102, 0)')
      ctx.fillStyle = grad
      ctx.beginPath()
      ctx.moveTo(w / 2, h / 2)
      ctx.arc(w / 2, h / 2, sweepR, ang - 0.6, ang)
      ctx.closePath()
      ctx.fill()
      ctx.strokeStyle = 'rgba(255, 217, 102, 0.85)'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(w / 2, h / 2)
      ctx.lineTo(w / 2 + Math.cos(ang) * ringGap * 5, h / 2 + Math.sin(ang) * ringGap * 5)
      ctx.stroke()
      const swept = []
      for (let i = 0; i < g.packets.length; i++) {
        const p = g.packets[i]
        let pa = Math.atan2(p.y - h / 2, p.x - w / 2)
        if (pa < 0) pa += TAU
        let diff = ang - pa
        if (diff < 0) diff += TAU
        if (diff < (adOn ? 0.3 : 0.12)) { p.lit = 1; if (adOn) swept.push(i) }
      }
      // Anomali Tespiti: taramanın geçtiği paketler otomatik engellenir
      for (let k = swept.length - 1; k >= 0; k--) {
        blockPacket(g, swept[k], { combo: false, pts: 10 }, mobile, langRef.current)
        sfx.block()
      }

      // Güvenlik Duvarı kalkanı: altın altıgen halka
      if (playing && now < g.fwUntil) {
        const fr = coreR * 3.2
        const pulse = 0.6 + 0.4 * Math.sin(now / 90)
        ctx.save()
        ctx.translate(w / 2, h / 2)
        ctx.rotate(-now * 0.0006)
        ctx.beginPath()
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * TAU
          if (i === 0) ctx.moveTo(Math.cos(a) * fr, Math.sin(a) * fr)
          else ctx.lineTo(Math.cos(a) * fr, Math.sin(a) * fr)
        }
        ctx.closePath()
        ctx.fillStyle = `rgba(255, 217, 102, ${0.08 * pulse})`
        ctx.fill()
        ctx.strokeStyle = `rgba(255, 217, 102, ${0.55 + 0.45 * pulse})`
        ctx.lineWidth = 3
        ctx.shadowColor = '#ffd966'
        ctx.shadowBlur = 22
        ctx.stroke()
        ctx.shadowBlur = 0
        ctx.restore()
      }

      // Bal Küpü tuzağı: mor, nabız atan küp
      if (g.hp && now < g.hp.until) {
        const pr = 16 + Math.sin(now / 120) * 3
        ctx.strokeStyle = 'rgba(155, 107, 255, 0.9)'
        ctx.fillStyle = 'rgba(155, 107, 255, 0.18)'
        ctx.lineWidth = 2
        ctx.shadowColor = '#9b6bff'
        ctx.shadowBlur = 24
        ctx.beginPath()
        ctx.arc(g.hp.x, g.hp.y, pr + 10, 0, TAU)
        ctx.fill()
        ctx.stroke()
        ctx.beginPath()
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * TAU + Math.PI / 6
          if (i === 0) ctx.moveTo(g.hp.x + Math.cos(a) * pr, g.hp.y + Math.sin(a) * pr)
          else ctx.lineTo(g.hp.x + Math.cos(a) * pr, g.hp.y + Math.sin(a) * pr)
        }
        ctx.closePath()
        ctx.stroke()
        ctx.shadowBlur = 0
        ctx.fillStyle = '#c9b2ff'
        ctx.font = '600 10px "IBM Plex Mono", monospace'
        ctx.textAlign = 'center'
        ctx.fillText(langRef.current === 'en' ? 'HONEYPOT' : 'BAL KÜPÜ', g.hp.x, g.hp.y + pr + 24)
      }

      // IPS / IDS lazerleri: merkezden hedefe kısa çizgi
      for (let i = g.lasers.length - 1; i >= 0; i--) {
        const l = g.lasers[i]
        l.t += dt * 3
        if (l.t >= 1) { g.lasers.splice(i, 1); continue }
        ctx.strokeStyle = `rgba(255, 217, 102, ${1 - l.t})`
        ctx.lineWidth = 3 * (1 - l.t) + 1
        ctx.shadowColor = '#ffd966'
        ctx.shadowBlur = 16
        ctx.beginPath()
        ctx.moveTo(w / 2, h / 2)
        ctx.lineTo(l.x, l.y)
        ctx.stroke()
        ctx.shadowBlur = 0
      }

      // İsabet şok dalgaları (bordo)
      for (let i = g.shocks.length - 1; i >= 0; i--) {
        const s = g.shocks[i]
        s.t += dt * 1.3
        if (s.t >= 1) { g.shocks.splice(i, 1); continue }
        ctx.strokeStyle = `rgba(224, 32, 79, ${0.9 * (1 - s.t)})`
        ctx.lineWidth = 6 * (1 - s.t) + 1
        ctx.beginPath()
        ctx.arc(cx, cy, coreR + s.t * ringGap * 3.5, 0, TAU)
        ctx.stroke()
      }

      // Elazığ kalkanı: yavaş dönen altın altıgen + can sayısı kadar kesikli halka segmenti
      const sc = shieldColor(g.lives)
      const hexR = coreR * 1.35 * (1 + Math.sin(now / 420) * 0.04)
      const hexRot = still ? 0 : now * 0.0004
      ctx.save()
      ctx.translate(cx, cy)
      ctx.rotate(hexRot)
      const fill = ctx.createRadialGradient(0, 0, 0, 0, 0, hexR)
      fill.addColorStop(0, sc)
      fill.addColorStop(0.55, 'rgba(212, 175, 55, 0.35)')
      fill.addColorStop(1, 'rgba(128, 0, 32, 0.35)')
      ctx.beginPath()
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU
        const x = Math.cos(a) * hexR, y = Math.sin(a) * hexR
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.closePath()
      ctx.fillStyle = fill
      ctx.shadowColor = sc
      ctx.shadowBlur = 30
      ctx.fill()
      ctx.lineWidth = 3
      ctx.strokeStyle = sc
      ctx.stroke()
      ctx.shadowBlur = 0
      ctx.restore()

      const segR = coreR * 2.2
      const segRot = still ? 0 : now * 0.0008
      ctx.lineWidth = 3
      ctx.strokeStyle = sc
      ctx.shadowColor = sc
      ctx.shadowBlur = 14
      ctx.setLineDash([10, 7])
      ctx.lineDashOffset = -now * 0.02
      for (let i = 0; i < g.lives; i++) {
        const a0 = segRot + (i / MAX_LIVES) * TAU + 0.12
        const a1 = segRot + ((i + 1) / MAX_LIVES) * TAU - 0.12
        ctx.beginPath()
        ctx.arc(cx, cy, segR, a0, a1)
        ctx.stroke()
      }
      ctx.setLineDash([])
      ctx.shadowBlur = 0

      ctx.fillStyle = 'rgba(236, 230, 216, 0.8)'
      ctx.font = '500 11px "IBM Plex Mono", monospace'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'alphabetic'
      ctx.fillText(langRef.current === 'en' ? 'ELAZIG · 38.68N 39.22E' : 'ELAZIĞ · 38.68K 39.22D', w / 2, h / 2 + segR + 22)

      // Saldırı paketleri: kuyruklu yıldız izi + türüne göre ikon + yakınsa bordo uyarı halkası
      const lg = langRef.current
      for (const p of g.packets) {
        const tr = p.trail
        for (let k = 1; k < tr.length; k++) {
          const f = k / tr.length
          ctx.globalAlpha = f * 0.75
          ctx.strokeStyle = p.color
          ctx.lineWidth = 0.5 + f * 3.5
          ctx.beginPath()
          ctx.moveTo(tr[k - 1].x, tr[k - 1].y)
          ctx.lineTo(tr[k].x, tr[k].y)
          ctx.stroke()
        }
        ctx.globalAlpha = 1
        if (p.near) {
          const blink = 0.5 + 0.5 * Math.sin(now / 70)
          ctx.strokeStyle = `rgba(224, 32, 79, ${0.35 + 0.55 * blink})`
          ctx.lineWidth = 2
          ctx.beginPath()
          ctx.arc(p.x, p.y, 17, 0, TAU)
          ctx.stroke()
        }
        const size = 7.5 + p.lit * 2.5
        ctx.save()
        ctx.translate(p.x, p.y)
        ctx.rotate(p.kind === 'phish' ? 0 : p.spin)
        ctx.fillStyle = p.color
        ctx.strokeStyle = p.color
        ctx.lineWidth = 2
        ctx.shadowColor = p.lit > 0 ? '#ffffff' : p.color
        ctx.shadowBlur = 14 + p.lit * 18
        drawIcon(ctx, p.kind, 0, 0, size)
        ctx.restore()
        ctx.shadowBlur = 0
        const taLbl = playing && now < g.taUntil
        ctx.globalAlpha = taLbl ? 1 : 0.9
        ctx.fillStyle = p.color
        ctx.font = taLbl ? '700 13px "IBM Plex Mono", monospace' : '600 10px "IBM Plex Mono", monospace'
        if (taLbl) { ctx.shadowColor = p.color; ctx.shadowBlur = 12 }
        ctx.fillText(p.label[lg] ?? p.label.tr, p.x, p.y - (taLbl ? 24 : 20))
        ctx.shadowBlur = 0
        ctx.globalAlpha = 1
      }

      // Engelleme: genişleyen altın halka
      for (let i = g.rings.length - 1; i >= 0; i--) {
        const r = g.rings[i]
        r.t += dt * 2.4
        if (r.t >= 1) { g.rings.splice(i, 1); continue }
        ctx.globalAlpha = 1 - r.t
        ctx.strokeStyle = '#ffd966'
        ctx.lineWidth = 3 * (1 - r.t) + 0.5
        ctx.shadowColor = '#ffd966'
        ctx.shadowBlur = 18
        ctx.beginPath()
        ctx.arc(r.x, r.y, 8 + r.t * 46, 0, TAU)
        ctx.stroke()
        ctx.shadowBlur = 0
      }
      ctx.globalAlpha = 1

      // Parçacık patlaması (yerçekimsiz, sönen)
      for (let i = g.particles.length - 1; i >= 0; i--) {
        const q = g.particles[i]
        q.life -= dt * 1.6
        if (q.life <= 0) { g.particles.splice(i, 1); continue }
        q.vx *= 0.94
        q.vy *= 0.94
        q.x += q.vx * dt
        q.y += q.vy * dt
        ctx.globalAlpha = q.life
        ctx.fillStyle = q.color
        ctx.fillRect(q.x - q.size / 2, q.y - q.size / 2, q.size, q.size)
      }
      ctx.globalAlpha = 1

      // Yükselen yazılar: "+20", "x2 KOMBO"
      for (let i = g.floaters.length - 1; i >= 0; i--) {
        const f = g.floaters[i]
        f.t += dt * 1.1
        if (f.t >= 1) { g.floaters.splice(i, 1); continue }
        ctx.globalAlpha = 1 - f.t
        ctx.fillStyle = f.color
        ctx.font = f.font
        ctx.fillText(f.text, f.x, f.y - f.t * 34)
      }
      ctx.globalAlpha = 1

      // Dalga geçiş yazısı: ortada büyük, belirip söner
      if (g.banner) {
        const b = g.banner
        b.t += dt / 1.6
        if (b.t >= 1) g.banner = null
        else {
          const a = b.t < 0.2 ? b.t / 0.2 : b.t > 0.7 ? (1 - b.t) / 0.3 : 1
          ctx.globalAlpha = a
          ctx.fillStyle = '#ffd966'
          ctx.shadowColor = 'rgba(128, 0, 32, 0.9)'
          ctx.shadowBlur = 24
          ctx.font = `italic 500 ${mobile ? 38 : 64}px "Fraunces", serif`
          ctx.textBaseline = 'middle'
          ctx.fillText(b.text[lg] ?? b.text.tr, w / 2, h / 2 - coreR * 4.2)
          ctx.textBaseline = 'alphabetic'
          ctx.shadowBlur = 0
          ctx.globalAlpha = 1
        }
      }

      rafRef.current = requestAnimationFrame(loop)
    }

    rafRef.current = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(rafRef.current)
  }, [finish])

  // Dokunma/tıklama ile engelleme + kombo
  useEffect(() => {
    const canvas = canvasRef.current
    const onDown = (e) => {
      if (phaseRef.current !== 'playing') return
      const rect = canvas.getBoundingClientRect()
      const x = e.clientX - rect.left
      const y = e.clientY - rect.top
      const g = gameRef.current
      const { mobile } = sizeRef.current
      const hitR = mobile ? 36 : 26
      let bestIdx = -1
      let bestDist = hitR
      g.packets.forEach((p, i) => {
        const d = Math.hypot(p.x - x, p.y - y)
        if (d < bestDist) { bestDist = d; bestIdx = i }
      })
      if (bestIdx === -1) return
      const res = blockPacket(g, bestIdx, { combo: true }, mobile, langRef.current)
      sfx.block()
      if (res && res.mult >= 3) sfx.tick()
    }
    canvas.addEventListener('pointerdown', onDown)
    return () => canvas.removeEventListener('pointerdown', onDown)
  }, [])

  // Yetenek kullan: bekleme bitmişse etkiyi başlat (tüm durum oyun ref'inde, zamanlayıcı yok)
  const triggerAbility = useCallback((id) => {
    if (phaseRef.current !== 'playing') return
    const g = gameRef.current
    const a = ABILITIES.find((x) => x.id === id)
    const now = performance.now()
    if (!a || now < g.cd[id]) return
    const { w, h, mobile } = sizeRef.current
    g.cd[id] = now + a.cd
    g.cdNote[id] = false
    if (id === 'fw') { g.fwUntil = now + a.dur; sfx.whoosh() }
    else if (id === 'ips') {
      g.ipsUntil = now + a.dur
      const order = g.packets
        .map((p, i) => ({ i, d: Math.hypot(p.x - w / 2, p.y - h / 2), x: p.x, y: p.y }))
        .sort((m, n) => m.d - n.d)
        .slice(0, 3)
        .sort((m, n) => n.i - m.i) // büyük indeksten başla ki silme kaydırmasın
      for (const o of order) {
        g.lasers.push({ x: o.x, y: o.y, t: 0 })
        blockPacket(g, o.i, { combo: false, pts: 10 }, mobile, langRef.current)
      }
      sfx.block()
    } else if (id === 'ta') { g.taUntil = now + a.dur; sfx.whoosh() }
    else if (id === 'hp') {
      const mx = w * 0.16, my = h * 0.2
      const corners = [[mx, my], [w - mx, my], [mx, h - my], [w - mx, h - my]]
      const [x, y] = corners[Math.floor(Math.random() * corners.length)]
      g.hp = { x, y, until: now + a.dur }
      sfx.whoosh()
    } else if (id === 'ad') { g.adUntil = now + a.dur; sfx.whoosh() }
    lastOpsRef.current = 0 // butonlar hemen güncellensin
  }, [])

  useEffect(() => {
    const onKey = (e) => {
      if (phaseRef.current !== 'playing') return
      if (e.ctrlKey || e.metaKey || e.altKey) return
      const tg = e.target
      const tag = tg && tg.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (tg && tg.isContentEditable)) return
      const a = ABILITIES.find((x) => x.key === e.key)
      if (!a) return
      e.preventDefault()
      triggerAbility(a.id)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [triggerAbility])

  const start = () => {
    gameRef.current = newGame()
    gameRef.current.start = performance.now()
    lastHudRef.current = 0
    phaseRef.current = 'playing'
    sfx.whoosh()
    setHud({ time: DURATION, lives: MAX_LIVES, score: 0, mult: 1, wave: 0 })
    lastOpsRef.current = 0
    setOps(initialOps())
    setResult(null)
    setPhase('playing')
  }

  const locale = lang === 'en' ? 'en-US' : 'tr-TR'

  const mm = String(Math.floor(hud.time / 60)).padStart(2, '0')
  const ss = String(hud.time % 60).padStart(2, '0')

  return (
    <section id="oyun" className="relative">
      <div className="mx-auto max-w-6xl px-6 py-24 md:px-12 md:py-32">
        <div className="grid gap-8 md:grid-cols-12 md:items-end">
          <div className="md:col-span-7">
            <p className="kicker">{t('Simülasyon 05 — Savunma modu', 'Simulation 05 — Defense mode')}</p>
            <div className="mt-4 h-px w-16 bg-gold/50" aria-hidden="true" />
            <h2 className="display mt-6 text-4xl text-paper md:text-6xl">
              {lang === 'en' ? <>Defend <em>Elazığ.</em></> : <>Elazığ'ı <em>sen koru.</em></>}
            </h2>
          </div>
          <p className="max-w-xl text-base leading-relaxed text-paper/80 md:col-span-5 md:text-lg">
            {t(
              'Üç dalga, 30 saniye. Paketler dört yönden Elazığ\'a ilerliyor; dokunup engelle, art arda engelleyip kombo yap.',
              'Three waves, 30 seconds. Packets close in on Elazığ from every side; tap to block, chain blocks for combos.'
            )}
          </p>
        </div>

        <div className="relative mt-14 border border-gold/40 shadow-[0_30px_80px_-30px_rgba(0,0,0,.9)]">
          {/* HUD */}
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 border-b border-line bg-[rgba(8,12,40,.88)] px-4 py-3 font-mono text-[11px] tracking-[0.18em] text-mute md:px-6 md:text-xs">
            <span className="flex items-center gap-2">
              <span className={phase === 'playing' ? 'live-dot' : 'h-[7px] w-[7px] rounded-full bg-line'} aria-hidden="true" />
              T-<span className="tabular-nums text-paper">{mm}:{ss}</span>
            </span>
            <span aria-label={t(`${hud.lives} can`, `${hud.lives} lives`)}>
              {t('ENTEGRİTE', 'INTEGRITY')}{' '}
              <span aria-hidden="true">
                {Array.from({ length: MAX_LIVES }).map((_, i) => (
                  <span key={i} className={i < hud.lives ? 'text-gold' : 'text-line'}>●</span>
                ))}
              </span>
            </span>
            <span className="hidden text-gold-2 sm:inline">{t(WAVES[hud.wave].name)}</span>
            <span className="flex items-center gap-3">
              <AnimatePresence>
                {phase === 'playing' && hud.mult >= 2 && (
                  <motion.span
                    key={hud.mult}
                    initial={{ scale: 1.6, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.25 }}
                    className="border border-danger/70 bg-bordo/60 px-2 py-0.5 text-[#ff2d55] [text-shadow:0_0_12px_#ff2d55]"
                  >
                    {t('KOMBO', 'COMBO')} x{hud.mult}
                  </motion.span>
                )}
              </AnimatePresence>
              <span>{t('SKOR', 'SCORE')} <span className="tabular-nums text-gold">{hud.score.toLocaleString(locale)}</span></span>
            </span>
          </div>

          <div ref={wrapRef} className="relative overflow-hidden">
            <canvas ref={canvasRef} className="block touch-none select-none" aria-label={t('Savunma oyunu alanı', 'Defense game area')} />

            {/* Sol üst: siber savunma paneli */}
            <div className="pointer-events-none absolute left-3 top-3 z-10 hidden w-60 border border-gold/40 bg-[rgba(8,12,40,.78)] p-3 font-mono text-[10px] tracking-[0.12em] text-paper md:block">
              <p className="font-semibold tracking-[0.18em] text-gold-2">{t('SİBER SAVUNMA PANELİ', 'CYBER DEFENSE PANEL')}</p>
              <div className="mt-2 flex justify-between">
                <span>{t('TEHDİT SEVİYESİ', 'THREAT LEVEL')}</span>
                <span className={`tabular-nums ${ops.threat > 70 ? 'text-danger' : ops.threat > 40 ? 'text-gold-2' : 'text-safe'}`}>%{ops.threat}</span>
              </div>
              <div className="mt-1 h-1.5 bg-line/60">
                <div className="h-full transition-[width] duration-200" style={{ width: `${ops.threat}%`, background: ops.threat > 70 ? '#e0204f' : ops.threat > 40 ? '#ffd966' : '#2ed39a' }} />
              </div>
              <div className="mt-2 flex justify-between">
                <span>{t('VERİ AKIŞI', 'DATA FLOW')}</span>
                <span className="tabular-nums">{ops.gbps} Gbps</span>
              </div>
              <svg viewBox="0 0 100 28" className="mt-1 h-7 w-full" preserveAspectRatio="none" aria-hidden="true">
                <rect x="0" y="0" width="100" height="28" fill="rgba(255,217,102,.04)" />
                {ops.hist.length > 1 && (
                  <>
                    <polygon
                      fill="rgba(255,217,102,.18)"
                      points={`0,28 ${ops.hist.map((v, i) => `${(i / 29) * 100},${28 - (v / 100) * 26}`).join(' ')} ${((ops.hist.length - 1) / 29) * 100},28`}
                    />
                    <polyline
                      fill="none"
                      stroke="#ffd966"
                      strokeWidth="1.2"
                      points={ops.hist.map((v, i) => `${(i / 29) * 100},${28 - (v / 100) * 26}`).join(' ')}
                    />
                  </>
                )}
              </svg>
              <div className="mt-2 flex justify-between">
                <span>{t('SİSTEM DURUMU', 'SYSTEM STATUS')}</span>
                <span className={ops.alarm ? 'font-semibold text-danger' : phase === 'playing' ? 'text-safe' : 'text-mute'}>
                  {ops.alarm ? t('ALARM', 'ALARM') : phase === 'playing' ? t('AKTİF', 'ACTIVE') : t('BEKLEMEDE', 'STANDBY')}
                </span>
              </div>
            </div>

            {/* Sağ üst: radar kimliği */}
            <div className="pointer-events-none absolute right-3 top-3 z-10 hidden text-right font-mono text-[10px] leading-relaxed tracking-[0.15em] md:block">
              <p className="text-gold-2">{t('SİBER LAB // TAKTİK RADAR v2.4', 'CYBER LAB // TACTICAL RADAR v2.4')}</p>
              <p className="text-paper/80">{t('ELAZIĞ 38.68K 39.22D', 'ELAZIG 38.68N 39.22E')}</p>
            </div>

            {/* Sol alt: anomali uyarısı */}
            <AnimatePresence>
              {phase === 'playing' && ops.warn && (
                <motion.div
                  key="warn"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.25 }}
                  className="pointer-events-none absolute bottom-3 left-3 z-10 border border-danger/70 bg-[rgba(60,0,20,.82)] px-3 py-2 font-mono text-[10px] tracking-[0.15em] text-[#ff6b88] shadow-[0_0_24px_-6px_rgba(224,32,79,.8)]"
                >
                  <span className="font-semibold">⚠ {t('UYARI', 'WARNING')}:</span> {t('ANOMALİ TESPİT EDİLDİ', 'ANOMALY DETECTED')}
                </motion.div>
              )}
            </AnimatePresence>

            <AnimatePresence>
              {phase !== 'playing' && (
                <motion.div
                  key={phase}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.5, ease: EASE }}
                  className="absolute inset-0 z-20 grid place-items-center bg-ink/70 p-4 text-center md:p-6"
                >
                  <motion.div
                    initial={reduce ? false : { y: 16, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ duration: 0.7, ease: EASE, delay: 0.05 }}
                    className="panel hud w-full max-w-md p-7 md:p-9"
                  >
                    {phase === 'idle' ? (
                      <>
                        <p className="kicker">{t('Görev brifingi', 'Mission briefing')}</p>
                        <p className="display mt-4 text-4xl text-paper md:text-5xl">
                          {lang === 'en' ? <>Ready to <em>hold the line?</em></> : <>Hattı <em>tutmaya</em> hazır mısın?</>}
                        </p>
                        <p className="mt-4 text-paper/75">{t("Paketlere dokun; Elazığ'a ulaşmasınlar.", 'Tap the packets before they reach Elazığ.')}</p>
                        <ul className="mt-6 grid grid-cols-3 gap-3 border-t border-line pt-5 text-left font-mono text-[10px] leading-snug tracking-[0.12em] text-mute">
                          <li>
                            <span className="mb-2 block text-xl text-gold-2" aria-hidden="true">◎</span>
                            {t('DOKUN = ENGELLE', 'TAP = BLOCK')}
                          </li>
                          <li>
                            <span className="mb-2 block text-xl text-[#ff2d55]" aria-hidden="true">✕5</span>
                            {t('ART ARDA = KOMBO', 'CHAIN = COMBO')}
                          </li>
                          <li>
                            <span className="mb-2 block text-xl text-gold" aria-hidden="true">⬡</span>
                            {t('3 KALKAN = 3 CAN', '3 SHIELDS = 3 LIVES')}
                          </li>
                        </ul>
                        {best > 0 && (
                          <p className="mt-4 font-mono text-[11px] tracking-[0.18em] text-mute">
                            {t('EN İYİ SKOR', 'BEST SCORE')} · <span className="text-gold">{best.toLocaleString(locale)}</span>
                          </p>
                        )}
                        <button onClick={start} className="btn mt-8 min-h-11 w-full">
                          {t('Simülasyonu başlat', 'Start simulation')} →
                        </button>
                      </>
                    ) : result && (
                      <>
                        <p className="kicker">{t('Siber direnç', 'Cyber resilience')}</p>
                        <p className="display mt-3 text-7xl text-gold-2 tabular-nums md:text-8xl">%{result.pct}</p>
                        <p className={`mt-3 font-mono text-xs tracking-[0.22em] ${result.pct >= 70 ? 'text-safe' : result.pct >= 40 ? 'text-gold' : 'text-danger'}`}>
                          {t(result.title).toLocaleUpperCase(locale)}
                        </p>
                        <div className="mt-7 grid grid-cols-2 border-t border-line pt-5 font-mono text-[11px] tracking-[0.15em] text-mute">
                          <div>
                            <p className="text-2xl tracking-normal text-paper tabular-nums">{result.score.toLocaleString(locale)}</p>
                            <p className="mt-1">{t('PUAN', 'POINTS')}</p>
                          </div>
                          <div>
                            <p className="text-2xl tracking-normal text-paper tabular-nums">{result.blocked}/{result.total}</p>
                            <p className="mt-1">{t('ENGELLENDİ', 'BLOCKED')}</p>
                          </div>
                        </div>
                        {result.isBest && (
                          <p className="mt-5 font-mono text-[11px] tracking-[0.2em] text-gold-2">★ {t('YENİ REKOR', 'NEW RECORD')}</p>
                        )}
                        <button onClick={start} className="btn mt-7 min-h-11 w-full">
                          {t('Tekrar dene', 'Run again')} ↻
                        </button>
                      </>
                    )}
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Alt bar: savunma yetenekleri (1–5) */}
          <div className="flex gap-2 overflow-x-auto border-t border-line bg-[rgba(8,12,40,.88)] p-2 md:p-3" role="toolbar" aria-label={t('Savunma yetenekleri', 'Defense abilities')}>
            {ABILITIES.map((a, i) => {
              const st = ops.abil[i] || { f: 1, active: false }
              const ready = phase === 'playing' && st.f >= 1
              const segs = Math.floor(st.f * 4 + 1e-6)
              return (
                <button
                  key={a.id}
                  type="button"
                  disabled={phase !== 'playing' || st.f < 1}
                  onClick={() => triggerAbility(a.id)}
                  className={`group relative flex min-h-[56px] min-w-[118px] flex-1 items-center gap-2.5 border px-3 py-2 text-left font-mono transition disabled:cursor-not-allowed ${
                    st.active
                      ? 'border-gold-2 bg-[rgba(212,175,55,.18)] shadow-[0_0_22px_-4px_rgba(255,217,102,.8)]'
                      : ready
                        ? 'border-gold/60 bg-[rgba(20,26,82,.7)] hover:border-gold-2 hover:bg-[rgba(212,175,55,.12)]'
                        : 'border-line bg-[rgba(14,18,56,.6)] opacity-70'
                  }`}
                  aria-label={`${t(a.name)} (${a.key})`}
                >
                  <span className={ready || st.active ? 'text-gold-2' : 'text-mute'}><AbilityIcon id={a.id} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-[10px] font-semibold tracking-[0.12em] text-paper md:text-[11px]">{t(a.name).toLocaleUpperCase(locale)}</span>
                      <span className="border border-line px-1 text-[9px] text-mute">{a.key}</span>
                    </span>
                    <span className="mt-1.5 flex gap-1" aria-hidden="true">
                      {[0, 1, 2, 3].map((k) => (
                        <span key={k} className={`h-1 flex-1 ${k < segs ? (ready || st.active ? 'bg-gold-2' : 'bg-gold/60') : 'bg-line'}`} />
                      ))}
                    </span>
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}
