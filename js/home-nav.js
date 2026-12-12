// Keep the full Quarto navigation, language switcher and search in the header.
(() => {
  const bar = document.querySelector('#quarto-header .navbar');
  const brand = bar?.querySelector('.navbar-brand-container');
  const links = document.querySelector('.home-shortcuts');
  if (!brand || !links) return;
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
