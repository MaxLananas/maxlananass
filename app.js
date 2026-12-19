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

for (const track of document.querySelectorAll('.horizontal-deck')) {
  const panels = [...track.querySelectorAll(':scope > section')];
  if (panels.length < 2) continue;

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

  let active = 0;
  function go(index) {
    const target = Math.max(0, Math.min(panels.length - 1, index));
    track.scrollTo({ left: panels[target].offsetLeft, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
  }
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
  let glyphTimer;

  function drawGlyphField(index, phase = 0) {
    const frame = ditherCache.get(index);
    if (!frame) return;
    const { result, layer } = frame;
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
    const frame = { result, layer };
    ditherCache.set(index, frame);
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

  function animateGlyphs() {
    if (!document.hidden && !prefersReducedMotion) drawGlyphField(active, Math.floor(performance.now() / 420));
    glyphTimer = window.setTimeout(animateGlyphs, 320);
  }
  if (!prefersReducedMotion) animateGlyphs();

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
  previous.addEventListener('click', () => go(active - 1));
  next.addEventListener('click', () => go(active + 1));

  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) if (entry.isIntersecting) update(panels.indexOf(entry.target));
  }, { root: track, threshold: 0.65 });
  panels.forEach((panel) => observer.observe(panel));
  let scrollFrame = 0;
  track.addEventListener('scroll', () => {
    if (scrollFrame) return;
    scrollFrame = requestAnimationFrame(() => {
      scrollFrame = 0;
      const nearest = Math.max(0, Math.min(panels.length - 1, Math.round(track.scrollLeft / track.clientWidth)));
      if (nearest !== active) update(nearest);
    });
  }, { passive: true });

  let wheelReset;
  document.addEventListener('wheel', (event) => {
    if (event.ctrlKey) return;
    const eventTrack = event.target instanceof Element ? event.target.closest('.horizontal-deck') : null;
    const targetTrack = eventTrack || document.querySelector('.horizontal-deck');
    if (targetTrack !== track) return;
    const rawDelta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    const delta = rawDelta * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1);
    if (Math.abs(delta) < .1) return;
    event.preventDefault();
    track.classList.add('is-wheel-scrolling');
    track.scrollLeft += delta * 1.6;
    window.clearTimeout(wheelReset);
    wheelReset = window.setTimeout(() => track.classList.remove('is-wheel-scrolling'), 180);
  }, { capture: true, passive: false });

  let dragStart;
  track.addEventListener('pointerdown', (event) => {
    if (event.pointerType !== 'mouse' || event.button !== 0 || event.target.closest('a, button')) return;
    dragStart = { x: event.clientX, pointerId: event.pointerId };
    track.setPointerCapture(event.pointerId);
  });
  track.addEventListener('pointermove', (event) => {
    if (!dragStart || dragStart.pointerId !== event.pointerId || Math.abs(event.clientX - dragStart.x) < 6) return;
    track.classList.add('is-grabbing');
    event.preventDefault();
  });
  function finishDrag(event) {
    if (!dragStart || dragStart.pointerId !== event.pointerId) return;
    const distance = event.clientX - dragStart.x;
    track.classList.remove('is-grabbing');
    dragStart = null;
    if (Math.abs(distance) > 38) go(active - Math.sign(distance));
  }
  track.addEventListener('pointerup', finishDrag);
  track.addEventListener('pointercancel', finishDrag);

  let touchStart;
  track.addEventListener('touchstart', (event) => {
    if (event.target.closest('a, button')) { touchStart = null; return; }
    const touch = event.changedTouches[0];
    touchStart = { x: touch.clientX, y: touch.clientY };
  }, { passive: true });
  track.addEventListener('touchmove', (event) => {
    if (!touchStart) return;
    const touch = event.changedTouches[0];
    if (Math.abs(touch.clientY - touchStart.y) > 12) event.preventDefault();
  }, { passive: false });
  track.addEventListener('touchend', (event) => {
    if (!touchStart) return;
    const touch = event.changedTouches[0];
    const deltaY = touch.clientY - touchStart.y;
    const deltaX = touch.clientX - touchStart.x;
    touchStart = null;
    if (Math.abs(deltaY) > 48 && Math.abs(deltaY) > Math.abs(deltaX) * 1.15) go(active - Math.sign(deltaY));
  }, { passive: true });
  track.addEventListener('touchcancel', () => { touchStart = null; }, { passive: true });

  track.addEventListener('keydown', (event) => {
    if (event.target.closest('a, button, input, textarea, select')) return;
    if (event.key === 'ArrowRight' || event.key === 'PageDown') { event.preventDefault(); go(active + 1); }
    else if (event.key === 'ArrowLeft' || event.key === 'PageUp') { event.preventDefault(); go(active - 1); }
    else if (event.key === 'Home') { event.preventDefault(); go(0); }
    else if (event.key === 'End') { event.preventDefault(); go(panels.length - 1); }
  });
  update(0);
}
