# For Business / Für Unternehmen sayfa gövdesi (Shopify sayfası, betiksiz). Form doğrudan kurumsal-teklif fonksiyonuna gider,
# fonksiyon 303 ile #teklif-ok ya da #teklif-hata'ya döner. Kaynak metinler kurumsal önizlemeden (kyn_data.json).
import json, html, sys
D = json.load(open(sys.argv[1])); C, P, T = D['C'], D['P'], D['T']
OUT = sys.argv[2]
e = html.escape
API = 'https://api.wolflano.com.tr/functions/v1/kurumsal-teklif'
IMG1 = sys.argv[3] if len(sys.argv) > 3 else 'https://wolflano.com.tr/img/kurumsal-kutu-tisort.webp'
IMG2 = sys.argv[4] if len(sys.argv) > 4 else 'https://wolflano.com.tr/img/kurumsal-kutu-kupa.webp'
STORE = 'https://wolflano.myshopify.com'
MUG = 'https://wolflano.com.tr/img/kurumsal-kupa-kulp-solda.webp'
X = {
 'en': {'ko': ['Branded mug (single)', 'Branded mugs, set of two in a gift box'], 'mk': ['Single mug · with your logo', 'Set of two · in a black gift box'], 'mq': ['Can we order single mugs?', 'Yes. Branded mugs are quoted one by one or as a set of two in a black gift box.'], 'bl3': 'Branded mugs one by one, or as a set of two in a black EVA-lined box', 'ok': 'Thank you. Your request has reached us; we will send your quote within one business day.', 'err': 'Your request could not be sent. Please check the form (at least 100 pieces) or write to info@wolflano.com.tr.', 'priv': 'privacy policy', 'privT': 'I have read the {p} and agree that my contact details are used for this quote.', 'path': '/pages/for-business', 'num': 'Paid sample first', 'numS': 'One sample is made from the approved design before production. The sample fee is deducted from your order.', 'logo': 'Logo file (PNG, SVG, PDF, AI · max. 25 MB)', 'other': 'Other fabrics and products on request: polo, sweatshirt, hoodie, mugs and more.'},
 'de': {'ko': ['Tasse mit Logo (einzeln)', 'Tassen mit Logo, Zweierset in Geschenkbox'], 'mk': ['Einzelne Tasse · mit Ihrem Logo', 'Zweierset · in schwarzer Geschenkbox'], 'mq': ['Gibt es die Tasse auch einzeln?', 'Ja. Tassen mit Logo bieten wir einzeln oder als Zweierset in schwarzer Geschenkbox an.'], 'bl3': 'Tassen mit Logo einzeln oder als Zweierset in schwarzer Box mit EVA-Einlage', 'ok': 'Vielen Dank. Ihre Anfrage ist eingegangen; Sie erhalten Ihr Angebot innerhalb eines Werktags.', 'err': 'Ihre Anfrage konnte nicht gesendet werden. Bitte prüfen Sie das Formular (mindestens 100 Stück) oder schreiben Sie an info@wolflano.com.tr.', 'priv': 'Datenschutzerklärung', 'privT': 'Ich habe die {p} gelesen und bin einverstanden, dass meine Kontaktdaten für dieses Angebot verwendet werden.', 'path': '/de-de/pages/for-business', 'num': 'Kostenpflichtiges Muster vorab', 'numS': 'Vor der Produktion fertigen wir ein Muster nach dem freigegebenen Entwurf. Die Mustergebühr wird mit Ihrer Bestellung verrechnet.', 'logo': 'Logodatei (PNG, SVG, PDF, AI · max. 25 MB)', 'other': 'Weitere Stoffe und Produkte auf Anfrage: Polo, Sweatshirt, Hoodie, Tassen und mehr.'},
}
CSS = """.wfb{--g:#30703f;--ink:#101a14;--mu:#56645c;--ln:#dde7e1;--mint:#ebf6f0;--k2:#b9e3c9;--kd:#0f1a14;color:var(--ink);font-size:16px;line-height:1.6;max-width:1100px;margin:0 auto;display:grid;gap:14px;container-type:inline-size}
.wfb *{box-sizing:border-box}
.wfb .wfb-h2{font-size:clamp(28px,7cqi,42px);font-weight:600;line-height:1.08;letter-spacing:0;margin:0;text-transform:none;color:inherit}
.wfb .wfb-hero{display:grid;gap:22px;background:var(--kd);color:#fff;border-radius:20px;padding:28px 22px;align-items:center}
.wfb .wfb-eb{color:var(--k2);font-size:13px;font-weight:700;margin:0 0 10px;letter-spacing:.04em}
.wfb .wfb-hero .wfb-t{font-size:clamp(34px,9cqi,56px);font-weight:600;line-height:1.04;margin:0;color:#fff;letter-spacing:0;text-transform:none}
.wfb .wfb-hero p.wfb-l{color:#d8e4dc;margin:14px 0 20px;font-size:16px}
.wfb .wfb-hero img{width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:16px;display:block;margin:0}
.wfb .wfb-a{display:inline-flex;align-items:center;justify-content:center;min-height:46px;padding:0 22px;border-radius:999px;background:var(--g);color:#fff;border:1.5px solid #000;font-weight:700;text-decoration:none;font-size:15px}
.wfb .wfb-facts{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.wfb .wfb-facts div{background:var(--mint);border-radius:14px;padding:14px}
.wfb .wfb-facts b{display:block}.wfb .wfb-facts span{color:var(--mu);font-size:14px}
.wfb .wfb-c{border:1px solid var(--ln);border-radius:18px;padding:20px;background:#f8fbf9}
.wfb .wfb-c>p{color:var(--mu);margin:10px 0 0}
.wfb .wfb-gr{display:grid;gap:12px;grid-template-columns:1fr;margin-top:16px}
.wfb .wfb-pc{background:#fff;border:1px solid var(--ln);border-radius:16px;padding:16px;display:flex;flex-direction:column;gap:6px}
.wfb .wfb-g{font-size:38px;line-height:1;color:var(--g);font-weight:600}.wfb .wfb-g small{font-size:13px;color:var(--mu);margin-left:4px;font-weight:700}
.wfb .wfb-pc b{font-size:17px}.wfb .wfb-pc span{color:var(--mu);font-size:14px}
.wfb .wfb-sw{display:flex;flex-wrap:wrap;gap:5px;margin-top:4px}.wfb .wfb-sw i{width:15px;height:15px;border-radius:50%;border:1px solid rgba(0,0,0,.15);display:inline-block}
.wfb .wfb-dk{background:var(--kd);color:#fff;border:0}.wfb .wfb-dk>p{color:#cfdcd4}
.wfb ol.wfb-st{list-style:none;margin:16px 0 0;padding:0;display:grid;gap:12px;counter-reset:w}
.wfb ol.wfb-st li{border-top:2px solid var(--k2);padding-top:12px;counter-increment:w}
.wfb ol.wfb-st li b{display:block;font-size:17px}.wfb ol.wfb-st li b::before{content:counter(w);display:inline-grid;place-items:center;width:26px;height:26px;border-radius:50%;background:var(--k2);color:var(--kd);font-size:13px;margin-right:10px}
.wfb ol.wfb-st li span{color:#cfdcd4;font-size:14px}
.wfb .wfb-two{display:grid;gap:18px;align-items:center}.wfb .wfb-two img{width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:16px;display:block;margin:0}
.wfb .wfb-mugs{display:grid;grid-template-columns:1fr 1fr;gap:10px}.wfb .wfb-mugs figure{margin:0}.wfb .wfb-two .wfb-mugs img{aspect-ratio:4/5;border-radius:14px}.wfb .wfb-mugs figcaption{font-size:13px;color:var(--mu);margin-top:6px;font-weight:600}
.wfb ul.wfb-ck{list-style:none;margin:14px 0 0;padding:0;display:grid;gap:10px}.wfb ul.wfb-ck li{position:relative;padding-left:28px}
.wfb ul.wfb-ck li::before{content:"";position:absolute;left:0;top:6px;width:15px;height:15px;border-radius:50%;background:var(--g)}
.wfb .wfb-note{background:var(--mint);border-radius:14px;padding:16px;margin-top:16px}.wfb .wfb-note b{display:block}
.wfb details{border-bottom:1px solid var(--ln)}.wfb summary{padding:14px 0;font-weight:700;cursor:pointer}.wfb details p{margin:0 0 14px;color:var(--mu)}
.wfb form{display:grid;gap:12px;margin-top:16px}
.wfb label{display:grid;gap:6px;font-size:14px;font-weight:700}
.wfb input,.wfb select,.wfb textarea{font:inherit;font-size:16px;padding:12px 14px;border:1px solid #c9d6ce;border-radius:12px;background:#fff;color:var(--ink);width:100%;margin:0}
.wfb fieldset{border:1px solid var(--ln);border-radius:14px;padding:14px;margin:0}.wfb legend{font-weight:700;font-size:14px;padding:0 6px}
.wfb .wfb-sz{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-bottom:10px}.wfb .wfb-sz input{padding:10px 6px;text-align:center}
.wfb .wfb-ops{display:grid;gap:10px}
.wfb label.wfb-chk{display:flex;gap:10px;align-items:flex-start;font-weight:400}.wfb label.wfb-chk input{width:20px;height:20px;margin-top:2px;flex:none;padding:0}
.wfb .wfb-hp{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}
.wfb .wfb-msg{display:none;border-radius:14px;padding:16px;font-weight:700}
.wfb #teklif-ok:target{display:block;background:var(--mint);color:var(--g)}
.wfb #teklif-hata:target{display:block;background:#fdecea;color:#8c1d18}
.wfb #teklif-ok:target~form{display:none}
.wfb .wfb-num{border:1px solid var(--ln);border-radius:10px;padding:12px 14px;background:var(--mint)}.wfb .wfb-num span{display:grid;gap:2px}.wfb .wfb-num small{color:var(--mu);font-size:13px;line-height:1.45}
.wfb .wfb-bayi{color:var(--mu);font-size:14px;margin:0}
@container (min-width:640px){.wfb .wfb-gr{grid-template-columns:1fr 1fr}.wfb .wfb-form2{grid-template-columns:1fr 1fr}.wfb .wfb-full{grid-column:1/-1}.wfb .wfb-sz{grid-template-columns:repeat(7,minmax(0,1fr))}.wfb .wfb-ops{grid-template-columns:1fr 1fr}}
@container (min-width:860px){.wfb .wfb-hero{grid-template-columns:1.05fr .95fr;padding:40px 36px}.wfb .wfb-gr{grid-template-columns:repeat(3,1fr)}.wfb .wfb-facts{grid-template-columns:repeat(4,1fr)}.wfb ol.wfb-st{grid-template-columns:repeat(5,1fr)}.wfb .wfb-two{grid-template-columns:1fr 1fr}.wfb .wfb-c{padding:28px}}
"""
YER = ['sol-gogus', 'on', 'arka', 'kol']
MK = ['yaka-etiketi', 'askili-etiket', 'logolu-poset', 'hediye-kutusu']
def build(L):
    t, x = T[L], X[L]
    f = t['fm']
    o = ['<div class="wfb">', '<style>' + CSS + '</style>']
    o.append('<section class="wfb-hero"><div><p class="wfb-eb">%s</p><h2 class="wfb-t">%s</h2><p class="wfb-l">%s</p><a class="wfb-a" href="#teklif">%s</a></div><img src="%s" alt="" width="502" height="602" loading="eager"></section>' % (e(t['eb']), e(t['h1']), e(t['l']), e(t['c1']), IMG1))
    o.append('<div class="wfb-facts">%s</div>' % ''.join('<div><b>%s</b><span>%s</span></div>' % (e(a), e(b)) for a, b in t['f']))
    o.append('<section class="wfb-c"><h2 class="wfb-h2">%s</h2><p>%s</p><div class="wfb-gr">%s</div><p>%s</p></section>' % (e(t['sh']), e(t['sp']), ''.join(
        '<div class="wfb-pc"><div class="wfb-g">%d<small>g/m²</small></div><b>%s</b><span>%s · %s %s</span><div class="wfb-sw">%s</div></div>' % (p['g'], e(p['n'][L]), e(p['cut'][L]), e(t['sz']), e(p['s']), ''.join('<i style="background:%s"></i>' % C.get(c, '#ccc') for c in p['c'])) for p in P), e(x['other'])))
    o.append('<section class="wfb-c wfb-dk"><h2 class="wfb-h2">%s</h2><p>%s</p><ol class="wfb-st">%s</ol></section>' % (e(t['ph']), e(t['pp']), ''.join('<li><b>%s</b><span>%s</span></li>' % (e(a), e(b)) for a, b in t['st'])))
    o.append('<section class="wfb-c"><div class="wfb-two"><div class="wfb-mugs"><figure><img src="%s" alt="" width="800" height="713" loading="lazy"><figcaption>%s</figcaption></figure><figure><img src="%s" alt="" width="502" height="602" loading="lazy"><figcaption>%s</figcaption></figure></div><div><h2 class="wfb-h2">%s</h2><p style="color:var(--mu);margin:10px 0 0">%s</p><ul class="wfb-ck">%s</ul><div class="wfb-note"><b>%s</b>%s</div></div></div></section>' % (MUG, e(x['mk'][0]), IMG2, e(x['mk'][1]), e(t['bh']), e(t['bp']), ''.join('<li>%s</li>' % e(b) for b in t['bl'][:3] + [x['bl3']]), e(t['nh']), e(t['np'])))
    o.append('<section class="wfb-c"><h2 class="wfb-h2">%s</h2>%s</section>' % (e(t['qh']), ''.join('<details><summary>%s</summary><p>%s</p></details>' % (e(a), e(b)) for a, b in t['q'] + [x['mq']])))
    fm = ['<input type="hidden" name="dil" value="%s"><input type="hidden" name="kaynak" value="shopify"><input type="hidden" name="donus" value="%s%s">' % (L, STORE, x['path'])]
    fm.append('<label>%s<input name="firma" required autocomplete="organization"></label>' % e(f['firma']))
    fm.append('<label>%s<input name="yetkili" required autocomplete="name"></label>' % e(f['ad']))
    fm.append('<label>%s<input name="mail" type="email" required autocomplete="email"></label>' % e(f['mail']))
    fm.append('<label>%s<input name="tel" type="tel" autocomplete="tel"></label>' % e(f['tel']))
    fm.append('<label>%s<select name="urun">%s<option>%s</option></select></label>' % (e(f['urun']), ''.join('<option>%s %d g</option>' % (e(p['n'][L]), p['g']) for p in P) + ''.join('<option>%s</option>' % e(o) for o in x['ko']), e(f['diger'])))
    fm.append('<label>%s<input name="adet" type="number" min="100" step="1" inputmode="numeric" placeholder="100" required></label>' % e(f['adet']))
    fm.append('<label class="wfb-full">%s<input name="renkler" placeholder="%s"></label>' % (e(f['renk']), e(f['renkp'])))
    fm.append('<fieldset class="wfb-full"><legend>%s</legend><div class="wfb-sz">%s</div><label class="wfb-chk"><input type="checkbox" name="beden_sonra" value="1">%s</label></fieldset>' % (e(f['beden']), ''.join('<label>%s<input name="b_%s" type="number" min="0" inputmode="numeric"></label>' % (z, z) for z in ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL']), e(f['bsonra'])))
    fm.append('<fieldset class="wfb-full"><legend>%s</legend><div class="wfb-ops">%s</div></fieldset>' % (e(f['yer']), ''.join('<label class="wfb-chk"><input type="checkbox" name="yer" value="%s">%s</label>' % (v, e(a)) for v, a in zip(YER, t['yr']))))
    fm.append('<label class="wfb-full">%s<input name="logo" type="file" accept=".png,.svg,.pdf,.ai,.jpg,.jpeg"></label>' % e(x['logo']))
    fm.append('<fieldset class="wfb-full"><legend>%s</legend><div class="wfb-ops">%s</div></fieldset>' % (e(f['ek']), ''.join('<label class="wfb-chk"><input type="checkbox" name="marka" value="%s">%s</label>' % (v, e(a)) for v, a in zip(MK, t['ekler']))))
    fm.append('<label>%s<input name="teslim_tarihi" type="date"></label>' % e(f['tarih']))
    fm.append('<label>%s<input name="teslim_yeri" placeholder="%s"></label>' % (e(f['yerT']), e(f['yerTp'])))
    fm.append('<label class="wfb-chk wfb-full wfb-num"><input type="checkbox" name="numune" value="1"><span><b>%s</b><small>%s</small></span></label>' % (e(x['num']), e(x['numS'])))
    fm.append('<label class="wfb-full">%s<textarea name="notu" rows="4"></textarea></label>' % e(f['not']))
    fm.append('<div class="wfb-hp" aria-hidden="true"><label>Website<input name="web" tabindex="-1" autocomplete="off"></label></div>')
    fm.append('<label class="wfb-chk wfb-full"><input type="checkbox" name="kvkk" value="1" required><span>%s</span></label>' % x['privT'].format(p='<a href="/policies/privacy-policy">%s</a>' % e(x['priv'])))
    fm.append('<div class="wfb-full"><button class="wfb-a" type="submit" style="cursor:pointer">%s</button></div>' % e(f['gonder']))
    o.append('<section class="wfb-c" id="teklif"><h2 class="wfb-h2">%s</h2><p>%s</p><p class="wfb-msg" id="teklif-ok">%s</p><p class="wfb-msg" id="teklif-hata">%s</p><form class="wfb-form2" action="%s" method="post" enctype="multipart/form-data">%s</form></section>' % (e(t['th']), e(t['tp']), e(x['ok']), e(x['err']), API, ''.join(fm)))
    o.append('<p class="wfb-bayi">%s</p>' % e(t['ct']))
    o.append('</div>')
    return '\n'.join(o)
for L in ['en', 'de']:
    open('%s/body_%s.html' % (OUT, L), 'w').write(build(L))
    open('%s/preview_%s.html' % (OUT, L), 'w').write('<!doctype html><html lang="%s"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>For Business %s</title><style>body{margin:0;padding:16px;font-family:Assistant,system-ui,sans-serif;background:#fff}</style></head><body>%s</body></html>' % (L, L, build(L)))
print('ok')
