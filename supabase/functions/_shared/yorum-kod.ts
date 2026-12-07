// Yorum indirimi (2026-12-08): yorum yazan müşteriye, yorumun olumlu ya da olumsuz olmasına bakılmaksızın
// tek kullanımlık "%10 indirim" kodu verilir. Kod yalnız TEK KUPALIK siparişte, o tek kupaya uygulanır
// (2 ve daha fazla kupada zaten "ikinci kupa %50" var).
// Kodlar Kasa'da (wf_kasa) "Yorum indirim kodları" klasöründe durur (yeni tablo gerekmez).
// not alanı JSON: { kod, kontak, review, at, used?, usedAt? }. Yorum yönetimden silinirse kod geçersiz olur.
export const YK_KLASOR = 'Yorum indirim kodları';
export const YK_ORAN = 10;
type Row = Record<string, any>;

export function ykNorm(v: unknown) {
  return String(v ?? '').toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 20);
}
// Telefon (5xx xxx xx xx) ya da e-posta; ikisi de değilse boş döner
export function ykKontak(v: unknown) {
  const t = String(v ?? '').trim().toLowerCase();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(t)) return t.slice(0, 80);
  let d = t.replace(/\D/g, '');
  if (d.startsWith('90') && d.length === 12) d = d.slice(2);
  if (d.startsWith('0') && d.length === 11) d = d.slice(1);
  return /^5\d{9}$/.test(d) ? d : '';
}
// Tek kupanın indirimi (istemcideki hesapla aynı: kuruşa yuvarlanır)
export function ykTutar(unit: number) {
  return Math.round(unit * YK_ORAN) / 100;
}
async function rows(sbUrl: string, srk: string): Promise<Row[]> {
  const r = await fetch(`${sbUrl}/rest/v1/wf_kasa?select=id,title,note&folder=eq.${encodeURIComponent(YK_KLASOR)}&order=created_at.asc&limit=5000`, {
    headers: { apikey: srk, Authorization: `Bearer ${srk}` },
  });
  if (!r.ok) throw new Error('kasa ' + r.status);
  const out: Row[] = [];
  for (const row of await r.json() as Row[]) {
    try { const n = JSON.parse(row.note); if (n && n.kod) out.push({ id: row.id, note: n }); } catch { /* bozuk not */ }
  }
  return out;
}
export async function ykByKontak(sbUrl: string, srk: string, kontak: string) {
  return (await rows(sbUrl, srk)).find((x) => x.note.kontak === kontak) || null;
}
// Geçerli (kullanılmamış ve yorumu silinmemiş) kodu bulur
export async function ykFind(sbUrl: string, srk: string, kod: string): Promise<Row | null> {
  const k = ykNorm(kod);
  if (!k) return null;
  const hit = (await rows(sbUrl, srk)).find((x) => x.note.kod === k);
  if (!hit || hit.note.used) return null;
  if (hit.note.review) {
    const rr = await fetch(`${sbUrl}/rest/v1/reviews?select=id&id=eq.${encodeURIComponent(hit.note.review)}`, { headers: { apikey: srk, Authorization: `Bearer ${srk}` } });
    if (rr.ok && !((await rr.json()) as Row[]).length) return null;
  }
  return hit;
}
export async function ykSave(sbUrl: string, srk: string, note: Row) {
  const r = await fetch(`${sbUrl}/rest/v1/wf_kasa`, {
    method: 'POST',
    headers: { apikey: srk, Authorization: `Bearer ${srk}`, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: JSON.stringify({ folder: YK_KLASOR, title: `${note.kod} · ${note.kontak}`, note: JSON.stringify(note), created_by: 'yorum' }),
  });
  return r.ok;
}
export async function ykUse(sbUrl: string, srk: string, hit: Row, orderCode: string) {
  const note = JSON.stringify({ ...hit.note, used: orderCode, usedAt: new Date().toISOString() });
  await fetch(`${sbUrl}/rest/v1/wf_kasa?id=eq.${encodeURIComponent(hit.id)}`, {
    method: 'PATCH',
    headers: { apikey: srk, Authorization: `Bearer ${srk}`, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: JSON.stringify({ note, title: `${hit.note.kod} · ${hit.note.kontak} · kullanıldı ${orderCode}`, updated_at: new Date().toISOString() }),
  });
}
export function ykYeni() {
  const A = 'ABCDEFGHJKLMNPRSTUVYZ23456789';
  const b = crypto.getRandomValues(new Uint8Array(6));
  return 'YRM-' + Array.from(b, (x) => A[x % A.length]).join('');
}
