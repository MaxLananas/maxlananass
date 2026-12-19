const prefersReducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const normalizePath = (path) => path.replace(/\/index\.html?$/i, '/').replace(/\/+$/, '') || '/';

/* ------------------------------------------------------------------ intro -- */

const word = document.querySelector('.rotating-word');
if (word && !prefersReducedMotion) {
  const words = ['considered', 'useful', 'playful', 'careful'];
  let index = 0;
  window.setInterval(() => {
    word.classList.add('is-changing');
    window.setTimeout(() => {
      index = (index + 1) % words.length;
      word.textContent = words[index];
      word.classList.remove('is-changing');
    }, 240);
  }, 3400);
}

/* ----------------------------------------------------------------- plates -- */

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

function pointAt(state, clientX, clientY, element) {
  const rect = element.getBoundingClientRect();
  element.style.setProperty('--mx', `${clientX - rect.left}px`);
  element.style.setProperty('--my', `${clientY - rect.top}px`);
  state.hasPoint = true;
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
  const glyphGrid = glyphManifest?.[entry.slug] ? decodeGlyphs(glyphManifest[entry.slug]) : null;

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

  const state = { canvas, grid: glyphGrid, colors: entry.colors, drawnAt: '', hasPoint: false };
  plateState.set(element, state);

  element.addEventListener('pointerenter', (event) => {
    if (event.pointerType === 'touch') return;
    pointAt(state, event.clientX, event.clientY, element);
    activatePlate(element);
  });
  element.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'touch') return;
    pointAt(state, event.clientX, event.clientY, element);
    if (!element.classList.contains('is-live')) activatePlate(element);
  }, { passive: true });
  element.addEventListener('pointerleave', () => element.classList.remove('is-live'));
  element.addEventListener('pointerdown', (event) => {
    if (event.pointerType !== 'touch') return;
    pointAt(state, event.clientX, event.clientY, element);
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
      const slug = entry.target.dataset.plate;
      const item = plateManifest?.get(slug);
      if (item) hydratePlate(entry.target, item);
      observer.unobserve(entry.target);
    }
  }, { root: document.querySelector('.deck'), rootMargin: '0px 600px 0px 600px', threshold: 0.01 })
  : null;

function registerPlate(element) {
  if (!element.classList.contains('plate')) element.classList.add('plate');
  if (!element.dataset.alt) element.dataset.alt = element.querySelector('.plate-tag')?.textContent?.trim() || '';
  if (plateObserver) plateObserver.observe(element);
  else {
    const item = plateManifest?.get(element.dataset.plate);
    if (item) hydratePlate(element, item);
  }
}

/* ------------------------------------------------------------------ wall -- */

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

/* ------------------------------------------------------------------ deck -- */

function setupDeck(deck) {
  const panels = [...deck.querySelectorAll(':scope > section')];
  if (panels.length < 2) return;

  const labelOf = (panel, index) => panel.dataset.label
    || panel.getAttribute('aria-label')
    || panel.querySelector('h1, h2')?.textContent.replace(/\s+/g, ' ').trim()
    || `Section ${index + 1}`;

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

  const progressBar = document.querySelector('.scroll-progress span');

  /* -------------------------------------------------------------- geometry */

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
  let current = deck.scrollLeft;
  let target = current;
  let frame = 0;
  let dragging = null;
  let suppressClick = false;

  function paintProgress() {
    if (progressBar) progressBar.style.setProperty('--progress', (maxScroll() ? current / maxScroll() : 0).toFixed(4));
  }

  function update(index) {
    active = index;
    label.textContent = labelOf(panels[index], index);
    counter.textContent = `${String(index + 1).padStart(2, '0')} / ${String(panels.length).padStart(2, '0')}`;
    previous.disabled = index === 0;
    next.disabled = index === panels.length - 1;
    tickButtons.forEach((button, i) => {
      if (i === index) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
    });
    panels.forEach((panel, i) => panel.classList.toggle('is-current', i === index));
  }

  function syncActive() {
    const nearest = nearestIndex(current);
    if (nearest !== active) update(nearest);
    paintProgress();
  }

  function tick() {
    frame = 0;
    const distance = target - current;
    if (Math.abs(distance) < 0.75) {
      current = target;
      deck.scrollLeft = current;
      syncActive();
      return;
    }
    current += distance * 0.16;
    deck.scrollLeft = current;
    syncActive();
    frame = requestAnimationFrame(tick);
  }

  function pump() {
    if (!frame && !prefersReducedMotion) frame = requestAnimationFrame(tick);
  }

  function halt() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
  }

  function go(index, instant = false) {
    const destination = clamp(Math.round(index), 0, panels.length - 1);
    target = panelLeft(destination);
    if (instant || prefersReducedMotion) {
      halt();
      current = target;
      deck.scrollLeft = target;
      syncActive();
      return;
    }
    pump();
  }

  /* ----------------------------------------------------------------- wheel */

  // One wheel gesture always moves at least one chapter, whatever the device
  // reports: a line-based mouse wheel, a pixel trackpad flick or a page scroll.
  let gesture = null;
  window.addEventListener('wheel', (event) => {
    if (event.ctrlKey || event.metaKey) return;
    const raw = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    if (!raw) return;
    event.preventDefault();
    const direction = Math.sign(raw);
    const now = performance.now();
    const fresh = !gesture || now - gesture.last > 180 || direction !== gesture.direction;
    if (fresh) gesture = { last: now, direction, steps: 0, excess: 0 };
    gesture.last = now;

    if (fresh) {
      go(nearestIndex(target) + direction);
      gesture.steps = 1;
      return;
    }

    gesture.excess += Math.abs(raw) * (event.deltaMode === 0 ? 1 : 16);
    const threshold = clamp(deck.clientWidth * 0.16, 90, 260);
    if (gesture.steps < 3 && gesture.excess >= threshold) {
      gesture.excess = 0;
      gesture.steps += 1;
      go(nearestIndex(target) + direction);
    }
  }, { passive: false });

  /* ------------------------------------------------------------------ drag */

  deck.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable="true"]')) return;
    halt();
    current = deck.scrollLeft;
    target = current;
    paintProgress();
    dragging = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      from: current,
      axis: null,
      moved: false,
      samples: [{ t: event.timeStamp, x: current }],
    };
    suppressClick = false;
  });

  deck.addEventListener('pointermove', (event) => {
    if (!dragging || dragging.id !== event.pointerId) return;
    const dx = event.clientX - dragging.x;
    const dy = event.clientY - dragging.y;

    if (!dragging.axis) {
      if (Math.abs(dx) < 5 && Math.abs(dy) < 5) return;
      dragging.axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
      if (dragging.axis === 'y' && event.pointerType === 'mouse') { dragging = null; return; }
      if (dragging.axis === 'x') {
        dragging.moved = true;
        deck.classList.add('is-grabbing');
        try { deck.setPointerCapture(event.pointerId); } catch {}
      }
    }
    if (dragging.axis !== 'x') return;

    event.preventDefault();
    const position = clamp(dragging.from - dx, 0, maxScroll());
    current = position;
    target = position;
    deck.scrollLeft = position;
    dragging.samples.push({ t: event.timeStamp, x: position });
    if (dragging.samples.length > 8) dragging.samples.shift();
    if (Math.abs(dx) > 8) suppressClick = true;
    paintProgress();
    syncActive();
  }, { passive: false });

  function finishDrag(event) {
    if (!dragging || dragging.id !== event.pointerId) return;
    const drag = dragging;
    dragging = null;
    deck.classList.remove('is-grabbing');

    if (drag.axis === 'y') {
      const dy = event.clientY - drag.y;
      go(nearestIndex(drag.from) + (Math.abs(dy) > 44 ? (dy < 0 ? 1 : -1) : 0));
      return;
    }
    if (!drag.moved) return;

    const recent = drag.samples.filter((sample) => event.timeStamp - sample.t < 130);
    let velocity = 0;
    if (recent.length > 1) {
      const first = recent[0];
      const last = recent[recent.length - 1];
      velocity = (last.x - first.x) / Math.max(16, last.t - first.t);
    }

    const origin = nearestIndex(drag.from);
    const projected = (current - drag.from) + velocity * 210;
    const threshold = deck.clientWidth * 0.12;
    let destination = origin;
    if (Math.abs(projected) > threshold) {
      const screens = clamp(Math.round(Math.abs(projected) / deck.clientWidth), 1, 2);
      destination = origin + Math.sign(projected) * screens;
    }
    go(destination);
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

  /* ------------------------------------------------------------------ keys */

  window.addEventListener('keydown', (event) => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable="true"]')) return;
    const index = nearestIndex(target);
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
    if (frame || dragging) { paintProgress(); return; }
    if (Math.abs(deck.scrollLeft - target) > 1) {
      current = target = deck.scrollLeft;
      syncActive();
    } else {
      paintProgress();
    }
  }, { passive: true });

  let resizeFrame = 0;
  window.addEventListener('resize', () => {
    if (resizeFrame) cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(() => {
      resizeFrame = 0;
      halt();
      current = target = panelLeft(active);
      deck.scrollLeft = current;
      paintProgress();
      document.querySelectorAll('[data-plate]').forEach((element) => {
        const state = plateState.get(element);
        if (state) state.drawnAt = '';
      });
    });
  });

  previous.addEventListener('click', () => go(nearestIndex(target) - 1));
  next.addEventListener('click', () => go(nearestIndex(target) + 1));

  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  update(0);
  const initial = indexFromHash(location.hash);
  if (initial > 0) {
    update(initial);
    current = target = panelLeft(initial);
    deck.scrollLeft = current;
  }
  paintProgress();
}

/* ------------------------------------------------------------------- boot -- */

async function boot() {
  await loadPlateData();
  document.querySelectorAll('[data-plate]').forEach(registerPlate);
  buildWall();
  setupDeck(document.querySelector('.deck'));
}

boot();
