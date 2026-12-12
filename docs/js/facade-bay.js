(() => {
  'use strict';

  const example = document.getElementById('example');
  if (!example) return;

  const find = (selector) => example.querySelector(selector);
  const space = find('#space');
  const elevationCanvas = find('#space canvas');
  const modelCanvas = elevationCanvas.cloneNode(false);
  const widthLabel = find('#width');
  const heightLabel = find('#height');
  const modes = find('.modes');
  const modeButtons = [...modes.querySelectorAll('[data-mode]')];
  const reset = find('#reset');
  const detail = find('#detail');
  const drawing = find('.drawing');
  const instructions = find('.takeoff > p');
  const modelInstructions = instructions.textContent;
  const items = find('#items');
  const calculation = find('#calc');
  const method = find('#method');
  const basis = calculation.closest('[aria-live]');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const polish = document.documentElement.lang.toLowerCase().startsWith('pl');
  const decimal = new Intl.NumberFormat(polish ? 'pl-PL' : 'en-GB', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
  const metres = (value) => `${decimal.format(value)} m`;

  const width = 6;
  const height = 3.6;
  const fins = 12;
  const rails = 2;
  const bracketsPerFin = 2;
  const area = decimal.format(width * height);
  const railLength = decimal.format(rails * width);
  const bracketCount = fins * bracketsPerFin;
  const jointNotes = find('.joint-notes');
  const countNote = find('.count-note');
  const boltNote = find('.bolt-note');
  countNote.textContent = `${fins} × ${bracketsPerFin} = ${bracketCount} ${polish ? 'wsporniki' : 'brackets'}`;
  const wallCalculation = `${metres(width)} × ${metres(height)}`;
  const finLength = `${metres(height)} = ${metres(fins * height)}`;
  const rows = polish ? [
    ['Ściana osłonowa', area, 'm²', wallCalculation,
      'Powierzchnia brutto według zewnętrznego obrysu ramy. Obejmuje przeszklenie i profile. Bez odliczania otworów.'],
    ['Lamele pionowe', fins, 'szt.', `${fins} × ${finLength}`,
      'Rozstaw lameli wynosi 500 mm. Pierwsza lamela znajduje się 250 mm od krawędzi. Każda lamela ma wysokość całego pola.'],
    ['Szyny wsporcze', railLength, 'm', `${rails} × ${metres(width)}`,
      'Po jednej poziomej szynie u góry i u dołu lameli. Pomiar nie obejmuje zakładów ani odpadu.'],
    ['Wsporniki lameli', bracketCount, 'szt.', `${fins} × ${bracketsPerFin} szt.`,
      'Jeden wspornik na każde połączenie lameli z szyną. Śruby i kotwy są poza obmiarem.']
  ] : [
    ['Curtain wall', area, 'm²', wallCalculation,
      'Gross area to the frame perimeter. Includes glazing and framing. No openings deducted.'],
    ['Vertical fins', fins, 'nr', `${fins} fins × ${finLength}`,
      'One fin every 500 mm, starting 250 mm from the edge. Each fin runs the full height.'],
    ['Support rails', railLength, 'm', `${rails} runs × ${metres(width)}`,
      'One horizontal support rail at each end of the fins. No allowance for laps or waste.'],
    ['Fin brackets', bracketCount, 'nr', `${fins} fins × ${bracketsPerFin} brackets`,
      'One bracket at each rail connection. Bolts and anchors are excluded from this count.']
  ];
  const csvHeader = polish
    ? ['Przykładowe pole elewacji F01', 'Ilość', 'Jednostka', 'Obliczenie', 'Podstawa obmiaru']
    : ['Illustrative bay F01', 'Quantity', 'Unit', 'Calculation', 'Basis'];
  const csv = [csvHeader, ...rows]
    .map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(polish ? ';' : ','))
    .join('\r\n');
  find('#export').href = URL.createObjectURL(new Blob(['\ufeff', csv], {type: 'text/csv;charset=utf-8'}));

  let selected = 0;
  let update = () => {};
  let resize = () => {};
  let introRequest;
  let startIntro;
  let introPlayed = false;

  function releaseIntro() {
    introRequest?.listeners.abort();
    introRequest = null;
  }

  const marker = document.querySelector('.scene .pin');
  function requestIntro(event) {
    if (introPlayed || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    introPlayed = true;
    // Measure the bay before the link moves the page. The native anchor still handles navigation.
    const listeners = new AbortController();
    const options = {capture: true, passive: true, signal: listeners.signal};
    introRequest = {source: marker?.getBoundingClientRect(), listeners, cancel: releaseIntro};
    const interrupt = () => introRequest?.cancel();
    for (const type of ['pointerdown', 'wheel', 'keydown', 'click']) {
      document.addEventListener(type, interrupt, options);
    }
    example.addEventListener('focusin', (event) => {
      if (event.target !== example) interrupt();
    }, options);
    window.addEventListener('pagehide', interrupt, options);
    window.addEventListener('hashchange', () => {
      if (window.location.hash !== '#example') interrupt();
    }, options);
    reducedMotion.addEventListener('change', interrupt, options);
    if (startIntro) startIntro();
    else loadModel();
  }

  const itemButtons = rows.map(([name, quantity, unit], index) => {
    const button = document.createElement('button');
    const number = document.createElement('span');
    const amount = document.createElement('strong');
    button.type = 'button';
    button.className = 'item';
    number.textContent = `0${index + 1}`;
    amount.textContent = `${quantity} ${unit}`;
    button.append(number, name, amount);
    button.addEventListener('click', () => choose(index));
    items.appendChild(button);
    return button;
  });

  function choose(index) {
    selected = index;
    itemButtons.forEach((button, row) => button.setAttribute('aria-pressed', row === index));
    calculation.textContent = rows[index][3];
    method.textContent = rows[index][4];
    update();
  }

  const elevationContext = elevationCanvas.getContext('2d');
  elevationCanvas.setAttribute('role', 'img');
  elevationCanvas.setAttribute('aria-label', polish ? 'Widok pola elewacji F01' : 'Elevation of façade bay F01');
  elevationCanvas.removeAttribute('tabindex');
  widthLabel.textContent = metres(width);
  heightLabel.textContent = metres(height);

  function drawElevation() {
    if (!elevationContext || !space.clientWidth || !space.clientHeight) return;

    const ctx = elevationContext;
    const viewWidth = 1000;
    const viewHeight = 720;
    const pixelRatio = Math.min(2, window.devicePixelRatio || 1);
    const scale = Math.min(space.clientWidth / viewWidth, space.clientHeight / viewHeight);
    const left = (space.clientWidth - viewWidth * scale) / 2;
    const top = (space.clientHeight - viewHeight * scale) / 2;
    const pixelWidth = Math.round(space.clientWidth * pixelRatio);
    const pixelHeight = Math.round(space.clientHeight * pixelRatio);
    if (elevationCanvas.width !== pixelWidth) elevationCanvas.width = pixelWidth;
    if (elevationCanvas.height !== pixelHeight) elevationCanvas.height = pixelHeight;

    ctx.resetTransform();
    ctx.clearRect(0, 0, pixelWidth, pixelHeight);
    ctx.setTransform(scale * pixelRatio, 0, 0, scale * pixelRatio, left * pixelRatio, top * pixelRatio);
    function rect(item, color, x, y, w, h, highlight = '#ff9900') {
      ctx.fillStyle = item === selected ? highlight : color;
      ctx.fillRect(x, y, w, h);
    }
    rect(0, '#555b62', 140, 144, 720, 432, '#b76217');
    for (let i = 0; i < 4; i++) rect(0, '#707d8d', 146 + 180 * i, 150, 168, 420);
    for (let i = 0; i < rails; i++) rect(2, '#96948e', 140, 164 + 380 * i, 720, 12);
    for (let i = 0; i < fins; i++) {
      rect(1, '#a77551', 163 + 60 * i, 144, 14, 432);
      for (let j = 0; j < bracketsPerFin; j++) rect(3, '#cdc6ba', 159 + 60 * i, 161 + 380 * j, 22, 18);
    }
    ctx.strokeStyle = '#aaa';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(105, 144); ctx.lineTo(105, 576);
    ctx.moveTo(94, 144); ctx.lineTo(116, 144);
    ctx.moveTo(94, 576); ctx.lineTo(116, 576);
    ctx.moveTo(140, 606); ctx.lineTo(860, 606);
    ctx.moveTo(140, 595); ctx.lineTo(140, 617);
    ctx.moveTo(860, 595); ctx.lineTo(860, 617);
    ctx.stroke();
    widthLabel.style.left = `${left + 500 * scale}px`;
    widthLabel.style.top = `${top + 606 * scale}px`;
    heightLabel.style.left = `${left + 105 * scale}px`;
    heightLabel.style.top = `${top + 360 * scale}px`;
  }

  function showElevation() {
    if (modelCanvas.parentNode === space) modelCanvas.replaceWith(elevationCanvas);
    instructions.textContent = polish
      ? 'Wybierz pozycję przedmiaru, aby podświetlić ją na widoku elewacji.'
      : 'Select a bill item to highlight it on the elevation.';
    modes.hidden = true;
    modes.style.display = 'none';
    detail.hidden = reset.hidden = jointNotes.hidden = true;
    widthLabel.hidden = false;
    heightLabel.hidden = false;
    resize = drawElevation;
    update = drawElevation;
    drawElevation();
  }

  function createModel(T) {
    const canvas = modelCanvas;
    const contextOptions = {alpha: true, antialias: true, stencil: false};
    const context = canvas.getContext('webgl2', contextOptions) || canvas.getContext('webgl', contextOptions);
    if (!context) return;

    const renderer = new T.WebGLRenderer({canvas, context, ...contextOptions});
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    const scene = new T.Scene();
    const camera = new T.OrthographicCamera(-5, 5, 4, -4, .1, 100);
    const bay = new T.Group();
    scene.add(bay);
    const layers = rows.map(() => {
      const group = new T.Group();
      bay.add(group);
      return group;
    });
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;

    const light = new T.DirectionalLight(0xfff0da, 2.1);
    light.position.set(-3.8, 6, 8);
    scene.add(light);
    const edge = new T.DirectionalLight(0xe0ebff, 1.75);
    edge.position.set(6, 2, -3.2);
    scene.add(edge);
    const fill = new T.DirectionalLight(0xe7eeff, .55);
    fill.position.set(4, -2, 6);
    scene.add(fill);
    scene.add(new T.HemisphereLight(0xf7f7ff, 0x726456, .95));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    light.castShadow = true;
    light.shadow.mapSize.set(1024, 1024);
    Object.assign(light.shadow.camera, {left: -5, right: 5, bottom: -5, top: 5, near: 1, far: 20});
    light.shadow.camera.updateProjectionMatrix();
    light.shadow.normalBias = .016;

    function canvasTexture(w, h, draw) {
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      draw(canvas.getContext('2d'));
      return new T.CanvasTexture(canvas);
    }

    const environment = canvasTexture(512, 256, (ctx) => {
      const gradient = ctx.createLinearGradient(0, 0, 0, 256);
      for (const [stop, color] of [
        [0, '#f3f5fa'], [.25, '#a8bdd3'], [.46, '#485867'],
        [.53, '#30373f'], [.7, '#221f1c'], [1, '#635b52']
      ]) gradient.addColorStop(stop, color);
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 512, 256);
      ctx.fillStyle = '#fff6e8';
      ctx.fillRect(26, 45, 98, 102);
      ctx.fillRect(134, 54, 6, 77);
      ctx.fillStyle = '#d7e6fb';
      ctx.fillRect(272, 25, 68, 122);
      ctx.fillStyle = '#f1ebdf';
      ctx.fillRect(429, 84, 23, 91);
    });
    environment.colorSpace = T.SRGBColorSpace;
    environment.mapping = T.EquirectangularReflectionMapping;
    scene.environment = environment;

    const materials = [];
    function material(group, color, metalness, roughness, options = {}) {
      const surface = new T.MeshStandardMaterial({color, metalness, roughness, ...options});
      materials.push([group, surface, color]);
      return surface;
    }

    const aggregate = canvasTexture(192, 192, (ctx) => {
      let state = 7559;
      const pixels = ctx.createImageData(192, 192);
      for (let i = 0; i < pixels.data.length; i += 4) {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        const shade = 224 + (state >>> 27) - (state % 53 === 0 ? 29 : 0);
        pixels.data.set([shade, shade, shade, 255], i);
      }
      ctx.putImageData(pixels, 0, 0);
    });
    aggregate.wrapS = T.RepeatWrapping;
    aggregate.wrapT = T.RepeatWrapping;
    aggregate.repeat.set(2, 2);

    const reflections = canvasTexture(8, 128, (ctx) => {
      const gradient = ctx.createLinearGradient(0, 0, 0, 128);
      for (const [stop, color] of [
        [0, '#c7d9e8'], [.19, '#a8c0d0'], [.46, '#708b9d'],
        [.68, '#5d788a'], [.83, '#74828e'], [1, '#a4a8a4']
      ]) gradient.addColorStop(stop, color);
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 8, 128);
    });
    reflections.colorSpace = T.SRGBColorSpace;

    const frameMetal = material(0, 0x777975, .68, .34);
    const frameCap = material(0, 0xb5b3a9, .74, .29);
    const gasket = material(0, 0x22272b, .08, .73);
    const concrete = material(-1, 0xbeb9ad, .02, .89, {
      bumpMap: aggregate, bumpScale: .011
    });
    const glass = material(0, 0xb7c9d4, .31, .18, {
      map: reflections, transparent: true, opacity: .76, depthWrite: false,
      side: T.DoubleSide, envMapIntensity: .8
    });
    glass.forceSinglePass = true;
    const fin = material(1, 0xb8ac93, .77, .31);
    const finEdge = material(1, 0xd7cbb4, .79, .25);
    const finSeal = material(1, 0x827d70, .5, .42);
    const rail = material(2, 0x9a9c98, .73, .36);
    const bracket = material(3, 0xb0aaa0, .66, .32);
    const washer = material(3, 0x747c7c, .73, .36);
    const bolt = material(3, 0xd1d2c8, .75, .28);

    const transform = new T.Object3D();
    function matrix(x, y, z, rx = 0, rz = 0) {
      transform.position.set(x, y, z);
      transform.rotation.set(rx, 0, rz);
      transform.updateMatrix();
      return transform.matrix.clone();
    }

    function instance(layer, surface, geometry, matrices, shadows = true) {
      const mesh = new T.InstancedMesh(geometry, surface, matrices.length);
      matrices.forEach((value, i) => mesh.setMatrixAt(i, value));
      mesh.castShadow = shadows;
      mesh.receiveShadow = true;
      (layers[layer] || bay).add(mesh);
      return mesh;
    }

    const boxes = new Map();
    function box(layer, surface, x, y, z, w, h, depth) {
      if (!boxes.has(surface)) boxes.set(surface, {layer, matrices: []});
      boxes.get(surface).matrices.push(new T.Matrix4().makeScale(w, h, depth).setPosition(x, y, z));
    }

    function extrusion(profile, depth) {
      const shape = new T.Shape();
      profile.forEach(([x, y], i) => i ? shape.lineTo(x, y) : shape.moveTo(x, y));
      shape.closePath();
      return new T.ExtrudeGeometry(shape, {depth, bevelEnabled: false});
    }

    // Coordinates in metres relative to the centre of the façade bay.
    // The slab ends are chamfered and sit behind the curtain wall.
    const slab = extrusion([
      [.055, -.091], [.055, .091], [.064, .1], [1.451, .1],
      [1.46, .091], [1.46, -.091], [1.451, -.1], [.064, -.1]
    ], width).rotateY(Math.PI / 2);
    instance(-1, concrete, slab, [-1, 1].map((side) =>
      matrix(-width / 2, side * (height / 2 + .1), 0)));

    // Lipped channels open towards the bracket so the lips and end sections remain visible.
    const railGeometry = extrusion([
      [-.143, -.058], [-.303, -.058], [-.303, -.033], [-.292, -.033],
      [-.292, -.046], [-.155, -.046], [-.155, .046], [-.292, .046],
      [-.292, .033], [-.303, .033], [-.303, .058], [-.143, .058]
    ], width).rotateY(Math.PI / 2);
    const railLevels = [-1.55, 1.55];
    instance(2, rail, railGeometry, railLevels.map((y) => matrix(-width / 2, y, 0)));

    for (const side of [-1, 1]) {
      box(0, frameMetal, 0, side * 1.757, -.017, width, .086, .227);
      box(0, frameCap, 0, side * 1.765, .104, width, .069, .017);
      box(0, gasket, 0, side * 1.708, .051, width, .014, .071);
      box(0, frameMetal, 0, side * 1.76, -.179, width, .025, .103);
    }

    const frameCentres = [-2.966, -1.483, 0, 1.483, 2.966];
    const glassEdges = [[-1.711, .942], [.998, 1.711]];
    frameCentres.forEach((x, i) => {
      box(0, frameMetal, x, 0, -.006, .068, height, .2);
      box(0, frameCap, x, 0, .102, .058, height, .017);
      if (i > 0) box(0, gasket, x - .035, 0, .049, .008, height - .16, .049);
      if (i === frameCentres.length - 1) return;
      box(0, gasket, x + .035, 0, .049, .008, height - .16, .049);

      const next = frameCentres[i + 1];
      const mid = (x + next) / 2;
      const clearWidth = next - x - .066;
      box(0, frameMetal, mid, .97, .001, clearWidth, .046, .189);
      box(0, frameCap, mid, .97, .102, clearWidth, .042, .017);
      box(0, gasket, mid, .97, .049, clearWidth, .06, .048);

      glassEdges.forEach(([bottom, top], index) => {
        if (i !== 0) return;
        const pane = new T.PlaneGeometry(clearWidth, top - bottom);
        const uv = pane.attributes.uv;
        for (let vertex = 0; vertex < uv.count; vertex++) {
          const y = bottom + uv.getY(vertex) * (top - bottom);
          uv.setY(vertex, (y + height / 2) / height);
        }
        const centres = frameCentres.slice(0, -1).map((left, j) =>
          matrix((left + frameCentres[j + 1]) / 2, (bottom + top) / 2, .042)
        );
        instance(0, glass, pane, centres, false).renderOrder = index + 1;
      });
    });

    // Each blade has a rear extrusion seam and a rounded front cap.
    const finGeometry = extrusion([
      [-.033, -.376], [.033, -.376], [.039, -.383], [.039, -.405],
      [.036, -.405], [.036, -.418], [.039, -.418], [.036, -.699],
      [.031, -.724], [-.031, -.724], [-.036, -.699], [-.039, -.418],
      [-.036, -.418], [-.036, -.405], [-.039, -.405], [-.039, -.383]
    ], height).rotateX(-Math.PI / 2);
    const noseGeometry = extrusion([
      [-.031, -.718], [.031, -.718], [.036, -.727], [.035, -.735],
      [.028, -.742], [-.028, -.742], [-.035, -.735], [-.036, -.727]
    ], height).rotateX(-Math.PI / 2);
    const bladeMatrices = [];
    const gussetMatrices = [];
    const washerMatrices = [];
    const boltMatrices = [];
    const cheek = extrusion([
      [-.294, -.064], [-.319, -.064], [-.438, -.027], [-.446, -.018],
      [-.446, .018], [-.438, .027], [-.319, .064], [-.294, .064]
    ], .008).rotateY(Math.PI / 2);
    const headGeometry = new T.CylinderGeometry(.0105, .0115, .008, 6);
    const washerGeometry = new T.CylinderGeometry(.015, .015, .004, 12);

    for (let i = 0; i < fins; i++) {
      const x = -width / 2 + (i + .5) * width / fins;
      bladeMatrices.push(matrix(x, -height / 2, 0));
      for (const side of [-1, 1]) {
        box(1, finSeal, x + side * .036, 0, .411, .002, height, .005);
      }
      for (const y of railLevels) {
        box(3, bracket, x, y, .305, .228, .148, .012);
        box(3, bracket, x, y, .357, .092, .021, .107);
        for (const side of [-1, 1]) {
          gussetMatrices.push(matrix(x + side * .048 - .004, y, 0));
          washerMatrices.push(matrix(x + side * .09, y, .313, Math.PI / 2));
          boltMatrices.push(matrix(x + side * .09, y, .319, Math.PI / 2));
          washerMatrices.push(matrix(x + side * .055, y, .416, 0, Math.PI / 2));
          boltMatrices.push(matrix(x + side * .061, y, .416, 0, Math.PI / 2));
        }
      }
    }

    instance(1, fin, finGeometry, bladeMatrices);
    instance(1, finEdge, noseGeometry, bladeMatrices);
    instance(3, bracket, cheek, gussetMatrices);
    instance(3, washer, washerGeometry, washerMatrices, false);
    instance(3, bolt, headGeometry, boltMatrices, false);
    const unitBox = new T.BoxGeometry(1, 1, 1);
    for (const [surface, {layer, matrices}] of boxes) instance(layer, surface, unitBox, matrices);

    const dimensions = new T.Group();
    bay.add(dimensions);
    const dimensionLine = new T.LineBasicMaterial({color: 0xffffff, transparent: true, opacity: .72});
    function segment(x1, y1, x2, y2) {
      const geometry = new T.BufferGeometry().setFromPoints([
        new T.Vector3(x1, y1, .06), new T.Vector3(x2, y2, .06)
      ]);
      dimensions.add(new T.Line(geometry, dimensionLine));
    }
    segment(-3.4, -1.8, -3.4, 1.8);
    segment(-3, -2.36, 3, -2.36);
    for (const side of [-1, 1]) {
      segment(-3.55, side * 1.8, -3.09, side * 1.8);
      segment(3 * side, -2.49, 3 * side, -2.1);
      segment(-3.46, side * 1.8 - .06, -3.34, side * 1.8 + .06);
      segment(3 * side - .06, -2.42, 3 * side + .06, -2.3);
    }

    // Camera yaw, pitch, layer separation and joint magnification.
    const views = [[.55, .22, 0, 0], [-.78, .31, 1, 0], [0, 0, 0, 0], [-.99, .32, 0, 1]];
    const offsets = [0, 2.35, .68, 1.5];
    const joint = new T.Vector3(2.75, 1.55, .35);
    const pivot = new T.Vector3();
    const controlListeners = new AbortController();
    const controls = {signal: controlListeners.signal};
    let mode = 0;
    let [angle, tilt, spread, zoom] = views[mode];
    let goal = views[mode];
    let frame = 0;
    let introLayers;
    function placeLabel(label, x, y) {
      const point = bay.localToWorld(new T.Vector3(x, y, .06)).project(camera);
      label.style.left = `${(1 + point.x) * 50}%`;
      label.style.top = `${(1 - point.y) * 50}%`;
    }
    // Place leaders in screen coordinates, anchored on the visible cheek and bolt.
    const leaders = jointNotes.querySelectorAll('path');
    const dots = jointNotes.querySelectorAll('circle');
    const cheekPoint = new T.Vector3(joint.x + .052, joint.y + .025, .358);
    const boltPoint = new T.Vector3(joint.x + .09, joint.y, .323);
    function leader(i, point, label) {
      const tip = layers[3].localToWorld(point.clone()).project(camera);
      const x = (1 + tip.x) * space.clientWidth / 2;
      const y = (1 - tip.y) * space.clientHeight / 2;
      const labelX = label.offsetLeft + label.offsetWidth * (i === 0 ? .8 : .2);
      const labelY = label.offsetTop + label.offsetHeight * .5;
      leaders[i].setAttribute('d', `M${labelX} ${labelY} L${x} ${y}`);
      dots[i].setAttribute('cx', x);
      dots[i].setAttribute('cy', y);
    }
    function draw() {
      const viewWidth = space.clientWidth;
      const viewHeight = space.clientHeight;
      if (!viewWidth || !viewHeight) return;

      const fullSize = Math.max(8.65, 7.25 * viewWidth / viewHeight) + spread * 1.25;
      const closeSize = Math.max(.56, .48 * viewWidth / viewHeight);
      const size = T.MathUtils.lerp(fullSize, closeSize, zoom);
      camera.left = -size / 2;
      camera.right = size / 2;
      camera.top = size * viewHeight / viewWidth / 2;
      camera.bottom = -camera.top;
      camera.position.set(0, 0, 15);
      camera.updateProjectionMatrix();
      layers.forEach((layer, i) => { layer.position.z = (introLayers?.[i] ?? spread) * offsets[i]; });
      bay.rotation.set(tilt, angle, 0, 'XYZ');
      pivot.set(0, 0, spread * 1.05).lerp(joint, zoom);
      bay.position.copy(pivot.negate().applyEuler(bay.rotation));
      dimensions.visible = !introLayers && spread < .1 && zoom < .04;
      widthLabel.hidden = !dimensions.visible;
      heightLabel.hidden = !dimensions.visible;
      renderer.render(scene, camera);
      placeLabel(widthLabel, 0, -2.36);
      placeLabel(heightLabel, -3.4, 0);
      // Hide the notes if rotation takes the indicated face out of view.
      jointNotes.hidden = mode !== 3 || zoom < .995 || angle > -.52;
      if (!jointNotes.hidden) {
        leader(0, cheekPoint, countNote);
        leader(1, boltPoint, boltNote);
      }
    }
    // Use real elapsed time so a camera move also finishes promptly on low-power GPUs.
    const ease = (value) => {
      const t = Math.min(1, Math.max(0, value));
      return t * t * (3 - 2 * t);
    };
    function stopFrame() {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
    }

    let startTime, origin;
    function tick(now) {
      const t = reducedMotion.matches ? 1 : Math.min(1, (now - startTime) / 760);
      const progress = ease(t);
      [angle, tilt, spread, zoom] = goal.map((value, i) => T.MathUtils.lerp(origin[i], value, progress));
      draw();
      frame = t < 1 ? requestAnimationFrame(tick) : 0;
    }
    function move(...next) {
      stopFrame();
      origin = [angle, tilt, spread, zoom];
      goal = next;
      startTime = performance.now();
      tick(startTime);
    }
    function highlight() {
      const accent = new T.Color(0xff9900);
      for (const [item, surface, base] of materials) {
        const active = selected === item && ![gasket, bolt, washer].includes(surface);
        surface.color.setHex(base);
        surface.emissive.setHex(0);
        if (active) {
          surface.color.lerp(accent, surface === glass ? .78 : .87);
          surface.emissive.setHex(surface === glass ? 0x7d3900 : 0x713000);
        }
      }
    }
    function markMode(index) {
      mode = index;
      modeButtons.forEach((button) => button.setAttribute('aria-pressed', Number(button.dataset.mode) === index));
      detail.setAttribute('aria-pressed', index === 3);
    }
    function setMode(index) {
      markMode(index);
      move(...views[index]);
    }
    detail.addEventListener('click', () => {
      if (mode === 3) setMode(0);
      else {
        setMode(3);
        choose(3);
      }
    }, controls);

    function clearTransfer() {
      canvas.style.removeProperty('transform');
      drawing.classList.remove('extracting');
    }

    function settleIntro(render = true) {
      stopFrame();
      releaseIntro();
      introLayers = null;
      clearTransfer();
      itemButtons.forEach((button) => {
        button.style.removeProperty('opacity');
        button.style.removeProperty('transform');
      });
      basis.setAttribute('aria-live', 'polite');
      markMode(1);
      goal = views[mode];
      [angle, tilt, spread, zoom] = goal;
      if (render) draw();
    }

    function playIntro() {
      if (!introRequest) return;
      const {source} = introRequest;
      if (reducedMotion.matches || !source?.width || !space.clientWidth) {
        settleIntro();
        return;
      }

      stopFrame();
      introRequest.cancel = settleIntro;
      introLayers = [0, 0, 0, 0];
      basis.setAttribute('aria-live', 'off');
      markMode(1);
      choose(0);
      zoom = 0;

      const fromX = source.left + source.width / 2;
      const fromY = Math.min(innerHeight - source.height / 2, Math.max(source.height / 2, source.top + source.height / 2));
      const initialScale = Math.min(.55, source.width * 8.65 / (space.clientWidth * width));
      const cues = [500, 785, 1050, 1320];
      const separationStarts = [0, 615, 875, 1140];
      const started = performance.now();
      drawing.classList.add('extracting');

      function reveal(now) {
        const elapsed = now - started;
        const progress = (at, duration) => ease((elapsed - at) / duration);
        const remaining = 1 - progress(0, 650);
        // Move the live model out of the bay while the link takes the reader to the drawing.
        if (remaining > 0) {
          const target = space.getBoundingClientRect();
          const dx = (fromX - target.left - target.width / 2) * remaining;
          const dy = (fromY - target.top - target.height / 2) * remaining;
          canvas.style.transform = `translate(${dx}px,${dy}px) scale(${1 - (1 - initialScale) * remaining})`;
        } else if (drawing.classList.contains('extracting')) {
          clearTransfer();
        }

        angle = .13 + .40 * progress(0, 460) - 1.31 * progress(420, 1010);
        tilt = .035 + .275 * progress(0, 1430);
        spread = progress(615, 1000);
        let visibleRow = 0;
        itemButtons.forEach((button, i) => {
          if (i) introLayers[i] = progress(separationStarts[i], 490);
          const rowProgress = progress(cues[i], 190);
          button.style.opacity = String(rowProgress);
          button.style.transform = `translateX(${8 * (1 - rowProgress)}px)`;
          if (rowProgress > .15) visibleRow = i;
        });
        if (selected !== visibleRow) choose(visibleRow);
        if (elapsed >= 1780) {
          settleIntro();
          return;
        }
        draw();
        frame = requestAnimationFrame(reveal);
      }
      reveal(started);
    }

    elevationCanvas.replaceWith(canvas);
    resize = () => {
      renderer.setSize(space.clientWidth, space.clientHeight, false);
      draw();
    };
    update = () => {
      highlight();
      if (introLayers) return;
      if (mode === 3 && selected !== 3) setMode(selected === 2 ? 1 : 0);
      else if (selected >= 2 && mode !== 1 && mode !== 3) setMode(1);
      else draw();
    };
    resize();
    update();
    instructions.textContent = modelInstructions;
    modes.hidden = false;
    modes.style.removeProperty('display');
    detail.hidden = reset.hidden = false;

    modeButtons.forEach((button) => button.addEventListener('click', () => setMode(Number(button.dataset.mode)), controls));
    reset.addEventListener('click', () => {
      choose(0);
      setMode(0);
    }, controls);
    const bound = (value) => Math.min(1.15, Math.max(-1.15, value));
    let start;
    space.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || !event.isPrimary) return;
      canvas.setPointerCapture(event.pointerId);
      start = [event.clientX, angle];
    }, controls);
    canvas.addEventListener('pointermove', (event) => {
      if (!start) return;
      stopFrame();
      angle = bound(start[1] + (event.clientX - start[0]) * .009);
      goal = [angle, tilt, spread, zoom];
      draw();
    }, controls);
    canvas.addEventListener('lostpointercapture', () => { start = null; }, controls);
    canvas.addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      move(bound(goal[0] + (event.key === 'ArrowLeft' ? -.18 : .18)), goal[1], goal[2], goal[3]);
    }, controls);
    canvas.addEventListener('webglcontextlost', () => {
      if (introLayers) settleIntro(false);
      stopFrame();
      controlListeners.abort();
      startIntro = releaseIntro;
      showElevation();
    }, {once: true});

    return playIntro;
  }

  showElevation();
  choose(0);
  if ('ResizeObserver' in window) new ResizeObserver(() => resize()).observe(space);
  else window.addEventListener('resize', () => resize());

  let observer;
  let requested = false;
  function loadModel() {
    if (requested) return;
    requested = true;
    observer?.disconnect();
    const script = document.createElement('script');
    script.src = '/js/vendor/three.min.js';
    script.addEventListener('load', () => {
      try {
        startIntro = (window.THREE && createModel(window.THREE)) || releaseIntro;
        startIntro();
      } catch {
        startIntro = releaseIntro;
        releaseIntro();
        showElevation();
      }
    }, {once: true});
    script.addEventListener('error', () => {
      startIntro = releaseIntro;
      releaseIntro();
      script.remove();
    }, {once: true});
    document.head.appendChild(script);
  }

  function checkAnchor() {
    if (window.location.hash !== '#example') return;
    loadModel();
    // With motion off, Quarto adds its own header offset on hash changes.
    // Land the static bay at the same position as the animated one.
    if (reducedMotion.matches) {
      requestAnimationFrame(() => example.scrollIntoView({block: 'start', behavior: 'instant'}));
    }
  }
  document.querySelectorAll('.scene a[href$="#example"]').forEach((link) => link.addEventListener('click', requestIntro));
  window.addEventListener('hashchange', checkAnchor);
  checkAnchor();
  if (!requested && 'IntersectionObserver' in window) {
    observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) loadModel();
    }, {rootMargin: '320px'});
    observer.observe(example);
  } else if (!requested) {
    loadModel();
  }
})();
