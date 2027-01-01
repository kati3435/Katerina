'use strict';
const $=id=>document.getElementById(id);
const names={
  bg:'Овен Телец Близнаци Рак Лъв Дева Везни Скорпион Стрелец Козирог Водолей Риби'.split(' '),
  en:'Aries Taurus Gemini Cancer Leo Virgo Libra Scorpio Sagittarius Capricorn Aquarius Pisces'.split(' ')
};
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Sofia'}).format(new Date());
const display=(date,options={dateStyle:'long'})=>new Intl.DateTimeFormat('bg-BG',{...options,timeZone:'UTC'}).format(new Date(date));
let date=today(), lang='bg', record, dirty=false, busy=false;
const entries=()=>Array.from($('fields').querySelectorAll('textarea'),el=>el.value);
const message=text=>$('status').textContent=text;
const discard=()=>!dirty || confirm('Имате незапазени промени. Да продължа ли без запазване?');
window.addEventListener('beforeunload',event=>{
  if(dirty){event.preventDefault();event.returnValue='';}
});
function render(){
  $('login').hidden=true;
  $('panel').hidden=$('logout').hidden=false;
  $('date').value=date;
  $('lang').value=lang;
  $('heading').textContent=display(date)+' · '+$('lang').selectedOptions[0].textContent;
  $('state').textContent=(record.published?(date>today()?'Насрочена':date<today()?'Архив':'Публикувана'):'Няма публикация')+
    (record.draft?' · Отворена е запазената чернова.':'');
  $('publish').textContent=date>today()?'Насрочи':date<today()?'Запази в архива':'Публикувай';
  $('withdraw').hidden=!record.published;
  $('week').replaceChildren();
  for(let n=-1;n<=7;n++){
    const day=new Date(Date.parse(today())+86400000*n).toISOString().slice(0,10);
    const button=document.createElement('button');
    button.textContent=n===0?'Днес':display(day,{day:'2-digit',month:'2-digit'});
    button.setAttribute('aria-pressed',String(day===date));
    button.onclick=()=>load(day,lang);
    $('week').append(button);
  }
  $('fields').replaceChildren();
  $('sign').replaceChildren();
  names[lang].forEach((name,i)=>{
    const label=document.createElement('label');
    const area=document.createElement('textarea');
    area.rows=8; area.maxLength=4000; area.lang=lang;
    area.value=(record.draft || record.published || [])[i] || '';
    const count=document.createElement('small');
    const update=()=>count.textContent=' · '+area.value.split('\n').filter(x=>x.trim()).length+'/5';
    area.oninput=()=>{dirty=true;update();message('Имате незапазени промени.');};
    update();
    label.append(name,count,area);
    $('fields').append(label);
    $('sign').add(new Option(name,i));
  });
  dirty=false;
}
async function request(action,d=date,l=lang){
  if(busy) return;
  busy=true;
  $('panel').querySelectorAll('button,input,select,textarea').forEach(el=>el.disabled=true);
  message(action==='read'?'Зареждане…':'Запазване…');
  try{
    const body=action==='read'?{action}:{action,version:record.version,entries:entries()};
    const result=await fetch('/api/forecast?date='+d+'&lang='+l,{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify(body)
    });
    if(result.status===401) setMode("login");
    if(!result.ok) throw Error(({
      401:'Влезте отново, за да запазите промените си.',
      409:'Има по-нова версия. Копирайте промените си преди да заредите отново.',
      422:'Попълнете точно пет непразни реда за всеки знак.'
    })[result.status] || 'Заявката не успя. Опитайте отново.');
    record=await result.json();
    date=d;lang=l;
    render();
    message(action==='read'?'':'Готово за '+display(date)+' · '+$('state').textContent);
  }catch(error){
    message(error.message);
    if(!record && $('login').hidden) setMode('login');
  }finally{
    $('date').value=date;$('lang').value=lang;
    $('panel').querySelectorAll('button,input,select,textarea').forEach(el=>el.disabled=false);
    busy=false;
  }
}
function load(d,l){
  if(d && $('date').validity.valid && discard()) request('read',d,l);
  else {$('date').value=date;$('lang').value=lang;}
}
let mode='login';
const api=async payload=>{
  const response=await fetch('/api/editor',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify(payload),cache:'no-store'});
  if(!response.ok) throw Error(({
    401:mode==='login'?'Проверете имейла и паролата.':'Проверете имейла и кода. Кодът може да е използван или изтекъл.',
    409:'Друга промяна е запазена. Презаредете страницата.',
    422:'Паролата трябва да съдържа поне 15 знака.',
    429:'Твърде много опити. Опитайте отново след 5 минути.'
  })[response.status] || 'Входът е временно недостъпен. Презаредете страницата.');
  return response.status===204?{}:response.json();
};
function setMode(next){
  mode=next;
  const login=mode==='login', first=mode==='activate';
  $('login').hidden=false;
  $('credentials').disabled=false;
  $('codeRow').hidden=$('confirmRow').hidden=login;
  $('code').disabled=$('repeat').disabled=login;
  $('code').required=$('repeat').required=!login;
  $('password').value=$('repeat').value=$('code').value='';
  $('password').autocomplete=login?'current-password':'new-password';
  $('passwordLabel').textContent=login?'Парола':'Нова парола · поне 15 знака';
  $('loginTitle').textContent=login?'Вход за редактор':first?'Първи вход':'Нова парола';
  $('codeLabel').textContent=first?'Еднократен код за активиране':'Резервен код';
  $('hint').textContent=login?'Влезте с имейла и паролата за хороскопите.':first?
    'Въведете кода от личния файл за активиране и изберете парола за панела.':
    'Използвайте резервния код, който запазихте при настройката. Смяната на паролата ще прекрати всички стари сесии.';
  $('forgot').hidden=first;
  $('forgot').textContent=login?'Забравена парола':'Към входа';
  $('submit').textContent=login?'Вход':first?'Създай парола':'Смени паролата';
}
$('forgot').onclick=()=>{message('');setMode(mode==='login'?'recover':'login');};
$('login').onsubmit=async e=>{
  e.preventDefault();
  if($('credentials').disabled) return;
  if(mode!=='login' && $('password').value!==$('repeat').value){
    message('Паролите не съвпадат.');return;
  }
  const recovery=mode==='login'?undefined:Array.from(crypto.getRandomValues(new Uint8Array(24)),
    b=>b.toString(16).padStart(2,'0')).join('');
  $('credentials').disabled=true;
  message('Проверка…');
  try{
    await api({action:mode,email:$('email').value,password:$('password').value,
      code:$('code').value.trim(),recovery,remember:$('remember').checked});
    $('login').reset();
    $('login').hidden=true;
    message('');
    if(recovery){
      $('backup').hidden=false;
      $('recovery').textContent=recovery;
      dirty=true;
    }else resume();
  }catch(error){message(error.message);}
  finally{$('credentials').disabled=false;}
};
$('copyCode').onclick=async()=>{
  try{
    await navigator.clipboard.writeText($('recovery').textContent);
    $('copyMessage').textContent='Кодът е копиран. Запазете го на сигурно място.';
  }catch{$('copyMessage').textContent='Маркирайте кода и го копирайте ръчно.';}
};
$('continue').onclick=()=>{
  dirty=false;
  $('recovery').textContent='';
  $('backup').hidden=true;
  resume();
};
function resume(){
  $('login').hidden=true;
  $('logout').hidden=false;
  if(!record) request('read');
  else message('Влязохте отново. Можете да запазите промените си.');
}
$('logout').onclick=async()=>{
  if(!discard()) return;
  try{
    await api({action:'logout'});
    dirty=false;record=null;
    $('fields').replaceChildren();
    $('panel').hidden=true;
    location.reload();
  }catch{message('Не успяхме да Ви отпишем. Опитайте отново.');}
};
api({action:'status'}).then(data=>{
  if(data.signedIn) resume();
  else setMode(data.setup?'activate':'login');
}).catch(error=>{$('hint').textContent=error.message;});
$('date').onchange=()=>load($('date').value,lang);
$('lang').onchange=()=>load(date,$('lang').value);
$('reload').onclick=()=>load(date,lang);
$('draft').onclick=()=>request('draft');
$('publish').onclick=()=>{
  const bad=entries().findIndex(s=>s.split('\n').filter(x=>x.trim()).length!==5);
  if(bad!==-1){
    message(names[lang][bad]+' изисква точно пет непразни реда.');
    $('fields').querySelectorAll('textarea')[bad].focus();return;
  }
  if(confirm('Потвърждавате ли публикуване за '+$('heading').textContent+'?')) request('publish');
};
$('withdraw').onclick=()=>{
  if(dirty){message('Първо запазете промените като чернова.');return;}
  if(confirm('Да сваля ли публикацията за '+$('heading').textContent+'? Запазената чернова има предимство пред публикувания текст.')) request('withdraw');
};
function preview(){
  const i=Number($('sign').value);
  $('previewDate').textContent=names[lang][i]+' · '+display(date);
  $('portrait').style.backgroundPosition=(i%4*100/3)+'% '+(Math.floor(i/4)*50)+'%';
  $('sample').textContent=entries()[i] || 'Няма текст за тази зодия.';
}
$('preview').onclick=()=>{preview();$('modal').showModal();};
$('sign').onchange=preview;
$('close').onclick=()=>$('modal').close();
