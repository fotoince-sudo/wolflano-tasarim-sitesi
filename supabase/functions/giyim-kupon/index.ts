// Giyim ilk alışveriş kuponu (2026-12-24, Ergün: "Türkiye sitesinde de giyim için özellikle ilk alışverişe 100 TL kupon ver").
// Kişiye özel giyimde ödeme "çok yakında" iken e-postasını bırakan kişiye bir kez 100 TL'lik kod verilir.
// Kod yalnız giyimde, ilk alışverişte ve bir kez geçerlidir (sepette uygulanması giyimde ödeme açılınca bağlanır).
// Kayıtlar Kasa'da (wf_kasa) "Giyim ilk alışveriş kuponları" klasöründe durur; yeni tablo gerekmez.
// not alanı JSON: { kod, mail, tutar, kvkk, ileti, at, used?, usedAt? }
// { mail, kvkk: true, ileti: true } → kod verir (aynı e-postaya ikinci kod verilmez, eski kod yeniden e-postalanır)
// { kontrol: "GYM-…" }              → kod geçerli mi
import { sendMail, frame, esc, SITE, smtpReady } from "../_shared/posta.ts";

const SB_URL = Deno.env.get('SUPABASE_URL')!;
const SRK = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const KLASOR = 'Giyim ilk alışveriş kuponları';
const TUTAR = 100;
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const j = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
const H = () => ({ apikey: SRK, Authorization: `Bearer ${SRK}` });
type Row = Record<string, any>;

function mailNorm(v: unknown) {
  const t = String(v ?? '').trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(t) && t.length <= 80 ? t : '';
}
function kodNorm(v: unknown) {
  return String(v ?? '').toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 20);
}
function yeniKod() {
  const A = 'ABCDEFGHJKLMNPRSTUVYZ23456789';
  const b = crypto.getRandomValues(new Uint8Array(6));
  return 'GYM-' + Array.from(b, (x) => A[x % A.length]).join('');
}
async function rows(): Promise<Row[]> {
  const r = await fetch(`${SB_URL}/rest/v1/wf_kasa?select=id,title,note&folder=eq.${encodeURIComponent(KLASOR)}&order=created_at.asc&limit=10000`, { headers: H() });
  if (!r.ok) throw new Error('kasa ' + r.status);
  const out: Row[] = [];
  for (const row of await r.json() as Row[]) {
    try { const n = JSON.parse(row.note); if (n && n.kod) out.push({ id: row.id, note: n }); } catch { /* bozuk not */ }
  }
  return out;
}
async function kodMail(to: string, kod: string) {
  if (!smtpReady()) return;
  const body = `<p style="margin:0 0 12px">İlgin için teşekkür ederiz. Kişiye özel tişört, sweatshirt ve polo siparişlerini Türkiye'deki kendi atölyemizde basmaya çok yakında başlıyoruz; başladığımızda sana haber vereceğiz.</p>` +
    `<p style="margin:0 0 12px">İlk giyim alışverişinde geçerli <b>${TUTAR} TL indirim kodun</b>:</p>` +
    `<p style="margin:0 0 16px;font-size:24px;font-weight:700;letter-spacing:2px">${esc(kod)}</p>` +
    `<p style="margin:0 0 12px;color:#6b746e;font-size:13px">Kod bir kez kullanılır, yalnız giyim ürünlerinde (tişört, sweatshirt, polo, kapüşonlu) ve ilk alışverişinde geçerlidir; kupa ve diğer ürünlerde kullanılmaz.</p>` +
    `<p style="margin:0;color:#6b746e;font-size:12px">Bu e-postayı, sitemizde kampanya ve duyurularımız için onay verdiğin için aldın. Bu ileti listesinden çıkmak için bu e-postayı yanıtlaman yeterli.</p>`;
  await sendMail({ to, subject: `${TUTAR} TL indirim kodun: ${kod}`, html: frame({ title: 'Kişiye özel baskı çok yakında', body, btn: { href: SITE + '#atolye', label: 'Wolflano Baskı Atölyesi' } }) });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return j({ error: 'method' }, 405);
  try {
    const body = await req.json().catch(() => ({}));
    if (body.kontrol !== undefined) {
      const k = kodNorm(body.kontrol);
      const hit = k ? (await rows()).find((x) => x.note.kod === k && !x.note.used) : null;
      return hit ? j({ ok: true, kod: hit.note.kod, tutar: hit.note.tutar || TUTAR }) : j({ ok: false, message: 'Bu kod geçersiz ya da daha önce kullanılmış.' });
    }
    const mail = mailNorm(body.mail);
    if (!mail) return j({ error: 'mail', message: 'Geçerli bir e-posta adresi yaz.' }, 400);
    if (body.kvkk !== true) return j({ error: 'kvkk', message: 'KVKK aydınlatma metnini okuduğunu onayla.' }, 400);
    if (body.ileti !== true) return j({ error: 'ileti', message: 'Kod ve duyurular için e-posta almayı onayla.' }, 400);
    const eski = (await rows()).find((x) => x.note.mail === mail);
    if (eski) {
      const m = kodMail(mail, eski.note.kod).catch((e) => console.error('giyim kupon mail', String(e)));
      try { (globalThis as any).EdgeRuntime?.waitUntil(m); } catch { /* yok */ }
      return j({ ok: true, onceden: true, tutar: TUTAR });
    }
    const kod = yeniKod();
    const note = { kod, mail, tutar: TUTAR, kvkk: true, ileti: true, at: new Date().toISOString(), ip: (req.headers.get('x-forwarded-for') || '').split(',')[0].trim().slice(0, 60) };
    const r = await fetch(`${SB_URL}/rest/v1/wf_kasa`, {
      method: 'POST',
      headers: { ...H(), 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify({ folder: KLASOR, title: `${kod} · ${mail}`, note: JSON.stringify(note), created_by: 'giyim-kupon' }),
    });
    if (!r.ok) { console.error('giyim kupon kaydet', r.status, (await r.text()).slice(0, 200)); return j({ error: 'save', message: 'Şu an çok yoğunuz, biraz sonra tekrar dene.' }, 503); }
    const m = kodMail(mail, kod).catch((e) => console.error('giyim kupon mail', String(e)));
    try { (globalThis as any).EdgeRuntime?.waitUntil(m); } catch { /* yok */ }
    return j({ ok: true, kod, tutar: TUTAR, mailed: smtpReady() });
  } catch (e) {
    console.error('giyim-kupon', String(e));
    return j({ error: 'server', message: 'Bir sorun oldu, tekrar dene.' }, 500);
  }
});
