// Pure checkout rules. Only catalog/wholesale data loaded by the server is authoritative.
export class CheckoutError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}
type Row = Record<string, any>;
export const money = (n: number) =>
  Math.round((n + Number.EPSILON) * 100) / 100;
export function quantity(v: unknown): number {
  if (typeof v !== "number" || !Number.isSafeInteger(v) || v < 1 || v > 99999) {
    throw new CheckoutError("Adet 1–99999 arasında tam sayı olmalı.");
  }
  return v;
}
function amount(v: unknown): number {
  if (
    v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ||
    Number(v) < 0 || Number(v) >= 10_000_000
  ) throw new CheckoutError("Ürün fiyatı yapılandırılmamış.", 503);
  return Number(v);
}
function vat(d: Row, n: number, group: string) {
  const v = d.vat || {}, rate = v[group] == null ? 20 : amount(v[group]);
  return money(n * (v.mode === "incl" ? 1 : 1 + rate / 100));
}
function find(list: Row[], id: string) {
  const p = (list || []).find((p) => p.id === id && p.show !== false);
  if (!p) throw new CheckoutError("Ürün artık satışta değil.");
  return p;
}
function stock(p: Row, q: number) {
  if (
    p.stock !== null && p.stock !== undefined && p.stock !== "" &&
    (!Number.isFinite(+p.stock) || +p.stock < q)
  ) throw new CheckoutError("Ürün stoğu yetersiz.", 409);
}
function subPf(pf: Row, b: Row): Row {
  // Süblimasyon tişört: yönetimdeki süblimasyon ücretleri doluysa onlar kullanılır
  pf = pf || {};
  if (!b || !(/^sub-tee/.test(String(b.id || "")) || b.sub)) return pf;
  const e = (x: unknown) => x === null || x === undefined || x === "" || isNaN(+(x as number));
  const o: Row = { ...pf };
  for (const k of ["a4", "a3", "logo"]) if (!e(pf["s" + k])) o[k] = pf["s" + k];
  if (!e(pf.sa4) && e(pf.sa3)) delete o.a3;
  return o;
}
function fee(d: Row, b: Row, area: string) {
  if (/^cv/.test(area)) return 0;
  const key = ["logo", "logo2"].includes(area)
    ? "logo"
    : ["mug", "mugw"].includes(area)
    ? "wrap"
    : area;
  const pf = subPf(d.pf || {}, b);
  let value = pf[key] ?? b[key];
  if (key === "a3" && pf.a3 == null) {
    value = amount(pf.a4 ?? b.a4) * amount(d.a3 ?? 2);
  }
  if (key === "wrap" && value == null) value = 0;
  return vat(d, amount(value), "print");
}
function readyPrice(d: Row, p: Row) {
  if (!p.pc) return vat(d, amount(p.price), "ready");
  // Match pcCalc/pcApply: collection pc totals are net, then ready VAT applies once.
  const pc = p.pc;
  // The collection item is for sale even when its blank is hidden from the studio.
  const b = (d.blanks || []).find((b: Row) => b.id === pc.b);
  if (!b) throw new CheckoutError("Ürünün fiyat referansı bulunamadı.", 503);
  const pf = subPf(d.pf || {}, b);
  const rawFee = (area: string) => {
    const key = ["logo", "logo2"].includes(area)
      ? "logo"
      : ["mug", "mugw"].includes(area)
      ? "wrap"
      : area;
    if (key === "a3") {
      return amount(
        pf.a3 ?? (amount(pf.a4 ?? b.a4 ?? 150) * amount(d.a3 ?? 2)),
      );
    }
    return amount(
      pf[key] ?? b[key] ??
        ({ a4: 150, logo: 100, hat: 150, wrap: 0 } as Row)[key],
    );
  };
  const brandOnly = (k: string) => {
    const L = p.dsg && p.dsg[k] && p.dsg[k].objs;
    return Array.isArray(L) && L.length > 0 &&
      L.every((q: Row) => q && q.type === "clip" && q.key === "p_logo");
  };
  let n = amount(b.price);
  if (pc.logo && !brandOnly("logo")) n += rawFee("logo");
  if (pc.logo2 && !brandOnly("logo2")) n += rawFee("logo2");
  if (pc.f) n += rawFee(pc.f);
  if (pc.bk) n += rawFee(pc.bk);
  return vat(d, money(n), "ready");
}
const ADULT = ["XS", "S", "M", "L", "XL", "XXL"];
const KID = ["3-4", "5-6", "7-8", "9-10", "11-12", "13-14"];
function readySizes(p: Row) {
  const s = String(p.sizes ?? "").trim();
  if (s === "-") return [];
  if (s) return s.split(",").map((s) => s.trim()).filter(Boolean);
  const t = `${p.type || ""} ${p.name || ""}`.toLocaleLowerCase("tr"),
    cats = p.cat || [];
  const kid = !cats.some((c: string) => /^(erkek|kadin|kadın)$/.test(c)) &&
    cats.some((c: string) => /cocuk|çocuk/.test(c));
  if (
    /kupa|şapka|sapka|aksesuar|çanta|canta|bardak|termos|anahtar|canvas|kanvas|tablo/
      .test(t)
  ) return [];
  if (/ayakkab/.test(t)) {
    return kid
      ? ["28", "29", "30", "31", "32", "33", "34", "35"]
      : cats.includes("kadin") && !cats.includes("erkek")
      ? ["36", "37", "38", "39", "40", "41"]
      : ["39", "40", "41", "42", "43", "44", "45"];
  }
  if (/jean|pantolon/.test(t)) {
    return kid
      ? KID.map((z) => z + " yaş")
      : ["28", "29", "30", "31", "32", "33", "34", "36", "38"];
  }
  return kid ? KID.map((z) => z + " yaş") : ADULT;
}
const CUT_SIZES: Row = {
  erkek: ["S", "M", "L", "XL", "2XL", "3XL"],
  kadin: ["XS", "S", "M", "L", "XL", "2XL"],
  cocuk: KID,
  std: ["Std"],
  sub: ["Std"],
  c3550: ["Std"],
  c5070: ["Std"],
};
const SIDES: Row = {
  tee: {
    front: ["a4", "a3"],
    logo: ["logo"],
    logo2: ["logo2"],
    back: ["a4", "a3"],
  },
  sweat: {
    front: ["a4", "a3"],
    logo: ["logo"],
    logo2: ["logo2"],
    back: ["a4", "a3"],
  },
  hood: { front: ["a4"], logo: ["logo"], logo2: ["logo2"], back: ["a4", "a3"] },
  // 2026-12-23: fermuarlılarda fermuarın iki yanına panel (a5l, a5r); ücret kalıbın kendi a5l / a5r değeri
  zip: { front: ["logo", "a5l"], logo2: ["logo2", "a5r"], back: ["a4", "a3"] },
  polo: { front: ["logo"], logo2: ["logo2"], back: ["a4", "a3"] },
  hat: { front: ["hat"] },
  mug: { front: ["mug"], back: ["mug"] },
  canvas: { front: ["cv3550", "cv5070"] },
};
function studio(d: Row, x: Row) {
  const v = x.design;
  if (
    !v || !Object.hasOwn(SIDES, v.product) || !Object.hasOwn(CUT_SIZES, v.cut)
  ) throw new CheckoutError("Tasarım ürün bilgisi eksik.");
  const matches = (d.blanks || []).filter((b: Row) =>
    b.show !== false && (b.p || b.id) === v.product &&
    (!b.cut || b.cut === v.cut)
  );
  // Older studio carts omit the model id. Never guess among multiple models.
  const exact = matches.filter((b: Row) => b.cut === v.cut);
  const candidates = exact.length ? exact : matches;
  const b = v.bid
    ? matches.find((b: Row) => b.id === v.bid)
    : candidates.length === 1
    ? candidates[0]
    : null;
  if (!b) {
    throw new CheckoutError(
      "Tasarımın ürün modeli doğrulanamadı; ürünü yeniden seç.",
      409,
    );
  }
  const allowedCuts =
    ["tee", "sweat", "hood", "zip", "polo"].includes(v.product)
      ? ["erkek", "kadin", "cocuk"]
      : v.product === "mug"
      ? ["std", "sub"]
      : v.product === "canvas"
      ? ["c3550", "c5070"]
      : ["std"];
  if (!allowedCuts.includes(v.cut)) {
    throw new CheckoutError("Geçersiz ürün kesimi.");
  }
  const sizes = v.sizes;
  if (
    !sizes || Array.isArray(sizes) || typeof sizes !== "object" ||
    !Object.keys(sizes).length
  ) throw new CheckoutError("Beden/adet seç.");
  let q = 0;
  for (const [z, n] of Object.entries(sizes)) {
    if (!CUT_SIZES[v.cut].includes(z)) {
      throw new CheckoutError("Geçersiz beden.");
    }
    // Studio persists zero-count sizes too.
    if (n === 0) continue;
    q += quantity(n);
  }
  if (quantity(q) !== quantity(x.q)) {
    throw new CheckoutError("Beden adetleri siparişle uyuşmuyor.");
  }
  let unit = vat(d, amount(b.price), "blank");
  const areas = v.areas;
  if (!areas || typeof areas !== "object" || Array.isArray(areas)) {
    throw new CheckoutError("Baskı alanı bilgisi eksik.");
  }
  const rules = v.product === "mug" && v.cut === "sub"
    ? { front: ["mugw"] }
    : SIDES[v.product];
  for (const [side, area] of Object.entries(areas)) {
    if (
      typeof area !== "string" ||
      (!Object.hasOwn(rules, side) || !rules[side]?.includes(area)) ||
      v.product === "canvas" && area !== "cv" + v.cut.slice(1)
    ) throw new CheckoutError("Geçersiz baskı alanı.");
    // Only the Wolflano wolf (brand logo) on this side: no print fee.
    if (Array.isArray(v.brand) && v.brand.includes(side)) continue;
    unit += fee(d, b, area);
  }
  // Match the existing store cart's per-design quantity tiers.
  const tiers = [[50, 15], [25, 10], [10, 5]],
    discount = tiers.find((t) => q >= t[0])?.[1] || 0;
  return {
    b,
    q,
    unit: money(unit),
    t: money(q * money(unit) * (1 - discount / 100)),
    sizes,
    areas,
  };
}
function wholesale(d: Row, x: Row, ay: Row | null) {
  if (!ay) {
    throw new CheckoutError(
      "Toptan sipariş için onaylı firma girişi gerekli.",
      403,
    );
  }
  const key = x.key;
  if (typeof key !== "string" || (ay.hide || []).includes(key)) {
    throw new CheckoutError("Toptan ürün seçimi geçersiz.");
  }
  let p: Row, base: number;
  if (key.startsWith("x:")) {
    p = find(d.ttx, key.slice(2));
    base = amount(p.price);
  } else if (key.startsWith("b:") && ay.blanks !== false) {
    p = find(d.blanks, key.slice(2));
    base = vat(d, amount(p.price), "blank");
  } else if (key.startsWith("p:") && ay.products !== false) {
    p = (d.products || []).find((p: Row) =>
      p.show !== false && p.name === key.slice(2)
    );
    if (!p) throw new CheckoutError("Ürün yok.");
    base = readyPrice(d, p);
  } else throw new CheckoutError("Toptan ürün seçimi geçersiz.");
  const q = quantity(x.q),
    tiers = (ay.tiers || []).slice().sort((a: number[], b: number[]) =>
      a[0] - b[0]
    );
  const min = p.min != null ? amount(p.min) : amount(ay.min ?? 0);
  if (q < min) throw new CheckoutError("Toptan en az adet koşulu sağlanmıyor.");
  if (!tiers.length) throw new CheckoutError("Toptan fiyat ayarı eksik.", 503);
  let percent = amount(tiers[0][1]);
  for (const t of tiers) if (q >= amount(t[0])) percent = amount(t[1]);
  const first = amount(tiers[0][1]);
  if (percent >= 100 || first >= 100) {
    throw new CheckoutError("Toptan indirim ayarı geçersiz.", 503);
  }
  const custom = ay.ozel?.[key];
  const unit = money(
    custom > 0
      ? amount(custom) * (1 - percent / 100) / (1 - first / 100)
      : base * (1 - percent / 100),
  );
  return { p, q, t: money(unit * q), key, pricePending: unit === 0 && base === 0 && !(custom > 0) };
}
// 2026-12-23: Kişiye özel'e koddan eklenen hazır boş ürünler (site ve stüdyodaki WF_BEK ile aynı).
// Site verisi yönetimden henüz kaydedilmediyse de siparişte bulunur; yönetimden silinmişse (bSeed'de var, blanks'ta yok) eklenmez.
const SEED_BLANKS: Row[] = [{"id":"zip-u440","p":"zip","cut":"erkek","name":"Ağır Fermuarlı Kapüşonlu (unisex)","cuts":"Unisex, oversize kesim","price":1833.33,"stock":100,"a4":150,"logo":100,"a5l":120,"a5r":120,"pv":{"sides":{"front":["logo","a5l"],"logo2":["logo2","a5r"],"back":["a4","a3"]},"land":{"a4":true},"areaCm":{"logo":[10,10],"logo2":[10,10]},"panAt":[14,9.5],"rule":"Fermuarın iki yanı ayrı basılır: sol ve sağ göğüse 10 × 10 cm logo ya da fermuarın her iki yanına A5 dikey (14,8 × 21 cm) panel. Arkada A4 yatay ya da A3 dikey. Hiçbir alan fermuarın üstüne gelmez."},"sizes":"S,M,L,XL,2XL","dims":{"S":[62,67],"M":[64,69],"L":[66,71],"XL":[68,73],"2XL":[70,75]},"phd":{"S":[62,67],"M":[64,69],"L":[66,71],"XL":[68,73],"2XL":[70,75]},"sx":0.82,"note":"Göğüse logo ya da fermuarın iki yanına panel, arkada A4 / A3","areas":["Ön: sol ve sağ göğüse 10 × 10 cm logo ya da fermuarın iki yanına A5 dikey (14,8 × 21 cm) panel; fermuarın üstüne baskı yapılmaz","Arka: A4 yatay (29,7 × 21 cm) ya da A3 dikey (29,7 × 42 cm)"],"desc":"440 g/m² ağır, %100 pamuk kapüşonlu. Tam boy fermuar, düşük omuz, oversize rahat kesim, iki kanguru cep; manşet ve etek çift dikişli ribana, yaka ve omuz bantlı. Kumaş önceden çektirilmiş ve reaktif boyalıdır; yıkamada çekmez, rengi uzun süre canlı kalır. Bakım: ters çevirip soğuk suda (en çok 30 °C) hassas programda yıkayın, çamaşır suyu kullanmayın, gölgede asarak kurutun, kuru temizleme yapmayın. Ürün kodu: WL-KZ01.","colors":[{"name":"Pembe","hex":"#e7c5c9","front":"urunler/renk/fermuarli-kapusonlu-440-pembe-on.webp","back":"urunler/renk/fermuarli-kapusonlu-440-pembe-arka.webp"},{"name":"Açık gri","hex":"#eaeaea","front":"urunler/renk/fermuarli-kapusonlu-440-acik-gri-on.webp","back":"urunler/renk/fermuarli-kapusonlu-440-acik-gri-arka.webp"},{"name":"Gri mavi","hex":"#47535f","front":"urunler/renk/fermuarli-kapusonlu-440-gri-mavi-on.webp","back":"urunler/renk/fermuarli-kapusonlu-440-gri-mavi-arka.webp"},{"name":"Koyu kırmızı","hex":"#a91125","front":"urunler/renk/fermuarli-kapusonlu-440-kirmizi-on.webp","back":"urunler/renk/fermuarli-kapusonlu-440-kirmizi-arka.webp"}],"show":true},{"id":"scuba-k310","p":"zip","cut":"kadin","tt":"scuba","name":"Kadın Kısa Scuba Üst","cuts":"Kadın, kısa boy rahat kesim","price":1300,"old":2600,"stock":100,"a4":150,"logo":100,"a5l":100,"a5r":100,"sizes":"S,M,L,XL","dims":{"S":[53,53],"M":[55,54],"L":[57,56],"XL":[59,57]},"phd":{"S":[53,80.7],"M":[55,83],"L":[57,85.3],"XL":[59,87.3]},"pv":{"name":"Kısa scuba üst","sides":{"front":["logo","a5l"],"logo2":["logo2","a5r"],"back":["a4"]},"land":{"a4":true},"dcm":{"back":20.8},"logoAt":[16,11],"areaCm":{"logo":[10,10],"logo2":[10,10],"a5l":[10.5,14.8],"a5r":[10.5,14.8]},"panAt":[16,7],"rule":"Fermuarın iki yanı ayrı basılır: sol ve sağ göğüse 10 × 10 cm logo ya da fermuarın her iki yanına A6 dikey (10,5 × 14,8 cm) panel. Arkada sırta A4 yatay (29,7 × 21 cm). Kısa kesim olduğu için dikey A4 ve A3 sığmaz."},"note":"Göğüse logo ya da fermuarın iki yanına panel, arkada A4 yatay","areas":["Ön: sol ve sağ göğüse 10 × 10 cm logo ya da fermuarın iki yanına A6 dikey (10,5 × 14,8 cm) panel; fermuarın üstüne baskı yapılmaz","Arka: sırta A4 yatay (29,7 × 21 cm)"],"desc":"310 g/m² %100 pamuk, yumuşak dokulu scuba kumaştan kısa boy üst. Dik huni yaka, yarım fermuar, raglan kol, önde kanguru cep, başparmak delikli manşetler; rahat ve bele oturan kısa kesim. Kumaş önceden çektirilmiş ve reaktif boyalıdır; yıkamada çekmez. Bakım: ters çevirip soğuk suda (en çok 30 °C) hassas programda yıkayın. Ürün kodu: WL-KS01.","colors":[{"name":"Beyaz","hex":"#f4f3f6","front":"urunler/renk/scuba-ust-beyaz-on.webp","back":"urunler/renk/scuba-ust-beyaz-arka.webp"},{"name":"Siyah","hex":"#1b1b1d","front":"urunler/renk/scuba-ust-siyah-on.webp","back":"urunler/renk/scuba-ust-siyah-arka.webp"},{"name":"Pembe","hex":"#fccad7","front":"urunler/renk/scuba-ust-pembe-on.webp","back":"urunler/renk/scuba-ust-pembe-arka.webp"},{"name":"Koyu lacivert","hex":"#151c3a","front":"urunler/renk/scuba-ust-lacivert-on.webp","back":"urunler/renk/scuba-ust-lacivert-arka.webp"}],"show":true},{"id":"pod-boxy","p":"tee","cut":"erkek","name":"Ağır Boxy Tişört 240g (unisex)","cuts":"Unisex, bol (boxy) kesim","price":650,"old":1300,"stock":100,"a4":150,"logo":100,"pv":{"sides":{"front":["a4"],"back":["a4"]},"rule":"Önde ve arkada büyük baskı (en çok 30 × 24 cm). Baskı yakanın altından erkekte 8, kadında 7 cm aşağıda başlar.","areaCm":{"a4":[30,24]},"noLand":{"a4":1},"areaNm":{"a4":["Büyük baskı","Büyük 30 × 24"]},"pp":{"front":[30.5,30.5,1.5],"back":[30.5,30.5,2]}},"sizes":"S,M,L,XL,2XL","dims":{"S":[55,70],"M":[57.5,72],"L":[60,74],"XL":[62.5,77],"2XL":[65,80]},"phd":{"S":[55,70],"M":[57.5,72],"L":[60,74],"XL":[62.5,77],"2XL":[65,80]},"note":"Önde ve arkada A4 ya da A3","areas":["Ön: A4 (21 × 29,7 cm, dikey ya da yatay) ya da A3 dikey (29,7 × 42 cm)","Arka: A4 (dikey ya da yatay) ya da A3 dikey"],"desc":"Kalın, dökümlü bol kesim (boxy) tişört: %100 penye pamuk, 240 g/m² kumaş. Kumaş önceden çektirilmiş ve reaktif boyalıdır; yıkamada çekmez, rengi uzun süre canlı kalır. Tasarımın DTG baskıyla doğrudan kumaşa basılır. Boxy kesim normal tişörtten daha geniş ve kısa durur; ölçüler için beden tablosuna bakın. Bakım: ters çevirip en çok 30 °C'de yıkayın, çamaşır suyu kullanmayın. Ürün kodu: WL-KB01.","colors":[{"name":"Beyaz","hex":"#f7f8fa","front":"cut/pod-boxy-f-y0b-on.webp","back":"cut/pod-boxy-f-y0b-arka.webp"},{"name":"Safir mavi","hex":"#19328e","front":"cut/pod-boxy-f-y0c-on.webp","back":"cut/pod-boxy-f-y0c-arka.webp"},{"name":"Buz mavi","hex":"#b8c7dc","front":"cut/pod-boxy-f-y0d-on.webp","back":"cut/pod-boxy-f-y0d-arka.webp"},{"name":"Siyah","hex":"#212426","front":"cut/pod-boxy-f-y0e-on.webp","back":"cut/pod-boxy-f-y0e-arka.webp"},{"name":"Melanj gri","hex":"#909191","front":"cut/pod-boxy-f-y0f-on.webp","back":"cut/pod-boxy-f-y0f-arka.webp"},{"name":"Açık haki","hex":"#d2c0ac","front":"cut/pod-boxy-f-y10-on.webp","back":"cut/pod-boxy-f-y10-arka.webp"},{"name":"Lila","hex":"#a69ec5","front":"cut/pod-boxy-f-y11-on.webp","back":"cut/pod-boxy-f-y11-arka.webp"},{"name":"Grafit gri","hex":"#5e5e5e","front":"cut/pod-boxy-f-y12-on.webp","back":"cut/pod-boxy-f-y12-arka.webp"},{"name":"Çimen yeşili","hex":"#379758","front":"cut/pod-boxy-f-y13-on.webp","back":"cut/pod-boxy-f-y13-arka.webp"}],"show":true},{"id":"pod-boxy-280","p":"tee","cut":"erkek","name":"Ekstra Ağır Boxy Tişört 280g (unisex)","cuts":"Unisex, bol (boxy) kesim","price":750,"old":1500,"stock":100,"a4":150,"logo":100,"pv":{"sides":{"front":["a4"],"back":["a4"]},"rule":"Önde ve arkada büyük baskı (en çok 29,5 × 22 cm). Baskı yakanın altından erkekte 8, kadında 7 cm aşağıda başlar.","areaCm":{"a4":[29.5,22]},"noLand":{"a4":1},"areaNm":{"a4":["Büyük baskı","Büyük 29,5 × 22"]},"pp":{"front":[30.1,28.6,1.5],"back":[30.1,30.5,2]}},"sizes":"S,M,L,XL,2XL","dims":{"S":[56,69],"M":[59,72],"L":[61,75],"XL":[63,78],"2XL":[67,81]},"phd":{"S":[56,69],"M":[59,72],"L":[61,75],"XL":[63,78],"2XL":[67,81]},"note":"Önde ve arkada A4 ya da A3","areas":["Ön: A4 (21 × 29,7 cm, dikey ya da yatay) ya da A3 dikey (29,7 × 42 cm)","Arka: A4 (dikey ya da yatay) ya da A3 dikey"],"desc":"Ekstra kalın bol kesim (boxy) tişört: %100 penye pamuk, 280 g/m² kumaş. Kumaş önceden çektirilmiş ve reaktif boyalıdır; yıkamada çekmez, rengi uzun süre canlı kalır. Tasarımın DTG baskıyla doğrudan kumaşa basılır. Boxy kesim normal tişörtten daha geniş ve kısa durur; ölçüler için beden tablosuna bakın. Bakım: ters çevirip en çok 30 °C'de yıkayın, çamaşır suyu kullanmayın. Ürün kodu: WL-KB02.","colors":[{"name":"Beyaz","hex":"#ffffff","front":"cut/pod-boxy280-f-yb5-on.webp","back":"cut/pod-boxy280-f-yb5-arka.webp"},{"name":"Siyah","hex":"#000000","front":"cut/pod-boxy280-f-yb6-on.webp","back":"cut/pod-boxy280-f-yb6-arka.webp"},{"name":"Latte","hex":"#968877","front":"cut/pod-boxy280-f-yb7-on.webp","back":"cut/pod-boxy280-f-yb7-arka.webp"},{"name":"Koyu orman yeşili","hex":"#353e35","front":"cut/pod-boxy280-f-yb8-on.webp","back":"cut/pod-boxy280-f-yb8-arka.webp"},{"name":"Koyu kahve","hex":"#574030","front":"cut/pod-boxy280-f-yb9-on.webp","back":"cut/pod-boxy280-f-yb9-arka.webp"},{"name":"Kayısı","hex":"#e3d9c8","front":"cut/pod-boxy280-f-yba-on.webp","back":"cut/pod-boxy280-f-yba-arka.webp"},{"name":"Arduaz gri","hex":"#596178","front":"cut/pod-boxy280-f-ybb-on.webp","back":"cut/pod-boxy280-f-ybb-arka.webp"},{"name":"Pudra pembe","hex":"#e3c4d2","front":"cut/pod-boxy280-f-ybc-on.webp","back":"cut/pod-boxy280-f-ybc-arka.webp"},{"name":"Toz mavi","hex":"#4677a8","front":"cut/pod-boxy280-f-ybd-on.webp","back":"cut/pod-boxy280-f-ybd-arka.webp"},{"name":"Kiremit","hex":"#bf5630","front":"cut/pod-boxy280-f-ybe-on.webp","back":"cut/pod-boxy280-f-ybe-arka.webp"}],"show":true},{"id":"pod-sweat-370","p":"sweat","cut":"erkek","name":"Ağır Sweatshirt 370g (unisex)","cuts":"Unisex, oversize kesim","price":1125,"stock":100,"a4":150,"logo":100,"pv":{"sides":{"front":["a4"],"back":["a4"]},"rule":"Önde ve arkada büyük baskı (en çok 30 × 22,5 cm). Baskı yakanın altından erkekte 8, kadında 7 cm aşağıda başlar.","areaCm":{"a4":[30,22.5]},"noLand":{"a4":1},"areaNm":{"a4":["Büyük baskı","Büyük 30 × 22,5"]},"pp":{"front":[30.5,29.2,1.5],"back":[30.5,29.2,2]}},"sizes":"S,M,L,XL,2XL","dims":{"S":[58,71],"M":[60,73],"L":[62,75],"XL":[64,77],"2XL":[66,79]},"phd":{"S":[58,71],"M":[60,73],"L":[62,75],"XL":[64,77],"2XL":[66,79]},"sx":0.8,"note":"Önde ve arkada A4 ya da A3","areas":["Ön: A4 (21 × 29,7 cm, dikey ya da yatay) ya da A3 dikey (29,7 × 42 cm)","Arka: A4 (dikey ya da yatay) ya da A3 dikey"],"desc":"Kapüşonsuz, bisiklet yaka ağır sweatshirt: %100 taranmış pamuk, 370 g/m² kumaş. Düşük omuz ve bol (oversize) kesim; manşet ve etek ribanalı. Kumaş önceden çektirilmiş ve reaktif boyalıdır; yıkamada çekmez, rengi uzun süre canlı kalır. Tasarımın DTG baskıyla doğrudan kumaşa basılır. Bakım: ters çevirip en çok 30 °C'de yıkayın, çamaşır suyu kullanmayın, gölgede kurutun. Ürün kodu: WL-KW01.","colors":[{"name":"Beyaz","hex":"#f7f8fa","front":"urunler/renk/sweat-370-beyaz-on.webp","back":"urunler/renk/sweat-370-beyaz-arka.webp"},{"name":"Siyah","hex":"#212426","front":"urunler/renk/sweat-370-siyah-on.webp","back":"urunler/renk/sweat-370-siyah-arka.webp"},{"name":"Lacivert","hex":"#393a57","front":"urunler/renk/sweat-370-lacivert2-on.webp","back":"urunler/renk/sweat-370-lacivert2-arka.webp"},{"name":"Melanj gri","hex":"#b6b2b1","front":"urunler/renk/sweat-370-melanj-gri-on.webp","back":"urunler/renk/sweat-370-melanj-gri-arka.webp"},{"name":"Antrasit","hex":"#454242","front":"urunler/renk/sweat-370-antrasit-on.webp","back":"urunler/renk/sweat-370-antrasit-arka.webp"},{"name":"Adaçayı yeşili","hex":"#817e65","front":"urunler/renk/sweat-370-adacayi-yesili-on.webp","back":"urunler/renk/sweat-370-adacayi-yesili-arka.webp"},{"name":"Kayısı","hex":"#e6dcc9","front":"urunler/renk/sweat-370-kayisi-on.webp","back":"urunler/renk/sweat-370-kayisi-arka.webp"},{"name":"Leylak","hex":"#c9aeb6","front":"urunler/renk/sweat-370-leylak-on.webp","back":"urunler/renk/sweat-370-leylak-arka.webp","k":1}],"show":true},{"id":"pod-polo-240","p":"polo","cut":"erkek","name":"Oversize Polo 240g (unisex)","cuts":"Unisex, oversize kesim","price":1041.67,"stock":100,"a4":150,"logo":100,"pv":{"sides":{"front":["logo","a4"],"back":["a4"]},"areaCm":{"logo":[10,10],"a4":[27,18.5]},"rule":"Önde sol göğse 10 × 10 cm logo ya da büyük baskı (en çok 27 × 18,5 cm). Arkada büyük baskı. Baskı yakanın altından erkekte 8, kadında 7 cm aşağıda başlar.","noLand":{"a4":1},"areaNm":{"a4":["Büyük baskı","Büyük 27 × 18,5"]},"pp":{"front":[27.9,25.4,1.5],"back":[27.9,30.5,2]}},"sizes":"S,M,L,XL","dims":{"S":[56,73],"M":[59,75],"L":[62,77],"XL":[65,79]},"phd":{"S":[56,73],"M":[59,75],"L":[62,77],"XL":[65,79]},"note":"Göğse logo ya da önde A4, arkada A4 / A3","areas":["Ön: sol göğse 10 × 10 cm logo ya da A4 (21 × 29,7 cm)","Arka: A4 (dikey ya da yatay) ya da A3 dikey (29,7 × 42 cm)"],"desc":"Oversize polo: %100 taranmış pamuk, 240 g/m² kumaş. Geniş yaka, tek düğmeli pat, düşük omuz ve bol kesim. Kumaş önceden çektirilmiş ve reaktif boyalıdır; yıkamada çekmez, rengi uzun süre canlı kalır. Tasarımın DTG baskıyla doğrudan kumaşa basılır. Bakım: ters çevirip en çok 30 °C'de yıkayın, çamaşır suyu kullanmayın. Ürün kodu: WL-KP01.","colors":[{"name":"Beyaz","hex":"#ffffff","front":"urunler/renk/polo-240b-beyaz-on.webp","back":"urunler/renk/polo-240b-beyaz-arka.webp"},{"name":"Bej","hex":"#e9e0ca","front":"urunler/renk/polo-240b-bej-on.webp","back":"urunler/renk/polo-240b-bej-arka.webp"},{"name":"Açık haki","hex":"#c5c0ab","front":"urunler/renk/polo-240b-camel-on.webp","back":"urunler/renk/polo-240b-camel-arka.webp"},{"name":"Antrasit","hex":"#4c4d44","front":"urunler/renk/polo-240b-antrasit-on.webp","back":"urunler/renk/polo-240b-antrasit-arka.webp"}],"show":true}];
function withSeedBlanks(d: Row): Row {
  const have = d.blanks || [], gone = d.bSeed || [];
  const add = SEED_BLANKS.filter((s) => !have.some((b: Row) => b.id === s.id) && !gone.includes(s.id));
  return add.length ? { ...d, blanks: [...have, ...add] } : d;
}
export function quoteItems(d: Row, input: unknown, ay: Row | null = null) {
  d = withSeedBlanks(d);
  if (!Array.isArray(input) || !input.length || input.length > 40) {
    throw new CheckoutError("Sepet 1–40 kalem içermeli.");
  }
  const demands = new Map<Row, number>();
  const mugUnits: number[] = [];
  const studioUnits: Record<number, number> = {};
  let pricePending = false;
  const items = input.map((x, i) => {
    if (!x || typeof x.id !== "string") {
      throw new CheckoutError("Geçersiz ürün.");
    }
    let p: Row, q = quantity(x.q), t: number, extra: Row = {}, name: string;
    if (x.id === "tasarim") {
      const v = studio(d, x);
      p = v.b;
      t = v.t;
      studioUnits[i] = v.unit;
      if (x.design.product === "mug") {
        for (let k = 0; k < v.q; k++) mugUnits.push(money(v.t / v.q));
      }
      const sizeLabel = Object.entries(v.sizes).filter(([, n]) => Number(n) > 0)
        .map(([size, n]) => `${size} × ${n}`).join(", ");
      name = "Tasarım: " + p.name + " (" + sizeLabel + ")";
      extra = {
        design: {
          bid: p.id,
          product: x.design.product,
          cut: x.design.cut,
          sizes: v.sizes,
          areas: v.areas,
        },
        r: x.r,
      };
    } else if (x.id === "toptan") {
      const v = wholesale(d, x, ay);
      p = v.p;
      t = v.t;
      name = "TOPTAN · " + (p.name || p.n);
      pricePending ||= v.pricePending;
      const itemNote = typeof x.itemNote === "string" ? x.itemNote.trim().slice(0, 300) : "";
      extra = { key: v.key, ...(itemNote ? { itemNote } : {}), ...(v.pricePending ? { pricePending: true } : {}) };
    } else {
      const [id, size, ...rest] = x.id.split("~");
      if (rest.length) throw new CheckoutError("Geçersiz ürün kodu.");
      p = find(d.products, id);
      const zs = readySizes(p);
      if (zs.length ? !zs.includes(size) : !!size) {
        throw new CheckoutError("Geçerli beden seç.");
      }
      t = money(readyPrice(d, p) * q);
      const mb = (d.blanks || []).find((b: Row) => b.id === (p.pc?.b || p.dsg?.bid));
      if (mb && (mb.p || mb.id) === "mug") {
        for (let k = 0; k < q; k++) mugUnits.push(money(t / q));
      }
      name = p.name + (size ? " · Beden: " + size : "");
    }
    if ((t <= 0 && !extra.pricePending) || t >= 10_000_000) {
      throw new CheckoutError("Ürün fiyatı geçersiz.", 409);
    }
    // Hazır ürün kendi stoğunu tutmaz: bağlı olduğu boş ürünün stoğu düşülür/kontrol edilir
    const lb = !d.blanks?.includes(p) && (p.pc?.b || p.dsg?.bid) ? (d.blanks || []).find((b: Row) => b.id === (p.pc?.b || p.dsg?.bid)) : null;
    if (lb && (lb.stock === null || lb.stock === undefined || lb.stock === "")) throw new CheckoutError("Ürün şu an stokta yok.", 409);
    demands.set(lb || p, (demands.get(lb || p) || 0) + q);
    return { id: x.id, n: name, q, t, ...extra };
  });
  for (const [p, q] of demands) stock(p, q);
  if (
    items.some((x) => x.id === "toptan") && items.some((x) => x.id !== "toptan")
  ) throw new CheckoutError("Toptan sepeti ayrı gönder.");
  const sum = money(items.reduce((n, x) => n + x.t, 0));
  if (sum >= 10_000_000) {
    throw new CheckoutError("Sipariş tutarı sınırı aşıldı.");
  }
  return {
    items,
    studioUnits,
    pricePending,
    sum,
    qty: items.reduce((n, x) => n + x.q, 0),
    mugUnits,
    wholesale: items.every((x) => x.id === "toptan"),
  };
}
export function shipping(
  d: Row,
  sum: number,
  method: unknown,
  wholesale = false,
  qty = 1,
) {
  if (wholesale) return 0; // Wholesale remains an unfulfilled order request, as before.
  if (method !== undefined && method !== "kargo" && method !== "elden") {
    throw new CheckoutError("Teslimat yöntemi geçersiz.");
  }
  // Kargo yönetimde kapalıysa (ship.kargo !== true) yalnız İzmir teslim noktası geçerlidir.
  if (d.ship?.kargo === false) method = "elden"; // 30.11: kargo açık, yönetimde kapatılırsa yalnız teslim noktası
  // 2026-11-30: ücretsiz kargo sınırı kaldırıldı (sahibin kararı).
  const n = Math.max(1, Math.floor(Number(qty) || 1));
  // İzmir teslim noktası: nokta ücreti sipariş tutarına eklenmez; müşteri teslim alırken doğrudan noktaya öder (2026-11-30).
  if (method === "elden") return 0;
  // 30.11: kargo alıcı ödemeli (karşı ödemeli); sipariş tutarına kargo eklenmez.
  return 0;
}
export function requireConsent(body: Row) {
  if (body.onay?.kvkk !== true || body.onay?.sozlesme !== true) {
    throw new CheckoutError(
      "KVKK aydınlatması ve satış sözleşmesi onayı gerekli.",
    );
  }
  if (body.onay.izin !== undefined && typeof body.onay.izin !== "boolean") {
    throw new CheckoutError("Pazarlama tercihi geçersiz.");
  }
}

/* Kupa kampanyası (Wolf'un Şifresi, 2026-12): yönetimde açıkken ve tarih aralığındayken
   en az 2 kupa varsa yalnız bir kupaya (en ucuzuna) oran kadar indirim uygulanır. */
export function istanbulDay(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(now);
}
export function campaignActive(d: Row, now = new Date()) {
  // 2026-12-14: sahibin isteğiyle ikinci kupa kampanyası her yerde kapatıldı (yönetimdeki ayardan bağımsız)
  if (d || now) return null;
  // Yönetimde hiç kaydedilmediyse sitedeki KMP_DEF ile aynı varsayılan
  const k = d?.kmp && typeof d.kmp === "object" && Object.keys(d.kmp).length
    ? d.kmp
    : { on: true, oran: 50, bas: "2026-12-07", bit: "" };
  if (!k || k.on !== true) return null;
  const rate = k.oran === "" || k.oran == null ? 50 : Number(k.oran);
  if (!Number.isFinite(rate) || rate <= 0 || rate >= 100) return null;
  const day = istanbulDay(now);
  // 2026-12-06: ikinci kupa %50 hemen geçerli; başlangıç tarihi (bas) yalnız şifre harfleri için
  if (k.bit && day > String(k.bit)) return null;
  return { rate, label: String(k.ad || "İkinci kupa %" + rate + " indirimli").slice(0, 80) };
}
export function campaignDiscount(d: Row, mugUnits: number[], now = new Date(), prize = false) {
  // 2026-12-06: her 2 kupadan 1'i indirimli (2 kupada 1, 4 kupada 2, 6 kupada 3...); indirim en ucuz kupalara uygulanır.
  // Birim fiyatlar sitede görünen güncel fiyattır (eski fiyat kullanılmaz).
  const c = campaignActive(d, now);
  if (!c || mugUnits.length < 2) return null;
  const units = mugUnits.slice().sort((x, y) => x - y), count = Math.floor(units.length / 2);
  // Şifre ödülü: en ucuz kupa %50 yerine ücretsiz (bir kez); diğer çiftler normal %50
  let discount = 0;
  for (let i = 0; i < count; i++) discount += Math.round(units[i] * (prize && i === 0 ? 100 : c.rate)) / 100;
  discount = money(discount);
  const rate = prize ? 100 : c.rate;
  return discount > 0
    ? { label: prize ? "Şifre ödülü: ikinci kupa ücretsiz" : c.label, rate, count, discount, prize }
    : null;
}
