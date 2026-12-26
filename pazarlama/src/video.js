// Dikey kısa video: 1080x1920 (9:16), Reels / Shorts / TikTok / Pinterest video pini için.
// Kurgu (13 sn): 1) kanca + ürünün tamamı, ışık süzülmesi  2) yakın plan + 1. avantaj
// 3) geri çekilme + 2. avantaj  4) kapanış kartı: marka, "Shop now", alan adı, kargo rozeti.
// Kareler tuvalde çizilip doğrudan FFmpeg'e akıtılır; yazılar platform arayüzünün kapatmadığı güvenli alanda durur.
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { RENK, font, tuval, kadifeZemin, urunKarti, yuvarlakDortgen, rozet, ayrac, aralikliYaz, satirlar, kurtLogo, markaImzasi } from './tasarim.js';

const EN = 1080, BOY = 1920, FPS = 30;
const yumusak = t => (t <= 0 ? 0 : t >= 1 ? 1 : t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const aralik = (t, a, b) => yumusak((t - a) / (b - a));
const gorun = (t, giris, cikis, sure = 0.45) => Math.min(aralik(t, giris, giris + sure), 1 - aralik(t, cikis - sure, cikis));

export async function videoUret(gorsel, metin, hedef, { saniye = 13, kapakHedef, ekCta } = {}) {
  const S = saniye, kesit = S / 13; // zaman çizelgesi 13 sn'ye göre ölçeklenir
  const T = { a: 0, b: 3.6 * kesit, c: 7.0 * kesit, son: 10.0 * kesit };
  const zemin = kadifeZemin(EN, BOY, metin.urun_id.length + 11);
  const KART = 1700; // yakın plan net kalsın diye kart yüksek çözünürlükte
  const kart = await urunKarti(gorsel, KART, KART, { yaricap: 0, cerceve: false });
  const logo = await kurtLogo(190, 'altin');

  // Yazıların ölçüleri bir kez hesaplanır
  const [, olc] = tuval(10, 10);
  const kanca = satirlar(olc, metin.kanca, 920, 500, 92, 'Playfair', 3);
  const altBaslik = metin.kisa_ad.toUpperCase();
  const av1 = satirlar(olc, metin.avantajlar[0], 900, 400, 50, 'Playfair Italic', 2);
  const av2 = satirlar(olc, metin.avantajlar[1], 900, 400, 50, 'Playfair Italic', 2);

  const kx = 110, ky = 620, kw = 860, kh = 860; // kartın ekrandaki yeri
  // Kamera anahtar kareleri: [zaman, yakınlık, odak x, odak y]
  const ANAHTAR = [[0, 1, 0.5, 0.5], [T.b - 0.25, 1.06, 0.5, 0.5], [T.b + 0.55, 1.3, 0.5, 0.46], [T.c - 0.25, 1.42, 0.53, 0.45],
    [T.c + 0.6, 1.2, 0.5, 0.48], [S, 1.06, 0.5, 0.5]];
  function kamera(t) {
    let i = 0; while (i < ANAHTAR.length - 2 && t > ANAHTAR[i + 1][0]) i++;
    const [t0, z0, x0, y0] = ANAHTAR[i], [t1, z1, x1, y1] = ANAHTAR[i + 1];
    const u = Math.max(0, Math.min(1, (t - t0) / (t1 - t0)));
    const e = (i % 2 === 0) ? u : yumusak(u); // durağan bölümlerde doğrusal süzülme, geçişlerde yumuşak itme
    return { z: z0 + (z1 - z0) * e, fx: x0 + (x1 - x0) * e, fy: y0 + (y1 - y0) * e };
  }
  const [c, ctx] = tuval(EN, BOY);

  function kare(t) {
    ctx.globalAlpha = 1;
    // zemin: çok yavaş nefes alan yakınlaşma
    const zz = 1 + 0.04 * (t / S);
    ctx.drawImage(zemin, (EN - EN * zz) / 2, (BOY - BOY * zz) / 2, EN * zz, BOY * zz);

    // --- Ürün kartı (1–3. bölüm)
    const kartGor = Math.min(aralik(t, 0, 0.6), 1 - aralik(t, T.son - 0.5, T.son + 0.1));
    if (kartGor > 0) {
      // dış ölçek: girişte hafif büyüme, sonda küçülerek kaybolma
      const dis = 0.94 + 0.06 * aralik(t, 0, 1.2) - 0.06 * aralik(t, T.son - 0.5, T.son + 0.1);
      const w = kw * dis, h = kh * dis, x = (EN - w) / 2, y = ky + (kh - h) / 2;
      // iç yakınlaşma: kesintisiz kamera hareketi (anahtar karelere yumuşak geçiş, çift görüntü yok)
      const { z, fx, fy } = kamera(t);
      const sw = KART / z, sx = Math.min(KART - sw, Math.max(0, fx * KART - sw / 2)), sy = Math.min(KART - sw, Math.max(0, fy * KART - sw / 2));
      ctx.save();
      ctx.globalAlpha = kartGor;
      ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 70; ctx.shadowOffsetY = 30;
      yuvarlakDortgen(ctx, x, y, w, h, 34); ctx.fillStyle = RENK.krem; ctx.fill();
      ctx.restore();
      ctx.save(); ctx.globalAlpha = kartGor;
      yuvarlakDortgen(ctx, x, y, w, h, 34); ctx.clip();
      ctx.drawImage(kart, sx, sy, sw, sw, x, y, w, h);
      // ışık süzülmesi (1. bölümde bir kez, 3. bölümde bir kez)
      for (const [s0, s1] of [[1.3 * kesit, 2.6 * kesit], [T.c + 0.6, T.c + 1.8]]) {
        if (t > s0 && t < s1) {
          const u = (t - s0) / (s1 - s0), px = x - w * 0.6 + u * w * 2.2;
          const g = ctx.createLinearGradient(px - w * 0.25, y, px + w * 0.25, y + h * 0.35);
          g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,250,235,0.33)'); g.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.globalAlpha = kartGor; ctx.globalCompositeOperation = 'screen';
          ctx.fillStyle = g; ctx.fillRect(x, y, w, h); ctx.globalCompositeOperation = 'source-over';
        }
      }
      ctx.restore();
      // altın ince çerçeve
      ctx.save(); ctx.globalAlpha = kartGor * 0.8; ctx.strokeStyle = RENK.altin; ctx.lineWidth = 2;
      yuvarlakDortgen(ctx, x + 16, y + 16, w - 32, h - 32, 22); ctx.stroke(); ctx.restore();
    }

    // --- Üst yazı: kanca + ürün adı (1–3. bölüm boyunca)
    const ust = gorun(t, 0.3, T.son - 0.1, 0.6);
    if (ust > 0) {
      ctx.save(); ctx.globalAlpha = ust; ctx.textAlign = 'center';
      const kayma = (1 - aralik(t, 0.3, 0.95)) * 26;
      ctx.font = font(500, kanca.boyut, 'Playfair'); ctx.fillStyle = RENK.beyaz;
      ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 18;
      const satirY = kanca.boyut * 1.16;
      let y = 470 - (kanca.satirlar.length - 1) * satirY + kayma;
      for (const s of kanca.satirlar) { ctx.fillText(s, EN / 2, y); y += satirY; }
      ctx.shadowBlur = 0;
      ctx.globalAlpha = ust * gorun(t, 0.85, T.son - 0.1, 0.5);
      ctx.font = font(600, 27); ctx.fillStyle = RENK.altin;
      aralikliYaz(ctx, altBaslik.length > 34 ? altBaslik.slice(0, 33) + '…' : altBaslik, EN / 2, y - satirY + 66, 6);
      ctx.restore();
    }

    // --- Alt satır: kargo rozeti → 1. avantaj → 2. avantaj
    const altY = 1572;
    const r1 = gorun(t, 0.9, T.b + 0.15);
    if (r1 > 0) { ctx.save(); ctx.globalAlpha = r1; rozet(ctx, metin.kargo.toUpperCase(), EN / 2, altY, 24); ctx.restore(); }
    for (const [av, g, c2] of [[av1, T.b + 0.1, T.c + 0.15], [av2, T.c + 0.1, T.son - 0.1]]) {
      const a = gorun(t, g, c2);
      if (a <= 0) continue;
      ctx.save(); ctx.globalAlpha = a; ctx.textAlign = 'center';
      ctx.font = font(400, av.boyut, 'Playfair Italic'); ctx.fillStyle = RENK.altinAcik;
      let y = altY + 16 - (av.satirlar.length - 1) * av.boyut * 0.6 + (1 - aralik(t, g, g + 0.5)) * 18;
      for (const s of av.satirlar) { ctx.fillText(s, EN / 2, y); y += av.boyut * 1.2; }
      ctx.restore();
    }

    // --- Kapanış kartı
    const k = aralik(t, T.son - 0.2, T.son + 0.5);
    if (k > 0) {
      ctx.save(); ctx.globalAlpha = k; ctx.textAlign = 'center';
      const yukari = (1 - k) * 30;
      ctx.drawImage(logo, (EN - logo.width) / 2, 560 + yukari);
      ctx.font = font(600, 30); ctx.fillStyle = RENK.beyaz;
      aralikliYaz(ctx, 'WOLFLANO', EN / 2, 790 + yukari, 15);
      ayrac(ctx, EN / 2, 840 + yukari, 200);
      ctx.font = font(500, 104, 'Playfair'); ctx.fillStyle = RENK.beyaz;
      ctx.fillText(ekCta?.son || 'Shop now', EN / 2, 1000 + yukari);
      ctx.font = font(600, 28); ctx.fillStyle = RENK.altin;
      aralikliYaz(ctx, (ekCta?.alt || 'Link in bio').toUpperCase(), EN / 2, 1075 + yukari, 7);
      ctx.font = font(500, 34); ctx.fillStyle = 'rgba(248,244,236,0.78)';
      ctx.fillText(ekCta?.alan || '', EN / 2, 1190 + yukari);
      rozet(ctx, metin.kargo.toUpperCase(), EN / 2, 1300 + yukari, 24);
      ctx.restore();
    }
  }

  // Kapak görseli (YouTube / Pinterest video kapağı): kanca ve ürünün birlikte göründüğü an
  if (kapakHedef) { kare(2.9 * kesit); fs.writeFileSync(kapakHedef, await c.encode('jpeg', 92)); }

  const ff = spawn('ffmpeg', [
    '-y', '-loglevel', 'error',
    '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${EN}x${BOY}`, '-r', String(FPS), '-i', '-',
    '-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=44100',
    '-shortest', '-c:v', 'libx264', '-preset', 'slow', '-crf', '21', '-profile:v', 'high', '-level', '4.1',
    '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', hedef,
  ], { stdio: ['pipe', 'inherit', 'inherit'] });
  const bitti = new Promise((ok, hata) => ff.on('close', k => (k === 0 ? ok() : hata(new Error(`ffmpeg çıkış kodu ${k}`)))));
  const toplam = Math.round(S * FPS);
  for (let i = 0; i < toplam; i++) {
    kare(i / FPS);
    const veri = ctx.getImageData(0, 0, EN, BOY).data;
    if (!ff.stdin.write(Buffer.from(veri.buffer, veri.byteOffset, veri.byteLength))) await new Promise(r => ff.stdin.once('drain', r));
  }
  ff.stdin.end();
  await bitti;
  return hedef;
}
