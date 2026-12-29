'use strict';
const $=id=>document.getElementById(id);
const names={
  bg:'Овен Телец Близнаци Рак Лъв Дева Везни Скорпион Стрелец Козирог Водолей Риби'.split(' '),
  en:'Aries Taurus Gemini Cancer Leo Virgo Libra Scorpio Sagittarius Capricorn Aquarius Pisces'.split(' ')
};
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Sofia'}).format(new Date());
const display=(date,options={dateStyle:'long'})=>new Intl.DateTimeFormat('bg-BG',{...options,timeZone:'UTC'}).format(new Date(date));
let key='', date=today(), lang='bg', record, dirty=false, busy=false;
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
  document.querySelectorAll('button,input,select,textarea').forEach(el=>el.disabled=true);
  message(action==='read'?'Зареждане…':'Запазване…');
  try{
    const body=action==='read'?{action}:{action,version:record.version,entries:entries()};
    const result=await fetch('/api/forecast?date='+d+'&lang='+l,{
      method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
      body:JSON.stringify(body)
    });
    if(!result.ok) throw Error(({
      401:'Невалиден ключ за достъп.',
      409:'Има по-нова версия. Копирайте промените си преди да заредите отново.',
      422:'Попълнете точно пет непразни реда за всеки знак.'
    })[result.status] || 'Заявката не успя. Опитайте отново.');
    record=await result.json();
    date=d;lang=l;
    render();
    message(action==='read'?'':'Готово за '+display(date)+' · '+$('state').textContent);
  }catch(error){
    message(error.message);
    if(!record) key='';
  }finally{
    $('date').value=date;$('lang').value=lang;
    document.querySelectorAll('button,input,select,textarea').forEach(el=>el.disabled=false);
    busy=false;
  }
}
function load(d,l){
  if(d && $('date').validity.valid && discard()) request('read',d,l);
  else {$('date').value=date;$('lang').value=lang;}
}
$('login').onsubmit=e=>{
  e.preventDefault();key=$('key').value.trim();$('key').value='';request('read');
};
$('logout').onclick=()=>{
  if(!discard()) return;
  dirty=false;key='';record=null;
  $('fields').replaceChildren();
  location.reload();
};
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
