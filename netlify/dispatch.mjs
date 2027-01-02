import editor from './server/api/editor.js';
import forecast from './server/api/forecast.js';
import site from './server/api/site.js';

function storage(store){
 return {
  async get(key){
   const item=await store.getWithMetadata(key,{type:'text'});
   return item?{stream:item.data,blob:{etag:item.etag}}:null;
  },
  async put(key,value,{ifMatch}){
   const saved=await store.set(key,value,ifMatch?{onlyIfMatch:ifMatch}:{onlyIfNew:true});
   if(!saved.modified)throw Object.assign(new Error('Conflict'),{name:'BlobPreconditionFailedError'});
   if(saved.etag)return saved;
   const check=await store.getWithMetadata(key,{type:'text'});
   if(check?.data!==value||!check.etag)throw Object.assign(new Error('Conflict'),{name:'BlobPreconditionFailedError'});
   return {etag:check.etag};
  }
 };
}
export async function dispatch(request,store,siteId){
 const url=new URL(request.url),path=url.pathname.replace(/\/$/,'')||'/';
 const headers=new Headers({'X-Robots-Tag':'noindex, nofollow','Cache-Control':'private, no-store','X-Frame-Options':'DENY'});
 const fail=status=>new Response(null,{status,headers});
 if(siteId!=='5ab8853d-baea-423b-b3db-81e6b89c86b9'||!/^https:\/\/(?:[a-z0-9-]+--)?katerina-kafe-taro-test\.netlify\.app$/.test(url.origin))return fail(403);
 const req={method:request.method,headers:Object.fromEntries(request.headers),siteOrigin:url.origin,storage:storage(store),query:{}};
 req.headers.host=url.host;
 let handler=site;
 const card=path.match(/^\/share\/(bg|en)\/([a-z]+)(?:\.html)?$/);
 const article=path.match(/^\/(bg|en)\/([a-z0-9-]+)$/);
 if(req.method==='POST'){
  if(!['/api/editor','/api/forecast','/api/site'].includes(path))return fail(405);
  if(req.headers.origin!==url.origin||req.headers['content-type']?.split(';')[0]!=='application/json')return fail(403);
  const raw=await request.text();
  if(raw.length>250000)return fail(413);
  try{req.body=JSON.parse(raw)}catch{return fail(400)}
 }else if(!['HEAD','GET'].includes(req.method))return fail(405);
 if(path==='/api/editor')handler=editor;
 else if(path==='/api/forecast'||card){
  handler=forecast;
  req.query={date:url.searchParams.get('date'),lang:card?.[1]||url.searchParams.get('lang'),card:card?.[2]};
 }else if(path==='/api/site'&&req.method==='POST'){}
 else if(path==='/sitemap.xml')req.query={view:'map'};
 else if(article)req.query={view:'page',lang:article[1],slug:article[2]};
 else if(['/','/index.html','/en','/en.html'].includes(path))req.query={view:'home',lang:path.startsWith('/en')?'en':'bg'};
 else return fail(404);
 let status=200;
 const res={
  setHeader(k,v){if(!/^(vercel-|cache-control)/i.test(k))headers.set(k,v)},
  status(n){status=n;return this},
  send(value){return new Response(req.method==='HEAD'?null:value,{status,headers})},
  json(value){headers.set('Content-Type','application/json');return this.send(JSON.stringify(value))},
  end(){return this.send(null)}
 };
 return handler(req,res);
}
