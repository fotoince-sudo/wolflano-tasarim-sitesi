const SB_URL = Deno.env.get('SUPABASE_URL')!;
const SRK = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
import { gKey, geminiImage, aspectOf } from '../_shared/gemini.ts';
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const j = (o: unknown, s = 200) =>
  new Response(JSON.stringify(o), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });

const STY: Record<string, string> = {
  tisort: 'premium streetwear T-shirt graphic: dramatic, highly detailed realistic digital illustration (not a photo), cinematic lighting, rich texture, ink-splash and dry-brush edges that fade out softly, strong silhouette, cohesive limited color palette, bold modern composition like a high-end apparel brand print',
  kurt: 'premium streetwear T-shirt graphic: dramatic, highly detailed realistic digital illustration (not a photo), dramatic cinematic lighting, muted earthy palette with amber accents (exact lightness set by the shirt-color rule below), rich fur and hair texture, ink-splash and dry-brush edges that fade out softly into the background (adapt the palette to the shirt color if one is given below)',
  tarih: 'premium streetwear T-shirt graphic: highly detailed realistic illustration in a double-exposure style, soft graphite, sepia and stone colors with a single amber accent in the wolf eye (exact lightness set by the shirt-color rule below), fine engraving-like detail, weathered ancient stone texture, ink-splash and dry-brush edges with small flying flecks that fade out softly (adapt the palette to the shirt color if one is given below)',
  real: 'photorealistic, natural light, premium photography look',
  cartoon: 'fun hand-drawn caricature, slightly exaggerated features, bold clean outlines, vivid flat colors',
  pencil: 'detailed hand-drawn graphite pencil portrait sketch, fine hatching and shading, high contrast, monochrome',
  illus: 'premium editorial vector illustration, flat shapes, refined color palette, clean lines',
  canvas: 'classic oil painting, visible thick brush strokes, rich warm colors, gallery quality',
};

async function rpc(fn: string, args: unknown) {
  return await fetch(`${SB_URL}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: SRK, Authorization: `Bearer ${SRK}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  });
}

function dataUrlToBlob(u: string): Blob | null {
  const m = /^data:(image\/(?:png|jpeg|webp));base64,(.+)$/.exec(u);
  if (!m) return null;
  const bin = atob(m[2]);
  const a = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
  return new Blob([a], { type: m[1] });
}

function shirtDark(hex: string): boolean | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return null;
  const n = parseInt(m[1], 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 < 0.5;
}

/* Kurtla portre ve Kurt ve tarih: ton tamamen tişört rengine göre (açık tişörtte açık, havadar; koyuda ışıltılı) */
function wolfTone(dark: boolean | null): string {
  if (dark === true) return 'TONE RULE (most important, overrides any other color words): the shirt is dark, so invert the tonality: draw the artwork mainly in luminous light grey, bone white, cream and pale warm stone tones with bright highlights, mid tones only for depth and the amber eye as the accent; no black or very dark areas at all, because they would vanish into the dark fabric. The edges fade out in light dry-brush flecks.';
  return 'TONE RULE (most important, overrides any other color words): the shirt is light (white, cream or pastel), so keep the artwork LIGHT and airy like a vintage engraving printed on cream paper: mostly soft light-to-mid grey, warm sepia and pale stone tones with plenty of light areas, fine line detail, and deep dark shadows only in small accents (eye, nose, the deepest folds and column gaps). Never a heavy, dark, mostly black image; overall the artwork should read clearly lighter than mid-grey. The edges fade out into light ink washes and small flecks.';
}

/* Tişört rengi: ad ve açık/koyu bilgisi, tasarımın renklerini buna göre seçmesi için */
function shirtHint(name: string, hex: string): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  let dark: boolean | null = null;
  if (m) {
    const n = parseInt(m[1], 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    dark = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 < 0.5;
  }
  const nm = name ? `${name} (${hex || 'unknown hex'})` : (hex || '');
  if (!nm) return '';
  const tone = dark === null ? '' : dark
    ? 'The shirt is dark: use luminous, light and mid tones with bright highlights so the artwork glows on the dark fabric; avoid large black areas that would disappear into the shirt.'
    : 'The shirt is light: use clear mid and dark tones with good contrast so the artwork stands out on the light fabric, without making the whole image heavy or black; avoid large white areas that would disappear into the shirt.';
  return `This artwork will be printed on a ${nm} T-shirt. Choose a color palette that harmonizes with that shirt color and gives strong contrast against it. ${tone} Never paint a background in the shirt color; the shirt fabric itself is the background.`;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  let uid = '';
  let taken = false;
  try {
    const key = Deno.env.get('OPENAI_API_KEY');
    if (!key && !gKey()) return j({ error: 'not_configured', message: 'Tasarım servisi henüz etkinleştirilmedi.' }, 503);

    const tok = (req.headers.get('Authorization') || '').replace(/^Bearer /i, '');
    const ur = await fetch(`${SB_URL}/auth/v1/user`, { headers: { apikey: SRK, Authorization: `Bearer ${tok}` } });
    if (!ur.ok) return j({ error: 'auth', message: 'Önce üye girişi yapmalısın.' }, 401);
    const uj = await ur.json();
    uid = uj.id;
    const em = String(uj.email || '').toLowerCase();
    let isAdm = em === 'ergunince68@hotmail.com';
    if (!isAdm && em) {
      const sr = await fetch(`${SB_URL}/rest/v1/wf_staff?select=email&email=eq.${encodeURIComponent(em)}`, { headers: { apikey: SRK, Authorization: `Bearer ${SRK}` } });
      if (sr.ok) { const sj = await sr.json(); isAdm = Array.isArray(sj) && sj.length > 0; }
    }

    const body = await req.json();
    const idea = String(body.prompt || '').slice(0, 1000).trim();
    const style = STY[body.style] ? body.style : 'illus';
    const orient = body.orient === 'landscape' ? 'landscape' : 'portrait';
    const size = orient === 'landscape' ? '1536x1024' : '1024x1536';
    const canvas = body.canvas === true; // canvas tablo: tam dolu resim, tişört rengi yok
    const mug = body.mug === 'wrap' || body.mug === 'logo' ? body.mug : ''; // kupa: çevresini saran baskı ya da tek taraflı logo
    const double = mug === 'wrap' && body.layout === 'double' && typeof body.image === 'string' && !!body.image; // aynı fotoğraf kupanın iki yanında
    const slot = body.slot === true && typeof body.image === 'string' && !!body.image; // şablondaki fotoğraf yeri: fotoğrafın tamamı çizilir (çizgi film şablonu)
    const grid = slot && body.grid && +body.grid.n > 1 ? { cols: Math.max(1, Math.min(4, +body.grid.cols || 1)), rows: Math.max(1, Math.min(4, +body.grid.rows || 1)), n: Math.min(16, +body.grid.n) } : null; // birden çok fotoğraf tek kolajda
    const full = canvas || slot || (mug === 'wrap' && !double); // kenardan kenara resim
    const transparent = !full && body.transparent !== false;
    const shirt = canvas || mug || slot ? '' : shirtHint(String(body.shirt || '').slice(0, 40), String(body.shirtHex || '').slice(0, 7));
    const img = typeof body.image === 'string' && body.image ? dataUrlToBlob(body.image) : null;
    if (!idea && !img) return j({ error: 'empty', message: 'Ne tasarlayalım? Bir cümle yaz ya da fotoğraf ekle.' }, 400);
    if (img && img.size > 6_000_000) return j({ error: 'big', message: 'Fotoğraf çok büyük.' }, 400);

    if (!isAdm) {
      const lim = slot ? 6 : 5; // müşteri günlük ücretsiz hakkı (2026-11-28: 3→5); çizgi film şablonunda her fotoğraf ayrı çizildiği için daha yüksek (faaliyete geçince artırılacak)
      const rr = await rpc('bz_take', { p_uid: uid, p_lim: lim });
      if ((await rr.json()) !== true) {
        return j({ error: 'limit', message: 'Bugünkü tasarım hakkın doldu. Yarın yeniden dene.' }, 429);
      }
      taken = true;
    }

    const parts: string[] = [];
    parts.push(canvas ? 'Print-ready artwork for a stretched canvas wall painting that will hang in a home.'
      : double ? 'Print-ready framed portrait artwork that will be printed twice on a white ceramic mug, once on each side.'
      : mug === 'wrap' ? 'Print-ready wide panoramic artwork for a sublimation print that wraps all the way around a white ceramic mug.'
      : mug === 'logo' ? 'Print-ready compact artwork for a small print on one side of a white ceramic mug.'
      : 'Print-ready artwork for a garment print.');
    const wolfPortrait = style === 'kurt' && !canvas && !mug;
    const wolfHistory = style === 'tarih' && !canvas && !mug;
    if (wolfHistory) {
      /* Kurt ve tarih: kurt başı ile tarihi bir yer iç içe (Türkiye'nin tarihini ve köklerini tanıtan tasarım) */
      parts.push(`Create a wolf-and-history garment graphic that promotes a historic place, in this style: ${STY.tarih}.`);
      parts.push(img
        ? 'The attached photo shows the historic place to feature: redraw its monument or ruins faithfully and recognizably.'
        : idea
          ? 'The historic place to feature is the one named in the customer\'s request below; draw its single most iconic and recognizable ancient monument, ruin, castle, bridge, mosque, tower or landmark accurately, with its real architectural details. If the request names a city or region instead of a monument, choose that place\'s most famous historic monument.'
          : 'Choose one famous, instantly recognizable historic monument of Türkiye (for example the Library of Celsus in Ephesus, the theatre of Aspendos, the Mount Nemrut statues, Göbeklitepe pillars, the Galata Tower, Hagia Sophia, the Temple of Apollo at Didyma or Van Castle) and draw it accurately.');
      parts.push('Composition: a large noble grey wolf head in profile on the left, facing left, calm and proud with an amber eye. The historic monument emerges from the right side of the wolf\'s head and neck as a double exposure, the ancient stones and columns growing out of the fur, with a little greenery and crumbling stone fragments at the top. The two merge into one strong vertical silhouette whose bottom and edges dissolve into ink splashes and dry-brush strokes; no hard rectangular edge, no ground line.');
      parts.push('Keep the architecture historically accurate and respectful; do not invent fantasy buildings.');
    } else if (img && wolfPortrait) {
      /* Kurtla portre: müşterinin fotoğrafındaki kişi, asil bir kurtla yan yana dramatik tişört grafiği */
      parts.push(`Create a dramatic wolf-and-portrait garment graphic in this style: ${STY.kurt}.`);
      parts.push('The person (or people) from the attached photo is the hero of the artwork. Keep each face clearly recognizable as the same real person: same face shape, eyes, eyebrows, nose, mouth, skin tone, age, expression lines and head shape; keep their exact hairline, hair amount, hair color and facial hair (if someone is bald keep them bald, if clean-shaven keep them clean-shaven; never add hair or a beard that is not there).');
      parts.push('Composition: the person shown from the chest up in a three-quarter view, looking proudly and calmly into the distance, slightly lower right of center. Behind them and to the upper left, a large majestic grey wolf head in profile facing the same direction, its fur flowing into the person\'s shoulders so wolf and person feel like one strong silhouette. Dress the person in a dark rugged coat with a thick fur collar. The bottom and outer edges dissolve into black ink splashes, dry-brush strokes and small flying flecks; no hard rectangular edge.');
      parts.push('If there are several people, place them side by side in front of the same wolf. If the photo shows an animal instead of a person, draw that animal with its exact breed, colors and markings next to the wolf in the same way.');
      parts.push('Do NOT copy any logo, letters, numbers or print from the photo.');
    } else if (img) {
      parts.push(`Redraw the attached photo in this style: ${STY[style]}.`);
      parts.push('First look at what the photo shows: one person, a couple, a family or group, a pet or other animal, or a place or object. Draw exactly that, nothing less.');
      parts.push("If there are people, include EVERY person in the photo, in the same arrangement, and keep each one clearly recognizable: same face shape, eyes, nose, mouth, skin tone, age, expression and head shape. Keep each person's exact hairline and hair amount (if someone is bald, keep them bald; do not add hair or a beard that is not there).");
      parts.push('If there is an animal, keep its species, breed, coat colors and markings exactly. If it is a place or object, keep it recognizable.');
      parts.push('Draw clothing plain and simple; do NOT copy any logo, letters, numbers or print from the clothes or the background of the photo.');
      parts.push(grid
        ? `The attached image is a grid of ${grid.n} separate photos (${grid.cols} columns by ${grid.rows} rows) separated by plain white gutters. Redraw EVERY panel separately in this style, keeping the exact same grid: the same number of panels, the same panel positions and sizes, and the same plain white gutters between them. Each panel keeps its own people, framing and background scene, filling its panel completely. Never merge panels, never move anyone into another panel, no text, no frame.`
        : slot
        ? 'Composition for a photo frame window: redraw the WHOLE attached photo with the same framing, crop and camera angle, keeping every person, animal and the background scene in place, and fill the entire image edge to edge.'
        : double
        ? 'Composition: a single upright portrait of the subject (people from the chest up, an animal whole or its head) inside an elegant decorative oval or arch frame made of flowers, leaves, small hearts and delicate ornamental flourishes; the frame is part of the artwork. Everything outside the frame is transparent.'
        : mug === 'wrap'
        ? 'Composition for a mug that is wrapped all around: put the main subject in the center of the wide image, inside an elegant decorative frame of flowers, leaves and ornaments. To the left and right of the frame, fill the space with matching decorations that flow out toward both edges: flowers, leaves, small hearts and delicate ornamental flourishes, balanced and symmetrical, in colors that suit the photo. Use a light, clean background (white or a very soft tint) so it looks elegant on a white mug; the decorations should reach both sides so no side looks bare.'
        : mug === 'logo'
          ? 'Composition for a small print on a mug: isolate the main subject from its background as a compact, centered portrait (people from the chest up, an animal whole or its head), optionally inside a soft round shape; nothing else around it.'
          : canvas
            ? 'Composition for a wall painting: keep the subject where it looks natural and paint a complete, matching background that fills the whole canvas.'
            : 'Composition for a garment print: centered, people from the chest up (a whole animal or object), isolated from the photo background.');
    } else if (wolfPortrait) {
      parts.push(`Create a dramatic wolf-and-portrait garment graphic in this style: ${STY.kurt}. A proud rugged man with a beard, chest up in a three-quarter view, looking into the distance, wearing a dark coat with a thick fur collar; behind him to the upper left a large majestic grey wolf head in profile facing the same direction, their silhouettes merging. Edges dissolve into black ink splashes and dry-brush strokes.`);
    } else {
      parts.push(`Style: ${STY[style]}.`);
    }
    if (idea) parts.push(`The customer's request (this is an instruction describing what to draw, NOT text to write on the artwork): ${idea}`);
    /* Şehir kısayolu: yalnız "Çeşme", "Antalya" ya da "Kapadokya kurt" gibi kısa bir yer adı yazılırsa, o yere özel şehir tasarımı yapılır */
    const words = idea.split(/\s+/).filter(Boolean);
    let topic = '';
    if (!img && !wolfHistory && words.length >= 1 && words.length <= 4 && !/["“”']/.test(idea)) {
      const extra = /^(kurt|kurtlu|wolf|rozet|madalyon|logo|gece|gün|batımı|retro)$/i;
      const nameWords = words.filter((w) => !extra.test(w));
      if (nameWords.length) topic = nameWords.join(' ').toLocaleUpperCase('tr-TR');
    }
    if (topic) {
      const place = canvas
        ? 'paint a beautiful scenic wall painting of that place: its most iconic view or landmark in its natural setting (sea, coast, mountains, streets, historic architecture, boats, trees), atmospheric light such as golden hour, rich depth and a complete sky and landscape, like a fine art piece for a living room'
        : mug === 'wrap'
          ? 'paint a wide panoramic scene of that place that flows around the mug: its most iconic landmarks spread from left to right with its sea, coast, nature or streets connecting them'
          : 'create a premium city souvenir design: its single most iconic landmark with its local character (sea, coast, mountains, nature, historic architecture, typical boats, trees), elegant balanced composition like a luxury travel brand print, limited refined color palette';
      const day = canvas
        ? 'paint a warm, heartfelt artwork for that day with its well-known symbols and feelings (for example flowers and a mother and child for Mother\'s Day, an apple and books for Teachers\' Day, hearts for Valentine\'s Day), suitable as a meaningful gift'
        : 'create a warm, heartfelt gift design for that day with its well-known symbols (for example flowers and a mother and child silhouette for Mother\'s Day, a father and child or a tie for Father\'s Day, an apple, books and a chalkboard for Teachers\' Day, hearts for Valentine\'s Day, balloons and a cake for a birthday, a pine tree and stars for New Year, a graduation cap for graduation)';
      const job = 'create a proud, stylish design that celebrates that profession with its typical tools and symbols (for example a stethoscope and heart for a doctor, a nurse cap and cross for a nurse, a chalkboard and books for a teacher, a hard hat, gears and blueprints for an engineer, a chef hat and knives for a cook, a scissors and comb for a hairdresser, scales of justice for a lawyer), with a touch of warm humor and respect, suitable as a gift for someone in that job';
      const writeIt = canvas
        ? 'Do not write the topic as text on the painting.'
        : `Write the topic once, elegant and well integrated, spelled exactly "${topic}".`;
      const badge = canvas ? '' : ' If the request mentions a badge (rozet, madalyon, logo), make it a round emblem with the text around the edge.';
      parts.push(`If the request is just a short topic, first decide what it is. If it is a place in Türkiye or elsewhere (city, town, district, region, island or landmark), ${place}. If it is a special day or occasion (Anneler Günü, Babalar Günü, Öğretmenler Günü, Sevgililer Günü, doğum günü, yılbaşı, mezuniyet, bayram, düğün, emeklilik and similar), ${day}. If it is a profession or job (öğretmen, doktor, hemşire, mühendis, aşçı, avukat, polis, itfaiyeci, kuaför and similar), ${job}. If it is anything else (a hobby, sport, animal, team or idea), design around it in the same spirit. ${writeIt} If the request also mentions a wolf (kurt), place a noble wolf naturally in the design.${badge} If the request is a full description rather than a short topic, ignore this paragraph and draw what was asked.`);
    }
    if (shirt) parts.push(shirt);
    if ((style === 'kurt' || style === 'tarih') && !canvas && !mug) parts.push(wolfTone(shirtDark(String(body.shirtHex || ''))));
    parts.push(topic && !canvas
      ? `Do not add any other text, letters or captions except the topic "${topic}" or words inside quotation marks in the request; spell them exactly, including Turkish letters such as ç, ğ, ı, İ, ö, ş, ü.`
      : 'Do not add any text, letters, words or captions, unless the request contains words inside quotation marks; only then write exactly those quoted words, spelled correctly (including Turkish letters such as ç, ğ, ı, İ, ö, ş, ü).');
    parts.push(full ? 'Do not draw any brand logo.' : 'Do not draw any brand logo. Do not draw a T-shirt, mug or mockup; draw only the artwork itself.');
    if (mug) parts.push(mug === 'wrap' && !double
      ? 'The mug is white and glossy. Use a rich, cheerful color palette that looks good on white ceramic. The image will wrap around the mug: let the left and right edges blend softly into each other, and keep the outer 8% at both left and right ends calm with no important details, because the handle covers the seam there.'
      : 'The mug is white and glossy: use deep, rich colors with strong contrast against white; avoid very pale areas. Keep the artwork compact and centered, readable at a small size of about 8 cm.');
    if (mug === 'wrap' && img && !double) parts.push('Wide panoramic image that uses the whole width from the left edge to the right edge. No outer border, no mug, no mockup, no watermark.');
    else if (mug === 'wrap' && !double) parts.push('Full-bleed panoramic image: the scene fills the entire image edge to edge with a complete background; no empty or transparent areas. No frame, no border, no mug, no mockup, no watermark.');
    else if (grid) parts.push('Keep the plain white gutters exactly where they are; every panel is fully painted edge to edge inside its own area. No other border, no text, no watermark.');
    else if (slot) parts.push('Full-bleed: the scene and its background fill the entire image edge to edge; no empty, white or transparent areas. No frame, no border, no text, no watermark.');
    else if (canvas) parts.push('Full-bleed painting: the scene fills the entire image edge to edge with a complete background (sky, landscape, sea or interior); no empty, white or transparent areas. Keep important details and any text away from the outer 7% because those parts wrap around the canvas edges. No frame, no border, no wall, no mockup, no watermark.');
    else if (double) parts.push('Transparent background outside the decorative floral frame. No card, no rectangular border, no mockup, no watermark.');
    else parts.push(transparent
      ? 'Isolated artwork on a fully transparent background. No background color, no card, no frame, no border, no vignette, no mockup, no watermark.'
      : 'Clean plain background. No frame, no mockup, no watermark.');
    /* Kesin talimat (yalnız yönetici, Wolf'la konuş): uzun hazır kalıplar ve "kısa konu" tahmini devre dışı.
       Yöneticinin KENDİ sözleri (Türkçe) ve Wolf'un İngilizce özeti esas alınır; yalnız baskı için gereken teknik kurallar eklenir. */
    const kesin = isAdm && body.kesin === true;
    const orig = String(body.orig || '').slice(0, 1500).trim();
    let prompt = parts.join(' ');
    if (kesin) {
      const K: string[] = [];
      K.push(canvas ? 'Print-ready artwork for a stretched canvas wall painting.'
        : mug === 'wrap' ? 'Print-ready wide artwork that wraps around a white ceramic mug (sublimation).'
        : mug === 'logo' ? 'Print-ready compact artwork for one side of a white ceramic mug.'
        : 'Print-ready artwork for a garment (T-shirt) print.');
      K.push("FOLLOW THE OWNER'S INSTRUCTIONS EXACTLY AND LITERALLY. Draw only what is asked: the requested subject, composition, layout, colors, style and text. Do not add unrequested objects, animals, people, frames, badges, backgrounds, themes or decorations, and do not turn the request into something else. Specific instructions override any default style or habit.");
      if (img) K.push("An image is attached. Unless the instructions say otherwise, treat it as the current version of the design and change ONLY what the instructions ask, keeping everything else (subject, layout, colors, text, style) the same. If the instructions say it is only a reference (for example a person's photo), keep faces and identities recognizable.");
      if (orig) K.push(`The owner's own words in Turkish (the most important source; every detail in them must appear in the artwork): «${orig}»`);
      if (idea) K.push(`Summary of the request in English: ${idea}`);
      if (body.style && STY[body.style] && body.style !== 'illus') K.push(`Preferred style, only where the instructions do not say otherwise: ${STY[body.style]}.`);
      if (shirt) K.push(shirt);
      K.push('Text: write ONLY the words the owner asked to be written (usually in quotation marks), spelled exactly, including Turkish letters such as ç, ğ, ı, İ, ö, ş, ü. No other text, captions, signatures or watermarks.');
      K.push('If the owner asks for empty, blank or transparent photo areas (places where photos will be inserted later), draw each of them as a clean empty shape filled with plain flat light grey (#CCCCCC) and nothing inside it, with any requested border around it; the studio will cut these areas out automatically.');
      K.push('Do not draw any brand logo unless asked. Do not draw a T-shirt, mug, wall or mockup; draw only the artwork itself.');
      if (canvas) K.push('Full-bleed: fill the whole image edge to edge; keep important details away from the outer 7% (it wraps around the canvas edges).');
      else if (mug === 'wrap') K.push('Full-bleed wide image; keep the outer 8% at the left and right ends calm (the handle covers the seam).');
      else K.push(transparent ? 'Isolated artwork on a fully transparent background: no background color, no card, no border.' : 'Clean plain background, no border.');
      prompt = K.join(' ');
    }

    if (gKey()) {
      // Gemini şeffaf arka plan üretmez: düz beyaz zemin istenir, stüdyo zemini kaldırır
      const gp = transparent ? prompt.replace(/Isolated artwork on a fully transparent background[^.]*\./, 'Isolated artwork on a plain pure white background.').replace(/Transparent background/g, 'Plain pure white background') : prompt;
      const g = await geminiImage(gp, img ? [img] : [], aspectOf(size));
      // Gemini kredisi biterse (402) ya da faturalandırma kapanırsa, OpenAI anahtarı varsa Wolf onunla çizmeye devam eder (2026-11-29)
      const gemDown = !g.ok && (g.status === 402 || g.status === 403 || /prepay|depleted|billing|quota|limit: 0/.test(g.err));
      if (gemDown) console.error('gemini-down', g.status, g.err.slice(0, 200));
      if (g.ok || !(gemDown && key)) {
      if (!g.ok) {
        if (taken) await rpc('bz_refund', { p_uid: uid });
      if (/safety|prohibited|blocked|image_safety|recitation/.test(g.err)) return j({ error: 'moderation', message: 'Bu istek için görsel üretilemedi. Farklı bir cümle dene.' }, 422);
      if (g.status === 402 || g.status === 429 && /free|tier|billing|limit: 0|quota/.test(g.err) || g.status === 403) return j({ error: 'quota', message: isAdm ? 'Gemini kredisi bitti: Google AI Studio > Billing bölümünden kredi yükle.' : 'Wolf şu an bakımda. Biraz sonra yeniden dene ya da WhatsApp\'tan bize yaz.' }, 402);
      if (g.status === 429) return j({ error: 'rate', message: 'Google kısa süreli yoğunluk dedi, birazdan yeniden dene.' }, 429);
        return j({ error: 'fail', message: 'Tasarım şu an hazırlanamadı. Biraz sonra yeniden dene.' }, 502);
      }
      return j({ ok: true, image: `data:${g.mime};base64,${g.b64}`, orient, transparent: false, whitebg: transparent, admin: isAdm });
    }
    }
    // OpenAI model adları zamanla değişiyor (gpt-image-1 kaldırıldı): sırayla dene, olmayan modeli atla
    const envModel = Deno.env.get('OPENAI_IMAGE_MODEL') || '';
    const models = [envModel, img ? 'gpt-image-2.5-sunburst' : 'gpt-image-2.5-flare', img ? 'gpt-image-2.5-flare' : 'gpt-image-2.5-sunburst', 'gpt-image-2', 'gpt-image-1.5', 'gpt-image-1']
      .filter((m, i, a) => m && a.indexOf(m) === i);
    let mi = 0;
    // Yönetici şablon ve ürün için yüksek kalite; müşteriler orta kalite
    const quality = isAdm ? (Deno.env.get('OPENAI_IMAGE_QUALITY_ADMIN') || 'high') : (Deno.env.get('OPENAI_IMAGE_QUALITY') || 'medium');

    async function call(fid: boolean, bg: boolean) {
      const fmt = bg ? 'png' : 'jpeg';
      if (img) {
        const fd = new FormData();
        fd.append('model', models[mi]);
        fd.append('prompt', prompt);
        fd.append('size', size);
        fd.append('quality', quality);
        fd.append('n', '1');
        fd.append('output_format', fmt);
        if (bg) fd.append('background', 'transparent'); else fd.append('output_compression', '90');
        if (fid) fd.append('input_fidelity', 'high');
        fd.append('image', img!, 'photo.' + (img!.type.split('/')[1] || 'png'));
        return await fetch('https://api.openai.com/v1/images/edits', {
          method: 'POST', headers: { Authorization: `Bearer ${key}` }, body: fd, signal: AbortSignal.timeout(150000),
        });
      }
      const pj: Record<string, unknown> = { model: models[mi], prompt, size, quality, n: 1, output_format: fmt };
      if (bg) pj.background = 'transparent'; else pj.output_compression = 90;
      return await fetch('https://api.openai.com/v1/images/generations', {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(pj),
        signal: AbortSignal.timeout(150000),
      });
    }

    let fid = true, bg = transparent;
    let r = await call(fid, bg);
    for (let k = 0; k < 10 && !r.ok && r.status === 400; k++) {
      const t = await r.clone().text();
      if (/"param"\s*:\s*"model"|model .*(does not exist|not found|not supported)/i.test(t)) { if (++mi >= models.length) break; r = await call(fid, bg); continue; }
      if (fid && /input_fidelity/i.test(t)) { fid = false; r = await call(fid, bg); continue; }
      if (bg && /background|transparent/i.test(t)) { bg = false; r = await call(fid, bg); continue; }
      break;
    }
    console.log('model', models[mi], r.status);
    const out = await r.json().catch(() => ({}));
    if (!r.ok) {
      const msg = JSON.stringify(out?.error || out).toLowerCase();
      if (taken) await rpc('bz_refund', { p_uid: uid });
      if (/moderation|safety|content_policy/.test(msg)) {
        return j({ error: 'moderation', message: 'Bu istek için görsel üretilemedi. Farklı bir cümle dene.' }, 422);
      }
      console.error('openai', models[mi], r.status, msg.slice(0, 300));
      return j({ error: 'fail', message: 'Tasarım şu an hazırlanamadı. Biraz sonra yeniden dene.' }, 502);
    }
    const b64 = out?.data?.[0]?.b64_json;
    if (!b64) {
      if (taken) await rpc('bz_refund', { p_uid: uid });
      return j({ error: 'fail', message: 'Tasarım şu an hazırlanamadı.' }, 502);
    }
    return j({ ok: true, image: `data:image/${bg ? 'png' : 'jpeg'};base64,${b64}`, orient, transparent: bg, admin: isAdm });
  } catch (e) {
    console.error('bz-image', String(e));
    if (taken && uid) await rpc('bz_refund', { p_uid: uid });
    return j({ error: 'fail', message: 'Tasarım şu an hazırlanamadı. Biraz sonra yeniden dene.' }, 500);
  }
});
