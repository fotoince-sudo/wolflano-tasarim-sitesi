// Paylaşım takvimi: her platformun günlük sayısını yayın penceresine (ör. TR 17:00–01:00) dağıtır.
// Saatler yuvarlak değil (17:43 gibi), aralar platforma göre en az N dakika; hesaplar bot gibi görünmesin diye.
import { tohumlu } from './ortak.js';

// Verilen saat diliminde (ör. Europe/Istanbul) "YYYY-AA-GG SS:DD" anının UTC zaman damgası
export function yereldenUTC(tarih, saat, tz) {
  const [Y, M, D] = tarih.split('-').map(Number); const [h, m] = saat.split(':').map(Number);
  let tahmin = Date.UTC(Y, M - 1, D, h, m);
  for (let i = 0; i < 2; i++) tahmin = Date.UTC(Y, M - 1, D, h, m) - farkDk(tahmin, tz) * 60000;
  return tahmin;
}
function farkDk(ms, tz) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
    .formatToParts(new Date(ms)).map(x => [x.type, x.value]));
  return (Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute) - Math.floor(ms / 60000) * 60000) / 60000;
}
export function yerelGun(ms, tz) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ms));
}
export function yerelSaat(ms, tz) {
  return new Intl.DateTimeFormat('tr-TR', { timeZone: tz, hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }).format(new Date(ms));
}
function gunEkle(gun, n) { const d = new Date(gun + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }

// Bir günün yayın penceresi [başlangıç, bitiş] (UTC ms). Bitiş başlangıçtan küçükse ertesi güne taşar (17:00–01:00).
export function pencere(gun, yayin) {
  const tz = yayin.saat_dilimi, { baslangic, bitis } = yayin.pencere;
  const bas = yereldenUTC(gun, baslangic, tz);
  let bit = yereldenUTC(gun, bitis, tz);
  if (bit <= bas) bit = yereldenUTC(gunEkle(gun, 1), bitis, tz);
  return [bas, bit];
}

// Günlük sayı tarihe göre değişebilir: gunluk_tarihli: [{ baslangic: 'YYYY-AA-GG', gunluk: N }]
export function gunlukSayi(ayar, gun) {
  let n = ayar.gunluk;
  for (const g of ayar.gunluk_tarihli || []) if (gun >= g.baslangic) n = g.gunluk;
  return n;
}

// Takvime yeni öğeler ekler. `icerik(platform, gun, zaman)` → { urun_id, medya, metin } ya da null döndürür.
export function planla(kuyruk, pazar, icerik, { simdi = Date.now(), gunSayisi } = {}) {
  const yayin = pazar.yayin, tz = yayin.saat_dilimi;
  const gunler = gunSayisi ?? yayin.plan_gun ?? 7;
  const eklenen = [];
  const bugun = yerelGun(simdi, tz);
  for (let g = 0; g < gunler; g++) {
    const gun = gunEkle(bugun, g);
    const [bas, bit] = pencere(gun, yayin);
    if (bit <= simdi) continue;
    for (const [platform, ayar] of Object.entries(yayin.platformlar)) {
      if (!ayar.aktif) continue;
      if (ayar.baslangic && gun < ayar.baslangic) continue; // bu platform belirtilen günden önce planlanmaz
      const mevcut = kuyruk.ogeler.filter(o => o.platform === platform && o.zaman >= bas && o.zaman < bit && o.durum !== 'atlandi');
      const gunluk = gunlukSayi(ayar, gun);
      const eksik = gunluk - mevcut.length;
      if (eksik <= 0) continue;
      const r = tohumlu(pazar.ad, platform, gun);
      const dilim = (bit - bas) / gunluk;
      const minAra = (ayar.min_ara_dk || 30) * 60000;
      let eklendi = 0;
      // Her paylaşım kendi diliminin ortasına yakın, rastgele kaydırılmış; kaydırma payı iki paylaşım arası min_ara'yı korur.
      const pay = Math.max(0, Math.min(0.38 * dilim, (dilim - minAra) / 2));
      for (let k = 0; k < gunluk && eklendi < eksik; k++) {
        let zaman = Math.round(bas + dilim * (k + 0.5) + (r() * 2 - 1) * pay);
        zaman = Math.floor(zaman / 60000) * 60000;
        if (zaman % 3600000 === 0) zaman += 7 * 60000; // tam saat olmasın
        if (zaman < simdi + 10 * 60000) continue;
        const tumu = [...kuyruk.ogeler, ...eklenen].filter(o => o.durum !== 'atlandi');
        const ayni = z => tumu.some(o => o.platform === platform && Math.abs(o.zaman - z) < minAra);
        const kalabalik = z => tumu.some(o => o.platform !== platform && Math.abs(o.zaman - z) < 6 * 60000);
        // başka platformla aynı dakikalara denk gelirse ±6–24 dk kaydır
        if (kalabalik(zaman)) zaman = [6, -6, 12, -12, 18, -18, 24, -24].map(d => zaman + d * 60000).find(z => !kalabalik(z) && !ayni(z) && z > bas && z < bit) ?? zaman;
        if (ayni(zaman) || zaman >= bit || zaman < simdi + 10 * 60000) continue;
        const ic = icerik(platform, gun, zaman);
        if (!ic) continue;
        const oge = { id: `${platform}-${ic.urun_id}-${(zaman / 60000).toString(36)}`, platform, tur: ayar.tur, zaman, zaman_yerel: yerelSaat(zaman, tz), durum: 'bekliyor', deneme: 0, ...ic };
        eklenen.push(oge); eklendi++;
      }
    }
  }
  kuyruk.ogeler.push(...eklenen);
  kuyruk.ogeler.sort((a, b) => a.zaman - b.zaman);
  return eklenen;
}

// Bir platform için sıradaki ürünü seçer: o platformda en uzun süredir paylaşılmamış olan; pin tasarımları sırayla değişir.
export function siradakiIcerikSecici(kuyruk, uretilen, pazar) {
  const kullanim = {};
  for (const o of kuyruk.ogeler) {
    if (o.durum === 'atlandi') continue;
    const k = `${o.platform}:${o.urun_id}`;
    kullanim[k] = Math.max(kullanim[k] || 0, o.zaman);
  }
  const gunlukKullanilan = {};
  return (platform, gun, zaman) => {
    const ayar = pazar.yayin.platformlar[platform], tur = ayar.tur;
    // Aynı ürün aynı platformda `tekrar_gun` dolmadan tekrar paylaşılmaz (spam görünmesin); uygun ürün yoksa o saat boş kalır.
    const tekrar = (ayar.tekrar_gun ?? (tur === 'pin' ? 4 : 21)) * 864e5;
    const adaylar = Object.entries(uretilen).filter(([id, u]) => (tur === 'pin' ? Object.keys(u.pinler || {}).length : u.video)
      && !(kullanim[`${platform}:${id}`] && Math.abs(zaman - kullanim[`${platform}:${id}`]) < tekrar));
    if (!adaylar.length) return null;
    const gk = gunlukKullanilan[`${platform}:${gun}`] ||= new Set();
    adaylar.sort(([a], [b]) => (kullanim[`${platform}:${a}`] || 0) - (kullanim[`${platform}:${b}`] || 0) || a.localeCompare(b));
    const [urunId, u] = adaylar.find(([id]) => !gk.has(id)) || adaylar[0];
    gk.add(urunId);
    const kacinci = kuyruk.ogeler.filter(o => o.platform === platform && o.urun_id === urunId).length;
    kullanim[`${platform}:${urunId}`] = zaman;
    let medya;
    if (tur === 'pin') {
      const tasarimlar = Object.keys(u.pinler);
      const t = tasarimlar[kacinci % tasarimlar.length];
      medya = { gorsel: u.pinler[t], tasarim: t };
    } else medya = { video: u.video, kapak: u.kapak };
    return { urun_id: urunId, medya, kacinci };
  };
}
