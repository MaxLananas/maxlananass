const prefersReducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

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
/* Notes — image-led index, cursor preview, and fullscreen editorial stories */
/* ======================================================================== */

const PRESS_LINKS = [
  { label: '« C’est impossible d’étudier dans ces conditions »', outlet: 'Libération', url: 'https://www.liberation.fr/societe/education/cest-impossible-detudier-dans-ces-conditions-aux-antilles-les-lyceens-rejoignent-la-contestation-20261006_2BRFUJ5Z75FYJE25GXAFSYETO4/' },
  { label: 'Les cours reprennent, les revendications persistent', outlet: 'Outre-mer La 1ère', url: 'https://la1ere.franceinfo.fr/guadeloupe/mobilisation-lyceenne-en-guadeloupe-les-cours-reprennent-mais-les-revendications-persistent-1747383.html' },
  { label: 'Des situations diverses dans les établissements', outlet: 'Outre-mer La 1ère', url: 'https://la1ere.franceinfo.fr/guadeloupe/mobilisation-lyceenne-en-guadeloupe-des-situations-diverses-entre-defile-tensions-fermetures-et-reprise-des-cours-1746141.html' },
  { label: 'Le mouvement gagne du terrain en Guadeloupe', outlet: 'France-Antilles', url: 'https://www.guadeloupe.franceantilles.fr/actualite/education/mobilisation-lyceenne-le-mouvement-gagne-du-terrain-en-guadeloupe-1095184.php' },
  { label: 'Plusieurs établissements bloqués', outlet: 'RCI', url: 'https://rci.fm/guadeloupe/infos/Education/Mobilisation-lyceenne-en-Guadeloupe-plusieurs-etablissements-bloques-des-centaines' },
  { label: 'La colère des lycéens entendue par le recteur', outlet: 'Ouest-France', url: 'https://www.ouest-france.fr/education/la-chaleur-dans-les-classes-les-sargasses-qui-rendent-malade-le-recteur-de-guadeloupe-face-a-la-colere-des-lyceens-531a209c-c464-11f1-b3a8-1120a69ac78a' },
  { label: 'Mobilisation et soutien des enseignants', outlet: 'ETV', url: 'https://www.etv.gp/tv/guadeloupe-mobilisation-lyceenne-en-guadeloupe-entre-tensions-et-soutien-des-enseignants/' },
];

const STORIES = [
  {
    id: 'fawe-bim', verb: 'fast.', title: 'FAWE-BIM', summary: 'WorldEdit and FastAsyncWorldEdit, rebuilt for Fabric.', category: 'Open source · Minecraft', year: '2026',
    photo: null, visualMark: 'FAWE\nBIM', visualCaption: 'Fabric · World editing', visualTone: 'fawe',
    deck: 'A familiar set of world-editing tools, rethought as a standalone Fabric mod — for builders who want to spend less time waiting and more time making.',
    sections: [
      { label: 'The idea', heading: 'Editing worlds, without the wait.', paragraphs: ['I wanted the fast, flexible editing workflow I knew from WorldEdit and FastAsyncWorldEdit to live directly in a Fabric mod — without a plugin loader, and without asking every player on a server to install a client mod.', 'FAWE-BIM is my independent reimplementation of that command set. It supports singleplayer and dedicated servers, and vanilla clients can join a modded server. It is not affiliated with or endorsed by either upstream project.'] },
      { label: 'Under the hood', heading: 'Make the heavy work lighter.', paragraphs: ['Large edits are buffered by chunk and written in batches instead of becoming a long chain of individual world updates. The project includes selections, brushes, schematics, undo history and a broad command set.', 'The current project documentation describes 255 upstream command names and 300 registered forms across slash variants. Those counts describe the implementation, not a claim of affiliation with the original projects.'] },
      { label: 'Explore', heading: 'Built in the open.', paragraphs: ['FAWE-BIM is published under GPL-3.0. The source, compatibility notes and current release details live with the project.'], links: [ { label: 'Open on Modrinth', url: 'https://modrinth.com/mod/fawe-bim' }, { label: 'Browse the source', url: 'https://github.com/MaxLananas/FAWE-ButInMods' } ] },
    ],
  },
  {
    id: 'student-mobilisation', verb: 'beautiful.', title: 'La voix des élèves', summary: 'Ce que représenter les élèves m’a appris sur l’écoute et l’action.', category: 'Vie lycéenne · Guadeloupe', year: '2026', lang: 'fr',
    photo: null, visualMark: 'La voix\ndes élèves', visualCaption: 'Guadeloupe · 2026', visualTone: 'students',
    deck: 'Le récit d’une mobilisation vécue de l’intérieur : porter les préoccupations des élèves jusqu’aux personnes capables d’agir.',
    sections: [
      { label: 'Le départ', heading: 'Tout est parti du quotidien.', paragraphs: ['J’ai pris part à la mobilisation lycéenne en Guadeloupe comme représentant des élèves. Les préoccupations étaient concrètes : des salles trop chaudes, des bâtiments et des sanitaires à améliorer, des enseignants absents, des emplois du temps difficiles et le sentiment que les besoins du quotidien n’étaient pas entendus. Pour notre communauté scolaire, il s’agissait de faire entendre la voix de près de 900 élèves.', 'J’ai compris que représenter les autres, ce n’est pas parler à leur place. C’est écouter, repérer ce qui revient, puis formuler clairement ce qui attend encore une réponse.'] },
      { label: 'L’expérience', heading: 'Comprendre comment une institution répond.', paragraphs: ['J’ai dû apprendre à identifier les bons interlocuteurs, à comprendre comment une demande circule dans l’administration et à rédiger un courriel clair, auquel on peut donner suite. J’ai appris à organiser les informations, suivre les réponses, préparer une rencontre et exposer un problème sans oublier les personnes concernées.', 'J’ai aussi dû lire plus attentivement les règles et le cadre légal : les droits des élèves, ce qu’une institution peut décider et ce qui doit se négocier. Je ne pensais pas acquérir ces compétences au milieu d’une mobilisation scolaire.', 'Avec d’autres représentants lycéens, j’ai été reçu par Ary Chalus, président de Région, le recteur Gabriele Fioni et Earvin Pascal Sainsily. Le site de la mairie de Sainte-Anne indique que ce dernier est adjoint au maire, délégué notamment à la jeunesse et à la prévention de la délinquance. Cette rencontre n’a pas tout réglé ; elle a rendu les prochaines étapes plus difficiles à ignorer.'], links: [ { label: 'Nomination du recteur · Journal officiel', url: 'https://www.legifrance.gouv.fr/jorf/id/JORFTEXT000051690275' }, { label: 'Earvin Sainsily · Ville de Sainte-Anne', url: 'https://www.ville-sainteanne.fr/la-mairie/le-conseil-municipal/les-elus/les-adjoints/article/earvin-pascal-sainsily' }, { label: 'Des représentants lycéens reçus · Outre-mer La 1ère', url: 'https://la1ere.franceinfo.fr/guadeloupe/video-mobilisation-lyceenne-en-guadeloupe-plusieurs-etablissements-bloques-des-centaines-1745415.html' } ] },
      { label: 'Avec le recul', heading: 'S’organiser, c’est prendre soin.', paragraphs: ['Ce que je retiens, ce n’est pas qu’une réunion règle tout. C’est qu’on peut transformer une frustration en quelque chose de lisible : une liste commune, une demande écrite, une délégation, un suivi. L’organisation a donné un chemin à nos préoccupations.', 'Ce texte est mon témoignage personnel. Les liens ci-dessous documentent le contexte de la mobilisation ; ils ne vérifient pas, à eux seuls, mon rôle individuel.'] },
      { label: 'Il parle de nous', heading: 'La mobilisation dans la presse.', paragraphs: ['Sept articles racontent la mobilisation et les conditions que les élèves décrivaient dans l’archipel.'], sources: PRESS_LINKS, note: 'Témoignage personnel de MaxLananas. Ces articles sont des reportages indépendants ; ils peuvent porter sur des dates, des établissements et des points de vue différents.' },
    ],
  },
  {
    id: 'gwadloup-alert', verb: 'consistent.', title: 'Gwadloup Alert', summary: 'A citizen reporting project that gives local incidents a place on the map.', category: 'Civic tech · Guadeloupe', year: '2026',
    photo: null, visualMark: 'Gwadloup\nAlert', visualCaption: 'Civic tech · Guadeloupe', visualTone: 'gwadloup',
    deck: 'A small local platform built around a simple premise: when people can report what is happening around them, a clearer picture of the territory begins to emerge.',
    sections: [
      { label: 'The project', heading: 'Make local information visible.', paragraphs: ['I made Gwadloup Alert as a citizen-reporting map for Guadeloupe. It gives reports a shared place to be seen, instead of leaving each person with an isolated account of what is happening nearby.', 'The project has reached thousands of views, received many reports, and brought partnership enquiries, according to my own project analytics and correspondence. It has also been mentioned by a major Guadeloupean media outlet and by the Buzz’Actu WhatsApp channel. Those audience and press mentions are my account as the creator; I have not yet attached public analytics captures or archived links for every mention.'] },
      { label: 'The map', heading: 'A changing snapshot, not a permanent score.', paragraphs: ['The public site groups reports by place and category on a map. At the time I checked it for this portfolio, the public dashboard displayed 60 reports. That figure is a dated snapshot of a live service, not a permanent total, and it is separate from the view count I see in my own analytics.', 'Building it made me think about the difference between a signal and a verified fact: a report is useful because it helps people pay attention, but it should not be confused with an official notice or a confirmed investigation.'] },
      { label: 'Visit', heading: 'Open the live project.', paragraphs: ['Gwadloup Alert is available on the web. The reporting numbers and media mentions above are attributed to my own records; they are not independently audited on this page.'], links: [ { label: 'Open Gwadloup Alert', url: 'https://gwadloup.onrender.com/' } ], note: 'Creator-reported reach and partnership interest. The public dashboard showed 60 reports during the reference check; counts can change.' },
    ],
  },
  {
    id: 'iprof', verb: 'carefully.', title: 'iProf, rethought', summary: 'An independent concept for a calmer, clearer teacher portal.', category: 'Interface design · Concept study', year: '2026',
    photo: 'assets/notes/iprof-cover.webp', visualCaption: 'Interface redesign · Concept study', visualTone: 'iprof',
    deck: 'A personal interface-design exploration: how might a complex service feel clearer and more human without losing sight of the many tasks it supports?',
    sections: [
      { label: 'The question', heading: 'How might a complex service feel simple?', paragraphs: ['iProf brings together professional information, mobility, documents and communication. This independent concept study explores a calmer structure: a dashboard for what matters now, predictable navigation, and page layouts that leave room to understand the next step.', 'The goal is not to remove complexity by hiding it. It is to make the service’s structure easier to read, and to make the important actions easier to find.'] },
      { label: 'The approach', heading: 'Less hunting. More understanding.', paragraphs: ['I started with three small principles: group information around a person’s goal rather than an internal system; make the next useful action visible; and keep the interface readable on both desktop and mobile.', 'This is an independent design exploration, not an official service, an affiliated redesign, or a connection to a live account.'] },
    ],
  },
  {
    id: 'colorflow', verb: 'timeless.', title: 'Colorflow', summary: 'A small creative tool in the Minecraft universe.', category: 'Creative tool · Minecraft', year: '2025',
    photo: 'assets/notes/colorflow-cover.webp', visualCaption: 'Minecraft · Creative tool', visualTone: 'colorflow',
    deck: 'A personal experiment in bringing a creative workflow into a place people already know: a world made of blocks, colour and possibility.',
    sections: [
      { label: 'A tool', heading: 'Let the idea stay in focus.', paragraphs: ['Colorflow is a creative tool project for Minecraft. I wanted its identity to feel at home in a playful, block-built world, while keeping the interface itself clear enough to get out of the way.', 'This entry keeps the original portfolio description intentionally concise: a creative tool, made around Minecraft. The project page is the source for its current features and availability.'] },
      { label: 'Explore', heading: 'Find the project.', paragraphs: ['The project is listed on Modrinth.'], links: [ { label: 'View Colorflow on Modrinth', url: 'https://modrinth.com/mod/colorflow' } ] },
    ],
  },
  {
    id: 'built-worlds', verb: 'soulful.', title: 'Built worlds', summary: 'A community project, made block by block.', category: 'Minecraft · Community', year: 'Ongoing',
    photo: 'assets/notes/built-worlds-cover.webp', visualCaption: 'BuildTheEarth France', visualTone: 'built-worlds',
    deck: 'Some digital places are not designed by one person. They grow through shared effort, one careful decision and one block at a time.',
    sections: [
      { label: 'The feeling', heading: 'A world belongs to its builders.', paragraphs: ['Built worlds is my note for the collaborative side of Minecraft: the long, patient work of making places together. A single structure is a detail; a shared landscape becomes a record of everyone who helped shape it.', 'The original portfolio points to BuildTheEarth, a community project. This page does not claim an official role or affiliation; it is a reflection on the kind of communal making that keeps bringing me back to the game.'] },
      { label: 'Explore', heading: 'See the wider project.', paragraphs: ['Learn more about the community at its official website.'], links: [ { label: 'Visit BuildTheEarth', url: 'https://buildtheearth.net/' } ] },
    ],
  },
  {
    id: 'riptide', verb: '', title: 'Riptide', summary: 'A web experiment that started with a simple question.', category: 'Open source · Web app', year: '2025',
    photo: null, visualMark: 'Riptide', visualCaption: 'Schematic converter · Minecraft', visualTone: 'riptide',
    deck: 'Make it. Then see what it becomes. Riptide is a small web project from a longer collection of experiments and useful things.',
    sections: [
      { label: 'The experiment', heading: 'Begin before you have every answer.', paragraphs: ['Riptide began as a web-app experiment: make a real thing, put it in the world, and let the next question come from using it. The existing portfolio describes it as an open-source web app.', 'Rather than inventing a feature list here, this note points directly to the live project. The idea behind the last line of the list is simple: make it, then keep learning from it.'] },
      { label: 'Visit', heading: 'See it in context.', paragraphs: ['The link opens the current web project.'], links: [ { label: 'Open the Riptide project', url: 'https://allofmyblocks.onrender.com/' } ] },
    ],
  },
];

const notesList = document.querySelector('.notes-list');
const preview = document.querySelector('.cursor-preview');
const previewPhoto = document.querySelector('.cursor-preview__photo');
const previewDither = document.querySelector('.cursor-preview__dither');
const previewChaos = document.querySelector('.cursor-preview__chaos');
const previewArt = document.querySelector('.cursor-preview__art');
const previewCaption = document.querySelector('.cursor-preview__caption span');
const articleDialog = document.querySelector('.article-dialog');
const articleShell = document.querySelector('.article-shell');
const closeButton = document.querySelector('.article-close');
let activeStory = null;
let activeTrigger = null;
let storyTransitioning = false;
let previewFrame = 0;
let previewSwapToken = 0;
let activePreviewStory = null;
let previewTarget = { x: 0, y: 0 };
const PREVIEW_ROTATIONS = [-2.8, 1.8, -1.4, 2.5, -2, 1.25, -1.8];

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
}

function buildRows() {
  STORIES.forEach((story) => {
    const button = document.createElement('button');
    button.className = 'note-row';
    button.type = 'button';
    button.dataset.story = story.id;
    button.setAttribute('aria-label', `Open ${story.title}`);

    const main = document.createElement('span');
    main.className = 'note-row__main';
    const title = document.createElement('span');
    title.className = 'note-row__title';
    title.textContent = story.title;
    title.title = story.title;
    main.append(title);

    const side = document.createElement('span');
    side.className = 'note-row__side';
    const summary = document.createElement('span');
    summary.className = 'note-row__summary';
    summary.textContent = story.summary;
    const meta = document.createElement('span');
    meta.className = 'note-row__meta';
    const type = document.createElement('span');
    type.className = 'note-row__category';
    type.textContent = `${story.category} · ${story.year}`;
    const arrow = document.createElement('span');
    arrow.className = 'note-row__arrow';
    arrow.setAttribute('aria-hidden', 'true');
    const icon = document.createElement('img');
    icon.src = '/assets/icons/arrow-up-right.svg';
    icon.alt = '';
    arrow.append(icon);
    meta.append(type, arrow);
    side.append(summary, meta);

    const mobileFigure = document.createElement('span');
    mobileFigure.className = 'note-row__mobile-image';
    mobileFigure.setAttribute('aria-hidden', 'true');
    if (story.photo) {
      const mobileImage = document.createElement('img');
      mobileImage.src = story.photo;
      mobileImage.alt = '';
      mobileImage.loading = 'lazy';
      mobileFigure.append(mobileImage);
    } else {
      mobileFigure.classList.add('note-row__mobile-image--type');
      mobileFigure.dataset.tone = story.visualTone;
      mobileFigure.textContent = story.visualMark.replace('\n', ' ');
    }
    button.append(main, side, mobileFigure);
    button.addEventListener('pointerenter', (event) => {
      if (event.pointerType === 'touch') return;
      showPreview(story, event.clientX, event.clientY);
    });
    button.addEventListener('pointermove', (event) => {
      if (event.pointerType === 'touch') return;
      movePreview(event.clientX, event.clientY);
    }, { passive: true });
    button.addEventListener('pointerleave', hidePreview);
    button.addEventListener('focus', () => setPreviewStory(story));
    button.addEventListener('click', () => openStory(story, button));
    notesList.append(button);
  });
}
function showPreview(story, x, y) {
  preview.style.setProperty('--preview-rotation', `${PREVIEW_ROTATIONS[STORIES.indexOf(story)]}deg`);
  setPreviewStory(story);
  preview.classList.add('is-visible');
  movePreview(x, y);
}

function drawCharacterBreak() {
  const canvas = previewChaos;
  const context = canvas.getContext('2d');
  const width = canvas.width;
  const height = canvas.height;
  context.clearRect(0, 0, width, height);
  try {
    if (previewPhoto.complete && previewPhoto.naturalWidth) {
      const scale = Math.max(width / previewPhoto.naturalWidth, height / previewPhoto.naturalHeight);
      const sw = width / scale;
      const sh = height / scale;
      context.drawImage(previewPhoto, (previewPhoto.naturalWidth - sw) / 2, (previewPhoto.naturalHeight - sh) / 2, sw, sh, 0, 0, width, height);
    } else if (activePreviewStory?.visualMark) {
      const artStyle = getComputedStyle(previewArt);
      context.fillStyle = artStyle.backgroundColor || '#292929';
      context.fillRect(0, 0, width, height);
      context.fillStyle = artStyle.color;
      context.font = `600 ${Math.min(42, width * .15)}px monospace`;
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      const lines = activePreviewStory.visualMark.split('\n');
      lines.forEach((line, index) => context.fillText(line, width / 2, height / 2 + (index - (lines.length - 1) / 2) * 42));
    }
    context.globalAlpha = .42;
    context.imageSmoothingEnabled = false;
    const pixels = document.createElement('canvas');
    pixels.width = 42;
    pixels.height = 32;
    pixels.getContext('2d').drawImage(canvas, 0, 0, pixels.width, pixels.height);
    context.clearRect(0, 0, width, height);
    context.drawImage(pixels, 0, 0, width, height);
    context.globalAlpha = 1;
  } catch { /* A source may still be loading as the pointer changes rows. */ }
  const glyphs = '░▒▓█#%*+~<>/\\|{}[]!?';
  context.font = '9px monospace';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  for (let y = 5; y < height; y += 9) {
    for (let x = 5; x < width; x += 9) {
      if (Math.random() < .72) continue;
      const shade = Math.floor(Math.random() * 255);
      context.fillStyle = `rgba(${shade},${shade},${shade},${.25 + Math.random() * .7})`;
      context.fillText(glyphs[Math.floor(Math.random() * glyphs.length)], x + (Math.random() - .5) * 5, y + (Math.random() - .5) * 5);
    }
  }
}

function setPreviewStory(story) {
  if (activePreviewStory?.id === story.id) return;
  const token = ++previewSwapToken;
  const hadPrevious = Boolean(activePreviewStory);
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const swap = () => {
    if (token !== previewSwapToken) return;
    previewCaption.textContent = story.title;
    preview.classList.toggle('has-photo', Boolean(story.photo));
    preview.classList.toggle('has-type-art', !story.photo);
    previewArt.textContent = story.visualMark || '';
    previewArt.dataset.tone = story.visualTone || '';
    previewArt.setAttribute('aria-label', story.visualCaption || story.title);
    previewDither.hidden = !story.photo;
    if (story.photo) {
      previewPhoto.src = story.photo;
      previewDither.src = story.photo.replace('-cover.webp', '-dither.png');
    } else {
      previewPhoto.removeAttribute('src');
      previewDither.removeAttribute('src');
    }
    previewChaos.classList.remove('is-breaking');
    previewPhoto.classList.remove('is-breaking');
    previewDither.classList.remove('is-breaking');
    previewArt.classList.remove('is-breaking');
    activePreviewStory = story;
  };

  if (!hadPrevious || reduceMotion) { swap(); return; }
  drawCharacterBreak();
  previewPhoto.classList.add('is-breaking');
  previewDither.classList.add('is-breaking');
  previewArt.classList.add('is-breaking');
  previewChaos.classList.remove('is-breaking');
  void previewChaos.offsetWidth;
  previewChaos.classList.add('is-breaking');
  window.setTimeout(swap, 145);
}

function movePreview(x, y) {
  previewTarget = { x: x + 28, y: y + 34 };
  if (!previewFrame) previewFrame = requestAnimationFrame(placePreview);
}

function placePreview() {
  previewFrame = 0;
  const bounds = preview.getBoundingClientRect();
  const x = Math.min(window.innerWidth - bounds.width / 2 - 12, Math.max(bounds.width / 2 + 12, previewTarget.x));
  const y = Math.min(window.innerHeight - bounds.height / 2 - 12, Math.max(bounds.height / 2 + 12, previewTarget.y));
  preview.style.left = `${x}px`;
  preview.style.top = `${y}px`;
}

function hidePreview() { preview.classList.remove('is-visible'); }

function linkMarkup(link) {
  return `<a class="article-link" href="${escapeHTML(link.url)}" target="_blank" rel="noreferrer"><span>${escapeHTML(link.label)}</span><span class="article-link__icon" aria-hidden="true"><img src="/assets/icons/arrow-up-right.svg" alt=""></span></a>`;
}

function sectionMarkup(section) {
  const paragraphs = (section.paragraphs || []).map((paragraph) => `<p>${escapeHTML(paragraph)}</p>`).join('');
  const quote = section.quote ? `<blockquote class="article-pullquote">${escapeHTML(section.quote)}</blockquote>` : '';
  const links = section.links?.length ? `<div class="article-links">${section.links.map(linkMarkup).join('')}</div>` : '';
  const sources = section.sources?.length
    ? `<div class="article-sources">${section.sources.map((source) => `<a href="${escapeHTML(source.url)}" target="_blank" rel="noreferrer"><span>${escapeHTML(source.label)}</span><span>${escapeHTML(source.outlet)} <img src="/assets/icons/arrow-up-right.svg" alt=""></span></a>`).join('')}</div>`
    : '';
  const note = section.note ? `<p class="article-note">${escapeHTML(section.note)}</p>` : '';
  return `<section class="article-section"><p class="article-section__label">${escapeHTML(section.label)}</p><div class="article-section__content"><h2>${escapeHTML(section.heading)}</h2>${paragraphs}${quote}${links}${sources}${note}</div></section>`;
}

function renderStory(story) {
  articleShell.lang = story.lang || 'en';
  articleShell.classList.remove('is-ready');
  const coverVisual = story.photo
    ? `<img class="article-cover__photo" src="${escapeHTML(story.photo)}" alt="" fetchpriority="high"><span class="article-cover__dither"></span>`
    : `<div class="article-cover__type" data-tone="${escapeHTML(story.visualTone || '')}" aria-label="${escapeHTML(story.visualCaption || story.title)}">${escapeHTML(story.visualMark || story.title).replaceAll('\n', '<br>')}<small>${escapeHTML(story.visualCaption || '')}</small></div>`;
  articleShell.innerHTML = `<header class="article-cover" data-tone="${escapeHTML(story.visualTone || '')}">${coverVisual}<span class="article-cover__shade"></span><p class="article-cover__caption">${escapeHTML(story.category)} · ${escapeHTML(story.year)}</p><div class="article-cover__headline"><h1>${escapeHTML(story.title)}</h1><p>${escapeHTML(story.deck)}</p></div><span class="article-scroll-cue">Read the note</span></header><div class="article-body"><div class="article-deck"><p class="eyebrow">${story.verb ? `Make it ${escapeHTML(story.verb)}` : 'Make it.'}</p><p>${escapeHTML(story.summary)}</p></div>${story.sections.map(sectionMarkup).join('')}<footer class="article-end"><span>MaxLananas · Guadeloupe</span><a href="#notes" data-close-story>Back to all notes <img src="/assets/icons/arrow-up-right.svg" alt=""></a></footer></div>`;
}

function addTransitionType(story, fromRect, toRect, reverse = false) {
  if (prefersReducedMotion) return Promise.resolve();
  const card = document.createElement('div');
  card.className = 'article-transition-type';
  card.dataset.tone = story.visualTone || '';
  const mark = document.createElement('span');
  mark.innerHTML = escapeHTML(story.visualMark || story.title).replaceAll('\n', '<br>');
  const caption = document.createElement('small');
  caption.textContent = story.visualCaption || story.category;
  card.append(mark, caption);
  card.style.left = `${fromRect.left}px`;
  card.style.top = `${fromRect.top}px`;
  card.style.width = `${fromRect.width}px`;
  card.style.height = `${fromRect.height}px`;
  document.body.append(card);
  const animation = card.animate([
    { left: `${fromRect.left}px`, top: `${fromRect.top}px`, width: `${fromRect.width}px`, height: `${fromRect.height}px` },
    { left: `${toRect.left}px`, top: `${toRect.top}px`, width: `${toRect.width}px`, height: `${toRect.height}px` },
  ], { duration: 720, easing: 'cubic-bezier(.2,.72,.16,1)', fill: 'forwards' });
  return animation.finished.catch(() => {}).then(() => card.remove());
}

function addTransitionImage(source, fromRect, toRect, reverse = false) {
  if (prefersReducedMotion || !source) return Promise.resolve();
  const image = document.createElement('img');
  image.className = 'article-transition';
  image.src = source;
  image.alt = '';
  image.style.left = `${fromRect.left}px`;
  image.style.top = `${fromRect.top}px`;
  image.style.width = `${fromRect.width}px`;
  image.style.height = `${fromRect.height}px`;
  image.style.borderRadius = reverse ? '0px' : '2px';
  document.body.append(image);
  const keyframes = [
    { left: `${fromRect.left}px`, top: `${fromRect.top}px`, width: `${fromRect.width}px`, height: `${fromRect.height}px`, borderRadius: reverse ? '0px' : '2px' },
    { left: `${toRect.left}px`, top: `${toRect.top}px`, width: `${toRect.width}px`, height: `${toRect.height}px`, borderRadius: reverse ? '2px' : '0px' },
  ];
  const animation = image.animate(keyframes, { duration: 720, easing: 'cubic-bezier(.2,.72,.16,1)', fill: 'forwards' });
  return animation.finished.catch(() => {}).then(() => image.remove());
}

async function openStory(story, trigger) {
  if (articleDialog.open) return;
  const previewRect = preview.classList.contains('is-visible') ? preview.getBoundingClientRect() : null;
  const mobileThumb = trigger.querySelector('.note-row__mobile-image')?.getBoundingClientRect();
  const origin = previewRect?.width ? previewRect : (mobileThumb?.width ? mobileThumb : trigger.getBoundingClientRect());
  activeStory = story;
  activeTrigger = trigger;
  storyTransitioning = true;
  closeButton.disabled = true;
  hidePreview();
  renderStory(story);
  articleDialog.showModal();
  articleDialog.scrollTop = 0;
  document.body.classList.add('is-article-open');
  closeButton.focus({ preventScroll: true });
  const cover = articleShell.querySelector('.article-cover');
  const destination = cover.getBoundingClientRect();
  if (story.photo) await addTransitionImage(story.photo, origin, destination);
  else await addTransitionType(story, origin, destination);
  articleShell.classList.add('is-ready');
  storyTransitioning = false;
  closeButton.disabled = false;
}

async function closeStory(animate = true) {
  if (!articleDialog.open || storyTransitioning) return;
  storyTransitioning = true;
  closeButton.disabled = true;
  articleDialog.scrollTop = 0;
  await new Promise((resolve) => requestAnimationFrame(resolve));
  const cover = articleShell.querySelector('.article-cover');
  const from = cover?.getBoundingClientRect();
  let to = activeTrigger?.getBoundingClientRect();
  if (!to || to.bottom < 0 || to.top > window.innerHeight) to = { left: window.innerWidth / 2 - 110, top: window.innerHeight / 2 - 82, width: 220, height: 164 };
  if (animate && activeStory && from) {
    if (activeStory.photo) await addTransitionImage(activeStory.photo, from, to, true);
    else await addTransitionType(activeStory, from, to, true);
  }
  articleDialog.close();
  document.body.classList.remove('is-article-open');
  activeTrigger?.focus({ preventScroll: true });
  activeTrigger = null;
  activeStory = null;
  storyTransitioning = false;
}

closeButton.addEventListener('click', () => closeStory(true));
articleDialog.addEventListener('cancel', (event) => {
  event.preventDefault();
  closeStory(true);
});
articleDialog.addEventListener('click', (event) => {
  if (event.target === articleDialog) closeStory(true);
  if (event.target instanceof Element && event.target.closest('[data-close-story]')) {
    event.preventDefault();
    closeStory(true);
  }
});

/* Keep the document's natural vertical list and let Lenis smooth the ride. */
if (!prefersReducedMotion && window.Lenis) {
  new window.Lenis({
    orientation: 'vertical',
    gestureOrientation: 'vertical',
    syncTouch: true,
    smoothWheel: true,
    wheelMultiplier: 0.9,
    lerp: 0.09,
    anchors: true,
    autoRaf: true,
    respectReducedMotion: true,
  });
}

/* Existing navigation becomes a centered capsule after leaving the intro. */
const heroNav = document.querySelector('.hero-nav');
const heroPanel = document.querySelector('.panel--intro');
let dockFrame = 0;
function syncNavigationDock() {
  const docked = window.scrollY > Math.max(72, window.innerHeight * .3);
  heroNav.classList.toggle('is-docked', docked);
  heroPanel.classList.toggle('has-docked-nav', docked);
}
window.addEventListener('scroll', () => {
  if (dockFrame) return;
  dockFrame = requestAnimationFrame(() => {
    dockFrame = 0;
    syncNavigationDock();
  });
}, { passive: true });
window.addEventListener('resize', syncNavigationDock);
syncNavigationDock();

buildRows();
const field = document.querySelector('.field');
if (field) mountField(field, field.closest('.panel--intro'));
