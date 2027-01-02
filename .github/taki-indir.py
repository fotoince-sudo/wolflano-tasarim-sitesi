# wolflano.com takı mağazası: NH ürün görsellerini indirip jewelry/img/ altına webp olarak koyar (jewelry/indir.json).
import json, os, io, urllib.request
from PIL import Image
d = json.load(open('jewelry/indir.json'))
os.makedirs('jewelry/img', exist_ok=True)
for spu, urls in d.items():
    for n, u in enumerate(urls, 1):
        out = 'jewelry/img/%s-%d.webp' % (spu, n)
        if os.path.exists(out): continue
        try:
            req = urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0'})
            b = urllib.request.urlopen(req, timeout=60).read()
            im = Image.open(io.BytesIO(b)).convert('RGB')
            im.thumbnail((1000, 1000))
            im.save(out, 'WEBP', quality=84, method=6)
            print('ok', out, im.size)
        except Exception as e:
            print('HATA', spu, n, e)
