import { jobAllowed } from "../_shared/request-security.ts";
// Bekleyen sepet hatırlatması (2026-12-05): sepetine ürün koyup sipariş vermeden ayrılan müşteriye
// 3 saat sonra BİR kez hatırlatma e-postası. Yalnız kampanya e-postalarına izin vermiş (izin = true) müşterilere
// gider (ticari elektronik ileti kuralı). Saat 09.00–21.00 (TR) arasında çalışır. Sunucu her saat çağırır.
import { createClient } from "npm:@supabase/supabase-js@2";
import { sendMail, frame, esc, tl, SITE, smtpReady } from "../_shared/posta.ts";

const j = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "Content-Type": "application/json" } });
const BEKLE_SAAT = 3, EN_ESKI_GUN = 3;

Deno.serve(async (req) => {
  if (req.method !== "POST") return j({ error: "method" }, 405);
  if (!await jobAllowed(req, Deno.env.get("WF_JOB_TOKEN"))) return j({ error: "yetki" }, 403);
  if (!smtpReady()) return j({ ok: false, reason: "SMTP ayarları eksik" }, 503);
  const saat = +new Date().toLocaleString("en-GB", { timeZone: "Europe/Istanbul", hour: "2-digit", hour12: false });
  if (saat < 9 || saat >= 21) return j({ ok: true, skipped: "gece" });
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });
  const now = Date.now();
  const once = new Date(now - BEKLE_SAAT * 3600e3).toISOString(), eski = new Date(now - EN_ESKI_GUN * 86400e3).toISOString();
  const { data: rows, error } = await sb.from("carts").select("owner_key,mail,ad,items,total,member,izin,status,reminded_at,updated_at")
    .eq("status", "bekliyor").eq("izin", true).is("reminded_at", null).lt("updated_at", once).gt("updated_at", eski).limit(100);
  if (error) return j({ ok: false, error: error.message }, 500);
  // Aynı e-postaya tek mesaj; bu arada sipariş vermişse gönderme
  const sent = new Set<string>(); let n = 0; const errs: string[] = [];
  for (const c of rows || []) {
    const to = String(c.mail || "").toLowerCase();
    const items = (Array.isArray(c.items) ? c.items : []).filter((x: any) => x && x.n && x.q > 0);
    if (!to || sent.has(to) || !items.length) continue;
    try {
      const { data: od } = await sb.from("orders").select("code").eq("mail", to).gt("created_at", c.updated_at).limit(1);
      if (od && od.length) { await sb.from("carts").update({ status: "sipariş verdi" }).eq("owner_key", c.owner_key); continue; }
      const kupa = items.some((x: any) => /kupa/i.test(String(x.n)));
      const ad = String(c.ad || "").trim().split(/\s+/)[0];
      const list = items.slice(0, 6).map((x: any) =>
        `<tr><td style="padding:8px 0;border-bottom:1px solid #eef1ee">${x.img && /^https?:/.test(x.img) ? `<img src="${esc(x.img)}" width="56" height="56" style="border-radius:8px;object-fit:cover;vertical-align:middle;margin-right:10px" alt="">` : ""}${esc(x.n)} <span style="color:#6b746e">× ${x.q}</span></td><td align="right" style="padding:8px 0;border-bottom:1px solid #eef1ee;white-space:nowrap">${tl(x.t)}</td></tr>`).join("");
      const html = frame({
        title: "Sepetin seni bekliyor",
        pre: "Seçtiğin ürünler hâlâ sepetinde.",
        body: `<p style="margin:0 0 12px">Merhaba${ad ? " " + esc(ad) : ""},</p>` +
          `<p style="margin:0 0 12px">Wolflano'da seçtiğin ürünler sepetinde duruyor. Siparişini tamamlamak istersen bir dokunuş yeter.</p>` +
          `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:10px 0;font-size:14px">${list}</table>` +
          (kupa ? `<p style="margin:12px 0;padding:12px 14px;border-radius:12px;background:#fff7df;border:1px solid #f0d98a"><b>Wolf'un Şifresi:</b> bir kupa daha eklersen ikinci kupan %50 indirimli (üye girişiyle).</p>` : "") +
          `<p style="margin:12px 0 0;color:#6b746e;font-size:12px">Sepetin, alışveriş yaptığın cihazda kayıtlı. Bu hatırlatmayı kampanya e-postalarına izin verdiğin için aldın; almak istemiyorsan bu e-postayı yanıtlayıp "istemiyorum" yazman yeterli.</p>`,
        btn: { href: SITE + "#sepet", label: "Sepetime dön" },
      });
      await sendMail({ to, subject: kupa ? "Kupan sepette seni bekliyor · Wolflano" : "Sepetin seni bekliyor · Wolflano", html, text: `Merhaba${ad ? " " + ad : ""}, Wolflano'da seçtiğin ürünler sepetinde duruyor: ${SITE}#sepet` });
      await sb.from("carts").update({ reminded_at: new Date().toISOString() }).eq("owner_key", c.owner_key);
      sent.add(to); n++;
    } catch (e) { errs.push(to + ": " + String(e).slice(0, 120)); }
  }
  return j({ ok: true, sent: n, errors: errs });
});
