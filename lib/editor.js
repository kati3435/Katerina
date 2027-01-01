const { createHash, randomBytes, scrypt, timingSafeEqual } = require('node:crypto');
const derive = require('node:util').promisify(scrypt);
const address = 'magkaterina@abv.bg';
const origin = 'https://katerina-kafe-taro.vercel.app';
const file = 'editor/account-v1.json';
const name = '__Host-editor';
const digest = value => createHash('sha256').update(value).digest('hex');
const match = (a,b) => typeof a==='string' && typeof b==='string' &&
  timingSafeEqual(Buffer.from(digest(a)),Buffer.from(digest(b)));
const derivePassword = async (value,salt) => (await derive(value,salt,64,
  {N:131072,r:8,p:1,maxmem:192*1024*1024})).toString('hex');
function trusted(req) {
  return req.method==='POST' && req.headers.origin===origin &&
    req.headers.host===new URL(origin).host &&
    req.headers['content-type']?.split(';')[0]==='application/json';
}
function sessionHash(req) {
  const part=(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(name+'='));
  return part ? digest(part.slice(name.length+1)) : null;
}
async function read(storage) {
  const data=await storage.get(file,{access:'private',useCache:false});
  if(!data) return {account:null};
  return {account:await new Response(data.stream).json(),version:data.blob.etag};
}
async function write(storage,account,version) {
  if(account && !version && account.created) throw Error('Missing version');
  account.created=true;
  await storage.put(file,JSON.stringify(account),{
    access:'private',contentType:'application/json',addRandomSuffix:false,
    allowOverwrite:!!version,...(version?{ifMatch:version}:{})
  });
}
function active(account,hash) {
  return !!account?.sessions.some(s=>s.until>Date.now() && match(hash,s.hash));
}
async function canEdit(req,storage) {
  if(!trusted(req)) return false;
  const hash=sessionHash(req);
  if(!hash) return false;
  return active((await read(storage)).account,hash);
}
function cookie(res,token,seconds) {
  res.setHeader('Set-Cookie', name+'='+token+'; Path=/; Secure; HttpOnly; SameSite=Strict'+
    (seconds===undefined?'':'; Max-Age='+seconds));
}
async function authenticate(req,res,storage) {
  if(!trusted(req)) return res.status(403).end();
  const {action,email,password,code,recovery,remember}=req.body||{};
  const {account,version}=await read(storage);
  const hash=sessionHash(req);
  if(action==='status') return res.status(200).json({signedIn:active(account,hash),setup:!account});
  if(action==='logout') {
    if(active(account,hash)) {
      account.sessions=account.sessions.filter(s=>!match(s.hash,hash));
      await write(storage,account,version);
    }
    cookie(res,'',0);
    return res.status(204).end();
  }
  if(!['activate','login','recover'].includes(action)) return res.status(400).end();
  if(typeof email!=='string'||email.trim().toLowerCase()!==address) return res.status(401).end();
  if(typeof password!=='string'||password.length<15||password.length>256) return res.status(422).end();
  const now=Date.now();
  let next=account;
  if(action==='login'){
    if(!account) return res.status(401).end();
    const attempts=(account.attempts||[]).filter(t=>t>now-300000);
    if(attempts.length>=6) return res.status(429).end();
    if(!match(await derivePassword(password,account.salt),account.password)){
      await write(storage,{...account,attempts:[...attempts,now]},version);
      return res.status(401).end();
    }
  } else {
    if(typeof code!=='string'||code.length>128||!code.trim()) return res.status(401).end();
    if(action==='activate'){
      const [expiry,expected]=(process.env.EDITOR_ACTIVATION||'').split(':');
      if(account || !expected || !(Number(expiry)>now) || !match(expected,digest(code.trim())))
        return res.status(401).end();
    } else if(!account || !match(account.recovery,digest(code.trim()))) return res.status(401).end();
    if(typeof recovery!=='string'||!/^[a-f0-9]{48}$/.test(recovery)||recovery===code.trim()) return res.status(422).end();
    const salt=randomBytes(24).toString('hex');
    next={salt,password:await derivePassword(password,salt),recovery:digest(recovery),sessions:[]};
  }
  const token=randomBytes(32).toString('base64url');
  const duration=remember===true?30*86400:8*3600;
  next.attempts=[];
  next.sessions=next.sessions.filter(s=>s.until>now).slice(-4);
  next.sessions.push({hash:digest(token),until:now+duration*1000});
  await write(storage,next,version);
  cookie(res,token,remember===true?duration:undefined);
  return res.status(200).json({signedIn:true});
}
module.exports={canEdit,authenticate,trusted};
