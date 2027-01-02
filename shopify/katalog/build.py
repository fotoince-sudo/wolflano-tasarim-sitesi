# Wholesale catalogue / Großhandelskatalog: Shopify sayfa gövdesi (betiksiz). Veri: index.html'deki KAT ile aynı kaynak (items.json, tedarikçi kodu olmadan).
import json, html, re, sys, urllib.parse
e = html.escape
items = json.load(open(sys.argv[1] if len(sys.argv) > 1 else "katalog-veri.json"))
IMG = 'https://wolflano.com.tr/'
CATS = {'en': [['tisort','T-shirts'],['yikamali','Washed & special effects'],['uzunkol','Long sleeve'],['polo','Polo'],['atlet','Tank tops'],['sort','Shorts'],['kapusonlu','Hoodies'],['kadin','Women\'s fleece line'],['gomlek','Shirts & sets'],['pijama','Pyjama sets'],['ceket','Jackets'],['cocuk','Kids']],
        'de': [['tisort','T-Shirts'],['yikamali','Washed & Spezialeffekte'],['uzunkol','Langarm'],['polo','Polo'],['atlet','Tanktops'],['sort','Shorts'],['kapusonlu','Hoodies'],['kadin','Damen-Fleece-Linie'],['gomlek','Hemden & Sets'],['pijama','Pyjama-Sets'],['ceket','Jacken'],['cocuk','Kinder']]}
X = {'en': {'u':'Women & men','k':'Women','e':'Men','c':'Kids','moq':'Min. 100 pcs','q':'Request a wholesale quote','size':'Sizes','gsm':'g/m²','pr':'printed pattern','ph':'Image coming soon',
            'eb':'Wholesale Collection · women, men & kids','t':'Simple, heavy, well cut.','l':'Heavyweight cotton from tees to hoodies, pyjamas and kidswear. For your company, the same garments are made with your logo, labels and packaging from 100 pieces; colours and sizes can be mixed, prices are quoted per order.',
            'cat':'Categories','all':'Everything','endT':'Not in the catalogue?','endL':'Other fabrics, weights, cuts and colours are produced on request. Tell us what you need and we will prepare a quote.','note':'Product photos show colour and cut examples; you approve with a colour card and a sample.','path':'/pages/for-business#teklif'},
     'de': {'u':'Damen & Herren','k':'Damen','e':'Herren','c':'Kinder','moq':'Ab 100 Stück','q':'Großhandelsangebot anfragen','size':'Größen','gsm':'g/m²','pr':'Musterdruck','ph':'Bild folgt',
            'eb':'Großhandel-Kollektion · Damen, Herren & Kinder','t':'Schlicht, schwer, gut geschnitten.','l':'Schwere Baumwolle vom T-Shirt bis zum Hoodie, Pyjamas und Kindermode. Für Ihr Unternehmen fertigen wir dieselben Teile mit Ihrem Logo, Etiketten und Verpackung ab 100 Stück; Farben und Größen kombinierbar, Preise auf Anfrage je Auftrag.',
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

D = json.load(open('detay-veri.json'))
DX = {'en': {'det':'Product details','back':'Back to wholesale collection','colN':'Wholesale Collection','colors':'colours','clr':'Colour options','ang':'Angles & details','qs':'Quick tech specs','fab':'Fabric & material','gsmL':'Fabric weight','cus':'Customisation','cusV':'3D embroidery, printing & labels','tp':'Tech pack ready','b1':'MOQ 100 pcs (mixed colours & sizes)','b2':'In stock & ready','rq':'Request quote & tech pack','tq':'Quantity','tpr':'Unit price','pcs':'pcs','up':'and more','tn':'Prices are quoted per order, based on quantity, colours, print and labels.','wh':'Wholesale · from 100 pcs','whT':'Mixed colours and sizes, in stock and ready. With your logo and labels.',
  'pd':'Product details','ts':'Technical specifications','fp':'Fabric performance','sc':'Size chart','cm':'Measurements in centimetres (cm).','kidN':'Manual measurement tolerance: 1–3 cm.','prN':'Garment measurements in cm; tolerance ±2 cm.','scR':'The size chart is sent with your quote.',
  'code':'Item no.','sz':'Size range','gen':'Gender','fit':'Fit','g':{'a':'Unisex','c':'Kids & youth','k':'Women'},'Sizes':'Size',
  'L':{'Length':'Length','1/2Chest':'1/2 chest','Chest':'Chest','1/2Waist':'1/2 waist','1/2Bust':'1/2 bust','Shoulder':'Shoulder','Sleeve':'Sleeve','1/2Hip':'1/2 hip','Hem':'Hem','Height (cm)':'Height (cm)','Weight (kg)':'Weight (kg)'},
  'f':{'w':'Fabric weight: {}','m':'Material composition: {}','s':'Silhouette: {}','size6':'Extensive size run from S up to 6XL','pre':'Preshrunk fabric with minimal shrinkage (<3%)','rib':'Reinforced collar ribbing and shoulder-to-shoulder neck taping','col':'Reinforced collar and shoulder seam taping','hd':'High-density smooth surface optimised for DTG, screen printing & embroidery','lab':'Custom neck label & hangtag rebranding supported',
       'k1':'Safety compliant with soft neck tape and pre-shrunk wash treatment','k2':'Reinforced double-needle seams for active play','k3':'Custom woven neck label, care tags & packaging supported','set':'Matching set recommendation: {}','nc':'{} colourway options in the catalogue','wl':'Custom woven neck label, hangtag & private label packaging supported','pr':'Custom pattern, ground colour and piping colour available','moq':'MOQ: 100 pcs per style (mix colours & sizes)'},
  'd':{'a':'{k} is a tech pack ready model. Made from premium {g} {f}{s}. Reinforced double-needle stitching, pre-shrunk wash treatment and a high-density fabric structure make it ideal for screen printing, DTG, puff printing and embroidery. Available in sizes {sz}, from 100 pcs.',
       'n':'{k}: {g} {f}, sizes {sz}. From 100 pcs, colours and sizes can be mixed.',
       'k':'{k} is a tech pack ready kids model, made from premium {g} {f} for children and youth. Reinforced stitching, skin-friendly fabric and lasting durability. Fully customisable with screen printing, DTG and embroidery. Sizes {sz}, from 100 pcs.',
       'w':'{k} is a tech pack ready model from the 2026 autumn/winter collection, made from {g} {f} with a {sl}. {set}Reinforced double-needle construction, ready for screen printing, DTG, puff print and 3D embroidery. Sizes {sz}, from 100 pcs.',
       'p':'The artwork shown is for reference only. Custom pattern, ground colour and piping colour are available. {f}, sizes {sz}, from 100 pcs.','set':'Pairs with {}. '}},
 'de': {'det':'Produktdetails','back':'Zurück zur Großhandel-Kollektion','colN':'Großhandel-Kollektion','colors':'Farben','clr':'Farboptionen','ang':'Ansichten & Details','qs':'Technische Kurzinfo','fab':'Stoff & Material','gsmL':'Grammatur','cus':'Veredelung','cusV':'3D-Stickerei, Druck & Etiketten','tp':'Tech Pack verfügbar','b1':'Ab 100 Stück (Farben & Größen gemischt)','b2':'Auf Lager & versandbereit','rq':'Angebot & Tech Pack anfragen','tq':'Menge','tpr':'Stückpreis','pcs':'Stück','up':'und mehr','tn':'Den Preis erhalten Sie mit dem Angebot, abhängig von Menge, Farben, Druck und Etiketten.','wh':'Großhandel · ab 100 Stück','whT':'Farben und Größen gemischt, auf Lager. Mit Ihrem Logo und Etiketten.',
  'pd':'Produktdetails','ts':'Technische Daten','fp':'Stoffeigenschaften','sc':'Größentabelle','cm':'Maße in Zentimetern (cm).','kidN':'Messtoleranz von Hand: 1–3 cm.','prN':'Maße am Kleidungsstück in cm; Toleranz ±2 cm.','scR':'Die Größentabelle erhalten Sie mit dem Angebot.',
  'code':'Artikelnr.','sz':'Größen','gen':'Geschlecht','fit':'Passform','g':{'a':'Unisex','c':'Kinder & Jugendliche','k':'Damen'},'Sizes':'Größe',
  'L':{'Length':'Länge','1/2Chest':'1/2 Brust','Chest':'Brust','1/2Waist':'1/2 Bund','1/2Bust':'1/2 Brust','Shoulder':'Schulter','Sleeve':'Ärmel','1/2Hip':'1/2 Hüfte','Hem':'Saum','Height (cm)':'Körpergröße (cm)','Weight (kg)':'Gewicht (kg)'},
  'f':{'w':'Grammatur: {}','m':'Material: {}','s':'Passform: {}','size6':'Großer Größenlauf von S bis 6XL','pre':'Vorgeschrumpfter Stoff, minimales Einlaufen (<3 %)','rib':'Verstärkter Rippkragen und Nackenband von Schulter zu Schulter','col':'Verstärkte Kragen- und Schulternähte','hd':'Dichte, glatte Oberfläche für DTG, Siebdruck & Stickerei','lab':'Eigenes Nackenetikett & Hangtag möglich',
       'k1':'Sicher dank weichem Nackenband und Vorwäsche','k2':'Verstärkte Doppelnähte für aktives Spielen','k3':'Eigenes gewebtes Etikett, Pflegeetikett & Verpackung möglich','set':'Passendes Set: {}','nc':'{} Farben im Katalog','wl':'Eigenes gewebtes Etikett, Hangtag & Private-Label-Verpackung möglich','pr':'Muster, Grundfarbe und Paspelfarbe frei wählbar','moq':'Mindestmenge: 100 Stück pro Modell (Farben & Größen gemischt)'},
  'd':{'a':'{k} ist ein Modell mit fertigem Tech Pack. Aus hochwertigem {f} mit {g}{s}. Verstärkte Doppelnähte, Vorwäsche und eine dichte Stoffstruktur machen es ideal für Siebdruck, DTG, Puff-Druck und Stickerei. Größen {sz}, ab 100 Stück.',
       'n':'{k}: {g}, {f}, Größen {sz}. Ab 100 Stück, Farben und Größen kombinierbar.',
       'k':'{k} ist ein Kindermodell mit fertigem Tech Pack, aus hochwertigem {f} mit {g} für Kinder und Jugendliche. Verstärkte Nähte, hautfreundlicher Stoff und lange Haltbarkeit. Vollständig veredelbar mit Siebdruck, DTG und Stickerei. Größen {sz}, ab 100 Stück.',
       'w':'{k} stammt aus der Herbst/Winter-Kollektion 2026 und hat ein fertiges Tech Pack: {f} mit {g}, {sl}. {set}Verstärkte Doppelnähte, bereit für Siebdruck, DTG, Puff-Druck und 3D-Stickerei. Größen {sz}, ab 100 Stück.',
       'p':'Das gezeigte Motiv ist ein Beispiel. Muster, Grundfarbe und Paspelfarbe werden nach Ihren Wünschen gefertigt. {f}, Größen {sz}, ab 100 Stück.','set':'Passt zu {}. '}}}
DCSS = """.wfkd .kd-kd{grid-template-columns:1fr!important}.wfkd .kd-kt{width:100%;border-collapse:collapse;margin:10px 0 6px;font-size:14px}.wfkd .kd-kt th{text-align:left;font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:var(--mu);padding:6px 8px;border-bottom:1px solid var(--ln)}.wfkd .kd-kt td{padding:8px;border-bottom:1px solid #eef2ef}.wfkd .kd-kt td+td{width:45%}
.wfkd{--g:#30703f;--ink:#101a14;--mu:#56645c;--ln:#dde7e1;--mint:#ebf6f0}
.wfkd .kd{display:none}.wfkd .kd:target{display:block;position:fixed;inset:0;z-index:2147483000;overflow:auto;background:#f6f8f7;color:var(--ink);font-size:16px;line-height:1.5;-webkit-overflow-scrolling:touch}
.wfkd .kd *{box-sizing:border-box}.wfkd .kd-w{max-width:1120px;margin:0 auto;padding:16px 16px 48px}
.wfkd .kd-bc{display:flex;justify-content:space-between;align-items:center;gap:10px;font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--mu);margin-bottom:14px}.wfkd .kd-bc a{color:var(--g);text-decoration:none}
.wfkd .kd-x{border:1px solid var(--ln);background:#fff;border-radius:999px;padding:8px 14px;color:var(--ink)!important;text-transform:none;letter-spacing:0;font-size:14px}
.wfkd .kd-top{display:grid;gap:20px}.wfkd .kd-top>*{min-width:0}
.wfkd .kd-main{aspect-ratio:4/5;background:#eef1ef;border-radius:18px;overflow:hidden}.wfkd .kd-main img{width:100%;height:100%;object-fit:cover;display:block;margin:0}
.wfkd .kd-ph{height:100%;display:grid;place-items:center;background:linear-gradient(160deg,#16231b,#2d3f33);color:#d8e4dc;font-weight:600}
.wfkd .kd-col{margin-top:12px;background:#fff;border:1px solid var(--ln);border-radius:14px;padding:12px 14px}.wfkd .kd-col b{font-size:14px}
.wfkd .kd-dots{display:flex;flex-wrap:wrap;gap:7px;margin:10px 0 8px}.wfkd .kd-dots i{width:22px;height:22px;border-radius:50%;border:1px solid rgba(0,0,0,.18);display:inline-block}
.wfkd .kd-cn{font-size:13px;color:var(--mu);margin:0}
.wfkd .kd-br{font-size:13px;letter-spacing:.32em;color:var(--g);font-weight:700;margin:0 0 6px}
.wfkd h2.kd-t{font-size:clamp(28px,4.4vw,44px);line-height:1.08;margin:0;letter-spacing:0;text-transform:none}
.wfkd .kd-code{font-weight:800;font-size:14px;color:var(--mu);margin:8px 0 0}.wfkd .kd-tag{margin:8px 0 0}
.wfkd .kd-bd{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0}.wfkd .kd-bd span{background:var(--mint);color:var(--g);font-size:12px;font-weight:800;padding:6px 12px;border-radius:999px}
.wfkd .kd-a{display:inline-flex;align-items:center;min-height:44px;padding:0 20px;border-radius:999px;background:var(--g);color:#fff!important;border:1.5px solid #000;font-weight:700;text-decoration:none;font-size:15px}
.wfkd .kd-yol{display:grid;gap:10px;margin:16px 0 4px}@media(min-width:560px){.wfkd .kd-yol{grid-template-columns:1fr 1fr}}.wfkd .kd-yol>div{background:#fff;border:1px solid var(--ln);border-radius:14px;padding:14px;display:flex;flex-direction:column;gap:6px}.wfkd .kd-yol span{color:var(--mu);font-size:13px;flex:1}.wfkd .kd-yol .kd-a{justify-content:center;margin-top:6px}
.wfkd .kd-sub{font-size:12px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--mu);margin:20px 0 8px}
.wfkd .kd-th{display:flex;gap:8px;overflow-x:auto}.wfkd .kd-th img{width:96px;height:96px;object-fit:cover;border-radius:10px;border:1px solid var(--ln);flex:none;margin:0}
.wfkd .kd-qs{border:1px solid var(--ln);border-radius:14px;background:#fff;overflow:hidden}.wfkd .kd-qs div{display:grid;grid-template-columns:140px 1fr;gap:10px;padding:10px 14px;border-top:1px solid var(--ln);font-size:14px}.wfkd .kd-qs div:first-child{border-top:0}.wfkd .kd-qs span{color:var(--mu)}
.wfkd .kd-tp{display:inline-block;margin-top:10px;border:1px solid var(--g);color:var(--g);font-size:12px;font-weight:800;padding:5px 12px;border-radius:999px}
.wfkd .kd-sec{display:grid;gap:16px;margin-top:24px}.wfkd .kd-sec>section{min-width:0;background:#fff;border:1px solid var(--ln);border-radius:18px;padding:18px}
.wfkd .kd-sec h3{font-size:24px;margin:0 0 10px;letter-spacing:0;text-transform:none}.wfkd .kd-sec p{margin:0}
.wfkd table{border-collapse:collapse;font-size:14px;width:100%;margin:0}.wfkd .kd-ts th{text-align:left;color:var(--mu);font-weight:600;padding:8px 0;border-top:1px solid var(--ln);width:42%}.wfkd .kd-ts td{padding:8px 0;font-weight:700;border-top:1px solid var(--ln)}
.wfkd .kd-ft{margin:0;padding-left:18px}.wfkd .kd-n{color:var(--mu);font-size:13px;margin:0 0 10px!important}
.wfkd .kd-tw{overflow-x:auto}.wfkd .kd-sz{width:auto;min-width:100%}.wfkd .kd-sz th,.wfkd .kd-sz td{border:1px solid var(--ln);padding:7px 9px;text-align:center;white-space:nowrap}.wfkd .kd-sz thead th{background:#0f1a14;color:#fff}.wfkd .kd-sz tbody th{text-align:left;background:#f4f6f5}
.wfkd .kd-si{width:100%;height:auto;display:block;border:1px solid var(--ln);border-radius:10px;margin:10px 0 0}
@media(min-width:900px){.wfkd .kd-top{grid-template-columns:1fr 1fr;gap:40px}.wfkd .kd-sec{grid-template-columns:1fr 1fr;gap:24px}.wfkd .kd-w{padding:24px 24px 56px}}"""
def tc(s):
    return ' '.join(w[:1].upper()+w[1:] if w not in ('&','and') else w for w in s.split(' '))
def wname(it, L):
    return 'Wolflano ' + (f'{it["g"]} g ' if it['g'] else '') + (tc(it[L]) if L=='en' else it[L])
def tiers(it, L):
    y = DX[L]; sep = ',' if L == 'en' else '.'
    rows = [('100 – 499',), ('500', 1)] if it.get('x') == 'c' else [('100 – 199',), ('200 – 499',), ('500 – 1' + sep + '999',), ('2' + sep + '000 – 4' + sep + '999',), ('5' + sep + '000', 1)]
    return ''.join(f'<tr><td>{r[0]} {y["pcs"]}' + (f' {y["up"]}' if len(r) > 1 else '') + '</td><td></td></tr>' for r in rows)
def detail(it, L, cat):
    x = X[L]; y = DX[L]; d = D[it['k']]; nm = wname(it, L); k = it['k']
    f = d.get('f_'+L) or fab(it['f'], L); sl = d.get('sil_'+L) or ''; g = d['g']; sz = d['sz']; gr = d['grp']
    gs = f'{g} {x["gsm"]}' if g else ''
    ims = [it['i']] + d['gl'] if it['i'] else d['gl']
    main = f'<img src="{IMG}{ims[0]}" width="640" height="800" alt="{e(nm)}" loading="lazy">' if ims else f'<div class="kd-ph">{e(x["ph"])}</div>'
    cols = d['col']
    colH = (f'<div class="kd-col"><b>{len(cols)} {y["colors"]}</b><div class="kd-dots">' + ''.join(f'<i title="{i+1:02d} {e(c[1])}" style="background:{c[2]}"></i>' for i, c in enumerate(cols)) + '</div><p class="kd-cn">' + e(', '.join(f'{i+1:02d} {c[1]}' for i, c in enumerate(cols))) + '</p></div>') if cols else ''
    tag = ' '.join(p for p in ['Premium', gs, f] if p) + (f' | {sl}' if sl else '')
    setK = next((q[4:] for q in d['ex'] if q.startswith('set:')), None)
    DD = y['d']
    if gr == 'p': desc = DD['p'].format(f=f, sz=sz)
    elif gr == 'k': desc = DD['k'].format(k=k, g=gs, f=f, sz=sz)
    elif gr == 'w': desc = DD['w'].format(k=k, g=gs, f=f, sl=sl.lower() if L=='en' else sl, set=DD['set'].format(setK) if setK else '', sz=sz)
    elif d['site']: desc = DD['a'].format(k=k, g=gs, f=f, s=(', '+sl.lower() if L=='en' else ', '+sl) if sl else '', sz=sz)
    else: desc = DD['n'].format(k=k, g=gs, f=f, sz=sz)
    F = y['f']; ft = ([F['w'].format(gs)] if g else []) + [F['m'].format(f)] + ([F['s'].format(sl)] if sl else [])
    if gr == 'a' and d['site']:
        if 'size6' in d['ex']: ft.append(F['size6'])
        ft.append(F['pre'])
        if 'rib' in d['ex']: ft.append(F['rib'])
        elif it['c'] != 'sort': ft.append(F['col'])
        ft.append(F['hd'])
        if 'rib' not in d['ex']: ft.append(F['lab'])
    elif gr == 'k': ft += [F['k1'], F['k2'], F['k3']]
    elif gr == 'w':
        if setK: ft.append(F['set'].format(setK))
        ft += [F['nc'].format(d.get('ncol') or len(cols)), F['wl']]
    elif gr == 'p': ft.append(F['pr'])
    ft.append(F['moq'])
    gen = y['g']['c' if it['x']=='c' else 'k' if it['x']=='k' else 'a']
    ts = [(y['code'], k), (y['gsmL'], gs), (y['fab'], f), (y['sz'], sz), (y['gen'], gen), (y['fit'], sl)]
    ch = d['ch']
    if ch: chH = f'<div class="kd-tw"><table class="kd-sz"><thead><tr><th>{y["Sizes"]}</th>' + ''.join(f'<th>{e(h)}</th>' for h in ch['h']) + '</tr></thead><tbody>' + ''.join('<tr><th>' + e(y['L'].get(r[0], r[0])) + '</th>' + ''.join(f'<td>{e(v)}</td>' for v in r[1:]) + '</tr>' for r in ch['r']) + '</tbody></table></div>'
    elif d['szimg']: chH = ''.join(f'<img class="kd-si" src="{IMG}{u}" alt="{e(nm)}" loading="lazy">' for u in d['szimg'])
    else: chH = f'<p>{y["scR"]}</p>'
    note = y['cm'] + (' ' + y['kidN'] if gr == 'k' else ' ' + y['prN'] if gr == 'p' else '')
    th = (f'<div class="kd-sub">{y["ang"]}</div><div class="kd-th">' + ''.join(f'<img src="{IMG}{u}" alt="{e(nm)}" loading="lazy">' for u in ims) + '</div>') if len(ims) > 1 else ''
    qs = f'<div class="kd-sub">{y["qs"]}</div><div class="kd-qs"><div><span>{y["fab"]}</span><b>{e(f)}</b></div>' + (f'<div><span>{y["gsmL"]}</span><b>{gs}</b></div>' if g else '') + f'<div><span>{y["cus"]}</span><b>{y["cusV"]}</b></div></div><span class="kd-tp">{y["tp"]}</span>'
    return (f'<section class="kd" id="d-{k}"><div class="kd-w"><div class="kd-bc"><span><a href="#k-{cat}">{y["colN"]}</a> / {e(nm)}</span><a class="kd-x" href="#k-{cat}">✕ {y["back"]}</a></div>'
            f'<div class="kd-top"><div>{f"<div class=kd-main>{main}</div>"}{colH}</div><div><p class="kd-br">WOLFLANO</p><h2 class="kd-t">{e(nm)}</h2><p class="kd-code">#{k}</p><p class="kd-tag">{e(tag)}</p>'
            f'<div class="kd-yol kd-kd"><div><b>{y["wh"]}</b><span>{y["whT"]}</span><table class="kd-kt"><thead><tr><th>{y["tq"]}</th><th>{y["tpr"]}</th></tr></thead><tbody>{tiers(it, L)}</tbody></table><span>{y["tn"]}</span><a class="kd-a" href="{x["path"]}">{y["rq"]}</a></div></div>{th}{qs}</div></div>'
            f'<div class="kd-sec"><section><h3>{y["pd"]}</h3><p>{e(desc)}</p></section><section><h3>{y["ts"]}</h3><table class="kd-ts">' + ''.join(f'<tr><th>{a}</th><td>{e(str(b))}</td></tr>' for a, b in ts if b) + '</table></section></div>'
            f'<div class="kd-sec"><section><h3>{y["fp"]}</h3><ul class="kd-ft">' + ''.join(f'<li>{e(q)}</li>' for q in ft) + f'</ul></section><section><h3>{y["sc"]}</h3><p class="kd-n">{note}</p>{chH}</section></div>'
            f'<p style="margin:22px 0 0"><a class="kd-x" href="#k-{cat}">← {y["back"]}</a></p></div></section>')

def page(L):
    x = X[L]; cats = [c for c in CATS[L] if any(i['c'] == c[0] for i in items)]
    h = [f'<style>{CSS}</style><div class="wfk">']
    h.append(f'<section class="k-hero"><img src="{IMG}img/katalog/katalog-hero.webp" width="1920" height="800" alt=""><div><p class="k-eb">{e(x["eb"])}</p><h2 class="k-t">{e(x["t"])}</h2><p class="k-l">{e(x["l"])}</p><a class="k-a" href="{x["path"]}">{e(x["q"])}</a></div></section>')
    h.append('<nav class="k-nav">' + ''.join(f'<a href="#k-{c[0]}">{i+1}. {e(c[1])}<small>{sum(1 for it in items if it["c"]==c[0])}</small></a>' for i, c in enumerate(cats)) + '</nav>')
    for c in cats:
        h.append(f'<h2 class="k-h" id="k-{c[0]}">{e(c[1])}</h2><div class="k-gr">')
        for it in [i for i in items if i['c'] == c[0]]:
            nm = wname(it, L)
            pu = (('/de-de' if L == 'de' else '') + '/products/wolflano-' + it['k'].lower() + '-' + re.sub('[^a-z0-9]+', '-', it['en'].lower()).strip('-')) if it['i'] else f'#d-{it["k"]}'
            qu = x['path'].replace('#teklif', '?urun=' + urllib.parse.quote(nm + ' (' + it['k'] + ')') + '#teklif')
            im = f'<a href="{pu}"><img src="{IMG}{it["i"]}" width="640" height="800" alt="{e(nm)}" loading="lazy"></a>' if it['i'] else f'<div class="k-ph">{e(x["ph"])}</div>'
            sp = ' · '.join(p for p in [f'{it["g"]} {x["gsm"]}' if it['g'] else '', fab(it['f'], L), f'{x["size"]} {it["s"]}'] if p)
            tag = it['k'] + ' · ' + x[it['x']] + (' · ' + x['pr'] if it.get('d') else '')
            h.append(f'<div class="k-c"><div class="k-im">{im}<span class="k-moq">{x["moq"]}</span></div><div class="k-b"><small>{e(tag)}</small><b><a href="{pu}" style="color:inherit;text-decoration:none">{e(nm)}</a></b><span>{e(sp)}</span><a href="{pu}" style="padding-top:6px;color:var(--ink);text-decoration:underline;font-weight:700">{DX[L]["det"]}</a><a href="{e(qu)}">{e(x["q"])} →</a></div></div>')
        h.append('</div>')
    h.append(f'<div class="k-end"><b style="font-size:20px">{e(x["endT"])}</b><p>{e(x["endL"])}</p><a class="k-a" href="{x["path"]}">{e(x["q"])}</a></div><p class="k-note">{e(x["note"])}</p></div>')
    h.append(f'<style>{DCSS}</style><div class="wfkd">' + ''.join(detail(it, L, it['c']) for it in items if not it['i']) + '</div>')
    return ''.join(h)
for L in ('en', 'de'): open(f'body_{L}.html', 'w').write(page(L))
print('ok')
