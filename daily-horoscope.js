(() => {
  const signs = document.querySelector('.daily-signs');
  const readings = document.querySelectorAll('#daily-reading article');
  const share = document.querySelector('.daily-share');
  const copy = share.querySelector('button');
  const status = share.querySelector('[role=status]');
  const fallback = share.querySelector('input');
  const english = document.documentElement.lang === 'en';
  const label = copy.textContent;
  let directLink;
  function selectSign(index) {
    const article = readings[index];
    const slug = article.id.slice('horoscope-'.length);
    const path = '/share/' + (english ? 'en' : 'bg') + '/' + slug + '.html';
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
      history.replaceState(history.state, '', '#' + entry.id);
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

  share.hidden = false;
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
