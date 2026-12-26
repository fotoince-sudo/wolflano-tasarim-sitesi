import fs from 'node:fs';
import crypto from 'node:crypto';

// Tohumlu rastgele sayı: aynı ürün + gün hep aynı seçimi verir (tekrar çalışınca içerik değişmez).
export function tohumlu(...parcalar) {
  let h = crypto.createHash('sha256').update(parcalar.join('|')).digest().readUInt32LE(0) || 1;
  return () => { h ^= h << 13; h >>>= 0; h ^= h >>> 17; h ^= h << 5; h >>>= 0; return h / 4294967296; };
}
export const sec = (dizi, r) => dizi[Math.floor(r() * dizi.length) % dizi.length];
export function karistir(dizi, r) { const a = [...dizi]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

export function jsonOku(dosya, varsayilan) { try { return JSON.parse(fs.readFileSync(dosya, 'utf8')); } catch { return varsayilan; } }
export function jsonYaz(dosya, veri) { const g = dosya + '.gecici'; fs.writeFileSync(g, JSON.stringify(veri, null, 1)); fs.renameSync(g, dosya); }
export const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
