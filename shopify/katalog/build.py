# Wholesale catalogue / Großhandelskatalog: Shopify sayfa gövdesi (betiksiz). Veri: index.html'deki KAT ile aynı kaynak (items.json, tedarikçi kodu olmadan).
import json, html, re, sys
e = html.escape
items = json.load(open(sys.argv[1] if len(sys.argv) > 1 else "katalog-veri.json"))
IMG = 'https://wolflano.com.tr/'
CATS = {'en': [['tisort','T-shirts'],['yikamali','Washed & special effects'],['uzunkol','Long sleeve'],['polo','Polo'],['atlet','Tank tops'],['sort','Shorts'],['kapusonlu','Hoodies'],['kadin','Women\'s fleece line'],['gomlek','Shirts & sets'],['pijama','Pyjama sets'],['ceket','Jackets'],['cocuk','Kids']],
        'de': [['tisort','T-Shirts'],['yikamali','Washed & Spezialeffekte'],['uzunkol','Langarm'],['polo','Polo'],['atlet','Tanktops'],['sort','Shorts'],['kapusonlu','Hoodies'],['kadin','Damen-Fleece-Linie'],['gomlek','Hemden & Sets'],['pijama','Pyjama-Sets'],['ceket','Jacken'],['cocuk','Kinder']]}
X = {'en': {'u':'Women & men','k':'Women','e':'Men','c':'Kids','moq':'MOQ 100 PCS','q':'Request a quote','size':'Sizes','gsm':'g/m²','pr':'printed pattern','ph':'Image coming soon',
            'eb':'Wholesale catalogue · for companies','t':'Clothing for your brand.','l':'Blank garments from tees to hoodies, pyjamas and kidswear, finished with your logo, labels and packaging. Minimum 100 pieces per order, colours and sizes can be mixed. Prices are quoted per order.',
            'cat':'Categories','all':'Everything','endT':'Not in the catalogue?','endL':'Other fabrics, weights, cuts and colours are produced on request. Tell us what you need and we will prepare a quote.','note':'Product photos show colour and cut examples; you approve with a colour card and a sample.','path':'/pages/for-business#teklif'},
     'de': {'u':'Damen & Herren','k':'Damen','e':'Herren','c':'Kinder','moq':'AB 100 STÜCK','q':'Angebot anfragen','size':'Größen','gsm':'g/m²','pr':'Musterdruck','ph':'Bild folgt',
            'eb':'Großhandelskatalog · für Unternehmen','t':'Kleidung für Ihre Marke.','l':'Rohlinge vom T-Shirt bis zum Hoodie, Pyjamas und Kindermode, veredelt mit Ihrem Logo, Etiketten und Verpackung. Mindestens 100 Stück pro Auftrag, Farben und Größen kombinierbar. Preise auf Anfrage je Auftrag.',
            'cat':'Kategorien','all':'Alle','endT':'Nicht im Katalog?','endL':'Andere Stoffe, Grammaturen, Schnitte und Farben fertigen wir auf Anfrage. Schreiben Sie uns, wir erstellen ein Angebot.','note':'Produktfotos zeigen Farb- und Schnittbeispiele; Sie geben mit Farbkarte und Muster frei.','path':'/de-de/pages/for-business#teklif'}}
FAB = {'en': {'pamuk':'cotton','polyester':'polyester','elastan':'elastane','Pijama kumaşı':'Pyjama fabric','Keten görünümlü dokuma':'Linen-look woven','Dört yöne esnek dokuma':'Four-way stretch woven','Pike':'Piqué','Örme':'Knit','İçi şardonlu örme':'Brushed-back knit','Polar, içi şardonlu':'Fleece, brushed inside'},
       'de': {'pamuk':'Baumwolle','polyester':'Polyester','elastan':'Elasthan','Pijama kumaşı':'Pyjamastoff','Keten görünümlü dokuma':'Gewebe in Leinenoptik','Dört yöne esnek dokuma':'Vierwege-Stretchgewebe','Pike':'Piqué','Örme':'Strick','İçi şardonlu örme':'Innen angerauter Strick','Polar, içi şardonlu':'Fleece, innen angeraut'}}
def fab(f, L):
    for a, b in sorted(FAB[L].items(), key=lambda x: -len(x[0])): f = f.replace(a, b)
    return re.sub(r'%(\d+) ', (r'\1% ' if L == 'en' else r'\1 % '), f)
CSS = """.wfk{--g:#30703f;--ink:#101a14;--mu:#56645c;--ln:#dde7e1;--mint:#ebf6f0;--k2:#b9e3c9;--kd:#0f1a14;color:var(--ink);font-size:16px;line-height:1.5;max-width:1180px;margin:0 auto;container-type:inline-size}
.wfk *{box-sizing:border-box}
.wfk .k-hero{border-radius:20px;overflow:hidden;background:var(--kd);color:#fff}
.wfk .k-hero img{display:block;width:100%;height:auto;aspect-ratio:12/5;object-fit:cover;object-position:center 18%;margin:0}
.wfk .k-hero div{padding:22px}.wfk .k-eb{color:var(--k2);font-size:13px;font-weight:700;margin:0 0 8px}
.wfk .k-t{font-size:clamp(32px,7cqi,54px);font-weight:600;line-height:1.05;margin:0;color:#fff;letter-spacing:0;text-transform:none}
.wfk .k-hero p.k-l{color:#d8e4dc;margin:12px 0 18px;max-width:640px}
.wfk .k-a{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 20px;border-radius:999px;background:var(--g);color:#fff!important;border:1.5px solid #000;font-weight:700;text-decoration:none;font-size:15px}
.wfk .k-nav{display:flex;flex-wrap:wrap;gap:8px;margin:22px 0 8px}
.wfk .k-nav a{border:1px solid var(--ln);border-radius:999px;padding:8px 14px;text-decoration:none;color:var(--ink);font-weight:600;font-size:14px;background:#fff}
.wfk .k-nav a small{color:var(--mu);margin-left:6px}
.wfk h2.k-h{font-size:clamp(24px,5cqi,34px);font-weight:600;margin:30px 0 12px;letter-spacing:0;text-transform:none;scroll-margin-top:90px}
.wfk .k-gr{display:grid;gap:12px;grid-template-columns:repeat(2,minmax(0,1fr))}
@container (min-width:700px){.wfk .k-gr{grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}.wfk .k-hero div{padding:30px}}
.wfk .k-c{background:#fff;border:1px solid var(--ln);border-radius:16px;overflow:hidden;display:flex;flex-direction:column}
.wfk .k-im{position:relative;aspect-ratio:4/5;background:#eef1ef}.wfk .k-im img{width:100%;height:100%;object-fit:cover;display:block;margin:0}
.wfk .k-ph{position:absolute;inset:0;display:grid;place-items:center;text-align:center;padding:14px;background:linear-gradient(160deg,#16231b,#2d3f33);color:#d8e4dc;font-size:13px;font-weight:600}
.wfk .k-moq{position:absolute;left:10px;top:10px;background:rgba(15,26,20,.88);color:#fff;font-size:11px;font-weight:800;letter-spacing:.04em;padding:5px 10px;border-radius:999px}
.wfk .k-b{padding:12px 12px 14px;display:flex;flex-direction:column;gap:4px;flex:1}
.wfk .k-b small{font-size:12px;font-weight:700;color:var(--mu)}.wfk .k-b b{font-size:15px;line-height:1.25}.wfk .k-b span{color:var(--mu);font-size:13px}
.wfk .k-b a{margin-top:auto;padding-top:8px;font-weight:800;color:var(--g);text-decoration:none;font-size:14px}
.wfk .k-end{margin-top:30px;background:var(--kd);color:#fff;border-radius:20px;padding:24px}.wfk .k-end p{color:#cfdcd4;margin:6px 0 14px}
.wfk .k-note{color:var(--mu);font-size:14px;margin:20px 0 0}"""
def page(L):
    x = X[L]; cats = [c for c in CATS[L] if any(i['c'] == c[0] for i in items)]
    h = [f'<style>{CSS}</style><div class="wfk">']
    h.append(f'<section class="k-hero"><img src="{IMG}img/katalog/katalog-hero.webp" width="1920" height="800" alt=""><div><p class="k-eb">{e(x["eb"])}</p><h2 class="k-t">{e(x["t"])}</h2><p class="k-l">{e(x["l"])}</p><a class="k-a" href="{x["path"]}">{e(x["q"])}</a></div></section>')
    h.append('<nav class="k-nav">' + ''.join(f'<a href="#k-{c[0]}">{i+1}. {e(c[1])}<small>{sum(1 for it in items if it["c"]==c[0])}</small></a>' for i, c in enumerate(cats)) + '</nav>')
    for c in cats:
        h.append(f'<h2 class="k-h" id="k-{c[0]}">{e(c[1])}</h2><div class="k-gr">')
        for it in [i for i in items if i['c'] == c[0]]:
            nm = it[L]
            im = f'<img src="{IMG}{it["i"]}" width="640" height="800" alt="{e(nm)}" loading="lazy">' if it['i'] else f'<div class="k-ph">{e(x["ph"])}</div>'
            sp = ' · '.join(p for p in [f'{it["g"]} {x["gsm"]}' if it['g'] else '', fab(it['f'], L), f'{x["size"]} {it["s"]}'] if p)
            tag = it['k'] + ' · ' + x[it['x']] + (' · ' + x['pr'] if it.get('d') else '')
            h.append(f'<div class="k-c"><div class="k-im">{im}<span class="k-moq">{x["moq"]}</span></div><div class="k-b"><small>{e(tag)}</small><b>{e(nm)}</b><span>{e(sp)}</span><a href="{x["path"]}">{e(x["q"])} →</a></div></div>')
        h.append('</div>')
    h.append(f'<div class="k-end"><b style="font-size:20px">{e(x["endT"])}</b><p>{e(x["endL"])}</p><a class="k-a" href="{x["path"]}">{e(x["q"])}</a></div><p class="k-note">{e(x["note"])}</p></div>')
    return ''.join(h)
for L in ('en', 'de'): open(f'body_{L}.html', 'w').write(page(L))
print('ok')
