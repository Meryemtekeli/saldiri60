<div align="center">

# 🌍 Bir Saldırının 60 Saniyesi

**Bir siber saldırıyı 3D dünya üzerinde, saniye saniye izle — sonra sıra sende.**

🔗 **Canlı site:** **[main.dvdwmnz5jeetl.amplifyapp.com](https://main.dvdwmnz5jeetl.amplifyapp.com)** (AWS Amplify Hosting)

![React](https://img.shields.io/badge/React_19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS_4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-000000?style=for-the-badge&logo=threedotjs&logoColor=white)
![Framer Motion](https://img.shields.io/badge/Framer_Motion-0055FF?style=for-the-badge&logo=framer&logoColor=white)
![AWS Amplify](https://img.shields.io/badge/AWS_Amplify-FF9900?style=for-the-badge&logo=awsamplify&logoColor=white)

</div>

---

## 📖 Genel Bakış

**Bir Saldırının 60 Saniyesi**, siber saldırıların nasıl gerçekleştiğini anlatan interaktif bir web deneyimidir. Kullanıcı sayfayı kaydırdıkça, Elazığ'daki kurgusal bir şirkete yönelen tek bir saldırıyı dört aşamada takip eder. Ardından bir savunma oyunu oynar ve kendi kurumunun siber direncini ölçer.

AWS Fırat **Ctrl + Alt + Design** Front-End Hackathonu kapsamında 6 saat içinde geliştirilmiştir.

> Kaspersky Cybermap gibi tehdit haritalarından ilham alınmıştır. Bu haritalar saldırıları yalnızca gösterir. Bu proje ise tek bir saldırının hikâyesini anlatır ve kullanıcıyı savunmaya dahil eder.

## ✨ Özellikler

| Bölüm | Açıklama |
|---|---|
| 🎬 **Sinematik açılış** | Terminal tarzı açılış sekansı. Atlanabilir ve oturum başına bir kez gösterilir. |
| 🌍 **3D saldırı dünyası** | Canlı saldırı yaylarının uçtuğu, noktalı 3D dünya. Kamera hikâye aşamasına göre Elazığ'a yakınlaşır. |
| ⏱️ **60 saniyelik zaman çizelgesi** | Scroll ilerlemesi saldırı saatine (00:00 → 01:00) dönüşür. Aşama göstergesi de vardır. |
| 01 🔍 **Keşif** | Satır satır akan port tarama ve OSINT simülasyonu. |
| 02B 🧪 **Oltalama laboratuvarı** | 8 vaka (e-posta, SMS, site); her karardan sonra açıklanabilir model analizi: oltalama olasılığı ve özellik katkıları. |
| 02 🎣 **Oltalama** | Sahte e-postada tehlike işaretleri sırayla belirir. "Tıkla / Bildir" seçimi yapılır. |
| 03 🦠 **Sızma** | Zararlı yazılımın ağ diyagramında cihazdan cihaza yayılması. |
| 04 🛡️ **Savunma** | Aynı saldırının MFA, eğitim, segmentasyon ve yedekle durdurulması. Kaybedilen veri 4.2 GB'tan 0 MB'a iner. |
| 05 🎮 **Savunma oyunu** | Canvas tabanlı, 30 saniyelik oyun. Elazığ'a gelen paketlere dokunarak engellenir. |
| 📡 **Canlı SOC paneli** | Simüle olay akışı: saniyelik zaman serisi, tür dağılımı (donut), en çok saldıran kaynaklar, risk göstergesi ve canlı olay günlüğü. Grafikler kütüphanesiz SVG. |
| 🧠 **PhishGuard AI entegrasyonu** | Ekibimizin önceki projesi [AI-Phishing-Detection-Risk-Analysis](https://github.com/ygagrup13/AI-Phishing-Detection-Risk-Analysis) tarayıcıya taşındı: 21 URL özelliği (Python ile birebir eşleşen JS portu, 1.504 URL'de 0 fark), 40 ağaçlı Random Forest JSON olarak çalışır (test: doğruluk %85.9, duyarlılık %90.6, AUC 0.954). |
| 🔎 **Link / e-posta analizörü** | Kullanıcının yapıştırdığı linki veya metni 19 özellikle canlı analiz eder; lojistik skor (σ(−1.2 + Σw)), SHAP tarzı katkı çubukları ve kök alan adı ayrıştırması. Tamamen tarayıcıda. |
| 🔐 **Parola simülatörü** | Ham ve örüntü tabanlı entropi (sözlük, yıl, leetspeak, ardışık dizi); çevrimiçi / GPU / GPU kümesi senaryolarında kırılma süresi. Parola hiçbir yere gönderilmez. |
| 06 📊 **Risk testi** | 6 soruluk siber direnç testi. Sonunda kişisel öneriler ve PNG olarak indirilebilir paylaşım kartı verilir. |

## 🏗️ Mimari / Akış

```mermaid
flowchart TD
    A[BootIntro<br/>Sinematik açılış] --> B[Hero<br/>3D AttackGlobe]
    B --> C[StoryTimer<br/>Scroll → 00:00-01:00]
    C --> D[01 Keşif]
    D --> E[02 Oltalama]
    E --> F[03 Sızma]
    F --> G[04 Savunma]
    G --> H[05 DefenseGame<br/>Canvas + rAF]
    H --> I[06 RiskTest<br/>Skor + PNG kart]
    B -. IntersectionObserver ile aşama .-> J{{Globe kamera<br/>pointOfView}}
    D -.-> J
    F -.-> J
    G -.-> J
```

**Teknik kararlar:**

- **Tek sabit 3D sahne:** Dünya, sayfa boyunca `position: fixed` arka planda kalır. `IntersectionObserver` aktif bölümü bulur, kamera o aşamaya animasyonla geçer. Böylece sayfa kopuk bölümler yerine tek bir film gibi akar.
- **Performans:**
  - 3D bileşen `React.lazy` ile ayrı paket olarak yüklenir.
  - Mobilde saldırı sıklığı yarıya iner.
  - Oyun ve test bölümlerinde dünyanın render döngüsü `pauseAnimation()` ile durdurulur.
- **Oyun için canvas:** Her karede React state güncellemek yerine oyun durumu `useRef` içinde tutulur. Arayüz (HUD) seyrek güncellenir.
- **Türkçe karakter:** 3D yazı fontu "ğ" harfini desteklemediği için hedef etiketi HTML katmanı olarak çizilir.
- **Erişilebilirlik:** `prefers-reduced-motion` desteklenir, test klavyeyle (1/2/3) cevaplanabilir.

## 🚀 Kurulum ve Çalıştırma

```bash
git clone https://github.com/Meryemtekeli/saldiri60.git
cd saldiri60
npm install
npm run dev      # http://localhost:5173
npm run build    # üretim çıktısı: dist/
```

**Yayın:** GitHub reposu AWS Amplify Hosting'e bağlıdır. `main` dalına yapılan her push otomatik olarak derlenip yayına alınır.

## 📁 Proje Yapısı

```
saldiri60/
├── public/
│   ├── countries.geojson        # Dünya ülke sınırları (nokta deseni için)
│   └── img/
├── src/
│   ├── components/
│   │   ├── AttackGlobe.jsx      # 3D dünya, saldırı yayları, kamera
│   │   ├── BootIntro.jsx        # Sinematik açılış
│   │   ├── StoryTimer.jsx       # Scroll tabanlı 60 sn zaman çizelgesi
│   │   ├── DefenseGame.jsx      # Canvas savunma oyunu
│   │   ├── RiskTest.jsx         # Siber direnç testi + PNG kart
│   │   └── stages/
│   │       ├── Stage01Recon.jsx
│   │       ├── Stage02Phishing.jsx
│   │       ├── Stage03Breach.jsx
│   │       └── Stage04Defense.jsx
│   ├── data/cities.js           # Şehirler ve saldırı üretici
│   ├── App.jsx
│   └── index.css                # Tailwind tema renkleri ve fontları
└── vite.config.js
```

## 🛠️ Kullanılan Teknolojiler

- **React 19 + Vite:** bileşen yapısı ve hızlı geliştirme sunucusu
- **Tailwind CSS 4:** tema değişkenleri ile tutarlı tasarım sistemi
- **react-globe.gl / Three.js:** 3D dünya, yaylar, halkalar
- **Framer Motion:** scroll'a bağlı ve görünürlük tetiklemeli animasyonlar
- **Canvas API:** oyun döngüsü ve paylaşım kartı üretimi
- **AWS Amplify Hosting:** CI/CD ile otomatik yayın

> ⚠️ Sitedeki tüm kurumlar, markalar ve saldırı verileri kurgusaldır, eğitim amaçlıdır.
