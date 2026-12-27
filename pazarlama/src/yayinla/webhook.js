// Genel webhook köprüsü: Make.com, n8n, Zapier ya da kendi sunucun.
// Her platform için ayrı adres (ör. WEBHOOK_INSTAGRAM). İstek gövdesi WEBHOOK_SIRRI ile imzalanır (X-Wolflano-Imza).
import crypto from 'node:crypto';

export async function webhookPaylas(oge, { pazar, medyaAdresi, ayar }) {
  const degisken = ayar.webhook_degiskeni;
  const adres = degisken && process.env[degisken];
  if (!adres) throw new Error(`${degisken || 'webhook_degiskeni'} tanımlı değil`);
  const govde = JSON.stringify({
    kaynak: 'wolflano-pazarlama', surum: 1,
    pazar: pazar.ad, ulkeler: pazar.ulkeler, dil: pazar.dil,
    platform: oge.platform, tur: oge.tur, oge_id: oge.id, urun_id: oge.urun_id,
    planlanan_zaman: new Date(oge.zaman).toISOString(),
    metin: oge.metin,
    pinterest_pano_id: (ayar.pano_idleri || {})[oge.metin.pano] || null,
    medya: {
      video_url: oge.medya.video ? medyaAdresi(oge.medya.video) : null,
      kapak_url: oge.medya.kapak ? medyaAdresi(oge.medya.kapak) : null,
      gorsel_url: oge.medya.gorsel ? medyaAdresi(oge.medya.gorsel) : null,
    },
    link: oge.metin.link,
  });
  const imza = crypto.createHmac('sha256', process.env.WEBHOOK_SIRRI || '').update(govde).digest('hex');
  const r = await fetch(adres, { method: 'POST', headers: { 'content-type': 'application/json', 'x-wolflano-imza': `sha256=${imza}` }, body: govde, signal: AbortSignal.timeout(60000) });
  if (!r.ok) throw new Error(`Webhook ${oge.platform}: HTTP ${r.status} ${(await r.text()).slice(0, 200)}`);
  return { dis_id: r.headers.get('x-request-id') || null, adres: null };
}
