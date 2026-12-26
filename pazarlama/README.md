# Wolflano içerik otomasyonu

Ürün görsellerinden **dikey video** (Reels / Shorts / TikTok, 1080×1920) ve **Pinterest pini** (1000×1500) üretir, her platforma uygun **İngilizce başlık, açıklama ve hashtag** yazar, paylaşımları **yayın penceresine** (WED2C için TR 17:00–01:00) dağıtır ve zamanı gelince **Pinterest API** ya da **webhook** (Make.com / n8n) ile gönderir.

Her şey GitHub Actions'ta çalışır; bilgisayar gerekmez. Telefondan GitHub uygulamasıyla: **Actions → İçerik otomasyonu → Run workflow**.

## Güvenlik kilidi
Hiçbir hesaba kendiliğinden bir şey gitmez. Canlı yayın için üçü birden gerekir:
1. `pazarlar/<pazar>.json` içinde `"yayin": { "acik": true }`
2. Depo değişkeni `YAYIN_ONAY = evet` (Settings → Secrets and variables → Actions → Variables)
3. İş `main` dalından çalışıyor olmalı

Biri eksikse **PROVA** çalışır: ne gönderileceği yazılır, gönderilmez.

## Yeni pazar eklemek (Almanya, Türkiye, Etsy, Trendyol…)
Kod değişmez. `pazarlar/` içine bir JSON dosyası koy: mağaza, ülkeler, dil, para birimi, kargo cümlesi, yayın saatleri, platformlar. Örnekler: `_ornek-etsy-de.json`, `_ornek-trendyol-tr.json`. Dil paketi `diller/<dil>.json` (en, de, tr hazır).

## Komutlar
```
node src/cli.js uret     --pazar wed2c-us-uk --adet 6     # pin + video + metin
node src/cli.js plan     --pazar wed2c-us-uk              # 7 günlük takvim
node src/cli.js yayinla  --pazar wed2c-us-uk [--canli]    # zamanı gelenler
node src/cli.js durum    --pazar wed2c-us-uk
node src/cli.js pazarlar
node src/cli.js pinterest-panolar                         # PINTEREST_TOKEN gerekir
```

## Gizli anahtarlar (Settings → Secrets → Actions)
| Ad | Ne için |
|---|---|
| `PINTEREST_TOKEN` | Pinterest API erişim anahtarı (pins:write, boards:read, boards:write) |
| `WEBHOOK_INSTAGRAM`, `WEBHOOK_YOUTUBE`, `WEBHOOK_FACEBOOK`, `WEBHOOK_TIKTOK` | Make.com / n8n senaryosunun webhook adresi |
| `WEBHOOK_SIRRI` | Webhook isteğini imzalar (X-Wolflano-Imza: sha256=…) |

## Webhook gövdesi
```json
{ "kaynak": "wolflano-pazarlama", "platform": "instagram", "tur": "video", "urun_id": "w5",
  "metin": { "altyazi": "…", "etiketler": ["#…"], "link": "…" },
  "medya": { "video_url": "https://…/video.mp4", "kapak_url": "https://…/kapak.jpg", "gorsel_url": null },
  "link": "https://wolflano.wed2c.com/…?utm_source=instagram…" }
```

## Dosyalar
- `veri/wed2c-urunler.json` — ürün listesi (id, başlık, kısa ifade, kategori, görseller, bağlantı, anahtar sözcükler)
- `src/pin.js`, `src/video.js`, `src/tasarim.js` — görsel tasarım (gece mavisi kadife, Playfair Display, altın)
- `src/metin.js` — platform metinleri, sezonlar (Sevgililer Günü, Anneler Günü ABD/İngiltere, yılbaşı)
- `src/zamanla.js` — takvim; `src/yayinla/` — Pinterest ve webhook köprüleri
- Çıktılar ve takvim: `icerik-ciktilari` dalı
