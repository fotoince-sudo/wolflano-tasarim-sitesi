"""Ürün kartları için küçük görsel (kart/) üretir.
Kartlar telefonda ~180 px genişlikte görünür; 1200 px'lik görsel indirmeye gerek yok.
Her ürünün ilk görseli için, sitenin gerçekte gösterdiği dosyadan (zemin/ > kucuk/ > canlı depo)
en uzun kenarı 560 px, webp kalite 78 bir kopya yapar ve kart/index.json'a (eski yol -> kart yolu) yazar.
Ürün detay sayfası büyük görseli kullanmaya devam eder. Yerelde de CI'da da çalışır: python3 .github/kart.py"""
import json, os, re, io, urllib.request
from concurrent.futures import ThreadPoolExecutor
from PIL import Image

API = 'https://api.wolflano.com.tr'
KEY = 'sb_publishable_PP5xFd7ga61xaDOCHeET_Q_zfMaE_4G'
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIR = os.path.join(KOK, 'kart'); os.makedirs(DIR, exist_ok=True)
IDX = os.path.join(DIR, 'index.json')
BOY = 560

def get(u, h=None):
    r = urllib.request.Request(u, headers=h or {})
    with urllib.request.urlopen(r, timeout=120) as f: return f.read()

def oku(p):
    try: return json.load(open(os.path.join(KOK, p)))
    except Exception: return {}

data = json.loads(get(API + '/rest/v1/site_content?select=data&id=eq.main', {'apikey': KEY}))[0]['data']
zem, kuc = oku('zemin/index.json'), oku('kucuk/index.json')
idx = oku('kart/index.json')
ilk = sorted({(p.get('imgs') or [None])[0] for p in data.get('products', []) if (p.get('imgs') or [None])[0]})
ilk = [y for y in ilk if re.match(r'^img/[A-Za-z0-9._\-/]+\.(jpe?g|png|webp)$', y)]
is_ = [y for y in ilk if y not in idx or not os.path.exists(os.path.join(KOK, idx[y]))]
print('kart görseli', len(ilk), 'yapılacak', len(is_))

def kaynak(y):
    for m in (zem, kuc):
        v = m.get(y)
        if v and os.path.exists(os.path.join(KOK, v)): return open(os.path.join(KOK, v), 'rb').read()
    return get(API + '/storage/v1/object/public/site/' + y)

def yap(y):
    try:
        b = kaynak(y)
        im = Image.open(io.BytesIO(b)); im.load()
        alfa = im.mode in ('RGBA', 'LA') or (im.mode == 'P' and 'transparency' in im.info)
        im = im.convert('RGBA' if alfa else 'RGB')
        im.thumbnail((BOY, BOY), Image.LANCZOS)
        ad = re.sub(r'\.(jpe?g|png|webp)$', '.webp', os.path.basename(y))
        out = io.BytesIO(); im.save(out, 'WEBP', quality=78, method=6)
        if out.tell() >= len(b) * 0.85: return None  # kazanç yoksa geç
        open(os.path.join(DIR, ad), 'wb').write(out.getvalue())
        return (y, 'kart/' + ad, len(b), out.tell())
    except Exception as e:
        print('hata', y, str(e)[:80]); return None

eski = yeni = 0
with ThreadPoolExecutor(8) as ex:
    for r in ex.map(yap, is_):
        if r: idx[r[0]] = r[1]; eski += r[2]; yeni += r[3]
json.dump(idx, open(IDX, 'w'), ensure_ascii=False, separators=(',', ':'), sort_keys=True)
print('toplam', len(idx), 'yeni MB', round(eski / 1e6, 1), '->', round(yeni / 1e6, 1))
