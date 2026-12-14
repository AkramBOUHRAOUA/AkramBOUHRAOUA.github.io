// Akram Bouhraoua, portfolio. No framework, no build step.

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

/* ---------- Smaller projects ---------- */

const projects = [
  ['L-language compiler', 'Compiler from a small language down to x86 assembly: parser, type checking, three-address code. With Redha Chabour.', 'Java, SableCC, NASM', 'systems', '2026-compilation-chabour-bouhraoua'],
  ['k-set agreement', 'Geometric approach to k-set agreement with simplicial complexes, from my research internship.', 'Python, topology', 'systems', 'K-setAgreement-topology'],
  ['Collaborative text editor', 'Real-time editor over TCP with master-peer replication and load-testing bots. Built with Redha Chabour.', 'Java, JavaFX, sockets', 'systems', 'collaborative-text-editor'],
  ['Mini OS scheduler', 'Round-robin scheduler, system calls and interrupts on a simulated CPU, plus pthread exercises.', 'C, pthreads', 'systems', 'os-scheduler-and-threads-c'],
  ['Stade Visor', 'Stadium booking app with a calendar, time slots and client, trainer and admin roles.', 'Flask, SQLite', 'web', 'Stade_Visor'],
  ['Joujou', 'Clothing store front end with cart and search.', 'React, Tailwind', 'web', 'joujou'],
  ['CookMate', 'Android app that tracks what\'s in the fridge, suggests recipes and makes shopping lists.', 'Java, Android', 'web', 'CookMate_Project'],
  ['FireFighter', 'Grid simulation designed around MVC and a few classic patterns, with BFS pathfinding.', 'Java, JavaFX', 'systems', 'FireFighter-Game'],
  ['SMS spam detection', 'TF-IDF features and a comparison of classifiers on the UCI SMS dataset.', 'Python, scikit-learn', 'data', 'Sms-Spam-Classification'],
  ['California cities', 'Cleaning, joins, 3D plots and a population map of California cities.', 'Python, pandas', 'data', 'california-cities-data-analysis'],
];

const list = $('#projects');
list.innerHTML = projects.map(([name, desc, stack, cat, repo]) => `
  <li data-cat="${cat}"><div class="more__row"><a href="https://github.com/AkramBOUHRAOUA/${repo}" target="_blank" rel="noopener">
    <span class="more__name">${name}</span>
    <span class="more__desc">${desc}</span>
    <span class="more__stack">${stack}</span>
  </a></div></li>`).join('');

$('#filters').addEventListener('click', e => {
  const btn = e.target.closest('button');
  if (!btn) return;
  const cat = btn.dataset.cat;
  $$('#filters button').forEach(b => b.setAttribute('aria-pressed', b === btn));
  $$('li', list).forEach(li => {
    const out = cat !== 'all' && li.dataset.cat !== cat;
    li.classList.toggle('is-out', out);
    li.querySelector('a').tabIndex = out ? -1 : 0;
    li.setAttribute('aria-hidden', out);
  });
});

$('#year').textContent = new Date().getFullYear();
if (!finePointer) $('.foot p:last-child').textContent = 'Plain HTML, CSS and JavaScript. Tap the background.';

/* ---------- Hero: words rise in, once ---------- */

const headline = $('#headline');
headline.setAttribute('aria-label', headline.textContent);
headline.innerHTML = headline.textContent.split(' ')
  .map((word, i) => `<span class="w" aria-hidden="true"><span style="--i:${i}">${word}</span></span>`).join(' ');

const ready = () => requestAnimationFrame(() => document.body.classList.add('is-ready'));
(document.fonts ? document.fonts.ready : Promise.resolve()).then(ready);
setTimeout(ready, 1200); // don't wait forever for the fonts

/* ---------- The order trace ---------- */

const trace = $('#trace');
const steps = $$('li', trace);
const rail = $('.trace__list', trace);
const replay = $('#replay');
let timer = null;

function play() {
  clearTimeout(timer);
  replay.hidden = true;
  trace.classList.add('is-playing');
  steps.forEach(li => li.classList.remove('is-done', 'is-current'));
  rail.style.setProperty('--p', 0);
  let i = 0;
  const next = () => {
    if (i > 0) steps[i - 1].classList.remove('is-current');
    if (i === steps.length) {
      trace.classList.remove('is-playing');
      replay.hidden = false;
      return;
    }
    steps[i].classList.add('is-done', 'is-current');
    rail.style.setProperty('--p', i / (steps.length - 1));
    i++;
    timer = setTimeout(next, i === steps.length ? 1200 : 700);
  };
  timer = setTimeout(next, 300);
}

if (still) {
  steps.forEach(li => li.classList.add('is-done'));
  rail.style.setProperty('--p', 1);
} else {
  trace.classList.add('is-playing');
  replay.addEventListener('click', play);
  const seen = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    seen.disconnect();
    setTimeout(play, 900); // let the hero finish arriving first
  }, { threshold: 0.3 });
  seen.observe(trace);
}

/* ---------- Header: background once scrolled, marker under the current section ---------- */

const header = $('#top');
const navLinks = $$('#nav a');
const mark = $('.top__mark');
const sections = navLinks.map(a => $(a.getAttribute('href')));
const timeline = $('#timeline');
const tlItems = $$('li', timeline);

function onScroll() {
  header.classList.toggle('is-stuck', scrollY > 10);

  // current section: the last one whose top has passed 40% of the screen
  const line = innerHeight * 0.4;
  let current = -1;
  sections.forEach((s, i) => { if (s.getBoundingClientRect().top < line) current = i; });
  if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) current = sections.length - 1;
  navLinks.forEach((a, i) => a.toggleAttribute('aria-current', i === current));
  if (current < 0) mark.style.opacity = 0;
  else {
    const a = navLinks[current];
    mark.style.opacity = 1;
    mark.style.width = a.offsetWidth + 'px';
    mark.style.transform = `translateX(${a.offsetLeft}px)`;
  }

  // timeline fills as the reader goes down it
  const r = timeline.getBoundingClientRect();
  const p = Math.min(1, Math.max(0, (innerHeight * 0.6 - r.top) / r.height));
  timeline.style.setProperty('--p', p.toFixed(3));
  const reach = r.top + r.height * p;
  tlItems.forEach(li => li.classList.toggle('is-on', li.getBoundingClientRect().top + 24 <= reach));
}
let ticking = false;
addEventListener('scroll', () => {
  if (ticking) return;
  ticking = true;
  requestAnimationFrame(() => { onScroll(); ticking = false; });
}, { passive: true });
addEventListener('resize', onScroll);
onScroll();

/* ---------- Screenshot frames lean towards the cursor ---------- */

if (finePointer && !still) {
  $$('[data-tilt]').forEach(frame => {
    frame.addEventListener('pointermove', e => {
      const r = frame.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      const y = (e.clientY - r.top) / r.height;
      frame.classList.add('is-tilting');
      frame.style.setProperty('--ry', ((x - 0.5) * 5).toFixed(2) + 'deg');
      frame.style.setProperty('--rx', ((0.5 - y) * 4).toFixed(2) + 'deg');
      frame.style.setProperty('--gx', (x * 100).toFixed(1) + '%');
      frame.style.setProperty('--gy', (y * 100).toFixed(1) + '%');
    });
    frame.addEventListener('pointerleave', () => {
      frame.classList.remove('is-tilting');
      frame.style.setProperty('--rx', '0deg');
      frame.style.setProperty('--ry', '0deg');
    });
  });
}

/* ---------- Copy the email address ---------- */

const copyBtn = $('#copy');
copyBtn.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(copyBtn.dataset.mail);
    copyBtn.textContent = 'Copied';
    copyBtn.classList.add('is-done');
    $('#copyStatus').textContent = 'Email address copied';
  } catch {
    copyBtn.textContent = 'Press Ctrl+C';
    getSelection().selectAllChildren($('.contact__mail'));
  }
  clearTimeout(copyBtn._t);
  copyBtn._t = setTimeout(() => { copyBtn.textContent = 'Copy'; copyBtn.classList.remove('is-done'); }, 2200);
});

/* ---------- Background: a dot field that moves out of the cursor's way ----------
   Every dot is a small spring. The cursor pushes the ones near it outwards and
   warms them up; a click or tap sends a ring through the grid. When nothing
   happens, a slow wave runs across it. */

const canvas = $('#field');
const ctx = canvas.getContext('2d');
const GAP = 26, RADIUS = 190, PUSH = 22;
const BASE = [164, 167, 198], HOT = [255, 181, 71];
let W = 0, H = 0, cols = 0, rows = 0, dots = [];
const pointer = { x: -9999, y: -9999, on: false, moved: 0 };
const rings = [];
const glow = { x: 0, y: 0, a: 0 };

function build() {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  W = innerWidth; H = innerHeight;
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  cols = Math.ceil(W / GAP) + 1; rows = Math.ceil(H / GAP) + 2;
  dots = new Array(cols * rows);
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      dots[r * cols + c] = { x: c * GAP + (W % GAP) / 2, y: r * GAP, ox: 0, oy: 0, vx: 0, vy: 0, heat: 0 };
}

function frame(now) {
  const t = now / 1000;
  const shift = (scrollY * 0.3) % GAP; // the grid drifts a little slower than the page
  ctx.clearRect(0, 0, W, H);

  // a soft warm light follows the cursor
  glow.a += ((pointer.on ? 1 : 0) - glow.a) * 0.06;
  glow.x += (pointer.x - glow.x) * 0.12; glow.y += (pointer.y - glow.y) * 0.12;
  if (glow.a > 0.01) {
    const g = ctx.createRadialGradient(glow.x, glow.y, 0, glow.x, glow.y, 340);
    g.addColorStop(0, `rgba(255,181,71,${(0.11 * glow.a).toFixed(3)})`);
    g.addColorStop(1, 'rgba(255,181,71,0)');
    ctx.fillStyle = g;
    ctx.fillRect(glow.x - 340, glow.y - 340, 680, 680);
  }

  for (let i = rings.length - 1; i >= 0; i--) if (now - rings[i].t > 1800) rings.splice(i, 1);

  for (const d of dots) {
    const px = d.x, py = d.y - shift;
    let fx = 0, fy = 0, heat = 0;

    if (pointer.on) {
      const dx = px - pointer.x, dy = py - pointer.y;
      const dist = Math.hypot(dx, dy);
      if (dist < RADIUS && dist > 0.01) {
        const near = 1 - dist / RADIUS;
        const f = near * near;
        fx += dx / dist * f * PUSH; fy += dy / dist * f * PUSH;
        heat = near ** 1.4;
      }
    }
    for (const ring of rings) {
      const age = now - ring.t;
      const dx = px - ring.x, dy = py - ring.y;
      const dist = Math.hypot(dx, dy) || 1;
      const band = 1 - Math.abs(dist - age * 0.55) / 46;
      if (band > 0) {
        const s = band * (1 - age / 1800);
        fx += dx / dist * s * 12; fy += dy / dist * s * 12;
        heat = Math.max(heat, s * 0.9);
      }
    }

    // spring towards the pushed position, with some damping
    d.vx = (d.vx + (fx - d.ox) * 0.14) * 0.8;
    d.vy = (d.vy + (fy - d.oy) * 0.14) * 0.8;
    d.ox += d.vx; d.oy += d.vy;
    d.heat += (heat - d.heat) * 0.12;

    const h = d.heat;
    const wave = still ? 0.5 : 0.5 + 0.5 * Math.sin(px * 0.011 + py * 0.008 - t * 0.7);
    const a = 0.09 + wave * wave * 0.2 + h * 0.85;
    ctx.fillStyle = `rgba(${BASE[0] + (HOT[0] - BASE[0]) * h | 0},${BASE[1] + (HOT[1] - BASE[1]) * h | 0},${BASE[2] + (HOT[2] - BASE[2]) * h | 0},${a.toFixed(3)})`;
    const size = 1.6 + h * 2.6;
    ctx.fillRect(px + d.ox - size / 2, py + d.oy - size / 2, size, size);
  }

  running = !still && !document.hidden;
  if (running) requestAnimationFrame(frame);
}
let running = false;

build();
addEventListener('resize', build);
requestAnimationFrame(frame);

if (!still) {
  addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    if (!pointer.on) { glow.x = e.clientX; glow.y = e.clientY; }
    pointer.x = e.clientX; pointer.y = e.clientY; pointer.on = true;
  }, { passive: true });
  document.addEventListener('pointerleave', () => { pointer.on = false; });
  addEventListener('blur', () => { pointer.on = false; });
  addEventListener('pointerdown', e => {
    // rings only start from the background, not from links or buttons
    if (e.target.closest('a, button, .frame, .trace')) return;
    rings.push({ x: e.clientX, y: e.clientY, t: performance.now() });
  }, { passive: true });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !running) { running = true; requestAnimationFrame(frame); } });
}
