// All quantities and prices are already present in the static Quarto output.
(() => {
  // The text labels are native radio controls. The diagram is a larger pointer target.
  const rate = document.querySelector('.ps-rate');
  if (rate && CSS.supports('selector(:has(input:checked))')) {
    rate.querySelectorAll('.ps-part').forEach(part => {
      part.addEventListener('click', () => {
        rate.querySelector('input[value="' + part.dataset.item + '"]').click();
      });
    });
    rate.classList.add('can-pick');
  }

  const demo = document.querySelector('.ps-bill');
  if (!demo) return;
  const one = selector => demo.querySelector(selector);
  const all = selector => Array.from(demo.querySelectorAll(selector));
  const views = [one('.ps-building'), one('.ps-detail')];
  const switches = all('.ps-switch button');
  const rows = all('.ps-row');
  const controls = all('.ps-mark, .ps-part');
  const live = one('.ps-live');
  const pick = one('.ps-pick');
  pick.hidden = false;
  let current = '1';

  function showDetail(detail) {
    views.forEach((view, i) => {
      const shown = i === Number(detail);
      view.toggleAttribute('hidden', !shown);
      switches[i].setAttribute('aria-pressed', shown);
    });
    one('.ps-reference').hidden = !detail;
    one('.ps-tally').classList.toggle('is-detail', detail);
  }

  function select(item, source) {
    current = item;
    const mark = source?.classList.contains('ps-mark') ? source : null;
    const row = rows.find(row => row.dataset.item === item);
    const calc = one('.ps-calculation[data-item="' + item + '"]');
    for (const control of [...rows, ...controls]) {
      control.setAttribute('aria-pressed', control.dataset.item === item);
      control.classList.toggle('is-point', control === mark);
    }
    for (const panel of all('.ps-totals, .ps-calculation')) {
      panel.hidden = panel.dataset.item !== item;
    }
    const label = mark ? mark.dataset.label : row.children[1].textContent;
    const price = Array.from(calc.querySelector('.ps-result').children, el => el.textContent).join(' = ');
    pick.firstElementChild.textContent = label;
    pick.lastElementChild.textContent = price;
    if (source) live.textContent = label + ' · ' + price;
  }

  // One tab stop per product per face. Arrow keys move between openings.
  for (const face of all('.ps-face')) {
    for (const row of rows) {
      const group = Array.from(face.querySelectorAll('[data-item="' + row.dataset.item + '"]'));
      group.forEach((mark, i) => {
        mark.tabIndex = i === 0 ? 0 : -1;
        mark.addEventListener('keydown', event => {
          const delta = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 1, ArrowUp: -1 }[event.key];
          if (!delta) return;
          event.preventDefault();
          const next = group[(i + delta + group.length) % group.length];
          mark.tabIndex = -1;
          next.tabIndex = 0;
          next.focus({ preventScroll: true });
        });
      });
    }
  }
  for (const control of controls) {
    if (control.classList.contains('ps-part')) control.tabIndex = 0;
    control.setAttribute('role', 'button');
    control.setAttribute('aria-label', control.dataset.label);
    control.addEventListener('click', () => select(control.dataset.item, control));
    control.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        select(control.dataset.item, control);
      }
    });
  }
  for (const row of rows) {
    row.disabled = false;
    row.addEventListener('click', () => {
      showDetail(false);
      select(row.dataset.item, row);
    });
  }
  switches.forEach((button, i) => button.addEventListener('click', () => {
    showDetail(i === 1);
    select(current);
  }));
  demo.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    if (views[1].contains(event.target)) switches[0].focus({ preventScroll: true });
    showDetail(false);
    select('1');
  });
  one('.ps-switch').hidden = false;
  one('.ps-help').hidden = false;
  showDetail(false);
  select('1');
  demo.classList.add('is-interactive');
})();
