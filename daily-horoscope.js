(() => {
  const signs = document.querySelector('.daily-signs');
  const readings = document.querySelectorAll('#daily-reading article');
  const share = document.querySelector('.daily-share');
  const copy = share.querySelector('button');
  const status = share.querySelector('[role=status]');
  const fallback = share.querySelector('input');
  const english = document.documentElement.lang === 'en';
  const label = copy.textContent;
  const section = document.querySelector('#dneven-horoskop');
  const time = section.querySelector('time');
  const formatter = new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Sofia'});
  const display = new Intl.DateTimeFormat(english?'en-GB':'bg-BG',{dateStyle:'long',timeZone:'UTC'});
  const today = () => formatter.format(new Date());
  const shift = (day,n) => new Date(Date.parse(day)+n*86400000).toISOString().slice(0,10);
  let base = today(), offset = 0, sequence = 0, selected = 0;
  const sourceDate = time.dateTime;
  const original = Array.from(readings,entry=>entry.querySelector('p').innerHTML);
  const requestedDate = new URLSearchParams(location.search).get('date');
  if(requestedDate===shift(base,-1)) offset=-1;
  if(requestedDate===shift(base,1)) offset=1;
  const days = document.createElement('div');
  days.className = 'daily-days';
  days.setAttribute('role','group');
  days.setAttribute('aria-label',english?'Forecast date':'Дата на прогнозата');
  const message = document.createElement('p');
  message.className = 'daily-message';
  message.setAttribute('role','status');
  time.after(days,message);
  const labels = english?['Yesterday','Today','Tomorrow']:['Вчера','Днес','Утре'];
  labels.forEach((text,i)=>{
    const button=document.createElement('button');
    button.type='button';
    button.textContent=text;
    button.addEventListener('click',()=>{
      offset=i-1;
      syncURL();
      loadDay();
    });
    days.append(button);
  });
  function syncURL(){
    const url=new URL(location.href);
    url.hash=readings[selected].id;
    if(offset) url.searchParams.set('date',shift(base,offset));
    else url.searchParams.delete('date');
    history.replaceState(history.state,'',url);
  }
  const language=document.querySelector('.language-switch');
  language.addEventListener('click',()=>{
    const url=new URL(language.href);
    if(offset && (location.hash.startsWith('#horoscope-') || location.hash==='#dneven-horoskop')){
      url.searchParams.set('date',shift(base,offset));
    } else url.searchParams.delete('date');
    language.href=url.href;
  });

  async function loadDay(quiet=false){
    const id=++sequence, date=shift(base,offset);
    time.dateTime=date;
    time.textContent=display.format(new Date(date));
    Array.from(days.children).forEach((b,i)=>b.setAttribute('aria-pressed',String(i===offset+1)));
    if(!quiet){
      share.hidden=true;
      readings.forEach(r=>r.querySelector('p').hidden=true);
      message.textContent=english?'Loading…':'Зареждане…';
    }
    let entries, failed=false;
    try {
      const response=await fetch('/api/forecast?lang='+(english?'en':'bg')+'&date='+date,{cache:'no-store'});
      const data=await response.json();
      if(id!==sequence) return;
      if(data.today && data.today!==base){
        base=data.today;
        return loadDay();
      }
      if(!response.ok || data.date!==date) throw Error();
      entries=data.entries;
    } catch {
      if(id!==sequence || quiet) return;
      failed=true;
    }
    const fallback=failed && date===sourceDate;
    const available=!!entries || fallback;
    readings.forEach((r,i)=>{
      const p=r.querySelector('p');
      p.hidden=!available;
      if(fallback) p.innerHTML=original[i];
      if(!entries) return;
      p.replaceChildren();
      entries[i].split('\n').forEach((line,n)=>{
        if(n) p.append(document.createElement('br'));
        p.append(document.createTextNode(line));
      });
    });
    message.textContent=available?'':failed?
      (english?'Unable to load the forecast. Please try again.':'Не успяхме да заредим прогнозата. Опитайте отново.'):
      (english?'No forecast has been published for this date yet.':'Все още няма публикувана прогноза за тази дата.');
    share.hidden=!available;
    if(!quiet) selectSign(selected);
  }
  let lastCheck=Date.now();
  function checkDay(){
    if(document.hidden) return;
    if(today()!==base){
      base=today();
      if(location.hash.startsWith('#horoscope-')) syncURL();
      loadDay();
    } else if(Date.now()-lastCheck>=300000){
      lastCheck=Date.now();
      loadDay(true);
    }
  }
  setInterval(checkDay,30000);
  document.addEventListener('visibilitychange',checkDay);
  let directLink;
  function selectSign(index) {
    selected=index;
    const article = readings[index];
    const slug = article.id.slice('horoscope-'.length);
    const path = '/share/' + (english ? 'en' : 'bg') + '/' + slug + '.html' + (offset?'?date='+shift(base,offset):'');
    directLink = new URL(path, document.querySelector('link[rel="canonical"]').href).href;
    copy.setAttribute('aria-label', label + ' · ' + article.querySelector('h3').textContent);
    status.textContent = '';
    fallback.hidden = true;
    try { sessionStorage.setItem('daily-sign', String(index)); } catch (_) {}

    readings.forEach((entry, i) => {
      entry.hidden = i !== index;
      signs.children[i].setAttribute('aria-pressed', String(i === index));
    });
  }
  readings.forEach((entry, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-controls', 'daily-reading');
    const symbol = document.createElement('span');
    symbol.setAttribute('aria-hidden', 'true');
    symbol.textContent = String.fromCodePoint(0x2648 + i, 0xfe0e);
    button.append(symbol, entry.querySelector('h3').textContent);
    button.addEventListener('click', () => {
      selectSign(i);
      syncURL();
    });
    signs.append(button);
  });
  let initial = 0;
  try {
    const saved = Number(sessionStorage.getItem('daily-sign'));
    if (Number.isInteger(saved) && saved >= 0 && saved < readings.length) initial = saved;
  } catch (_) { /* Storage is optional. */ }
  function linkedSign() {
    return Array.from(readings).findIndex(article => location.hash === '#' + article.id);
  }
  const requested = linkedSign();
  selectSign(requested < 0 ? initial : requested);
  window.addEventListener('hashchange', () => {
    const index = linkedSign();
    if (index < 0) return;
    selectSign(index);
    readings[index].scrollIntoView({ block: 'start' });
  });

  loadDay();
  copy.addEventListener('click', async () => {
    const url = directLink;
    try {
      await navigator.clipboard.writeText(url);
      if (directLink !== url) return;
      fallback.hidden = true;
      status.textContent = english ? 'Link copied!' : 'Линкът е копиран!';
    } catch (_) {
      if (directLink !== url) return;
      status.textContent = english ? 'Copy the selected link below.' : 'Копирайте маркирания линк по-долу.';
      fallback.value = url;
      fallback.hidden = false;
      fallback.focus();
      fallback.select();
    }
  });

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        entry.target.classList.toggle('is-visible', entry.intersectionRatio >= 0.25);
      }
    }, { threshold: 0.25 });
    const artwork = new Image();
    artwork.onload = () => {
      readings.forEach(entry => observer.observe(entry.querySelector('.daily-portrait')));
    };
    artwork.src = 'zodiac.webp?v=2';
  }
})();
