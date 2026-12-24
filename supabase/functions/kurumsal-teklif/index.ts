// Kurumsal teklif talebi (23.12.2026). Üyelik gerekmez: firma formu doldurur, logo dosyasını ekler.
// Kayıt mevcut "admin_kv" tablosuna (id "kurumsal:<uuid>", yalnız yönetici okur; yeni tablo gerekmez), logo ve stüdyo tasarımı özel "belgeler" deposuna (kurumsal/<id>-logo.*) yazılır.
// info@ adresine bildirim, firmaya kısa bir "talebiniz bize ulaştı" e-postası gider. Sitede fiyat yok; teklif elle verilir.
// Betiksiz form (Shopify sayfası): "donus" alanında izinli bir adres gelirse JSON yerine o adrese 303 ile döner (#teklif-ok ya da #teklif-hata).
// Kötüye kullanıma karşı: gizli "web" alanı dolu gelirse sessizce kabul edilmiş gibi döner; aynı IP'den saatte en çok 5 talep.
import { sendMail, smtpReady, esc, frame } from "../_shared/posta.ts";
const SB_URL = Deno.env.get("SUPABASE_URL")!;
const SRK = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const j = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
const s = (v: unknown, n: number) => String(v ?? "").slice(0, n).trim();
const sb = (path: string, init: RequestInit = {}) => fetch(`${SB_URL}${path}`, { ...init, headers: { apikey: SRK, Authorization: `Bearer ${SRK}`, ...(init.headers || {}) } });

type Dil = "tr" | "en" | "de";
const M: Record<Dil, Record<string, string>> = {
  tr: { bad: "Firma, yetkili, e-posta ve ürün bilgisi gerekli.", mail: "E-posta adresini kontrol edin.", adet: "Kurumsal özelleştirme 100 adetten başlar.", kvkk: "KVKK onayı gerekli.", logo: "Logo dosyası PNG, SVG, PDF, AI ya da JPG olmalı (en çok 25 MB).", rate: "Kısa sürede çok talep geldi; biraz sonra tekrar deneyin ya da info@wolflano.com.tr adresine yazın.", fail: "Talep kaydedilemedi, tekrar deneyin." },
  en: { bad: "Company, contact name, email and product are required.", mail: "Please check the email address.", adet: "Branded orders start at 100 pieces.", kvkk: "Please accept the privacy notice.", logo: "Logo file must be PNG, SVG, PDF, AI or JPG (max 25 MB).", rate: "Too many requests in a short time; please try again later or write to info@wolflano.com.tr.", fail: "We couldn't save your request, please try again." },
  de: { bad: "Firma, Ansprechpartner, E-Mail und Produkt sind erforderlich.", mail: "Bitte prüfen Sie die E-Mail-Adresse.", adet: "Aufträge mit Ihrem Logo beginnen bei 100 Stück.", kvkk: "Bitte bestätigen Sie den Datenschutzhinweis.", logo: "Die Logodatei muss PNG, SVG, PDF, AI oder JPG sein (max. 25 MB).", rate: "Zu viele Anfragen in kurzer Zeit; bitte versuchen Sie es später erneut oder schreiben Sie an info@wolflano.com.tr.", fail: "Ihre Anfrage konnte nicht gespeichert werden, bitte versuchen Sie es erneut." },
};
const OK_T: Record<Dil, { t: string; b: (n: string, a: number) => string }> = {
  tr: { t: "Teklif talebiniz bize ulaştı", b: (n, a) => `<p>Merhaba ${n},</p><p>${a} adetlik kurumsal teklif talebiniz bize ulaştı. Ürün, baskı ve ambalaj ayrıntılarına göre fiyatınızı hazırlayıp bir iş günü içinde size döneceğiz. Ardından logonuzun ürün üstündeki dijital provasını göndereceğiz; prova onaylanmadan hiçbir iş basılmaz.</p><p>Eklemek istediğiniz bir şey olursa bu e-postayı yanıtlamanız yeterli.</p>` },
  en: { t: "We've received your quote request", b: (n, a) => `<p>Hello ${n},</p><p>Your request for ${a} branded pieces has reached us. We'll price it for your product, print and packaging choices and get back to you within one business day. Then we'll send a digital proof of your logo on the product; nothing is printed until you approve it.</p><p>To add anything, simply reply to this email.</p>` },
  de: { t: "Ihre Angebotsanfrage ist bei uns eingegangen", b: (n, a) => `<p>Guten Tag ${n},</p><p>Ihre Anfrage über ${a} Stück mit Ihrem Logo ist bei uns eingegangen. Wir kalkulieren Ihr Angebot nach Produkt, Druck und Verpackung und melden uns innerhalb eines Werktags. Danach erhalten Sie einen digitalen Entwurf Ihres Logos auf dem Produkt; gedruckt wird erst nach Ihrer Freigabe.</p><p>Wenn Sie etwas ergänzen möchten, antworten Sie einfach auf diese E-Mail.</p>` },
};
const DONUS_HOSTS = ["wolflano.com.tr", "www.wolflano.com.tr", "wolflano.com", "www.wolflano.com", "imuqms-ja.myshopify.com", "wolflano.myshopify.com"];
function donusUrl(v: unknown): string | null {
  try { const u = new URL(String(v ?? "")); if (u.protocol !== "https:" || !DONUS_HOSTS.includes(u.hostname)) return null; u.hash = ""; return u.toString(); } catch { return null; }
}
const BEDEN = ["XS", "S", "M", "L", "XL", "2XL", "3XL"];
const YER = ["sol-gogus", "on", "arka", "kol"];
const MARKA = ["yaka-etiketi", "askili-etiket", "logolu-poset", "hediye-kutusu"];

function fileExt(f: File): string | null {
  const n = (f.name || "").toLowerCase(), t = f.type || "";
  if (t === "image/png" || n.endsWith(".png")) return "png";
  if (t === "image/jpeg" || /\.jpe?g$/.test(n)) return "jpg";
  if (t === "image/svg+xml" || n.endsWith(".svg")) return "svg";
  if (t === "application/pdf" || n.endsWith(".pdf")) return "pdf";
  if (n.endsWith(".ai") || t === "application/postscript" || t === "application/illustrator") return "ai";
  if (t === "image/webp" || n.endsWith(".webp")) return "webp";
  return null;
}
const CT: Record<string, string> = { png: "image/png", jpg: "image/jpeg", svg: "image/svg+xml", pdf: "application/pdf", ai: "application/postscript", webp: "image/webp" };

async function ipHash(req: Request) {
  const ip = (req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for") || "").split(",")[0].trim();
  if (!ip) return null;
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("wf-kurumsal:" + ip));
  return Array.from(new Uint8Array(d), (x) => x.toString(16).padStart(2, "0")).join("").slice(0, 32);
}
async function put(path: string, f: File, ext: string) {
  const r = await sb(`/storage/v1/object/belgeler/${path}`, { method: "POST", headers: { "Content-Type": CT[ext] || "application/octet-stream", "x-upsert": "true" }, body: f });
  return r.ok;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return j({ error: "method" }, 405);
  let dil: Dil = "tr";
  let donus: string | null = null;
  const yanit = (o: { ok?: boolean; error?: string; message?: string }, st = 200) => donus ? new Response(null, { status: 303, headers: { ...cors, Location: donus + (o.ok ? "#teklif-ok" : "#teklif-hata") } }) : j(o, st);
  try {
    const fd = await req.formData();
    donus = donusUrl(fd.get("donus"));
    const d = s(fd.get("dil"), 2);
    if (d === "en" || d === "de") dil = d;
    const T = M[dil];
    if (s(fd.get("web"), 200)) return yanit({ ok: true }); // gizli alan: bot
    const firma = s(fd.get("firma"), 200), yetkili = s(fd.get("yetkili"), 120), mail = s(fd.get("mail"), 160).toLowerCase(), urun = s(fd.get("urun"), 160);
    if (firma.length < 2 || yetkili.length < 2 || !urun) return yanit({ error: "bad", message: T.bad }, 400);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(mail)) return yanit({ error: "mail", message: T.mail }, 400);
    const adet = Math.round(+s(fd.get("adet"), 9) || 0);
    if (!(adet >= 100 && adet <= 1_000_000)) return yanit({ error: "adet", message: T.adet }, 400);
    if (fd.get("kvkk") !== "1") return yanit({ error: "kvkk", message: T.kvkk }, 400);

    const ih = await ipHash(req);
    if (ih) {
      const since = new Date(Date.now() - 3600_000).toISOString();
      const c = await sb(`/rest/v1/admin_kv?select=id&id=like.kurumsal:*&data->>ip_hash=eq.${ih}&updated_at=gte.${encodeURIComponent(since)}`, { headers: { Prefer: "count=exact", Range: "0-0" } });
      const n = +(c.headers.get("content-range") || "").split("/")[1] || 0;
      if (n >= 5) return yanit({ error: "rate", message: T.rate }, 429);
    }

    const bedenler: Record<string, number> = {};
    for (const b of BEDEN) { const v = Math.round(+s(fd.get("b_" + b), 7) || 0); if (v > 0) bedenler[b] = v; }
    const yerler = fd.getAll("yer").map((v) => String(v)).filter((v) => YER.includes(v));
    const marka = fd.getAll("marka").map((v) => String(v)).filter((v) => MARKA.includes(v));
    const tt = s(fd.get("teslim_tarihi"), 10);
    const kaynak = ["site", "studyo", "shopify"].includes(s(fd.get("kaynak"), 10)) ? s(fd.get("kaynak"), 10) : "site";

    const logo = fd.get("logo"), tas = fd.get("tasarim");
    let lExt: string | null = null, tExt: string | null = null;
    if (logo instanceof File && logo.size > 0) {
      lExt = fileExt(logo);
      if (!lExt || logo.size > 25_000_000) return yanit({ error: "logo", message: T.logo }, 400);
    }
    if (tas instanceof File && tas.size > 0) {
      tExt = fileExt(tas);
      if (!tExt || !["png", "jpg", "webp"].includes(tExt) || tas.size > 12_000_000) tExt = null;
    }

    const id = crypto.randomUUID();
    const row = {
      id, kaynak, dil, firma, yetkili, mail, tel: s(fd.get("tel"), 30), urun, adet,
      renkler: s(fd.get("renkler"), 400), bedenler: Object.keys(bedenler).length ? bedenler : null, beden_sonra: fd.get("beden_sonra") === "1", numune: fd.get("numune") === "1",
      baski_yerleri: yerler, markalama: marka, teslim_tarihi: /^\d{4}-\d{2}-\d{2}$/.test(tt) ? tt : null, teslim_yeri: s(fd.get("teslim_yeri"), 160),
      notu: s(fd.get("notu"), 2000), logo_path: null as string | null, tasarim_path: null as string | null, ip_hash: ih,
    };
    if (lExt && logo instanceof File) { const p = `kurumsal/${id}-logo.${lExt}`; if (await put(p, logo, lExt)) row.logo_path = p; }
    if (tExt && tas instanceof File) { const p = `kurumsal/${id}-tasarim.${tExt}`; if (await put(p, tas, tExt)) row.tasarim_path = p; }

    const kayit = { ...row, created_at: new Date().toISOString(), status: "yeni", admin_notu: "" };
    const r = await sb(`/rest/v1/admin_kv`, { method: "POST", headers: { "Content-Type": "application/json", Prefer: "return=minimal" }, body: JSON.stringify({ id: "kurumsal:" + id, data: kayit, updated_at: kayit.created_at }) });
    // Kayıt yazılamazsa talep kaybolmasın: info@ e-postası tek kayıt olur; e-posta da gidemezse hata döner.
    const kayitli = r.ok;
    if (!kayitli) { console.error("kurumsal", r.status, (await r.text()).slice(0, 200)); if (!smtpReady()) return yanit({ error: "fail", message: T.fail }, 500); }

    if (smtpReady()) {
      const info = Deno.env.get("SMTP_USER")!;
      const satir = (k: string, v: string) => v ? `<tr><td style="padding:3px 10px 3px 0;color:#6b746e">${k}</td><td style="padding:3px 0">${esc(v)}</td></tr>` : "";
      const html = frame({
        title: `Yeni kurumsal teklif talebi · ${firma}`,
        pre: `${adet} adet · ${urun}`,
        body: `<table role="presentation" style="font-size:14px">${satir("Firma", firma)}${satir("Yetkili", yetkili)}${satir("E-posta", mail)}${satir("Telefon", row.tel)}${satir("Ürün", urun)}${satir("Adet", String(adet))}${satir("Renkler", row.renkler)}${satir("Bedenler", row.bedenler ? Object.entries(row.bedenler).map(([k, v]) => k + ": " + v).join(", ") : (row.beden_sonra ? "sonra iletilecek" : ""))}${satir("Numune", row.numune ? "istendi (ücretli, siparişten düşülür)" : "")}${satir("Baskı yerleri", yerler.join(", "))}${satir("Markalama", marka.join(", "))}${satir("Teslim tarihi", row.teslim_tarihi || "")}${satir("Teslim yeri", row.teslim_yeri)}${satir("Kaynak", kaynak + " · " + dil)}${satir("Logo", row.logo_path ? "eklendi" : "yok")}${satir("Stüdyo tasarımı", row.tasarim_path ? "eklendi" : "")}</table>${row.notu ? `<p style="margin:14px 0 0"><b>Not:</b> ${esc(row.notu)}</p>` : ""}<p style="margin:14px 0 0">${kayitli ? "Ayrıntılar: Yönetim → Kurumsal sekmesi." : "<b>Bu talep yönetim paneline kaydedilemedi; bu e-posta tek kayıttır.</b>"} Logo ve stüdyo tasarımı ekte (varsa).</p>`,
      });
      const o = OK_T[dil];
      const ekler: { filename: string; content: Uint8Array; contentType?: string }[] = [];
      try {
        if (lExt && logo instanceof File && logo.size <= 10_000_000) ekler.push({ filename: `logo-${firma.replace(/[^\p{L}\p{N}]+/gu, "-").slice(0, 40)}.${lExt}`, content: new Uint8Array(await logo.arrayBuffer()), contentType: CT[lExt] });
        if (tExt && tas instanceof File) ekler.push({ filename: `studyo-tasarim.${tExt}`, content: new Uint8Array(await tas.arrayBuffer()), contentType: CT[tExt] });
      } catch { /* ek olmadan da gider */ }
      const bilgi = sendMail({ to: info, replyTo: mail, subject: `Kurumsal teklif · ${firma} · ${adet} adet${row.numune ? " · numune istiyor" : ""}`, html, text: `${firma} ${adet} adet ${urun} için teklif istedi. ${yetkili} · ${mail} · ${row.tel}`, attachments: ekler });
      const onay = sendMail({ to: mail, subject: `Wolflano · ${o.t}`, html: frame({ title: o.t, body: o.b(esc(yetkili), adet) }) });
      if (!kayitli) {
        try { await bilgi; } catch (e) { console.error("kurumsal mail", String(e)); return yanit({ error: "fail", message: T.fail }, 500); }
        const p = onay.catch(() => {}); try { (globalThis as any).EdgeRuntime?.waitUntil(p); } catch { /* */ }
      } else {
        const p = Promise.allSettled([bilgi, onay]);
        try { (globalThis as any).EdgeRuntime?.waitUntil(p); } catch { /* */ }
      }
    }
    return yanit({ ok: true });
  } catch (e) {
    console.error("kurumsal-teklif", String(e));
    return yanit({ error: "fail", message: M[dil].fail }, 500);
  }
});
