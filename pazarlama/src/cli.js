#!/usr/bin/env node
// Wolflano pazarlama otomasyonu — komutlar:
//   uret     ürün görsellerinden pin, video ve metin üretir        (--pazar ad --adet N --urun id1,id2 --yeniden)
//   plan     paylaşım takvimini doldurur                           (--pazar ad --gun N)
//   yayinla  zamanı gelenleri gönderir; --canli yoksa PROVA        (--pazar ad --canli)
//   durum    üretilen, bekleyen ve yayınlanan sayıları             (--pazar ad)
//   pazarlar tanımlı pazarları listeler
//   pinterest-panolar  Pinterest hesabındaki panoları listeler (PINTEREST_TOKEN gerekir)
import fs from 'node:fs';
import path from 'node:path';
import { pazarYukle, pazarlariListele, ciktiKlasoru } from './ayarlar.js';
import { urunleriYukle } from './urunler.js';
import { metinUret, metniTxt } from './metin.js';
import { gorselHazirla } from './gorsel.js';
import { pinUret } from './pin.js';
import { videoUret } from './video.js';
import { planla, siradakiIcerikSecici, yerelSaat, yerelGun } from './zamanla.js';
import { zamaniGelenleriYayinla, canliMi } from './yayinla/index.js';
import { panolariGetir } from './yayinla/pinterest.js';
import { beslemeleriHazirla } from './yayinla/rss.js';
import { jsonOku, jsonYaz, log } from './ortak.js';

function argumanlar(argv) {
  const a = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith('--')) { const k = argv[i].slice(2); const v = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true; a[k] = v; }
    else a._.push(argv[i]);
  }
  return a;
}

const PLATFORM_METNI = { pinterest: 'pinterest', 'pinterest-video': 'pinterest', instagram: 'instagram', youtube: 'youtube', tiktok: 'tiktok', facebook: 'facebook' };

function hedefPazarlar(a) {
  if (a.pazar) return String(a.pazar).split(',');
  return pazarlariListele().filter(p => p.aktif).map(p => p.ad);
}

async function uret(ad, a) {
  const { pazar, dil } = pazarYukle(ad);
  const k = ciktiKlasoru(ad);
  const uretilenDosya = path.join(k, 'uretilen.json');
  const uretilen = jsonOku(uretilenDosya, {});
  const { urunler, sorunlar } = urunleriYukle(pazar);
  for (const s of sorunlar) log('ATLANDI', s);
  let secilen = urunler;
  if (a.urun) { const ids = String(a.urun).split(','); secilen = urunler.filter(u => ids.includes(u.id)); }
  else if (!a.yeniden) secilen = urunler.filter(u => !uretilen[u.id]);
  const adet = Number(a.adet || pazar.uretim.gunluk_urun || 6);
  if (a.karisik) { // örnek turu: her kategoriden sırayla
    const gruplar = {}; for (const u of secilen) (gruplar[u.kategori] ||= []).push(u);
    const sira = []; const kats = Object.values(gruplar);
    for (let i = 0; sira.length < secilen.length; i++) for (const g of kats) if (g[i]) sira.push(g[i]);
    secilen = sira;
  }
  secilen = secilen.slice(0, adet);
  log(`${ad}: ${secilen.length} ürün üretilecek`);
  const sonuc = { tamam: 0, hata: [] };
  for (const u of secilen) {
    const t0 = Date.now();
    try {
      const uk = path.join(k, 'urunler', u.id); fs.mkdirSync(uk, { recursive: true });
      let gorsel = null; const reddedilen = [];
      for (const g of u.gorseller) {
        try {
          const aday = await gorselHazirla(g, path.join(k, '.onbellek'));
          if (aday.metinli && (pazar.uretim.metinli_gorsel || 'atla') === 'atla') { reddedilen.push(`görselde reklam yazısı var: "${aday.yazi.slice(0, 2).join('", "')}"`); continue; }
          gorsel = aday; break;
        } catch (e) { reddedilen.push(e.message); }
      }
      if (!gorsel) throw new Error(reddedilen.join('; ') || 'görsel yok');
      const metin = metinUret(u, pazar, dil);
      fs.writeFileSync(path.join(uk, 'metin.json'), JSON.stringify(metin, null, 1));
      fs.writeFileSync(path.join(uk, 'metin.txt'), metniTxt(metin));
      const pinler = {};
      for (const t of pazar.uretim.pin_tasarimlari || ['gece']) {
        await pinUret(gorsel, metin, t, path.join(uk, `pin-${t}.jpg`));
        pinler[t] = `urunler/${u.id}/pin-${t}.jpg`;
      }
      await videoUret(gorsel, metin, path.join(uk, 'video.mp4'), {
        saniye: pazar.uretim.video_saniye || 13, kapakHedef: path.join(uk, 'kapak.jpg'),
        ekCta: { son: dil.cta.video_son, alt: dil.cta.video_alt, alan: pazar.magaza.alan_adi },
      });
      uretilen[u.id] = { tarih: new Date().toISOString(), pinler, video: `urunler/${u.id}/video.mp4`, kapak: `urunler/${u.id}/kapak.jpg`, metin: `urunler/${u.id}/metin.json`, beyaz_zemin: gorsel.beyazZemin };
      jsonYaz(uretilenDosya, uretilen);
      sonuc.tamam++;
      log(`✓ ${u.id} ${u.baslik} (${((Date.now() - t0) / 1000).toFixed(0)} sn)`);
    } catch (e) {
      sonuc.hata.push(`${u.id}: ${e.message}`); log(`✗ ${u.id}: ${e.message}`);
      if (uretilen[u.id]) { delete uretilen[u.id]; jsonYaz(uretilenDosya, uretilen); } // uygun olmayan ürün takvime girmesin
    }
  }
  return sonuc;
}

function plan(ad, a) {
  const { pazar, dil } = pazarYukle(ad);
  const k = ciktiKlasoru(ad);
  const uretilen = jsonOku(path.join(k, 'uretilen.json'), {});
  const kuyrukDosya = path.join(k, 'kuyruk.json');
  const kuyruk = jsonOku(kuyrukDosya, { ogeler: [] });
  const { urunler } = urunleriYukle(pazar);
  const urunMap = Object.fromEntries(urunler.map(u => [u.id, u]));
  // yalnızca hâlâ satışta olan ürünler planlanır
  const gecerli = Object.fromEntries(Object.entries(uretilen).filter(([id]) => urunMap[id]));
  if (a.yenile) { const once = kuyruk.ogeler.length; kuyruk.ogeler = kuyruk.ogeler.filter(o => o.durum !== 'bekliyor'); log(`${ad}: bekleyen ${once - kuyruk.ogeler.length} paylaşım silindi, takvim yeniden kuruluyor`); }
  // artık uygun olmayan (satıştan kalkan ya da elenen) ürünlerin bekleyen paylaşımlarını çıkar
  kuyruk.ogeler = kuyruk.ogeler.filter(o => o.durum !== 'bekliyor' || gecerli[o.urun_id]);
  // ayarı değişen platformların (kapatılan ya da başlangıcı ileri alınan) bekleyen paylaşımlarını çıkar
  kuyruk.ogeler = kuyruk.ogeler.filter(o => {
    if (o.durum !== 'bekliyor') return true;
    const ay = pazar.yayin.platformlar[o.platform];
    return ay?.aktif && !(ay.baslangic && yerelGun(o.zaman, pazar.yayin.saat_dilimi) < ay.baslangic);
  });
  const secici = siradakiIcerikSecici(kuyruk, gecerli, pazar);
  const eklenen = planla(kuyruk, pazar, (platform, gun, zaman) => {
    const ic = secici(platform, gun, zaman);
    if (!ic) return null;
    const metin = metinUret(urunMap[ic.urun_id], pazar, dil, { tarih: new Date(gun + 'T12:00:00Z'), varyant: ic.kacinci });
    return { urun_id: ic.urun_id, medya: ic.medya, metin: metin.platformlar[PLATFORM_METNI[platform]] };
  }, { gunSayisi: a.gun ? Number(a.gun) : undefined });
  // 30 günden eski yayınlanmış/atlanmış kayıtları temizle
  const sinir = Date.now() - 30 * 864e5;
  kuyruk.ogeler = kuyruk.ogeler.filter(o => o.durum === 'bekliyor' || o.zaman > sinir);
  jsonYaz(kuyrukDosya, kuyruk);
  if (Object.values(pazar.yayin.platformlar).some(p => p.aktif && p.kopru === 'rss')) beslemeleriHazirla(k, pazar);
  log(`${ad}: takvime ${eklenen.length} paylaşım eklendi`);
  return eklenen;
}

async function yayinla(ad, a) {
  const { pazar } = pazarYukle(ad);
  const k = ciktiKlasoru(ad);
  const kuyrukDosya = path.join(k, 'kuyruk.json');
  const kuyruk = jsonOku(kuyrukDosya, { ogeler: [] });
  const canli = canliMi(pazar, a.canli === true);
  log(`${ad}: ${canli ? 'CANLI YAYIN' : 'PROVA (hiçbir hesaba gönderilmez)'}`);
  const s = await zamaniGelenleriYayinla(kuyruk, pazar, k, { canli });
  jsonYaz(kuyrukDosya, kuyruk);
  log(`${ad}: gönderilen ${s.gonderilen}, prova ${s.prova}, hata ${s.hata}, atlanan ${s.atlanan}`);
  return s;
}

function durum(ad) {
  const { pazar } = pazarYukle(ad);
  const k = ciktiKlasoru(ad);
  const uretilen = jsonOku(path.join(k, 'uretilen.json'), {});
  const kuyruk = jsonOku(path.join(k, 'kuyruk.json'), { ogeler: [] });
  const say = d => kuyruk.ogeler.filter(o => o.durum === d).length;
  console.log(`\n${pazar.ad} — ${pazar.aciklama}`);
  console.log(`Yayın: ${pazar.yayin.acik ? 'AÇIK' : 'KAPALI (prova)'} · Pencere ${pazar.yayin.pencere.baslangic}–${pazar.yayin.pencere.bitis} (${pazar.yayin.saat_dilimi})`);
  console.log(`Üretilen ürün: ${Object.keys(uretilen).length} · Bekleyen: ${say('bekliyor')} · Yayınlanan: ${say('yayinlandi')} · Hata: ${say('hata')}`);
  for (const o of kuyruk.ogeler.filter(o => o.durum === 'bekliyor').slice(0, 12)) console.log(`  ${yerelSaat(o.zaman, pazar.yayin.saat_dilimi)}  ${o.platform.padEnd(16)} ${o.urun_id}`);
}

async function ana() {
  const a = argumanlar(process.argv.slice(2));
  const komut = a._[0];
  if (komut === 'pazarlar') { for (const p of pazarlariListele()) console.log(`${p.aktif ? '●' : '○'} ${p.ad.padEnd(16)} ${p.aciklama || ''}`); return; }
  if (komut === 'pinterest-panolar') {
    if (!process.env.PINTEREST_TOKEN) throw new Error('PINTEREST_TOKEN tanımlı değil');
    for (const p of await panolariGetir(process.env.PINTEREST_TOKEN)) console.log(`${p.id}  ${p.name}`); return;
  }
  const islem = { uret, plan, yayinla, durum }[komut];
  if (!islem) { console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').slice(1, 9).map(s => s.replace(/^\/\/ ?/, '')).join('\n')); process.exitCode = 1; return; }
  let hata = false;
  for (const ad of hedefPazarlar(a)) {
    const s = await islem(ad, a);
    if (s?.hata?.length) hata = true;
  }
  if (hata && komut === 'uret') process.exitCode = 0; // tek tek ürün hataları işi durdurmaz; raporda görünür
}

ana().catch(e => { console.error('HATA:', e.message); process.exitCode = 1; });
