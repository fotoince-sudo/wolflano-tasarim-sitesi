// Her ürün için platforma özel metin üretir: Pinterest, Instagram Reels, YouTube Shorts, TikTok, Facebook.
// Sözcük havuzları dil paketinde (diller/<dil>.json); ABD ve İngiltere yazımı birlikte kapsanır.
import { tohumlu, sec, karistir } from './ortak.js';
import { kisaAd, sonEkliLink } from './urunler.js';

const etiketle = s => '#' + s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9äöüß]+/g, '');
const kirp = (s, n) => (s.length <= n ? s : s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…');
const buyukBasla = s => s.charAt(0).toUpperCase() + s.slice(1);
const KUCUK = new Set(['a', 'an', 'and', 'or', 'for', 'of', 'the', 'to', 'in', 'on', 'with']);
const basliklastir = s => s.split(' ').map((w, i) => (i && KUCUK.has(w) ? w : buyukBasla(w))).join(' ');

export function aktifSezonlar(dil, tarih = new Date()) {
  const md = `${String(tarih.getUTCMonth() + 1).padStart(2, '0')}-${String(tarih.getUTCDate()).padStart(2, '0')}`;
  return (dil.sezonlar || []).filter(s => (s.baslangic <= s.bitis ? md >= s.baslangic && md <= s.bitis : md >= s.baslangic || md <= s.bitis));
}

// Hafta numarası: aynı hafta içinde metin sabit kalır, haftadan haftaya değişir (aynı ürün tekrar paylaşılınca kopya olmasın).
const hafta = t => Math.floor(t.getTime() / (7 * 864e5));

export function metinUret(urun, pazar, dil, { tarih = new Date(), varyant = 0 } = {}) {
  const r = tohumlu(urun.id, pazar.ad, hafta(tarih), varyant);
  const kat = dil.kategoriler[urun.kategori];
  const kisa = kisaAd(urun.baslik, dil);
  const sezon = aktifSezonlar(dil, tarih).find(s => s.kategoriler.includes(urun.kategori));
  const kancalar = sezon ? [sezon.kanca, ...kat.kancalar] : kat.kancalar;
  const kanca = sezon && r() < 0.5 ? sezon.kanca : sec(kancalar, r);
  const avantajlar = karistir(kat.avantajlar, r).slice(0, 2);
  if (sezon) avantajlar[1] = sezon.avantaj;
  const anahtar = urun.anahtar_kelimeler || [];
  const alan = pazar.magaza.alan_adi;
  const ifade = urun.ifade || kisa;

  // Hashtag havuzu: ürün anahtar sözcükleri + kategori + sezon + genel
  const urunEtiket = anahtar.map(etiketle);
  const katEtiket = karistir(kat.etiketler, r);
  const sezonEtiket = sezon?.etiketler || [];
  const tumEtiket = [...new Set([...urunEtiket, ...sezonEtiket, ...katEtiket, ...dil.genel_etiketler])];

  // --- Pinterest: arama motoru gibi çalışır; başlık ve açıklamada aranan sözcükler doğal cümle içinde.
  const pinBaslik = kirp(anahtar[2] && !urun.baslik.toLowerCase().includes(anahtar[2].toLowerCase())
    ? `${urun.baslik} | ${basliklastir(anahtar[2])}` : urun.baslik, 100);
  const pinAciklama = kirp([
    `${buyukBasla(ifade)}. ${avantajlar[0]}.`,
    `${avantajlar[1]}.`,
    `${pazar.kargo_cumlesi}.`,
    sec(dil.cta.pinterest, r),
    anahtar.length ? '\n\n' + anahtar.map(buyukBasla).join(' · ') : '',
  ].filter(Boolean).join(' ').replace(/ \n\n/, '\n\n'), 500);

  // --- Instagram Reels
  const igEtiket = tumEtiket.slice(0, 15);
  const igAltyazi = [
    kanca,
    '',
    `${buyukBasla(ifade)}.`,
    `✦ ${avantajlar[0]}`,
    `✦ ${avantajlar[1]}`,
    `✦ ${pazar.kargo_cumlesi}`,
    '',
    sec(dil.cta.instagram, r),
    '',
    igEtiket.join(' '),
  ].join('\n');

  // --- YouTube Shorts: başlıkta #Shorts, açıklamada ilk 3 hashtag başlığın üstünde görünür
  const ytBaslik = kirp(`${kanca.replace(/[.!]$/, '')} | ${kisa} #Shorts`, 100);
  const ytAciklama = [
    `${buyukBasla(ifade)}. ${avantajlar[0]}.`,
    '',
    sec(dil.cta.youtube, r).replace('{alan}', alan),
    `${pazar.kargo_cumlesi}.`,
    '',
    tumEtiket.slice(0, 3).join(' '),
  ].join('\n');
  const ytEtiketler = [...new Set([...anahtar, ...kat.youtube_etiketleri, kisa.toLowerCase()])];
  while (ytEtiketler.join(',').length > 480) ytEtiketler.pop();

  // --- TikTok / Facebook (ayarlarda kapalı olabilir; metin yine de hazır)
  const tkAltyazi = kirp(`${kanca} ${kisa} ✦ ${pazar.kargo_cumlesi}. ${dil.cta.video_alt}.`, 150) + ' ' + tumEtiket.slice(0, 5).join(' ');
  const fbAltyazi = [kanca, '', `${buyukBasla(ifade)}. ${avantajlar[0]}.`, `${pazar.kargo_cumlesi}.`, '', `${dil.cta.video_son}: ${alan}`].join('\n');

  return {
    urun_id: urun.id,
    pazar: pazar.ad,
    kisa_ad: kisa,
    kategori_etiketi: kat.etiket,
    kanca,
    avantajlar,
    kargo: pazar.kargo_rozeti,
    sezon: sezon?.ad || null,
    platformlar: {
      pinterest: {
        baslik: pinBaslik,
        aciklama: pinAciklama,
        alt_metin: kirp(`${kisa} from the Wolflano ${pazar.kategoriler[urun.kategori]} collection. ${buyukBasla(ifade)}.`, 500),
        pano: pazar.kategoriler[urun.kategori],
        link: sonEkliLink(urun.link, pazar, 'pinterest', urun.id),
        anahtar_kelimeler: anahtar,
      },
      instagram: { altyazi: igAltyazi, etiketler: igEtiket, link: sonEkliLink(urun.link, pazar, 'instagram', urun.id) },
      youtube: { baslik: ytBaslik, aciklama: ytAciklama, etiketler: ytEtiketler, link: sonEkliLink(urun.link, pazar, 'youtube', urun.id) },
      tiktok: { altyazi: tkAltyazi, link: sonEkliLink(urun.link, pazar, 'tiktok', urun.id) },
      facebook: { altyazi: fbAltyazi, link: sonEkliLink(urun.link, pazar, 'facebook', urun.id) },
    },
  };
}

// İngiltere yazımına çevir (jewelry -> jewellery). Ek pazar dili için kullanılır.
export function ingilizYazimi(metin, dil) {
  let s = metin;
  for (const [a, b] of Object.entries(dil.ingiliz_yazimi || {})) s = s.replace(new RegExp(`\\b${a}\\b`, 'g'), b);
  return s;
}

export function metniTxt(m) {
  const p = m.platformlar;
  return [
    `ÜRÜN: ${m.kisa_ad} (${m.urun_id})`,
    `KANCA: ${m.kanca}`,
    '',
    '=== PINTEREST ===', `Başlık: ${p.pinterest.baslik}`, `Açıklama: ${p.pinterest.aciklama}`, `Alt metin: ${p.pinterest.alt_metin}`, `Pano: ${p.pinterest.pano}`, `Bağlantı: ${p.pinterest.link}`,
    '',
    '=== INSTAGRAM REELS ===', p.instagram.altyazi,
    '',
    '=== YOUTUBE SHORTS ===', `Başlık: ${p.youtube.baslik}`, 'Açıklama:', p.youtube.aciklama, `Etiketler: ${p.youtube.etiketler.join(', ')}`,
    '',
    '=== TIKTOK ===', p.tiktok.altyazi,
    '',
    '=== FACEBOOK ===', p.facebook.altyazi,
    '',
  ].join('\n');
}
