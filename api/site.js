const pub=require('../lib/publications');
const {today,initial}=require('../lib/calendar');
const {canEdit}=require('../lib/editor');
const file='editor/publications-v1.json';
module.exports=async function handler(req,res){
  res.setHeader('Cache-Control','private, no-store');
  const admin=req.method==='POST';
  if(!admin&&!['HEAD','GET'].includes(req.method))return res.status(405).end();
  try{
    const storage=await import('@vercel/blob');
    if(admin && !await canEdit(req,storage))return res.status(401).end();
    const data=await storage.get(file,{access:'private',useCache:false});
    const records=data?pub.migrate(await new Response(data.stream).json()):pub.initial();
    let version=data?data.blob.etag:'';
    if(admin){
      const input=req.body||{};
      if(input.action!=='read'){
        if(input.version!==version)return res.status(409).end();
        if(!pub.change(records,input))return res.status(422).end();
        const text=JSON.stringify(records);
        if(Buffer.byteLength(text)>2000000)return res.status(413).end();
        const saved=await storage.put(file,text,{access:'private',addRandomSuffix:false,
          contentType:'application/json',allowOverwrite:Boolean(version),...(version?{ifMatch:version}:{})});
        version=saved.etag;
      }
      return res.status(200).json({records,version});
    }
    const items=pub.visible(records);
    const {view,lang,slug}=req.query;
    let result;
    if(view==='map')result=pub.sitemap(items);
    else if(view==='home'&&['bg','en'].includes(lang)){
      const date=today();
      const daily=await storage.get('forecasts/'+lang+'/'+date+'.json',{access:'private',useCache:false});
      const record=daily?await new Response(daily.stream).json():initial(lang,date);
      result=pub.currentForecast(pub.homepage(lang,items),lang,date,record.published);
    }
    else if(view==='page'){
      const item=items.find(p=>p.lang===lang&&p.slug===slug);
      if(item) result=pub.detail(item,items);
    }
    if(!result)return res.status(404).end();
    res.setHeader('Content-Type',view==='map'?'application/xml; charset=utf-8':'text/html; charset=utf-8');
    res.setHeader('Cache-Control','public, max-age=0, must-revalidate');
    res.setHeader('Vercel-CDN-Cache-Control','public, s-maxage=60, stale-while-revalidate=30');
    return res.status(200).send(result);
  }catch(error){
    if(error.name==='BlobPreconditionFailedError'||/already exists/i.test(error.message))return res.status(409).end();
    console.error('Content unavailable',error.name);
    if(!admin&&req.query.view==='home'&&['bg','en'].includes(req.query.lang)){
      res.setHeader('Content-Type','text/html; charset=utf-8');
      const html=pub.currentForecast(pub.homepage(req.query.lang,pub.visible(pub.initial())),req.query.lang,today(),null);
      return res.status(503).send(html.replace(/<div class="services-grid">[\s\S]*?<\/section>/,'</section>')
        .replace('<form id="order-form"','<form hidden id="order-form"').replace('<select id="service-select"','<select disabled id="service-select"'));
    }
    return res.status(503).end();
  }
};
