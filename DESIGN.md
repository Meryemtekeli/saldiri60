# TEHLİKE ŞERİDİ — tasarım kuralları (tüm bileşenler buna uyar)

## Ruh
Editoryal / brutalist uyarı afişi. Bir kaza raporu ve bir iş güvenliği tabelası gibi: kalın, net, sert. Süs yok; her şey bir şey söyler.

## Renkler (Tailwind tema adları)
- ink #0a0a0a (ana zemin), ink-2 #141414 (ikincil koyu yüzey)
- paper #f2efe6 (kirli beyaz; metin ya da "kağıt" bölüm zemini)
- hazard #ffd400 (uyarı sarısı — ana vurgu, butonlar, gölgeler, şeritler)
- danger #ff3b30 (SADECE saldırı/tehlike anlamında)
- safe #00d26a (SADECE savunma/doğru anlamında, az kullan)
- slate-*, violet, rounded-*, border-white/10, backdrop-blur, gradient yazı KULLANMA.

## Tipografi
- Başlıklar: `.display` (Archivo 900, dar, BÜYÜK HARF, satır arası 0.86). Çok büyük: text-6xl..text-[9rem] arası, mobilde text-5xl/6xl.
- Alternatif geniş başlık: `.display-wide`.
- Etiketler/meta: `.kicker` (mono, büyük harf, aralıklı) ya da font-mono.
- Gövde: font-sans (Archivo normal), text-lg, leading-snug, max-w-prose. Renk paper ya da paper/70 (koyu zeminde), ink/70 (kağıtta).
- Türkçe büyük harf için CSS uppercase yeterli; JS'de toLocaleUpperCase('tr-TR').

## Yüzeyler
- Köşe yuvarlama YOK (rounded-none). Gölge: sert, ofsetli (`.brut-card`, `.brut-card-paper`) ya da `shadow-[6px_6px_0_#ffd400]`.
- Kenarlık: 2px düz (`border-2 border-paper` / `border-ink`). Ayırıcılar: `border-t-2`.
- Uyarı şeritleri: `.hazard` (kalın), `.hazard-thin` (ince, ör. h-3 bant), `.hazard-red`. Bölüm başı/sonu, kart üst bandı, uyarı kutuları için.
- Kağıt bölüm: `.paper` sınıfı (kirli beyaz + hafif gren). Bölümler koyu/kağıt dönüşümlü olabilir.
- Damga: `.stamp` (ör. "OLTALAMA", "GÜVENLİ", "SİMÜLASYON") hafif eğik.

## Bölüm iskeleti (tüm hikâye/etkileşim bölümleri)
- Üstte tam genişlik `.hazard-thin h-3` bant.
- Sol üstte dev bölüm numarası (`.display text-[7rem] md:text-[11rem] leading-none` hazard ya da paper rengi, ya da sadece outline: `text-transparent [-webkit-text-stroke:2px_#f2efe6]`).
- Yanında `.kicker`: "AŞAMA 01 · 00:00–00:15" / "STAGE 01 · 00:00–00:15".
- Grid: `grid md:grid-cols-12 gap-8`; bilinçli kırık hizalama (içerik 7 sütun, görsel 5 sütun, birbirine taşabilir).
- Section padding: px-6 md:px-10 py-20 md:py-28; içerik max-w-7xl mx-auto.

## Butonlar
- Birincil: `.brut-btn` (sarı, siyah yazı, sert beyaz gölge). İkincil: `.brut-btn-ghost`.
- Tehlikeli seçim butonu: `.brut-btn` + `!bg-danger !text-paper`. Güvenli: `!bg-safe !text-ink`.

## Hareket (framer-motion)
- Sert ve hızlı: ease [0.2, 0.8, 0.2, 1], süre 0.35–0.6 sn. Sekme/kayma, clip-path ile "perde açılması" (clipPath: 'inset(0 100% 0 0)' → 'inset(0 0% 0 0)'), ölçek değil.
- Sayılar sayarak artar; vurgular "marker" gibi soldan sağa boyanır (background-size 0%→100%).
- useReducedMotion'a uy.

## Dil (TR/EN) — ZORUNLU
- `import { useLang } from '../lib/i18n'` (yol dosyaya göre) → `const { t, lang } = useLang()`.
- Bileşen içindeki TÜM görünen metinler: `t('Türkçe', 'English')`.
- Bileşen dışı veri dizileri: alanları `{ tr: '...', en: '...' }` yap, render'da `t(obj)`.
- Tarih/sayı: `toLocaleString(lang === 'en' ? 'en-US' : 'tr-TR')`.
- Marka/kurum adları kurgu ve iki dilde aynı.

## Ses — ZORUNLU olan yerlerde
- `import { sfx } from '../lib/sound'` → sfx.click(), sfx.correct(), sfx.wrong(), sfx.block(), sfx.hit(), sfx.alarm(), sfx.success(), sfx.tick(), sfx.whoosh().
- Ses kapalıyken çağrılar sessizce hiçbir şey yapmaz; koşul yazmana gerek yok.
- Ölçülü kullan: kullanıcı etkileşimi ve önemli anlar. Döngü içinde her karede çalma.

## Kalite çıtası
Jüri "özenli ilk izlenim, amaçlı animasyon, çoklu ekran uyumu" puanlıyor. 375px mobilde taşma olmasın (overflow-x yok), dokunma hedefleri ≥44px. Kontrast yüksek.
