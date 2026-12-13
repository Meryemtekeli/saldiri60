import BgVideo from './BgVideo'
import { useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence, useInView, useReducedMotion } from 'framer-motion'
import { randomAttack } from '../data/cities'
import { useLang } from '../lib/i18n'
import { sfx } from '../lib/sound'

// Renkler (canlı palet)
const C = {
  gold: '#d4af37', gold2: '#ffd966', bordo: '#800020', danger: '#e0204f',
  plum: '#7b4fd6', safe: '#2ed39a', line: '#3a3170', mute: '#b7bbd2',
}

// cities.js Türkçe etiket verir; anahtar + çeviri için eşleme
const TYPES = {
  'Oltalama': { key: 'phishing', tr: 'Oltalama', en: 'Phishing', color: C.danger },
  'DDoS': { key: 'ddos', tr: 'DDoS', en: 'DDoS', color: C.gold },
  'Port Tarama': { key: 'scan', tr: 'Port Tarama', en: 'Port Scan', color: C.plum },
  'Zararlı Yazılım': { key: 'malware', tr: 'Zararlı Yazılım', en: 'Malware', color: C.gold2 },
}
const TYPE_ORDER = ['Oltalama', 'DDoS', 'Port Tarama', 'Zararlı Yazılım']

const CITY_EN = {
  'İstanbul': 'Istanbul', 'Londra': 'London', 'Moskova': 'Moscow', 'Singapur': 'Singapore',
  'Pekin': 'Beijing', 'Sidney': 'Sydney', 'Kahire': 'Cairo', 'Seul': 'Seoul', 'Elazığ': 'Elazig',
}

const SEVERITIES = [
  { key: 'low', tr: 'DÜŞÜK', en: 'LOW', color: C.mute, w: 0.45, rt: [40, 120] },
  { key: 'med', tr: 'ORTA', en: 'MED', color: C.gold, w: 0.3, rt: [80, 220] },
  { key: 'high', tr: 'YÜKSEK', en: 'HIGH', color: C.plum, w: 0.17, rt: [150, 380] },
  { key: 'crit', tr: 'KRİTİK', en: 'CRIT', color: C.danger, w: 0.08, rt: [250, 620] },
]

const STATUS = {
  blocked: { tr: 'ENGELLENDİ', en: 'BLOCKED', color: C.safe },
  review: { tr: 'İNCELENİYOR', en: 'REVIEW', color: C.gold2 },
  alarm: { tr: 'ALARM', en: 'ALARM', color: C.danger },
}

const PROTOCOLS = [
  { proto: 'TCP', ports: [22, 80, 443, 3389, 445, 8080] },
  { proto: 'UDP', ports: [53, 123, 1900, 161] },
  { proto: 'SMTP', ports: [25, 587] },
  { proto: 'HTTPS', ports: [443, 8443] },
]

const rand = (a, b) => a + Math.random() * (b - a)
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)]

function pickSeverity() {
  let r = Math.random()
  for (const s of SEVERITIES) { if ((r -= s.w) <= 0) return s }
  return SEVERITIES[0]
}

// Kurgu ve maskeli kaynak IP: gerçek adres değil
const maskedIp = () => `${Math.floor(rand(11, 223))}.${Math.floor(rand(0, 255))}.x.x`

function makeEvent() {
  const a = randomAttack()
  const sev = pickSeverity()
  const p = pick(PROTOCOLS)
  let status
  if (sev.key === 'crit') status = Math.random() < 0.6 ? 'alarm' : 'review'
  else if (sev.key === 'high') status = Math.random() < 0.5 ? 'review' : 'blocked'
  else status = Math.random() < 0.9 ? 'blocked' : 'review'
  return {
    id: a.id,
    t: Date.now(),
    type: a.type,
    from: a.from,
    to: a.to,
    sev,
    status,
    proto: p.proto,
    port: pick(p.ports),
    ip: maskedIp(),
    rt: Math.round(rand(sev.rt[0], sev.rt[1])),
  }
}

const emptyBuckets = () => Array.from({ length: 60 }, () => ({ total: 0, crit: 0 }))

// Sayıyı yumuşakça hedefe yaklaştıran küçük hook (sayarak artan KPI'lar)
function useTween(value, reduced) {
  const [v, setV] = useState(value)
  const ref = useRef(value)
  useEffect(() => {
    if (reduced) { ref.current = value; setV(value); return }
    let raf
    const step = () => {
      const d = value - ref.current
      if (Math.abs(d) < 0.5) { ref.current = value; setV(value); return }
      ref.current += d * 0.18
      setV(ref.current)
      raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [value, reduced])
  return v
}

export default function SocDashboard() {
  const { t, lang } = useLang()
  const reduced = useReducedMotion()
  const sectionRef = useRef(null)
  const inView = useInView(sectionRef, { amount: 0.15 })

  // Ham veri ref'lerde birikir; ekrana 250 ms'de bir yansıtılır (performans)
  const data = useRef({
    log: [],
    buckets: emptyBuckets(),
    byType: Object.fromEntries(TYPE_ORDER.map((k) => [k, 0])),
    byCity: {},
    total: 0,
    blocked: 0,
    rtSum: 0,
    recent: [], // son 10 sn önem dereceleri {t, key}
    startedAt: 0,
    activeSec: 0,
    lastAlarm: 0,
    lastCrit: 0,
  })
  const [snap, setSnap] = useState(null)

  useEffect(() => {
    if (!inView) return
    const d = data.current
    if (!d.startedAt) d.startedAt = Date.now()

    let genTimer
    const generate = () => {
      const ev = makeEvent()
      d.log = [ev, ...d.log].slice(0, 8)
      d.buckets[d.buckets.length - 1].total += 1
      if (ev.sev.key === 'crit') d.buckets[d.buckets.length - 1].crit += 1
      d.byType[ev.type] = (d.byType[ev.type] || 0) + 1
      d.byCity[ev.from] = (d.byCity[ev.from] || 0) + 1
      d.total += 1
      if (ev.status === 'blocked') d.blocked += 1
      d.rtSum += ev.rt
      d.recent.push({ t: ev.t, key: ev.sev.key })
      if (ev.sev.key === 'crit') {
        d.lastCrit = ev.t
        if (ev.t - d.lastAlarm > 5000) { d.lastAlarm = ev.t; sfx.alarm() }
      }
      genTimer = setTimeout(generate, rand(250, 600))
    }
    genTimer = setTimeout(generate, 200)

    // Zaman serisi: her saniye bir kova kayar
    const secTimer = setInterval(() => {
      d.buckets = [...d.buckets.slice(1), { total: 0, crit: 0 }]
      d.activeSec += 1
    }, 1000)

    // Ekrana yansıtma: saniyede 4 kez
    const flush = () => {
      const now = Date.now()
      d.recent = d.recent.filter((r) => now - r.t < 10000)
      const crit = d.recent.filter((r) => r.key === 'crit').length
      const high = d.recent.filter((r) => r.key === 'high').length
      const score = Math.max(0, Math.min(100, 18 + crit * 14 + high * 4 + d.recent.length * 0.8))
      const lastMinute = d.buckets.reduce((s, b) => s + b.total, 0)
      const span = Math.min(60, Math.max(1, d.activeSec + 1))
      const top = Object.entries(d.byCity).sort((a, b) => b[1] - a[1]).slice(0, 6)
      setSnap({
        log: d.log,
        buckets: d.buckets.map((b) => ({ ...b })),
        byType: { ...d.byType },
        top,
        total: d.total,
        perMin: Math.round((lastMinute / span) * 60),
        blockedPct: d.total ? (d.blocked / d.total) * 100 : 0,
        avgRt: d.total ? Math.round(d.rtSum / d.total) : 0,
        score,
        critPulse: now - d.lastCrit < 900,
      })
    }
    flush()
    const flushTimer = setInterval(flush, 250)

    return () => {
      clearTimeout(genTimer)
      clearInterval(secTimer)
      clearInterval(flushTimer)
    }
  }, [inView])

  const s = snap ?? {
    log: [], buckets: emptyBuckets(), byType: Object.fromEntries(TYPE_ORDER.map((k) => [k, 0])),
    top: [], total: 0, perMin: 0, blockedPct: 0, avgRt: 0, score: 0, critPulse: false,
  }

  const level = s.score >= 70
    ? { tr: 'KRİTİK', en: 'CRITICAL', color: C.danger }
    : s.score >= 40
      ? { tr: 'YÜKSEK', en: 'HIGH', color: C.gold2 }
      : { tr: 'DÜŞÜK', en: 'LOW', color: C.safe }

  const city = (n) => (lang === 'en' ? CITY_EN[n] ?? n : n)
  const typeLabel = (k) => (TYPES[k] ? t(TYPES[k].tr, TYPES[k].en) : k)

  return (
    <section id="soc" ref={sectionRef} className="isolate overflow-hidden relative z-10 px-6 py-24 md:px-12 md:py-32">
      <BgVideo name="tunnel" opacity={0.45} />
      <div className="mx-auto max-w-6xl">
        {/* Başlık bloğu */}
        <div className="max-w-2xl">
          <div className="flex items-center gap-3">
            <span className="live-dot" />
            <p className="kicker">{t('CANLI PANEL — SOC GÖRÜNÜMÜ', 'LIVE PANEL — SOC VIEW')}</p>
          </div>
          <div className="mt-4 h-px w-16 bg-gold/60" />
          <h2 className="display mt-6 text-4xl md:text-6xl">
            {lang === 'en'
              ? <>This is what a security center <em>sees.</em></>
              : <>Bir güvenlik merkezi <em>böyle görür.</em></>}
          </h2>
          <p className="mt-5 text-base leading-relaxed text-paper/80 md:text-lg">
            {t(
              'Gerçek bir SOC ekibi saldırıları tek tek değil, akış hâlinde izler. Aşağıdaki panel her saniye yeni olay üretir; seviye, kaynak ve durum anlık güncellenir.',
              'A real SOC team watches attacks as a stream, not one by one. The panel below generates new events every second; severity, source and status update live.'
            )}
          </p>
        </div>

        <div className="mt-14 grid grid-cols-1 gap-5 md:grid-cols-12">
          {/* 1) KPI şeridi */}
          <Kpi className="md:col-span-3" label={t('OLAY / DK', 'EVENTS / MIN')} value={s.perMin} reduced={reduced} />
          <Kpi className="md:col-span-3" label={t('ENGELLENEN', 'BLOCKED')} value={s.blockedPct} suffix="%" decimals={1} color={C.safe} reduced={reduced} />
          <div className="panel hud md:col-span-3 p-5">
            <p className="kicker !text-[10px]">{t('AKTİF TEHDİT SEVİYESİ', 'ACTIVE THREAT LEVEL')}</p>
            <div className="mt-3 flex items-center gap-3">
              <span className="live-dot" style={{ background: level.color, boxShadow: `0 0 12px ${level.color}` }} />
              <span className="font-mono text-2xl font-semibold tracking-wider" style={{ color: level.color }}>
                {t(level.tr, level.en)}
              </span>
            </div>
          </div>
          <Kpi className="md:col-span-3" label={t('ORT. TEPKİ SÜRESİ', 'AVG. RESPONSE')} value={s.avgRt} suffix=" ms" color={C.gold2} reduced={reduced} />

          {/* 2) Zaman serisi */}
          <div className="panel hud md:col-span-8 p-5">
            <PanelHead title={t('SON 60 SANİYE — OLAY HACMİ', 'LAST 60 SECONDS — EVENT VOLUME')} right={t('KRİTİK ▮', 'CRITICAL ▮')} rightColor={C.danger} />
            <TimeSeries buckets={s.buckets} t={t} />
          </div>

          {/* 3) Tür dağılımı */}
          <div className="panel hud md:col-span-4 p-5">
            <PanelHead title={t('SALDIRI TÜRÜ DAĞILIMI', 'ATTACK TYPE MIX')} />
            <Donut byType={s.byType} total={s.total} typeLabel={typeLabel} t={t} reduced={reduced} />
          </div>

          {/* 4) En çok saldıran kaynaklar */}
          <div className="panel hud md:col-span-6 p-5">
            <PanelHead title={t('EN ÇOK SALDIRAN KAYNAKLAR', 'TOP ATTACK SOURCES')} />
            <TopSources top={s.top} city={city} t={t} reduced={reduced} />
          </div>

          {/* 5) Canlı olay günlüğü + 6) Gösterge */}
          <div className="panel hud md:col-span-6 p-5">
            <div className="flex items-start justify-between gap-4">
              <PanelHead title={t('RİSK SKORU', 'RISK SCORE')} />
            </div>
            <Gauge score={s.score} pulse={s.critPulse} level={level} t={t} reduced={reduced} />
          </div>

          <div className="panel hud md:col-span-12 p-5">
            <PanelHead title={t('CANLI OLAY GÜNLÜĞÜ', 'LIVE EVENT LOG')} right={`${s.total.toLocaleString(lang === 'en' ? 'en-US' : 'tr-TR')} ${t('OLAY', 'EVENTS')}`} />
            <EventLog log={s.log} city={city} typeLabel={typeLabel} t={t} lang={lang} reduced={reduced} />
          </div>
        </div>

        <p className="mt-6 font-mono text-[11px] tracking-wider text-mute">
          {t('Tüm olaylar tarayıcıda üretilen temsili simülasyon verisidir; IP adresleri maskelenmiştir.', 'All events are representative simulation data generated in the browser; IP addresses are masked.')}
        </p>
      </div>
    </section>
  )
}

function PanelHead({ title, right, rightColor }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3 border-b border-line pb-3">
      <p className="kicker !text-[10px]">{title}</p>
      {right && <span className="font-mono text-[10px] tracking-widest" style={{ color: rightColor ?? C.mute }}>{right}</span>}
    </div>
  )
}

function Kpi({ label, value, suffix = '', decimals = 0, color = C.paper, className = '', reduced }) {
  const v = useTween(value, reduced)
  return (
    <div className={`panel hud p-5 ${className}`}>
      <p className="kicker !text-[10px]">{label}</p>
      <p className="mt-3 font-mono text-3xl font-semibold tabular-nums" style={{ color: color === C.paper ? '#ece6d8' : color }}>
        {v.toFixed(decimals)}{suffix}
      </p>
    </div>
  )
}

function TimeSeries({ buckets, t }) {
  const W = 600, H = 200, padL = 28, padB = 22, padT = 8
  const max = Math.max(4, ...buckets.map((b) => b.total)) * 1.2
  const x = (i) => padL + (i / (buckets.length - 1)) * (W - padL - 4)
  const y = (v) => padT + (1 - v / max) * (H - padT - padB)
  const line = buckets.map((b, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(b.total).toFixed(1)}`).join(' ')
  const area = `${line} L${x(buckets.length - 1)},${H - padB} L${x(0)},${H - padB} Z`
  const barW = (W - padL) / buckets.length * 0.55
  const ticks = [0, Math.round(max / 2), Math.round(max)]
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={t('Son 60 saniyelik olay grafiği', 'Event chart for the last 60 seconds')}>
      <defs>
        <linearGradient id="soc-area" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={C.gold} stopOpacity="0.55" />
          <stop offset="100%" stopColor={C.gold} stopOpacity="0" />
        </linearGradient>
      </defs>
      {ticks.map((v, i) => (
        <g key={i}>
          <line x1={padL} x2={W} y1={y(v)} y2={y(v)} stroke={C.line} strokeWidth="1" strokeDasharray="2 4" />
          <text x={padL - 6} y={y(v) + 3} textAnchor="end" fontSize="9" fill={C.mute} fontFamily="IBM Plex Mono, monospace">{v}</text>
        </g>
      ))}
      {buckets.map((b, i) => b.crit > 0 && (
        <rect key={i} x={x(i) - barW / 2} y={y(b.crit)} width={barW} height={H - padB - y(b.crit)} fill={C.bordo} stroke={C.danger} strokeWidth="0.6" />
      ))}
      <path d={area} fill="url(#soc-area)" />
      <path d={line} fill="none" stroke={C.gold2} strokeWidth="1.8" strokeLinejoin="round" style={{ filter: 'drop-shadow(0 0 4px rgba(255,217,102,.6))' }} />
      <circle cx={x(buckets.length - 1)} cy={y(buckets[buckets.length - 1].total)} r="3.5" fill={C.gold2} />
      {[['-60s', 0], ['-30s', 30], [t('şimdi', 'now'), 59]].map(([l, i]) => (
        <text key={l} x={x(i)} y={H - 6} textAnchor={i === 0 ? 'start' : i === 59 ? 'end' : 'middle'} fontSize="9" fill={C.mute} fontFamily="IBM Plex Mono, monospace">{l}</text>
      ))}
    </svg>
  )
}

function Donut({ byType, total, typeLabel, t, reduced }) {
  const R = 58, CIRC = 2 * Math.PI * R
  const sum = Math.max(1, TYPE_ORDER.reduce((a, k) => a + (byType[k] || 0), 0))
  let acc = 0
  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row md:flex-col lg:flex-row">
      <svg viewBox="0 0 160 160" className="w-40 shrink-0" role="img" aria-label={t('Saldırı türü dağılımı', 'Attack type distribution')}>
        <circle cx="80" cy="80" r={R} fill="none" stroke={C.line} strokeWidth="14" />
        {TYPE_ORDER.map((k) => {
          const len = ((byType[k] || 0) / sum) * CIRC
          const off = -acc
          acc += len
          return (
            <circle
              key={k} cx="80" cy="80" r={R} fill="none" stroke={TYPES[k].color} strokeWidth="14"
              strokeDasharray={`${Math.max(0, len - 1.5)} ${CIRC}`} strokeDashoffset={off}
              transform="rotate(-90 80 80)"
              style={{ transition: reduced ? 'none' : 'stroke-dasharray .6s cubic-bezier(.22,1,.36,1), stroke-dashoffset .6s cubic-bezier(.22,1,.36,1)', filter: `drop-shadow(0 0 4px ${TYPES[k].color}88)` }}
            />
          )
        })}
        <text x="80" y="78" textAnchor="middle" fontSize="24" fill="#ece6d8" fontFamily="IBM Plex Mono, monospace" fontWeight="600">{total}</text>
        <text x="80" y="96" textAnchor="middle" fontSize="8" fill={C.mute} fontFamily="IBM Plex Mono, monospace" letterSpacing="2">{t('TOPLAM', 'TOTAL')}</text>
      </svg>
      <ul className="w-full space-y-2 font-mono text-xs">
        {TYPE_ORDER.map((k) => (
          <li key={k} className="flex items-center justify-between gap-3 border-b border-line/60 pb-2">
            <span className="flex items-center gap-2">
              <span className="h-2 w-2 shrink-0" style={{ background: TYPES[k].color, boxShadow: `0 0 8px ${TYPES[k].color}` }} />
              {typeLabel(k)}
            </span>
            <span className="tabular-nums text-mute">{Math.round(((byType[k] || 0) / sum) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function TopSources({ top, city, t, reduced }) {
  const max = Math.max(1, ...top.map(([, n]) => n))
  if (!top.length) return <p className="font-mono text-xs text-mute">{t('Veri bekleniyor…', 'Waiting for data…')}</p>
  return (
    <ul className="space-y-3">
      {top.map(([name, n], i) => (
        <li key={name} className="grid grid-cols-[6.5rem_1fr_2.5rem] items-center gap-3 font-mono text-xs">
          <span className="truncate text-paper/85">{String(i + 1).padStart(2, '0')} {city(name)}</span>
          <span className="relative h-2 bg-line/60">
            <span
              className="absolute inset-y-0 left-0"
              style={{
                width: `${(n / max) * 100}%`,
                background: `linear-gradient(90deg, ${C.bordo}, ${i === 0 ? C.danger : C.gold})`,
                boxShadow: `0 0 10px ${i === 0 ? C.danger : C.gold}66`,
                transition: reduced ? 'none' : 'width .6s cubic-bezier(.22,1,.36,1)',
              }}
            />
          </span>
          <span className="text-right tabular-nums text-gold2" style={{ color: C.gold2 }}>{n}</span>
        </li>
      ))}
    </ul>
  )
}

function Gauge({ score, pulse, level, t, reduced }) {
  const v = useTween(score, reduced)
  const R = 80, cx = 100, cy = 100
  const ang = Math.PI * (1 - v / 100) // 180° → 0°
  const nx = cx + Math.cos(ang) * (R - 8)
  const ny = cy - Math.sin(ang) * (R - 8)
  const arc = (from, to) => {
    const a0 = Math.PI * (1 - from / 100), a1 = Math.PI * (1 - to / 100)
    return `M${cx + Math.cos(a0) * R},${cy - Math.sin(a0) * R} A${R},${R} 0 0 1 ${cx + Math.cos(a1) * R},${cy - Math.sin(a1) * R}`
  }
  return (
    <div className="flex flex-col items-center">
      <motion.svg
        viewBox="0 0 200 120" className="w-full max-w-xs"
        animate={pulse && !reduced ? { filter: ['drop-shadow(0 0 0px #800020)', 'drop-shadow(0 0 18px #e0204f)', 'drop-shadow(0 0 0px #800020)'] } : {}}
        transition={{ duration: 0.8 }}
        role="img" aria-label={t('Risk skoru göstergesi', 'Risk score gauge')}
      >
        <path d={arc(0, 100)} fill="none" stroke={C.line} strokeWidth="12" />
        <path d={arc(0, 40)} fill="none" stroke={C.safe} strokeWidth="12" opacity="0.85" />
        <path d={arc(40, 70)} fill="none" stroke={C.gold} strokeWidth="12" opacity="0.9" />
        <path d={arc(70, 100)} fill="none" stroke={C.danger} strokeWidth="12" opacity="0.95" />
        <line x1={cx} y1={cy} x2={nx} y2={ny} stroke={C.gold2} strokeWidth="2.5" strokeLinecap="round" style={{ filter: 'drop-shadow(0 0 4px rgba(255,217,102,.8))' }} />
        <circle cx={cx} cy={cy} r="5" fill={C.gold2} />
        <text x="18" y="116" fontSize="8" fill={C.mute} fontFamily="IBM Plex Mono, monospace">0</text>
        <text x="182" y="116" fontSize="8" fill={C.mute} fontFamily="IBM Plex Mono, monospace" textAnchor="end">100</text>
      </motion.svg>
      <p className="mt-2 font-mono text-4xl font-semibold tabular-nums" style={{ color: level.color }}>{Math.round(v)}</p>
      <p className="kicker mt-1 !text-[10px]" style={{ color: level.color }}>{t(level.tr, level.en)}</p>
    </div>
  )
}

function EventLog({ log, city, typeLabel, t, lang, reduced }) {
  const fmt = (ms) => new Date(ms).toLocaleTimeString(lang === 'en' ? 'en-GB' : 'tr-TR', { hour12: false })
  return (
    <div className="overflow-hidden">
      <table className="w-full table-fixed font-mono text-[11px] md:text-xs">
        <thead>
          <tr className="text-left text-mute">
            <th className="w-[4.8rem] pb-2 font-medium">{t('SAAT', 'TIME')}</th>
            <th className="w-[4.5rem] pb-2 font-medium">{t('SEVİYE', 'LEVEL')}</th>
            <th className="hidden pb-2 font-medium sm:table-cell">{t('TÜR', 'TYPE')}</th>
            <th className="pb-2 font-medium">{t('KAYNAK → HEDEF', 'SOURCE → TARGET')}</th>
            <th className="hidden w-[7rem] pb-2 font-medium md:table-cell">{t('PROTOKOL', 'PROTOCOL')}</th>
            <th className="w-[6.5rem] pb-2 text-right font-medium">{t('DURUM', 'STATUS')}</th>
          </tr>
        </thead>
        <tbody>
          <AnimatePresence initial={false}>
            {log.map((e) => {
              const st = STATUS[e.status]
              return (
                <motion.tr
                  key={e.id}
                  layout={!reduced}
                  initial={reduced ? false : { opacity: 0, x: -16 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                  className="border-t border-line/60"
                >
                  <td className="py-2 tabular-nums text-paper/70">{fmt(e.t)}</td>
                  <td className="py-2">
                    <span className="inline-block border px-1.5 py-0.5 text-[10px] tracking-wider" style={{ color: e.sev.color, borderColor: `${e.sev.color}88`, background: e.sev.key === 'crit' ? 'rgba(128,0,32,.45)' : 'transparent' }}>
                      {t(e.sev.tr, e.sev.en)}
                    </span>
                  </td>
                  <td className="hidden truncate py-2 sm:table-cell" style={{ color: TYPES[e.type]?.color }}>{typeLabel(e.type)}</td>
                  <td className="truncate py-2 text-paper/85">
                    <span className="hidden text-mute lg:inline">{e.ip} · </span>{city(e.from)} → <span style={{ color: e.to === 'Elazığ' ? C.gold2 : undefined }}>{city(e.to)}</span>
                  </td>
                  <td className="hidden py-2 text-mute md:table-cell">{e.proto}/{e.port}</td>
                  <td className="py-2 text-right tracking-wider" style={{ color: st.color }}>{t(st.tr, st.en)}</td>
                </motion.tr>
              )
            })}
          </AnimatePresence>
        </tbody>
      </table>
      {!log.length && <p className="py-4 font-mono text-xs text-mute">{t('Akış başlatılıyor…', 'Starting stream…')}</p>}
    </div>
  )
}
