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

const plateState = new WeakMap();
let plateManifest = null;
let plateReady = null;

async function loadPlateData() {
  plateReady ||= fetch('/assets/plates/manifest.json').then((response) => response.json())
    .then((manifest) => {
      plateManifest = new Map(manifest.map((entry) => [entry.slug, entry]));
      return plateManifest;
    }).catch((error) => {
    console.warn('Plate artwork unavailable.', error);
    return new Map();
  });
  return plateReady;
}

function activatePlate(element) {
  const state = plateState.get(element);
  if (!state) return;
  if (!state.hasPoint) {
    element.style.setProperty('--mx', '50%');
    element.style.setProperty('--my', '50%');
  }
  element.classList.add('is-live');
}

function hydratePlate(element, entry) {
  if (plateState.has(element)) return;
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

  element.prepend(art, photo);

  const state = { hasPoint: false };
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
/* Deck — native horizontal canvas, continuous wheel, navigation, reveals   */
/* ======================================================================== */

function setupDeck(deck) {
  if (!deck) return;
  const track = deck.querySelector('.deck-track') || deck;
  const panels = [...track.querySelectorAll(':scope > section')];
  if (panels.length < 2) return;

  const horizontal = () => window.matchMedia('(min-width: 901px)').matches;
  const axisSize = () => horizontal() ? deck.clientWidth : deck.clientHeight;
  const position = () => horizontal() ? deck.scrollLeft : deck.scrollTop;
  const maxScroll = () => Math.max(0, horizontal()
    ? deck.scrollWidth - deck.clientWidth
    : deck.scrollHeight - deck.clientHeight);
  const panelStart = (panel) => horizontal() ? panel.offsetLeft : panel.offsetTop;
  const panelExtent = (panel) => horizontal() ? panel.offsetWidth : panel.offsetHeight;
  const labelOf = (panel, index) => panel.dataset.label
    || panel.getAttribute('aria-label')
    || panel.querySelector('h1, h2')?.textContent.replace(/\s+/g, ' ').trim()
    || `Section ${index + 1}`;
  const indexAt = (scrollPosition) => {
    const center = scrollPosition + axisSize() * 0.5;
    let best = 0;
    let bestDistance = Infinity;
    panels.forEach((panel, index) => {
      const start = panelStart(panel);
      const end = start + panelExtent(panel);
      const distance = center < start ? start - center : center > end ? center - end : 0;
      if (distance < bestDistance) { bestDistance = distance; best = index; }
    });
    return best;
  };

  /* A quiet, persistent navigation replaces the old floating slide controls. */
  const chrome = document.createElement('header');
  chrome.className = 'site-chrome';
  chrome.setAttribute('data-hidden', '');
  chrome.innerHTML = '<a class="site-chrome__brand" href="#top" aria-label="MaxLananas, start">'
    + '<span class="site-chrome__mark" aria-hidden="true">m.</span><span>MaxLananas</span></a>'
    + '<nav class="site-chrome__nav" aria-label="Section navigation"></nav>'
    + '<div class="site-chrome__progress" role="progressbar" aria-label="Page progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><span></span></div>';
  const siteNav = chrome.querySelector('.site-chrome__nav');
  const progress = chrome.querySelector('.site-chrome__progress');
  const progressFill = progress.querySelector('span');
  const navLinks = panels.map((panel, index) => {
    const link = document.createElement('a');
    const target = panel.id || panel.querySelector('[id]')?.id || 'top';
    link.href = `#${target}`;
    link.textContent = labelOf(panel, index);
    link.addEventListener('click', (event) => {
      event.preventDefault();
      go(index);
      if (location.hash !== `#${target}`) history.pushState(null, '', `#${target}`);
    });
    siteNav.append(link);
    return link;
  });
  document.body.append(chrome);

  /* Stagger a handful of editorial elements once as each chapter arrives. */
  const revealSelector = [
    '.panel-meta', '.statement-copy', '.plate--statement', '.work-head', '.card',
    '.archive-head', '.wall .plate', '.about-copy', '.plate--portrait',
    '.contact-body', '.footer', '.case-top', '.case-title', '.case-summary',
    '.case-detail-body', '.case-next-body',
  ].join(',');
  const revealObserver = 'IntersectionObserver' in window
    ? new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-revealed');
        observer.unobserve(entry.target);
      });
    }, { root: deck, rootMargin: '0px 8% 0px 8%', threshold: 0.08 })
    : null;

  panels.forEach((panel) => {
    if (panel.classList.contains('panel--intro')) return;
    let order = 0;
    panel.querySelectorAll(revealSelector).forEach((item) => {
      item.classList.add('reveal-item');
      item.style.setProperty('--reveal-order', Math.min(order, 8));
      order += 1;
      if (revealObserver) revealObserver.observe(item);
      else item.classList.add('is-revealed');
    });
  });

  let active = 0;
  let wheelTarget = position();
  let wheelFrame = 0;
  let updateFrame = 0;

  function update(index = indexAt(position())) {
    active = index;
    chrome.toggleAttribute('data-hidden', index === 0);
    chrome.toggleAttribute('data-dark', panels[index].classList.contains('panel--contact')
      || panels[index].classList.contains('panel--case-next'));
    navLinks.forEach((link, itemIndex) => {
      if (itemIndex === index) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
    const amount = maxScroll() ? clamp(position() / maxScroll(), 0, 1) : 0;
    progressFill.style.transform = `scaleX(${amount})`;
    progress.setAttribute('aria-valuenow', String(Math.round(amount * 100)));
  }

  function scrollToPosition(destination, immediate = false) {
    if (wheelFrame) cancelAnimationFrame(wheelFrame);
    wheelFrame = 0;
    const target = clamp(destination, 0, maxScroll());
    wheelTarget = target;
    const behavior = immediate ? 'auto' : 'smooth';
    if (horizontal()) deck.scrollTo({ left: target, behavior });
    else deck.scrollTo({ top: target, behavior });
  }

  function go(index, immediate = false) {
    const targetIndex = clamp(Math.round(index), 0, panels.length - 1);
    scrollToPosition(panelStart(panels[targetIndex]), immediate);
  }

  function setPosition(value) {
    const target = clamp(value, 0, maxScroll());
    if (horizontal()) deck.scrollLeft = target;
    else deck.scrollTop = target;
  }

  /* Vertical mouse wheels become smooth, continuous horizontal movement on
     desktop. Trackpads retain their own horizontal delta; touch stays native. */
  function easeWheel() {
    const difference = wheelTarget - position();
    if (Math.abs(difference) < 0.45) {
      setPosition(wheelTarget);
      wheelFrame = 0;
      return;
    }
    setPosition(position() + difference * 0.19);
    wheelFrame = requestAnimationFrame(easeWheel);
  }

  window.addEventListener('wheel', (event) => {
    if (!horizontal() || event.ctrlKey || event.metaKey || !maxScroll()) return;
    const raw = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    if (!raw) return;
    if (event.target instanceof Element
      && event.target.closest('input, textarea, select, [contenteditable="true"], [data-native-scroll]')) return;
    event.preventDefault();
    const multiplier = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? axisSize() : 1;
    wheelTarget = clamp((wheelFrame ? wheelTarget : position()) + raw * multiplier, 0, maxScroll());
    if (!wheelFrame) wheelFrame = requestAnimationFrame(easeWheel);
  }, { passive: false });

  /* Mouse drag remains direct and predictable. Touch input is left to the
     browser so native pan, link taps and mobile back gestures keep working. */
  let dragging = null;
  let suppressClick = false;
  deck.addEventListener('pointerdown', (event) => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable="true"]')) return;
    if (wheelFrame) cancelAnimationFrame(wheelFrame);
    wheelFrame = 0;
    dragging = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      from: position(),
      axis: null,
      moved: false,
      samples: [{ time: event.timeStamp, position: position() }],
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
      if (dragging.axis === 'x') {
        dragging.moved = true;
        deck.classList.add('is-grabbing');
        try { deck.setPointerCapture(event.pointerId); } catch {}
      } else {
        dragging = null;
        return;
      }
    }
    if (dragging.axis !== 'x') return;
    event.preventDefault();
    setPosition(dragging.from - dx);
    dragging.samples.push({ time: event.timeStamp, position: position() });
    if (dragging.samples.length > 8) dragging.samples.shift();
    if (Math.abs(dx) > 8) suppressClick = true;
  }, { passive: false });

  function finishDrag(event) {
    if (!dragging || dragging.id !== event.pointerId) return;
    const drag = dragging;
    dragging = null;
    deck.classList.remove('is-grabbing');
    if (!drag.moved) return;
    const recent = drag.samples.filter((sample) => event.timeStamp - sample.time < 130);
    if (recent.length > 1) {
      const first = recent[0];
      const last = recent[recent.length - 1];
      const velocity = (last.position - first.position) / Math.max(16, last.time - first.time);
      if (Math.abs(velocity) > 0.12) scrollToPosition(position() + velocity * 170);
    }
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

  window.addEventListener('keydown', (event) => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable="true"]')) return;
    const index = indexAt(position());
    if (['ArrowRight', 'ArrowDown', 'PageDown'].includes(event.key)) {
      event.preventDefault();
      go(index + 1);
    } else if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(event.key)) {
      event.preventDefault();
      go(index - 1);
    } else if (event.key === 'Home') {
      event.preventDefault();
      go(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      go(panels.length - 1);
    }
  });

  function indexFromHash(hash) {
    if (!hash || hash === '#top') return 0;
    let id;
    try { id = decodeURIComponent(hash.slice(1)); } catch { return -1; }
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
    if (index >= 0 && index !== active) go(index);
  });

  deck.addEventListener('scroll', () => {
    if (updateFrame) return;
    updateFrame = requestAnimationFrame(() => {
      updateFrame = 0;
      update();
    });
  }, { passive: true });

  const resize = () => {
    if (wheelFrame) cancelAnimationFrame(wheelFrame);
    wheelFrame = 0;
    requestAnimationFrame(() => {
      scrollToPosition(panelStart(panels[active]), true);
      update();
    });
  };
  window.addEventListener('resize', resize);
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(track);

  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  const initial = indexFromHash(location.hash);
  if (initial > 0) scrollToPosition(panelStart(panels[initial]), true);
  update(initial > 0 ? initial : 0);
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
