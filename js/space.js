/* ============================================================
   The journey: a scroll-driven flight through procedural space
   ============================================================ */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import * as S from './shaders.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const C = (hex) => new THREE.Color(hex);
const SUN = V(0.85, 0.3, -0.42).normalize();
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

/**
 * @param {HTMLCanvasElement} canvas
 * @param {{u:number, stops:{id:string}[]}} state  shared with the UI (u = scroll position along the route)
 */
export function createSpace(canvas, state) {
  const probe = document.createElement('canvas');
  if (!probe.getContext('webgl2')) throw new Error('WebGL2 unavailable');

  const touch = matchMedia('(hover: none)').matches;
  const small = touch || Math.min(innerWidth, innerHeight) < 600;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Renderer & post-processing ---------- */
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  let dpr = Math.min(devicePixelRatio, small ? 1.5 : 1.75);
  renderer.setPixelRatio(dpr);
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  const scene = new THREE.Scene();
  const baseFov = small ? 55 : 45;
  const camera = new THREE.PerspectiveCamera(baseFov, innerWidth / innerHeight, 0.1, 4000);

  const rt = new THREE.WebGLRenderTarget(innerWidth, innerHeight, { type: THREE.HalfFloatType, samples: small ? 0 : 4 });
  const composer = new EffectComposer(renderer, rt);
  composer.setPixelRatio(dpr);
  composer.setSize(innerWidth, innerHeight);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.85, 0.55, 0.82);
  composer.addPass(bloom);
  const lens = new ShaderPass(S.LensShader);
  lens.uniforms.uCenter.value = new THREE.Vector2(0.5, 0.5);
  composer.addPass(lens);
  composer.addPass(new OutputPass());

  const uTime = { value: 0 };
  const uPR = { value: dpr };

  /* ---------- Sky: baked nebula, stars, sun (follows the camera) ---------- */
  const sky = new THREE.Group();
  scene.add(sky);

  const nebulaTex = (() => {
    const w = small ? 1024 : 2048, h = w / 2;
    const target = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false });
    const mat = new THREE.ShaderMaterial({
      vertexShader: S.fullscreenVert, fragmentShader: S.nebulaFrag,
      uniforms: { uSeed: { value: V(3.1, 7.4, 1.9) } }, depthTest: false, depthWrite: false,
    });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    const sc = new THREE.Scene(); sc.add(quad);
    renderer.setRenderTarget(target);
    renderer.render(sc, new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1));
    renderer.setRenderTarget(null);
    mat.dispose(); quad.geometry.dispose();
    return target.texture;
  })();
  sky.add(new THREE.Mesh(new THREE.SphereGeometry(1500, 64, 32),
    new THREE.MeshBasicMaterial({ map: nebulaTex, side: THREE.BackSide, depthWrite: false })));

  {
    const N = small ? 2600 : 6000;
    const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), size = new Float32Array(N), phase = new Float32Array(N);
    const temps = [C('#9db4ff'), C('#ffffff'), C('#fff1dc'), C('#ffd2a1')];
    const v = new THREE.Vector3();
    for (let i = 0; i < N; i++) {
      v.randomDirection();
      if (Math.random() < 0.4) { v.y *= 0.22; v.normalize(); }
      v.multiplyScalar(1200).toArray(pos, i * 3);
      const b = 0.55 + Math.pow(Math.random(), 9) * 4.5;
      const c = temps[(Math.random() * temps.length) | 0];
      col[i * 3] = c.r * b; col[i * 3 + 1] = c.g * b; col[i * 3 + 2] = c.b * b;
      size[i] = 1.4 + Math.pow(Math.random(), 6) * 5;
      phase[i] = Math.random();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    g.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
    sky.add(new THREE.Points(g, new THREE.ShaderMaterial({
      vertexShader: S.starVert, fragmentShader: S.starFrag, uniforms: { uTime, uPR },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    })));
  }

  const glowTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d'), grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.12, 'rgba(255,255,255,.6)');
    grd.addColorStop(0.4, 'rgba(255,255,255,.12)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(c);
  })();
  const sprite = (color, scale, opacity = 1) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    s.scale.setScalar(scale);
    return s;
  };
  {
    const sunPos = SUN.clone().multiplyScalar(1100);
    const halo = sprite(new THREE.Color(1.6, 1.15, 0.8), 520, 0.9); halo.position.copy(sunPos); sky.add(halo);
    const core = sprite(new THREE.Color(9, 8, 6.5), 70); core.position.copy(sunPos); sky.add(core);
  }

  // Shooting star
  const shoot = (() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
    const m = new THREE.LineBasicMaterial({ color: new THREE.Color(4, 4, 4.5), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    const line = new THREE.Line(g, m); line.frustumCulled = false; sky.add(line);
    return { line, t: 1, next: 4, from: V(0, 0, 0), dir: V(0, 0, 0) };
  })();

  /* ---------- Space dust / warp streaks ---------- */
  const dust = (() => {
    const N = small ? 900 : 1800, box = 90;
    const pos = new Float32Array(N * 6), end = new Float32Array(N * 2), rnd = new Float32Array(N * 2);
    for (let i = 0; i < N; i++) {
      const x = (Math.random() - 0.5) * box, y = (Math.random() - 0.5) * box, z = (Math.random() - 0.5) * box, r = Math.random();
      pos.set([x, y, z, x, y, z], i * 6);
      end[i * 2] = 0; end[i * 2 + 1] = 1; rnd[i * 2] = r; rnd[i * 2 + 1] = r;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
    g.setAttribute('aRand', new THREE.BufferAttribute(rnd, 1));
    const mat = new THREE.ShaderMaterial({
      vertexShader: S.dustVert, fragmentShader: S.dustFrag,
      uniforms: { uCam: { value: V(0, 0, 0) }, uBox: { value: box }, uStreak: { value: V(0, 0, -0.1) }, uOpacity: { value: 0.9 } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const lines = new THREE.LineSegments(g, mat); lines.frustumCulled = false; scene.add(lines);
    return mat;
  })();

  /* ---------- Lights (for the asteroids) ---------- */
  const sunLight = new THREE.DirectionalLight(0xfff0dc, 2.6);
  sunLight.position.copy(SUN).multiplyScalar(100);
  scene.add(sunLight, new THREE.AmbientLight(0x8a9bc0, 0.12));

  /* ---------- Planets ---------- */
  const bodies = [];
  const pickables = [];
  const seg = small ? [64, 44] : [112, 80];

  function planetMaterial(o) {
    return new THREE.ShaderMaterial({
      vertexShader: S.planetVert, fragmentShader: S.planetFrag,
      uniforms: {
        uType: { value: o.type }, uC1: { value: C(o.c1) }, uC2: { value: C(o.c2) },
        uC3: { value: o.c3 instanceof THREE.Color ? o.c3 : C(o.c3) }, uC4: { value: C(o.c4 || '#000000') },
        uScale: { value: o.scale || 1.6 }, uSeed: { value: o.seed || V(Math.random() * 50, Math.random() * 50, Math.random() * 50) },
        uSun: { value: SUN }, uAtmo: { value: C(o.atmo || '#000000') }, uAtmoK: { value: o.atmoK ?? 0.6 }, uTime,
        uSunset: { value: C(o.sunset || o.atmo || '#000000') },
        uCrater: { value: o.crater ?? 0 }, uMare: { value: o.mare ?? 0 }, uCaps: { value: o.caps ?? 0 },
        uSea: { value: o.sea ?? 0.08 }, uAirless: { value: o.airless ?? 0 },
        uLights: { value: o.lights || new THREE.Color(0, 0, 0) },
        uClouds: { value: o.clouds ? 1 : 0 }, uCloudRot: { value: 0 }, uCloudSeed: { value: o.cloudSeed || V(11, 4, 7) }, uCloudCover: { value: o.cover ?? 0 },
        uRing: { value: 0 }, uRingN: { value: V(0, 1, 0) }, uCenter: { value: (o.pos || V()).clone() }, uRingR: { value: new THREE.Vector2(1, 2) },
      },
    });
  }

  function makePlanet(o) {
    const group = new THREE.Group(); group.position.copy(o.pos); scene.add(group);
    const spinner = new THREE.Group(); spinner.rotation.z = o.tilt || 0.2; group.add(spinner);
    const surf = new THREE.Mesh(new THREE.SphereGeometry(o.r, seg[0], seg[1]), planetMaterial(o));
    spinner.add(surf);
    let clouds = null;
    if (o.clouds) {
      clouds = new THREE.Mesh(new THREE.SphereGeometry(o.r * 1.012, seg[0], seg[1]), new THREE.ShaderMaterial({
        vertexShader: S.planetVert, fragmentShader: S.cloudFrag,
        uniforms: { uSun: { value: SUN }, uTime, uSeed: { value: o.cloudSeed || V(11, 4, 7) }, uCover: { value: o.cover ?? 0 } },
        transparent: true, depthWrite: false,
      }));
      spinner.add(clouds);
    }
    if (o.atmo) {
      const shell = o.r * (o.shell || 1.15);
      group.add(new THREE.Mesh(new THREE.SphereGeometry(shell, 64, 48), new THREE.ShaderMaterial({
        vertexShader: S.atmoVert, fragmentShader: S.atmoFrag,
        uniforms: {
          uCenter: { value: o.pos.clone() }, uR: { value: o.r }, uShell: { value: shell },
          uColor: { value: C(o.atmo) }, uSunset: { value: C(o.sunset || o.atmo) }, uSun: { value: SUN }, uIntensity: { value: o.atmoI ?? 1.2 },
        },
        side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      })));
    }
    if (o.ring) {
      const inner = o.r * 1.35, outer = o.r * 2.4;
      const ring = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 192, 1), new THREE.ShaderMaterial({
        vertexShader: S.ringVert, fragmentShader: S.ringFrag,
        uniforms: {
          uInner: { value: inner }, uOuter: { value: outer }, uC1: { value: C(o.ring[0]) }, uC2: { value: C(o.ring[1]) },
          uSun: { value: SUN }, uCenter: { value: o.pos.clone() }, uPR: { value: o.r }, uN: { value: V(0, 0, 1) },
        },
        transparent: true, depthWrite: false, side: THREE.DoubleSide,
      }));
      ring.rotation.set(-Math.PI / 2 + 0.42, 0, 0.25);
      group.add(ring);
      // the ring casts its shadow on the planet
      const n = V(0, 0, 1).applyEuler(ring.rotation);
      ring.material.uniforms.uN.value.copy(n);
      const u = surf.material.uniforms;
      u.uRing.value = 1; u.uRingN.value.copy(n); u.uRingR.value.set(inner, outer);
    }
    const body = { ...o, group, spinner, surf, clouds };
    surf.userData.body = body;
    bodies.push(body); pickables.push(surf);
    return body;
  }

  // c1..c4 per type: rocky = dark plains, highlands, fresh ejecta | gas = zones, belts, cream, storm
  // ice = ice, mottling, cracks | lava = crust, warm crust, glow | earth/ocean = deep sea, forest, desert, shallows
  const earth = makePlanet({ id: 'earth', name: 'EARTH', sub: 'ORIGIN · MARSEILLE', type: 2, r: 6, pos: V(0, 0, 0),
    c1: '#0a2550', c2: '#2f4b24', c3: '#b48d5c', c4: '#1e6f8e', sea: 0.08, lights: new THREE.Color(1.6, 1.0, 0.45),
    atmo: '#4c9bff', sunset: '#ff8a4c', atmoK: 0.8, atmoI: 1.2, shell: 1.12, scale: 1.5, seed: V(3.1, 7.4, 1.9),
    clouds: true, cloudSeed: V(11, 4, 7), cover: 0.0, tilt: 0.41, spin: 0.025 });
  const moon = makePlanet({ id: 'moon', name: 'MOON', sub: 'NATURAL SATELLITE', type: 0, r: 1.5, pos: V(-15, 5, -12),
    c1: '#4c4a47', c2: '#a29f99', c3: '#d9d5cd', crater: 0.6, mare: 1, airless: 0.7, scale: 2.0, spin: 0.01 });
  const amu = makePlanet({ id: 'amu', name: 'AMU-23', sub: 'ROCKY WORLD · 2023', type: 0, r: 4.2, pos: V(-46, 10, -90),
    c1: '#4a2315', c2: '#b3633b', c3: '#d6a070', crater: 0.4, mare: 0.8, caps: 1, airless: 0.25,
    atmo: '#ff9d6e', sunset: '#ffb48a', atmoK: 0.35, atmoI: 0.7, shell: 1.07, scale: 1.8, spin: 0.03 });
  const bmg = makePlanet({ id: 'bmg', name: 'BMG-24', sub: 'GAS GIANT · 2024', type: 1, r: 8, pos: V(38, -8, -175),
    c1: '#c7a26c', c2: '#80593a', c3: '#efe3c8', c4: '#b5502f', atmo: '#ffd59a', atmoK: 0.35, atmoI: 0.8, shell: 1.06,
    scale: 1.0, ring: ['#e3d0aa', '#8a7458'], spin: 0.045, tilt: 0.15 });
  const lis = makePlanet({ id: 'lis', name: 'LIS-26', sub: 'ICE WORLD · DISTRIBUTED NODES', type: 3, r: 4.6, pos: V(-30, 14, -265),
    c1: '#c9d3dc', c2: '#ab9880', c3: '#7d4529', airless: 0.3, atmo: '#7fd7ff', atmoK: 0.4, atmoI: 0.7, shell: 1.1, scale: 1.4, spin: 0.02 });
  const obm = makePlanet({ id: 'obm', name: 'OBM-26', sub: 'LAVA MOON · SUMMER 2026', type: 4, r: 2.4, pos: V(28, 2, -335),
    c1: '#0e0b0a', c2: '#2f241e', c3: new THREE.Color(2.4, 0.6, 0.12), airless: 0.3, atmo: '#ff5a1f', atmoK: 0.4, atmoI: 0.5, shell: 1.12, scale: 1.6, spin: 0.05 });
  const now = makePlanet({ id: 'now', name: 'GPMM-26', sub: 'OCEAN WORLD · CURRENT POSITION', type: 5, r: 5.6, pos: V(-12, -6, -420),
    c1: '#062a48', c2: '#2c5a2a', c3: '#d6c493', c4: '#16a0a6', sea: 0.3, lights: new THREE.Color(0.7, 1.4, 1.6),
    atmo: '#5fd0f0', sunset: '#ff9a66', atmoK: 0.75, atmoI: 1.15, shell: 1.12, scale: 1.6, seed: V(8.3, 2.2, 5.7),
    clouds: true, cloudSeed: V(3, 17, 9), cover: -0.05, spin: 0.03 });

  /* Glowing points helper */
  function glowPoints(positions, colors, size, { blink = 0, phases = null } = {}) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const n = positions.length / 3;
    g.setAttribute('aPhase', new THREE.BufferAttribute(phases || new Float32Array(n).map(() => Math.random()), 1));
    const m = new THREE.ShaderMaterial({
      vertexShader: S.glowVert, fragmentShader: S.glowFrag,
      uniforms: { uSize: { value: size }, uPR, uTime, uBlink: { value: blink }, uOpacity: { value: 1 } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    return new THREE.Points(g, m);
  }

  /* LIS: a distributed network orbiting the ice world. Nodes fail and recover. */
  const net = (() => {
    const group = new THREE.Group(); lis.group.add(group);
    const N = 16, nodes = [];
    for (let i = 0; i < N; i++) nodes.push(V(0, 0, 0).randomDirection().multiplyScalar(lis.r * (1.55 + Math.random() * 0.55)));
    const edges = [];
    nodes.forEach((p, i) => {
      nodes.map((q, j) => [j, p.distanceTo(q)]).filter(([j]) => j !== i).sort((a, b) => a[1] - b[1]).slice(0, 2)
        .forEach(([j]) => { if (!edges.some(([a, b]) => (a === i && b === j) || (a === j && b === i))) edges.push([i, j]); });
    });
    const OK = C('#7fe0ff').multiplyScalar(2.2), FAIL = new THREE.Color(3, 0.25, 0.2);
    const pPos = new Float32Array(N * 3), pCol = new Float32Array(N * 3);
    nodes.forEach((p, i) => { p.toArray(pPos, i * 3); OK.toArray(pCol, i * 3); });
    const points = glowPoints(pPos, pCol, 1.1);
    group.add(points);
    const lPos = new Float32Array(edges.length * 6), lCol = new Float32Array(edges.length * 6);
    const LINE = C('#7fd7ff').multiplyScalar(0.6), LINE_FAIL = new THREE.Color(0.6, 0.06, 0.05);
    edges.forEach(([a, b], k) => { nodes[a].toArray(lPos, k * 6); nodes[b].toArray(lPos, k * 6 + 3); LINE.toArray(lCol, k * 6); LINE.toArray(lCol, k * 6 + 3); });
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.BufferAttribute(lPos, 3));
    lg.setAttribute('color', new THREE.BufferAttribute(lCol, 3));
    group.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false })));
    const M = 10, mPos = new Float32Array(M * 3), mCol = new Float32Array(M * 3);
    for (let i = 0; i < M; i++) C('#ffffff').multiplyScalar(3).toArray(mCol, i * 3);
    const msgs = Array.from({ length: M }, () => ({ e: (Math.random() * edges.length) | 0, t: Math.random(), s: 0.4 + Math.random() * 0.5 }));
    const msgPts = glowPoints(mPos, mCol, 0.8);
    group.add(msgPts);
    const failed = new Map();
    let nextFail = 1;
    function paint(i, c) {
      c.toArray(pCol, i * 3);
      edges.forEach(([a, b], k) => {
        if (a !== i && b !== i) return;
        const dead = failed.has(a) || failed.has(b);
        (dead ? LINE_FAIL : LINE).toArray(lCol, k * 6); (dead ? LINE_FAIL : LINE).toArray(lCol, k * 6 + 3);
      });
      points.geometry.attributes.color.needsUpdate = true; lg.attributes.color.needsUpdate = true;
    }
    return {
      update(dt, t) {
        group.rotation.y += dt * 0.12; group.rotation.x = Math.sin(t * 0.2) * 0.15;
        if (t > nextFail) {
          nextFail = t + 1.2 + Math.random() * 1.4;
          const i = (Math.random() * N) | 0;
          if (!failed.has(i) && failed.size < 3) { failed.set(i, t + 1.8); paint(i, FAIL); }
        }
        for (const [i, until] of failed) if (t > until) { failed.delete(i); paint(i, OK); }
        msgs.forEach((m, k) => {
          m.t += dt * m.s;
          if (m.t >= 1) {
            m.t = 0;
            const b = edges[m.e][1];
            const nxt = edges.map((e, idx) => [e, idx]).filter(([e]) => (e[0] === b || e[1] === b) && !failed.has(e[0]) && !failed.has(e[1]));
            m.e = nxt.length ? nxt[(Math.random() * nxt.length) | 0][1] : (Math.random() * edges.length) | 0;
            if (edges[m.e][1] === b) edges[m.e].reverse();
          }
          const [a, b] = edges[m.e];
          const dead = failed.has(a) || failed.has(b);
          V(0, 0, 0).lerpVectors(nodes[a], nodes[b], m.t).toArray(mPos, k * 3);
          if (dead) mPos[k * 3 + 1] += 9999;
        });
        msgPts.geometry.attributes.position.needsUpdate = true;
      },
    };
  })();

  /* GPMM: orbital station ring + two small moons */
  const station = (() => {
    const g = new THREE.Group(); g.rotation.set(0.35, 0, -0.2); now.group.add(g);
    const R = now.r * 1.75;
    const n = 120, p = new Float32Array(n * 3), c = new Float32Array(n * 3), ph = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2; p.set([Math.cos(a) * R, Math.sin(a) * R, 0], i * 3);
      (i % 10 === 0 ? new THREE.Color(3, 0.6, 0.4) : new THREE.Color(0.5, 1.6, 1.8)).toArray(c, i * 3); ph[i] = (i % 10) / 10;
    }
    g.add(glowPoints(p, c, 0.32, { blink: 1, phases: ph }));
    const moons = [[1.0, '#9a9a9a', 2.6, 0.18], [0.7, '#b98d64', 3.3, -0.12]].map(([r, col, d, sp], i) => {
      const pivot = new THREE.Group(); pivot.rotation.x = 0.4 + i * 0.5; now.group.add(pivot);
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 48, 32), planetMaterial({ type: 0, c1: '#2c2a29', c2: col, c3: '#e6e1d9', crater: 0.6, mare: 0.5, airless: 0.7, scale: 2.4 }));
      m.position.x = now.r * d; pivot.add(m);
      return { pivot, sp };
    });
    return { update(dt) { g.rotation.z += dt * 0.05; moons.forEach(m => { m.pivot.rotation.y += dt * m.sp; }); } };
  })();

  /* ---------- Asteroid belt (work section) ---------- */
  const belt = (() => {
    const geo = new THREE.IcosahedronGeometry(1, 1);
    const pa = geo.attributes.position;
    for (let i = 0; i < pa.count; i++) {
      const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i);
      const k = 1 + 0.28 * Math.sin(x * 3.1 + y * 1.7) * Math.cos(z * 2.3 - x) + 0.12 * Math.sin(y * 7.0 + z * 5.0);
      pa.setXYZ(i, x * k, y * k, z * k);
    }
    geo.computeVertexNormals();
    const N = small ? 320 : 760;
    const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0x8c837b, roughness: 0.95, metalness: 0.05, flatShading: true }), N);
    const items = [];
    const col = new THREE.Color();
    for (let i = 0; i < N; i++) {
      const z = -490 - Math.random() * 185;
      const a = Math.random() * Math.PI * 2;
      const close = Math.random() < 0.08;
      const rad = close ? 5 + Math.random() * 3 : 8 + Math.pow(Math.random(), 0.7) * 46;
      const big = Math.random() < 0.04;
      const s = close ? 0.15 + Math.random() * 0.4 : big ? 2.5 + Math.random() * 3 : 0.3 + Math.pow(Math.random(), 2) * 2;
      items.push({
        p: V(Math.cos(a) * rad, Math.sin(a) * rad * 0.65, z),
        s: V(s * (0.7 + Math.random() * 0.6), s * (0.6 + Math.random() * 0.5), s * (0.7 + Math.random() * 0.6)),
        q: new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6)),
        w: new THREE.Quaternion().setFromEuler(new THREE.Euler((Math.random() - 0.5) * 0.02, (Math.random() - 0.5) * 0.02, 0)),
      });
      col.setHSL(0.07 + Math.random() * 0.05, 0.12 + Math.random() * 0.15, 0.32 + Math.random() * 0.25);
      mesh.setColorAt(i, col);
    }
    const m4 = new THREE.Matrix4();
    function write() { items.forEach((it, i) => { m4.compose(it.p, it.q, it.s); mesh.setMatrixAt(i, m4); }); mesh.instanceMatrix.needsUpdate = true; }
    write();
    scene.add(mesh);
    return {
      update(camZ) {
        if (camZ > -380 || camZ < -760) return;
        items.forEach(it => it.q.multiply(it.w));
        write();
      },
    };
  })();

  /* ---------- Skill constellation ---------- */
  const constellation = (() => {
    const centers = [V(-40, 18, 0), V(0, 22, 0), V(40, 16, 0), V(-38, -14, 0), V(2, -18, 0), V(42, -12, 0)];
    const base = V(0, 4, -790);
    const stars = [], segs = [];
    centers.forEach((c, gi) => {
      const n = 5 + (gi % 3);
      let prev = c.clone();
      const first = stars.length;
      stars.push({ p: c.clone(), big: true });
      for (let i = 1; i < n; i++) {
        const a = Math.random() * Math.PI * 2, d = 5 + Math.random() * 7;
        const p = prev.clone().add(V(Math.cos(a) * d, Math.sin(a) * d * 0.8, (Math.random() - 0.5) * 6));
        stars.push({ p, big: false });
        segs.push([i === 1 ? first : stars.length - 2, stars.length - 1]);
        prev = p;
      }
      if (n > 5) segs.push([first, first + n - 1]);
    });
    const sp = new Float32Array(stars.length * 3), sc = new Float32Array(stars.length * 3);
    stars.forEach((s, i) => { s.p.toArray(sp, i * 3); (s.big ? new THREE.Color(3.5, 3.6, 4.2) : new THREE.Color(1.4, 1.6, 2.1)).toArray(sc, i * 3); });
    const group = new THREE.Group(); group.position.copy(base); scene.add(group);
    const pts = glowPoints(sp, sc, 2.6);
    group.add(pts);
    const lp = new Float32Array(segs.length * 6);
    segs.forEach(([a, b], k) => { stars[a].p.toArray(lp, k * 6); stars[b].p.toArray(lp, k * 6 + 3); });
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(lp, 3));
    const lm = new THREE.LineBasicMaterial({ color: new THREE.Color(0.55, 0.75, 1.2), transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false });
    const lines = new THREE.LineSegments(lg, lm); group.add(lines);
    lg.setDrawRange(0, 0);
    return {
      update(p) {
        lg.setDrawRange(0, Math.floor(segs.length * clamp(p, 0, 1)) * 2);
        pts.material.uniforms.uOpacity.value = 0.25 + 0.75 * clamp(p * 1.5, 0, 1);
      },
    };
  })();

  /* ---------- Black hole (contact) ---------- */
  const bh = (() => {
    const R = 5, pos = V(0, 0, -930);
    const group = new THREE.Group(); group.position.copy(pos); scene.add(group);
    const horizon = new THREE.Mesh(new THREE.SphereGeometry(R, 64, 48), new THREE.MeshBasicMaterial({ color: 0x000000 }));
    group.add(horizon);
    const diskMat = new THREE.ShaderMaterial({
      vertexShader: S.diskVert, fragmentShader: S.diskFrag,
      uniforms: { uTime, uR: { value: R }, uCamLocal: { value: V(0, 0, 1) } },
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    });
    const disk = new THREE.Mesh(new THREE.RingGeometry(R * 1.6, R * 7, 256, 6), diskMat);
    disk.rotation.set(-Math.PI / 2, 0, 0); disk.rotateY(0.1);
    group.add(disk);
    group.add(sprite(new THREE.Color(1.0, 0.45, 0.18), R * 26, 0.35));
    const body = { id: 'bh', name: 'EVENT HORIZON', sub: 'CONTACT', r: R * 3.4, pos, group, surf: horizon };
    horizon.userData.body = body; pickables.push(horizon);
    const tmp = V(0, 0, 0);
    return {
      body, R, pos,
      update() { diskMat.uniforms.uCamLocal.value.copy(disk.worldToLocal(tmp.copy(camera.position))).normalize(); },
    };
  })();

  /* ---------- Keyframes along the route ---------- */
  // dir: where the camera sits relative to the target; k: distance in planet radii; off: where the
  // target appears on screen (fraction of width/height from centre) on wide and on portrait screens.
  const KF = {
    origin:   { body: earth, dir: V(0.62, 0.2, 1), k: 3.2, off: [0.25, -0.16], offM: [0.02, 0.2] },
    briefing: { target: V(-7, 2.5, -6), dir: V(-0.35, 0.4, 1), dist: 36, off: [0.22, 0.02], offM: [0, 0.22], name: 'EARTH–MOON SYSTEM', sub: 'MISSION BRIEFING' },
    amu:      { body: amu, dir: V(0.55, 0.2, 1), k: 3.5, off: [0.24, 0], offM: [0, 0.2] },
    bmg:      { body: bmg, dir: V(0.35, 0.3, 1), k: 4.6, off: [0.22, 0], offM: [0, 0.2] },
    lis:      { body: lis, dir: V(0.6, 0.15, 1), k: 4.4, off: [0.24, 0], offM: [0, 0.2] },
    obm:      { body: obm, dir: V(0.45, 0.25, 1), k: 3.8, off: [0.24, 0], offM: [0, 0.2] },
    now:      { body: now, dir: V(0.5, 0.2, 1), k: 4.3, off: [0.24, 0], offM: [0, 0.2] },
    'belt-in':  { cam: V(0, 1.5, -455), target: V(0, 0, -560), off: [0, 0], offM: [0, 0], name: 'PROJECT BELT', sub: '12 OBJECTS + 1 FLAGSHIP' },
    'belt-out': { cam: V(1.5, -1, -650), target: V(3, 3, -760), off: [0, 0], offM: [0, 0], name: 'PROJECT BELT', sub: 'LEAVING THE BELT' },
    sky:      { cam: V(0, 4, -700), target: V(0, 4, -790), off: [0, 0], offM: [0, 0.05], name: 'SKILL CONSTELLATION', sub: '6 CLUSTERS' },
    horizon:  { body: bh.body, dir: V(0.12, 0.17, 1), dist: 56, off: [0.24, 0.02], offM: [0, 0.22] },
  };

  let keys = [], camCurve = null, tgtCurve = null, startCam = V(0, 0, 0), skyIndex = -1;
  function rebuild() {
    const aspect = innerWidth / innerHeight;
    const portrait = aspect < 1;
    const mf = portrait ? Math.min(2.1, 0.95 / aspect) : 1;
    keys = state.stops.map(s => {
      const k = KF[s.id];
      const target = k.body ? k.body.group.position.clone() : k.target.clone();
      let cam;
      if (k.cam) cam = k.cam.clone();
      else cam = target.clone().add(k.dir.clone().normalize().multiplyScalar((k.dist || k.body.r * k.k) * mf));
      return { id: s.id, cam, target, off: portrait ? k.offM : k.off, name: k.name || k.body?.name, sub: k.sub || k.body?.sub, body: k.body || null };
    });
    if (keys.length < 2) return;
    camCurve = new THREE.CatmullRomCurve3(keys.map(k => k.cam), false, 'centripetal');
    tgtCurve = new THREE.CatmullRomCurve3(keys.map(k => k.target), false, 'centripetal');
    startCam = keys[0].cam.clone().add(keys[0].cam.clone().sub(keys[0].target).normalize().multiplyScalar(520)).add(V(0, 60, 0));
    skyIndex = keys.findIndex(k => k.id === 'sky');
  }

  /* ---------- Interaction ---------- */
  const mouse = { x: 0, y: 0, tx: 0, ty: 0, moved: false, nx: 0, ny: 0 };
  addEventListener('pointermove', e => {
    mouse.tx = e.clientX / innerWidth - 0.5; mouse.ty = e.clientY / innerHeight - 0.5;
    mouse.nx = (e.clientX / innerWidth) * 2 - 1; mouse.ny = -(e.clientY / innerHeight) * 2 + 1; mouse.moved = true;
  }, { passive: true });
  const raycaster = new THREE.Raycaster();

  function resize() {
    const w = innerWidth, h = innerHeight;
    camera.aspect = w / h;
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    lens.uniforms.uAspect.value = w / h;
    rebuild();
  }
  addEventListener('resize', resize);
  lens.uniforms.uAspect.value = innerWidth / innerHeight;

  /* ---------- Main loop ---------- */
  const api = {
    speed: 0, hover: null, u: 0,
    tag: { visible: false, x: 0, y: 0, name: '', sub: '' },
    rebuild,
    launch() { launchT = reduce ? 1 : 0; launched = true; },
  };

  let launched = false, launchT = 0, uS = 0;
  const camPos = V(0, 0, 0), look = V(0, 0, 0), prevPos = V(0, 0, 0), vel = V(0, 0, 0);
  const tmpA = V(0, 0, 0), tmpB = V(0, 0, 0), fwd = V(0, 0, 0), right = V(0, 0, 0), up = V(0, 0, 0);
  const clock = new THREE.Clock();
  let frames = 0, slowAcc = 0, first = true;

  rebuild();

  function frame() {
    requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    uTime.value = t;
    if (!camCurve) { renderer.render(scene, camera); return; }

    // Route position, damped
    const n = keys.length - 1;
    uS += (state.u - uS) * (1 - Math.exp(-dt * 3.0));
    if (Math.abs(state.u - uS) < 1e-4) uS = state.u;
    api.u = uS;
    const g = clamp(uS / n, 0, 1);
    camCurve.getPoint(g, tmpA);
    tgtCurve.getPoint(g, tmpB);

    // Launch: hyperspace jump from deep space to Earth
    let warpBoost = 0, fovKick = 0;
    if (!launched) {
      tmpA.copy(startCam).add(V(Math.sin(t * 0.1) * 6, Math.cos(t * 0.13) * 4, 0));
      tmpB.copy(keys[0].target);
    } else if (launchT < 1) {
      launchT = Math.min(1, launchT + dt / 2.8);
      const e = 1 - Math.pow(1 - launchT, 4);
      tmpA.lerpVectors(startCam, tmpA, e);
      warpBoost = Math.sin(Math.PI * Math.min(1, launchT * 1.3));
      fovKick = 34 * Math.sin(Math.PI * launchT) * (1 - launchT * 0.4);
    }

    // Parallax from the mouse
    mouse.x += (mouse.tx - mouse.x) * 0.04; mouse.y += (mouse.ty - mouse.y) * 0.04;
    camera.position.copy(tmpA);
    camera.lookAt(tmpB);
    camera.getWorldDirection(fwd);
    right.crossVectors(fwd, camera.up).normalize();
    up.crossVectors(right, fwd).normalize();
    const par = small ? 0 : 1.6;
    camPos.copy(tmpA).addScaledVector(right, mouse.x * par).addScaledVector(up, -mouse.y * par);
    look.copy(tmpB).addScaledVector(right, mouse.x * par * 0.4).addScaledVector(up, -mouse.y * par * 0.4);
    camera.position.copy(camPos);
    camera.lookAt(look);

    // Velocity → warp streaks
    if (first) { prevPos.copy(camPos); first = false; }
    vel.subVectors(camPos, prevPos).divideScalar(Math.max(dt, 1e-3));
    prevPos.copy(camPos);
    const speed = vel.length();
    api.speed += (speed - api.speed) * 0.15;
    const streak = Math.min(reduce ? 2 : 30, speed * 0.05 + warpBoost * 26);
    if (speed > 0.01 || warpBoost > 0) dust.uniforms.uStreak.value.copy(vel).normalize().multiplyScalar(streak + 0.12);
    else dust.uniforms.uStreak.value.copy(fwd).multiplyScalar(0.12);
    dust.uniforms.uCam.value.copy(camPos);

    // Camera framing (subject offset) and FOV
    const i0 = Math.floor(clamp(uS, 0, n - 1e-6)), f = uS - i0;
    const k0 = keys[i0], k1 = keys[Math.min(i0 + 1, n)];
    const ox = launched ? lerp(k0.off[0], k1.off[0], f) : keys[0].off[0];
    const oy = launched ? lerp(k0.off[1], k1.off[1], f) : keys[0].off[1];
    const fovTarget = baseFov + fovKick + Math.min(14, api.speed * 0.06);
    camera.fov += (fovTarget - camera.fov) * 0.12;
    const W = innerWidth, H = innerHeight;
    camera.setViewOffset(W, H, -ox * W, oy * H, W, H);
    camera.updateProjectionMatrix();

    sky.position.copy(camPos);

    // Bodies
    bodies.forEach(b => { b.spinner.rotation.y += dt * (b.spin || 0.02) * (reduce ? 0.3 : 1);
      if (b.clouds) { b.clouds.rotation.y += dt * 0.01; b.surf.material.uniforms.uCloudRot.value = b.clouds.rotation.y; } });
    net.update(dt, t);
    station.update(dt);
    belt.update(camPos.z);
    bh.update();
    if (skyIndex >= 0) constellation.update((uS - (skyIndex - 0.75)) / 0.7);

    // Shooting stars
    shoot.next -= dt;
    if (shoot.next <= 0 && shoot.t >= 1 && !reduce) {
      shoot.t = 0; shoot.next = 5 + Math.random() * 8;
      shoot.from.copy(fwd).applyAxisAngle(up, (Math.random() - 0.5) * 0.9).applyAxisAngle(right, Math.random() * 0.4).multiplyScalar(900);
      shoot.dir.copy(right).multiplyScalar(Math.random() < 0.5 ? -1 : 1).addScaledVector(up, -0.35 - Math.random() * 0.3).normalize();
    }
    if (shoot.t < 1) {
      shoot.t = Math.min(1, shoot.t + dt / 0.9);
      const head = tmpA.copy(shoot.from).addScaledVector(shoot.dir, shoot.t * 380);
      const tail = tmpB.copy(head).addScaledVector(shoot.dir, -90);
      const arr = shoot.line.geometry.attributes.position.array;
      head.toArray(arr, 0); tail.toArray(arr, 3);
      shoot.line.geometry.attributes.position.needsUpdate = true;
      shoot.line.material.opacity = Math.sin(Math.PI * shoot.t);
    } else shoot.line.material.opacity = 0;

    // Gravitational lensing near the black hole
    const dBH = camPos.distanceTo(bh.pos);
    const toBH = tmpA.copy(bh.pos).sub(camPos).normalize();
    let active = smooth(260, 90, dBH) * (toBH.dot(fwd) > 0.2 ? 1 : 0);
    if (active > 0.001) {
      const c = tmpA.copy(bh.pos).project(camera);
      const edge = tmpB.copy(bh.pos).addScaledVector(up, bh.R * 1.9).project(camera);
      lens.uniforms.uCenter.value.set(c.x * 0.5 + 0.5, c.y * 0.5 + 0.5);
      const aspect = W / H;
      lens.uniforms.uE.value = Math.hypot((edge.x - c.x) * 0.5 * aspect, (edge.y - c.y) * 0.5);
    }
    lens.uniforms.uActive.value = active;
    lens.enabled = active > 0.001;

    // HUD tag for the body in view
    const ni = Math.round(uS), near = keys[clamp(ni, 0, n)];
    const dwell = 1 - smooth(0.12, 0.35, Math.abs(uS - ni));
    api.tag.name = near.name; api.tag.sub = near.sub; api.tag.index = ni; api.tag.dwell = dwell;
    if (near.body && dwell > 0.01 && launched && launchT >= 1) {
      const p = tmpA.copy(near.body.group.position).addScaledVector(right, -near.body.r * 0.35).addScaledVector(up, near.body.r * 1.02).project(camera);
      api.tag.visible = p.z < 1;
      api.tag.x = (p.x * 0.5 + 0.5) * W; api.tag.y = (1 - (p.y * 0.5 + 0.5)) * H;
    } else api.tag.visible = false;

    // Hover scan
    if (mouse.moved && !touch) {
      mouse.moved = false;
      raycaster.setFromCamera({ x: mouse.nx, y: mouse.ny }, camera);
      const hit = raycaster.intersectObjects(pickables, false)[0];
      api.hover = hit ? hit.object.userData.body : null;
    }

    composer.render(dt);

    // Adaptive resolution
    if (launched && launchT >= 1 && frames < 240) {
      frames++; slowAcc += dt;
      if (frames % 60 === 0) {
        if (slowAcc / 60 > 0.026 && dpr > 1) {
          dpr = Math.max(1, dpr - 0.25); uPR.value = dpr;
          renderer.setPixelRatio(dpr); composer.setPixelRatio(dpr); resize();
        }
        slowAcc = 0;
      }
    }
  }
  requestAnimationFrame(frame);
  return api;
}
