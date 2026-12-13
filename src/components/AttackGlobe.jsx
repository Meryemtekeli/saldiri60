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
const SAFE = '#2ed39a'
const GOLD = '#d4af37'
const PLUM = '#7b4fd6'
// Saldırı yayları: kırmızı tonları ağırlıklı, bazıları uyarı sarısı
const ATTACK_COLORS = ['#c8143f', '#c8143f', '#c8143f', GOLD, PLUM]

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
    () => new THREE.MeshPhongMaterial({ color: '#1b0a17', emissive: '#4a0f24', emissiveIntensity: 0.45, shininess: 24, specular: new THREE.Color('#d4af37') }),
    []
  )

  // Sahneye bir kez eklenen sinematik öğeler (yıldızlar, yörünge halkaları, bordo kenar ışığı)
  const firstFlight = useRef(true)
  useEffect(() => {
    const g = globeRef.current
    if (!g) return
    const scene = g.scene()
    const group = new THREE.Group()

    // Yıldız alanı: altın ve bordo tonlu noktalar
    const N = isMobile ? 1200 : 3000
    const pos = new Float32Array(N * 3)
    const col = new Float32Array(N * 3)
    const gold = new THREE.Color('#ffd966'), bordo = new THREE.Color('#c8143f'), white = new THREE.Color('#ece6d8')
    for (let i = 0; i < N; i++) {
      const r = 500 + Math.random() * 600
      const th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1)
      pos[i * 3] = r * Math.sin(ph) * Math.cos(th)
      pos[i * 3 + 1] = r * Math.sin(ph) * Math.sin(th)
      pos[i * 3 + 2] = r * Math.cos(ph)
      const c = Math.random() < 0.15 ? bordo : Math.random() < 0.5 ? gold : white
      col.set([c.r, c.g, c.b], i * 3)
    }
    const starGeo = new THREE.BufferGeometry()
    starGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    starGeo.setAttribute('color', new THREE.BufferAttribute(col, 3))
    const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ size: 1.6, vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false }))
    group.add(stars)

    // Yörünge halkaları: ince altın + bordo, eğik
    const ringMat = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false })
    const ring1 = new THREE.Mesh(new THREE.RingGeometry(128, 128.8, 160), ringMat('#d4af37', 0.55))
    const ring2 = new THREE.Mesh(new THREE.RingGeometry(146, 146.5, 160), ringMat('#c8143f', 0.35))
    ring1.rotation.set(Math.PI / 2.3, 0.3, 0)
    ring2.rotation.set(Math.PI / 1.8, -0.4, 0)
    group.add(ring1, ring2)

    // Bordo kenar ışığı: kürenin bir yanı şarap rengi parlar
    const rim = new THREE.PointLight('#c8143f', 2.2, 0, 0)
    rim.position.set(-260, 120, -180)
    const fill = new THREE.PointLight('#d4af37', 0.8, 0, 0)
    fill.position.set(240, -60, 260)
    group.add(rim, fill)
    scene.add(group)

    let raf
    const spin = () => {
      ring1.rotation.z += 0.0016
      ring2.rotation.z -= 0.0011
      stars.rotation.y += 0.00015
      raf = requestAnimationFrame(spin)
    }
    spin()

    // Uzaydan yakınlaşan açılış (sadece ilk kez)
    if (firstFlight.current) {
      firstFlight.current = false
      g.pointOfView({ lat: TARGET.lat + 25, lng: TARGET.lng - 120, altitude: 7 }, 0)
      setTimeout(() => {
        const pov = CAMERA.hero
        g.pointOfView({ ...pov, altitude: pov.altitude + (isMobile ? 0.8 : 0) }, 3800)
      }, 300)
    }

    return () => {
      cancelAnimationFrame(raf)
      scene.remove(group)
      starGeo.dispose()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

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
    g.pointOfView({ ...pov, altitude: pov.altitude + (isMobile ? 0.8 : 0) }, phase === 'hero' ? 2200 : 1600)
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
      width={isMobile ? w : w * 0.8}
      height={h}
      backgroundColor="rgba(0,0,0,0)"
      globeMaterial={material}
      showAtmosphere
      atmosphereColor={phase === 'savunma' ? SAFE : '#b0103a'}
      atmosphereAltitude={0.32}
      hexPolygonsData={countries}
      hexPolygonResolution={3}
      hexPolygonMargin={0.62}
      hexPolygonUseDots
      hexPolygonColor={() => 'rgba(255, 217, 102,0.85)'}
      arcsData={arcs}
      arcColor={(d) => ['rgba(236,230,216,0.12)', d.color]}
      arcStroke={1.4}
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
        el.innerHTML = `<div style="display:flex;align-items:center;gap:8px;transform:translate(-5px,-50%);pointer-events:none">
          <span style="width:9px;height:9px;border:1px solid ${GOLD};background:rgba(212, 175, 55,.35);box-shadow:0 0 10px ${GOLD}"></span>
          <span style="font:500 11px 'IBM Plex Mono',monospace;background:#070d1f;color:${GOLD};padding:3px 8px;border:1px solid rgba(212, 175, 55,.6);letter-spacing:.2em">ELAZIĞ</span></div>`
        return el
      }}
    />
  )
}
