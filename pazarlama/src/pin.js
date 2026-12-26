// Pinterest pini: 1000x1500 (2:3). İki tasarım: "gece" (gece mavisi kadife) ve "krem" (açık zemin).
import fs from 'node:fs';
import { RENK, font, tuval, kadifeZemin, kremZemin, urunKarti, golgeliCiz, rozet, ayrac, aralikliYaz, satirlar, markaImzasi } from './tasarim.js';

const EN = 1000, BOY = 1500;

export async function pinUret(gorsel, metin, tasarim, hedef) {
  const koyu = tasarim !== 'krem';
  const [c, ctx] = tuval(EN, BOY);
  ctx.drawImage(koyu ? kadifeZemin(EN, BOY, metin.urun_id.length + 3) : kremZemin(EN, BOY), 0, 0);
  ctx.textAlign = 'center';

  // Üst etiket: kategori, altın aralıklı büyük harf
  ctx.font = font(600, 24); ctx.fillStyle = koyu ? RENK.altin : '#a8864a';
  aralikliYaz(ctx, metin.kategori_etiketi.toUpperCase(), EN / 2, 100, 7);
  ayrac(ctx, EN / 2, 128, 120, koyu ? RENK.altin : '#b89558');

  // Ürün kartı
  const kx = 100, ky = 160, kw = 800, kh = 860;
  const kart = await urunKarti(gorsel, kw, kh, { yaricap: 30, zemin: koyu ? RENK.krem : '#fffdf8' });
  golgeliCiz(ctx, kart, kx, ky, kw, kh, koyu ? 0.55 : 0.18);

  // Ürün adı
  const baslik = satirlar(ctx, metin.kisa_ad, 820, 500, 64, 'Playfair', 2);
  ctx.font = font(500, baslik.boyut, 'Playfair');
  ctx.fillStyle = koyu ? RENK.beyaz : RENK.murekkep;
  let y = 1112;
  for (const s of baslik.satirlar) { ctx.fillText(s, EN / 2, y); y += baslik.boyut * 1.18; }

  // Avantaj cümlesi
  const av = satirlar(ctx, metin.avantajlar[0], 800, 400, 34, 'Playfair Italic', 1, 0.75);
  ctx.font = font(400, av.boyut, 'Playfair Italic');
  ctx.fillStyle = koyu ? RENK.altinAcik : '#8a6d3b';
  ctx.fillText(av.satirlar[0], EN / 2, y + 14);

  // Kargo rozeti ve marka imzası
  rozet(ctx, metin.kargo.toUpperCase(), EN / 2, 1342, 21, { dolu: !koyu });
  await markaImzasi(ctx, EN / 2, 1432, 19, koyu ? 'rgba(248,244,236,0.85)' : RENK.murekkep, koyu ? 'beyaz' : 'koyu');

  fs.writeFileSync(hedef, await c.encode('jpeg', 92));
  return hedef;
}
