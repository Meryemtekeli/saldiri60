import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from 'framer-motion'

// Bölüm arka plan videosu: sadece ekrandayken oynar, mobilde ve azaltılmış harekette durağan kare gösterir.
export default function BgVideo({ name, opacity = 0.35, className = '' }) {
  const ref = useRef(null)
  const reduced = useReducedMotion()
  const [still] = useState(() => typeof window !== 'undefined' && (window.innerWidth < 768 || reduced))

  useEffect(() => {
    const v = ref.current
    if (!v || still) return
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? v.play().catch(() => {}) : v.pause()), { threshold: 0.05 })
    io.observe(v)
    return () => io.disconnect()
  }, [still])

  return (
    <div aria-hidden="true" className={`pointer-events-none absolute inset-0 -z-10 overflow-hidden ${className}`}>
      {still ? (
        <img src={`/videos/${name}.jpg`} alt="" className="h-full w-full object-cover" style={{ opacity }} />
      ) : (
        <video ref={ref} className="h-full w-full object-cover" style={{ opacity }} src={`/videos/${name}.mp4`} poster={`/videos/${name}.jpg`} muted loop playsInline preload="metadata" />
      )}
      {/* Okunabilirlik: kenarlardan koyulaşan örtü */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_30%,rgba(6,11,28,.85)_100%)]" />
    </div>
  )
}
