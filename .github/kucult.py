"""Yavaş açılan büyük ürün görselleri için küçük (webp) kopya üretir.
Canlı katalogdaki img/... görsellerinden zemin/index.json'da olmayanları indirir, en uzun kenarı 1200 px,
webp kalite 80 yapar, kucuk/ klasörüne koyar ve kucuk/index.json'a (eski yol → yeni yol) yazar.
Site bu eşleşmeyi görünce görseli buradan, çok daha küçük boyutla yükler. Baskı dosyalarına dokunulmaz.
Yerelde de CI'da da çalışır: python3 .github/kucult.py"""
import json, os, re, sys, io, urllib.request
from concurrent.futures import ThreadPoolExecutor
from PIL import Image

API = 'https://api.wolflano.com.tr'
KEY = 'sb_publishable_PP5xFd7ga61xaDOCHeET_Q_zfMaE_4G'
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIR = os.path.join(KOK, 'kucuk'); os.makedirs(DIR, exist_ok=True)
IDX = os.path.join(DIR, 'index.json')

def get(u, h=None):
    r = urllib.request.Request(u, headers=h or {})
    with urllib.request.urlopen(r, timeout=120) as f: return f.read()

data = json.loads(get(API + '/rest/v1/site_content?select=data&id=eq.main', {'apikey': KEY}))[0]['data']
s = json.dumps(data, ensure_ascii=False)
yollar = sorted(set(re.findall(r'"(img/[A-Za-z0-9._\-/]+\.(?:jpg|jpeg|png))"', s)))
zem = json.load(open(os.path.join(KOK, 'zemin', 'index.json')))
idx = json.load(open(IDX)) if os.path.exists(IDX) else {}
is_ = [y for y in yollar if y not in zem and y not in idx]
print('katalog', len(yollar), 'yapılacak', len(is_))

def yap(y):
    try:
        b = get(API + '/storage/v1/object/public/site/' + y)
        if len(b) < 90_000: return None  # zaten küçük
        im = Image.open(io.BytesIO(b)); im.load()
        alfa = im.mode in ('RGBA', 'LA') or (im.mode == 'P' and 'transparency' in im.info)
        im = im.convert('RGBA' if alfa else 'RGB')
        im.thumbnail((1200, 1200), Image.LANCZOS)
        ad = re.sub(r'\.(jpe?g|png)$', '.webp', os.path.basename(y))
        out = io.BytesIO(); im.save(out, 'WEBP', quality=80, method=5)
        if out.tell() >= len(b) * 0.8: return None  # kazanç yoksa geç
        open(os.path.join(DIR, ad), 'wb').write(out.getvalue())
        return (y, 'kucuk/' + ad, len(b), out.tell())
    except Exception as e:
        print('hata', y, str(e)[:80]); return None

eski = yeni = 0
with ThreadPoolExecutor(8) as ex:
    for r in ex.map(yap, is_):
        if r: idx[r[0]] = r[1]; eski += r[2]; yeni += r[3]
json.dump(idx, open(IDX, 'w'), ensure_ascii=False, separators=(',', ':'), sort_keys=True)
print('eklendi', len([1 for _ in idx]), 'MB', round(eski / 1e6, 1), '->', round(yeni / 1e6, 1))
