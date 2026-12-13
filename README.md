<div align="center">

# 🌍 Saldırı/60 — Bir Saldırının 60 Saniyesi

**Bir siber saldırıyı saniye saniye izle, kararı ver, savunmayı üstlen.**

### 🔗 [main.dvdwmnz5jeetl.amplifyapp.com](https://main.dvdwmnz5jeetl.amplifyapp.com)

![React](https://img.shields.io/badge/React_19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS_4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-000000?style=for-the-badge&logo=threedotjs&logoColor=white)
![Framer Motion](https://img.shields.io/badge/Framer_Motion-0055FF?style=for-the-badge&logo=framer&logoColor=white)
![AWS Amplify](https://img.shields.io/badge/AWS_Amplify-FF9900?style=for-the-badge&logo=awsamplify&logoColor=white)

![Ana sayfa](docs/screenshots/01-ana-sayfa.jpg)

</div>

## 📖 Proje Açıklaması

**Saldırı/60**, Elazığ'daki kurgusal bir şirkete yönelen tek bir siber saldırının 60 saniyesini anlatan, tamamen tarayıcıda çalışan interaktif bir siber güvenlik simülasyonudur. Ziyaretçi saldırıyı keşiften savunmaya kadar izler, oltalama mesajlarına karar verir, gerçek bir yapay zekâ modeliyle link analiz eder ve oyunlaştırılmış SOC araçlarıyla şehri savunur.

AWS Fırat **Ctrl + Alt + Design** Front-End Hackathonu kapsamında geliştirilmiştir.

## 💡 İlham Kaynağı

- **Canlı tehdit haritaları (ör. Kaspersky Cybermap):** saldırıları sadece *göstermek* yerine tek bir saldırının *hikâyesini anlatma* fikri.
- **Oltalama farkındalık testleri (ör. Google Phishing Quiz):** "gerçek mi, sahte mi?" kararını kart destesi ve açıklanabilir model analiziyle yeniden yorumladık.
- **Gerçek SOC ekranları:** canlı olay günlüğü, tehdit seviyesi ve savunma araçları (güvenlik duvarı, IPS/IDS, bal küpü).
- **Ekibimizin önceki projesi [PhishGuard AI](https://github.com/ygagrup13/AI-Phishing-Detection-Risk-Analysis):** oltalama tespit modelini sunucusuz olarak tarayıcıya taşıdık.
- **Elazığ:** hikâyenin hedefi ve oyunun haritası, kendi şehrimiz.

## ✨ Özellikler

| Kategori | Ne yapıyor? |
|---|---|
| 🏠 **Ana Sayfa** | Sinematik açılış, 3D dünyada canlı saldırı yayları, Elazığ'a yakınlaşan kamera, kayan saldırı bandı |
| ⏱️ **60 Saniye** | Keşif → Oltalama → Sızma → Savunma; scroll ile akan saldırı saati. Oltalama aşamasında 9 kartlık destede her karar için model analizi |
| 📡 **Canlı SOC** | Olay/dk, engelleme oranı, tehdit seviyesi, 60 sn zaman serisi, tür dağılımı ve canlı olay günlüğü (kütüphanesiz SVG) |
| 🧠 **AI Analiz** | Yapıştırılan link/e-postayı **kural katmanı + PhishGuard Random Forest** birlikte değerlendirir; olasılık, özellik katkıları ve kök alan adı ayrıştırması. Typosquatting ve homoglif tespiti |
| 🎮 **Siber Lab** | Elazığ haritası üzerinde savunma oyunu: 3 dalga, kombo ve 5 SOC yeteneği (Güvenlik Duvarı, IPS/IDS, Trafik Analizi, Bal Küpü, Anomali Tespiti). Parola kırılma simülatörü |
| 🌐 **Genel** | TR/EN dil desteği, ses efektleri, her kategoride sinematik arka plan videosu, mobil uyum, azaltılmış hareket desteği |

**PhishGuard AI (tarayıcıda):** 21 URL özelliği · 40 ağaçlı Random Forest · 51.044 URL ile eğitildi · test doğruluk %85,9, duyarlılık %90,6, AUC 0,954 · JS özellik çıkarıcısı Python ile 1.504 URL'de birebir aynı sonucu verir · veri hiçbir sunucuya gönderilmez.

## 🖼️ Görseller

| Oltalama kart destesi + model analizi | AI Analiz (PhishGuard) |
|---|---|
| ![Oltalama destesi](docs/screenshots/02-oltalama-destesi.jpg) | ![AI Analiz](docs/screenshots/03-ai-analiz.jpg) |

| Siber Lab — taktik radar savunma oyunu |
|---|
| ![Siber Lab](docs/screenshots/04-siber-lab.jpg) |

## 🏗️ Mimari / Akış

```mermaid
flowchart LR
    A[Ana Sayfa<br/>3D AttackGlobe] --> B[60 Saniye<br/>4 aşama + kart destesi]
    A --> C[Canlı SOC]
    A --> D[AI Analiz]
    A --> E[Siber Lab]
    D --> F[(phishguard-rf.json<br/>40 ağaç · 21 özellik)]
    B -. IntersectionObserver .-> G{{Globe kamera}}
```

- 3D sahne `React.lazy` ile ayrı yüklenir; görünmezken render durur, mobilde efektler hafifler.
- AWS Amplify Hosting ile CI/CD: her `git push` otomatik yayına girer.

## 🚀 Kurulum ve Çalıştırma

```bash
git clone https://github.com/Meryemtekeli/saldiri60.git
cd saldiri60
npm install
npm run dev      # http://localhost:5173
```

## 🛠️ Kullanılan Teknolojiler

React 19 · Vite · Tailwind CSS 4 · Three.js / react-globe.gl · Framer Motion · Canvas API · Web Audio API · AWS Amplify

> ⚠️ Sitedeki kurumlar, markalar ve saldırı akışı kurgusaldır; eğitim amaçlıdır.
