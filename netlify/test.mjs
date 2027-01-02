import {dispatch} from './dispatch.mjs';
import {randomBytes,createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const records=new Map(),store={
 getWithMetadata:k=>records.get(k),
 set(k,data,options){
  if(options.onlyIfNew?records.has(k):records.get(k)?.etag!==options.onlyIfMatch)return {modified:false};
  const etag=randomBytes(12).toString('hex');
  records.set(k,{etag,data});return {modified:true,etag};
 }
};
const origin='https://katerina-kafe-taro-test.netlify.app';
let cookie='';
async function call(path,body,status=200){
 const req=new Request(origin+path,{method:body?'POST':'GET',headers:{origin,cookie,'content-type':'application/json'},body:JSON.stringify(body)});
 const r=await dispatch(req,store,'5ab8853d-baea-423b-b3db-81e6b89c86b9');
 assert.equal(r.status,status,path);
 if(r.headers.has('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];
 return r.headers.get('content-type')?.includes('application/json')?r.json():r.text()
}
const code=randomBytes(24).toString('hex');
process.env.EDITOR_ACTIVATION=Date.now()+60000+':'+createHash('sha256').update(code).digest('hex');
const creds={email:'magkaterina@abv.bg',password:randomBytes(24).toString('hex')};
const read={action:'read'},api='/api/forecast?lang=bg',ed='/api/editor';
await call(api,read,401);
await call(ed,{action:'activate',code,recovery:randomBytes(24).toString('hex'),...creds});
let rec=await call(api,read);
const entries=Array(12).fill('Проба\nДве\nТри\nЧетири\nПет');
const draft=await call(api,{entries,action:'draft',version:rec.version});
assert.equal((await call(api)).entries,null);
await call(api,{entries,action:'publish',version:draft.version});
await call(api,{entries,action:'publish',version:draft.version},409);
assert.match(await call('/share/bg/leo.html'),/Проба/);
assert.match(await call('/'),/Проба/);
const catalog=await call('/api/site',read);
await call('/api/site',{version:catalog.version,action:'publish',lang:'bg',kind:'article',slug:'test',create:true,item:{title:'Тест',summary:'',body:'Проверка'}});
assert.match(await call('/bg/test'),/Проверка/);
for(const path of ['/','/en.html']){
 const html=await call(path);
 assert.match(html,/window.confirm/);assert.match(html,/formsubmit.app\/f\//);
 assert.equal(html.match(/class="service-card"/g).length,5);
 for(const [,js] of html.matchAll(/<script>([\s\S]*?)<\/script>/g))new Function(js);
}
await call(ed,{action:'logout'},204);
await call('/api/site',read,401);
await call(ed,{action:'login',...creds});
assert.equal((await call(ed,{action:'status'})).signedIn,true);
console.log('PASS');
