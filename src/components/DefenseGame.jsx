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
  }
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
  b.fillStyle = '#060b1c'
  b.fillRect(0, 0, w, h)
  const glow = b.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.7)
  glow.addColorStop(0, 'rgba(128, 0, 32, 0.6)')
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

        for (let i = g.packets.length - 1; i >= 0; i--) {
          const p = g.packets[i]
          const dx = w / 2 - p.x
          const dy = h / 2 - p.y
          const dist = Math.hypot(dx, dy)
          if (dist < coreR * 1.2) {
            g.packets.splice(i, 1)
            g.lives -= 1
            g.total += 1
            g.combo = 0
            g.shocks.push({ t: 0 })
            g.shake = 1
            sfx.hit()
            continue
          }
          p.trail.push({ x: p.x, y: p.y })
          if (p.trail.length > 14) p.trail.shift()
          // Hedefe yaklaştıkça hızlanır
          const accel = 1 + 0.7 * (1 - Math.min(1, dist / maxDist))
          p.x += (dx / dist) * p.speed * accel * dt
          p.y += (dy / dist) * p.speed * accel * dt
          p.spin += dt * 1.5
          p.lit = Math.max(0, p.lit - dt * 1.6)
          p.near = dist < coreR * 4.5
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
      if (bgRef.current) ctx.drawImage(bgRef.current, 0, 0, w, h)
      else { ctx.fillStyle = '#060b1c'; ctx.fillRect(0, 0, w, h) }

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

      // Dönen radar tarama sektörü; geçtiği paketleri kısa süre "tespit" eder
      const ang = ((now / 2600) * TAU) % TAU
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
      for (const p of g.packets) {
        let pa = Math.atan2(p.y - h / 2, p.x - w / 2)
        if (pa < 0) pa += TAU
        let diff = ang - pa
        if (diff < 0) diff += TAU
        if (diff < 0.12) p.lit = 1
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
        ctx.globalAlpha = 0.9
        ctx.fillStyle = p.color
        ctx.font = '600 10px "IBM Plex Mono", monospace'
        ctx.fillText(p.label[lg] ?? p.label.tr, p.x, p.y - 20)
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
      const [p] = g.packets.splice(bestIdx, 1)
      const now = performance.now()
      g.combo = now - g.lastBlock < COMBO_WINDOW ? g.combo + 1 : 1
      g.lastBlock = now
      const mult = Math.min(MAX_MULT, g.combo)
      const pts = 10 * mult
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
      g.floaters.push({ x: p.x, y: p.y - 18, t: 0, text: `+${pts}`, color: '#ffd966', font: '700 16px "IBM Plex Mono", monospace' })
      if (mult >= 2) {
        g.floaters.push({ x: p.x, y: p.y - 40, t: 0, text: `x${mult} ${langRef.current === 'en' ? 'COMBO' : 'KOMBO'}`, color: '#ff2d55', font: '700 13px "IBM Plex Mono", monospace' })
      }
      sfx.block()
      if (mult >= 3) sfx.tick()
    }
    canvas.addEventListener('pointerdown', onDown)
    return () => canvas.removeEventListener('pointerdown', onDown)
  }, [])

  const start = () => {
    gameRef.current = newGame()
    gameRef.current.start = performance.now()
    lastHudRef.current = 0
    phaseRef.current = 'playing'
    sfx.whoosh()
    setHud({ time: DURATION, lives: MAX_LIVES, score: 0, mult: 1, wave: 0 })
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

        <div className="relative mt-14 border border-line bg-ink">
          {/* HUD */}
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 border-b border-line px-4 py-3 font-mono text-[11px] tracking-[0.18em] text-mute md:px-6 md:text-xs">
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
        </div>
      </div>
    </section>
  )
}
