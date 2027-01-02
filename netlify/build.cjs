const fs=require('node:fs');
const origin='https://katerina-kafe-taro-test.netlify.app';
const read=file=>fs.readFileSync(file,'utf8').replaceAll('https://katerina-kafe-taro.vercel.app',origin);
const write=fs.writeFileSync;
fs.mkdirSync('dist',{recursive:true});
fs.mkdirSync('netlify/server/api',{recursive:true});
fs.mkdirSync('netlify/server/lib',{recursive:true});
fs.cpSync('cards','dist/cards',{recursive:true});
fs.copyFileSync('zodiac.webp','dist/zodiac.webp');
for(const file of ['admin.html','admin.js','content.html','content.js','reading.css','daily-horoscope.js','daily-horoscope.css','sanovnik.html','dreams-en.html']){
 let src=read(file);
 if(file==='admin.html')src=src.replace('<body>','<body><p style="text-align:center">Netlify · Отделен тестов панел</p>');
 if(file==='daily-horoscope.js')src=src.replace("document.querySelector('link[rel=\"canonical\"]').href",'location.origin');
 write('dist/'+file,src);
}
write('dist/robots.txt','User-agent: *\nDisallow: /\n');
const pages={'sitemap.xml':read('sitemap.xml')};
for(const file of ['index.html','en.html']){
 const bg=file==='index.html';
 const note=bg?'Тестова версия · Формулярът изпраща реални заявки':'Test site · This form sends real orders';
 const confirmText=bg?'Ще изпратите реална заявка до Катерина. Потвърждавате ли?':'Send a real order to Katerina?';
 const page=read(file).replace('content="index, follow"','content="noindex, nofollow"')
  .replace('<body>','<body><div style="background:#552737;color:#fff4db;text-align:center;padding:12px">'+note+' · <a style="color:inherit" href="/admin.html">'+(bg?'Панел':'Admin')+'</a></div>')
  .replace('const response = await fetch(form.action', 'if(!window.confirm('+JSON.stringify(confirmText)+')) return;\n    const response = await fetch(form.action');
 if(!page.includes('window.confirm('+JSON.stringify(confirmText)) || !page.includes('https://formsubmit.app/f/'))throw Error('Check order form');
 pages[file]=page;
}
write('netlify/server/lib/templates.json',JSON.stringify(pages));
for(const file of ['calendar.js','editor.js','publications.js','guides.json','original.json']){
 let src=read('lib/'+file);
 if(file==='publications.js')src=src.replace(/const read=f=>.*;/,"const read=f=>require('./templates.json')[f];");
 if(file==='editor.js')src=src.replace("req.headers.origin===origin &&","req.headers.origin===req.siteOrigin &&").replace('new URL(origin).host','new URL(req.siteOrigin).host');
 write('netlify/server/lib/'+file,src);
}
for(const name of ['site','editor','forecast']){
 const src=read('api/'+name+'.js').replace("await import('@vercel/blob')","req.storage");
 if(src.includes('@vercel'))throw Error('Unexpected storage dependency');
 write('netlify/server/api/'+name+'.js',src);
}
