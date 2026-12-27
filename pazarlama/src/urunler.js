// Ürün listesini okur. Biçim: { urunler: [{ id, baslik, ifade, kategori, gorseller[], link, anahtar_kelimeler[], fiyat, aktif }] }
import fs from 'node:fs';
import { yol } from './ayarlar.js';

export function urunleriYukle(pazar) {
  const veri = JSON.parse(fs.readFileSync(yol(pazar.magaza.urun_listesi), 'utf8'));
  const sorunlar = [];
  const urunler = veri.urunler.filter(u => {
    if (u.aktif === false) return false;
    const eksik = ['id', 'baslik', 'kategori', 'link'].filter(k => !u[k]);
    if (eksik.length || !u.gorseller?.length) { sorunlar.push(`${u.id || '?'}: eksik ${[...eksik, !u.gorseller?.length && 'gorseller'].filter(Boolean).join(', ')}`); return false; }
    if (!pazar.kategoriler[u.kategori]) { sorunlar.push(`${u.id}: "${u.kategori}" kategorisi bu pazarda tanımlı değil`); return false; }
    return true;
  });
  return { urunler, sorunlar };
}

// "Angel Wings Necklace in 925 Sterling Silver" -> "Angel Wings Necklace"
export function kisaAd(baslik, dil) {
  let s = baslik;
  for (const k of dil.kisaltma_kaliplari || []) if (s.endsWith(k)) { s = s.slice(0, -k.length); break; }
  return s.trim();
}

export function sonEkliLink(link, pazar, kaynak, icerik) {
  const u = new URL(link);
  // mağazanın kendi alan adı (ör. WED2C mağazası wolflano.com üzerinde açılıyor)
  if (pazar.magaza?.link_alan_adi) u.hostname = pazar.magaza.link_alan_adi;
  if (!pazar.utm?.aktif) return u.toString();
  u.searchParams.set('utm_source', kaynak);
  u.searchParams.set('utm_medium', 'organic_social');
  u.searchParams.set('utm_campaign', pazar.utm.kampanya || pazar.ad);
  if (icerik) u.searchParams.set('utm_content', icerik);
  return u.toString();
}
