const seed = require('./original.json');
const { timingSafeEqual } = require('node:crypto');
const format = new Intl.DateTimeFormat('sv-SE', { timeZone:'Europe/Sofia' });
const today = () => format.format(new Date());
function valid(date) {
  return typeof date === 'string' && /^20\d\d-\d\d-\d\d$/.test(date) &&
    Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0,10) === date;
}
function allowed(date, now) {
  return valid(date) && Math.abs(Date.parse(date)-Date.parse(now)) <= 86400000;
}
function authorised(header) {
  const key = process.env.HOROSCOPE_ADMIN_KEY;
  if (!key || key.length < 24) return false;
  const expected = Buffer.from('Bearer ' + key);
  const given = Buffer.from(header || '');
  return given.length === expected.length && timingSafeEqual(given,expected);
}
function initial(lang,date) {
  return {version:'',published:date==='2026-12-28' ? seed[lang].map(x=>x.text) : null,draft:null};
}
function update(record,action,entries) {
  if(action==='withdraw') return {published:null,draft:record.draft || record.published};
  if(!['draft','publish'].includes(action) || !Array.isArray(entries) || entries.length!==12 ||
     !entries.every(t=>typeof t==='string' && t.length<=4000)) return null;
  if(action==='draft') return {draft:entries,published:record.published};
  const clean=entries.map(t=>t.split(/\r?\n/).map(x=>x.trim()).filter(Boolean));
  if(!clean.every(lines=>lines.length===5)) return null;
  return {draft:null,published:clean.map(lines=>lines.join('\n'))};
}
function card(lang,slug,date,lines,explicit) {
  const i=seed[lang].findIndex(x=>x.slug===slug);
  if(i<0) return null;
  const bg=lang==='bg', base='https://katerina-kafe-taro.vercel.app';
  const brand=bg?'Кафе и Таро с Катерина':'Coffee and Tarot with Katerina';
  const title=(bg?'Дневен хороскоп – ':'Daily Horoscope – ')+seed[lang][i].name;
  const suffix=explicit?'?date='+date:'';
  const url=base+'/share/'+lang+'/'+slug+'.html'+suffix;
  const image=base+'/cards/'+lang+'-'+slug+'.jpg';
  const path=(bg?'/':'/en.html')+suffix+'#horoscope-'+slug;
  const description=(lines?.[i].split('\n')[0] || title).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title} | ${brand}</title><link rel="canonical" href="${url}">
  <meta name="description" content="${description}">
  <meta property="og:url" content="${url}"><meta property="og:type" content="website">
  <meta property="og:locale" content="${bg?'bg_BG':'en_GB'}"><meta property="og:site_name" content="${brand}">
  <meta property="og:title" content="${title}"><meta property="og:description" content="${description}">
  <meta property="og:image" content="${image}"><meta property="og:image:alt" content="${title}">
  <meta property="og:image:type" content="image/jpeg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${image}">
  <meta name="twitter:title" content="${title}"><meta name="twitter:description" content="${description}">
  <script>location.replace('${path}')</script></head>
  <body style="text-align:center;background:#fff8f1"><a href="${path}"><img style="max-width:100%" width="640" src="${image}" alt="${title}"><br>${title}</a><p>${description}</p></body></html>`;
}
module.exports={today,valid,allowed,authorised,initial,update,card,seed};
