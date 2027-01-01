'use strict';
const $=id=>document.getElementById(id);
let records=[],version='',kind='article',lang='bg',slug='',dirty=false,busy=false;
const saved=()=>records.find(p=>p.lang===lang&&p.slug===slug);
const message=s=>$('status').textContent=s;
const notice='Имате незапазени промени. Да продължа ли без запис?';
const fixed=['coffee-question','coffee-full','tarot-question','tarot-love','coffee-tarot'];
function render(){
  $('panel').hidden=false;
  $('kind').value=kind;$('lang').value=lang;
  $('list').replaceChildren(new Option('+ Нова публикация',''));
  for(const p of records.filter(p=>p.lang===lang&&p.kind===kind)){
    const state=p.published?(p.draft?'Публикувано + чернова':'Публикувано'):'Чернова';
    $('list').add(new Option(state+' · '+(p.draft||p.published).title,p.slug));
  }
  $('list').value=slug;
  const entry=saved(),data=entry?.draft||entry?.published||{};
  $('cost').hidden=kind!=='service';
  $('prefix').textContent='/'+lang+'/';
  $('help').textContent=kind==='dream'?'Новите тълкувания се добавят към оригиналните 122 символа и се откриват чрез търсачката.':
    kind==='service'?'Изберете услуга от списъка, за да промените цената ѝ в сайта и формуляра.':'Статиите се показват под услугите на началната страница.';
  $('slug').value=slug;$('slug').readOnly=!!slug;
  for(const id of ['title','body','summary','price'])$(id).value=data[id]??'';
  $('photo').checked=!!data.photo;
  $('withdraw').hidden=!entry?.published||fixed.includes(slug);
  $('open').hidden=!entry?.published;
  $('open').href=fixed.includes(slug)&&!entry?.published?.body?(lang==='bg'?'/':'/en.html')+'#uslugi':'/'+lang+'/'+slug;
  dirty=false;
}
const translit=s=>s.toLowerCase().replace(/[а-я]/g,c=>['a','b','v','g','d','e','zh','z','i','y','k','l','m','n','o','p','r','s','t','u','f','h','ts','ch','sh','sht','a','y','yu','ya'][c.charCodeAt(0)-1072]).replace(/[^a-z0-9]+/g,'-').slice(0,85).replace(/^-|-$/g,'');
function values(){
 return {title:$('title').value.trim(),summary:$('summary').value.trim(),body:$('body').value.trim(),price:$('price').value,photo:$('photo').checked};
}
async function request(action){
 if(busy)return;
 const item=values(),id=slug||$('slug').value.trim()||translit(item.title);
 if(action!=='read'&&(!item.title||!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)))return message('Въведете заглавие и валиден адрес.');
 if(action==='publish'&&!confirm('Да публикувам ли „'+item.title+'“ ('+lang.toUpperCase()+')?'))return;
 if(action==='withdraw'&&(dirty||saved().draft||!confirm('Да преместя ли публикацията в чернови?'))){
    if(dirty||saved().draft)message('Има промени. Първо ги публикувайте или запазете копие и заредете отново.');
    return;
 }
 busy=true;$('panel').inert=true;
 try{
  const res=await fetch('/api/site',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,kind,lang,slug:id,item,version,create:!slug})});
  if(res.status===401){
    message('Влезте през „Панел и хороскопи“ в нов прозорец, след което опитайте отново.');
    return;
  }
  if(!res.ok)throw Error(({409:'Друга промяна е запазена. Копирайте текста и презаредете.',422:'Проверете дали адресът е свободен, текстът е попълнен и услугите имат описание и положителна цена.',413:'Достигнат е лимитът за съдържание.'})[res.status]||'Записът не успя. Опитайте отново.');
  const result=await res.json();records=result.records;version=result.version;
  if(action!=='read')slug=id;
  render();
  message(action==='read'?'':action==='draft'?'Черновата е запазена.':action==='withdraw'?'Публикацията е свалена.':'Публикувано. Опреснете сайта след около минута.');
 }catch(e){message(e.message);}
 finally{busy=false;$('panel').inert=false;}
}
for(const id of ['kind','lang','list'])$(id).onchange=()=>{
 if(dirty&&!confirm(notice)){$(id).value=({kind,lang,list:slug})[id];return;}
 kind=$('kind').value;lang=$('lang').value;slug=id==='list'?$('list').value:'';render();message('');
};
for(const id of ['title','body','summary','price','photo','slug'])$(id).oninput=()=>{dirty=true;message('Незапазени промени.');};
$('title').onblur=()=>{if(!$('slug').value)$('slug').value=translit($('title').value);};
window.addEventListener('beforeunload',event=>{if(dirty){event.preventDefault();event.returnValue='';}});
for(const action of ['draft','publish','withdraw'])$(action).onclick=()=>request(action);
$('preview').onclick=()=>{
 const item=values();
 $('previewTitle').textContent=item.title;
 $('previewText').textContent=[item.summary,item.body,kind==='service'?item.price+' €':''].filter(Boolean).join('\n\n');
 $('modal').showModal();
};
$('close').onclick=()=>$('modal').close();
request('read');
