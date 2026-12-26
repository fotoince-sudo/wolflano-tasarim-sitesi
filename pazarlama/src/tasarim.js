// Ortak tasarım dili: renkler, yazı tipleri, kadife zemin, ürün kartı, rozet, logo.
// Mağaza kapağıyla aynı çizgi: gece mavisi kadife, Playfair Display başlık, altın aralıklı büyük harf.
import fs from 'node:fs';
import sharp from 'sharp';
import { createCanvas, GlobalFonts, loadImage } from '@napi-rs/canvas';
import { yol } from './ayarlar.js';

GlobalFonts.registerFromPath(yol('marka/fontlar/PlayfairDisplay.ttf'), 'Playfair');
GlobalFonts.registerFromPath(yol('marka/fontlar/PlayfairDisplay-Italic.ttf'), 'Playfair Italic');
GlobalFonts.registerFromPath(yol('marka/fontlar/Montserrat.ttf'), 'Montserrat');

export const RENK = {
  gece: '#0b1530', geceOrta: '#16244a', geceAcik: '#22356a',
  altin: '#c9a96e', altinAcik: '#e2c896',
  krem: '#f5efe4', kremKoyu: '#e9dfcd',
  beyaz: '#f8f4ec', murekkep: '#1a2340', gri: '#6b7186',
};

export const font = (agirlik, boyut, aile = 'Montserrat') => `${agirlik} ${boyut}px ${aile}`;

export function tuval(en, boy) { const c = createCanvas(en, boy); return [c, c.getContext('2d')]; }

export function yuvarlakDortgen(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

// Harf aralıklı yazı (altın büyük harf etiketler için). hiza: 'left' | 'center' | 'right'
export function aralikliYaz(ctx, metin, x, y, aralik, hiza = 'center') {
  const harfler = [...metin];
  const genislik = harfler.reduce((t, h) => t + ctx.measureText(h).width, 0) + aralik * (harfler.length - 1);
  let cx = hiza === 'center' ? x - genislik / 2 : hiza === 'right' ? x - genislik : x;
  const eski = ctx.textAlign; ctx.textAlign = 'left';
  for (const h of harfler) { ctx.fillText(h, cx, y); cx += ctx.measureText(h).width + aralik; }
  ctx.textAlign = eski;
  return genislik;
}
export function aralikliGenislik(ctx, metin, aralik) {
  const h = [...metin]; return h.reduce((t, c) => t + ctx.measureText(c).width, 0) + aralik * (h.length - 1);
}

// Metni verilen genişliğe satırlara böler; en çok `enCok` satır, sığmazsa yazıyı küçültür.
export function satirlar(ctx, metin, genislik, agirlik, boyut, aile, enCok = 3, enKucuk = 0.6) {
  let b = boyut;
  for (;;) {
    ctx.font = font(agirlik, b, aile);
    const kelimeler = metin.split(/\s+/); const satirlar = []; let s = '';
    for (const k of kelimeler) {
      const deneme = s ? s + ' ' + k : k;
      if (ctx.measureText(deneme).width <= genislik || !s) s = deneme; else { satirlar.push(s); s = k; }
    }
    if (s) satirlar.push(s);
    const tasan = satirlar.some(x => ctx.measureText(x).width > genislik);
    if ((satirlar.length <= enCok && !tasan) || b <= boyut * enKucuk) return { satirlar: dengele(ctx, satirlar, genislik), boyut: b };
    b = Math.round(b * 0.93);
  }
}
// İki satırlık başlıkta tek kelime alta düşmesin: satırları dengeler.
function dengele(ctx, satirlar, genislik) {
  if (satirlar.length !== 2) return satirlar;
  const k = satirlar.join(' ').split(' ');
  let enIyi = satirlar, fark = Infinity;
  for (let i = 1; i < k.length; i++) {
    const a = k.slice(0, i).join(' '), b = k.slice(i).join(' ');
    const wa = ctx.measureText(a).width, wb = ctx.measureText(b).width;
    if (wa > genislik || wb > genislik) continue;
    if (Math.abs(wa - wb) < fark) { fark = Math.abs(wa - wb); enIyi = [a, b]; }
  }
  return enIyi;
}

// Kadife gece mavisi zemin: derin gradyan + yumuşak kıvrım ışıkları + ince doku. Önbellekli.
const zeminOnbellek = new Map();
export function kadifeZemin(en, boy, tohum = 1) {
  const anahtar = `${en}x${boy}:${tohum}`;
  if (zeminOnbellek.has(anahtar)) return zeminOnbellek.get(anahtar);
  const [c, ctx] = tuval(en, boy);
  const g = ctx.createLinearGradient(0, 0, en * 0.4, boy);
  g.addColorStop(0, RENK.geceOrta); g.addColorStop(0.55, RENK.gece); g.addColorStop(1, '#070e22');
  ctx.fillStyle = g; ctx.fillRect(0, 0, en, boy);
  // kumaş kıvrımları: uzun, yumuşak, çapraz ışık bantları
  let s = tohum * 9301 + 49297;
  const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  for (let i = 0; i < 5; i++) {
    const y0 = boy * (i / 4) + (r() - 0.5) * boy * 0.15;
    ctx.save();
    ctx.globalAlpha = 0.025 + r() * 0.035;
    const bant = ctx.createLinearGradient(0, y0 - boy * 0.1, 0, y0 + boy * 0.1);
    bant.addColorStop(0, 'rgba(120,150,230,0)'); bant.addColorStop(0.5, 'rgba(140,165,235,1)'); bant.addColorStop(1, 'rgba(120,150,230,0)');
    ctx.fillStyle = bant;
    ctx.beginPath();
    ctx.moveTo(-50, y0);
    ctx.bezierCurveTo(en * 0.3, y0 - boy * (0.05 + r() * 0.08), en * 0.7, y0 + boy * (0.05 + r() * 0.08), en + 50, y0 - boy * 0.02);
    ctx.lineTo(en + 50, y0 + boy * 0.08); ctx.bezierCurveTo(en * 0.7, y0 + boy * 0.12, en * 0.3, y0, -50, y0 + boy * 0.07);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  // köşelerde koyulaşma
  const v = ctx.createRadialGradient(en / 2, boy * 0.45, Math.min(en, boy) * 0.2, en / 2, boy * 0.5, Math.max(en, boy) * 0.75);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.45)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, en, boy);
  // ince doku (bant izi oluşmasın diye)
  const img = ctx.getImageData(0, 0, en, boy); const d = img.data;
  for (let i = 0; i < d.length; i += 4) { const n = (r() - 0.5) * 7; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  ctx.putImageData(img, 0, 0);
  zeminOnbellek.set(anahtar, c);
  return c;
}

export function kremZemin(en, boy) {
  const [c, ctx] = tuval(en, boy);
  const g = ctx.createLinearGradient(0, 0, 0, boy);
  g.addColorStop(0, '#f8f3ea'); g.addColorStop(1, RENK.kremKoyu);
  ctx.fillStyle = g; ctx.fillRect(0, 0, en, boy);
  const img = ctx.getImageData(0, 0, en, boy); const d = img.data;
  let s = 7; const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  for (let i = 0; i < d.length; i += 4) { const n = (r() - 0.5) * 5; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  ctx.putImageData(img, 0, 0);
  return c;
}

// Ürün kartı: krem fotoğraf kartı. Beyaz zeminli ürünlerde beyaz, kremle "çarpılır"; ürün stüdyoda çekilmiş gibi durur.
export async function urunKarti(gorsel, en, boy, { yaricap = 28, ic = 0.08, cerceve = true, zemin = RENK.krem } = {}) {
  const img = await loadImage(fs.readFileSync(gorsel.dosya));
  const [c, ctx] = tuval(en, boy);
  ctx.save(); yuvarlakDortgen(ctx, 0, 0, en, boy, yaricap); ctx.clip();
  if (gorsel.beyazZemin) {
    const g = ctx.createRadialGradient(en / 2, boy * 0.42, 10, en / 2, boy / 2, Math.max(en, boy) * 0.75);
    g.addColorStop(0, '#fbf8f2'); g.addColorStop(1, zemin === RENK.krem ? '#ece3d3' : zemin);
    ctx.fillStyle = g; ctx.fillRect(0, 0, en, boy);
    const pay = Math.min(en, boy) * ic;
    const o = Math.min((en - 2 * pay) / img.width, (boy - 2 * pay) / img.height);
    const w = img.width * o, h = img.height * o;
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(img, (en - w) / 2, (boy - h) / 2, w, h);
    ctx.globalCompositeOperation = 'source-over';
  } else {
    const o = Math.max(en / img.width, boy / img.height);
    const w = img.width * o, h = img.height * o;
    ctx.drawImage(img, (en - w) / 2, (boy - h) / 2, w, h);
  }
  ctx.restore();
  if (cerceve) {
    ctx.strokeStyle = 'rgba(201,169,110,0.55)'; ctx.lineWidth = Math.max(1.5, en / 500);
    const i = Math.max(10, en * 0.022);
    yuvarlakDortgen(ctx, i, i, en - 2 * i, boy - 2 * i, Math.max(4, yaricap - i * 0.6)); ctx.stroke();
  }
  return c;
}

// Gölgeli yerleştirme
export function golgeliCiz(ctx, kaynak, x, y, w, h, golge = 0.45) {
  ctx.save();
  ctx.shadowColor = `rgba(0,0,0,${golge})`; ctx.shadowBlur = w * 0.08; ctx.shadowOffsetY = w * 0.035;
  ctx.drawImage(kaynak, x, y, w, h);
  ctx.restore();
}

// Altın çerçeveli hap rozet ("Free Shipping US & UK")
export function rozet(ctx, metin, cx, cy, boyut, { dolu = false } = {}) {
  ctx.font = font(600, boyut);
  const aralik = boyut * 0.16;
  const w = aralikliGenislik(ctx, metin, aralik) + boyut * 2.4, h = boyut * 2.5;
  yuvarlakDortgen(ctx, cx - w / 2, cy - h / 2, w, h, h / 2);
  if (dolu) { ctx.fillStyle = RENK.altin; ctx.fill(); ctx.fillStyle = RENK.gece; }
  else { ctx.strokeStyle = RENK.altin; ctx.lineWidth = Math.max(1.5, boyut / 9); ctx.stroke(); ctx.fillStyle = RENK.altinAcik; }
  ctx.textBaseline = 'middle';
  aralikliYaz(ctx, metin, cx, cy + boyut * 0.04, aralik, 'center');
  ctx.textBaseline = 'alphabetic';
  return { w, h };
}

// İnce altın ayraç çizgisi
export function ayrac(ctx, cx, y, w, renk = RENK.altin) {
  const g = ctx.createLinearGradient(cx - w / 2, 0, cx + w / 2, 0);
  g.addColorStop(0, 'rgba(201,169,110,0)'); g.addColorStop(0.5, renk); g.addColorStop(1, 'rgba(201,169,110,0)');
  ctx.fillStyle = g; ctx.fillRect(cx - w / 2, y, w, Math.max(1.5, w / 160));
}

let kurtOnbellek = new Map();
export async function kurtLogo(boy, renk = 'beyaz') {
  const k = `${boy}:${renk}`;
  if (!kurtOnbellek.has(k)) {
    let svg = fs.readFileSync(yol('marka/wolflano-kurt-beyaz.svg'), 'utf8');
    if (renk === 'altin') svg = svg.replace(/#(fff|ffffff|FFF|FFFFFF)\b/g, RENK.altin).replace(/fill="white"/g, `fill="${RENK.altin}"`);
    if (renk === 'koyu') svg = svg.replace(/#(fff|ffffff|FFF|FFFFFF)\b/g, RENK.gece).replace(/fill="white"/g, `fill="${RENK.gece}"`);
    const png = await sharp(Buffer.from(svg), { density: 400 }).resize({ height: boy }).png().toBuffer();
    kurtOnbellek.set(k, await loadImage(png));
  }
  return kurtOnbellek.get(k);
}

// "WOLFLANO" kelime markası: kurt başı + aralıklı yazı
export async function markaImzasi(ctx, cx, y, boyut, renk = RENK.beyaz, logoRenk = 'beyaz') {
  const logo = await kurtLogo(Math.round(boyut * 2.1), logoRenk);
  ctx.font = font(600, boyut);
  const aralik = boyut * 0.42;
  const yw = aralikliGenislik(ctx, 'WOLFLANO', aralik);
  const lw = logo.width, bosluk = boyut * 0.7;
  const top = lw + bosluk + yw;
  const x0 = cx - top / 2;
  ctx.drawImage(logo, x0, y - logo.height / 2);
  ctx.fillStyle = renk; ctx.textBaseline = 'middle';
  aralikliYaz(ctx, 'WOLFLANO', x0 + lw + bosluk, y + boyut * 0.05, aralik, 'left');
  ctx.textBaseline = 'alphabetic';
}
