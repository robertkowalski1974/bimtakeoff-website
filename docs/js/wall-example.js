document.querySelectorAll('.wall-example').forEach((example) => {
  const door = example.querySelector('.wall-door');
  const help = example.querySelector('.wall-help');
  const state = example.querySelector('.wall-state');
  const amount = example.querySelector('.wall-amount strong');
  const equation = example.querySelector('.wall-equation');
  const { wallWidth, wallHeight, doorWidth, doorHeight } = example.dataset;
  const grossArea = (Number(wallWidth) * Number(wallHeight)) / 1e6;
  const doorArea = (Number(doorWidth) * Number(doorHeight)) / 1e6;
  const areaFormat = new Intl.NumberFormat(example.lang, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  const deduction = equation.querySelector('span');
  const netEquation = Array.from(equation.childNodes);
  deduction.textContent = '− ' + areaFormat.format(doorArea);

  door.addEventListener('click', () => {
    const deductOpening = door.getAttribute('aria-pressed') === 'false';
    const billArea = areaFormat.format(grossArea - (deductOpening ? doorArea : 0));
    const gross = areaFormat.format(grossArea);

    door.setAttribute('aria-pressed', String(deductOpening));
    example.dataset.wallView = deductOpening ? 'net' : 'gross';
    state.textContent = deductOpening ? state.dataset.wallNet : state.dataset.wallGross;
    amount.textContent = billArea;
    if (deductOpening) {
      equation.replaceChildren(...netEquation);
    } else {
      equation.textContent = `${areaFormat.format(wallWidth / 1000)} m × ${areaFormat.format(wallHeight / 1000)} m = ${gross} m²`;
    }
  });

  door.hidden = false;
  help.hidden = false;
});
