// The calculator stores the visitor's scenario before the enquiry form opens.
// Use that snapshot for the report. Never substitute sample amounts for a missing result.
(() => {
  const root = document.querySelector('.roi-report');
  if (!root) return;
  const pl = document.documentElement.lang.startsWith('pl');
  const t = (en, polish) => pl ? polish : en;
  const locale = t('en-GB', 'pl-PL');
  const calculator = t('roi-calculator.html', 'kalkulator-roi.html');
  const contact = t('../contact.html', '../kontakt.html');
  const report = root.querySelector('#report-content');
  const loading = root.querySelector('.loading-state');
  const types = {
    residential: t('Residential', 'Budownictwo mieszkaniowe'),
    commercial: t('Commercial', 'Obiekt komercyjny'),
    industrial: t('Industrial', 'Obiekt przemysłowy'),
    thermal: t('Thermal modernisation', 'Termomodernizacja'),
    infrastructure: t('Infrastructure', 'Infrastruktura'),
    mixed: t('Mixed use', 'Zabudowa mieszana')
  };
  const periods = {
    quick: t('1–2 weeks', '1–2 tygodnie'),
    standard: t('4–6 weeks', '4–6 tygodni'),
    detailed: t('8–12 weeks', '8–12 tygodni')
  };
  const headings = [
    t('Return on investment', 'Zwrot z inwestycji'),
    t('Your assumptions', 'Twoje założenia'),
    t('Where savings arise', 'Źródła oszczędności'),
    t('How to read the result', 'Jak odczytać wynik'),
    t('Plan the takeoff', 'Zaplanuj przedmiar')
  ];
  const parts = [
    ['timeSavings', t('Estimating time', 'Czas kosztorysowania')],
    ['accuracySavings', t('Cost variance', 'Odchylenie kosztów')],
    ['reworkSavings', t('Rework', 'Poprawki')],
    ['changeOrderSavings', t('Changes to scope', 'Zmiany zakresu')]
  ];
  let data;
  try {
    data = JSON.parse(localStorage.getItem('bimtakeoff_calculator_data'));
  } catch {
    // The browser may block storage or contain an incomplete prior report.
  }
  if (!data || !Number.isFinite(data.projectValue) || data.projectValue <= 0 ||
      ![data.savings, data.roi, data.variance, data.breakdown?.bimCost].every(Number.isFinite) ||
      !parts.every(([key]) => Number.isFinite(data.breakdown[key])) ||
      !Object.hasOwn(types, data.project_type) || !Object.hasOwn(periods, data.timeline) ||
      !['GBP', 'EUR', 'AUD', 'USD', 'PLN'].includes(data.currency)) {
    loading.innerHTML = `<h1>${t('Start with the calculator', 'Zacznij od kalkulatora')}</h1>
      <p>${t('Complete the calculator in this browser to see your report.', 'Wypełnij kalkulator w tej przeglądarce, aby wyświetlić raport.')}</p>
      <a class="cta-primary no-external" href="${calculator}">${t('Open calculator', 'Otwórz kalkulator')}</a>`;
    return;
  }

  const amounts = data.breakdown;
  const gross = parts.reduce((sum, [key]) => sum + amounts[key], 0);
  const number = value => Math.round(value).toLocaleString(locale);
  const money = value => number(value) + ' ' + data.currency;
  const date = new Date().toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' });
  const note = t('This scenario uses your inputs and the calculator’s assumptions. Actual costs and savings depend on your project.',
    'Wynik zależy od podanych danych i założeń kalkulatora. Rzeczywiste koszty i oszczędności zależą od warunków projektu.');
  const project = t('Project value', 'Wartość projektu');
  const savings = t('Estimated gross savings', 'Szacowane oszczędności brutto');
  const fee = t('Assumed service cost', 'Przyjęty koszt usługi');
  const rows = entries => '<dl>' + entries.map(([label, value]) =>
    `<div><dt>${label}</dt><dd>${value}</dd></div>`).join('') + '</dl>';
  const sheet = (i, body) => `<section class="report-page" aria-labelledby="sheet-${i}">
    <div class="report-mark"><strong>BIM Takeoff</strong><span>ROI / ${date}</span></div>
    <h${i === 0 ? 1 : 2} id="sheet-${i}">${headings[i]}<span>.</span></h${i === 0 ? 1 : 2}>
    ${body}
    <div class="report-folio"><span>www.bimtakeoff.com</span><span>0${i+1} / 05</span></div>
  </section>`;

  report.innerHTML = [
    sheet(0, `<div class="report-cover" aria-hidden="true"></div>
      ${rows([[project, money(data.projectValue)], [savings, money(data.savings)], ['ROI', number(data.roi) + '%']])}
      <p>${note}</p>`),
    sheet(1, `<p>${t('These are the settings used for this calculation. Change one input at a time to compare scenarios.',
      'Te wartości pochodzą z kalkulatora. Aby porównać warianty, zmieniaj po jednym parametrze.')}</p>
      ${rows([[t('Project type', 'Rodzaj projektu'), types[data.project_type]],
        [project, money(data.projectValue)],
        [t('Current estimating time', 'Obecny czas kosztorysowania'), periods[data.timeline]],
        [t('Current cost variance', 'Obecne odchylenie kosztów'), '±' + number(data.variance) + '%'],
        [t('Currency', 'Waluta'), data.currency]])}
      <h3>${t('Check the basis', 'Sprawdź podstawę porównania')}</h3>
      <p>${t('Compare the estimate with the final cost for the same scope. Separate changes that the client requested after tender.',
        'Porównaj wycenę i koszt końcowy dla tego samego zakresu robót. Oddziel zmiany zlecone po przetargu.')}</p>`),
    sheet(2, `<p>${t('The calculator adds four estimates before deducting the assumed service cost.',
      'Kalkulator sumuje cztery składniki oszczędności przed odjęciem założonego kosztu usługi.')}</p>
      <dl class="report-bars">${parts.map(([key, label]) => {
        const width = Math.min(100, Math.abs(amounts[key]) / Math.max(1, Math.abs(gross)) * 100);
        return `<div><dt>${label}</dt><dd>${money(amounts[key])}</dd>
          <span aria-hidden="true" style="--share:${width.toFixed(2)}%"></span></div>`;
      }).join('')}</dl>
      ${rows([[savings, money(data.savings)]])}
      <p>${t('The calculator rounds the total after adding the components. A negative item reduces the total.',
        'Kalkulator zaokrągla wynik po zsumowaniu składników. Wartość ujemna zmniejsza sumę.')}</p>`),
    sheet(3, `<p>${t('The calculator subtracts the assumed service cost from gross savings. It divides the result by that cost and expresses it as a percentage.',
      'Kalkulator odejmuje przyjęty koszt usługi od oszczędności brutto. Następnie dzieli wynik przez ten koszt i podaje wynik w procentach.')}</p>
      ${rows([[savings, money(data.savings)], [fee, money(amounts.bimCost)],
        [t('Estimated net savings', 'Szacowane oszczędności netto'), money(gross - amounts.bimCost)],
        ['ROI', number(data.roi) + '%']])}
      <h3>${t('Before you budget', 'Przed ustaleniem budżetu')}</h3>
      <p>${t('The assumed service cost is for comparison only. We quote a fixed fee after reviewing the drawings, package boundaries and delivery date.',
        'Przyjęty koszt usługi służy wyłącznie do porównania. Stałą cenę podamy po sprawdzeniu rysunków, zakresu i terminu wykonania.')}</p>`),
    sheet(4, `<h3>${t('01 / Send one package', '01 / Prześlij jeden zakres robót')}</h3>
      <p>${t('Send the latest drawings, specification and bill template. Include your tender return date and the trade you want measured.',
        'Prześlij aktualne rysunki, specyfikację i wzór przedmiaru. Podaj branżę oraz termin złożenia oferty.')}</p>
      <h3>${t('02 / Agree the scope', '02 / Ustal zakres')}</h3>
      <p>${t('Within one working day we will confirm the scope, fee and delivery date. Tell us which items other trades cover.',
        'W ciągu jednego dnia roboczego potwierdzimy zakres, cenę i termin. Wskaż pozycje, które wyceniają inne branże.')}</p>
      <h3>${t('03 / Check a sample', '03 / Sprawdź próbkę')}</h3>
      <p>${t('Request a free sample for one floor, elevation or unit type. We will return it in your bill format within two working days.',
        'Poproś o bezpłatny przedmiar jednej kondygnacji, elewacji lub jednego typu lokalu. Przygotujemy go w Twoim formacie w ciągu dwóch dni roboczych.')}</p>
      <p><a class="cta-primary no-external" href="${contact}">${t('Send your drawings', 'Prześlij dokumentację')}</a></p>
      <p><a href="mailto:info@bimtakeoff.com">info@bimtakeoff.com</a></p>`)
  ].join('');
  loading.hidden = true;
  report.style.display = 'block';
  root.querySelector('.print-controls').hidden = false;
  root.querySelector('#back-btn').addEventListener('click', () => location.assign(calculator));
  root.querySelector('#download-pdf-btn').addEventListener('click', () => window.print());
})();
