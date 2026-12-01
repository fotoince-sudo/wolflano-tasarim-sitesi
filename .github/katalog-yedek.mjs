// Yayın paketi (2026-12-01): mağaza verisinin o anki tam kopyasını magaza-katalog-yedek.json olarak dist/ içine yazar.
// Ziyaretçinin bağlantısı sunucuya yavaş ulaşırsa site 4 sn sonra bu kopyayla açılır, canlı veri gelince onunla yenilenir.
// Veri alınamazsa yayını durdurmaz; depodaki eski yedek kalır.
import fs from 'node:fs';
const URL = 'https://api.wolflano.com.tr/rest/v1/site_content?select=data&id=eq.main';
const KEY = 'sb_publishable_PP5xFd7ga61xaDOCHeET_Q_zfMaE_4G';
const hedef = process.argv[2] || 'dist/magaza-katalog-yedek.json';
for (let deneme = 1; deneme <= 3; deneme++) {
  try {
    const r = await fetch(URL, { headers: { apikey: KEY }, signal: AbortSignal.timeout(60000) });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const d = (await r.json())?.[0]?.data;
    if (!d || d.v !== 1 || !Array.isArray(d.products) || !d.products.length) throw new Error('veri eksik');
    fs.writeFileSync(hedef, JSON.stringify(d));
    console.log('Katalog yedeği yazıldı:', d.products.length, 'ürün,', (fs.statSync(hedef).size / 1024).toFixed(0), 'KB');
    process.exit(0);
  } catch (e) {
    console.log('Katalog yedeği deneme', deneme, 'olmadı:', e.message);
    await new Promise((r) => setTimeout(r, 5000));
  }
}
console.log('Katalog yedeği yenilenemedi; eski yedek kullanılacak.');
