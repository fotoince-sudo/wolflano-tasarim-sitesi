// Pinterest RSS köprüsü: zamanı gelen pin, panosunun RSS beslemesine eklenir.
// Pinterest (Ayarlar > Toplu pin oluştur > Otomatik yayınla) beslemeyi okur ve pinleri kendisi yayınlar (24 saat içinde, günde en çok 200).
// Her pano ayrı besleme: <çıktı>/<pazar>/rss/<kategori>.xml. Bağlantılar sahiplenilen alan adına (magaza.link_alan_adi) gitmeli.
import fs from 'node:fs';
import path from 'node:path';
import { jsonOku, jsonYaz } from '../ortak.js';

const ESKI_SINIR = 60; // beslemede tutulan en çok öğe

const kacir = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function panoAnahtari(pazar, panoAdi) {
  return Object.entries(pazar.kategoriler).find(([, ad]) => ad === panoAdi)?.[0] || 'genel';
}

export function beslemeAdresi(pazar, anahtar) {
  return (pazar.medya_adresi || '').replace(/\/?$/, '/') + `${pazar.ad}/rss/${anahtar}.xml`;
}

export function beslemeXml(pazar, anahtar, ogeler) {
  const panoAdi = pazar.kategoriler[anahtar] || pazar.magaza.ad;
  const site = `https://${pazar.magaza.link_alan_adi || pazar.magaza.alan_adi}/`;
  const satirlar = ogeler.map(o => [
    '    <item>',
    `      <title>${kacir(o.baslik)}</title>`,
    `      <link>${kacir(o.link)}</link>`,
    `      <guid isPermaLink="false">${kacir(o.guid)}</guid>`,
    `      <pubDate>${new Date(o.zaman).toUTCString()}</pubDate>`,
    `      <description>${kacir(`<img src="${o.gorsel}" alt="${kacir(o.alt_metin)}" /><p>${kacir(o.aciklama)}</p>`)}</description>`,
    `      <enclosure url="${kacir(o.gorsel)}" length="${o.boyut || 0}" type="image/jpeg" />`,
    `      <media:content url="${kacir(o.gorsel)}" medium="image" type="image/jpeg" width="1000" height="1500"><media:description>${kacir(o.alt_metin)}</media:description></media:content>`,
    '    </item>',
  ].join('\n'));
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/" xmlns:atom="http://www.w3.org/2005/Atom">',
    '  <channel>',
    `    <title>${kacir(`${pazar.magaza.ad} · ${panoAdi}`)}</title>`,
    `    <link>${kacir(site)}</link>`,
    `    <description>${kacir(`${panoAdi} from ${pazar.magaza.ad}. ${pazar.kargo_cumlesi || ''}`.trim())}</description>`,
    `    <language>${kacir(pazar.yazim || pazar.dil)}</language>`,
    `    <atom:link href="${kacir(beslemeAdresi(pazar, anahtar))}" rel="self" type="application/rss+xml" />`,
    ...satirlar,
    '  </channel>',
    '</rss>',
    '',
  ].join('\n');
}

function dosyalar(klasor, anahtar) {
  const k = path.join(klasor, 'rss'); fs.mkdirSync(k, { recursive: true });
  return { veri: path.join(k, `${anahtar}.json`), xml: path.join(k, `${anahtar}.xml`) };
}

// Her panonun beslemesi var olsun (boşsa da), Pinterest'e eklenecek adres hazır dursun.
export function beslemeleriHazirla(klasor, pazar) {
  for (const anahtar of Object.keys(pazar.kategoriler)) {
    const d = dosyalar(klasor, anahtar);
    const ogeler = jsonOku(d.veri, []);
    fs.writeFileSync(d.xml, beslemeXml(pazar, anahtar, ogeler));
  }
}

export async function rssPaylas(oge, { pazar, medyaYolu, medyaAdresi }) {
  const anahtar = panoAnahtari(pazar, oge.metin.pano);
  const klasor = medyaYolu('');
  const d = dosyalar(klasor, anahtar);
  const ogeler = jsonOku(d.veri, []);
  if (!ogeler.some(o => o.guid === oge.id)) {
    const gorselYolu = medyaYolu(oge.medya.gorsel);
    ogeler.unshift({
      guid: oge.id, urun_id: oge.urun_id, zaman: Date.now(),
      baslik: oge.metin.baslik, aciklama: oge.metin.aciklama, alt_metin: oge.metin.alt_metin,
      link: oge.metin.link, gorsel: medyaAdresi(oge.medya.gorsel),
      boyut: fs.existsSync(gorselYolu) ? fs.statSync(gorselYolu).size : 0,
    });
    ogeler.splice(ESKI_SINIR);
    jsonYaz(d.veri, ogeler);
  }
  fs.writeFileSync(d.xml, beslemeXml(pazar, anahtar, ogeler));
  return { dis_id: null, adres: beslemeAdresi(pazar, anahtar) };
}
