const prefersReducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const normalizePath = (path) => path.replace(/\/index\.html?$/i, '/').replace(/\/+$/, '') || '/';

/* ======================================================================== */
/* The dithered field                                                        */
/*                                                                           */
/* The silhouette is traced from the reference layout: a solid black pixel    */
/* mass over the right and bottom of the page, with holes and islands. Every  */
/* cell carries a small registration tick. A restrained white character trail */
/* follows the cursor path, with Bayer dithering and a gradual fade behind it. */
/* ======================================================================== */

const FIELD_ROWS = [
  '.................###.....................',
  '..................#......................',
  '.........................................',
  '.........................................',
  '....................................#....',
  '...............................#...##..#.',
  '...............................######..##',
  '................................####.#.##',
  '................................###.#####',
  '................................####..###',
  '...................#......##...##########',
  '...................#.####################',
  '..................##..###################',
  '..................#######################',
  '.........###.....########################',
  '.........#.#.############################',
  '..#.#..####.#######################.#####',
  '######.#############################.###.',
  '#####.#############################..#...',
  '###############################.##.......',
  '################################.........',
  '###################.#########............',
  '####################.#####.#.............',
  '##################.#.#.##.##.............',
  '#####################.##.##..............',
  '#####################.###.#..............'
];

const FIELD_COLS = FIELD_ROWS[0].length;
const INK = '#111109';
const PAPER = '#f4f3ee';

/* Ordered-dither threshold matrix (Bayer 4×4, values 0..15). A cell's light
   level is compared against the threshold at its position, so flat mid-tones
   become a regular pattern of characters instead of a smooth wash. */
const BAYER4 = [
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
];

/* A restrained, conventional ASCII density ramp, from sparse to dense. */
const FIELD_GLYPHS = ' .:-=+*#%@';
const FIELD_TRAIL_MS = 760;

function mountField(canvas, host) {
  const context = canvas.getContext('2d');
  const layer = document.createElement('canvas');

  let width = 0;
  let height = 0;
  let cell = 34;
  let cols = 0;
  let rows = 0;
  let filled = null;
  let heat = null;
  let dpr = 1;

  const trail = [];
  let frame = 0;
  let busy = false;
  let hasHeat = false;

  function isFilled(col, row) {
    const gx = clamp(Math.round((col / Math.max(1, cols - 1)) * (FIELD_COLS - 1)), 0, FIELD_COLS - 1);
    const gy = clamp(Math.round((row / Math.max(1, rows - 1)) * (FIELD_ROWS.length - 1)), 0, FIELD_ROWS.length - 1);
    return FIELD_ROWS[gy][gx] === '#';
  }

  function rebuild() {
    const rect = host.getBoundingClientRect();
    width = Math.max(1, Math.round(rect.width));
    height = Math.max(1, Math.round(rect.height));
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    cell = clamp(Math.round(width / (FIELD_COLS * 1.4)), 12, 34);
    cols = Math.ceil(width / cell);
    rows = Math.ceil(height / cell);

    filled = new Uint8Array(cols * rows);
    heat = new Float32Array(cols * rows);
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        filled[row * cols + col] = isFilled(col, row) ? 1 : 0;
      }
    }

    drawLayer();
    paint();
  }

  /* The still mass — solid cells and registration ticks — is drawn once into an
     offscreen canvas; every frame only the pixels near the pointer are redrawn. */
  function drawLayer() {
    layer.width = canvas.width;
    layer.height = canvas.height;
    const context2d = layer.getContext('2d');
    context2d.setTransform(dpr, 0, 0, dpr, 0, 0);
    context2d.clearRect(0, 0, width, height);

    context2d.fillStyle = INK;
    for (let row = 0; row < rows; row += 1) {
      const y = row * cell;
      for (let col = 0; col < cols; col += 1) {
        if (filled[row * cols + col]) context2d.fillRect(col * cell, y, cell, cell);
      }
    }

    for (let row = 0; row <= rows; row += 1) {
      for (let col = 0; col <= cols; col += 1) {
        const onBlack = filled[clamp(row, 0, rows - 1) * cols + clamp(col, 0, cols - 1)] === 1;
        context2d.fillStyle = onBlack ? 'rgba(244, 243, 238, 0.22)' : 'rgba(17, 17, 9, 0.13)';
        context2d.fillRect(col * cell - 1.5, row * cell - 1.5, 3, 3);
      }
    }
  }

  function paint() {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.drawImage(layer, 0, 0);
    context.setTransform(dpr, 0, 0, dpr, 0, 0);

    // The white character trail is the light source; no radial halo or cursor
    // spot. A fixed ASCII ramp and Bayer threshold keep its texture coherent.
    if (hasHeat) {
      context.font = `${Math.max(7, Math.round(cell * 0.72))}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      for (let row = 0; row < rows; row += 1) {
        const y = row * cell;
        for (let col = 0; col < cols; col += 1) {
          const index = row * cols + col;
          if (!filled[index]) continue;
          const level = heat[index];
          if (level < 0.015) continue;
          const x = col * cell;
          const bayer = BAYER4[(row % 4) * 4 + (col % 4)] / 15;
          const value = clamp(level + (bayer - 0.5) * 0.16, 0, 1);
          const glyph = FIELD_GLYPHS[Math.round(value * (FIELD_GLYPHS.length - 1))];
          // Keep the underlying tile and registration marks untouched; the
          // glyph itself fades in gently instead of flashing a whole bright cell.
          context.globalAlpha = clamp(Math.pow(level, 1.15) * 0.62, 0, 0.62);
          context.fillStyle = PAPER;
          context.fillText(glyph, x + cell / 2, y + cell / 2 + 1);
          context.globalAlpha = 1;
        }
      }
    }

  }

  function recordTrailPoint(x, y, now) {
    const previous = trail[trail.length - 1];
    if (!previous || now - previous.time > FIELD_TRAIL_MS) {
      trail.length = 0;
      trail.push({ x, y, time: now });
      return;
    }

    const distance = Math.hypot(x - previous.x, y - previous.y);
    const minSpacing = Math.max(2.5, cell * 0.18);
    if (distance < minSpacing) return;

    // Interpolate long pointer jumps so a quick flick leaves a continuous line.
    const steps = Math.ceil(distance / Math.max(3, cell * 0.32));
    for (let step = 1; step <= steps; step += 1) {
      const t = step / steps;
      trail.push({
        x: previous.x + (x - previous.x) * t,
        y: previous.y + (y - previous.y) * t,
        time: previous.time + (now - previous.time) * t,
      });
    }
    if (trail.length > 80) trail.splice(0, trail.length - 80);
  }

  function updateHeat(now) {
    while (trail.length && now - trail[0].time > FIELD_TRAIL_MS) trail.shift();
    const radius = cell * 1.65;
    let energy = 0;

    for (let row = 0; row < rows; row += 1) {
      const cy = row * cell + cell / 2;
      for (let col = 0; col < cols; col += 1) {
        const index = row * cols + col;
        let target = 0;
        if (filled[index] && trail.length) {
          const cx = col * cell + cell / 2;
          if (trail.length === 1) {
            const point = trail[0];
            const age = clamp(1 - (now - point.time) / FIELD_TRAIL_MS, 0, 1);
            const distance = Math.hypot(cx - point.x, cy - point.y);
            target = Math.pow(clamp(1 - distance / radius, 0, 1), 2) * age;
          } else {
            for (let i = 1; i < trail.length; i += 1) {
              const a = trail[i - 1];
              const b = trail[i];
              const dx = b.x - a.x;
              const dy = b.y - a.y;
              const lengthSq = dx * dx + dy * dy;
              const t = lengthSq ? clamp(((cx - a.x) * dx + (cy - a.y) * dy) / lengthSq, 0, 1) : 0;
              const distance = Math.hypot(cx - (a.x + dx * t), cy - (a.y + dy * t));
              const age = clamp(1 - (now - b.time) / FIELD_TRAIL_MS, 0, 1);
              const strength = Math.pow(clamp(1 - distance / radius, 0, 1), 2) * age;
              if (strength > target) target = strength;
            }
          }
        }

        const current = heat[index];
        heat[index] = current + (target - current) * (target > current ? 0.3 : 0.085);
        energy += heat[index];
      }
    }
    return energy;
  }

  function loop(now) {
    frame = 0;
    const energy = updateHeat(now);
    hasHeat = energy > 0.02;
    paint();
    if (!prefersReducedMotion && (trail.length || energy > 0.05)) {
      frame = requestAnimationFrame(loop);
      busy = true;
    } else {
      busy = false;
    }
  }

  function wake() {
    if (busy || frame) return;
    frame = requestAnimationFrame(loop);
    busy = true;
  }

  function trackPointer(event) {
    const rect = host.getBoundingClientRect();
    recordTrailPoint(event.clientX - rect.left, event.clientY - rect.top, performance.now());
    wake();
  }

  host.addEventListener('pointermove', trackPointer, { passive: true });
  host.addEventListener('pointerdown', trackPointer, { passive: true });
  host.addEventListener('pointerleave', () => {
    if (prefersReducedMotion) {
      trail.length = 0;
      heat.fill(0);
      hasHeat = false;
      paint();
    } else {
      wake();
    }
  });

  if ('ResizeObserver' in window) {
    let resizeFrame = 0;
    new ResizeObserver(() => {
      if (resizeFrame) cancelAnimationFrame(resizeFrame);
      resizeFrame = requestAnimationFrame(() => { resizeFrame = 0; rebuild(); });
    }).observe(host);
  } else {
    window.addEventListener('resize', rebuild);
  }

  rebuild();
}

/* ======================================================================== */
/* Plates — photography reduced to a dither, revealed under the cursor      */
/* ======================================================================== */

const GLYPH_SYMBOLS = ' .·:;+*#%@▓∷⌁';
const plateState = new WeakMap();
let plateManifest = null;
let glyphManifest = null;
let plateReady = null;

async function loadPlateData() {
  plateReady ||= Promise.all([
    fetch('/assets/plates/manifest.json').then((response) => response.json()),
    fetch('/assets/plates/glyphs.json').then((response) => response.json()),
  ]).then(([manifest, glyphs]) => {
    plateManifest = new Map(manifest.map((entry) => [entry.slug, entry]));
    glyphManifest = glyphs;
    return plateManifest;
  }).catch((error) => {
    console.warn('Plate artwork unavailable.', error);
    return new Map();
  });
  return plateReady;
}

function decodeGlyphs(encoded) {
  const binary = atob(encoded.cells);
  const cells = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) cells[i] = binary.charCodeAt(i);
  return { cols: encoded.cols, rows: encoded.rows, cells };
}

function drawGlyphs(state) {
  const { canvas, grid, colors } = state;
  if (!grid) return;
  const rect = canvas.getBoundingClientRect();
  const width = Math.max(24, Math.round(rect.width));
  const height = Math.max(24, Math.round(rect.height));
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  const context = canvas.getContext('2d');
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = colors[3] || '#ffffff';
  const cellWidth = canvas.width / grid.cols;
  const cellHeight = canvas.height / grid.rows;
  context.font = `${Math.max(6, Math.round(cellHeight * .95))}px ui-monospace, monospace`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  for (let row = 0; row < grid.rows; row += 1) {
    for (let col = 0; col < grid.cols; col += 1) {
      const value = grid.cells[row * grid.cols + col];
      const symbol = GLYPH_SYMBOLS[clamp(Math.round((1 - value / 255) * (GLYPH_SYMBOLS.length - 1)), 0, GLYPH_SYMBOLS.length - 1)];
      if (symbol === ' ') continue;
      context.fillText(symbol, (col + .5) * cellWidth, (row + .5) * cellHeight);
    }
  }
  state.drawnAt = `${width}x${height}`;
}

function activatePlate(element) {
  const state = plateState.get(element);
  if (!state) return;
  if (!state.hasPoint) {
    element.style.setProperty('--mx', '50%');
    element.style.setProperty('--my', '50%');
  }
  const rect = element.getBoundingClientRect();
  if (state.drawnAt !== `${Math.round(rect.width)}x${Math.round(rect.height)}`) drawGlyphs(state);
  element.classList.add('is-live');
}

function hydratePlate(element, entry) {
  if (plateState.has(element)) return;
  const grid = glyphManifest?.[entry.slug] ? decodeGlyphs(glyphManifest[entry.slug]) : null;

  const art = document.createElement('span');
  art.className = 'plate__art';
  art.style.setProperty('--art', `url('/assets/plates/${entry.dither.src}')`);

  const photo = document.createElement('img');
  photo.className = 'plate__photo';
  photo.src = `/assets/plates/${entry.photo.src}`;
  photo.alt = entry.alt;
  photo.loading = 'lazy';
  photo.decoding = 'async';
  photo.draggable = false;

  const canvas = document.createElement('canvas');
  canvas.className = 'plate__glyphs';
  canvas.setAttribute('aria-hidden', 'true');

  const tag = element.querySelector('.plate-tag');
  element.prepend(art, photo);
  element.insertBefore(canvas, tag || null);

  const state = { canvas, grid, colors: entry.colors, drawnAt: '', hasPoint: false };
  plateState.set(element, state);

  const point = (event) => {
    const rect = element.getBoundingClientRect();
    element.style.setProperty('--mx', `${event.clientX - rect.left}px`);
    element.style.setProperty('--my', `${event.clientY - rect.top}px`);
    state.hasPoint = true;
  };

  element.addEventListener('pointerenter', (event) => {
    if (event.pointerType === 'touch') return;
    point(event);
    activatePlate(element);
  });
  element.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'touch') return;
    point(event);
    if (!element.classList.contains('is-live')) activatePlate(element);
  }, { passive: true });
  element.addEventListener('pointerleave', () => element.classList.remove('is-live'));
  element.addEventListener('pointerdown', (event) => {
    if (event.pointerType !== 'touch') return;
    point(event);
    activatePlate(element);
  });
  element.addEventListener('pointerup', (event) => {
    if (event.pointerType !== 'touch') return;
    window.setTimeout(() => element.classList.remove('is-live'), 1400);
  });
  element.addEventListener('focus', () => activatePlate(element));
  element.addEventListener('blur', () => element.classList.remove('is-live'));
}

const plateObserver = 'IntersectionObserver' in window
  ? new IntersectionObserver((entries, observer) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const item = plateManifest?.get(entry.target.dataset.plate);
      if (item) hydratePlate(entry.target, item);
      observer.unobserve(entry.target);
    }
  }, { root: document.querySelector('.deck'), rootMargin: '0px 800px 0px 800px', threshold: 0.01 })
  : null;

function registerPlate(element) {
  if (!element.classList.contains('plate')) element.classList.add('plate');
  if (plateObserver) plateObserver.observe(element);
  else {
    const item = plateManifest?.get(element.dataset.plate);
    if (item) hydratePlate(element, item);
  }
}

const WALL_PLATES = [
  'chamber-02', 'crowd-01', 'cloud-01', 'statue-01', 'paper-02', 'bloom-02',
  'cloud-02', 'chamber-03', 'crowd-02', 'statue-02', 'keys-03', 'storm-02',
  'cloud-03', 'crowd-03', 'paper-03', 'statue-05', 'bloom-03', 'keys-04',
];

function buildWall() {
  const wall = document.querySelector('[data-plate-wall]');
  if (!wall || wall.childElementCount) return;
  WALL_PLATES.forEach((slug, index) => {
    const entry = plateManifest?.get(slug);
    const figure = document.createElement('figure');
    figure.className = 'plate';
    figure.dataset.plate = slug;
    figure.tabIndex = 0;
    figure.setAttribute('role', 'img');
    const caption = document.createElement('figcaption');
    caption.className = 'plate-tag';
    caption.innerHTML = `<span>${String(index + 1).padStart(2, '0')}</span>${entry?.alt ?? slug}`;
    figure.append(caption);
    wall.append(figure);
  });
  wall.querySelectorAll('[data-plate]').forEach(registerPlate);
}

/* ======================================================================== */
/* Deck — Lenis smooth horizontal scroll, snapping, keys, drag, links       */
/* ======================================================================== */

function setupDeck(deck) {
  const track = deck.querySelector('.deck-track') || deck;
  const panels = [...track.querySelectorAll(':scope > section')];
  if (panels.length < 2) return;

  const labelOf = (panel, index) => panel.dataset.label
    || panel.getAttribute('aria-label')
    || panel.querySelector('h1, h2')?.textContent.replace(/\s+/g, ' ').trim()
    || `Section ${index + 1}`;

  /* ------------------------------------------------------------ scrubber */

  const scrubber = document.createElement('nav');
  scrubber.className = 'scrubber';
  scrubber.setAttribute('aria-label', 'Chapter navigation');
  scrubber.innerHTML = '<span class="scrubber-label" aria-live="polite"></span>'
    + '<div class="scrubber-ticks"></div>'
    + '<span class="scrubber-count" aria-hidden="true"></span>'
    + '<button class="scrubber-arrow scrubber-prev" type="button" aria-label="Previous chapter"><svg class="icon" aria-hidden="true"><use href="#i-chevron-left"></use></svg></button>'
    + '<button class="scrubber-arrow scrubber-next" type="button" aria-label="Next chapter"><svg class="icon" aria-hidden="true"><use href="#i-chevron-right"></use></svg></button>';
  const ticks = scrubber.querySelector('.scrubber-ticks');
  const label = scrubber.querySelector('.scrubber-label');
  const counter = scrubber.querySelector('.scrubber-count');
  const previous = scrubber.querySelector('.scrubber-prev');
  const next = scrubber.querySelector('.scrubber-next');

  const tickButtons = panels.map((panel, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'scrubber-tick';
    button.setAttribute('aria-label', `Go to ${labelOf(panel, index)}`);
    button.addEventListener('click', () => go(index));
    ticks.append(button);
    return button;
  });
  document.body.append(scrubber);

  /* -------------------------------------------------------------- lenis */

  const Lenis = window.Lenis;
  const lenis = Lenis ? new Lenis({
    wrapper: deck,
    content: track,
    orientation: 'horizontal',
    gestureOrientation: 'both',
    lerp: 0.085,
    wheelMultiplier: 1,
    touchMultiplier: 1.8,
    smoothWheel: true,
    syncTouch: true,
    syncTouchLerp: 0.075,
    autoRaf: false,
  }) : null;

  if (lenis) {
    const raf = (time) => {
      lenis.raf(time);
      requestAnimationFrame(raf);
    };
    requestAnimationFrame(raf);
    deck.classList.add('has-lenis');
  }

  /* ----------------------------------------------------------- geometry */

  const maxScroll = () => Math.max(0, deck.scrollWidth - deck.clientWidth);
  const panelLeft = (index) => clamp(panels[index].offsetLeft, 0, maxScroll());
  const nearestIndex = (position) => {
    let best = 0;
    let bestDistance = Infinity;
    panels.forEach((panel, index) => {
      const distance = Math.abs(panelLeft(index) - position);
      if (distance < bestDistance) { bestDistance = distance; best = index; }
    });
    return best;
  };

  let active = 0;
  let suppressSnap = false;
  let snapTimer = 0;

  function update(index) {
    active = index;
    label.textContent = labelOf(panels[index], index);
    counter.textContent = `${String(index + 1).padStart(2, '0')} / ${String(panels.length).padStart(2, '0')}`;
    previous.disabled = index === 0;
    next.disabled = index === panels.length - 1;
    scrubber.toggleAttribute('data-hidden', index === 0);
    tickButtons.forEach((button, i) => {
      if (i === index) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
    });
  }

  function scrollToPosition(position, immediate = false) {
    const destination = clamp(position, 0, maxScroll());
    if (lenis) {
      lenis.scrollTo(destination, { immediate, duration: immediate ? 0 : 1.15, force: true });
    } else {
      deck.scrollTo({ left: destination, behavior: immediate ? 'auto' : 'smooth' });
    }
  }

  function go(index, immediate = false) {
    scrollToPosition(panelLeft(clamp(Math.round(index), 0, panels.length - 1)), immediate);
  }

  function snapToNearest() {
    if (suppressSnap) return;
    const nearest = nearestIndex(deck.scrollLeft);
    const target = panelLeft(nearest);
    if (Math.abs(target - deck.scrollLeft) > 1.5) scrollToPosition(target);
  }

  /* -------------------------------------------------------------- wheel */

  if (!lenis) {
    // Fallback: one gesture always moves exactly one chapter.
    let gesture = null;
    window.addEventListener('wheel', (event) => {
      if (event.ctrlKey || event.metaKey) return;
      const raw = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
      if (!raw) return;
      event.preventDefault();
      const direction = Math.sign(raw);
      const now = performance.now();
      const fresh = !gesture || now - gesture.last > 180 || direction !== gesture.direction;
      if (fresh) {
        gesture = { last: now, direction, steps: 1, excess: 0 };
        go(nearestIndex(deck.scrollLeft) + direction);
        return;
      }
      gesture.last = now;
      gesture.excess += Math.abs(raw) * (event.deltaMode === 0 ? 1 : 16);
      if (gesture.steps < 3 && gesture.excess >= clamp(deck.clientWidth * 0.16, 90, 260)) {
        gesture.excess = 0;
        gesture.steps += 1;
        go(nearestIndex(deck.scrollLeft) + direction);
      }
    }, { passive: false });
  }

  /* --------------------------------------------------------------- drag */

  let dragging = null;
  let suppressClick = false;

  deck.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (lenis && event.pointerType !== 'mouse') return; // Lenis owns touch
    if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable="true"]')) return;
    dragging = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      from: deck.scrollLeft,
      axis: null,
      moved: false,
      samples: [{ t: event.timeStamp, x: deck.scrollLeft }],
    };
    suppressClick = false;
    suppressSnap = true;
    window.clearTimeout(snapTimer);
  });

  deck.addEventListener('pointermove', (event) => {
    if (!dragging || dragging.id !== event.pointerId) return;
    const dx = event.clientX - dragging.x;
    const dy = event.clientY - dragging.y;

    if (!dragging.axis) {
      if (Math.abs(dx) < 5 && Math.abs(dy) < 5) return;
      dragging.axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
      if (dragging.axis === 'y' && event.pointerType === 'mouse') {
        dragging = null;
        suppressSnap = false;
        return;
      }
      if (dragging.axis === 'x') {
        dragging.moved = true;
        deck.classList.add('is-grabbing');
        try { deck.setPointerCapture(event.pointerId); } catch {}
      }
    }
    if (dragging.axis !== 'x') return;

    event.preventDefault();
    const position = clamp(dragging.from - dx, 0, maxScroll());
    scrollToPosition(position, true);
    dragging.samples.push({ t: event.timeStamp, x: position });
    if (dragging.samples.length > 8) dragging.samples.shift();
    if (Math.abs(dx) > 8) suppressClick = true;
  }, { passive: false });

  function finishDrag(event) {
    if (!dragging || dragging.id !== event.pointerId) return;
    const drag = dragging;
    dragging = null;
    deck.classList.remove('is-grabbing');

    if (drag.axis === 'y') {
      const dy = event.clientY - drag.y;
      go(nearestIndex(drag.from) + (Math.abs(dy) > 44 ? (dy < 0 ? 1 : -1) : 0));
      suppressSnap = false;
      return;
    }
    if (!drag.moved) { suppressSnap = false; return; }

    const recent = drag.samples.filter((sample) => event.timeStamp - sample.t < 130);
    let velocity = 0;
    if (recent.length > 1) {
      const first = recent[0];
      const last = recent[recent.length - 1];
      velocity = (last.x - first.x) / Math.max(16, last.t - first.t);
    }

    const origin = nearestIndex(drag.from);
    const projected = (deck.scrollLeft - drag.from) + velocity * 210;
    const threshold = deck.clientWidth * 0.12;
    let destination = origin;
    if (Math.abs(projected) > threshold) {
      const screens = clamp(Math.round(Math.abs(projected) / deck.clientWidth), 1, 2);
      destination = origin + Math.sign(projected) * screens;
    }
    go(destination);
    suppressSnap = false;
    window.setTimeout(() => { suppressClick = false; }, 0);
  }

  deck.addEventListener('pointerup', finishDrag);
  deck.addEventListener('pointercancel', finishDrag);
  deck.addEventListener('lostpointercapture', finishDrag);
  deck.addEventListener('click', (event) => {
    if (!suppressClick) return;
    event.preventDefault();
    event.stopPropagation();
    suppressClick = false;
  }, { capture: true });

  /* --------------------------------------------------------------- keys */

  window.addEventListener('keydown', (event) => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable="true"]')) return;
    const index = nearestIndex(deck.scrollLeft);
    switch (event.key) {
      case 'ArrowRight':
      case 'ArrowDown':
      case 'PageDown':
        event.preventDefault(); go(index + 1); break;
      case 'ArrowLeft':
      case 'ArrowUp':
      case 'PageUp':
        event.preventDefault(); go(index - 1); break;
      case 'Home':
        event.preventDefault(); go(0); break;
      case 'End':
        event.preventDefault(); go(panels.length - 1); break;
      default:
    }
  });

  /* ------------------------------------------------ links, hash and focus */

  function indexFromHash(hash) {
    if (!hash || hash === '#top') return 0;
    const id = decodeURIComponent(hash.slice(1));
    const panel = panels.find((item) => item.id === id);
    if (panel) return panels.indexOf(panel);
    const owner = document.getElementById(id)?.closest('section');
    return owner && panels.includes(owner) ? panels.indexOf(owner) : -1;
  }

  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target instanceof Element ? event.target.closest('a[href]') : null;
    if (!link || link.target === '_blank' || link.hasAttribute('download')) return;
    let url;
    try { url = new URL(link.getAttribute('href'), location.href); } catch { return; }
    if (url.origin !== location.origin || normalizePath(url.pathname) !== normalizePath(location.pathname)) return;
    if (!url.hash) return;
    const index = indexFromHash(url.hash);
    if (index < 0) return;
    event.preventDefault();
    go(index);
    if (location.hash !== url.hash) history.pushState(null, '', url.hash);
  });

  window.addEventListener('popstate', () => {
    const index = indexFromHash(location.hash);
    if (index >= 0) go(index);
  });

  deck.addEventListener('focusin', (event) => {
    const panel = event.target instanceof Element ? event.target.closest('section') : null;
    const index = panels.indexOf(panel);
    if (index > 0 && index !== active) go(index);
  });

  /* --------------------------------------------------------- housekeeping */

  deck.addEventListener('scroll', () => {
    const nearest = nearestIndex(deck.scrollLeft);
    if (nearest !== active) update(nearest);
    window.clearTimeout(snapTimer);
    if (suppressSnap) return;
    snapTimer = window.setTimeout(snapToNearest, 240);
  }, { passive: true });

  previous.addEventListener('click', () => go(nearestIndex(deck.scrollLeft) - 1));
  next.addEventListener('click', () => go(nearestIndex(deck.scrollLeft) + 1));

  let resizeFrame = 0;
  window.addEventListener('resize', () => {
    if (resizeFrame) cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(() => {
      resizeFrame = 0;
      scrollToPosition(panelLeft(active), true);
      document.querySelectorAll('[data-plate]').forEach((element) => {
        const state = plateState.get(element);
        if (state) state.drawnAt = '';
      });
    });
  });

  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  update(0);
  const initial = indexFromHash(location.hash);
  if (initial > 0) {
    update(initial);
    scrollToPosition(panelLeft(initial), true);
  }
}

/* ======================================================================== */
/* Boot                                                                     */
/* ======================================================================== */

async function boot() {
  const field = document.querySelector('.field');
  if (field) mountField(field, field.closest('section'));

  await loadPlateData();
  document.querySelectorAll('[data-plate]').forEach(registerPlate);
  buildWall();
  setupDeck(document.querySelector('.deck'));
}

boot();
