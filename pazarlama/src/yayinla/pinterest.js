// Pinterest API v5: görsel pin (base64) ve video pin (medya yükleme akışı).
// Gerekenler: PINTEREST_TOKEN (pins:write, boards:read, boards:write izinli erişim anahtarı).
import fs from 'node:fs';

const API = 'https://api.pinterest.com/v5';

async function istek(yol, { method = 'GET', govde, token } = {}) {
  const r = await fetch(API + yol, {
    method,
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: govde ? JSON.stringify(govde) : undefined,
    signal: AbortSignal.timeout(60000),
  });
  const metin = await r.text();
  let veri; try { veri = JSON.parse(metin); } catch { veri = { ham: metin }; }
  if (!r.ok) { const e = new Error(`Pinterest ${method} ${yol}: HTTP ${r.status} ${veri.message || metin.slice(0, 200)}`); e.durum = r.status; throw e; }
  return veri;
}

export async function panolariGetir(token) {
  const panolar = []; let bookmark;
  do {
    const v = await istek(`/boards?page_size=100${bookmark ? `&bookmark=${bookmark}` : ''}`, { token });
    panolar.push(...v.items); bookmark = v.bookmark;
  } while (bookmark);
  return panolar;
}

const panoOnbellek = new Map();
async function panoBul(ad, token, olustur) {
  if (!panoOnbellek.size) for (const p of await panolariGetir(token)) panoOnbellek.set(p.name.toLowerCase(), p.id);
  let id = panoOnbellek.get(ad.toLowerCase());
  if (!id && olustur) {
    const p = await istek('/boards', { method: 'POST', token, govde: { name: ad, privacy: 'PUBLIC' } });
    id = p.id; panoOnbellek.set(ad.toLowerCase(), id);
  }
  if (!id) throw new Error(`Pinterest panosu yok: "${ad}". Panoyu aç ya da ayarlarda pano_olustur: true yap.`);
  return id;
}

async function videoYukle(dosya, token) {
  const kayit = await istek('/media', { method: 'POST', token, govde: { media_type: 'video' } });
  const form = new FormData();
  for (const [k, v] of Object.entries(kayit.upload_parameters)) form.append(k, v);
  form.append('file', new Blob([fs.readFileSync(dosya)], { type: 'video/mp4' }), 'video.mp4');
  const y = await fetch(kayit.upload_url, { method: 'POST', body: form, signal: AbortSignal.timeout(300000) });
  if (!y.ok && y.status !== 204) throw new Error(`Pinterest video yükleme: HTTP ${y.status}`);
  for (let i = 0; i < 40; i++) {
    await new Promise(r => setTimeout(r, 6000));
    const d = await istek(`/media/${kayit.media_id}`, { token });
    if (d.status === 'succeeded') return kayit.media_id;
    if (d.status === 'failed') throw new Error('Pinterest videoyu işleyemedi');
  }
  throw new Error('Pinterest video işleme zaman aşımı');
}

export async function pinterestPaylas(oge, { medyaYolu, medyaAdresi, ayar }) {
  const token = process.env.PINTEREST_TOKEN;
  if (!token) throw new Error('PINTEREST_TOKEN tanımlı değil');
  const m = oge.metin;
  const board_id = await panoBul(m.pano, token, !!ayar.pano_olustur);
  const govde = { board_id, title: m.baslik, description: m.aciklama, link: m.link, alt_text: m.alt_metin };
  if (oge.tur === 'pin') {
    govde.media_source = { source_type: 'image_base64', content_type: 'image/jpeg', data: fs.readFileSync(medyaYolu(oge.medya.gorsel)).toString('base64') };
  } else {
    const media_id = await videoYukle(medyaYolu(oge.medya.video), token);
    govde.media_source = { source_type: 'video_id', media_id, cover_image_url: medyaAdresi(oge.medya.kapak) };
  }
  const pin = await istek('/pins', { method: 'POST', token, govde });
  return { dis_id: pin.id, adres: `https://www.pinterest.com/pin/${pin.id}/` };
}
