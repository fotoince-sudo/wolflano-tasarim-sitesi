import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { rssPaylas, beslemeXml, panoAnahtari, beslemeleriHazirla } from '../src/yayinla/rss.js';

const pazar = {
  ad: 'deneme', dil: 'en', yazim: 'en-US', medya_adresi: 'https://ornek.test/cikti/',
  magaza: { ad: 'Wolflano', alan_adi: 'wolflano.com', link_alan_adi: 'wolflano.com' },
  kargo_cumlesi: 'Free shipping to the US & UK',
  kategoriler: { 'gumus-taki': 'Sterling Silver Jewelry Gifts', 'evcil-hayvan': 'Gifts for Dog & Cat Lovers' },
};

test('pano adından kategori anahtarı bulunur', () => {
  assert.equal(panoAnahtari(pazar, 'Gifts for Dog & Cat Lovers'), 'evcil-hayvan');
});

test('RSS öğesi panonun beslemesine bir kez eklenir, XML kaçırılır', async () => {
  const k = fs.mkdtempSync(path.join(os.tmpdir(), 'rss-'));
  fs.mkdirSync(path.join(k, 'p'), { recursive: true });
  fs.writeFileSync(path.join(k, 'p/a.jpg'), Buffer.alloc(1234));
  beslemeleriHazirla(k, pazar);
  assert.ok(fs.existsSync(path.join(k, 'rss/gumus-taki.xml')));
  const oge = { id: 'x1', urun_id: 'w1', medya: { gorsel: 'p/a.jpg' }, metin: { baslik: 'Ring <Silver> & Gift', aciklama: 'Nice "ring"', alt_metin: 'a ring', pano: 'Sterling Silver Jewelry Gifts', link: 'https://wolflano.com/p/1?utm_source=pinterest&utm_medium=social' } };
  const arac = { pazar, medyaYolu: r => path.join(k, r), medyaAdresi: r => `https://ornek.test/cikti/deneme/${r}` };
  const r = await rssPaylas(oge, arac);
  await rssPaylas(oge, arac);
  assert.match(r.adres, /rss\/gumus-taki\.xml$/);
  const xml = fs.readFileSync(path.join(k, 'rss/gumus-taki.xml'), 'utf8');
  assert.equal((xml.match(/<item>/g) || []).length, 1);
  assert.match(xml, /Ring &lt;Silver&gt; &amp; Gift/);
  assert.match(xml, /utm_source=pinterest&amp;utm_medium=social/);
  assert.match(xml, /length="1234"/);
  assert.doesNotMatch(beslemeXml(pazar, 'evcil-hayvan', []), /<item>/);
});

test('canlı yayın: liste modunda yalnızca onaylı paylaşımlar', async () => {
  const { canliMi, onayliMi } = await import('../src/yayinla/index.js');
  const p = { yayin: { acik: true, onayli_ogeler: ['a'] } };
  const once = process.env.YAYIN_ONAY;
  process.env.YAYIN_ONAY = 'liste'; assert.equal(canliMi(p, true), true);
  assert.equal(canliMi({ yayin: { acik: true } }, true), false);
  assert.equal(canliMi({ yayin: { acik: false, onayli_ogeler: ['a'] } }, true), false);
  process.env.YAYIN_ONAY = 'hayir'; assert.equal(canliMi(p, true), false);
  assert.equal(onayliMi(p, { id: 'a' }), true); assert.equal(onayliMi(p, { id: 'b' }), false);
  if (once === undefined) delete process.env.YAYIN_ONAY; else process.env.YAYIN_ONAY = once;
});
