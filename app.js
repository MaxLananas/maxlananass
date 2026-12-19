const word = document.querySelector('.rotating-word');
const prefersReducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
if (word && !prefersReducedMotion) {
  const words = ['designer', 'developer', 'maker'];
  let index = 0;
  window.setInterval(() => {
    word.classList.add('is-changing');
    window.setTimeout(() => {
      index = (index + 1) % words.length;
      word.textContent = words[index];
      word.classList.remove('is-changing');
    }, 220);
  }, 3200);
}

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const normalizePath = (path) => path.replace(/\/index\.html?$/i, '/').replace(/\/+$/, '') || '/';

/**
 * Horizontal deck: the page never scrolls vertically. Panels live in a row and
 * are reached with the wheel, a drag (mouse, finger, trackpad), the arrow keys
 * or the scrubber. Every movement eases towards a whole panel, which is the
 * soft-snapping behaviour those horizontal portfolio sites rely on.
 */
function setupHorizontalDeck(track) {
  const panels = [...track.querySelectorAll(':scope > section')];
  if (panels.length < 2) return;

  const labels = panels.map((panel, index) => {
    const heading = panel.querySelector('h1, h2');
    return panel.getAttribute('aria-label') || heading?.textContent.replace(/\s+/g, ' ').trim() || `Section ${index + 1}`;
  });

  const controls = document.createElement('nav');
  controls.className = 'slide-controls';
  controls.setAttribute('aria-label', 'Horizontal section navigation');
  controls.innerHTML = '<button class="slide-arrow slide-previous" type="button" aria-label="Previous section">←</button><div class="slide-dots"></div><span class="slide-count" aria-live="polite"></span><button class="slide-arrow slide-next" type="button" aria-label="Next section">→</button>';
  const dots = controls.querySelector('.slide-dots');
  const count = controls.querySelector('.slide-count');
  const previous = controls.querySelector('.slide-previous');
  const next = controls.querySelector('.slide-next');
  const dotButtons = panels.map((panel, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'slide-dot';
    button.setAttribute('aria-label', `Go to section ${index + 1}: ${labels[index]}`);
    button.addEventListener('click', () => go(index));
    dots.append(button);
    return button;
  });
  document.body.append(controls);

  /* ---------------------------------------------------------------- geometry */

  const maxScroll = () => Math.max(0, track.scrollWidth - track.clientWidth);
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
  let current = track.scrollLeft;
  let target = current;
  let frame = 0;
  let dragging = null;
  let suppressClick = false;

  function syncActive() {
    const nearest = nearestIndex(current);
    if (nearest !== active) update(nearest);
  }

  function tick() {
    frame = 0;
    const distance = target - current;
    if (Math.abs(distance) < 0.75) {
      current = target;
      track.scrollLeft = current;
      syncActive();
      return;
    }
    current += distance * 0.16;
    track.scrollLeft = current;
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
      track.scrollLeft = target;
      syncActive();
      return;
    }
    pump();
  }

  /* ------------------------------------------------------------------- wheel */

  let wheelAccumulator = 0;
  let wheelThreshold = 0;
  let wheelTimeout;

  window.addEventListener('wheel', (event) => {
    if (event.ctrlKey) return; // pinch-zoom keeps working
    const raw = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    const delta = raw * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? track.clientWidth : 1);
    if (Math.abs(delta) < 0.4) return;
    event.preventDefault();

    const base = clamp(track.clientWidth * 0.05, 24, 80);
    if (!wheelThreshold || Math.sign(wheelAccumulator) !== Math.sign(delta)) wheelThreshold = base;
    wheelAccumulator += delta;

    let steps = 0;
    while (Math.abs(wheelAccumulator) >= wheelThreshold && steps < 2) {
      wheelAccumulator -= Math.sign(wheelAccumulator) * wheelThreshold;
      go(nearestIndex(target) + Math.sign(delta));
      wheelThreshold = Math.min(base * 2.6, wheelThreshold * 1.9); // a hard flick should not fly through the deck
      steps += 1;
    }

    window.clearTimeout(wheelTimeout);
    wheelTimeout = window.setTimeout(() => {
      wheelAccumulator = 0;
      wheelThreshold = 0;
    }, 220);
  }, { passive: false });

  /* -------------------------------------------------------------------- drag */

  track.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable="true"]')) return;
    halt();
    current = track.scrollLeft;
    target = current;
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

  function trackDrag(event) {
    if (!dragging || dragging.id !== event.pointerId) return;
    const dx = event.clientX - dragging.x;
    const dy = event.clientY - dragging.y;

    if (!dragging.axis) {
      if (Math.abs(dx) < 5 && Math.abs(dy) < 5) return;
      dragging.axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
      if (dragging.axis === 'y' && event.pointerType === 'mouse') { dragging = null; return; }
      if (dragging.axis === 'x') {
        dragging.moved = true;
        track.classList.add('is-grabbing');
        try { track.setPointerCapture(event.pointerId); } catch {}
      }
    }
    if (dragging.axis !== 'x') return;

    event.preventDefault();
    const position = clamp(dragging.from - dx, 0, maxScroll());
    current = position;
    target = position;
    track.scrollLeft = position;
    dragging.samples.push({ t: event.timeStamp, x: position });
    if (dragging.samples.length > 8) dragging.samples.shift();
    if (Math.abs(dx) > 8) suppressClick = true;
  }

  function finishDrag(event) {
    if (!dragging || dragging.id !== event.pointerId) return;
    const drag = dragging;
    dragging = null;
    track.classList.remove('is-grabbing');

    if (drag.axis === 'y') {
      const dy = event.clientY - drag.y;
      if (Math.abs(dy) > 44) go(nearestIndex(drag.from) + (dy < 0 ? 1 : -1));
      else go(nearestIndex(drag.from));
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
    const threshold = track.clientWidth * 0.12;
    let destination = origin;
    if (Math.abs(projected) > threshold) {
      const panelsWide = clamp(Math.round(Math.abs(projected) / track.clientWidth), 1, 2);
      destination = origin + Math.sign(projected) * panelsWide;
    }
    go(destination);
    window.setTimeout(() => { suppressClick = false; }, 0);
  }

  track.addEventListener('pointermove', trackDrag, { passive: false });
  track.addEventListener('pointerup', finishDrag);
  track.addEventListener('pointercancel', finishDrag);
  track.addEventListener('lostpointercapture', finishDrag);
  track.addEventListener('click', (event) => {
    if (!suppressClick) return;
    event.preventDefault();
    event.stopPropagation();
    suppressClick = false;
  }, { capture: true });

  /* ------------------------------------------------------------------ keys */

  window.addEventListener('keydown', (event) => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
    const focused = event.target;
    if (focused instanceof Element && focused.closest('input, textarea, select, [contenteditable="true"]')) return;

    const index = nearestIndex(target);
    switch (event.key) {
      case 'ArrowRight':
      case 'ArrowDown':
      case 'PageDown':
        event.preventDefault();
        go(index + 1);
        break;
      case 'ArrowLeft':
      case 'ArrowUp':
      case 'PageUp':
        event.preventDefault();
        go(index - 1);
        break;
      case 'Home':
        event.preventDefault();
        go(0);
        break;
      case 'End':
        event.preventDefault();
        go(panels.length - 1);
        break;
      default:
    }
  });

  /* ------------------------------------------------- links, hash and focus */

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

  track.addEventListener('focusin', (event) => {
    const panel = event.target instanceof Element ? event.target.closest('section') : null;
    const index = panels.indexOf(panel);
    if (index > 0 && index !== active) go(index);
  });

  /* ------------------------------------------------------------ housekeeping */

  track.addEventListener('scroll', () => {
    if (frame || dragging) return;
    if (Math.abs(track.scrollLeft - target) > 1) {
      current = target = track.scrollLeft;
      syncActive();
    }
  }, { passive: true });

  let resizeFrame = 0;
  window.addEventListener('resize', () => {
    if (resizeFrame) cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(() => {
      resizeFrame = 0;
      halt();
      current = target = panelLeft(active);
      track.scrollLeft = current;
    });
  });

  previous.addEventListener('click', () => go(nearestIndex(target) - 1));
  next.addEventListener('click', () => go(nearestIndex(target) + 1));

  /* ---------------------------------------------------------------- artwork */

  const artUrls = {
    cloud: '/assets/dithered-cloudscape.webp',
    blue: '/assets/dither/blue-sculpture.webp',
    portrait: '/assets/dither/ascii-portrait.webp',
    lime: '/assets/dither/lime-pixel-garden.webp',
  };
  const colors = {
    cloud: ['#071521', '#465253', '#d9d9cc', '#fff9e9'],
    blue: ['#080b6d', '#2425d9', '#6669ef', '#eef0ff'],
    portrait: ['#030303', '#444444', '#aaaaaa', '#f2f0e8'],
    lime: ['#123d0b', '#358d10', '#9be51d', '#e2ff58'],
  };
  const modes = { cloud: 'ordered', blue: 'atkinson', portrait: 'floyd_steinberg', lime: 'dizzy' };
  const focusX = { cloud: .5, blue: .27, portrait: .72, lime: .5 };
  const layers = panels.map((panel) => {
    const pixels = document.createElement('canvas');
    pixels.className = 'dither-pixels';
    pixels.setAttribute('aria-hidden', 'true');
    const glyphs = document.createElement('canvas');
    glyphs.className = 'dither-glyphs';
    glyphs.setAttribute('aria-hidden', 'true');
    panel.prepend(pixels, glyphs);
    return { pixels, glyphs };
  });
  let ditherEnginePromise;
  const ditherCache = new Map();
  const ditherPending = new Map();

  function drawGlyphField(index, phase = 0) {
    const frameData = ditherCache.get(index);
    if (!frameData) return;
    const { result, layer } = frameData;
    const canvas = layer.glyphs;
    const width = Math.max(1, Math.round(panels[index].clientWidth));
    const height = Math.max(1, Math.round(panels[index].clientHeight));
    if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
    const context = canvas.getContext('2d');
    context.clearRect(0, 0, width, height);
    const cell = width < 600 ? 15 : 22;
    const symbols = ' .·:;+=×*#%@░▒▓∷⌁';
    const palette = result.palette;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.font = `${Math.max(9, Math.round(cell * .72))}px ui-monospace, monospace`;
    for (let y = cell / 2; y < height; y += cell) for (let x = cell / 2; x < width; x += cell) {
      const sx = Math.min(result.width - 1, Math.floor(x / width * result.width));
      const sy = Math.min(result.height - 1, Math.floor(y / height * result.height));
      const paletteIndex = result.indices[sy * result.width + sx];
      const rgb = palette[paletteIndex];
      const luminance = (rgb.r * .2126 + rgb.g * .7152 + rgb.b * .0722) / 255;
      const drift = Math.sin((x * .026 + y * .017) + phase * .8) > .72 ? 2 : 0;
      const symbolIndex = Math.max(0, Math.min(symbols.length - 1, Math.floor((1 - luminance) * (symbols.length - 1)) + drift));
      const glyphColor = luminance < .52 ? palette[palette.length - 1] : palette[0];
      context.fillStyle = `rgba(${glyphColor.r},${glyphColor.g},${glyphColor.b},${luminance < .52 ? .48 : .34})`;
      context.fillText(symbols[symbolIndex], x, y);
    }
  }

  async function buildDitherLayer(index, engine) {
    const panel = panels[index];
    const art = panel.dataset.art || 'cloud';
    const url = artUrls[art] || artUrls.cloud;
    const image = new Image();
    image.src = url;
    await image.decode();
    const width = panel.clientWidth < 600 ? 224 : 320;
    const height = Math.max(160, Math.min(480, Math.round(width * panel.clientHeight / panel.clientWidth)));
    const source = document.createElement('canvas');
    source.width = width;
    source.height = height;
    const sourceContext = source.getContext('2d', { willReadFrequently: true });
    const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
    const sourceWidth = width / scale;
    const sourceHeight = height / scale;
    const x = (image.naturalWidth - sourceWidth) * (focusX[art] ?? .5);
    const y = (image.naturalHeight - sourceHeight) * .5;
    sourceContext.drawImage(image, x, y, sourceWidth, sourceHeight, 0, 0, width, height);
    const raw = sourceContext.getImageData(0, 0, width, height);
    const palette = engine.Palette.fromSrgb(colors[art].map((hex) => ({ rgb: {
      r: Number.parseInt(hex.slice(1, 3), 16), g: Number.parseInt(hex.slice(3, 5), 16), b: Number.parseInt(hex.slice(5, 7), 16),
    } })));
    const result = engine.ditherImage({ width, height, data: raw.data }, palette, { mode: modes[art] });
    const output = sourceContext.createImageData(width, height);
    for (let i = 0; i < result.indices.length; i++) {
      const rgb = result.palette[result.indices[i]];
      const offset = i * 4;
      output.data[offset] = rgb.r; output.data[offset + 1] = rgb.g; output.data[offset + 2] = rgb.b; output.data[offset + 3] = 255;
    }
    sourceContext.putImageData(output, 0, 0);
    const layer = layers[index];
    layer.pixels.width = width; layer.pixels.height = height;
    layer.pixels.getContext('2d').putImageData(output, 0, 0);
    ditherCache.set(index, { result, layer });
    drawGlyphField(index, 0);
  }

  function activateDither(index) {
    if (!panels[index].dataset.art || ditherCache.has(index) || ditherPending.has(index)) return;
    ditherEnginePromise ||= import('/assets/dither-engine.js');
    const pending = ditherEnginePromise.then((engine) => buildDitherLayer(index, engine)).catch((error) => {
      console.warn('Dither layer unavailable; keeping the static artwork.', error);
    }).finally(() => ditherPending.delete(index));
    ditherPending.set(index, pending);
  }

  function update(index) {
    active = index;
    count.textContent = `${String(index + 1).padStart(2, '0')} / ${String(panels.length).padStart(2, '0')}`;
    previous.disabled = index === 0;
    next.disabled = index === panels.length - 1;
    dotButtons.forEach((button, i) => {
      if (i === index) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
    });
    activateDither(index);
  }

  let glyphTimer;
  function animateGlyphs() {
    if (!document.hidden && !prefersReducedMotion) drawGlyphField(active, Math.floor(performance.now() / 420));
    glyphTimer = window.setTimeout(animateGlyphs, 420);
  }
  if (!prefersReducedMotion) animateGlyphs();

  /* ------------------------------------------------------------------ start */

  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  update(0);
  const initial = indexFromHash(location.hash);
  if (initial > 0) {
    update(initial);
    current = target = panelLeft(initial);
    track.scrollLeft = current;
  }
}

document.querySelectorAll('.horizontal-deck').forEach(setupHorizontalDeck);
