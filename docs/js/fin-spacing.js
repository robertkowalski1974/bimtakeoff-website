// The fins move once from the drawing's spacing to the specification's.
// Without this script, with reduced motion, or if the video cannot play, the page keeps
// the still picture with both spacings marked and the full comparison table.
(() => {
  'use strict';

  const example = document.getElementById('example');
  if (!example) return;
  const find = (selector) => example.querySelector(selector);
  const table = find('.compare');

  // The download is read from the table, so both always show the same quantities.
  const polish = document.documentElement.lang.toLowerCase().startsWith('pl');
  const rows = [table.dataset.csv.split('|')];
  for (const row of table.tBodies[0].rows) {
    const [name, drawing, specification] = [...row.cells].map((cell) => cell.textContent.trim());
    const unit = drawing.split(' ').pop();
    rows.push([name, drawing.replace(` ${unit}`, ''), specification.replace(` ${unit}`, ''), unit, row.dataset.basis]);
  }
  rows.push([table.dataset.query, '', '', '', `${find('.conflict').textContent} ${find('.query').textContent}`.replaceAll('\u00a0', ' ')]);
  const csv = rows.map((row) => row.map((value) => `"${value.replaceAll('"', '""')}"`).join(polish ? ';' : ',')).join('\r\n');
  const download = find('#export');
  download.href = URL.createObjectURL(new Blob(['\ufeff', csv], {type: 'text/csv;charset=utf-8'}));
  download.hidden = false;

  const video = find('video');
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)
    || !video.canPlayType('video/mp4; codecs="avc1.640032"')) return;

  const ticks = [...example.querySelectorAll('.tick')];
  const line = find('.line-500');
  const label500 = find('.line-500 text');
  const label600 = find('.live-600');
  const modes = find('.modes');
  const buttons = [...modes.querySelectorAll('button')];
  const drawing = find('.drawing');

  // The same timing as the rendered frames: two fins fade, then ten slide to the new centres.
  const ease = (t) => {
    const u = Math.min(1, Math.max(0, t));
    return u * u * u * (u * (6 * u - 15) + 10);
  };
  function mark(time) {
    const x = ticks.map((tick, i) => {
      const moved = i < 10 ? ease((time - .45 - .02 * (9 - i)) / 1.3) : 0;
      const position = -3 + (i + .5) * (.5 + .1 * moved);
      tick.setAttribute('transform', `translate(${position.toFixed(4)} 0)`);
      if (i > 9) tick.style.opacity = 1 - ease((time - (i === 10 ? .06 : 0)) / .5);
      return position;
    });
    for (const label of [label500, label600]) label.setAttribute('x', (x[0] + x[1]) / 2);
    const from = 1 - ease((time - .45) / .45);
    const to = ease((time - .95) / .45);
    const change = ease((time - .5) / 1.1);
    line.style.stroke = `rgb(255 ${Math.round(255 - 102 * change)} ${Math.round(255 - 255 * change)})`;
    label500.style.opacity = from;
    label600.style.opacity = to;
    find('.source-drawing').style.opacity = from;
    find('.source-spec').style.opacity = to;
  }

  let frame = 0;
  let started = false;
  let timer;
  const press = (spacing) => buttons.forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.spacing === spacing));
  });
  const compare = () => example.classList.add('compared');

  function stop() {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
  }
  function follow() {
    mark(video.currentTime);
    if (video.currentTime > 1.4) compare();
    if (!video.ended) frame = requestAnimationFrame(follow);
  }
  function keepStill() {
    stop();
    observer.disconnect();
    video.remove();
    modes.hidden = true;
    example.classList.remove('moving');
    for (const element of example.querySelectorAll('.tick, .line-500, .bay-view text, .source-tag')) element.removeAttribute('style');
    ticks.forEach((tick, i) => tick.setAttribute('transform', `translate(${-3 + (i + .5) * .5} 0)`));
    label500.setAttribute('x', -2.5);
  }
  function play() {
    started = true;
    stop();
    press('600');
    video.classList.remove('away');
    video.play().then(follow, (error) => {
      // A newer choice interrupts play(); any other failure means the video is not available.
      if (error.name !== 'AbortError') keepStill();
    });
  }
  function showDrawing() {
    started = true;
    stop();
    video.pause();
    press('500');
    compare();
    video.classList.add('away');
    timer = setTimeout(() => { video.currentTime = 0; }, 350);
    mark(0);
  }

  buttons.forEach((button) => button.addEventListener('click', () => {
    if (button.getAttribute('aria-pressed') === 'true') return;
    if (button.dataset.spacing === '500') showDrawing();
    else {
      video.currentTime = 0;
      play();
    }
  }));
  video.addEventListener('error', keepStill);

  const near = new IntersectionObserver((entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    near.disconnect();
    video.preload = 'auto';
  }, {rootMargin: '800px'});
  const observer = new IntersectionObserver((entries) => {
    for (const {target, isIntersecting, intersectionRect, boundingClientRect} of entries) {
      if (started) return;
      if (target === table) {
        // A reader who goes straight to the table gets the full comparison.
        if (isIntersecting && drawing.getBoundingClientRect().bottom < innerHeight * .3) compare();
      } else if (intersectionRect.height > .5 * Math.min(innerHeight, boundingClientRect.height)) {
        started = true;
        timer = setTimeout(play, 900);
        // The comparison is the point of the section. Show it even if the video stalls.
        setTimeout(compare, 4000);
      }
    }
  }, {threshold: [0, .1, .2, .3, .4, .5, .6, .7, .8, .9, 1]});

  example.classList.add('moving');
  modes.hidden = false;
  mark(0);
  near.observe(drawing);
  observer.observe(drawing);
  observer.observe(table);
})();
