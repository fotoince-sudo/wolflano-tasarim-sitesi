import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { reklamYazisiBul } from '../src/gorsel.js';

test('reklam bandı yazısı yakalanır, fotoğraf gürültüsü yakalanmaz', () => {
  assert.deepEqual(reklamYazisiBul('Smart Cat Toys + Be Ss — aa'), ['Smart Cat Toys']);
  assert.deepEqual(reklamYazisiBul('elf-Cleaning Hair Brush ‘<'), ['Hair Brush']);
  assert.deepEqual(reklamYazisiBul('Rotation Moon Table Lamp\n3 Colors / 16Colors with Remote'), ['Rotation Moon Table Lamp']);
  assert.deepEqual(reklamYazisiBul('Wee. Mn. as mm x i we Sates mee Vig ih Ph ys'), []);
  assert.deepEqual(reklamYazisiBul('sss fe a 4S Ai Sig oy a see es Ea?'), []);
  if (fs.existsSync('/usr/share/dict/words')) assert.deepEqual(reklamYazisiBul('Lathe Mek'), []);
});
