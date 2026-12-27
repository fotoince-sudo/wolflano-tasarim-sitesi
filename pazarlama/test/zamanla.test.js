import { test } from 'node:test';
import assert from 'node:assert/strict';
import { yereldenUTC, pencere, planla, siradakiIcerikSecici, yerelSaat, gunlukSayi } from '../src/zamanla.js';
import { pazarYukle } from '../src/ayarlar.js';

test('İstanbul saati UTC+3', () => {
  assert.equal(new Date(yereldenUTC('2027-01-10', '17:00', 'Europe/Istanbul')).toISOString(), '2027-01-10T14:00:00.000Z');
});

test('gece yarısını aşan pencere ertesi güne taşar', () => {
  const [b, e] = pencere('2027-01-10', { saat_dilimi: 'Europe/Istanbul', pencere: { baslangic: '17:00', bitis: '01:00' } });
  assert.equal((e - b) / 3600000, 8);
});

test('takvim: pencere içinde, aralıklı, tekrar yok', () => {
  const { pazar } = pazarYukle('wed2c-us-uk');
  delete pazar.yayin.platformlar.pinterest.baslangic;
  const uretilen = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`u${i}`, { pinler: { gece: 'a.jpg', krem: 'b.jpg' }, video: 'v.mp4', kapak: 'k.jpg' }]));
  const kuyruk = { ogeler: [] };
  const simdi = Date.parse('2027-01-10T09:00:00Z');
  const secici = siradakiIcerikSecici(kuyruk, uretilen, pazar);
  planla(kuyruk, pazar, (p, g, z) => secici(p, g, z), { simdi, gunSayisi: 3 });
  const pin = kuyruk.ogeler.filter(o => o.platform === 'pinterest');
  assert.equal(pin.length, 30);
  for (const o of kuyruk.ogeler) {
    const saat = Number(yerelSaat(o.zaman, 'Europe/Istanbul').split(' ').pop().split(':')[0]);
    assert.ok(saat >= 17 || saat < 1, `pencere dışı: ${o.zaman_yerel}`);
    assert.notEqual(new Date(o.zaman).getUTCMinutes() === 0 && new Date(o.zaman).getUTCSeconds() === 0, true);
  }
  for (let i = 1; i < pin.length; i++) if (yerelSaat(pin[i].zaman, 'UTC').slice(0, 5) === yerelSaat(pin[i - 1].zaman, 'UTC').slice(0, 5)) assert.ok(pin[i].zaman - pin[i - 1].zaman >= 35 * 60000);
  assert.equal(new Set(pin.map(o => o.urun_id)).size, 30, 'pinler 3 gün içinde tekrar etmemeli');
});

test('platform başlangıç tarihinden önce planlanmaz, günlük sayı tarihe göre değişir', () => {
  const { pazar } = pazarYukle('wed2c-us-uk');
  pazar.yayin.platformlar.pinterest.baslangic = '2027-01-06';
  const uretilen = { a: { pinler: { gece: 'a.jpg' }, video: 'v.mp4', kapak: 'k.jpg' } };
  const kuyruk = { ogeler: [] };
  const secici = siradakiIcerikSecici(kuyruk, uretilen, pazar);
  planla(kuyruk, pazar, (p, g, z) => secici(p, g, z), { simdi: Date.parse('2026-12-27T09:00:00Z'), gunSayisi: 5 });
  assert.equal(kuyruk.ogeler.filter(o => o.platform === 'pinterest').length, 0);
  assert.ok(kuyruk.ogeler.some(o => o.platform === 'instagram'));
});

test('günlük sayı: 5 Ocak sonuna kadar 5, sonra 10', () => {
  const { pazar } = pazarYukle('wed2c-us-uk');
  const ay = pazar.yayin.platformlar.pinterest;
  assert.equal(gunlukSayi(ay, '2026-12-28'), 5);
  assert.equal(gunlukSayi(ay, '2027-01-06'), 10);
});

test('bağlantılar wolflano.com alan adına gider', async () => {
  const { sonEkliLink } = await import('../src/urunler.js');
  const { pazar } = pazarYukle('wed2c-us-uk');
  const l = sonEkliLink('https://wolflano.wed2c.com/goodsDetails?jobsProductId=1', pazar, 'pinterest', 'w1');
  assert.match(l, /^https:\/\/wolflano\.com\/goodsDetails\?jobsProductId=1&utm_source=pinterest/);
});
