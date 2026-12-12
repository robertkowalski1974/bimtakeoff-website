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
  const railLevels = [-1.55, 1.55];
  const rails = railLevels.length;
  const bracketsPerFin = rails;
  const area = decimal.format(width * height);
  const railLength = decimal.format(rails * width);
  const bracketCount = fins * bracketsPerFin;
  const jointNotes = find('.joint-notes');
  const countNote = find('.count-note');
  const boltNote = find('.bolt-note');
  const closeLabels = [countNote.textContent, boltNote.textContent];
  const finLabels = polish ? ['Górny wspornik', 'Dolny wspornik'] : ['Top bracket', 'Bottom bracket'];
  const jointCount = find('.joint-count');
  const bracketCalc = polish
    ? `${fins} lameli × ${bracketsPerFin} wsporniki = ${bracketCount} szt.`
    : `${fins} fins × ${bracketsPerFin} brackets = ${bracketCount} brackets`;
  find('.mobile-count').textContent = bracketCalc;
  const wallCalculation = `${metres(width)} × ${metres(height)}`;
  const finLength = metres(fins * height);
  const rows = polish ? [
    ['Ściana osłonowa', area, 'm²', wallCalculation,
      'Powierzchnia brutto według zewnętrznego obrysu ramy. Obejmuje przeszklenie i profile. Bez odliczania otworów.'],
    ['Lamele pionowe', fins, 'szt.', `${fins} szt. po ${metres(height)}`,
      `Łączna długość lameli wynosi ${finLength}. Rozstaw osiowy to 500 mm. Oś pierwszej lameli leży 250 mm od krawędzi.`],
    ['Szyny wsporcze', railLength, 'm', `${rails} × ${metres(width)}`,
      'Po jednej poziomej szynie u góry i u dołu lameli. Pomiar nie obejmuje zakładów ani odpadu.'],
    ['Wsporniki lameli', bracketCount, 'szt.', bracketCalc,
      'Każda lamela ma po jednym wsporniku przy górnej i dolnej szynie. Przedmiar nie obejmuje śrub ani kotew.']
  ] : [
    ['Curtain wall', area, 'm²', wallCalculation,
      'Gross area to the frame perimeter. Includes glazing and framing. No openings deducted.'],
    ['Vertical fins', fins, 'nr', `${fins} fins at ${metres(height)} each`,
      `Total length of fins is ${finLength}. Fins are at 500 mm centres, starting 250 mm from the edge.`],
    ['Support rails', railLength, 'm', `${rails} runs × ${metres(width)}`,
      'One horizontal support rail at each end of the fins. No allowance for laps or waste.'],
    ['Fin brackets', bracketCount, 'nr', bracketCalc,
      'Each fin has one bracket at the top rail and one at the bottom rail. The count excludes bolts and anchors.']
  ];
  const csvHeader = polish
    ? ['Przykładowe pole elewacji F01', 'Ilość', 'Jednostka', 'Obliczenie', 'Podstawa przedmiaru']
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
    drawing.classList.remove('in-detail', 'one-fin');
    detail.hidden = reset.hidden = jointNotes.hidden = jointCount.hidden = true;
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
    renderer.toneMappingExposure = 1.06;

    const light = new T.DirectionalLight(0xfff1de, 2.45);
    light.position.set(-2.2, 5.4, 6);
    scene.add(light);
    const edge = new T.DirectionalLight(0xe0ebff, 2.8);
    edge.position.set(6, 3.2, -3.2);
    scene.add(edge);
    const fill = new T.DirectionalLight(0xe7eeff, .8);
    fill.position.set(5, -.8, 4);
    scene.add(fill);
    scene.add(new T.HemisphereLight(0xf7f7ff, 0x726456, .68));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    light.castShadow = true;
    light.shadow.mapSize.set(1024, 1024);
    Object.assign(light.shadow.camera, {left: -5, right: 5, bottom: -5, top: 5, near: 1, far: 20});
    light.shadow.camera.updateProjectionMatrix();
    light.shadow.bias = -.00012;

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
        [0, '#f8fafc'], [.26, '#b8c8d7'], [.43, '#506070'],
        [.48, '#24292e'], [.54, '#11151b'], [.67, '#54504c'], [1, '#a19c92']
      ]) gradient.addColorStop(stop, color);
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 512, 256);
      // Narrow light sources give the folds and machined edges distinct reflections.
      for (const [x, y, w, h, color] of [
        [14, 58, 60, 83, '#fffaf1'], [84, 70, 5, 92, '#fff'],
        [122, 64, 18, 123, '#101720'], [158, 96, 28, 89, '#f4f4f1'],
        [230, 32, 96, 75, '#fff'], [342, 72, 10, 106, '#eef7ff'],
        [367, 40, 31, 135, '#15191f'], [412, 54, 59, 117, '#e1ebf3'],
        [478, 56, 6, 116, '#fff']
      ]) {
        ctx.fillStyle = color;
        ctx.fillRect(x, y, w, h);
      }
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

    const reflections = canvasTexture(256, 256, (ctx) => {
      const gradient = ctx.createLinearGradient(0, 0, 30, 256);
      for (const [stop, color] of [
        [0, '#5d768f'], [.28, '#aecbda'], [.53, '#e1e6e5'],
        [.61, '#7b97a7'], [.73, '#385064'], [1, '#18232f']
      ]) gradient.addColorStop(stop, color);
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 256, 256);
      // Soft oblique reflections across the two panes on either side of the transom.
      const band = ctx.createLinearGradient(0, 0, 256, 75);
      for (const [u, color] of [[0,'#0e203366'], [.22,'#fff0'], [.23,'#fff4'],
        [.38,'#fff1'], [.39,'#0d1d2c22'], [.69,'#0d2033aa'], [.7,'#fff2'], [1,'#fff0']]) {
        band.addColorStop(u, color);
      }
      ctx.fillStyle = band;
      ctx.fillRect(0, 0, 256, 256);
    });
    reflections.colorSpace = T.SRGBColorSpace;

    // Grain follows the extrusion, with contact shading in the part's own UV space.
    // Generate the finishes once so the detail needs no image download or post-processing.
    function satin(w, h, vertical, shade) {
      const map = canvasTexture(w, h, (ctx) => {
        let seed = 9847;
        function noise() {
          seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
          return (seed >>> 24) / 255 - .5;
        }
        const streaks = Array.from({length: vertical ? w : h}, noise);
        const pixels = ctx.createImageData(w, h);
        for (let y = 0, k = 0; y < h; y++) {
          for (let x = 0; x < w; x++, k += 4) {
            const value = 225 + streaks[vertical ? x : y] * 38 + noise() * 32;
            pixels.data[k] = pixels.data[k + 1] = pixels.data[k + 2] = value;
            pixels.data[k + 3] = 255;
          }
        }
        ctx.putImageData(pixels, 0, 0);
        ctx.scale(w, h);
        shade?.(ctx);
      });
      map.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
      return map;
    }

    function contact(ctx, x, y, rx, ry) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(rx, ry);
      const shadow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      shadow.addColorStop(0, '#000e');
      shadow.addColorStop(.55, '#000a');
      shadow.addColorStop(1, '#0000');
      ctx.fillStyle = shadow;
      ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();
    }
    const bladeMap = satin(384, 1024, true, (ctx) => {
      for (const level of railLevels) contact(ctx, .105, .5 - level / height, .16, .019);
      const reflection = ctx.createLinearGradient(0, 0, 1, .06);
      for (const [u, color] of [[0,'#0008'], [.17,'#0003'], [.55,'#fff6'], [1,'#0004']]) {
        reflection.addColorStop(u, color);
      }
      ctx.fillStyle = reflection;
      ctx.fillRect(0, 0, 1, 1);
    });
    const channelMap = satin(512, 256, false);
    channelMap.wrapS = channelMap.wrapT = T.RepeatWrapping;
    channelMap.repeat.set(3, 5);
    const plateMap = satin(384, 256, false, (ctx) => {
      for (const sign of [-1, 1]) {
        contact(ctx, .5 + sign * .09 / .228, .51, .12, .18);
        contact(ctx, .5 + sign * .048 / .228, .51, .14, .74);
      }
    });
    const cheekMap = satin(320, 256, false, (ctx) => {
      contact(ctx, .23, .51, .196, .204);
      const shade = ctx.createLinearGradient(.66, 0, 1, 0);
      shade.addColorStop(0, '#0000');
      shade.addColorStop(1, '#0009');
      ctx.fillStyle = shade;
      ctx.fillRect(0, 0, 1, 1);
    });

    const frameMetal = material(0, 0x64686a, .68, .34);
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
    const fin = material(1, 0xc3b9a7, .82, .32, {map: bladeMap});
    const finEdge = material(1, 0xe7dcc5, .82, .23);
    const finSeal = material(-1, 0x39362f, .5, .42);
    const rail = material(2, 0xb8c3ce, .83, .3, {map: channelMap});
    const plate = material(3, 0xc7c8c8, .68, .31, {map: plateMap});
    const bracket = material(3, 0xc7c8c8, .68, .31, {map: cheekMap});
    const spacer = material(-1, 0x343b40, .52, .43);
    const washer = material(-1, 0xb2b9c3, .92, .23);
    const bolt = material(-1, 0xe5e7eb, .91, .21);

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

    function extrusion(profile, depth, bevel = 0) {
      const shape = new T.Shape();
      profile.forEach(([x, y], i) => i ? shape.lineTo(x, y) : shape.moveTo(x, y));
      shape.closePath();
      return new T.ExtrudeGeometry(shape, {
        depth: depth - 2 * bevel, bevelEnabled: bevel > 0,
        bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 3
      }).translate(0, 0, bevel);
    }

    function mapFaces(geometry, u, v) {
      const {uv, position} = geometry.attributes;
      const p = new T.Vector3();
      for (let i = 0; i < position.count; i++) {
        p.fromBufferAttribute(position, i);
        uv.setXY(i, u(p), v(p));
      }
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
      [-.143, -.055], [-.146, -.058], [-.300, -.058], [-.303, -.055],
      [-.303, -.034], [-.302, -.033], [-.293, -.033], [-.292, -.034],
      [-.292, -.044], [-.290, -.046], [-.158, -.046], [-.155, -.043],
      [-.155, .043], [-.158, .046], [-.290, .046], [-.292, .044],
      [-.292, .034], [-.293, .033], [-.302, .033], [-.303, .034],
      [-.303, .055], [-.300, .058], [-.146, .058], [-.143, .055]
    ], width, .0008).rotateY(Math.PI / 2);
    mapFaces(railGeometry, p => p.x, p => p.y + p.z);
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
    mapFaces(finGeometry, p => (p.z - .376) / .366, p => p.y / height);
    const noseGeometry = extrusion([
      [-.031, -.718], [.031, -.718], [.036, -.727], [.035, -.735],
      [.028, -.742], [-.028, -.742], [-.035, -.735], [-.036, -.727]
    ], height).rotateX(-Math.PI / 2);
    const bladeMatrices = [];
    const plateMatrices = [];
    const gussetMatrices = [];
    const washerMatrices = [];
    const boltMatrices = [];
    const plateGeometry = extrusion([
      [-.114, -.068], [-.108, -.074], [.108, -.074], [.114, -.068],
      [.114, .068], [.108, .074], [-.108, .074], [-.114, .068]
    ], .012, .0014);
    mapFaces(plateGeometry, p => .5 + p.x / .228, p => .5 + p.y / .148);
    const cheek = extrusion([
      [-.318, -.064], [-.329, -.064], [-.436, -.031], [-.446, -.024],
      [-.45, -.014], [-.45, .014], [-.446, .024], [-.436, .031],
      [-.329, .064], [-.318, .064]
    ], .01, .0013).rotateY(Math.PI / 2);
    mapFaces(cheek, p => (.45 - p.z) / .132, p => .5 + p.y / .128);

    // Closed radial sections: a steel washer and a chamfered six-sided head.
    function turnedPart(profile, segments) {
      return new T.LatheGeometry(profile.map(([r, y]) => new T.Vector2(r, y)), segments);
    }
    const washerGeometry = turnedPart([
      [.007, 0], [.016, 0], [.0166, .0006], [.0166, .0034],
      [.016, .004], [.007, .004], [.007, 0]
    ], 48);
    const headGeometry = turnedPart([
      [0, -.004], [.007, -.004], [.007, 0], [.011, 0], [.0128, .0011],
      [.0128, .0084], [.0108, .01], [.0094, .01], [.009, .0096], [0, .0096]
    ], 6).toNonIndexed();
    headGeometry.computeVertexNormals();

    for (let i = 0; i < fins; i++) {
      const x = -width / 2 + (i + .5) * width / fins;
      bladeMatrices.push(matrix(x, -height / 2, 0));
      for (const side of [-1, 1]) {
        box(1, finSeal, x + side * .036, 0, .411, .002, height, .005);
      }
      for (const y of railLevels) {
        box(3, spacer, x, y, .3045, .216, .121, .003);
        plateMatrices.push(matrix(x, y, .306));
        box(3, spacer, x, y, .402, .086, .044, .052);
        for (const side of [-1, 1]) {
          gussetMatrices.push(matrix(x + side * .048 - .005, y, 0));
          washerMatrices.push(matrix(x + side * .09, y, .318, Math.PI / 2));
          boltMatrices.push(matrix(x + side * .09, y, .322, Math.PI / 2));
          washerMatrices.push(matrix(x + side * .053, y, .419, 0, -side * Math.PI / 2));
          boltMatrices.push(matrix(x + side * .057, y, .419, 0, -side * Math.PI / 2));
        }
      }
    }

    instance(1, fin, finGeometry, bladeMatrices);
    instance(1, finEdge, noseGeometry, bladeMatrices);
    instance(3, plate, plateGeometry, plateMatrices);
    instance(3, bracket, cheek, gussetMatrices);
    instance(3, washer, washerGeometry, washerMatrices);
    instance(3, bolt, headGeometry, boltMatrices);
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

    // Yaw, pitch, layer separation and progress from bay to fin to joint.
    const views = [[.55, .22, 0, 0], [-.78, .31, 1, 0], [0, 0, 0, 0], [-.89, .29, 0, 1]];
    const finView = [-.78, .12, 0, .5];
    const offsets = [0, 2.35, .68, 1.5];
    const finCentre = new T.Vector3((width - width / fins) / 2, 0, .53);
    const joint = new T.Vector3(finCentre.x + .042, railLevels[1] - .012, .37);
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
    const cheekPoint = new T.Vector3(finCentre.x + .053, railLevels[1] + .025, .364);
    const boltPoint = new T.Vector3(finCentre.x + .09, railLevels[1], .332);
    const lowerPoint = new T.Vector3(cheekPoint.x, railLevels[0] + .025, cheekPoint.z);
    function leader(i, point, label) {
      const tip = layers[3].localToWorld(point.clone()).project(camera);
      const x = (1 + tip.x) * space.clientWidth / 2;
      const y = (1 - tip.y) * space.clientHeight / 2;
      const labelX = label.offsetLeft + label.offsetWidth * (label.offsetLeft < x ? .85 : .15);
      const labelY = label.offsetTop + label.offsetHeight * .5;
      leaders[i].setAttribute('d', `M${labelX} ${labelY} L${x} ${y}`);
      dots[i].setAttribute('cx', x);
      dots[i].setAttribute('cy', y);
    }
    function draw() {
      const viewWidth = space.clientWidth;
      const viewHeight = space.clientHeight;
      if (!viewWidth || !viewHeight) return;

      const ratio = viewWidth / viewHeight;
      const fullSize = Math.max(8.65, (viewHeight < 465 ? 7.95 : 7.25) * ratio) + spread * 1.25;
      const finSize = Math.max(3.4, 5.85 * ratio);
      const closeSize = Math.max(.418, (viewHeight < 460 ? .485 : .408) * ratio);
      const focus = Math.min(1, zoom * 2);
      const close = Math.max(0, zoom * 2 - 1);
      const size = T.MathUtils.lerp(fullSize, finSize, focus) * (closeSize / finSize) ** close;
      camera.left = -size / 2;
      camera.right = size / 2;
      camera.top = size * viewHeight / viewWidth / 2;
      camera.bottom = -camera.top;
      camera.position.set(0, 0, 15);
      camera.updateProjectionMatrix();
      layers.forEach((layer, i) => { layer.position.z = (introLayers?.[i] ?? spread) * offsets[i]; });
      bay.rotation.set(tilt, angle, 0, 'XYZ');
      pivot.set(0, 0, spread * 1.05).lerp(finCentre, focus);
      if (close) pivot.lerp(joint, (finSize - size) / (finSize - closeSize));
      bay.position.copy(pivot.negate().applyEuler(bay.rotation));
      dimensions.visible = !introLayers && spread < .1 && zoom < .04;
      widthLabel.hidden = !dimensions.visible;
      heightLabel.hidden = !dimensions.visible;
      // Concentrate the same shadow map on the millimetre-scale fixings in the close-up.
      const span = Math.max(.35, size * .72);
      Object.assign(light.shadow.camera, {left: -span, right: span, top: span, bottom: -span});
      light.shadow.camera.updateProjectionMatrix();
      light.shadow.normalBias = span * .002;
      renderer.render(scene, camera);
      if (dimensions.visible) {
        placeLabel(widthLabel, 0, -2.36);
        placeLabel(heightLabel, -3.4, 0);
      }
      const oneFin = mode === 3 && Math.abs(zoom - .5) < .01;
      const atJoint = mode === 3 && zoom >= .998;
      drawing.classList.toggle('one-fin', oneFin);
      jointNotes.hidden = !oneFin && !atJoint;
      // Once the automatic move finishes, the reader can hold either view indefinitely.
      jointCount.hidden = mode !== 3 || (tour && !atJoint);
      if (!jointNotes.hidden) {
        const labels = oneFin ? finLabels : closeLabels;
        if (countNote.textContent !== labels[0]) {
          [countNote.textContent, boltNote.textContent] = labels;
        }
        leader(0, cheekPoint, countNote);
        leader(1, oneFin ? lowerPoint : boltPoint, boltNote);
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

    let startTime, origin, tour;
    function tick(now) {
      const elapsed = now - startTime;
      const locate = tour && elapsed < 1580 && !reducedMotion.matches;
      const from = tour && !locate ? finView : origin;
      const to = locate ? finView : goal;
      const progress = reducedMotion.matches ? 1 : ease(locate ? elapsed / 640
        : tour ? (elapsed - 1580) / 900 : elapsed / 760);
      // Hold the view of both connections without rendering it repeatedly.
      if (locate && progress === 1 && zoom === finView[3]) {
        frame = requestAnimationFrame(tick);
        return;
      }
      [angle, tilt, spread, zoom] = to.map((value, i) => T.MathUtils.lerp(from[i], value, progress));
      draw();
      frame = locate || progress < 1 ? requestAnimationFrame(tick) : 0;
    }
    function move(next, explain = false) {
      stopFrame();
      origin = [angle, tilt, spread, zoom];
      goal = next;
      tour = explain;
      startTime = performance.now();
      tick(startTime);
    }
    function highlight() {
      const accent = new T.Color(0xff9900);
      for (const [item, surface, base] of materials) {
        const active = selected === item && surface !== gasket;
        surface.color.setHex(base);
        surface.emissive.setHex(0);
        if (active) {
          if (surface === glass) continue;
          surface.color.lerp(accent, .96);
          if (item !== 3 || mode !== 3) surface.emissive.setHex(0x612900);
        }
      }
    }
    function markMode(index) {
      mode = index;
      modeButtons.forEach((button) => button.setAttribute('aria-pressed', Number(button.dataset.mode) === index));
      detail.setAttribute('aria-pressed', index === 3);
      drawing.classList.toggle('in-detail', index === 3);
      highlight();
    }
    function setMode(index) {
      markMode(index);
      move(views[index], index === 3);
    }
    detail.addEventListener('click', () => {
      if (mode === 3) setMode(0);
      else {
        setMode(3);
        choose(3);
      }
    }, controls);
    jointCount.addEventListener('click', () => {
      move(goal[3] === finView[3] ? views[3] : finView);
    }, controls);
    example.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && mode === 3) setMode(0);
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
    const bound = (value) => mode === 3 ? T.MathUtils.clamp(value, -1.22, -.55)
      : T.MathUtils.clamp(value, -1.15, 1.15);
    let start;
    space.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || !event.isPrimary) return;
      canvas.setPointerCapture(event.pointerId);
      if (mode === 3 && frame) {
        stopFrame();
        [angle, tilt, spread, zoom] = goal;
        draw();
      }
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
      const yaw = bound(goal[0] + (event.key === 'ArrowLeft' ? -.18 : .18));
      move([yaw, goal[1], goal[2], goal[3]]);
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
