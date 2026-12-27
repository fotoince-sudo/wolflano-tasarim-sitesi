// Yayın köprüsü: zamanı gelen öğeleri ilgili platforma gönderir.
// CANLI yayın için üç şart birden: pazar ayarında yayin.acik = true, komutta --canli, ortamda YAYIN_ONAY=evet.
// Biri eksikse PROVA çalışır: hiçbir hesaba bir şey gitmez, sadece ne gönderileceği yazılır.
import path from 'node:path';
import fs from 'node:fs';
import { pinterestPaylas } from './pinterest.js';
import { webhookPaylas } from './webhook.js';
import { rssPaylas } from './rss.js';
import { log } from '../ortak.js';

const KOPRULER = { 'pinterest-api': pinterestPaylas, webhook: webhookPaylas, rss: rssPaylas };

export function canliMi(pazar, bayrak) {
  return pazar.yayin.acik === true && bayrak === true && process.env.YAYIN_ONAY === 'evet';
}

export async function zamaniGelenleriYayinla(kuyruk, pazar, klasor, { canli = false, simdi = Date.now(), enCokPlatformBasina = 3 } = {}) {
  const sinir = (pazar.yayin.gecikme_siniri_saat ?? 6) * 3600000;
  const medyaYolu = rel => path.join(klasor, rel);
  const medyaAdresi = rel => (pazar.medya_adresi || '').replace(/\/?$/, '/') + `${pazar.ad}/${rel}`.split('/').map(encodeURIComponent).join('/');
  const sayac = {}; const sonuc = { gonderilen: 0, prova: 0, hata: 0, atlanan: 0 };
  for (const oge of kuyruk.ogeler) {
    if (oge.durum !== 'bekliyor' || oge.zaman > simdi) continue;
    if (simdi - oge.zaman > sinir) { oge.durum = 'atlandi'; oge.not = 'zamanı çok geçti, yeniden planlanacak'; sonuc.atlanan++; continue; }
    const ayar = pazar.yayin.platformlar[oge.platform];
    if (!ayar?.aktif) { oge.durum = 'atlandi'; oge.not = 'platform kapalı'; sonuc.atlanan++; continue; }
    if ((sayac[oge.platform] = (sayac[oge.platform] || 0) + 1) > enCokPlatformBasina) continue;
    for (const k of ['gorsel', 'video', 'kapak']) if (oge.medya[k] && !fs.existsSync(medyaYolu(oge.medya[k]))) { oge.durum = 'hata'; oge.not = `dosya yok: ${oge.medya[k]}`; }
    if (oge.durum === 'hata') { sonuc.hata++; continue; }
    if (!canli) {
      log(`PROVA ${oge.platform} ${oge.zaman_yerel} ${oge.urun_id} → ${oge.metin.baslik || (oge.metin.altyazi || '').split('\n')[0]}`);
      sonuc.prova++; continue;
    }
    try {
      const r = await KOPRULER[ayar.kopru](oge, { pazar, medyaYolu, medyaAdresi, ayar });
      Object.assign(oge, { durum: 'yayinlandi', yayin_zamani: Date.now(), ...r });
      log(`GÖNDERİLDİ ${oge.platform} ${oge.urun_id} ${r.adres || ''}`); sonuc.gonderilen++;
    } catch (e) {
      oge.deneme++; oge.not = e.message;
      if (oge.deneme >= 3 || e.durum === 401 || e.durum === 403) oge.durum = 'hata';
      log(`HATA ${oge.platform} ${oge.urun_id}: ${e.message}`); sonuc.hata++;
      if (e.durum === 429) break; // istek sınırı: bu turu bitir
    }
  }
  return sonuc;
}
