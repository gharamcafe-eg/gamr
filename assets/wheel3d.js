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
    /* chicken is the pale one: lift its crop toward golden before the char goes on */
    if (k === 'chicken') {
      x.globalCompositeOperation = 'screen';
      x.fillStyle = 'rgba(255,206,140,0.30)';
      x.fillRect(0, 0, 256, 256);
      x.globalCompositeOperation = 'source-over';
    }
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
    g = new THREE.CylinderGeometry(0.26, 0.26, 1.9, 20, 14, false);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const rad = Math.hypot(x, z) || 1e-6;
      const t = Math.min(1, Math.abs(y) / 0.95);
      const taper = Math.sqrt(Math.max(0.05, 1 - Math.pow(t, 3.2)));
      const ridge = 1 + 0.15 * Math.sin(y * 21 + seed) + 0.05 * Math.sin(y * 43 - seed);
      const n = n3(x * 6, y * 6, z * 6, seed + 11) * 0.05;
      const k = (rad + n) / rad * ridge * taper;
      p.setXYZ(i, x * k, y, z * k);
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
    vertexColors: true, roughness: 0.55, metalness: 0.02, color: tint || 0xffffff,
    emissive: 0x240f05, emissiveIntensity: 0.55
  });
  const M = {
    plate: S({ color: 0xcfc3ad, roughness: 0.66, metalness: 0.03, bumpMap: plateTex(), bumpScale: 0.02 }),
    plateIn: S({ color: 0x1b1511, roughness: 0.55, metalness: 0.22 }),
    brass: S({ color: 0x8d6a34, roughness: 0.34, metalness: 0.92 }),
    glow: new THREE.MeshBasicMaterial({ map: glowTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.14 }),
    ao: new THREE.MeshBasicMaterial({ map: aoTexture(), transparent: true, opacity: 0.42, depthWrite: false }),
    meat: grill('mixed', 0xffe8cf),
    mixed: grill('mixed', 0xffe4c8),
    chicken: (function () { const m = grill('chicken', 0xfffaf0); m.emissive = new THREE.Color(0x4a2c12); m.emissiveIntensity = 1.0; return m; })(),
    kofta: grill('mixed', 0xf0c39c),
    lamb: grill('mixed', 0xffdcc0),
    stick: S({ color: 0x9a9084, roughness: 0.4, metalness: 0.6 }),
    bone: S({ color: 0xe6d8c0, roughness: 0.55 }),
    fat: S({ color: 0xf2e4cc, roughness: 0.4, metalness: 0.02 }),
    sauce: S({ color: 0x5c170e, roughness: 0.22, metalness: 0.04 }),
    sauceHi: S({ color: 0x8e2a16, roughness: 0.08, metalness: 0.1 }),
    saucePool: S({ color: 0x521208, roughness: 0.1, metalness: 0.06 }),
    cream: S({ color: 0xc3b294, roughness: 0.55, metalness: 0.0 }),
    cup: S({ color: 0xc8bca6, roughness: 0.6, metalness: 0.03 }),
    rice: S({ color: 0xd9c8a4, roughness: 0.7 }),
    herb: S({ color: 0x3d5527, roughness: 0.85 }),
    tomato: S({ color: 0x8f2614, roughness: 0.34 }),
    tomatoFace: S({ color: 0xb8462a, roughness: 0.45 }),
    onion: S({ color: 0x55213a, roughness: 0.5 }),
    onionIn: S({ color: 0x8a4a63, roughness: 0.45 }),
    lemonSkin: S({ color: 0xd8c25a, roughness: 0.5 }),
    lemonPulp: S({ color: 0xe9dc9a, roughness: 0.4 }),
    bread: S({ color: 0xcf9450, roughness: 0.75 })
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

function aoTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 10, 64, 64, 62);
  g.addColorStop(0, 'rgba(0,0,0,0.55)');
  g.addColorStop(0.62, 'rgba(0,0,0,0.3)');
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
  G.bread = new THREE.BoxGeometry(1, 1, 1, 3, 1, 3);
  SHADOW_QUAD = new THREE.PlaneGeometry(1, 1);
  G.ready = true;
  return G;
}

function platter(M) {
  const g = new THREE.Group();
  /* shallow ceramic bowl: lathed so it has a real inner wall, a rim with
     thickness and a well the food sits in */
  const pts = [
    [0.02, 0.000], [0.42, 0.004], [0.62, 0.012], [0.78, 0.030],
    [0.885, 0.070], [0.945, 0.092], [0.985, 0.096], [1.000, 0.070],
    [0.982, 0.040], [0.900, 0.008], [0.60, -0.014], [0.04, -0.020]
  ].map(function (q) { return new THREE.Vector2(q[0], q[1]); });
  const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 56), M.plate);
  g.add(body);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.986, 0.012, 6, 56), M.brass);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.086;
  g.add(rim);

  const ao = new THREE.Mesh(new THREE.PlaneGeometry(1.78, 1.78), M.ao);
  ao.rotation.x = -Math.PI / 2;
  ao.position.y = 0.026;
  g.add(ao);

  const glow = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 1.55), M.glow);
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.028;
  g.add(glow);

  const sh = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 2.5), M.shadow);
  sh.rotation.x = -Math.PI / 2;
  sh.position.y = -0.05;
  g.add(sh);
  return g;
}

function chunk(M, kind, seed, sx, sy, sz, rot) {
  const m = new THREE.Mesh(grilled(kind, seed), M[kind] || M.mixed);
  m.scale.set(sx, sy, sz);
  if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
  return m;
}

/* a skewer of grilled pieces, packed tight along the stick */
function skewer(M, o) {
  const g = new THREE.Group();
  const len = o.len || 1.78;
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
    const s = (o.scale || 0.185) + r() * 0.125;
    const kind = o.kind === 'mix' ? ['meat', 'kofta', 'chicken'][i % 3] : o.kind;
    const m = chunk(M, kind, Math.floor(r() * 900) + 11, s * 1.14, s * 0.86, s * 1.06,
      [r() * 0.9, r() * 3.1, r() * 0.9]);
    m.position.set(x + (r() - 0.5) * 0.03, 0.09 + (r() - 0.5) * 0.03, (r() - 0.5) * 0.08);
    g.add(m);
    const sh = new THREE.Mesh(SHADOW_QUAD, M.shadow);
    sh.rotation.x = -Math.PI / 2;
    sh.position.set(x, 0.004, m.position.z);
    sh.scale.setScalar(s * 2.6);
    g.add(sh);
  }
  g.rotation.y = o.rotY || 0;
  g.position.set(o.x || 0, 0.03, o.z || 0);
  g.scale.setScalar(o.scale2 || 1);
  return g;
}

/* a heap, not a scatter: pieces packed and overlapping, higher in the middle */
function heap(M, kind, count, seed, spread, lift) {
  const g = new THREE.Group();
  const r = rnd(seed || 5);
  const sp = spread || 0.62;
  const lf = lift || 0.12;
  const placed = [];
  for (let i = 0; i < count; i++) {
    let x = 0, z = 0, sz = 0.15, ok = false;
    for (let tries = 0; tries < 26 && !ok; tries++) {
      const a = r() * Math.PI * 2;
      const rad = Math.sqrt(r()) * sp;
      x = Math.cos(a) * rad;
      z = Math.sin(a) * rad * 0.95;
      sz = 0.13 + r() * 0.1;
      ok = true;
      for (let j = 0; j < placed.length; j++) {
        const q = placed[j];
        const dx = x - q.x, dz = z - q.z;
        const need = (sz + q.sz) * 0.8;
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

/* long ridged kofta finger lying on a stick */
function finger(M, seed, x, z, rot, s) {
  const m = chunk(M, 'kofta', seed, (s || 0.2) * 0.9, (s || 0.2) * 0.9, (s || 0.2) * 0.9, [0, 0, 0]);
  m.rotation.set(0, rot || 0, Math.PI / 2);
  m.position.set(x, 0.075, z);
  return m;
}

/* an irregular lamb piece, some with a fat cap and one with a bone */
function lambPiece(M, seed, r) {
  const g = new THREE.Group();
  const s = 0.16 + r() * 0.1;
  const m = chunk(M, 'lamb', seed, s * 1.2, s * 0.9, s * 1.05, [r() * 3, r() * 3, r() * 3]);
  g.add(m);
  if (r() > 0.55) {
    const fat = new THREE.Mesh(geo().sphere, M.fat);
    fat.scale.set(s * 0.62, s * 0.16, s * 0.5);
    fat.position.set((r() - 0.5) * s * 0.5, s * 0.44, (r() - 0.5) * s * 0.5);
    g.add(fat);
  }
  if (r() > 0.86) {
    const bone = new THREE.Mesh(geo().stick, M.bone);
    bone.scale.set(1.7, s * 2.6, 1.7);
    bone.rotation.z = 0.5 + r() * 0.5;
    bone.position.set(s * 0.7, s * 0.1, 0);
    g.add(bone);
  }
  return g;
}

function ramekin(M, mat, x, z, s) {
  const g = new THREE.Group();
  const pts = [
    [0.010, 0.000], [0.075, 0.003], [0.112, 0.020], [0.136, 0.072],
    [0.150, 0.080], [0.148, 0.058], [0.112, 0.014], [0.030, -0.004]
  ].map(function (q) { return new THREE.Vector2(q[0], q[1]); });
  const bowl = new THREE.Mesh(new THREE.LatheGeometry(pts, 24), M.cup);
  g.add(bowl);

  /* contents with form, not a flat disc */
  const dome = new THREE.Mesh(geo().sphere, mat);
  dome.scale.set(0.116, 0.046, 0.116);
  dome.position.y = 0.050;
  g.add(dome);
  if (mat === M.cream) {
    for (let i = 0; i < 3; i++) {
      const sw = new THREE.Mesh(new THREE.TorusGeometry(0.052 - i * 0.015, 0.007, 5, 16, Math.PI * 1.25), mat);
      sw.rotation.x = Math.PI / 2;
      sw.rotation.z = i * 1.9;
      sw.position.y = 0.058 + i * 0.007;
      g.add(sw);
    }
  } else {
    const hi = new THREE.Mesh(geo().sphere, M.sauceHi);
    hi.scale.set(0.05, 0.006, 0.028);
    hi.position.set(-0.03, 0.086, -0.02);
    g.add(hi);
  }
  g.position.set(x, 0.02, z);
  g.scale.setScalar(s || 1);
  return g;
}

function saucePool(M, x, z, s, rot) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(0.15, 28), M.saucePool);
  m.rotation.x = -Math.PI / 2;
  m.rotation.z = rot || 0;
  m.scale.set(1, 1.55, 1);
  m.position.set(x, 0.030, z);
  m.scale.multiplyScalar(s || 1);
  return m;
}

function tomatoHalf(M, x, z, rot, s) {
  const g = new THREE.Group();
  const skin = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), M.tomato);
  skin.scale.set(0.19, 0.055, 0.19);
  skin.position.y = 0.055;
  g.add(skin);
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.188, 24), M.tomatoFace);
  face.rotation.x = -Math.PI / 2;
  face.position.y = 0.056;
  g.add(face);
  g.position.set(x, 0.03, z);
  g.rotation.set(-0.42, rot || 0, 0);
  g.scale.setScalar(s || 1);
  return g;
}

function onionWedge(M, x, z, rot, s) {
  const g = new THREE.Group();
  const shell = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.052, 7, 16, Math.PI * 0.8), M.onion);
  shell.rotation.x = Math.PI / 2;
  shell.rotation.z = 0.4;
  g.add(shell);
  const inner = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.038, 6, 14, Math.PI * 0.75), M.onionIn);
  inner.rotation.x = Math.PI / 2;
  inner.rotation.z = 0.5;
  inner.position.y = 0.02;
  g.add(inner);
  g.position.set(x, 0.03, z);
  g.rotation.y = rot || 0;
  g.scale.setScalar(s || 1);
  return g;
}

function bread(M, x, z, rot, s) {
  const g = new THREE.Group();
  const m = new THREE.Mesh(geo().bread, M.bread);
  m.scale.set(0.24, 0.035, 0.17);
  m.rotation.set(0.1, rot || 0, -0.08);
  g.add(m);
  const m2 = new THREE.Mesh(geo().bread, M.bread);
  m2.scale.set(0.2, 0.03, 0.14);
  m2.position.set(0.12, 0.03, 0.05);
  m2.rotation.set(0.05, (rot || 0) + 0.5, 0.1);
  g.add(m2);
  g.position.set(x, 0.03, z);
  g.scale.setScalar(s || 1);
  return g;
}

function grains(M, count, rMin, rMax, seed) {
  const g = new THREE.Group();
  const r = rnd(seed || 3);
  for (let i = 0; i < count; i++) {
    const a = r() * Math.PI * 2;
    const rad = rMin + r() * (rMax - rMin);
    const m = new THREE.Mesh(geo().grain, M.rice);
    m.position.set(Math.cos(a) * rad, 0.03, Math.sin(a) * rad);
    m.scale.set(0.022, 0.012, 0.014);
    m.rotation.set(r(), r() * 3, r());
    g.add(m);
  }
  return g;
}

function lemon(M, x, z, rot, s) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), M.cream);
  body.scale.set(0.15, 0.1, 0.15);
  body.position.y = 0.03;
  g.add(body);
  const rind = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.014, 5, 20), M.lemonSkin);
  rind.rotation.x = Math.PI / 2;
  rind.position.y = 0.06;
  g.add(rind);
  const pulp = new THREE.Mesh(new THREE.CylinderGeometry(0.132, 0.132, 0.006, 18, 1), M.lemonPulp);
  pulp.position.y = 0.062;
  g.add(pulp);
  g.position.set(x, 0.02, z);
  g.rotation.y = rot || 0;
  g.scale.setScalar(s || 1);
  return g;
}

function herbs(M, n, seed) {
  const g = new THREE.Group();
  const r = rnd(seed || 3);
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(geo().grain, M.herb);
    const a = r() * Math.PI * 2, rad = r() * 0.72;
    m.position.set(Math.cos(a) * rad, 0.03 + r() * 0.02, Math.sin(a) * rad);
    m.scale.set(0.045, 0.006, 0.02);
    m.rotation.set(r(), r() * 3, r());
    g.add(m);
  }
  return g;
}

/* ---------- the four plates ---------- */
function dishMixed(M) {
  const g = platter(M);
  const r = rnd(77);
  g.add(skewer(M, { z: -0.56, kind: 'chicken', n: 5, rotY: 0.05, seed: 9, len: 1.58 }));
  g.add(skewer(M, { z: -0.12, kind: 'meat', n: 5, rotY: -0.02, seed: 4, len: 1.7 }));
  g.add(skewer(M, { z: 0.30, kind: 'meat', n: 5, rotY: 0.03, seed: 24, len: 1.66 }));
  g.add(skewer(M, { z: 0.66, kind: 'kofta', n: 3, rotY: -0.04, seed: 33, len: 1.3, scale: 0.2 }));
  for (let i = 0; i < 4; i++) {
    const lp = lambPiece(M, 300 + i * 7, r);
    lp.position.set(-0.34 + i * 0.24, 0.05, -0.16 + (r() - 0.5) * 0.22);
    g.add(lp);
  }
  g.add(finger(M, 411, 0.34, 0.14, 0.4, 0.19));
  g.add(finger(M, 412, 0.52, -0.05, -0.3, 0.17));
  g.add(tomatoHalf(M, -0.66, 0.22, 0.6, 0.95));
  g.add(onionWedge(M, 0.66, 0.10, -0.5, 0.95));
  g.add(bread(M, -0.62, -0.28, 0.3, 0.9));
  g.add(saucePool(M, 0.52, -0.34, 0.8, 0.3));
  g.add(ramekin(M, M.cream, -0.30, 0.62, 0.78));
  g.add(herbs(M, 20, 11));
  g.add(grains(M, 10, 0.82, 0.94, 7));
  return g;
}

function dishKebab(M) {
  const g = platter(M);
  const r = rnd(91);
  g.add(skewer(M, { z: -0.44, kind: 'meat', n: 5, rotY: 0.05, seed: 22, len: 1.62 }));
  g.add(skewer(M, { z: 0.02, kind: 'meat', n: 5, rotY: -0.02, seed: 23, len: 1.7 }));
  g.add(skewer(M, { z: 0.44, kind: 'meat', n: 4, rotY: 0.03, seed: 24, len: 1.5 }));
  for (let i = 0; i < 5; i++) {
    const lp = lambPiece(M, 500 + i * 9, r);
    lp.position.set(-0.4 + i * 0.2, 0.05, 0.2 + (r() - 0.5) * 0.2);
    g.add(lp);
  }
  g.add(tomatoHalf(M, -0.52, 0.54, 0.4, 0.95));
  g.add(onionWedge(M, 0.5, 0.5, -0.4, 0.9));
  g.add(ramekin(M, M.sauce, 0.5, -0.42, 0.85));
  g.add(saucePool(M, -0.34, -0.5, 0.8, 0.9));
  g.add(herbs(M, 16, 17));
  return g;
}

function dishKofta(M) {
  const g = platter(M);
  const r = rnd(63);
  for (let i = 0; i < 3; i++) {
    g.add(finger(M, 610 + i * 13, -0.5 + i * 0.5, 0.24 + (r() - 0.5) * 0.1, 0.2 - i * 0.15, 0.2));
  }
  for (let i = 0; i < 3; i++) {
    g.add(finger(M, 650 + i * 11, -0.44 + i * 0.46, -0.3 + (r() - 0.5) * 0.1, -0.15 + i * 0.12, 0.19));
  }
  g.add(skewer(M, { z: 0.02, kind: 'chicken', n: 4, rotY: 0.04, seed: 43, len: 1.3, scale: 0.19 }));
  g.add(tomatoHalf(M, 0.5, 0.5, 0.9, 0.9));
  g.add(bread(M, -0.52, 0.52, -0.2, 0.85));
  g.add(ramekin(M, M.sauce, 0.46, -0.5, 0.85));
  g.add(saucePool(M, 0.06, 0.56, 0.7, 0.2));
  g.add(herbs(M, 22, 23));
  return g;
}

function dishChicken(M) {
  const g = platter(M);
  const r = rnd(84);
  g.add(skewer(M, { z: -0.44, kind: 'chicken', n: 5, rotY: 0.05, seed: 42, len: 1.62 }));
  g.add(skewer(M, { z: 0.02, kind: 'chicken', n: 5, rotY: -0.02, seed: 43, len: 1.7 }));
  g.add(skewer(M, { z: 0.44, kind: 'chicken', n: 4, rotY: 0.03, seed: 44, len: 1.5 }));
  g.add(finger(M, 710, 0.42, -0.14, 0.3, 0.19));
  g.add(finger(M, 711, 0.56, 0.06, -0.2, 0.17));
  g.add(tomatoHalf(M, -0.5, 0.52, 0.3, 0.9));
  g.add(onionWedge(M, 0.5, 0.52, -0.6, 0.9));
  g.add(lemon(M, -0.54, -0.44, 0.4, 0.95));
  g.add(ramekin(M, M.cream, 0.46, -0.46, 0.82));
  g.add(herbs(M, 18, 31));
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
  renderer.toneMappingExposure = 1.34;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 10, 20000);
  camera.position.set(0, 0, 1000);

  const key = new THREE.DirectionalLight(0xffd8b0, 4.3);
  key.position.set(-1.15, 1.15, 0.85);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xbcd2ff, 2.5);
  rim.position.set(0.9, 0.5, -1.0);
  scene.add(rim);
  const bounce = new THREE.DirectionalLight(0xff8a3d, 0.7);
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
      if (it.y - halfH < 26) {
        const fit = Math.max(0.55, (it.y - 26) / halfH);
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
