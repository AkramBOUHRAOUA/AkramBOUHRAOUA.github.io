// Smaller projects list and the order trace in the hero.

const projects = [
  ['L-language compiler', 'Compiler from a small language down to x86 assembly: parser, type checking, three-address code. With Redha Chabour.', 'Java, SableCC, NASM', '2026-compilation-chabour-bouhraoua'],
  ['k-set agreement', 'Geometric approach to k-set agreement with simplicial complexes, from my research internship.', 'Python, topology', 'K-setAgreement-topology'],
  ['Collaborative text editor', 'Real-time editor over TCP with master-peer replication and load-testing bots. Built with Redha Chabour.', 'Java, JavaFX, sockets', 'collaborative-text-editor'],
  ['Mini OS scheduler', 'Round-robin scheduler, system calls and interrupts on a simulated CPU, plus pthread exercises.', 'C, pthreads', 'os-scheduler-and-threads-c'],
  ['Stade Visor', 'Stadium booking app with a calendar, time slots and client, trainer and admin roles.', 'Flask, SQLite', 'Stade_Visor'],
  ['FireFighter', 'Grid simulation designed around MVC and a few classic patterns, with BFS pathfinding.', 'Java, JavaFX', 'FireFighter-Game'],
  ['SMS spam detection', 'TF-IDF features and a comparison of classifiers on the UCI SMS dataset.', 'Python, scikit-learn', 'Sms-Spam-Classification'],
  ['CookMate', 'Android app that tracks what\'s in the fridge, suggests recipes and makes shopping lists.', 'Java, Android', 'CookMate_Project'],
  ['Joujou', 'Clothing store front end with cart and search.', 'React', 'joujou'],
];

const list = document.getElementById('projects');
list.innerHTML = projects.map(([name, desc, stack, repo]) => `
  <li><a href="https://github.com/AkramBOUHRAOUA/${repo}" target="_blank" rel="noopener">
    <span class="more__name">${name}</span>
    <span class="more__desc">${desc}</span>
    <span class="more__stack">${stack}</span>
  </a></li>`).join('');

document.getElementById('year').textContent = new Date().getFullYear();

// Trace: the steps light up one after the other, once, when the page opens.
const trace = document.getElementById('trace');
const steps = [...trace.querySelectorAll('li')];
const replay = document.getElementById('replay');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
let timer = null;

function play() {
  clearTimeout(timer);
  replay.hidden = true;
  trace.classList.add('is-playing');
  steps.forEach(li => li.classList.remove('is-done', 'is-current'));
  let i = 0;
  const next = () => {
    if (i > 0) steps[i - 1].classList.replace('is-current', 'is-done');
    if (i === steps.length) {
      trace.classList.remove('is-playing');
      replay.hidden = false;
      return;
    }
    steps[i].classList.add('is-done', 'is-current');
    i++;
    timer = setTimeout(next, i === steps.length ? 1100 : 650);
  };
  timer = setTimeout(next, 500);
}

if (still) {
  steps.forEach(li => li.classList.add('is-done'));
} else {
  // Wait until the trace is on screen, so the visitor actually sees it run.
  trace.classList.add('is-playing');
  replay.addEventListener('click', play);
  const seen = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    seen.disconnect();
    play();
  }, { threshold: 0.3 });
  seen.observe(trace);
}
