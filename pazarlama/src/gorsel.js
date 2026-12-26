// Ürün görselini indirir (önbellekli), beyaz zemini algılar, kenar boşluklarını kırpar.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';

async function indir(url, hedef) {
  if (fs.existsSync(hedef) && fs.statSync(hedef).size > 0) return;
  if (!/^https?:\/\//.test(url)) { fs.copyFileSync(url, hedef); return; }
  let son;
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; wolflano-pazarlama/1.0)' }, signal: AbortSignal.timeout(60000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      fs.writeFileSync(hedef, Buffer.from(await r.arrayBuffer()));
      return;
    } catch (e) { son = e; await new Promise(s => setTimeout(s, 1500 * (i + 1))); }
  }
  throw new Error(`Görsel indirilemedi (${url}): ${son.message}`);
}

export async function gorselHazirla(url, onbellek) {
  fs.mkdirSync(onbellek, { recursive: true });
  const ad = crypto.createHash('md5').update(url).digest('hex').slice(0, 16);
  const ham = path.join(onbellek, ad + '.ham');
  const temiz = path.join(onbellek, ad + '.png');
  const bilgiDosya = path.join(onbellek, ad + '.json');
  if (fs.existsSync(temiz) && fs.existsSync(bilgiDosya)) return { dosya: temiz, ...JSON.parse(fs.readFileSync(bilgiDosya, 'utf8')) };
  await indir(url, ham);

  const img = sharp(ham, { failOn: 'none' }).rotate().flatten({ background: '#ffffff' });
  const { data, info } = await img.clone().resize(64, 64, { fit: 'fill' }).raw().toBuffer({ resolveWithObject: true });
  // Kenar piksellerinin çoğu beyaza yakınsa ürün beyaz zeminde çekilmiş demektir.
  let kenar = 0, beyaz = 0;
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
    if (x > 2 && x < 61 && y > 2 && y < 61) continue;
    const i = (y * 64 + x) * info.channels; kenar++;
    if (data[i] > 235 && data[i + 1] > 235 && data[i + 2] > 235) beyaz++;
  }
  const beyazZemin = beyaz / kenar > 0.8;
  let islem = img.clone();
  if (beyazZemin) islem = islem.trim({ background: '#ffffff', threshold: 18 });
  const buf = await islem.png().toBuffer();
  const meta = await sharp(buf).metadata();
  if (Math.min(meta.width, meta.height) < 300) throw new Error(`Görsel çok küçük (${meta.width}x${meta.height}): ${url}`);
  // Kırpılan beyaz zeminli ürüne nefes payı ekle (kenara yapışmasın)
  let son = buf;
  if (beyazZemin) {
    const pay = Math.round(Math.max(meta.width, meta.height) * 0.06);
    son = await sharp(buf).extend({ top: pay, bottom: pay, left: pay, right: pay, background: '#ffffff' }).png().toBuffer();
  }
  fs.writeFileSync(temiz, son);
  const m2 = await sharp(son).metadata();
  const bilgi = { beyazZemin, en: m2.width, boy: m2.height };
  fs.writeFileSync(bilgiDosya, JSON.stringify(bilgi));
  return { dosya: temiz, ...bilgi };
}
