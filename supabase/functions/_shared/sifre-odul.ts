// Wolf'un Şifresi ödülü (2026-12-05): şifreyi çözen üye bir siparişte 2 kupa alınca ucuz olanı ücretsiz alır (bir kez).
// Kazananlar Kasa'da (wf_kasa, "Wolf şifresi kazananlar"); not alanı JSON: { uid, mail, sira, at, used? }.
const KAZANAN = 'Wolf şifresi kazananlar';
type Row = Record<string, any>;
export async function prizeFor(sbUrl: string, srk: string, uid: string | null): Promise<Row | null> {
  if (!uid) return null;
  const H = { apikey: srk, Authorization: `Bearer ${srk}` };
  const r = await fetch(`${sbUrl}/rest/v1/wf_kasa?select=id,note&folder=eq.${encodeURIComponent(KAZANAN)}&order=created_at.asc&limit=1000`, { headers: H });
  if (!r.ok) return null;
  for (const row of await r.json() as Row[]) {
    let n: Row;
    try { n = JSON.parse(row.note); } catch { continue; }
    if (n && n.uid === uid && !n.used) return { id: row.id, note: n };
  }
  return null;
}
export async function usePrize(sbUrl: string, srk: string, prize: Row, code: string) {
  const note = JSON.stringify({ ...prize.note, used: code, usedAt: new Date().toISOString() });
  await fetch(`${sbUrl}/rest/v1/wf_kasa?id=eq.${encodeURIComponent(prize.id)}`, {
    method: 'PATCH',
    headers: { apikey: srk, Authorization: `Bearer ${srk}`, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: JSON.stringify({ note, updated_at: new Date().toISOString() }),
  });
}
