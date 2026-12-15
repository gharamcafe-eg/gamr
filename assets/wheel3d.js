/* جمر — the dishes as real objects.
   One WebGL context draws all four dishes at the positions the wheel already computes.
   The DOM plates stay as hit targets; the caption, disc, pill and hint stay DOM. */
import * as THREE from './vendor/three.module.min.js';

const band = document.getElementById('wheel');

function start() {
  let gl = null;
  try {
    const probe = document.createElement('canvas');
    gl = probe.getContext('webgl2') || probe.getContext('webgl');
  } catch (e) { gl = null; }
  if (!gl) return;                       // no WebGL: the photographs stay
  try { boot(); } catch (e) {
    band.classList.remove('has-3d');
    const c = band.querySelector('.wheel__gl');
    if (c) c.remove();
    console.warn('wheel3d disabled:', e && e.message);
  }
}

/* ---------- seeded noise ---------- */
function rnd(seed) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}
function n3(x, y, z, s) {
  return Math.sin(x * 3.7 + s) * Math.cos(y * 3.1 + s * 1.7) * Math.sin(z * 4.3 + s * 0.6)
       + 0.5 * Math.sin(x * 9.1 + y * 7.7 + z * 8.3 + s);
}

/* ---------- photographic surface, procedural form ---------- */
const TEX = {};
function tex(k) {
  if (TEX[k]) return TEX[k];
  const t = new THREE.Texture();
  TEX[k] = t;
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  const img = new Image();
  img.onload = () => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const x = c.getContext('2d');
    x.drawImage(img, 0, 0, 256, 256);
    /* char bands: soft dark stripes, so every face carries grill marking */
    const r = rnd(k.length * 71 + 3);
    x.save();
    x.translate(128, 128);
    x.rotate(-0.42);
    x.translate(-128, -128);
    for (let i = -280; i < 520; i += 26 + r() * 22) {
      const w = 16 + r() * 16;
      const g = x.createLinearGradient(0, i, 0, i + w);
      g.addColorStop(0, 'rgba(26,11,5,0)');
      g.addColorStop(0.45, 'rgba(26,11,5,0.26)');
      g.addColorStop(0.62, 'rgba(46,22,10,0.2)');
      g.addColorStop(1, 'rgba(26,11,5,0)');
      x.fillStyle = g;
      x.fillRect(-320, i, 1024, w);
    }
    x.restore();
    t.image = c;
    t.needsUpdate = true;
  };
  img.src = 'assets/tex/' + k + '.jpg';
  return t;
}

function roundedBox(r, seg) {
  const g = new THREE.BoxGeometry(1, 1, 1, seg, seg, seg);
  const p = g.attributes.position;
  const inner = 0.5 - r;
  const v = new THREE.Vector3(), c = new THREE.Vector3(), d = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    c.set(
      THREE.MathUtils.clamp(v.x, -inner, inner),
      THREE.MathUtils.clamp(v.y, -inner, inner),
      THREE.MathUtils.clamp(v.z, -inner, inner)
    );
    d.copy(v).sub(c);
    if (d.lengthSq() > 1e-9) d.setLength(r);
    v.copy(c).add(d);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

/* one chunk: rounded, slightly irregular, with a soft char gradient baked as grey */
const CACHE = {};
function grilled(kind, seed) {
  const key = kind + ':' + seed;
  if (CACHE[key]) return CACHE[key];

  let g;
  if (kind === 'kofta') {
    g = new THREE.CapsuleGeometry(0.4, 1.4, 5, 14);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const ridge = 1 + 0.12 * Math.sin(y * 9.5 + seed);
      p.setXYZ(i, x * ridge, y, z * ridge);
    }
    g.computeVertexNormals();
  } else {
    g = roundedBox(0.34, 8);
    const p = g.attributes.position;
    const r = rnd(seed * 977 + 13);
    const amp = 0.022 + r() * 0.022;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const n = n3(x * 3.1, y * 3.1, z * 3.1, seed);
      p.setXYZ(i, x + n * amp, y + n * amp * 0.7, z + n * amp);
    }
    g.computeVertexNormals();
  }

  /* greyscale multiplier: lit on top, charred underneath and in the creases */
  const p = g.attributes.position;
  const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const up = THREE.MathUtils.clamp((y + 0.5) / 1.0, 0, 1);
    const n = n3(x * 5.1, y * 5.1, z * 5.1, seed + 5) * 0.5 + 0.5;
    let v = 0.78 + 0.5 * Math.pow(up, 1.1) - 0.3 * (1 - n);
    v = THREE.MathUtils.clamp(v, 0.42, 1.2);
    col[i * 3] = v; col[i * 3 + 1] = v * 0.97; col[i * 3 + 2] = v * 0.94;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));

  /* shift the uvs so no two chunks wear the same patch of meat */
  const uv = g.attributes.uv;
  const r2 = rnd(seed * 131 + 7);
  const ou = r2(), ov = r2(), rot = r2() * Math.PI * 2, sc = 0.45 + r2() * 1.5;
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i) - 0.5, w = uv.getY(i) - 0.5;
    uv.setXY(i, (u * Math.cos(rot) - w * Math.sin(rot)) * sc + 0.5 + ou, (u * Math.sin(rot) + w * Math.cos(rot)) * sc + 0.5 + ov);
  }
  CACHE[key] = g;
  return g;
}

function materials() {
  const S = (o) => new THREE.MeshStandardMaterial(o);
  const grill = (t, tint) => S({
    map: tex(t), bumpMap: tex(t), bumpScale: 0.012,
    vertexColors: true, roughness: 0.78, metalness: 0.0, color: tint || 0xffffff,
    emissive: 0x1d0c04, emissiveIntensity: 0.55
  });
  const M = {
    plate: S({ color: 0x120e0b, roughness: 0.5, metalness: 0.3, bumpMap: plateTex(), bumpScale: 0.015 }),
    plateIn: S({ color: 0x191411, roughness: 0.58, metalness: 0.24 }),
    brass: S({ color: 0xb58f4c, roughness: 0.3, metalness: 0.95 }),
    glow: new THREE.MeshBasicMaterial({ map: glowTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.5 }),
    meat: grill('mixed', 0xffe8cf),
    mixed: grill('mixed', 0xffe4c8),
    chicken: grill('chicken', 0xfff0dc),
    kofta: grill('mixed', 0xf5cfae),
    stick: S({ color: 0x9a9084, roughness: 0.4, metalness: 0.6 }),
    sauce: S({ color: 0x5c170e, roughness: 0.28, metalness: 0.04 }),
    cream: S({ color: 0xcdbb9a, roughness: 0.62, metalness: 0.0 }),
    cup: S({ color: 0x2b2420, roughness: 0.42, metalness: 0.15 }),
    rice: S({ color: 0xd9c8a4, roughness: 0.7 }),
    herb: S({ color: 0x3d5527, roughness: 0.85 }),
    tomato: S({ color: 0x9c2a17, roughness: 0.3 }),
    bread: S({ color: 0xc98a45, roughness: 0.7 })
  };
  M.shadow = new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, opacity: 0.85, depthWrite: false });
  return M;
}

function plateTex() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#808080';
  x.fillRect(0, 0, 128, 128);
  const r = rnd(99);
  for (let i = 0; i < 2600; i++) {
    const v = 110 + Math.floor(r() * 70);
    x.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')';
    x.fillRect(r() * 128, r() * 128, 1 + r() * 2, 1 + r() * 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 3);
  return t;
}

function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 6, 64, 64, 62);
  g.addColorStop(0, 'rgba(120,52,16,0.85)');
  g.addColorStop(0.55, 'rgba(74,30,10,0.35)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

function shadowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, 'rgba(0,0,0,0.9)');
  g.addColorStop(0.5, 'rgba(0,0,0,0.5)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* ---------- shared primitives ---------- */
const G = {};
let SHADOW_QUAD = null;
function geo() {
  if (G.ready) return G;
  G.stick = new THREE.CylinderGeometry(0.011, 0.011, 1, 6, 1);
  G.grain = new THREE.SphereGeometry(1, 5, 4);
  G.cyl = new THREE.CylinderGeometry(1, 1, 1, 18, 1);
  G.sphere = new THREE.SphereGeometry(1, 14, 10);
  SHADOW_QUAD = new THREE.PlaneGeometry(1, 1);
  G.ready = true;
  return G;
}

function platter(M) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1, 0.94, 0.032, 44, 1), M.plate);
  base.position.y = -0.016;
  g.add(base);

  const well = new THREE.Mesh(new THREE.CylinderGeometry(0.87, 0.87, 0.008, 40, 1), M.plateIn);
  well.position.y = 0.002;
  g.add(well);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.978, 0.009, 5, 48), M.brass);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.004;
  g.add(rim);

  const glow = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.9), M.glow);
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.005;
  g.add(glow);

  const sh = new THREE.Mesh(new THREE.PlaneGeometry(2.45, 2.45), M.shadow);
  sh.rotation.x = -Math.PI / 2;
  sh.position.y = -0.06;
  g.add(sh);
  return g;
}

function chunk(M, kind, seed, sx, sy, sz, rot) {
  const m = new THREE.Mesh(grilled(kind, seed), M[kind] || M.mixed);
  m.scale.set(sx, sy, sz);
  if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
  return m;
}

/* a skewer of grilled pieces lying across the plate */
function skewer(M, o) {
  const g = new THREE.Group();
  const len = o.len || 1.94;
  const stick = new THREE.Mesh(geo().stick, M.stick);
  stick.scale.y = len;
  stick.rotation.z = Math.PI / 2;
  stick.position.y = 0.018;
  g.add(stick);

  const n = o.n || 5;
  const r = rnd((o.seed || 3) * 31 + 7);
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 : i / (n - 1);
    const x = -len / 2 + 0.26 + t * (len - 0.52);
    const s = 0.215 + r() * 0.075;
    const kind = o.kind === 'mix' ? ['meat', 'kofta', 'chicken'][i % 3] : o.kind;
    const m = chunk(M, kind, Math.floor(r() * 900) + 11, s * 1.12, s * 0.92, s * 1.06,
      [r() * 0.9, r() * 3.1, r() * 0.9]);
    m.position.set(x, 0.1 + (r() - 0.5) * 0.015, (r() - 0.5) * 0.05);
    g.add(m);
    const sh = new THREE.Mesh(SHADOW_QUAD, M.shadow);
    sh.rotation.x = -Math.PI / 2;
    sh.position.set(x, 0.004, m.position.z);
    sh.scale.setScalar(s * 2.6);
    g.add(sh);
  }
  g.rotation.y = o.rotY || 0;
  g.position.set(o.x || 0, 0.02, o.z || 0);
  g.scale.setScalar(o.scale || 1);
  return g;
}


/* a heap, not a scatter: pieces packed and overlapping, higher in the middle */
function heap(M, kind, count, seed, spread, lift) {
  const g = new THREE.Group();
  const r = rnd(seed || 5);
  const sp = spread || 0.78;
  const lf = lift || 0.16;
  const placed = [];
  for (let i = 0; i < count; i++) {
    let x = 0, z = 0, sz = 0.15, ok = false;
    for (let tries = 0; tries < 26 && !ok; tries++) {
      const a = r() * Math.PI * 2;
      const rad = Math.sqrt(r()) * sp;
      x = Math.cos(a) * rad;
      z = Math.sin(a) * rad * 0.95;
      sz = 0.135 + r() * 0.115;
      ok = true;
      for (let j = 0; j < placed.length; j++) {
        const q = placed[j];
        const dx = x - q.x, dz = z - q.z;
        const need = (sz + q.sz) * 0.82;
        if (dx * dx + dz * dz < need * need) { ok = false; break; }
      }
      if (tries > 20) ok = true;
    }
    placed.push({ x: x, z: z, sz: sz });
    const y = 0.055 + (1 - Math.min(1, Math.hypot(x, z) / sp)) * lf * (0.55 + r() * 0.8);
    const k = kind === 'mix' ? ['meat', 'kofta', 'chicken'][i % 3] : kind;
    const m = chunk(M, k, Math.floor(r() * 900) + 11, sz * 1.18, sz * 0.86, sz * 1.06,
      [r() * 3, r() * 3, r() * 3]);
    m.position.set(x, y, z);
    g.add(m);
    const sh = new THREE.Mesh(SHADOW_QUAD, M.shadow);
    sh.rotation.x = -Math.PI / 2;
    sh.position.set(x, 0.003, z);
    sh.scale.setScalar(sz * 3.1);
    g.add(sh);
  }
  return g;
}

function ramekin(M, mat, x, z, s) {
  const g = new THREE.Group();
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.115, 0.085, 20, 1, true), M.cup);
  cup.position.y = 0.05;
  g.add(cup);
  const fill = new THREE.Mesh(new THREE.CylinderGeometry(0.126, 0.126, 0.012, 20, 1), mat);
  fill.position.y = 0.076;
  g.add(fill);
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.01, 16, 1), M.cup);
  foot.position.y = 0.005;
  g.add(foot);
  g.position.set(x, 0.02, z);
  g.scale.setScalar(s || 1);
  return g;
}

function grains(M, count, rMin, rMax, seed) {
  const g = new THREE.InstancedMesh(geo().grain, M.rice, count);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const v = new THREE.Vector3(), s = new THREE.Vector3();
  const r = rnd(seed || 1);
  for (let i = 0; i < count; i++) {
    const a = r() * Math.PI * 2, rad = rMin + r() * (rMax - rMin);
    v.set(Math.cos(a) * rad, 0.022 + r() * 0.02, Math.sin(a) * rad);
    e.set(r() * 3, r() * 3, r() * 3);
    q.setFromEuler(e);
    s.set(0.026, 0.013, 0.014);
    m.compose(v, q, s);
    g.setMatrixAt(i, m);
  }
  g.instanceMatrix.needsUpdate = true;
  return g;
}

function herbs(M, n, seed) {
  const g = new THREE.Group();
  const r = rnd(seed || 3);
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(geo().grain, M.herb);
    const a = r() * Math.PI * 2, rad = r() * 0.72;
    m.position.set(Math.cos(a) * rad, 0.03 + r() * 0.02, Math.sin(a) * rad);
    m.scale.set(0.04, 0.006, 0.018);
    m.rotation.set(r(), r() * 3, r());
    g.add(m);
  }
  return g;
}

function lemon(M, x, z, rot, s) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), M.tomato);
  body.material = M.cream;
  body.scale.set(0.15, 0.1, 0.15);
  body.position.y = 0.03;
  g.add(body);
  const rind = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.014, 5, 20), M.cream);
  rind.rotation.x = Math.PI / 2;
  rind.position.y = 0.06;
  g.add(rind);
  const pulp = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.006, 18, 1), M.sauce);
  pulp.material = M.cream;
  pulp.position.y = 0.062;
  g.add(pulp);
  g.position.set(x, 0.02, z);
  g.rotation.y = rot || 0;
  g.scale.setScalar(s || 1);
  return g;
}

/* ---------- the four dishes ---------- */
function dishMixed(M) {
  const g = platter(M);
  g.add(skewer(M, { z: -0.44, kind: 'mix', n: 5, rotY: 0.05, seed: 2, len: 1.78 }));
  g.add(skewer(M, { z: 0.02, kind: 'meat', n: 5, rotY: -0.02, seed: 4, len: 1.8 }));
  g.add(skewer(M, { z: 0.44, kind: 'chicken', n: 5, rotY: 0.03, seed: 9, len: 1.78 }));
  g.add(ramekin(M, M.sauce, 0.66, 0.66, 0.95));
  g.add(ramekin(M, M.cream, -0.66, 0.68, 0.85));
  g.add(lemon(M, -0.68, -0.62, 0.5, 0.95));
  g.add(grains(M, 18, 0.86, 0.97, 7));
  g.add(herbs(M, 18, 11));
  return g;
}

function dishKebab(M) {
  const g = platter(M);
  g.add(skewer(M, { z: -0.44, kind: 'meat', n: 5, rotY: 0.05, seed: 22, len: 1.78 }));
  g.add(skewer(M, { z: 0.02, kind: 'meat', n: 5, rotY: -0.02, seed: 23, len: 1.8 }));
  g.add(skewer(M, { z: 0.44, kind: 'meat', n: 5, rotY: 0.03, seed: 24, len: 1.78 }));
  g.add(ramekin(M, M.sauce, 0.64, 0.0, 1.0));
  g.add(lemon(M, -0.68, 0.02, 0.2, 0.95));
  g.add(grains(M, 10, 0.87, 0.97, 13));
  g.add(herbs(M, 14, 17));
  return g;
}

function dishKofta(M) {
  const g = platter(M);
  g.add(skewer(M, { z: -0.44, kind: 'kofta', n: 3, rotY: 0.04, seed: 32, len: 1.78 }));
  g.add(skewer(M, { z: 0.02, kind: 'kofta', n: 3, rotY: -0.02, seed: 33, len: 1.8 }));
  g.add(skewer(M, { z: 0.44, kind: 'kofta', n: 3, rotY: 0.03, seed: 34, len: 1.78 }));
  g.add(ramekin(M, M.sauce, -0.64, 0.66, 0.9));
  const tom = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), M.tomato);
  tom.scale.set(0.12, 0.1, 0.12);
  tom.position.set(0.64, 0.05, -0.62);
  g.add(tom);
  g.add(grains(M, 8, 0.87, 0.97, 19));
  g.add(herbs(M, 22, 23));
  return g;
}

function dishChicken(M) {
  const g = platter(M);
  g.add(skewer(M, { z: -0.44, kind: 'chicken', n: 5, rotY: 0.05, seed: 42, len: 1.78 }));
  g.add(skewer(M, { z: 0.02, kind: 'chicken', n: 5, rotY: -0.02, seed: 43, len: 1.8 }));
  g.add(skewer(M, { z: 0.44, kind: 'chicken', n: 5, rotY: 0.03, seed: 44, len: 1.78 }));
  g.add(ramekin(M, M.cream, 0.64, 0.0, 0.9));
  g.add(lemon(M, -0.66, -0.04, 0.4, 0.95));
  g.add(grains(M, 8, 0.87, 0.97, 29));
  g.add(herbs(M, 16, 31));
  return g;
}

/* ---------- render ---------- */
function boot() {
  const canvas = document.createElement('canvas');
  canvas.className = 'wheel__gl';
  canvas.setAttribute('aria-hidden', 'true');
  band.appendChild(canvas);

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: dpr <= 1.5, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(dpr);
  renderer.setClearAlpha(0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.26;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 10, 20000);
  camera.position.set(0, 0, 1000);

  const key = new THREE.DirectionalLight(0xffd2a0, 3.5);
  key.position.set(-0.9, 1.05, 0.9);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x9fc0ff, 1.9);
  rim.position.set(0.85, 0.3, -1.0);
  scene.add(rim);
  const bounce = new THREE.DirectionalLight(0xff8a3d, 0.55);
  bounce.position.set(0.15, -1.0, 0.35);
  scene.add(bounce);
  scene.add(new THREE.HemisphereLight(0x7a6040, 0x080605, 1.25));

  const M = materials();
  geo();                                     // shared primitives + the shadow quad
  const makers = { mixed: dishMixed, kebab: dishKebab, kofta: dishKofta, chicken: dishChicken };
  const holders = {};
  for (const k in makers) {
    const tilt = new THREE.Group();
    tilt.rotation.x = 0.8;                    // the plate's face tips toward the camera
    const spin = new THREE.Group();
    spin.add(makers[k](M));
    tilt.add(spin);
    const outer = new THREE.Group();
    outer.add(tilt);
    outer.visible = false;
    scene.add(outer);
    holders[k] = { outer, spin, yaw: Math.random() * Math.PI * 2, claim: null, best: -1 };
  }

  band.classList.add('has-3d');

  let W = 0, H = 0;
  function resize() {
    const r = band.getBoundingClientRect();
    W = Math.max(1, Math.round(r.width));
    H = Math.max(1, Math.round(r.height));
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    camera.position.z = (H / 2) / Math.tan((camera.fov / 2) * Math.PI / 180);
  }
  resize();
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(band);
  window.addEventListener('resize', resize);

  let onScreen = true;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((es) => { onScreen = es[0].isIntersecting; }, { rootMargin: '120px' }).observe(band);
  }

  let frames = 0, fpsAt = performance.now(), last = performance.now();
  const TWO_PI = Math.PI * 2;

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    frames++;
    if (now - fpsAt > 1000) { window.__fps = Math.round(frames * 1000 / (now - fpsAt)); frames = 0; fpsAt = now; }
    if (!onScreen || document.hidden) return;

    const st = band.__state;
    if (!st || !st.items) return;

    /* the arc repeats the four dishes, so each object is claimed by whichever copy is
       most visible this frame; the copies you cannot see leave it hidden */
    for (const k in holders) { holders[k].claim = null; holders[k].best = -1; }
    for (let i = 0; i < st.items.length; i++) {
      const it = st.items[i];
      const h = holders[it.key];
      if (!h || it.op <= 0.12) continue;
      if (it.op > h.best) { h.best = it.op; h.claim = i; }
    }
    for (const k in holders) {
      const h = holders[k];
      const i = h.claim;
      if (i === null || i === undefined) { h.outer.visible = false; continue; }
      const it = st.items[i];
      h.outer.visible = true;
      /* the tipped plate is a tall ellipse: if it would clip the top of the band,
         shrink it to fit rather than pushing it down over the caption */
      let R = (st.plateW * it.s * 1.02) / 2 * (i === st.apex ? 1 : 0.88);
      let halfH = R * Math.sin(0.8) + R * 0.10;
      if (it.y - halfH < 10) {
        const fit = Math.max(0.62, (it.y - 10) / halfH);
        R *= fit;
        halfH *= fit;
      }
      h.outer.position.set(
        it.x - W / 2,
        (H / 2 - it.y) + Math.sin(now / 560 + i) * 3.2,
        -Math.min(Math.abs(it.deg) / (st.step || 45), 2) * 46
      );
      h.outer.rotation.z = -it.deg * 0.62 * Math.PI / 180;
      h.outer.scale.setScalar(R);

      if (i === st.apex && Math.abs(it.deg) < 1) {
        const target = Math.round(h.yaw / TWO_PI) * TWO_PI;
        const diff = target - h.yaw;
        if (Math.abs(diff) > 0.02) h.yaw += diff * Math.min(1, dt * 4.2);
        else h.yaw += dt * 0.05;               // presented, still breathing
      } else {
        h.yaw += dt * 0.16;
      }
      h.spin.rotation.y = h.yaw;
    }
    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);

  window.__gl = { ready: true, dpr, tris: () => renderer.info.render.triangles, calls: () => renderer.info.render.calls };
}

/* everything above is defined by now, so the boot can touch it */
if (band) start();
