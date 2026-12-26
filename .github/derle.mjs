// Yayın paketi: siteyi küçültür ve kodu okunması zor hâle getirir (dist/ klasörüne).
// Kaynak kod main dalında kalır; yayın sürümü "yayin" dalına konur ve TurkHosting oradan çeker.
import { minify } from 'html-minifier-terser';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const SKIP = new Set(['.git', '.github', 'supabase', 'pazarlama', 'okul-robot', 'node_modules', 'dist', 'README.md', 'wrangler.jsonc', '.assetsignore', 'package.json', 'package-lock.json']);
const out = 'dist';
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out);

function copy(src, dst) {
  for (const n of fs.readdirSync(src)) {
    if (SKIP.has(n)) continue;
    const a = path.join(src, n), b = path.join(dst, n);
    if (fs.statSync(a).isDirectory()) { fs.mkdirSync(b, { recursive: true }); copy(a, b); }
    else fs.copyFileSync(a, b);
  }
}
copy('.', out);

const opts = {
  collapseWhitespace: true,
  conservativeCollapse: true,
  removeComments: true,
  minifyCSS: true,
  minifyJS: {
    compress: { passes: 2 },
    mangle: { toplevel: false },
    format: { comments: false }
  }
};

for (const f of ['index.html', 'studyo.html']) {
  const src = fs.readFileSync(f, 'utf8');
  const res = await minify(src, opts);
  let html = res;
  // Stüdyo (2026-12-01): büyük kodu ayrı, adı içeriğine göre değişen bir dosyaya al. Tarayıcı onu 30 gün saklar;
  // stüdyo ikinci açılışta yalnız küçük sayfayı indirir (önce her 5 dakikada bir ~650 KB yeniden iniyordu).
  if (f === 'studyo.html') {
    let m, best = null; const re = /<script>([\s\S]*?)<\/script>/g;
    while ((m = re.exec(html))) if (!best || m[1].length > best[1].length) best = m;
    if (best && best[1].length > 100000) {
      const jf = 'st-' + crypto.createHash('md5').update(best[1]).digest('hex').slice(0, 10) + '.js';
      fs.writeFileSync(path.join(out, jf), best[1]);
      html = html.replace(best[0], () => '<script src="/' + jf + '"' + " onerror=\"try{var t=+sessionStorage.wfR||0;if(Date.now()-t>60000){sessionStorage.wfR=Date.now();location.replace(location.pathname+'?r='+Date.now()+location.hash)}}catch(e){location.reload()}\"" + '></script>');
      console.log('studyo kodu ayrıldı:', jf, (best[1].length / 1024).toFixed(0) + ' KB');
    }
  }
  fs.writeFileSync(path.join(out, f), html);
  console.log(f, (src.length / 1024).toFixed(0) + ' KB ->', (res.length / 1024).toFixed(0) + ' KB');
}
