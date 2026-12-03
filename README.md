# 🔐 ŞİFRELEYİCİ — Online Çok Oyunculu Web Oyunu

**ŞİFRELEYİCİ**, 3–8 kişilik iletişim ve çıkarım kutu oyununun arkadaşlarla internet üzerinden canlı oynanabilen renkli ve eğlenceli web uygulamasıdır. Tüm kurallar `sifreleyici_detayli_kural_kitabi.md` dosyasına sadık kalınarak hazırlanmıştır.

---

## ✨ Özellikler

- **Gerçek Zamanlı Çok Oyunculu (Socket.IO):** Oda kodu (`4 haneli`) ve tek tıkla kopyalanabilen **Davet Linki** (`?room=XXXX`).
- **Tam Kural Uyumu:**
  - **Standart Mod (4–8 Oyuncu):** Beyaz Takım vs Siyah Takım, 2 Ele Geçirme (⚪) kazandırır, 2 İletişim Hatası (⚫) kaybettirir.
  - **3 Kişilik Özel Mod:** 2 kişilik takıma karşı 1 **Araya Giren** (5 turda 2 jeton hedefi, takımın hatalarının Araya Giren'e jeton kazandırması dahil).
  - **1. Tur Araya Girme Yasağı** ve **Şifreleyici Sessizlik Kuralı** (aktif şifreleyici tahmin yapamaz ve takım sohbetine yazamaz).
  - **Otomatik 30 Saniyelik Kum Saati:** Bir Şifreleyici ipuçlarını bitirince diğeri için geri sayım başlar; süre dolarsa taslak ipuçları otomatik gönderilir.
  - **Tekrar & Anahtar Kelime Koruması:** Aynı oyunda tekrar ipucu veya kendi gizli anahtar kelimesini yazma engeli.
  - **Beraberlik Bozma:** Önce puan hesabı (`+1 / -1`), hâlâ eşitse etkileşimli **4 Kelime Tahmini** aşaması, yine eşitse **Ortak Zafer**.
- **Sunucu Taraflı Bilgi Gizleme:** Rakibin gizli anahtar kelimeleri ve Şifreleyicinin gizli kodu yetkisiz oyunculara ağ üzerinden hiç gönderilmez.
- **650+ Özgün Türkçe Anahtar Kelime Havuzu:** Aynı odada yeni oyunlarda kelimeler tekrar etmez.
- **İnteraktif Çift Taraflı Not Kağıdı:** Her turun `?` ve `i` kayıtları, `1-2-3-4` kelime sütunları ve takım arkadaşlarıyla canlı paylaşılan gizli tahmin notları.
- **Bağlantı Kopmasına Dayanıklı:** Sayfa yenilense bile oyuncu aynı koltuğa otomatik geri döner.

---

## 💻 Kendi Bilgisayarında Çalıştırma

Node.js (18+) yüklü olmalıdır.

```bash
# 1. Bağımlılıkları yükle
npm install

# 2. Arayüzü derle ve sunucuyu başlat
npm run build
npm start
```

Tarayıcıdan `http://localhost:3000` adresini aç!
*(Geliştirme modunda canlı yenileme için `npm run dev` kullanabilirsin.)*

### Testleri Çalıştırma

```bash
npm test              # Oyun motoru birim testleri
node server/e2e.test.js  # 4 oyunculu canlı Socket.IO E2E testi
```

---

## 🌍 İnternete Yükleme Rehberi (Ücretsiz — Render.com)

Arkadaşlarınla farklı şehirlerden/telefonlardan oynamak için siteyi 5 dakikada ücretsiz yayınlayabilirsin:

### Yöntem 1: Render.com (Önerilen — `render.yaml` hazır!)
1. Bu proje klasörünü **GitHub**'da yeni bir depoya (repository) yükle.
2. [render.com](https://render.com) sitesine GitHub hesabınla ücretsiz giriş yap.
3. **New + → Blueprint** (veya **Web Service**) seçeneğine tıkla ve GitHub deponu seç.
   - `render.yaml` dosyasını otomatik tanıyacaktır. Manuel kurarsan:
     - **Runtime:** Node
     - **Build Command:** `npm install && npm run build`
     - **Start Command:** `npm start`
     - **Instance Type:** Free
4. **Deploy** butonuna bas! 2–3 dakika içinde `https://sifreleyici-online.onrender.com` gibi kalıcı bir adresin olacak.
5. Adresi arkadaşlarına gönder, **Oda Oluştur** de ve **Davet Linkini** paylaş!

> 💡 **Not:** Render ücretsiz planında 15 dakika kimse girmezse sunucu uykuya geçer; ilk açılışta uyanması ~30 saniye sürebilir, oyun sırasında ise kesintisiz çalışır.

### Yöntem 2: Railway.app veya Fly.io
- **Railway:** GitHub deponu bağla, otomatik olarak `npm run build` ve `npm start` ile yayına alır.
- **Docker destekli herhangi bir sunucu (Fly.io, VPS vb.):** Hazır `Dockerfile` ile tek komutla dağıtılabilir.
