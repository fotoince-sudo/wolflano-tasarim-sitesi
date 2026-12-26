# Eski Pinterest çalışmasındaki (pincopy.py + data.txt) 100 WED2C ürününü ürün listesine çevirir.
# Kullanım: python3 araclar/pinterest-listesinden-urun.py <pincopy.py klasörü> veri/wed2c-urunler.json
import importlib.util, json, sys, os
src, out = sys.argv[1], sys.argv[2]
spec = importlib.util.spec_from_file_location('pincopy', os.path.join(src, 'pincopy.py'))
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
KAT = {'silver': 'gumus-taki', 'decor': 'ev-isik-dekor', 'crystal': 'dogal-tas', 'leather': 'deri-bakim', 'pet': 'evcil-hayvan'}
urunler = []
for line in open(os.path.join(src, 'data.txt')):
    i, pid, rid, img = line.strip().split('|'); i = int(i)
    img = img.replace('~', 'https://cf.cjdropshipping.com/', 1) if img.startswith('~') else img.replace('^', 'https://oss-cf.cjdropshipping.com/', 1)
    b, t, p, k = m.COPY[i]
    urunler.append({
        'id': f'w{i}',
        'baslik': t,
        'ifade': p,
        'kategori': KAT[b],
        'gorseller': [img],
        'link': f'https://wolflano.wed2c.com/goodsDetails?jobsProductId={pid}&recommendProductId={rid}&hyId=kibt-fe-cj',
        'anahtar_kelimeler': [x.strip() for x in k.split(',')],
        'fiyat': None,
        'aktif': True,
    })
json.dump({'magaza': 'wed2c', 'guncelleme': '2026-12-26', 'urunler': urunler}, open(out, 'w'), ensure_ascii=False, indent=1)
print(len(urunler))
