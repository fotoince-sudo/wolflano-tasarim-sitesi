// Ürün görselini indirir (önbellekli), beyaz zemini algılar, kenar boşluklarını kırpar.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';
import { execFileSync } from 'node:child_process';

// Tedarikçi fotoğraflarındaki reklam yazılarını ("Smart Cat Toys" gibi) yakalar; varsa görsel lüks çizgiye uymaz.
let tesseractVar;
// Reklam bandı yazısı genelde Baş Harfi Büyük kelime dizisidir ("Smart Cat Toys", "Rotation Moon Table Lamp").
// Fotoğraf dokusundan çıkan rastgele harfler böyle art arda dizilmez; bu yüzden en az iki ardışık böyle kelime aranır.
const KELIME = /^([A-Z][a-z]{2,}|[A-Z]{3,})$/;
// Sözlük varsa (Ubuntu: wamerican) her kelime gerçek İngilizce kelime olmalı; "Lathe Mek" gibi doku gürültüsü elenir.
let sozluk;
function sozlukte(k) {
  if (sozluk === undefined) {
    try { sozluk = new Set(fs.readFileSync('/usr/share/dict/words', 'utf8').split('\n').map(x => x.toLowerCase())); } catch { sozluk = null; }
  }
  return !sozluk || sozluk.has(k.toLowerCase());
}
export function reklamYazisiBul(metin) {
  const bulunan = [];
  for (const satir of metin.split('\n')) {
    const t = satir.replace(/[|“”"‘’]/g, ' ').split(/\s+/).filter(Boolean);
    let dizi = [];
    for (const k of [...t, '']) {
      const temiz = k.replace(/^[^A-Za-z]+|[^A-Za-z]+$/g, '');
      if (KELIME.test(temiz) && /[aeiouyAEIOUY]/.test(temiz) && temiz === k.replace(/[,:]$/, '') && sozlukte(temiz)) dizi.push(temiz);
      else { if (dizi.length >= 2) bulunan.push(dizi.join(' ')); dizi = []; }
    }
  }
  return bulunan;
}
async function gorseldekiYazi(dosya) {
  if (tesseractVar === undefined) { try { execFileSync('tesseract', ['--version'], { stdio: 'ignore' }); tesseractVar = true; } catch { tesseractVar = false; } }
  if (!tesseractVar) return null;
  // OCR her ölçekte aynı sonucu vermiyor; birkaç ölçek ve okuma kipi birlikte denenir.
  const sonuc = new Set();
  const m = await sharp(dosya).metadata();
  const denemeler = [[1, '11'], [2, '11'], [2, '3'], [3, '11']];
  for (const [kat, psm] of denemeler) {
    const f = dosya.replace(/\.png$/, `.ocr${kat}.png`);
    try {
      if (!fs.existsSync(f)) await sharp(dosya).grayscale().resize({ width: Math.min(3200, Math.round(m.width * kat)) }).png().toFile(f);
      const cikti = execFileSync('tesseract', [f, 'stdout', '--psm', psm, '-l', 'eng'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 60000 });
      for (const x of reklamYazisiBul(cikti)) sonuc.add(x);
    } catch { /* OCR çalışmazsa görsel elenmez */ }
  }
  for (const [kat] of denemeler) fs.rmSync(dosya.replace(/\.png$/, `.ocr${kat}.png`), { force: true });
  return [...sonuc];
}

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
  const yazi = await gorseldekiYazi(temiz);
  const bilgi = { beyazZemin, en: m2.width, boy: m2.height, yazi, metinli: yazi ? yazi.length > 0 : null };
  fs.writeFileSync(bilgiDosya, JSON.stringify(bilgi));
  return { dosya: temiz, ...bilgi };
}
