# OPERASYON MERKEZİ — tasarım kuralları v2 (tümü buna uyar; v1 "tehlike şeridi" İPTAL)

## Ruh
Bir siber güvenlik operasyon merkezinin (SOC) gece vardiyası / gizli bir istihbarat brifingi. Sakin, hassas, pahalı. "Yapay zekâ yapmış" gibi DEĞİL: emoji yok, mor-mavi parlak gradient blob yok, aşırı glow yok, her yerde kart yok. Az öğe, çok boşluk, güçlü hiyerarşi. Jüri mühendis/akademisyen (yapay zekâ, sınıflandırma): her görsel bir veriyi ya da kararı anlatır.

## Palet (Tailwind adları)
- ink #070d1f zemin (gece laciverti), ink-2 #0d1630 panel, ink-3 #15204a yükseltilmiş, line #26315a ayraçlar
- paper #ece6d8 fildişi metin, mute #8d93ad ikincil metin
- gold #c9a55c ana vurgu (ince çizgiler, kicker, birincil buton, önemli sayılar), gold-2 #e8cf8f parlak altın (italik vurgular)
- bordo #8c1d33 tehlike zemini, danger #d4485f tehlike metni/çizgisi
- plum #6d4fb3 mor ikincil (veri serisi, seçili durum)
- safe #46b58f savunma/doğru (az)
- YASAK: yellow/hazard şerit desenleri, kalın 2px beyaz kenarlıklar, sert ofset gölgeler, eğik damgalar, dev outline numaralar, büyük harf bağıran başlıklar, slate-*, emoji.

## Tipografi
- Başlık: `.display` (Fraunces serif, normal ağırlık 400, büyük ama zarif; text-4xl md:text-6xl, hero'da text-6xl md:text-8xl). Vurgu kelimesi `<em>` ile italik altın (gold-2). BÜYÜK HARF KULLANMA başlıklarda.
- Etiket/meta/sayı: `.kicker` (IBM Plex Mono 11px, aralıklı, gold) ve font-mono tabular-nums.
- Gövde: font-sans (IBM Plex Sans) text-base md:text-lg, text-paper/80, leading-relaxed, max-w-xl.

## Yüzey ve düzen
- Panel: `.panel` (ince line kenarlık, yarı saydam lacivert). Önemli panellere `.hud` ekle (altın köşe braketleri). Köşe yuvarlama yok ya da en fazla rounded-sm.
- Ayırıcı: `border-line` 1px; bölüm başı: kicker + ince altın çizgi (`h-px bg-gold/50 w-16`).
- Arka plan dokusu: bazı bölümlerde `.grid-bg` (çok hafif altın ızgara).
- Alternatif bölüm tonu: `.section-alt` (mor-bordo tonlu koyu). FİLDİŞİ/AÇIK ZEMİNLİ BÖLÜM YOK (`.paper` artık koyu).
- Bölüm iskeleti: px-6 md:px-12, py-24 md:py-32, max-w-6xl mx-auto. Başlık bloğu: kicker satırı "AŞAMA 01 — KEŞİF · T+00:00" + küçük altın çizgi + `.display` başlık + 1-2 cümle. Sonra tek odak görsel (terminal / e-posta / diyagram). Kart sayısı az: en fazla 3 küçük not ve onlar da kenarlıksız, sadece üst ince çizgili liste olabilir.
- Simülasyon/HUD detayları (ölçülü): köşe braketleri, küçük mono veri okumaları (ör. "LAT 38.68 · LNG 39.22", "PKT/s 412"), ince tarama çizgisi animasyonu, durum noktası `.live-dot`.

## Butonlar
- Birincil `.btn` (altın zemin, mono büyük harf küçük punto). İkincil `.btn-ghost`. Tehlikeli seçim: `.btn-ghost` + `border-danger text-danger hover:bg-bordo hover:text-paper`; güvenli: `border-safe text-safe`.

## Hareket
- Yumuşak ve kontrollü: ease [0.22, 1, 0.36, 1], 0.6–0.9 sn, y: 16→0 + opacity; sayılar sayarak; çizgiler çizilerek (pathLength). Zıplama, sarsılma, büyük ölçek yok. Clip-path değerleri birimli: 'inset(0% 100% 0% 0%)'.
- useReducedMotion'a uy.

## Dil ve ses
- `useLang` → `t('TR','EN')` ya da `t({tr,en})`; tüm görünen metinler. Ses: `sfx.*` olaylarda, ölçülü.

## Kalite
375px mobilde taşma yok; dokunma hedefi ≥44px; kontrast yeterli (mute metin sadece ikincil bilgide).
