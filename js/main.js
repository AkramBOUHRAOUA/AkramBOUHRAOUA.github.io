/* ============================================================
   Akram Bouhraoua, portfolio (interface layer)
   ============================================================ */
import { SpaceAudio } from './audio.js';

const PROJECTS = [
  { title: 'k-Set Agreement, geometrically', cat: 'systems', tag: 'Research',
    desc: 'Geometric resolution of k-set agreement in distributed computing, modelled with simplicial complexes. Work from my LIS research internship.',
    stack: ['Python', 'Topology', 'Distributed systems'], repo: 'K-setAgreement-topology' },
  { title: 'L-language compiler', cat: 'software', tag: 'Compilers',
    desc: 'Compiler from the L language to x86 NASM: SableCC lexer and parser, AST, symbol tables, type checking, three-address code and flow graph.',
    stack: ['Java', 'SableCC', 'x86 NASM'], repo: '2026-compilation-chabour-bouhraoua' },
  { title: 'Collaborative text editor', cat: 'systems', tag: 'Networking',
    desc: 'Real-time collaborative editor over TCP sockets with master-peer replication, a round-robin dispatcher and load-testing robots.',
    stack: ['Java', 'JavaFX', 'Sockets', 'Threads'], repo: 'collaborative-text-editor' },
  { title: 'Mini OS scheduler', cat: 'systems', tag: 'OS',
    desc: 'Mini kernel on a simulated CPU: round-robin scheduler, system calls and interrupts, plus pthread synchronisation with the dining philosophers.',
    stack: ['C', 'pthreads', 'Concurrency'], repo: 'os-scheduler-and-threads-c' },
  { title: 'SMS spam detection', cat: 'data', tag: 'NLP',
    desc: 'Text preprocessing, TF-IDF features and a comparison of classifiers to detect spam on the UCI SMS Spam Collection.',
    stack: ['Python', 'scikit-learn', 'NLP'], repo: 'Sms-Spam-Classification' },
  { title: 'FireFighter simulation', cat: 'software', tag: 'Architecture',
    desc: 'Fire-fighting simulation on a pixel-art grid built with SOLID principles, MVC and the Visitor, Strategy and Builder patterns, with BFS pathfinding.',
    stack: ['Java', 'JavaFX', 'Design patterns'], repo: 'FireFighter-Game' },
  { title: 'California cities analysis', cat: 'data', tag: 'Data',
    desc: 'Exploratory data analysis: cleaning, joins, 3D plots and a population map of California cities.',
    stack: ['Python', 'pandas', 'matplotlib'], repo: 'california-cities-data-analysis' },
  { title: 'Finite automata toolkit', cat: 'software', tag: 'Theory',
    desc: 'Automata algorithms: determinisation, completion, complement and intersection by product construction.',
    stack: ['Python', 'Automata'], repo: 'finite-automata-python' },
  { title: 'Stade Visor', cat: 'web', tag: 'Web app',
    desc: 'Stadium booking web app with an interactive calendar, time-slot reservations and client, trainer and admin roles.',
    stack: ['Flask', 'SQLite', 'Tailwind'], repo: 'Stade_Visor' },
  { title: 'Joujou store', cat: 'web', tag: 'E-commerce',
    desc: 'Clothing store front end in React with cart, search and product metrics.',
    stack: ['React', 'Tailwind'], repo: 'joujou' },
  { title: 'CookMate', cat: 'software', tag: 'Mobile',
    desc: 'Android app that tracks ingredients, suggests recipes and generates shopping lists.',
    stack: ['Java', 'Android'], repo: 'CookMate_Project' },
  { title: 'BM Graphic landing page', cat: 'web', tag: 'Web',
    desc: 'The first landing page for the BM Graphic print agency, before the full online shop.',
    stack: ['HTML', 'Tailwind'], repo: 'BmWebsite' },
];
const GH = 'https://github.com/AkramBOUHRAOUA/';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const touch = matchMedia('(hover: none)').matches;

if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
scrollTo(0, 0);

const audio = new SpaceAudio();
const state = { u: 0, stops: [] };
let space = null;

/* ---------- Projects ---------- */
const grid = $('#projects');
const GROUPS = [['systems', 'Systems and research'], ['software', 'Software engineering'], ['web', 'Web'], ['data', 'Data and AI']];
grid.innerHTML = GROUPS.map(([cat, name]) => `
  <section class="index__group">
    <h3 class="index__name">${name}</h3>
    <ul>${PROJECTS.filter(p => p.cat === cat).map(p => `
      <li><a href="${GH}${p.repo}" target="_blank" rel="noopener">
        <span class="index__title">${p.title}</span>
        <span class="index__desc">${p.desc}</span>
        <span class="index__stack">${p.stack.join(', ')}</span>
      </a></li>`).join('')}
    </ul>
  </section>`).join('');

/* ---------- Text effects ---------- */
$$('.split').forEach(el => {
  el.innerHTML = [...el.textContent].map((c, i) => `<span class="ch" style="transition-delay:${0.1 + i * 0.05}s">${c}</span>`).join('');
});

const io = new IntersectionObserver(entries => entries.forEach(en => {
  if (!en.isIntersecting) return;
  en.target.classList.add('is-in');
  io.unobserve(en.target);
}), { threshold: 0.15, rootMargin: '0px 0px -8% 0px' });


/* ---------- Route: scroll position → position along the journey ---------- */
const stopEls = $$('[data-stop]');
function computeStops() {
  const vh = innerHeight, max = Math.max(1, document.documentElement.scrollHeight - vh);
  const out = [];
  stopEls.forEach(el => {
    const top = el.getBoundingClientRect().top + scrollY, h = el.offsetHeight;
    if (el.dataset.stopEnd) {
      out.push({ id: el.dataset.stop, y: top - vh * 0.15, el });
      out.push({ id: el.dataset.stopEnd, y: top + h - vh * 0.95, el });
    } else out.push({ id: el.dataset.stop, y: top + h / 2 - vh / 2, el });
  });
  out[0].y = 0;
  out.forEach((s, i) => {
    s.y = clamp(s.y, 0, max);
    if (i && s.y <= out[i - 1].y) s.y = out[i - 1].y + 1;
  });
  out[out.length - 1].y = Math.max(out[out.length - 1].y, Math.min(max, out[out.length - 2].y + 1));
  const sameIds = state.stops.length === out.length;
  state.stops = out;
  updateU();
  if (space && !sameIds) space.rebuild();
}
function updateU() {
  const s = scrollY, st = state.stops;
  if (!st.length) return;
  let u = st.length - 1;
  if (s <= st[0].y) u = 0;
  else for (let i = 0; i < st.length - 1; i++) {
    if (s < st[i + 1].y) {
      let t = (s - st[i].y) / (st[i + 1].y - st[i].y);
      if (st[i].id !== 'belt-in') { t = clamp((t - 0.14) / 0.72, 0, 1); t = t * t * (3 - 2 * t); }
      u = i + t; break;
    }
  }
  state.u = u;
}
addEventListener('scroll', updateU, { passive: true });
let resizeT;
addEventListener('resize', () => { clearTimeout(resizeT); resizeT = setTimeout(computeStops, 120); });
computeStops();
// Fonts and images change heights: recompute once everything has settled
document.fonts?.ready.then(computeStops);
addEventListener('load', computeStops);

/* ---------- Flight plan ---------- */
const plan = $('#plan');
plan.innerHTML = `<span class="plan__rail"><b id="planFill"></b></span>` + stopEls.map((el, i) =>
  `<a href="#" class="plan__item" data-i="${i}"><span class="plan__label">${el.dataset.label}</span><span class="plan__dot"></span></a>`).join('');
const planItems = $$('.plan__item', plan);
const planFill = $('#planFill');
planItems.forEach((a, i) => a.addEventListener('click', e => {
  e.preventDefault();
  const id = stopEls[i].dataset.stop;
  const s = state.stops.find(x => x.id === id);
  if (s) glideTo(s.y, true);
}));
// index of each route stop in the flight plan (belt-out belongs to "Work")
const stopToPlan = () => state.stops.map(s => stopEls.indexOf(s.el));

/* Mobile menu */
const menuBtn = $('#menuBtn'), mobileNav = $('#mobileNav');
const setMenu = open => {
  mobileNav.classList.toggle('is-open', open);
  menuBtn.setAttribute('aria-expanded', open);
  menuBtn.textContent = open ? 'Close' : 'Menu';
};
menuBtn.addEventListener('click', () => setMenu(!mobileNav.classList.contains('is-open')));
$$('a', mobileNav).forEach(a => a.addEventListener('click', () => setMenu(false)));
addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });
$('#year').textContent = new Date().getFullYear();

/* ---------- Sound ---------- */
const soundBtn = $('#soundBtn'), soundLabel = $('#soundLabel');
function paintSound() {
  soundBtn.classList.toggle('is-on', audio.on);
  soundBtn.setAttribute('aria-pressed', audio.on);
  soundLabel.textContent = audio.on ? 'Sound on' : 'Sound off';
}
soundBtn.addEventListener('click', () => { audio.toggle(); paintSound(); });

/* Click a planet to travel to it */
const BODY_STOP = { earth: 'origin', moon: 'briefing', amu: 'amu', bmg: 'bmg', lis: 'lis', obm: 'obm', now: 'now', bh: 'horizon' };
document.addEventListener('click', e => {
  if (!space?.hover || e.target.closest('a, button, .panel, .flagship, .index, .contact__inner')) return;
  const s = state.stops.find(x => x.id === BODY_STOP[space.hover.id]);
  if (s) { audio.blip(); glideTo(s.y, true); }
});

/* ---------- HUD loop ---------- */
const tag = $('#tag'), tagName = $('#tagName'), tagSub = $('#tagSub');
let launchedAt = 0, lastHud = 0, lastChime = -1, lastScroll = scrollY, scrollSpeed = 0;

function hud(now) {
  requestAnimationFrame(hud);
  const u = space ? space.u : state.u;
  scrollSpeed += (Math.abs(scrollY - lastScroll) - scrollSpeed) * 0.1; lastScroll = scrollY;
  const speed = space ? space.speed : scrollSpeed;
  audio.setSpeed(clamp(speed / 80, 0, 1));

  // tag
  if (space && space.tag.visible && space.tag.dwell > 0.05) {
    tag.style.opacity = space.tag.dwell;
    // near the right edge the name goes on the left of the planet so it isn't cut off
    const flip = space.tag.x > innerWidth - 300;
    tag.classList.toggle('is-flipped', flip);
    tag.style.transform = `translate3d(${flip ? space.tag.x - tag.offsetWidth : space.tag.x}px, ${space.tag.y}px, 0)`;
    if (tagName.textContent !== space.tag.name) { tagName.textContent = space.tag.name; tagSub.textContent = space.tag.sub; }
  } else tag.style.opacity = 0;

  // arrival chime
  const ni = Math.round(u);
  if (Math.abs(u - ni) < 0.04 && ni !== lastChime && launchedAt) { lastChime = ni; if (ni > 0) audio.chime(ni); }

  if (now - lastHud < 90) return;
  lastHud = now;
  // flight plan
  const map = stopToPlan();
  const active = map[clamp(ni, 0, map.length - 1)];
  planItems.forEach((a, i) => { a.classList.toggle('is-active', i === active); a.classList.toggle('is-past', i < active); });
  planFill.style.transform = `scaleY(${clamp(u / Math.max(1, state.stops.length - 1), 0, 1)})`;
}
requestAnimationFrame(hud);

/* ---------- Guided scrolling ----------
   The ship slows down near every stop that carries information about me,
   and settles there softly when the visitor stops scrolling nearby. */
const nav = { cur: 0, target: 0, active: false, snap: false, held: false, set: 0, dir: 1, lastY: 0, holdUntil: 0 };
const NO_SNAP = new Set(['belt-out']);
const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const maxScroll = () => Math.max(0, document.documentElement.scrollHeight - innerHeight);
// how far ahead (in the scroll direction) a stop starts pulling the ship in
const zoneAhead = s => innerHeight * (s.id === 'belt-in' ? 0.4 : 0.7);
// going back to the stop you just left only happens when you're almost on it
const zoneBehind = () => innerHeight * 0.16;
function stopAhead(y, dir) {
  let stop = null, dist = Infinity;
  for (const s of state.stops) {
    if (NO_SNAP.has(s.id)) continue;
    const a = (s.y - y) * dir;
    if (a > 0.5 && a < dist) { dist = a; stop = s; }
  }
  return { stop, dist };
}
function nearestStop(y) {
  let stop = null, dist = Infinity;
  for (const s of state.stops) {
    if (NO_SNAP.has(s.id)) continue;
    const d = Math.abs(s.y - y);
    if (d < dist) { dist = d; stop = s; }
  }
  return { stop, dist };
}
// 1 = free flight, lower = the ship brakes because information is just ahead
function friction(y, dy) {
  const { stop, dist } = stopAhead(y, Math.sign(dy) || 1);
  return stop ? 0.3 + 0.7 * smoothstep(0, zoneAhead(stop), dist) : 1;
}
// Move by dy, braking near information; one burst of scrolling never flies past a stop:
// the ship is captured in orbit for a moment, the next scroll carries on.
function advance(base, dy) {
  const dir = Math.sign(dy);
  const { stop } = stopAhead(base, dir);
  let y = base, left = Math.abs(dy);
  while (left > 0) {
    const step = Math.min(left, 24);
    y += dir * step * friction(y, dir);
    left -= step;
    if (stop && (stop.y - y) * dir <= 0) { nav.holdUntil = performance.now() + 450; return stop.y; }
  }
  return y;
}
function settleTarget(y) {
  const ahead = stopAhead(y, nav.dir);
  if (ahead.stop && ahead.dist < zoneAhead(ahead.stop)) return ahead.stop;
  const near = nearestStop(y);
  return near.stop && near.dist < zoneBehind() ? near.stop : null;
}
function glideTo(y, snap) {
  y = clamp(y, 0, maxScroll());
  if (reduce) { scrollTo(0, y); return; }
  nav.target = y; nav.snap = !!snap;
  if (!nav.active) { nav.cur = scrollY; nav.set = scrollY; nav.active = true; requestAnimationFrame(glide); }
}
function glide() {
  if (!nav.active) return;
  // someone else moved the page (scrollbar, keyboard, touch): hand control back
  if (Math.abs(scrollY - nav.set) > 3) { nav.active = false; return; }
  nav.cur += (nav.target - nav.cur) * (nav.snap ? 0.07 : 0.13);
  if (Math.abs(nav.target - nav.cur) < 0.6) nav.cur = nav.target;
  scrollTo(0, nav.cur);
  nav.set = scrollY;
  if (nav.cur === nav.target) { nav.active = false; if (nav.snap) arrived(); return; }
  requestAnimationFrame(glide);
}
let lastArrived = null;
function arrived() {
  const { stop, dist } = nearestStop(scrollY);
  if (!stop || dist > 4 || stop === lastArrived) return;
  lastArrived = stop;
  const panel = stop.el.querySelector('.panel, .frame') || stop.el;
  panel.classList.remove('is-arrived'); void panel.offsetWidth; panel.classList.add('is-arrived');
}
let settleT;
const scheduleSettle = ms => { clearTimeout(settleT); settleT = setTimeout(settle, ms); };
function settle() {
  if (!launchedAt || reduce || nav.held || mobileNav.classList.contains('is-open')) return;
  if (nav.active) { if (!nav.snap) scheduleSettle(140); return; }
  const near = nearestStop(scrollY);
  if (near.stop && near.dist <= 2) { arrived(); return; }
  const s = settleTarget(scrollY);
  if (s) glideTo(s.y, true); else lastArrived = null;
}
addEventListener('wheel', e => {
  if (!launchedAt || reduce || e.ctrlKey || mobileNav.classList.contains('is-open')) return;
  e.preventDefault();
  const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1);
  if (dy) nav.dir = Math.sign(dy);
  const base = nav.active ? nav.target : scrollY;
  const capture = performance.now() < nav.holdUntil ? 0.12 : 1;
  if (dy) glideTo(advance(base, dy * capture), false);
  scheduleSettle(260);
}, { passive: false });
addEventListener('scroll', () => {
  const d = scrollY - nav.lastY; nav.lastY = scrollY;
  if (nav.active) return;
  if (Math.abs(d) > 0.5) nav.dir = Math.sign(d);
  scheduleSettle(220);
}, { passive: true });
addEventListener('pointerdown', () => { nav.held = true; nav.active = false; });
addEventListener('pointerup', () => { nav.held = false; scheduleSettle(260); });
addEventListener('touchstart', () => { nav.held = true; nav.active = false; }, { passive: true });
addEventListener('touchend', () => { nav.held = false; scheduleSettle(320); }, { passive: true });
// in-page links (#about, #work...) glide to their stop
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]');
  if (!a || a.closest('.plan')) return;
  e.preventDefault();
  const id = a.getAttribute('href').slice(1);
  const el = id && id !== 'top' ? document.getElementById(id) : null;
  if (!el) { glideTo(0, true); return; }
  const s = state.stops.find(x => x.el === el || el.contains(x.el));
  glideTo(s ? s.y : el.getBoundingClientRect().top + scrollY, true);
});

/* ---------- Loading gate & launch ---------- */
const gate = $('#gate'), gateBar = $('#gateBar');
let loadP = 0, ready = false;
(function gateTick() {
  const cap = ready ? 100 : 88;
  loadP = Math.min(cap, loadP + Math.max(0.5, (cap - loadP) * 0.06));
  gateBar.style.transform = `scaleX(${loadP / 100})`;
  if (loadP >= 100) { gate.classList.add('is-ready'); $('[data-sound="on"]', gate).focus({ preventScroll: true }); return; }
  requestAnimationFrame(gateTick);
})();

function launch(withSound) {
  if (launchedAt) return;
  launchedAt = performance.now();
  scrollTo(0, 0);
  if (withSound) { audio.start(); audio.whoosh(); }
  paintSound();
  gate.classList.add('is-gone');
  document.body.classList.remove('is-loading');
  document.body.classList.add('is-launched');
  space?.launch();
  setTimeout(() => {
    document.body.classList.add('is-ready');
    $$('.reveal').forEach(el => io.observe(el));
  }, space && !reduce ? 1900 : 200);
}
$$('[data-sound]', gate).forEach(b => b.addEventListener('click', () => launch(b.dataset.sound === 'on')));

/* ---------- 3D scene ---------- */
const markReady = () => { ready = true; };
setTimeout(markReady, 7000); // never keep visitors waiting on the 3D scene
import('./space.js')
  .then(m => { space = m.createSpace($('#space'), state); })
  .catch(err => { console.warn('3D scene disabled:', err); document.body.classList.add('no-webgl'); })
  .finally(markReady);
