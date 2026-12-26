// Pazar ayarlarını ve dil paketini yükler, kontrol eder.
// Her pazar (mağaza + ülke + dil + para birimi + yayın saatleri) pazarlar/<ad>.json dosyasıdır; kod değişmeden yeni pazar eklenir.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const KOK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const yol = (...p) => path.join(KOK, ...p);

export function pazarlariListele() {
  return fs.readdirSync(yol('pazarlar')).filter(f => f.endsWith('.json')).map(f => {
    const a = JSON.parse(fs.readFileSync(yol('pazarlar', f), 'utf8'));
    return { dosya: f, ad: a.ad, aktif: !!a.aktif, aciklama: a.aciklama };
  });
}

const ZORUNLU = ['ad', 'magaza', 'dil', 'ulkeler', 'kargo_rozeti', 'yayin', 'kategoriler'];

export function pazarYukle(ad) {
  const dosya = [yol('pazarlar', `${ad}.json`), yol('pazarlar', `_ornek-${ad}.json`)].find(f => fs.existsSync(f));
  if (!dosya) throw new Error(`Pazar bulunamadı: ${ad}. Var olanlar: ${pazarlariListele().map(p => p.ad).join(', ')}`);
  const pazar = JSON.parse(fs.readFileSync(dosya, 'utf8'));
  for (const k of ZORUNLU) if (pazar[k] == null) throw new Error(`${path.basename(dosya)}: "${k}" ayarı eksik`);
  const dilDosya = yol('diller', `${pazar.dil}.json`);
  if (!fs.existsSync(dilDosya)) throw new Error(`Dil paketi yok: diller/${pazar.dil}.json`);
  const dil = JSON.parse(fs.readFileSync(dilDosya, 'utf8'));
  for (const kat of Object.keys(pazar.kategoriler)) {
    if (!dil.kategoriler[kat]) throw new Error(`diller/${pazar.dil}.json içinde "${kat}" kategorisi yok`);
  }
  const p = pazar.yayin.pencere;
  if (!/^\d\d:\d\d$/.test(p.baslangic) || !/^\d\d:\d\d$/.test(p.bitis)) throw new Error('yayin.pencere saatleri SS:DD olmalı');
  return { pazar, dil };
}

export function ciktiKlasoru(pazarAd) {
  const kok = process.env.PAZARLAMA_CIKTI || yol('cikti');
  const k = path.join(kok, pazarAd);
  fs.mkdirSync(k, { recursive: true });
  return k;
}
