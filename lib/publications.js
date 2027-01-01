const guides=require('./guides.json');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const root='https://katerina-kafe-taro.vercel.app';
const read=f=>readFileSync(join(process.cwd(),f),'utf8');
const pages={bg:read('index.html'),en:read('en.html')};
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const json=s=>JSON.stringify(s).replaceAll('<','\\u003c');
const path=p=>'/'+p.lang+'/'+p.slug;
const home=lang=>lang==='bg'?'/':'/en.html';
const serviceIds=['coffee-question','coffee-full','tarot-question','tarot-love','coffee-tarot'];
// Apply once per original guide, including catalogs saved before withdrawal.
// The marker survives the next editor save so a later publication stays live.
function migrate(records){
 for(const r of records){
   if(r.lang!=='bg'||r.kind!=='article'||r.guideWithdrawn ||
      !['gledane-na-kafe','gledane-na-taro'].includes(r.slug)) continue;
   r.draft=r.draft||r.published;
   r.published=null;
   r.guideWithdrawn=true;
 }
 return records;
}
function initial(){
 const records=[];
 for(const [lang,slug,title,summary,body] of guides){
   const kind='article';
   records.push({lang,slug,kind,published:{title,summary,body},draft:null});
 }
 for(const [lang,s] of Object.entries(pages)){
   for(const m of s.matchAll(/<article class="service-card">.*?<h3>(.*?)<\/h3><p>(.*?)<\/p><strong class="price">([0-9]+) €<\/strong>.*?data-service="([a-z-]+)"/g)){
     const slug=m[4],title=m[1].replace(/<[^>]+>/g,' ').replace(/ +/g,' ').trim();
     records.push({lang,kind:'service',slug,published:{title,summary:m[2],body:'',price:m[3],photo:slug.startsWith('coffee')},draft:null});
   }
 }
 return migrate(records);
}
function change(records,input){
 const {lang,slug,kind,action,item}=input;
 if(!['bg','en'].includes(lang)||!['article','dream','service'].includes(kind)||
    typeof slug!=='string'||!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)||slug.length>85) return false;
 let entry=records.find(p=>p.lang===lang&&p.slug===slug);
 if((entry && (entry.kind!==kind||input.create))||(!entry && (!input.create||serviceIds.includes(slug)))) return false;
 if(action==='withdraw'){
   if(!entry?.published||serviceIds.includes(slug)) return false;
   entry.draft=entry.draft||entry.published;
   entry.published=null;return true;
 }
 if(!['draft','publish'].includes(action)||!item) return false;
 const {title,summary,body,price,photo}=item;
 if(typeof title!=='string'||!title.trim()||title.length>110||typeof body!=='string'||body.length>20000||
   typeof summary!=='string'||summary.length>330) return false;
 const data={title:title.trim(),summary:summary.trim(),body:body.trim()};
 if(kind==='service'){
   if(typeof price!=='string'||price.length>8||typeof photo!=='boolean')return false;
   if(action==='publish'&&(!/^\d{1,5}(\.\d{1,2})?$/.test(price)||Number(price)<=0||!data.summary))return false;
   Object.assign(data,{price,photo});
 }else if(action==='publish'&&!data.body) return false;
 if(!entry){entry={lang,slug,kind,published:null,draft:null};records.push(entry)}
 if(action==='draft') entry.draft=data;
 else {
   entry.published=data;entry.draft=null;
   if(kind==='service'){
     for(const other of records.filter(p=>p.kind===kind&&p.slug===slug&&p.lang!==lang&&p.published)){
       Object.assign(other.published,{price,photo});
       if(other.draft)Object.assign(other.draft,{price,photo});
     }
   }
 }
 return true;
}
const visible=records=>records.filter(r=>r.published).map(({lang,slug,kind,published})=>({lang,slug,kind,...published}));
const links=p=>'<a href="'+path(p)+'">'+esc(p.title)+'</a>';
function pageHead(item,all){
 const bg=item.lang==='bg', brand=bg?'Кафе и Таро с Катерина':'Coffee and Tarot with Katerina';
 const url=root+path(item), description=(item.summary||item.body).slice(0,170);
 const pairs=guides.filter(g=>g[0]===item.lang).map(g=>g[1]);
 const other=guides.filter(g=>g[0]!==item.lang)[pairs.indexOf(item.slug)]?.[1];
 const alternate=all.find(p=>p.lang!==item.lang&&p.kind===item.kind&&p.slug===(other||item.slug));
 const type=item.kind==='article'?'Article':item.kind==='service'?'Service':'WebPage';
 const data={'@context':'https://schema.org','@type':type,name:item.title,url,description};
 if(type==='Article') Object.assign(data,{headline:item.title,inLanguage:item.lang,author:{'@type':'Person',name:bg?'Катерина':'Katerina'}});
 if(type==='Service') data.offers={'@type':'Offer',price:item.price,priceCurrency:'EUR',url};
 return `<!doctype html><html lang="${item.lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
 <title>${esc(item.title)} | ${brand}</title><meta name="description" content="${esc(description)}">
 <link rel="canonical" href="${url}">${alternate?[item,alternate].map(p=>'<link rel="alternate" hreflang="'+p.lang+'" href="'+root+path(p)+'">').join(''):''}
 <meta property="og:title" content="${esc(item.title)}"><meta property="og:description" content="${esc(description)}">
 <meta property="og:url" content="${url}"><meta property="og:type" content="${type==='Article'?'article':'website'}">
 <script type="application/ld+json">${json(data)}</script>
 <link rel="stylesheet" href="/reading.css"></head><body>
 <header><a href="${home(item.lang)}">☕ ${brand}</a>${alternate?'<a href="'+path(alternate)+'">'+alternate.lang.toUpperCase()+'</a>':''}</header>`;
}
function detail(item,all){
 const {lang,kind,slug,title,body,summary}=item,bg=lang==='bg',base=home(lang);
 const services=all.filter(p=>p.lang===lang&&p.kind==='service');
 const guide=guides.filter(x=>x[0]===lang).findIndex(x=>x[1]===slug);
 const offers=services.filter(p=>kind==='service'?p.slug===slug:guide===0?p.photo:guide===1?!p.photo:false);
 const paragraphs=body.split(/\n\s*\n/).filter(Boolean).map(block=>{
   const lines=block.split('\n').map(esc);
   const heading=lines.length>1&&lines[0].length<95?'<h2>'+lines.shift()+'</h2>':'';
   return heading+'<p>'+lines.join('<br>')+'</p>';
 }).join('');
 const related=all.filter(p=>p.lang===lang&&p.kind==='article'&&p.slug!==slug).slice(-4);
 return pageHead(item,all)+`<main><article>
 <div class="star" aria-hidden="true">✦</div><h1>${esc(title)}</h1>
 ${summary?'<p class="lead">'+esc(summary)+'</p>':''}${paragraphs}
 ${offers.length?'<h2>'+(bg?'Изберете услуга':'Choose a reading')+'</h2>'+offers.map(p=>'<a class="order" href="'+base+'?service='+p.slug+'#poruchai"><span>'+esc(p.title)+'</span><b>'+p.price+' € →</b></a>').join(''):''}
 <p><a href="${base}${kind==='dream'?'#sanovnik':'#uslugi'}">${kind==='dream'?(bg?'Към съновника':'Dream dictionary'):(bg?'Вижте всички услуги':'Browse all readings')}</a></p>
 </article><nav>${related.map(links).join('')}</nav></main></body></html>`;
}
function homepage(lang,all){
 const bg=lang==='bg',items=all.filter(p=>p.lang===lang),services=items.filter(p=>p.kind==='service');
 let s=pages[lang];
 const options=services.map(p=>'<option value="'+p.slug+'">'+esc(p.title)+' — '+p.price+' €</option>').join('');
 const settings=Object.fromEntries(services.map(p=>[p.slug,{name:p.title,price:p.price+' €',needsPhoto:p.photo}]));
 const cards=services.map(p=>{
   const icon=p.slug==='tarot-love'?'heart':p.photo?'cup':'cards';
   return `<article class="service-card"><div class="service-icon"><svg><use href="#i-${icon}"/></svg>${p.slug==='coffee-tarot'?'<svg><use href="#i-cards"/></svg>':''}</div>
   <h3>${serviceIds.includes(p.slug)&&!p.body?esc(p.title):links(p)}</h3><p>${esc(p.summary)}</p><strong class="price">${p.price} €</strong><button type="button" class="btn btn-small choose-service" data-service="${p.slug}">${bg?'Избери тази услуга':'Choose this reading'}</button></article>`;
 }).join('\n');
 const articles=items.filter(p=>p.kind==='article');
 s=s.replace(/(<div class="services-grid">)[\s\S]*?<\/div>\s*<\/section>/,(_,a)=>a+cards+'</div></section>')
   .replace('<!-- reading-guides -->',()=>articles.length?'<nav class="wrap guide-links" aria-label="'+(bg?'Статии':'Articles')+'">'+articles.map(links).join('')+'</nav>':'')
   .replace(/(<select id="service-select"[^>]*><option value="">.*?<\/option>).*?<\/select>/,(_,a)=>a+options+'</select>')
   .replace(/const services = \{[\s\S]*?\n\};/,()=> 'const services = '+json(settings)+';');
 const dreams=items.filter(p=>p.kind==='dream');
 const extras=dreams.map(p=>`<details class="dream-entry" data-letter="${esc(p.title[0].toUpperCase())}" data-search="${esc((p.title+' '+p.summary+' '+p.body).toLowerCase())}"><summary><span class="dream-star" aria-hidden="true">✦</span><span>${esc(p.title)}</span><span class="dream-chevron" aria-hidden="true">⌄</span></summary><p>${esc(p.summary||p.body.slice(0,180))} <a href="${path(p)}">${bg?'Цялото тълкуване':'Full meaning'}</a></p></details>`);
 const firstLetters=[...new Set(dreams.map(p=>p.title[0].toUpperCase()))].filter(l=>/^[A-ZА-Я]$/.test(l)&&!s.includes('class="dream-letter" data-letter="'+l+'"'));
 s=s.replace(/(<div class="dream-letters"[^>]*>.*?)(<\/div>)/,(_,a,b)=>a+firstLetters.map(l=>'<button type="button" class="dream-letter" data-letter="'+l+'" aria-pressed="false">'+l+'</button>').join('')+b)
   .replace(/122 (?=символа|symbols)/g,String(122+dreams.length)+' ')
   .replace('<div class="dream-grid" id="dream-results">',m=>m+extras.join(''));
 return s;
}
function sitemap(all){
 return read('sitemap.xml').replace('</urlset>',all.filter(p=>p.kind!=='service'||!serviceIds.includes(p.slug)||p.body).map(p=>'<url><loc>'+root+path(p)+'</loc></url>').join('\n')+'\n</urlset>');
}
module.exports={initial,migrate,change,visible,homepage,detail,sitemap,path};
function currentForecast(s,lang,date,entries){
 const formatted=new Intl.DateTimeFormat(lang==='bg'?'bg-BG':'en-GB',{dateStyle:'long',timeZone:'UTC'}).format(new Date(date));
 let index=0;
 return s.replace(/<time datetime="2026-12-28">.*?<\/time>/,'<time datetime="'+date+'">'+formatted+'</time>')
   .replace(/(<article id="horoscope-[a-z]+"[^>]*>[\s\S]*?<h3>.*?<\/h3>\s*<p>)[\s\S]*?<\/p>/g,(_,head)=>{
     const text=entries?.[index++] || (lang==='bg'?'Все още няма публикувана прогноза за тази дата.':'No forecast has been published for this date yet.');
     return head+esc(text).replaceAll('\n','<br>')+'</p>';
   });
}
module.exports.currentForecast=currentForecast;
