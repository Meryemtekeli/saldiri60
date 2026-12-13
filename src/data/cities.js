// Saldırı kaynakları ve hedefleri (temsili simülasyon verisi)
export const TARGET = { name: 'Elazığ', lat: 38.68, lng: 39.22 }

export const CITIES = [
  { name: 'İstanbul', lat: 41.01, lng: 28.97 },
  { name: 'Ankara', lat: 39.93, lng: 32.86 },
  { name: 'Berlin', lat: 52.52, lng: 13.4 },
  { name: 'Londra', lat: 51.5, lng: -0.12 },
  { name: 'New York', lat: 40.71, lng: -74.0 },
  { name: 'San Francisco', lat: 37.77, lng: -122.42 },
  { name: 'São Paulo', lat: -23.55, lng: -46.63 },
  { name: 'Lagos', lat: 6.52, lng: 3.37 },
  { name: 'Moskova', lat: 55.75, lng: 37.62 },
  { name: 'Dubai', lat: 25.2, lng: 55.27 },
  { name: 'Mumbai', lat: 19.07, lng: 72.88 },
  { name: 'Singapur', lat: 1.35, lng: 103.82 },
  { name: 'Pekin', lat: 39.9, lng: 116.4 },
  { name: 'Tokyo', lat: 35.68, lng: 139.69 },
  { name: 'Sidney', lat: -33.87, lng: 151.21 },
  { name: 'Kahire', lat: 30.04, lng: 31.24 },
  { name: 'Paris', lat: 48.86, lng: 2.35 },
  { name: 'Seul', lat: 37.57, lng: 126.98 },
]

export const ATTACK_TYPES = [
  { key: 'phishing', label: 'Oltalama', color: '#ff4d6d' },
  { key: 'ddos', label: 'DDoS', color: '#f59e0b' },
  { key: 'scan', label: 'Port Tarama', color: '#8b5cf6' },
  { key: 'malware', label: 'Zararlı Yazılım', color: '#22d3ee' },
]

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)]

let nextId = 0
export function randomAttack() {
  const src = pick(CITIES)
  // Saldırıların ~%35'i hikâyenin hedefi Elazığ'a yönelir
  let dst = Math.random() < 0.35 ? TARGET : pick(CITIES)
  if (dst === src) dst = TARGET
  const type = pick(ATTACK_TYPES)
  return {
    id: nextId++,
    startLat: src.lat, startLng: src.lng,
    endLat: dst.lat, endLng: dst.lng,
    from: src.name, to: dst.name,
    type: type.label, color: type.color,
  }
}
