// Sipariş baskı dosyaları: müşteri siparişi verdikten hemen sonra stüdyo her tasarımın baskı dosyasını (300 dpi PNG) buraya gönderir.
// Dosya özel "designs" deposuna siparis/<sipariş no>/ altına kaydedilir; yalnız yönetici görür (Yönetim → Siparişler → Baskı dosyaları).
// 2026-12-06: her baskı dosyası tam çözünürlükte info@ adresine de gider (12 MB'a kadar ekte, her zaman 7 gün geçerli indirme bağlantısıyla),
// atölyedeki bilgisayardan e-postayı açıp dosyayı indirip Photoshop vb. ile yazıcıya göndermek için.
// Güvenlik: order-create her siparişe bir imza (HMAC) verir; imzası tutmayan ya da 3 saatten eski siparişe dosya eklenemez.
const SB_URL = Deno.env.get('SUPABASE_URL')!;
const SRK = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
import { sendMail, frame, esc, smtpReady } from '../_shared/posta.ts';
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const j = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });

async function sig(code: string) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(SRK), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const b = new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode('baski:' + code)));
  return Array.from(b.slice(0, 16)).map((x) => x.toString(16).padStart(2, '0')).join('');
}


const SIDE: Record<string, string> = { on: 'Ön', front: 'Ön', arka: 'Arka', back: 'Arka', sol: 'Sol göğüs', left: 'Sol göğüs', sag: 'Sağ göğüs', right: 'Sağ göğüs' };
async function mailPrint(code: string, i: number, side: string, file: File, m: Record<string, unknown>) {
  if (!smtpReady()) return;
  const buf = new Uint8Array(await file.arrayBuffer());
  // PNG başlığından piksel boyutu (IHDR: 16. bayttan genişlik, 20. bayttan yükseklik)
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const w = buf.length > 24 ? dv.getUint32(16) : 0, h = buf.length > 24 ? dv.getUint32(20) : 0;
  const path = `siparis/${code}/${String(i).padStart(2, '0')}-${side}.png`;
  let link = '';
  try {
    const r = await fetch(`${SB_URL}/storage/v1/object/sign/designs/${path}`, { method: 'POST', headers: { apikey: SRK, Authorization: `Bearer ${SRK}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ expiresIn: 7 * 86400 }) });
    const jj = r.ok ? await r.json() : null;
    const u = jj && (jj.signedURL || jj.signedUrl);
    if (u) link = /^https?:/.test(u) ? u : `${SB_URL}/storage/v1${u.startsWith('/') ? '' : '/'}${u}`;
  } catch (e) { console.error('baski sign', String(e)); }
  const yuz = SIDE[side] || side;
  const urun = String(m.urun || 'Tasarım');
  const name = `${code}-${String(i).padStart(2, '0')}-${side}.png`;
  const mb = (buf.length / 1048576).toFixed(1);
  const dpi = Number(m.dpi) || 0;
  const rows = [
    ['Ürün', urun], ['Yüz', yuz], ['Baskı alanı', [m.alan, m.cm].filter(Boolean).join(' · ')],
    ['Çözünürlük', (w && h ? `${w} × ${h} piksel` : '') + (dpi ? ` · ${dpi} dpi` : '')], ['Dosya', `${name} · ${mb} MB (PNG, şeffaf zemin)`],
    ['Ürün rengi', m.renk], ['Bedenler', m.bedenler], ['Adet', m.adet || ''], ['Baskı renkleri', m.renkler],
  ].filter((r) => r[1]);
  const table = '<table style="width:100%;border-collapse:collapse;font-size:14px">' + rows.map((r) => `<tr><td style="padding:5px 8px 5px 0;color:#6b746e;white-space:nowrap;vertical-align:top">${esc(r[0])}</td><td style="padding:5px 0">${esc(r[1])}</td></tr>`).join('') + '</table>';
  const small = buf.length <= 12 * 1048576;
  const note = small
    ? '<p style="margin:14px 0 0">Baskı dosyası bu e-postanın <b>ekinde</b>, tam çözünürlükte. Bilgisayarda eki indirip Photoshop ya da yazıcı programıyla bas. Ölçeklendirme yapma: dosya baskı alanının gerçek boyutunda.</p>'
    : '<p style="margin:14px 0 0">Dosya büyük olduğu için ekte değil. Aşağıdaki düğmeyle tam çözünürlükte indir.</p>';
  const html = frame({
    title: `Baskı dosyası · ${code} · ${yuz}`,
    pre: `${urun} · ${yuz} · ${w}×${h} px`,
    body: table + note + (link ? '<p style="margin:10px 0 0;color:#6b746e;font-size:13px">İndirme bağlantısı 7 gün geçerli. Dosya ayrıca Yönetim → Siparişler → Baskı dosyaları bölümünde duruyor.</p>' : ''),
    btn: link ? { href: link, label: 'Baskı dosyasını indir' } : undefined,
  });
  await sendMail({
    to: Deno.env.get('SMTP_USER')!,
    subject: `Baskı dosyası ${code} · ${i}. tasarım ${yuz} · ${urun}`.slice(0, 180),
    html,
    text: `Baskı dosyası ${code}, ${i}. tasarım, ${yuz}: ${urun}. ${w}x${h} px${dpi ? ', ' + dpi + ' dpi' : ''}. ${small ? 'Dosya ekte.' : ''} ${link}`,
    attachments: small ? [{ filename: name, content: buf, contentType: 'image/png' }] : undefined,
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const fd = await req.formData();
    const code = String(fd.get('code') || '');
    if (!/^WLF-[A-Z0-9]{6}$/.test(code)) return j({ error: 'bad' }, 400);
    if (String(fd.get('sig') || '') !== await sig(code)) return j({ error: 'sig' }, 403);
    const i = Math.max(1, Math.min(40, Number(fd.get('i')) || 1));
    const side = String(fd.get('side') || '').replace(/[^a-z0-9]/g, '').slice(0, 10) || 'on';
    const file = fd.get('file');
    if (!(file instanceof File) || file.size < 100 || file.size > 45_000_000 || !/png/.test(file.type)) return j({ error: 'file' }, 400);
    // sipariş var mı ve yeni mi
    const or = await fetch(`${SB_URL}/rest/v1/orders?select=created_at&code=eq.${code}`, { headers: { apikey: SRK, Authorization: `Bearer ${SRK}` } });
    const rows = or.ok ? await or.json() : [];
    if (!rows.length || Date.now() - new Date(rows[0].created_at).getTime() > 3 * 3600e3) return j({ error: 'order' }, 404);
    const base = `siparis/${code}/${String(i).padStart(2, '0')}-${side}`;
    const put = (path: string, body: BodyInit, type: string) => fetch(`${SB_URL}/storage/v1/object/designs/${path}`, {
      method: 'POST', headers: { apikey: SRK, Authorization: `Bearer ${SRK}`, 'Content-Type': type, 'x-upsert': 'true' }, body,
    });
    const up = await put(base + '.png', file, 'image/png');
    if (!up.ok) { console.error('baski upload', up.status, (await up.text()).slice(0, 200)); return j({ error: 'upload' }, 500); }
    let meta: Record<string, unknown> = {};
    try { meta = JSON.parse(String(fd.get('meta') || '{}')); } catch { meta = {}; }
    const m = { urun: String(meta.urun || '').slice(0, 120), yuz: String(meta.yuz || '').slice(0, 30), alan: String(meta.alan || '').slice(0, 60), cm: String(meta.cm || '').slice(0, 40), dpi: Number(meta.dpi) || 0, renk: String(meta.renk || '').slice(0, 60), bedenler: String(meta.bedenler || '').slice(0, 200), adet: Number(meta.adet) || 0, renkler: String(meta.renkler || '').slice(0, 300) };
    await put(base + '.json', JSON.stringify(m), 'application/json');
    try { await mailPrint(code, i, side, file, m); } catch (e) { console.error('baski mail', String(e)); }
    return j({ ok: true });
  } catch (e) {
    console.error('baski-dosya', String(e));
    return j({ error: 'fail' }, 500);
  }
});
