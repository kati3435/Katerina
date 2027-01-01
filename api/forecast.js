const {today,valid,allowed,initial,update,card,seed}=require('../lib/calendar');
const {canEdit,trusted}=require('../lib/editor');
const file=(lang,date)=>'forecasts/'+lang+'/'+date+'.json';

async function read(storage, lang,date) {
  const result=await storage.get(file(lang,date),{access:'private',useCache:false});
  if(!result) return initial(lang,date);
  const data=await new Response(result.stream).json();
  return {...data,version:result.blob.etag};
}

module.exports=async function handler(req,res) {
  res.setHeader('Cache-Control','private, no-store');
  const {lang,card:slug}=req.query;
  const now=today();
  let date=req.query.date || now;
  const admin=req.method==='POST';
  if(!admin && !['GET','HEAD'].includes(req.method)) return res.status(405).end();
  if(admin && !trusted(req)) return res.status(401).end();
  if(!['bg','en'].includes(lang) || !valid(date)) return res.status(400).end();
  if(slug && !seed[lang].some(item=>item.slug===slug)) return res.status(404).end();
  if(!admin && !allowed(date,now)){
    if(slug) date=now;
    else return res.status(404).json({today:now});
  }
  const showCard=lines=>{res.setHeader('Content-Type','text/html; charset=utf-8');return res.status(200).send(card(lang,slug,date,lines,date!==now));};
  try {
    const storage=await import('@vercel/blob');
    if(admin && !await canEdit(req,storage)) return res.status(401).end();
    const record=await read(storage,lang,date);
    if(!admin){
      if(slug) return showCard(record.published);
      return res.status(200).json({today:now,date,entries:record.published});
    }
    const {action,entries,version}=req.body || {};
    if(action==='read') return res.status(200).json(record);
    if(version!==record.version) return res.status(409).end();
    const next=update(record,action,entries);
    if(!next) return res.status(422).end();
    const saved=await storage.put(file(lang,date),JSON.stringify(next),{
      access:'private',contentType:'application/json',addRandomSuffix:false,
      allowOverwrite:Boolean(version),...(version?{ifMatch:version}:{})
    });
    return res.status(200).json({...next,version:saved.etag});
  } catch(error) {
    if(!admin && slug) return showCard(null);
    if(error.name==='BlobPreconditionFailedError'||/already exists/i.test(error.message)) return res.status(409).end();
    console.error('Forecast storage error',error.name);
    return res.status(503).end();
  }
};
