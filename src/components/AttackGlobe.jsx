import { useEffect, useMemo, useRef, useState } from 'react'
import Globe from 'react-globe.gl'
import * as THREE from 'three'
import { TARGET, randomAttack } from '../data/cities'

function useViewport() {
  const [size, setSize] = useState({ w: window.innerWidth, h: window.innerHeight })
  useEffect(() => {
    const onResize = () => setSize({ w: window.innerWidth, h: window.innerHeight })
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  return size
}

const ARC_LIFETIME = 4000
const SAFE = '#00d26a'
const HAZARD = '#ffd400'
// Saldırı yayları: kırmızı tonları ağırlıklı, bazıları uyarı sarısı
const ATTACK_COLORS = ['#ff3b30', '#ff3b30', '#ff6a3d', HAZARD]

// Her hikâye aşamasında kameranın nereye bakacağı: dünya bir "kamera operatörü" gibi hikâyeyi takip eder
const CAMERA = {
  hero: { lat: TARGET.lat - 8, lng: TARGET.lng - 10, altitude: 1.9 },
  kesif: { lat: TARGET.lat, lng: TARGET.lng, altitude: 1.3 },
  oltalama: { lat: TARGET.lat, lng: TARGET.lng, altitude: 1.1 },
  sizma: { lat: TARGET.lat, lng: TARGET.lng, altitude: 0.9 },
  savunma: { lat: TARGET.lat - 5, lng: TARGET.lng, altitude: 1.5 },
  after: { lat: TARGET.lat, lng: TARGET.lng, altitude: 2.4 },
}

export default function AttackGlobe({ onAttack, phase = 'hero' }) {
  const globeRef = useRef()
  const phaseRef = useRef(phase)
  const { w, h } = useViewport()
  const isMobile = w < 768
  const [countries, setCountries] = useState([])
  const [arcs, setArcs] = useState([])
  const [rings, setRings] = useState([])

  const material = useMemo(
    () => new THREE.MeshPhongMaterial({ color: '#111111', emissive: '#000000', shininess: 4 }),
    []
  )

  useEffect(() => {
    fetch('/countries.geojson').then((r) => r.json()).then((geo) => setCountries(geo.features))
  }, [])

  // Aşama değişince kamerayı yumuşakça taşı; hikâye dışında dönmeyi aç, görünmezken render'ı durdur
  useEffect(() => {
    phaseRef.current = phase
    const g = globeRef.current
    if (!g) return
    const controls = g.controls()
    controls.enableZoom = false
    controls.autoRotate = phase === 'hero'
    controls.autoRotateSpeed = 0.35
    if (phase === 'after') {
      g.pauseAnimation()
      return
    }
    g.resumeAnimation()
    const pov = CAMERA[phase] ?? CAMERA.hero
    g.pointOfView({ ...pov, altitude: pov.altitude + (isMobile ? 0.8 : 0) }, phase === 'hero' ? 0 : 1600)
  }, [phase, isMobile])

  useEffect(() => {
    const interval = setInterval(() => {
      const p = phaseRef.current
      if (p === 'after') return
      const focused = p !== 'hero'
      let attack = randomAttack()
      attack = { ...attack, color: ATTACK_COLORS[Math.floor(Math.random() * ATTACK_COLORS.length)] }
      // Hikâye sırasında saldırıların çoğu Elazığ'a yönelir
      if (focused && Math.random() < 0.75) {
        attack = { ...attack, endLat: TARGET.lat, endLng: TARGET.lng, to: TARGET.name }
      }
      // Savunma aşamasında Elazığ'a gelen saldırılar engellenir: yeşile döner
      const blocked = p === 'savunma' && attack.to === TARGET.name
      if (blocked) attack = { ...attack, color: SAFE, blocked: true }

      setArcs((prev) => [...prev, attack])
      onAttack?.(attack)

      setTimeout(() => {
        const ring = { id: attack.id, lat: attack.endLat, lng: attack.endLng, color: attack.color, big: blocked }
        setRings((prev) => [...prev, ring])
        setTimeout(() => setRings((prev) => prev.filter((r) => r.id !== ring.id)), 1500)
      }, ARC_LIFETIME / 2)

      setTimeout(() => setArcs((prev) => prev.filter((a) => a.id !== attack.id)), ARC_LIFETIME)
    }, isMobile ? 700 : 350)
    return () => clearInterval(interval)
  }, [isMobile, onAttack])

  return (
    <Globe
      ref={globeRef}
      width={isMobile ? w : w * 0.7}
      height={h}
      backgroundColor="rgba(0,0,0,0)"
      globeMaterial={material}
      showAtmosphere
      atmosphereColor={phase === 'savunma' ? SAFE : HAZARD}
      atmosphereAltitude={0.12}
      hexPolygonsData={countries}
      hexPolygonResolution={3}
      hexPolygonMargin={0.62}
      hexPolygonUseDots
      hexPolygonColor={() => 'rgba(242,239,230,0.35)'}
      arcsData={arcs}
      arcColor={(d) => ['rgba(255,255,255,0.25)', d.color]}
      arcStroke={0.9}
      arcAltitudeAutoScale={0.45}
      arcDashLength={0.6}
      arcDashGap={2}
      arcDashInitialGap={1}
      arcDashAnimateTime={ARC_LIFETIME / 2}
      arcsTransitionDuration={0}
      ringsData={rings}
      ringColor={(d) => (t) => `${d.color}${Math.round((1 - t) * 255).toString(16).padStart(2, '0')}`}
      ringMaxRadius={(d) => (d.big ? 8 : 4)}
      ringPropagationSpeed={3}
      ringRepeatPeriod={600}
      // 3D yazı fontu Türkçe karakter desteklemediği için hedef etiketi HTML olarak çizilir
      htmlElementsData={phase === 'hero' ? [TARGET] : []}
      htmlElement={() => {
        const el = document.createElement('div')
        el.innerHTML = `<div style="display:flex;align-items:center;gap:6px;transform:translate(-7px,-50%);pointer-events:none">
          <span style="width:12px;height:12px;background:${HAZARD};border:2px solid #0a0a0a"></span>
          <span style="font:800 12px 'JetBrains Mono',monospace;background:${HAZARD};color:#0a0a0a;padding:3px 7px;border:2px solid #0a0a0a;letter-spacing:.1em">ELAZIĞ</span></div>`
        return el
      }}
    />
  )
}
