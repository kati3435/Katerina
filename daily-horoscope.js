(() => {
  const signs = document.querySelector('.daily-signs');
  const readings = document.querySelectorAll('#daily-reading article');
  function selectSign(index) {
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
      try {
        sessionStorage.setItem('daily-sign', String(i));
        // Preserve the section on language changes even after manual scrolling.
        if (location.hash !== '#dneven-horoskop') {
          history.replaceState(history.state, '', '#dneven-horoskop');
        }
      } catch (_) { /* Selection still works without browser storage. */ }
    });
    signs.append(button);
  });
  let initial = 0;
  try {
    const saved = Number(sessionStorage.getItem('daily-sign'));
    if (Number.isInteger(saved) && saved >= 0 && saved < readings.length) initial = saved;
  } catch (_) { /* Storage is optional. */ }
  selectSign(initial);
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
