// Wolf'un Şifresi (2026-12): üye, haftanın şifresini girer; doğruysa ve o hafta ilk 50 içindeyse kazanır.
// Cevap sitede (herkese açık veride) durmaz: yalnız site sahibinin gördüğü Kasa'da (wf_kasa) "Wolf şifresi / Cevap" notunda tutulur.
// Kazananlar da Kasa'ya "Wolf şifresi kazananlar" klasörüne yazılır (yeni tablo gerekmez).
import { campaignActive } from "../_shared/checkout.ts";
import { prizeFor } from "../_shared/sifre-odul.ts";

const SB_URL = Deno.env.get('SUPABASE_URL')!;
const SRK = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const j = (o: unknown, s = 200) =>
  new Response(JSON.stringify(o), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
const H = { apikey: SRK, Authorization: `Bearer ${SRK}` };
export const KLASOR = 'Wolf şifresi';
export const KAZANAN = 'Wolf şifresi kazananlar';
export const LIMIT = 50;
// Türkçe büyük harf, yalnız harfler (boşluk/nokta yok sayılır)
export const norm = (v: unknown) => String(v ?? '').toLocaleUpperCase('tr').replace(/[^A-ZÇĞİÖŞÜ]/g, '').slice(0, 20);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return j({ error: 'method' }, 405);
  try {
    const body = await req.json().catch(() => ({}));
    const tok = (req.headers.get('Authorization') || '').replace(/^Bearer /i, '');
    if (!tok) return j({ error: 'auth', message: 'Şifreyi göndermek için üye girişi yap.' }, 401);
    const ur = await fetch(`${SB_URL}/auth/v1/user`, { headers: { apikey: SRK, Authorization: `Bearer ${tok}` } });
    if (!ur.ok) return j({ error: 'auth', message: 'Oturumunu yenileyip tekrar dene.' }, 401);
    const user = await ur.json();
    const uid = user?.id, mail = String(user?.email || '').toLowerCase();
    if (!uid) return j({ error: 'auth', message: 'Şifreyi göndermek için üye girişi yap.' }, 401);

    // Sepet/ödeme sayfası: bu üyenin kullanılmamış şifre ödülü var mı?
    if (body?.durum === true) return j({ odul: !!(await prizeFor(SB_URL, SRK, uid)) });
    const cr = await fetch(`${SB_URL}/rest/v1/site_content?select=data&id=eq.main`, { headers: H });
    const catalog = cr.ok ? (await cr.json())[0]?.data : null;
    if (!catalog || !campaignActive(catalog)) return j({ error: 'closed', message: 'Kampanya şu an açık değil.' }, 409);

    // 2026-12-06: tahminler her pazar 12.00'de (Türkiye saati) kapanır; sonuçlar ardından açıklanır, yeni hafta pazartesi 00.00'da başlar
    const tr = new Date(Date.now() + 3 * 3600e3);
    if (tr.getUTCDay() === 0 && tr.getUTCHours() >= 12)
      return j({ error: 'closed', message: "Bu haftanın tahminleri pazar 12.00'de kapandı. Sonuçlar birazdan açıklanacak; yeni şifrenin ilk harfi pazartesi 00.00'da TikTok'ta." }, 409);
    const kod = norm(body?.kod);
    if (kod.length < 3) return j({ error: 'kod', message: 'Şifreyi eksiksiz yaz.' }, 400);

    const ar = await fetch(`${SB_URL}/rest/v1/wf_kasa?select=note&folder=eq.${encodeURIComponent(KLASOR)}&title=eq.Cevap&order=updated_at.desc&limit=1`, { headers: H });
    const cevap = ar.ok ? norm((await ar.json())[0]?.note) : '';
    if (!cevap) return j({ error: 'wait', message: 'Bu haftanın şifresi henüz tamamlanmadı. Harfleri toplamaya devam et.' }, 409);
    // 2026-12-06: tüm harfler açılmadan gönderim yok (doğru tahmin bile kabul edilmez). Açılan harfler yönetimde kmp.harf ("W?L???")
    const harf = String((catalog as any)?.kmp?.harf || '').toLocaleUpperCase('tr').replace(/\s/g, '');
    if (!harf || harf.includes('?') || norm(harf).length < cevap.length)
      return j({ error: 'wait', message: 'Harfler henüz tamamlanmadı. Altı harfin hepsi açılınca şifreni gönderebilirsin.' }, 409);

    // Kural: üye olmalı ve en az bir kupa siparişi vermiş olmalı (üyelik e-postasıyla)
    // Üye olmadan (misafir) verilen sipariş de sayılır: aynı e-postayla eşleşir
    const orq = mail ? `or=(user_id.eq.${encodeURIComponent(uid)},mail.eq.${encodeURIComponent(mail)})` : `user_id=eq.${encodeURIComponent(uid)}`;
    const or = await fetch(`${SB_URL}/rest/v1/orders?select=items&${orq}&limit=50`, { headers: H });
    const orders = or.ok ? await or.json() : [];
    const mug = (orders as any[]).some((o) => (o.items || []).some((x: any) => x?.design?.product === 'mug' || /kupa/i.test(String(x?.n || ''))));
    if (!mug) return j({ error: 'kupa', message: 'Katılmak için önce bir kupa siparişi vermiş olman gerekiyor. Siparişi verdiğin e-postayla üye olduğundan emin ol.' }, 403);

    if (kod !== cevap) return j({ ok: false, message: 'Şifre doğru değil. Harfleri bir daha kontrol et.' });

    const etiket = `${cevap} · `;
    const wr = await fetch(`${SB_URL}/rest/v1/wf_kasa?select=title,note&folder=eq.${encodeURIComponent(KAZANAN)}&title=like.${encodeURIComponent(etiket + '*')}&limit=1000`, { headers: H });
    const list = wr.ok ? await wr.json() as any[] : [];
    if (list.some((r) => { try { return JSON.parse(r.note).uid === uid; } catch { return false; } })) {
      return j({ ok: true, already: true, message: 'Bu şifreyle zaten kazandın. Ödülün: 2 kupa siparişinde ucuz olan kupa ücretsiz.' });
    }
    if (list.length >= LIMIT) return j({ ok: false, full: true, message: `Şifre doğru, ama bu haftanın ${LIMIT} kazananı doldu. Yeni şifre için takipte kal.` });
    const sira = list.length + 1;
    const ins = await fetch(`${SB_URL}/rest/v1/wf_kasa`, {
      method: 'POST', headers: { ...H, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify({ folder: KAZANAN, title: `${etiket}${String(sira).padStart(2, '0')} · ${mail}`, note: JSON.stringify({ uid, mail, sira, at: new Date().toISOString() }), created_by: 'sifre' }),
    });
    if (!ins.ok) return j({ error: 'save', message: 'Kaydedilemedi, birazdan tekrar dene.' }, 503);
    return j({ ok: true, sira, message: `Tebrikler! Şifreyi çözen ${sira}. kişisin. Bu üyelikle 2 kupa siparişinde ucuz olan kupa ücretsiz; sepette kendiliğinden düşer.` });
  } catch (_e) {
    return j({ error: 'server', message: 'Bir sorun oldu, tekrar dene.' }, 500);
  }
});
