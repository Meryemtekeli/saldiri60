import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, animate, motion, useInView, useReducedMotion } from 'framer-motion'
import { useLang } from '../../lib/i18n'
import { sfx } from '../../lib/sound'

// ───────────────────────── Vaka verisi (tüm markalar kurgusaldır) ─────────────────────────
// Metin alanları { tr, en }; parts: [{ t, flag?: 'bad' | 'good', note? }]
const L = (tr, en) => ({ tr, en })
const S = (t) => ({ t: L(t, t) }) // iki dilde aynı parça (domain, sembol)

const TRICKS = {
  subdomain: L('Alt alan adı hilesi', 'Subdomain trick'),
  lookalike: L('Harf değişimi', 'Look-alike letters'),
  shortlink: L('Kısa link ve ödül', 'Short link & prize'),
  fakedomain: L('Sahte alan adı ve gizli link', 'Fake domain & hidden link'),
}

const RAW_CASES = [
  {
    id: 'kargo-mail',
    type: 'email',
    brand: 'KargoNet',
    verdict: 'phish',
    trick: 'fakedomain',
    meta: {
      from: [
        S('KargoNet <'),
        { t: L('bildirim@kargonet-destek.co', 'bildirim@kargonet-destek.co'), flag: 'bad', note: L('Gerçek alan adı değil: sona "-destek.co" eklenmiş.', 'Not the real domain: "-destek.co" was tacked on.') },
        S('>'),
      ],
      subject: [{ t: L('Paketiniz teslim edilemedi', 'Your parcel could not be delivered') }],
      cta: {
        label: L('Adresimi Doğrula', 'Verify My Address'),
        url: [
          { t: L('http://kargonet-dogrula.xyz', 'http://kargonet-dogrula.xyz'), flag: 'bad', note: L('Buton bambaşka bir adrese gidiyor: kargonet-dogrula.xyz, üstelik HTTPS yok.', 'The button points somewhere else entirely: kargonet-dogrula.xyz, and without HTTPS.') },
          S('/giris?id=4812'),
        ],
      },
    },
    parts: [
      { t: L('Değerli müşterimiz,', 'Dear customer,'), flag: 'bad', note: L('Seni adınla tanımıyor; binlerce kişiye aynı mail gitti.', 'It does not know your name; the same mail went to thousands.') },
      { t: L('\n\nAdres bilgileriniz eksik olduğu için paketiniz depoda bekliyor. ', '\n\nYour parcel is waiting at the depot because your address details are incomplete. ') },
      { t: L('24 saat içinde adresinizi doğrulamazsanız paket iade edilecektir.', 'If you do not verify your address within 24 hours, the parcel will be returned.'), flag: 'bad', note: L('"24 saat" düşünmeden hareket etmen için konuldu.', '"24 hours" is there so you act without thinking.') },
    ],
    explain: L('LinkedIn’den bulunan 48 çalışana giden mail buydu: sahte gönderen, genel hitap, aciliyet ve başka adrese giden link.', 'This is the mail sent to the 48 employees found on LinkedIn: fake sender, generic greeting, urgency and a link to another address.'),
  },
  {
    id: 'nova-mail',
    type: 'email',
    brand: 'Nova Bank',
    verdict: 'phish',
    trick: 'subdomain',
    meta: {
      from: [
        { t: L('Nova Bank Güvenlik <', 'Nova Bank Security <') },
        { t: L('guvenlik@novabank-destek.com', 'guvenlik@novabank-destek.com'), flag: 'bad', note: L("Gerçek alan adı novabank.com.tr. Sona eklenen '-destek.com' sahte.", "The real domain is novabank.com.tr. The appended '-destek.com' is fake.") },
        S('>'),
      ],
      subject: [{ t: L('Hesabınız askıya alındı!', 'Your account has been suspended!'), flag: 'bad', note: L('Panik yaratan konu satırı: düşünmeden tıklaman isteniyor.', 'A panic subject line: it wants you to click without thinking.') }],
      cta: {
        label: L('Hesabımı Doğrula', 'Verify My Account'),
        url: [
          S('https://novabank.com.tr.'),
          { t: L('hesap-dogrula.xyz', 'hesap-dogrula.xyz'), flag: 'bad', note: L("Alan adı sağdan okunur: asıl site 'hesap-dogrula.xyz'. Baştaki novabank.com.tr sadece süs.", "Domains read right to left: the real site is 'hesap-dogrula.xyz'. The novabank.com.tr part is decoration.") },
          S('/giris'),
        ],
      },
    },
    parts: [
      { t: L('Sayın Müşterimiz,', 'Dear Customer,'), flag: 'bad', note: L('Bankan seni adınla tanır; genel hitap toplu gönderimin işaretidir.', 'Your bank knows your name; a generic greeting signals a mass mailing.') },
      { t: L('\n\nHesabınızda şüpheli bir giriş tespit edildi. ', '\n\nSuspicious sign-in activity was detected on your account. ') },
      { t: L('2 saat içinde doğrulama yapmazsanız hesabınız kalıcı olarak kapatılacaktır.', 'If you do not verify within 2 hours, your account will be permanently closed.'), flag: 'bad', note: L('Aciliyet baskısı: süre sınırı kontrol etmeni engellemek için konur.', 'Urgency pressure: the deadline is there to stop you from checking.') },
    ],
    explain: L('Gönderen ve link sahte alan adlarına gidiyor; aciliyet dili ve genel hitap da tipik oltalama işaretleri.', 'Both sender and link use fake domains; urgent tone and a generic greeting are classic phishing signs.'),
  },
  {
    id: 'kargo-sms',
    type: 'sms',
    brand: 'KargoNet',
    verdict: 'safe',
    meta: { sender: [{ t: L('KARGONET', 'KARGONET'), flag: 'good', note: L('Kayıtlı gönderici başlığı, rastgele bir numara değil.', 'A registered sender ID, not a random number.') }] },
    parts: [
      { t: L('Sayın Ayşe K.,', 'Dear Ayşe K.,'), flag: 'good', note: L('Adınla hitap ediyor.', 'It addresses you by name.') },
      { t: L(' 4821 nolu gönderiniz bugün 14:00-18:00 arasında teslim edilecektir. ', ' your parcel #4821 will be delivered today between 14:00 and 18:00. ') },
      { t: L('Takip için KargoNet uygulamasını açabilirsiniz.', 'You can track it in the KargoNet app.'), flag: 'good', note: L('Link yok; seni zaten kullandığın uygulamaya yönlendiriyor.', 'No link; it points you to the app you already use.') },
    ],
    explain: L('Bilgi veriyor, senden hiçbir şey istemiyor: link, şifre ya da ödeme yok.', 'It informs you and asks for nothing: no link, password or payment.'),
  },
  {
    id: 'stream-site',
    type: 'site',
    brand: 'StreamBox',
    verdict: 'phish',
    trick: 'lookalike',
    meta: {
      secure: false,
      url: [
        { t: L('http://', 'http://'), flag: 'bad', note: L("Bağlantı şifresiz (http) ve adres çubuğunda 'Güvenli değil' yazıyor.", "The connection is unencrypted (http) and the address bar says 'Not secure'.") },
        S('www.'),
        { t: L('strearnbox.com', 'strearnbox.com'), flag: 'bad', note: L("'rn' harfleri yan yana 'm' gibi görünür: streambox değil strearnbox.", "'rn' side by side looks like 'm': it's strearnbox, not streambox.") },
        S('/hediye'),
      ],
      title: L('Hesabına giriş yap', 'Sign in to your account'),
      fields: [L('E-posta', 'Email'), L('Şifre', 'Password'), L('Kart numarası', 'Card number')],
      button: L('Hediyemi al', 'Claim my gift'),
    },
    parts: [
      { t: L('Tebrikler! 12 ay ücretsiz üyelik kazandınız.', 'Congratulations! You won a free 12-month membership.'), flag: 'bad', note: L('Beklenmedik ödül: oltalamanın en eski yemi.', 'An unexpected prize: the oldest bait in phishing.') },
      S(' '),
      { t: L('Hediyeni almak için kart bilgilerini doğrula.', 'Verify your card details to claim your gift.'), flag: 'bad', note: L('Ücretsiz bir şey için kart bilgisi istenmez.', 'Nobody needs your card for something free.') },
    ],
    explain: L('Taklit alan adı, şifresiz bağlantı ve "ücretsiz ama kartını gir" çelişkisi.', 'A look-alike domain, an unencrypted connection and the "free, but enter your card" contradiction.'),
  },
  {
    id: 'cloud-mail',
    type: 'email',
    brand: 'CloudDepo',
    verdict: 'safe',
    meta: {
      from: [
        S('CloudDepo <'),
        { t: L('bildirim@clouddepo.com', 'bildirim@clouddepo.com'), flag: 'good', note: L('Markanın kendi alan adı, ek ya da harf oyunu yok.', "The brand's own domain, no additions or letter tricks.") },
        S('>'),
      ],
      subject: [{ t: L('Yeni bir cihazdan giriş yapıldı', 'New sign-in from a device') }],
    },
    parts: [
      { t: L('Merhaba Ayşe,', 'Hi Ayşe,'), flag: 'good', note: L('Kişisel hitap.', 'Personal greeting.') },
      { t: L('\n\nHesabınıza Windows · Elazığ konumundan giriş yapıldı. ', '\n\nYour account was signed in from Windows · Elazığ. ') },
      { t: L('Bu siz değilseniz uygulamadaki Güvenlik sekmesinden oturumu kapatabilirsiniz.', "If this wasn't you, you can end the session from the Security tab in the app."), flag: 'good', note: L('Link vermiyor; işlemi kendi uygulamanda yapmanı söylüyor.', 'No link; it tells you to act inside your own app.') },
      S('\n\n'),
      { t: L('CloudDepo sizden asla e-postayla şifrenizi istemez.', 'CloudDepo will never ask for your password by email.'), flag: 'good', note: L('Gerçek kurumlar bu uyarıyı ekler.', 'Legitimate services include this warning.') },
    ],
    explain: L('Gerçek bir güvenlik bildirimi: doğru alan adı, kişisel hitap ve tıklanacak link yok.', 'A genuine security notice: correct domain, personal greeting and nothing to click.'),
  },
  {
    id: 'market-sms',
    type: 'sms',
    brand: 'MarketPlus',
    verdict: 'phish',
    trick: 'shortlink',
    meta: { sender: [{ t: L('+44 7700 900123', '+44 7700 900123'), flag: 'bad', note: L('Türk bir marka yabancı bir cep numarasından SMS atmaz.', "A Turkish brand doesn't text you from a foreign mobile number.") }] },
    parts: [
      S('MarketPlus: '),
      { t: L('5.000 TL hediye çeki kazandınız!', 'You won a 5,000 TL gift voucher!'), flag: 'bad', note: L('Katılmadığın çekilişten ödül.', "A prize from a draw you never entered.") },
      S(' '),
      { t: L('Son 3 saat:', 'Last 3 hours:'), flag: 'bad', note: L('Aciliyet baskısı.', 'Urgency pressure.') },
      S(' '),
      { t: L('kisa.lnk/mp5000', 'kisa.lnk/mp5000'), flag: 'bad', note: L('Kısa link gerçek adresi gizler; nereye gittiğini göremezsin.', "A short link hides the real address; you can't see where it goes.") },
    ],
    explain: L('Yabancı numara, ödül, süre baskısı ve adresi gizleyen kısa link bir arada.', 'Foreign number, prize, time pressure and a short link hiding the address, all at once.'),
  },
  {
    id: 'nova-site',
    type: 'site',
    brand: 'Nova Bank',
    verdict: 'safe',
    meta: {
      secure: true,
      url: [
        S('https://'),
        { t: L('www.novabank.com.tr', 'www.novabank.com.tr'), flag: 'good', note: L('Doğru alan adı, şifreli bağlantı (kilit simgesi).', 'Correct domain and an encrypted connection (padlock).') },
        S('/bireysel/giris'),
      ],
      title: L('Bireysel İnternet Şubesi', 'Personal Online Banking'),
      fields: [L('Müşteri No / T.C. Kimlik No', 'Customer No / National ID'), L('Şifre', 'Password')],
      button: L('Giriş', 'Sign in'),
    },
    parts: [
      { t: L('Nova Bank çalışanları şifrenizi asla telefonla veya e-postayla sormaz.', 'Nova Bank staff will never ask for your password by phone or email.'), flag: 'good', note: L('Gerçek banka sayfalarındaki standart uyarı.', 'The standard warning on real bank pages.') },
    ],
    explain: L('Adres çubuğunda doğru alan adı ve kilit var; sayfada ödül ya da panik dili yok.', 'The address bar shows the right domain and a padlock; no prizes or panic on the page.'),
  },
  {
    id: 'cloud-phish',
    type: 'email',
    brand: 'CloudDepo',
    verdict: 'phish',
    trick: 'lookalike',
    meta: {
      from: [
        { t: L('CloudDepo Destek <destek@', 'CloudDepo Support <destek@') },
        { t: L('c1ouddepo.com', 'c1ouddepo.com'), flag: 'bad', note: L("'l' yerine '1' yazılmış: c1ouddepo.", "A '1' instead of an 'l': c1ouddepo.") },
        S('>'),
      ],
      subject: [{ t: L('Depolama alanınız doldu: dosyalarınız silinecek', 'Storage full: your files will be deleted'), flag: 'bad', note: L('Kayıp korkusuyla aciliyet yaratıyor.', 'It creates urgency through fear of loss.') }],
      cta: {
        label: L('Ücretsiz Alan Talep Et', 'Claim Free Storage'),
        url: [{ t: L('http://kisa.lnk/cd-depo', 'http://kisa.lnk/cd-depo'), flag: 'bad', note: L('Şifresiz bağlantı ve gerçek adresi gizleyen kısa link.', 'An unencrypted, shortened link that hides the real address.') }],
      },
    },
    parts: [
      { t: L('Değerli kullanıcı,', 'Dear user,'), flag: 'bad', note: L('Genel hitap.', 'Generic greeting.') },
      { t: L('\n\nDepolama alanınız %100 doldu. Dosyalarınızın silinmemesi için ücretsiz ek alanınızı hemen talep edin.', '\n\nYour storage is 100% full. Claim your free extra space now so your files are not deleted.') },
    ],
    explain: L('Tek harfi değiştirilmiş alan adı ve kısa link; gerçek servis seni uygulamaya yönlendirirdi.', 'A domain with one letter swapped and a short link; the real service would send you to its app.'),
  },
  {
    id: 'market-mail',
    type: 'email',
    brand: 'MarketPlus',
    verdict: 'safe',
    meta: {
      from: [
        S('MarketPlus <'),
        { t: L('siparis@marketplus.com.tr', 'siparis@marketplus.com.tr'), flag: 'good', note: L('Markanın gerçek alan adı.', "The brand's real domain.") },
        S('>'),
      ],
      subject: [
        { t: L('Siparişiniz kargoya verildi ', 'Your order has shipped ') },
        { t: L('(#MP-20481)', '(#MP-20481)'), flag: 'good', note: L('Gerçekten verdiğin siparişin numarası.', 'The number of an order you actually placed.') },
      ],
      cta: {
        label: L('Siparişimi görüntüle', 'View my order'),
        url: [
          S('https://'),
          { t: L('www.marketplus.com.tr', 'www.marketplus.com.tr'), flag: 'good', note: L('Link markanın kendi alan adına gidiyor.', "The link goes to the brand's own domain.") },
          S('/hesabim/siparisler'),
        ],
      },
    },
    parts: [
      { t: L('Merhaba Ayşe,', 'Hi Ayşe,'), flag: 'good', note: L('Kişisel hitap.', 'Personal greeting.') },
      { t: L('\n\nSipariş ettiğiniz 2 ürün bugün kargoya verildi. Tahmini teslim: 2 iş günü.', '\n\nThe 2 items you ordered shipped today. Estimated delivery: 2 business days.') },
    ],
    explain: L('Beklediğin bir siparişle ilgili, doğru alan adından geliyor ve link de aynı alan adına gidiyor.', "It's about an order you're expecting, comes from the right domain, and links to that same domain."),
  },
]


// ───────────────────────── Model özellikleri (açıklanabilir skor için) ─────────────────────────
const F = {
  domain: L('Alan adı benzerliği', 'Look-alike domain'),
  subdomain: L('Alt alan adı hilesi', 'Subdomain trick'),
  panic: L('Panik konu satırı', 'Panic subject line'),
  generic: L('Genel hitap', 'Generic greeting'),
  urgency: L('Aciliyet dili', 'Urgency language'),
  nohttps: L('HTTPS / kilit yok', 'No HTTPS / padlock'),
  prize: L('Beklenmedik ödül', 'Unexpected prize'),
  cardreq: L('Kart bilgisi talebi', 'Card details request'),
  foreign: L('Yabancı gönderici', 'Foreign sender'),
  shortlink: L('Kısa bağlantı', 'Short link'),
  regsender: L('Kayıtlı gönderici', 'Registered sender'),
  personal: L('Kişisel hitap', 'Personal greeting'),
  inapp: L('Resmi kanala yönlendirme', 'Points to official channel'),
  official: L('Resmi alan adı', 'Official domain'),
  secure: L('HTTPS + doğru alan adı', 'HTTPS + correct domain'),
  pwwarn: L('"Şifre sormayız" ibaresi', '"We never ask" notice'),
  orderref: L('Gerçek sipariş referansı', 'Real order reference'),
  hiddenlink: L('Gizli / yanıltıcı link', 'Hidden / misleading link'),
}
// Her vakadaki işaretli parçaların (numara sırasıyla) özelliği ve ağırlığı
const WEIGHTS = {
  'kargo-mail': [['domain', 0.38], ['generic', 0.18], ['urgency', 0.3], ['hiddenlink', 0.42]],
  'nova-mail': [['domain', 0.38], ['panic', 0.22], ['generic', 0.18], ['urgency', 0.3], ['subdomain', 0.45]],
  'kargo-sms': [['regsender', 0.3], ['personal', 0.22], ['inapp', 0.35]],
  'stream-site': [['nohttps', 0.32], ['domain', 0.42], ['prize', 0.28], ['cardreq', 0.4]],
  'cloud-mail': [['official', 0.38], ['personal', 0.22], ['inapp', 0.3], ['pwwarn', 0.2]],
  'market-sms': [['foreign', 0.34], ['prize', 0.28], ['urgency', 0.26], ['shortlink', 0.36]],
  'nova-site': [['secure', 0.45], ['pwwarn', 0.2]],
  'cloud-phish': [['domain', 0.4], ['urgency', 0.26], ['generic', 0.18], ['shortlink', 0.36]],
  'market-mail': [['official', 0.38], ['orderref', 0.24], ['personal', 0.22], ['official', 0.3]],
}

// Not taşıyan parçalara sırayla numara verir (rozet + açıklama listesi için)
function annotate(c) {
  let n = 0
  const notes = []
  const mark = (arr) =>
    (arr ?? []).map((p) => {
      if (p.flag && p.note) {
        n += 1
        const [fk, w] = WEIGHTS[c.id]?.[n - 1] ?? [null, 0]
        notes.push({ n, flag: p.flag, note: p.note, f: fk ? F[fk] : null, w })
        return { ...p, n }
      }
      return p
    })
  const meta = { ...c.meta }
  if (meta.from) meta.from = mark(meta.from)
  if (meta.sender) meta.sender = mark(meta.sender)
  if (meta.url) meta.url = mark(meta.url)
  if (meta.subject) meta.subject = mark(meta.subject)
  const parts = mark(c.parts)
  if (meta.cta) meta.cta = { ...meta.cta, url: mark(meta.cta.url) }
  return { ...c, meta, parts, notes }
}

const CASES = RAW_CASES.map(annotate)

const BRAND_COLOR = {
  'Nova Bank': '#1d4ed8',
  KargoNet: '#ea580c',
  StreamBox: '#be123c',
  CloudDepo: '#0369a1',
  MarketPlus: '#15803d',
}

const TYPE_LABEL = { email: L('E-POSTA', 'EMAIL'), sms: L('SMS', 'SMS'), site: L('SİTE', 'WEBSITE') }

const EASE = [0.22, 1, 0.36, 1]

function shuffle(arr) {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

function titleFor(score, t) {
  if (score >= 9) return t('Oltalama avcısı', 'Phish hunter')
  if (score >= 7) return t('Keskin göz', 'Sharp eye')
  if (score >= 5) return t('Dikkatli', 'Careful')
  return t('Kolay av', 'Easy prey')
}

// ───────────────────────── Vurgulanabilir metin parçası ─────────────────────────
function Seg({ p, revealed, light, reduce }) {
  const { t } = useLang()
  const text = t(p.t)
  if (!revealed || !p.flag) return <span>{text}</span>
  const bad = p.flag === 'bad'
  const tint = bad ? 'rgba(200, 20, 63,.16)' : 'rgba(70,181,143,.16)'
  const delay = reduce ? 0 : (p.n ?? 0) * 0.12
  return (
    <motion.span
      initial={reduce ? false : { backgroundSize: '0% 100%' }}
      animate={{ backgroundSize: '100% 100%' }}
      transition={{ delay, duration: 0.5, ease: EASE }}
      style={{
        backgroundImage: `linear-gradient(${tint}, ${tint})`,
        backgroundRepeat: 'no-repeat',
        boxDecorationBreak: 'clone',
        WebkitBoxDecorationBreak: 'clone',
      }}
      className={`underline decoration-1 underline-offset-[5px] ${bad ? 'decoration-danger' : 'decoration-safe'} ${light ? '' : 'text-paper'}`}
    >
      {text}
      {p.n && (
        <motion.sup
          initial={reduce ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: delay + 0.2, duration: 0.3 }}
          className={`ml-1 inline-grid h-4 min-w-4 place-items-center rounded-full border align-super font-mono text-[9px] font-semibold no-underline ${
            bad ? 'border-danger text-danger' : 'border-safe text-safe'
          }`}
        >
          {p.n}
        </motion.sup>
      )}
    </motion.span>
  )
}

function Segs({ parts, ...rest }) {
  return (parts ?? []).map((p, i) => <Seg key={i} p={p} {...rest} />)
}

// ───────────────────────── Görünümler ─────────────────────────
function EmailView({ c, revealed, reduce }) {
  const { t } = useLang()
  const { from, subject, cta } = c.meta
  return (
    <div className="panel hud">
      <div className="flex items-center justify-between border-b border-line px-5 py-2.5">
        <span className="kicker text-mute">{t('Gelen kutusu', 'Inbox')}</span>
        <span className="font-mono text-[11px] text-mute">10:42</span>
      </div>
      <div className="space-y-1.5 border-b border-line px-5 py-4 text-sm">
        <p className="break-words text-paper/90">
          <span className="mr-3 font-mono text-[11px] tracking-widest text-mute uppercase">{t('Kimden', 'From')}</span>
          <Segs parts={from} revealed={revealed} reduce={reduce} />
        </p>
        <p className="break-words font-medium text-paper">
          <span className="mr-3 font-mono text-[11px] tracking-widest text-mute uppercase">{t('Konu', 'Subject')}</span>
          <Segs parts={subject} revealed={revealed} reduce={reduce} />
        </p>
      </div>
      <div className="px-5 py-6 text-[15px] leading-relaxed whitespace-pre-line text-paper/85">
        <Segs parts={c.parts} revealed={revealed} reduce={reduce} />
      </div>
      {cta && (
        <div className="px-5 pb-6">
          <div
            aria-hidden="true"
            className="inline-block cursor-default rounded-sm px-4 py-2.5 text-sm font-semibold text-white"
            style={{ background: BRAND_COLOR[c.brand] }}
          >
            {t(cta.label)}
          </div>
          <p className="mt-3 font-mono text-[11px] break-all text-mute">
            <span className="text-mute/70">{t('bağlantı', 'link')} → </span>
            <Segs parts={cta.url} revealed={revealed} reduce={reduce} />
          </p>
        </div>
      )}
      <p className="border-t border-line px-5 py-2.5 font-mono text-[11px] tracking-widest text-mute uppercase">{c.brand}</p>
    </div>
  )
}

function SmsView({ c, revealed, reduce }) {
  const { t } = useLang()
  return (
    <div className="mx-auto w-full max-w-[340px] rounded-[2rem] border border-line bg-ink-2 p-3 shadow-[0_30px_80px_-30px_rgba(0,0,0,.9)]">
      <div className="mx-auto mb-3 h-1.5 w-16 rounded-full bg-line" aria-hidden="true" />
      <div className="flex flex-col items-center gap-1 border-b border-line pb-3">
        <div className="grid h-10 w-10 place-items-center rounded-full border border-gold/50 font-mono text-sm text-gold">{c.brand[0]}</div>
        <p className="font-mono text-xs text-paper">
          <Segs parts={c.meta.sender} revealed={revealed} reduce={reduce} />
        </p>
        <p className="font-mono text-[10px] tracking-widest text-mute uppercase">{t('Kısa mesaj · Bugün 10:42', 'Text message · Today 10:42')}</p>
      </div>
      <div className="min-h-48 px-1 py-5">
        <div className="max-w-[88%] rounded-2xl rounded-tl-sm bg-ink-3 px-4 py-3 text-sm leading-relaxed text-paper/90">
          <Segs parts={c.parts} revealed={revealed} reduce={reduce} />
        </div>
      </div>
    </div>
  )
}

function LockIcon() {
  return (
    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0" fill="currentColor" aria-hidden="true">
      <path d="M8 1a3 3 0 0 0-3 3v2H4a1 1 0 0 0-1 1v7a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V7a1 1 0 0 0-1-1h-1V4a3 3 0 0 0-3-3Zm-2 5V4a2 2 0 1 1 4 0v2H6Z" />
    </svg>
  )
}

function SiteView({ c, revealed, reduce }) {
  const { t } = useLang()
  const { secure, url, title, fields, button } = c.meta
  const color = BRAND_COLOR[c.brand]
  return (
    <div className="hud overflow-hidden border border-line bg-ink-2 shadow-[0_30px_80px_-30px_rgba(0,0,0,.9)]">
      <div className="flex items-center gap-3 border-b border-line px-3 py-2.5">
        <div className="hidden gap-1.5 sm:flex" aria-hidden="true">
          <span className="h-2.5 w-2.5 rounded-full bg-line" />
          <span className="h-2.5 w-2.5 rounded-full bg-line" />
          <span className="h-2.5 w-2.5 rounded-full bg-line" />
        </div>
        <div className="flex min-w-0 flex-1 items-center gap-2 rounded-sm border border-line bg-ink px-3 py-1.5 font-mono text-[11px] text-paper/80">
          {secure ? (
            <span className="text-safe"><LockIcon /></span>
          ) : (
            <span className="shrink-0 font-semibold text-danger">⚠ {t('Güvenli değil', 'Not secure')}</span>
          )}
          <span className="min-w-0 truncate">
            <Segs parts={url} revealed={revealed} reduce={reduce} />
          </span>
        </div>
      </div>
      {/* Sahte sayfa: tamamen işlevsiz görsel (gerçek input yok) */}
      <div className="pointer-events-none relative bg-[#f4f1ea] px-5 py-7 text-[#10162c] select-none sm:px-8">
        <span className="absolute top-3 right-3 border border-[#10162c]/30 px-2 py-0.5 font-mono text-[9px] tracking-widest text-[#10162c]/60">
          {t('SİMÜLASYON', 'SIMULATION')}
        </span>
        <p className="text-xl font-semibold" style={{ color }}>{c.brand}</p>
        <p className="mt-3 text-[15px] leading-relaxed">
          <Segs parts={c.parts} revealed={revealed} light reduce={reduce} />
        </p>
        <div aria-hidden="true" className="mx-auto mt-5 max-w-sm rounded-sm border border-[#10162c]/15 bg-white p-5 shadow-sm">
          <p className="mb-4 font-semibold">{t(title)}</p>
          {fields.map((f, i) => (
            <div key={i} className="mb-3">
              <div className="mb-1 text-xs text-[#10162c]/60">{t(f)}</div>
              <div className="h-10 rounded-sm border border-[#10162c]/20 bg-[#f4f1ea]" />
            </div>
          ))}
          <div className="mt-4 rounded-sm py-2.5 text-center text-sm font-semibold text-white" style={{ background: color }}>
            {t(button)}
          </div>
        </div>
      </div>
    </div>
  )
}

function CaseView(props) {
  if (props.c.type === 'sms') return <SmsView {...props} />
  if (props.c.type === 'site') return <SiteView {...props} />
  return <EmailView {...props} />
}

// ───────────────────────── Model analizi (açıklanabilir skor) ─────────────────────────
// Lojistik regresyon tarzı: z = b + Σ katkı ; p = 1 / (1 + e^-z)
// Katkılar vakadaki işaretlerden gelir: tehlike işareti +w (oltalama yönü), güven işareti −w (güvenli yönü).
const BIAS = -0.2

function scoreCase(c) {
  const feats = c.notes
    .filter((n) => n.f)
    .map((n) => ({ key: n.n, label: n.f, value: n.flag === 'bad' ? n.w : -n.w }))
    .sort((a, b) => Math.abs(b.value) - Math.abs(a.value))
  const z = BIAS + feats.reduce((s, f) => s + f.value, 0)
  const p = 1 / (1 + Math.exp(-z))
  return { feats, z, p }
}

function ModelPanel({ c, reduce }) {
  const { t } = useLang()
  const { feats, z, p } = useMemo(() => scoreCase(c), [c])
  const [pct, setPct] = useState(reduce ? Math.round(p * 100) : 0)
  useEffect(() => {
    if (reduce) { setPct(Math.round(p * 100)); return }
    const ctrl = animate(0, p * 100, { duration: 1.1, ease: 'easeOut', onUpdate: (v) => setPct(Math.round(v)) })
    return () => ctrl.stop()
  }, [p, reduce])
  const maxAbs = Math.max(0.5, ...feats.map((f) => Math.abs(f.value)))
  const phishy = p >= 0.5

  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: reduce ? 0 : 0.15, duration: 0.6, ease: EASE }}
      className="panel hud mt-6 px-5 py-5"
    >
      <div className="flex items-baseline justify-between gap-3">
        <p className="kicker">{t('Model analizi', 'Model analysis')}</p>
        <p className="font-mono text-[10px] text-mute">z = {z.toFixed(2)}</p>
      </div>

      <div className="mt-4 flex items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] tracking-widest text-mute uppercase">{t('Oltalama olasılığı', 'Phishing probability')}</p>
          <p className={`mt-1 font-mono text-5xl font-medium tabular-nums ${phishy ? 'text-danger' : 'text-safe'}`}>
            {pct}<span className="text-2xl text-mute">%</span>
          </p>
        </div>
        <p className={`mb-2 font-mono text-[11px] tracking-widest uppercase ${phishy ? 'text-danger' : 'text-safe'}`}>
          {phishy ? t('Sınıf: oltalama', 'Class: phishing') : t('Sınıf: güvenli', 'Class: legitimate')}
        </p>
      </div>

      {/* Olasılık çubuğu, 0.5 eşiği işaretli */}
      <div className="relative mt-3 h-1.5 bg-line" aria-hidden="true">
        <motion.div
          className={`absolute inset-y-0 left-0 ${phishy ? 'bg-danger' : 'bg-safe'}`}
          initial={reduce ? false : { width: '0%' }}
          animate={{ width: `${p * 100}%` }}
          transition={{ duration: 1.1, ease: EASE }}
        />
        <span className="absolute -top-1.5 left-1/2 h-4.5 w-px bg-gold" />
      </div>
      <div className="mt-1 flex justify-between font-mono text-[10px] text-mute" aria-hidden="true">
        <span>0</span><span className="text-gold">{t('eşik 0.5', 'threshold 0.5')}</span><span>100</span>
      </div>

      {/* Özellik katkıları (SHAP benzeri) */}
      <p className="mt-6 font-mono text-[11px] tracking-widest text-mute uppercase">{t('Özellik katkıları', 'Feature contributions')}</p>
      <ul className="mt-3 space-y-2.5">
        {feats.map((f, i) => {
          const w = `${(Math.abs(f.value) / maxAbs) * 50}%`
          const pos = f.value > 0
          return (
            <li key={f.key} className="grid grid-cols-[minmax(0,9.5rem)_1fr_3rem] items-center gap-3">
              <span className="truncate font-mono text-[11px] text-paper/80" title={t(f.label)}>{t(f.label)}</span>
              <span className="relative h-2" aria-hidden="true">
                <span className="absolute inset-y-[-3px] left-1/2 w-px bg-line" />
                <motion.span
                  className={`absolute inset-y-0 ${pos ? 'left-1/2 bg-danger' : 'right-1/2 bg-safe'}`}
                  initial={reduce ? false : { width: '0%' }}
                  animate={{ width: w }}
                  transition={{ delay: reduce ? 0 : 0.3 + i * 0.12, duration: 0.6, ease: EASE }}
                />
              </span>
              <span className={`text-right font-mono text-[11px] tabular-nums ${pos ? 'text-danger' : 'text-safe'}`}>
                {pos ? '+' : '−'}{Math.abs(f.value).toFixed(2)}
              </span>
            </li>
          )
        })}
      </ul>
      <div className="mt-2 flex justify-between font-mono text-[10px] text-mute" aria-hidden="true">
        <span>← {t('güvenli', 'legit')}</span><span>{t('oltalama', 'phishing')} →</span>
      </div>
      <p className="mt-4 border-t border-line pt-3 font-mono text-[10px] leading-relaxed text-mute">
        {t(
          'Lojistik regresyon tarzı açıklanabilir skor · özellik katkıları (temsili) · b = −0.20',
          'Logistic-regression style explainable score · feature contributions (illustrative) · b = −0.20'
        )}
      </p>
    </motion.div>
  )
}

// ───────────────────────── Kart destesi (Oltalama bölümünün içinde) ─────────────────────────
// İlk kart KargoNet maili (hikâyedeki saldırı); "Tekrar" denince diğerleri karışır, ilk kart sabit kalır.
function freshOrder() {
  return [CASES[0], ...shuffle(CASES.slice(1))]
}

// Destede arkada bekleyen kart: sadece tür ve marka silik görünür
function BackCard({ c, depth, fan, reduce }) {
  const { t } = useLang()
  const sign = depth % 2 ? 1 : -1
  const base = { y: 12 * depth, x: 8 * depth * sign, rotate: 2.2 * depth * sign, scale: 1 - 0.045 * depth }
  const spread = { y: 16 * depth, x: 28 * depth * sign, rotate: 4.5 * depth * sign, scale: 1 - 0.04 * depth }
  const target = fan ? spread : base
  return (
    <motion.div
      aria-hidden="true"
      className="panel absolute inset-0 overflow-hidden"
      style={{ zIndex: 10 - depth, transformOrigin: '50% 100%', borderColor: 'rgba(212,175,55,.45)' }}
      initial={reduce ? false : { opacity: 0, ...base }}
      animate={{ opacity: Math.max(0.25, 0.85 - depth * 0.2), ...target }}
      transition={{ duration: reduce ? 0 : 0.5, ease: EASE }}
    >
      <div className="absolute inset-x-0 bottom-0 flex items-center justify-between px-5 py-3">
        <span className="font-mono text-[10px] tracking-[0.2em] text-gold/70 uppercase">{t(TYPE_LABEL[c.type])}</span>
        <span className="font-mono text-[10px] tracking-[0.2em] text-paper/40 uppercase">{c.brand}</span>
      </div>
    </motion.div>
  )
}

export function PhishingDeck() {
  const { t, lang } = useLang()
  const reduce = useReducedMotion()
  const rootRef = useRef(null)
  const inView = useInView(rootRef, { amount: 0.3 })
  const [order, setOrder] = useState(CASES)
  const [idx, setIdx] = useState(0)
  const [answers, setAnswers] = useState({}) // id -> { choice, correct }
  const [done, setDone] = useState(false)
  const [shown, setShown] = useState(0)
  const [fan, setFan] = useState(false)

  const current = order[idx]
  const answer = current ? answers[current.id] : null
  const score = useMemo(() => Object.values(answers).filter((a) => a.correct).length, [answers])
  const total = order.length
  const behind = order.slice(idx + 1, idx + 4)

  const choose = (choice) => {
    if (!current || answer || done) return
    const correct = choice === current.verdict
    if (correct) sfx.correct()
    else sfx.wrong()
    setAnswers((prev) => ({ ...prev, [current.id]: { choice, correct } }))
  }

  const next = () => {
    if (!answer) return
    sfx.whoosh()
    if (idx < total - 1) setIdx((i) => i + 1)
    else setDone(true)
  }

  const restart = () => {
    sfx.click()
    setOrder(freshOrder())
    setIdx(0)
    setAnswers({})
    setDone(false)
    setShown(0)
  }

  // Klavye: ← güvenli, → oltalama, Enter sonraki (yalnızca bölüm ekrandayken)
  useEffect(() => {
    if (!inView) return
    const onKey = (e) => {
      const tag = e.target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return
      if (e.key === 'ArrowLeft') { e.preventDefault(); choose('safe') }
      else if (e.key === 'ArrowRight') { e.preventDefault(); choose('phish') }
      else if (e.key === 'Enter') { if (done) return; next() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // Sonuç: sayaç + ses
  useEffect(() => {
    if (!done) return
    if (score >= 7) sfx.success()
    else sfx.alarm()
    if (reduce) { setShown(score); return }
    const ctrl = animate(0, score, { duration: 1.1, ease: 'easeOut', onUpdate: (v) => setShown(Math.round(v)) })
    return () => ctrl.stop()
  }, [done, score, reduce])

  const weakness = useMemo(() => {
    const missed = order.filter((c) => answers[c.id] && !answers[c.id].correct)
    const tricks = {}
    missed.filter((c) => c.verdict === 'phish').forEach((c) => { tricks[c.trick] = (tricks[c.trick] ?? 0) + 1 })
    const top = Object.entries(tricks).sort((a, b) => b[1] - a[1])[0]
    if (top) return { label: t('En çok kandığın hile', 'The trick that fooled you most'), value: t(TRICKS[top[0]]) }
    if (missed.length) return { label: t('Durum', 'Status'), value: t('Hiçbir oltalamaya kanmadın, ama bazı gerçek mesajlara fazla şüpheyle yaklaştın.', "You didn't fall for any phishing, but you were too suspicious of some real messages.") }
    return { label: t('Durum', 'Status'), value: t('Hiçbir hileye kanmadın.', "You didn't fall for a single trick.") }
  }, [answers, order, t])

  const resultTone = score >= 7 ? 'text-safe' : score >= 5 ? 'text-gold' : 'text-danger'
  const isPhish = current?.verdict === 'phish'

  return (
    <div ref={rootRef} id="lab" className="relative">
      {/* İlerleme: KART 03 / 09 + segmentler */}
      <div className="mt-14 flex items-center gap-4">
        <p className="shrink-0 font-mono text-[11px] tracking-[0.2em] text-gold uppercase tabular-nums">
          {t('Kart', 'Card')} {String(done ? total : idx + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
        </p>
        <div className="flex flex-1 gap-1.5" aria-label={t('İlerleme', 'Progress')}>
          {order.map((c, i) => {
            const a = answers[c.id]
            const cls = a ? (a.correct ? 'bg-safe' : 'bg-danger') : i === idx && !done ? 'bg-gold shadow-[0_0_10px_rgba(255,217,102,.8)]' : 'bg-line'
            return <span key={c.id} className={`h-[3px] flex-1 transition-colors duration-500 ${cls}`} />
          })}
        </div>
        <p className="shrink-0 font-mono text-[11px] tracking-widest text-mute tabular-nums">{t('Skor', 'Score')} {score}</p>
      </div>

      {!done ? (
        <div className="mt-10 grid gap-10 md:grid-cols-12 md:gap-12">
          {/* Sol: deste */}
          <div className="min-w-0 md:col-span-7">
            <p className="mb-5 font-mono text-[11px] tracking-widest text-mute uppercase">
              {t(TYPE_LABEL[current.type])} · {current.brand}
              {idx === 0 && <span className="ml-2 text-gold">· {t('hikâyedeki mail', 'the mail from the story')}</span>}
            </p>
            <div
              className="relative pb-10 sm:pb-12"
              style={{ perspective: 1400 }}
              onMouseEnter={() => setFan(true)}
              onMouseLeave={() => setFan(false)}
            >
              {/* Arkadaki kartlar (en arkadan öne) */}
              <div className="absolute inset-x-0 top-0 bottom-10 sm:bottom-12">
                {[...behind].reverse().map((c) => {
                  const depth = behind.indexOf(c) + 1
                  return <BackCard key={c.id} c={c} depth={depth} fan={fan} reduce={reduce} />
                })}
              </div>

              {/* Öndeki aktif kart */}
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.div
                  key={current.id + lang}
                  className="relative z-20"
                  style={{ transformStyle: 'preserve-3d' }}
                  initial={reduce ? { opacity: 0 } : { opacity: 0, y: 26, scale: 0.955, rotateZ: 2 }}
                  animate={{ opacity: 1, y: 0, scale: 1, rotateZ: 0, x: 0, rotateY: 0 }}
                  exit={reduce ? { opacity: 0 } : { opacity: 0, x: -160, y: -30, rotateZ: -9, rotateY: 22 }}
                  transition={{ duration: reduce ? 0.2 : 0.6, ease: EASE }}
                >
                  <CaseView c={current} revealed={!!answer} reduce={reduce} />

                  {/* Karar mührü */}
                  <AnimatePresence>
                    {answer && (
                      <motion.div
                        key="stamp"
                        aria-hidden="true"
                        className={`pointer-events-none absolute top-4 right-4 z-30 border-2 px-3 py-1.5 font-mono text-xs font-semibold tracking-[0.25em] uppercase backdrop-blur-sm ${
                          isPhish
                            ? 'border-danger bg-bordo/70 text-paper shadow-[0_0_30px_rgba(224,32,79,.55)]'
                            : 'border-safe bg-ink/70 text-safe shadow-[0_0_30px_rgba(46,211,154,.45)]'
                        }`}
                        initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 1.8, rotate: -14 }}
                        animate={{ opacity: 1, scale: 1, rotate: -6 }}
                        transition={{ duration: reduce ? 0 : 0.45, ease: [0.2, 1.4, 0.4, 1] }}
                      >
                        {isPhish ? t('Oltalama', 'Phishing') : t('Güvenli', 'Legit')}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>

          {/* Sağ: karar paneli */}
          <div className="min-w-0 md:col-span-5">
            {!answer ? (
              <div className="md:sticky md:top-28">
                <p className="kicker">{t('Sen olsan?', 'What would you do?')}</p>
                <p className="mt-3 text-paper/75">
                  {t('Bu mesaj gerçek mi, oltalama mı? Kartı incele, karar ver.', 'Is this message real or phishing? Inspect the card and decide.')}
                </p>
                <div className="mt-6 grid gap-3">
                  <button
                    type="button"
                    onClick={() => choose('safe')}
                    className="flex min-h-20 w-full items-center justify-center gap-3 border-2 border-safe bg-gradient-to-r from-emerald-500 to-safe font-mono text-lg font-bold tracking-[0.2em] text-[#06281d] shadow-[0_0_40px_-6px_rgba(46,211,154,.75)] transition hover:scale-[1.02] hover:brightness-110 active:scale-[0.99]"
                  >
                    <span aria-hidden="true" className="text-2xl">✓</span><span>{t('GÜVENLİ', 'LEGIT')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => choose('phish')}
                    className="flex min-h-20 w-full items-center justify-center gap-3 border-2 border-[#ff4d6d] bg-gradient-to-r from-[#800020] to-[#e0204f] font-mono text-lg font-bold tracking-[0.2em] text-white shadow-[0_0_40px_-6px_rgba(224,32,79,.85)] transition hover:scale-[1.02] hover:brightness-110 active:scale-[0.99]"
                  >
                    <span aria-hidden="true" className="text-2xl">⚠</span><span>{t('OLTALAMA', 'PHISHING')}</span>
                  </button>
                </div>
                <p className="mt-5 font-mono text-[10px] leading-relaxed tracking-widest text-mute uppercase">
                  ← {t('güvenli', 'legit')} · → {t('oltalama', 'phishing')} · Enter {t('sonraki', 'next')}
                </p>
              </div>
            ) : (
              <div role="status">
                <motion.div
                  key={current.id + '-verdict'}
                  initial={reduce ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, ease: EASE }}
                >
                  <p className="kicker">{t('Sınıflandırma', 'Classification')}</p>
                  <p className={`display mt-3 text-5xl md:text-6xl ${isPhish ? 'text-danger' : 'text-safe'}`}>
                    {isPhish ? t('Oltalama', 'Phishing') : t('Güvenli', 'Legitimate')}
                  </p>
                  <p className={`mt-3 font-mono text-[11px] tracking-widest uppercase ${answer.correct ? 'text-safe' : 'text-danger'}`}>
                    {answer.correct ? t('● Doğru tahmin', '● Correct call') : t('● Yanlış tahmin', '● Wrong call')}
                  </p>
                  <p className="mt-4 text-[15px] leading-relaxed text-paper/75">{t(current.explain)}</p>

                  <ol className="mt-6 border-t border-line">
                    {current.notes.map((n) => (
                      <motion.li
                        key={n.n}
                        initial={reduce ? false : { opacity: 0, x: 8 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: reduce ? 0 : 0.15 + n.n * 0.08, duration: 0.4 }}
                        className="flex items-start gap-3 border-b border-line py-3 text-sm leading-snug text-paper/80"
                      >
                        <span
                          className={`mt-0.5 grid h-5 min-w-5 shrink-0 place-items-center rounded-full border font-mono text-[10px] ${
                            n.flag === 'bad' ? 'border-danger text-danger' : 'border-safe text-safe'
                          }`}
                        >
                          {n.n}
                        </span>
                        <span>{t(n.note)}</span>
                      </motion.li>
                    ))}
                  </ol>
                </motion.div>

                <ModelPanel key={current.id} c={current} reduce={reduce} />

                <button type="button" onClick={next} className="btn mt-6 min-h-14 w-full">
                  {idx < total - 1 ? t('Sonraki kart →', 'Next card →') : t('Sonucu gör →', 'See result →')}
                </button>
              </div>
            )}
          </div>
        </div>
      ) : (
        <motion.div
          key="result"
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: EASE }}
          className="panel hud mx-auto mt-12 max-w-2xl px-6 py-14 text-center sm:px-10"
        >
          <p className="kicker">{t('Deste tamamlandı', 'Deck complete')}</p>
          <p className="display mt-4 text-8xl text-paper tabular-nums sm:text-9xl">
            {shown}<span className="text-mute">/{total}</span>
          </p>
          <p className="mt-2 font-mono text-[11px] tracking-widest text-mute uppercase">{t('doğru', 'correct')}</p>
          <motion.p
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: reduce ? 0 : 1.1, duration: 0.5 }}
            className={`mt-4 font-mono text-sm tracking-[0.25em] uppercase ${resultTone}`}
          >
            {titleFor(score, t)}
          </motion.p>
          <div className="mx-auto mt-10 max-w-md border-t border-line pt-6">
            <p className="font-mono text-[11px] tracking-widest text-mute uppercase">{weakness.label}</p>
            <p className="mt-2 text-lg leading-snug text-paper">{weakness.value}</p>
          </div>
          <button type="button" onClick={restart} className="btn mt-10 min-h-14">
            ↻ {t('Tekrar', 'Try again')}
          </button>
        </motion.div>
      )}
    </div>
  )
}

export default PhishingDeck
