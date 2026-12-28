// From the project root, run node scripts/share-pages.mjs after changing the forecasts.
// Commit the generated HTML with the new readings so previews stay in sync.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';

const escapeText = text => text.replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
for (const lang of ['bg', 'en']) {
  const bg = lang === 'bg';
  const source = readFileSync(bg ? 'index.html' : 'en.html', 'utf8');
  const home = new URL(source.match(/<link rel="canonical" href="([^"]+)"/)[1]);
  const brand = source.match(/<meta property="og:site_name" content="([^"]+)"/)[1];
  const signs = [...source.matchAll(/<article id="horoscope-([a-z]+)"[^>]*>[\s\S]*?<h3>([^<]+)<\/h3>\s*<p>([^<]+)<br/g)];
  if (new Set(signs.map(m => m[1])).size !== 12) throw Error('Expected 12 signs in ' + lang);
  mkdirSync('share/' + lang, {recursive:true});
  for (const [, slug, name, firstLine] of signs) {
    const path = 'share/' + lang + '/' + slug + '.html';
    const card = 'cards/' + lang + '-' + slug + '.jpg';
    if (!existsSync(card)) throw Error('Missing ' + card);
    const url = new URL('/' + path, home).href;
    const image = new URL('/' + card, home).href;
    const target = home.pathname + '#horoscope-' + slug;
    const title = (bg ? 'Дневен хороскоп – ' : 'Daily Horoscope – ') + escapeText(name);
    const summary = escapeText(firstLine.trim());
    const action = bg ? 'Прочетете хороскопа' : 'Read the horoscope';
    writeFileSync(path, `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title} | ${brand}</title>
  <link rel="canonical" href="${url}">
  <meta name="description" content="${summary}">
  <meta property="og:type" content="website">
  <meta property="og:locale" content="${bg ? 'bg_BG' : 'en_GB'}">
  <meta property="og:site_name" content="${brand}">
  <meta property="og:url" content="${url}">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${summary}">
  <meta property="og:image" content="${image}">
  <meta property="og:image:type" content="image/jpeg">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${title} | ${brand}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${title}">
  <meta name="twitter:description" content="${summary}">
  <meta name="twitter:image" content="${image}">
  <meta name="twitter:image:alt" content="${title} | ${brand}">
  <script>location.replace('${target}');</script>
  <style>body{margin:4vh auto;padding:1rem;max-width:680px;background:#fff8f1;color:#4a2026;font:1.2rem/1.6 Georgia,serif;text-align:center}img{width:100%;height:auto}a{color:#803849}</style>
</head>
<body>
  <main>
    <a href="${target}"><img width="1200" height="630" src="${image}" alt="${title} | ${brand}"></a>
    <p>${summary}</p>
    <a href="${target}">${action}</a>
  </main>
</body>
</html>
`);
  }
}
