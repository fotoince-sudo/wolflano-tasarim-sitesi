// Yorum + indirim kodu (2026-12-08).
// { yorum: {...} }  → yorumu kaydeder (yönetici onaylamadan yayınlanmaz); telefon/e-posta yazıldıysa
//                     o kişiye bir kez tek kullanımlık "%10, tek kupada" kodu verir. Olumsuz yorum da aynı kodu alır.
// { kontrol: "YRM-…" } → kod geçerli mi (kullanılmamış, yorumu silinmemiş)
import { ykByKontak, ykFind, ykKontak, ykNorm, ykSave, ykYeni, YK_ORAN } from "../_shared/yorum-kod.ts";
import { sendMail, frame, esc, SITE, smtpReady } from "../_shared/posta.ts";

const SB_URL = Deno.env.get('SUPABASE_URL')!;
const SRK = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const j = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
const s = (v: unknown, n: number) => String(v ?? '').trim().slice(0, n);

async function kodMail(to: string, kod: string) {
  if (!smtpReady()) return;
  const body = `<p style="margin:0 0 12px">Yorumun için teşekkür ederiz. Yorumun incelendikten sonra sitede yayınlanacak.</p>` +
    `<p style="margin:0 0 12px">Bir sonraki tek kupalık siparişinde geçerli <b>%${YK_ORAN} indirim kodun</b>:</p>` +
    `<p style="margin:0 0 16px;font-size:24px;font-weight:700;letter-spacing:2px">${esc(kod)}</p>` +
    `<p style="margin:0 0 12px;color:#6b746e;font-size:13px">Kod bir kez kullanılır ve sepette tek kupa varken o kupaya uygulanır. İki ve daha fazla kupada zaten ikinci kupa %50 indirimli olduğu için kod o siparişlerde kullanılmaz.</p>`;
  await sendMail({ to, subject: `İndirim kodun: ${kod}`, html: frame({ title: 'Yorumun için teşekkürler', body, btn: { href: SITE + '#hediye', label: 'Kupalara göz at' } }) });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return j({ error: 'method' }, 405);
  try {
    const body = await req.json().catch(() => ({}));
    if (body.kontrol !== undefined) {
      const hit = await ykFind(SB_URL, SRK, ykNorm(body.kontrol));
      return hit ? j({ ok: true, kod: hit.note.kod, oran: YK_ORAN }) : j({ ok: false, message: 'Bu kod geçersiz ya da daha önce kullanılmış.' });
    }
    const y = body.yorum || {};
    const ad = s(y.ad, 40), metin = s(y.metin, 900), puan = Math.round(Number(y.puan));
    const foto = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(String(y.foto || '')) && String(y.foto).length < 420000 ? String(y.foto) : '';
    if (ad.length < 2) return j({ error: 'ad', message: 'Adını yaz.' }, 400);
    if (!(puan >= 1 && puan <= 5)) return j({ error: 'puan', message: 'Puanını seç.' }, 400);
    if (metin.length < 3) return j({ error: 'metin', message: 'Yorumunu yaz.' }, 400);
    const kontak = ykKontak(y.kontak);
    let iletisim = s(y.iletisim, 160);
    let kod: string | null = null, onceden = false;
    if (kontak) {
      const eski = await ykByKontak(SB_URL, SRK, kontak);
      if (eski) onceden = true;
      else kod = ykYeni();
    }
    const id = crypto.randomUUID();
    if (kod) iletisim = (iletisim ? iletisim + ' · ' : '') + 'İndirim kodu: ' + kod;
    const r = await fetch(`${SB_URL}/rest/v1/reviews`, {
      method: 'POST',
      headers: { apikey: SRK, Authorization: `Bearer ${SRK}`, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify({ id, ad, il: s(y.il, 30) || null, puan, metin, urun: s(y.urun, 60) || null, foto: foto || null, iletisim: iletisim || null }),
    });
    if (!r.ok) { console.error('yorum ekle', r.status, (await r.text()).slice(0, 200)); return j({ error: 'save', message: 'Şu an çok yoğunuz, biraz sonra tekrar dene.' }, 503); }
    if (kod) {
      const ok = await ykSave(SB_URL, SRK, { kod, kontak, review: id, at: new Date().toISOString() });
      if (!ok) kod = null;
      else if (kontak.includes('@')) { const m = kodMail(kontak, kod).catch((e) => console.error('yorum kod mail', String(e))); try { (globalThis as any).EdgeRuntime?.waitUntil(m); } catch { /* yok */ } }
    }
    return j({ ok: true, kod, oran: YK_ORAN, onceden });
  } catch (e) {
    console.error('yorum-kod', String(e));
    return j({ error: 'server', message: 'Bir sorun oldu, tekrar dene.' }, 500);
  }
});
