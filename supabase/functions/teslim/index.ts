// Teslim noktası takibi (2026-11-30)
// - Teslim noktası: kendine özel sabit bağlantıyla (imzalı) gelen paketleri görür, paket noktaya ulaşınca "Paketi aldım"a basar.
//   O an müşteriye "Siparişin noktada" e-postası gider (noktanın adresi, saati, telefonu ve "Teslim aldım" bağlantısı).
// - Müşteri: siparişine özel imzalı bağlantıdan "Teslim aldım"a basar; sipariş "teslim edildi" olur.
// - Yönetici: noktanın bağlantısını alır (giriş zorunlu).
// Kayıt orders.fulfillment.tn içinde: { nokta_at, musteri_at }. Nokta kimliği orders.onay.tn (yoksa adres metninden bulunur).
// Kimse başka bir alanı değiştiremez; imzasız ya da yanlış imzalı istek reddedilir.
import { sendMail, frame, esc, SITE, smtpReady } from "../_shared/posta.ts";

const SB_URL = Deno.env.get('SUPABASE_URL')!;
const SRK = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const j = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
const H = { apikey: SRK, Authorization: `Bearer ${SRK}` };
// Bu tarihten önceki siparişler (denemeler) noktaya gösterilmez
export const TN_START = '2026-11-30T00:00:00Z';

export async function sig(s: string) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(SRK), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const b = new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode('teslim:' + s)));
  return Array.from(b.slice(0, 16)).map((x) => x.toString(16).padStart(2, '0')).join('');
}
function same(a: string, b: string) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
export function pointOf(o: any, points: any[]) {
  const id = o?.onay?.tn;
  if (id) return points.find((p) => p.id === id) || null;
  const a = String(o?.adres || '');
  if (!/^Teslim noktası:/.test(a)) return null;
  return points.find((p) => p.ad && a.indexOf(String(p.ad)) >= 0) || null;
}
const short = (ad: string) => { const p = String(ad || '').trim().split(/\s+/); return p.length > 1 ? p[0] + ' ' + p[p.length - 1][0] + '.' : p[0] || ''; };

async function points() {
  const r = await fetch(`${SB_URL}/rest/v1/site_content?select=data&id=eq.main`, { headers: H });
  if (!r.ok) throw new Error('site');
  return (((await r.json())[0]?.data?.points) || []).filter((p: any) => p && p.id);
}
async function orderByCode(code: string) {
  const r = await fetch(`${SB_URL}/rest/v1/orders?select=id,code,ad,mail,adres,status,onay,fulfillment,items,created_at&code=eq.${encodeURIComponent(code)}&limit=1`, { headers: H });
  if (!r.ok) throw new Error('order');
  return (await r.json())[0] || null;
}
async function patch(o: any, tn: Record<string, unknown>, extra: Record<string, unknown> = {}) {
  const f = Object.assign({}, o.fulfillment || {}, { tn: Object.assign({}, (o.fulfillment || {}).tn || {}, tn) });
  const r = await fetch(`${SB_URL}/rest/v1/orders?id=eq.${encodeURIComponent(o.id)}`, {
    method: 'PATCH', headers: { ...H, 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify({ fulfillment: f, ...extra }),
  });
  if (!r.ok) throw new Error('patch ' + r.status);
  return f.tn;
}
async function custLink(code: string) { return `${SITE}#teslim-al/${encodeURIComponent(code)}/${await sig('m:' + code)}`; }

async function readyMail(o: any, p: any) {
  if (!smtpReady() || !o.mail) return;
  const link = await custLink(o.code);
  const tel = p.telGoster && p.ptel ? String(p.ptel) : '';
  const body = `<p style="margin:0 0 12px">Merhaba ${esc(o.ad)},</p>` +
    `<p style="margin:0 0 12px"><b>${esc(o.code)}</b> numaralı siparişin teslim noktasına ulaştı. Sipariş numaranla gelip alabilirsin.</p>` +
    `<div style="margin:14px 0;padding:14px 16px;border:1px solid #dde5df;border-radius:12px;background:#f6f9f7"><p style="margin:0 0 4px;font-weight:bold">${esc(p.ad)}</p>` +
    (p.adres ? `<p style="margin:0 0 4px">${esc(p.adres)}${p.ilce ? ' · ' + esc(p.ilce) : ''}</p>` : '') +
    (p.saat ? `<p style="margin:0 0 4px">${esc(p.saat)}</p>` : '') + (tel ? `<p style="margin:0 0 4px">Telefon: ${esc(tel)}</p>` : '') +
    (p.harita ? `<p style="margin:0"><a href="${esc(p.harita)}">Haritada gör</a></p>` : '') + `</div>` +
    `<p style="margin:0 0 12px">Gelemiyorsan teslim noktasını arayıp kuryeyle kapına getirmesini isteyebilirsin; kurye ücreti teslimde noktaya ödenir.</p>` +
    `<p style="margin:0 0 12px">Ürünü teslim alınca kontrol et ve aşağıdaki düğmeyle onayla. Bir sorun görürsen onaylamadan önce bu e-postayı yanıtla ya da WhatsApp'tan yaz.</p>`;
  await sendMail({ to: o.mail, subject: `Siparişin teslim noktasında · ${o.code}`, html: frame({ title: 'Siparişin teslim noktasında', pre: `${p.ad} · ${o.code}`, body, btn: { href: link, label: 'Teslim aldım' } }), text: `Merhaba ${o.ad}, ${o.code} numaralı siparişin ${p.ad} teslim noktasında. Teslim alınca onayla: ${link}` });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return j({ error: 'method' }, 405);
  try {
    const b = await req.json().catch(() => null);
    if (!b || typeof b !== 'object') return j({ error: 'invalid' }, 400);
    const act = String(b.act || '');

    // Yönetici: noktanın sabit bağlantısı
    if (act === 'plink') {
      const tok = (req.headers.get('Authorization') || '').replace(/^Bearer /i, '');
      const ur = await fetch(`${SB_URL}/auth/v1/user`, { headers: { apikey: SRK, Authorization: `Bearer ${tok}` } });
      if (!ur.ok) return j({ error: 'auth', message: 'Oturum süresi doldu, yeniden giriş yap.' }, 401);
      const em = String((await ur.json()).email || '').toLowerCase();
      let ok = em === 'ergunince68@hotmail.com';
      if (!ok && em) { const sr = await fetch(`${SB_URL}/rest/v1/wf_staff?select=email&email=eq.${encodeURIComponent(em)}`, { headers: H }); if (sr.ok) { const sj = await sr.json(); ok = Array.isArray(sj) && sj.length > 0; } }
      if (!ok) return j({ error: 'forbidden' }, 403);
      const pid = String(b.p || '').slice(0, 60);
      if (!(await points()).some((p: any) => p.id === pid)) return j({ error: 'bad', message: 'Teslim noktası bulunamadı.' }, 400);
      return j({ ok: true, url: `${SITE}#nokta/${encodeURIComponent(pid)}/${await sig('n:' + pid)}` });
    }

    // Teslim noktası
    if (act === 'nlist' || act === 'naldim') {
      const pid = String(b.p || '').slice(0, 60), k = String(b.k || '');
      if (!pid || !same(k, await sig('n:' + pid))) return j({ error: 'link', message: 'Bağlantı geçersiz.' }, 403);
      const pts = await points(), p = pts.find((x: any) => x.id === pid);
      if (!p) return j({ error: 'link', message: 'Bu teslim noktası artık kayıtlı değil.' }, 404);
      if (act === 'naldim') {
        const o = await orderByCode(String(b.c || '').slice(0, 20));
        if (!o || o.created_at < TN_START || pointOf(o, pts)?.id !== pid) return j({ error: 'bad', message: 'Bu sipariş bu noktaya ait değil.' }, 404);
        if (o.status === 'iptal') return j({ error: 'bad', message: 'Bu sipariş iptal edilmiş.' }, 409);
        const prev = o.fulfillment?.tn?.nokta_at;
        const tn = prev ? o.fulfillment.tn : await patch(o, { nokta_at: new Date().toISOString(), nokta: pid });
        if (!prev) { const m = readyMail(o, p).catch((e) => console.error('teslim mail', String(e))); try { (globalThis as any).EdgeRuntime?.waitUntil(m); } catch { /* yok */ } }
        return j({ ok: true, tn });
      }
      const since = new Date(Math.max(Date.parse(TN_START), Date.now() - 60 * 864e5)).toISOString();
      const r = await fetch(`${SB_URL}/rest/v1/orders?select=code,ad,adres,status,onay,fulfillment,items,created_at&created_at=gte.${since}&status=neq.iptal&order=created_at.desc&limit=300`, { headers: H });
      if (!r.ok) throw new Error('list');
      const week = Date.now() - 7 * 864e5;
      const list = ((await r.json()) as any[]).filter((o) => pointOf(o, pts)?.id === pid).filter((o) => {
        const t = o.fulfillment?.tn || {}; const done = t.musteri_at || o.status === 'teslim edildi';
        return !done || Date.parse(t.musteri_at || o.created_at) > week;
      }).map((o) => ({
        c: o.code, ad: short(o.ad), n: (o.items || []).reduce((a: number, x: any) => a + (+x.q || 0), 0), at: o.created_at,
        nokta_at: o.fulfillment?.tn?.nokta_at || null, musteri_at: o.fulfillment?.tn?.musteri_at || (o.status === 'teslim edildi' ? 'evet' : null),
      }));
      return j({ ok: true, nokta: { ad: p.ad, ilce: p.ilce || '' }, list });
    }

    // Müşteri
    if (act === 'minfo' || act === 'maldim') {
      const code = String(b.c || '').slice(0, 20), k = String(b.k || '');
      if (!code || !same(k, await sig('m:' + code))) return j({ error: 'link', message: 'Bağlantı geçersiz.' }, 403);
      const o = await orderByCode(code);
      if (!o) return j({ error: 'link', message: 'Sipariş bulunamadı.' }, 404);
      const p = pointOf(o, await points());
      let tn = o.fulfillment?.tn || {};
      if (act === 'maldim' && !tn.musteri_at) {
        if (o.status === 'iptal') return j({ error: 'bad', message: 'Bu sipariş iptal edilmiş.' }, 409);
        tn = await patch(o, { musteri_at: new Date().toISOString() }, { status: 'teslim edildi' });
      }
      return j({ ok: true, code: o.code, nokta: p ? { ad: p.ad, adres: p.adres || '', ilce: p.ilce || '', saat: p.saat || '' } : null, nokta_at: tn.nokta_at || null, musteri_at: tn.musteri_at || null });
    }
    return j({ error: 'invalid' }, 400);
  } catch (e) {
    console.error('teslim', String(e));
    return j({ error: 'fail', message: 'Şu an yapılamadı, biraz sonra tekrar dene.' }, 500);
  }
});
