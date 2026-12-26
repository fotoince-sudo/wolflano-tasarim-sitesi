import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pazarYukle } from '../src/ayarlar.js';
import { urunleriYukle } from '../src/urunler.js';
import { metinUret, aktifSezonlar } from '../src/metin.js';

const { pazar, dil } = pazarYukle('wed2c-us-uk');
const { urunler, sorunlar } = urunleriYukle(pazar);

test('ürün listesi temiz', () => { assert.equal(sorunlar.length, 0); assert.ok(urunler.length >= 100); });

test('platform sınırları', () => {
  for (const u of urunler) {
    const m = metinUret(u, pazar, dil);
    const p = m.platformlar;
    assert.ok(p.pinterest.baslik.length <= 100, p.pinterest.baslik);
    assert.ok(p.pinterest.aciklama.length <= 500);
    assert.ok(p.youtube.baslik.length <= 100 && p.youtube.baslik.includes('#Shorts'));
    assert.ok(p.instagram.etiketler.length <= 30);
    assert.ok(p.youtube.etiketler.join(',').length <= 500);
    assert.match(p.pinterest.link, /utm_source=pinterest/);
    assert.doesNotMatch(JSON.stringify(m), /undefined|null\./);
  }
});

test('sevgililer günü sezonu ocakta açılır', () => {
  assert.ok(aktifSezonlar(dil, new Date('2027-01-20')).some(s => s.ad === 'valentines'));
  assert.equal(aktifSezonlar(dil, new Date('2027-06-20')).length, 0);
});
