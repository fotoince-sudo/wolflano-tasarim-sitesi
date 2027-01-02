// wolflano.com İngilizce modda çevrilmemiş metinleri toplar (yalnız okuma).
import { chromium } from 'playwright';
import fs from 'fs';
const base = 'https://wolflano.com/';
const b = await chromium.launch();
const out = {};
async function harvest(page, route) {
  return await page.evaluate(() => {
    const res = [];
    const add = (t, kind) => { t = (t || '').trim(); if (!t || !/[A-Za-zÇĞİÖŞÜçğıöşü]/.test(t)) return; if (typeof trEN === 'function' && trEN(t) != null) return; res.push([kind, t]); };
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
    while ((n = w.nextNode())) { if (typeof i18nSkip === 'function' && i18nSkip(n)) continue; const e = n.parentElement; if (!e || !e.offsetParent && getComputedStyle(e).position !== 'fixed') continue; add(n.nodeValue, 'text'); }
    document.querySelectorAll('[placeholder],[title],[aria-label],[alt]').forEach(e => { if (typeof i18nSkip === 'function' && i18nSkip(e, 1)) return; ['placeholder', 'title', 'aria-label', 'alt'].forEach(k => { if (e.hasAttribute(k)) add(e.getAttribute(k), k); }); });
    return res;
  });
}
const ctx = await b.newContext({ viewport: { width: 1366, height: 900 }, locale: 'en-US' });
const page = await ctx.newPage();
await page.goto(base, { waitUntil: 'networkidle', timeout: 60000 });
await page.waitForTimeout(3000);
const meta = await page.evaluate(() => ({ views: Object.keys(window.VIEWS || {}), pages: (typeof PAGES !== 'undefined' ? PAGES : []).map(p => p[0]), prods: (window.PRODUCTS || []).slice(0, 400).map(p => p.id), nProd: (window.PRODUCTS || []).length }));
out.__meta = meta;
const routes = new Set(['ana', ...meta.pages, ...meta.views, 'hazir-giyim', 'hazir-kupa', 'hazir-kanvas', 'sartlar', 'mesafeli', 'iade', 'kvkk', 'teslim', 'iletisim', 'yorumlar', 'atolye', 'kurumsal', 'koleksiyon', 'kurdun', 'hakkimizda', 'tasarla', 'hediye', 'sepet', 'hesap']);
for (const id of meta.prods.slice(0, 6)) routes.add('urun-' + id);
for (const r of routes) {
  if (['jw', 'urun', 'cp', 'bu', 'kold', 'konu', 'nokta', 'teslimal', 'yonetim'].includes(r)) continue;
  try {
    await page.evaluate(h => { location.hash = '#' + h; }, r);
    await page.waitForTimeout(1800);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(700);
    out[r] = await harvest(page, r);
  } catch (e) { out[r] = [['error', String(e).slice(0, 200)]]; }
}
// all product names/types (data) separately
out.__products = await page.evaluate(() => (window.PRODUCTS || []).map(p => [p.id, p.name || p.title || '', p.cat || p.type || '', (p.desc || p.description || '').slice(0, 300)]));
fs.mkdirSync('ceviri',{recursive:true});fs.writeFileSync('ceviri/tarama.json', JSON.stringify(out, null, 1));
await b.close();
console.log('ok', Object.keys(out).length);
