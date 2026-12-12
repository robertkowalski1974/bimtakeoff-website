// Keep the full Quarto navigation, language switcher and search in the header.
(() => {
  const bar = document.querySelector('#quarto-header .navbar');
  const brand = bar?.querySelector('.navbar-brand-container');
  if (!brand) return;
  let links = document.querySelector('.home-shortcuts');
  if (!links) {
    // All secondary pages use the same local home and enquiry destinations.
    const pl = document.documentElement.lang.startsWith('pl');
    const home = new URL(pl ? '../pl/' : '../', document.currentScript.src);
    const titles = pl ? ['Przykład', 'Realizacje', 'Usługi', 'O mnie']
      : ['Sample takeoff', 'Projects', 'Services', 'Practice'];
    links = document.createElement('div');
    links.className = 'home-shortcuts';
    ['example', 'projects', 'services', 'practice'].forEach((id, i) => {
      const link = document.createElement('a');
      link.className = 'no-external';
      link.href = home + '#' + id;
      link.textContent = titles[i];
      links.append(link);
    });
    const action = document.createElement('a');
    action.className = 'ask cta-primary no-external';
    action.href = document.querySelector('.send-form') ? (pl ? '#formularz' : '#enquiry-form')
      : new URL(pl ? 'kontakt.html' : 'contact.html', home);
    action.textContent = pl ? 'Wyślij projekt ' : 'Send drawings ';
    const arrow = document.createElement('i');
    arrow.setAttribute('aria-hidden', 'true');
    arrow.textContent = '↗';
    action.append(arrow);
    links.append(action);
  }
  bar.classList.remove('navbar-expand-lg');
  bar.classList.add('home-bar');
  bar.dataset.bsTheme = 'light';
  brand.after(links);
  const toggle = bar.querySelector('.navbar-toggler');
  const collapse = bar.querySelector('#navbarCollapse');
  function closeMenu() {
    if (collapse.classList.contains('show')) toggle.click();
  }
  links.addEventListener('click', closeMenu);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && collapse.classList.contains('show')) {
      closeMenu();
      toggle.focus();
    }
  });
  document.addEventListener('click', event => {
    if (!bar.contains(event.target)) closeMenu();
  });
})();
