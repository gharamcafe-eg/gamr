/* جمر — the order stage: one brass ring, the dish inside it, embers.
   Three.js is fetched only when the stage is near the viewport, and the whole
   thing falls back to a still photograph with tap-to-change on any device
   that cannot afford it. */

(function () {
  'use strict';

  var DISHES = [
    { tex: 'img/tex/kebab.jpg',  kicker: 'من الفحم',   name: 'كباب لحم',        price: '٣٢٠' },
    { tex: 'img/tex/ribs.jpg',   kicker: 'من الفحم',   name: 'ريش ضاني',        price: '٤٢٠' },
    { tex: 'img/tex/mixed.jpg',  kicker: 'من الفحم',   name: 'مشويات مشكل',     price: '٦٥٠' },
    { tex: 'img/tex/bamya.jpg',  kicker: 'من الطواجن', name: 'طاجن بامية باللحمة', price: '٢٦٠' }
  ];

  var stage = document.getElementById('stage');
  if (!stage) return;
  var canvas = document.getElementById('gl');
  var fb = document.getElementById('fbImg');
  var elKicker = document.getElementById('stKicker');
  var elName = document.getElementById('stName');
  var elPrice = document.getElementById('stPrice');
  var reduce = matchMedia('(prefers-reduced-motion: reduce)');

  var i = 0;
  function paintText(n) {
    var d = DISHES[n];
    elKicker.textContent = d.kicker;
    elName.textContent = d.name;
    elPrice.textContent = d.price;
  }
  paintText(0);

  /* ---------- fallback: a still dish, tap to change ---------- */
  var live = false;
  function fallback() {
    canvas.style.display = 'none';
    fb.style.display = 'block';
    fb.src = DISHES[i].tex;
    stage.addEventListener('click', function () {
      i = (i + 1) % DISHES.length;
      paintText(i);
      fb.src = DISHES[i].tex;
    });
  }
  fb.style.display = 'none';

  if (reduce.matches) { fallback(); return; }

  /* ---------- three.js, loaded late ---------- */
  function load(src) {
    return new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = src; s.onload = res; s.onerror = rej;
      document.head.appendChild(s);
    });
  }

  var started = false;
  function boot() {
    if (started) return;
    started = true;
    load('assets/three.min.js').then(init).catch(fallback);
  }

  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { boot(); io.disconnect(); } });
    }, { rootMargin: '500px' });
    io.observe(stage);
  } else { boot(); }

  function init() {
    var THREE = window.THREE;
    if (!THREE) { fallback(); return; }

    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
    } catch (e) { fallback(); return; }

    var dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    renderer.setPixelRatio(dpr);
    var scene = new THREE.Scene();
    var cam = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
    cam.position.set(0, 0, 6.4);

    scene.add(new THREE.AmbientLight(0xffffff, 0.55));
    var key = new THREE.PointLight(0xffe3c0, 26, 24); key.position.set(2.6, 3.2, 4.2); scene.add(key);
    var emberLight = new THREE.PointLight(0xff6a1a, 16, 16); emberLight.position.set(-2.4, -2.6, 2.2); scene.add(emberLight);

    var group = new THREE.Group();
    scene.add(group);

    /* the brass ring */
    var ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.62, 0.038, 20, 128),
      new THREE.MeshStandardMaterial({ color: 0xC9A46A, metalness: 0.95, roughness: 0.28, emissive: 0x2a1605 })
    );
    group.add(ring);

    var ring2 = new THREE.Mesh(
      new THREE.TorusGeometry(1.78, 0.006, 8, 128),
      new THREE.MeshBasicMaterial({ color: 0xC9A46A, transparent: true, opacity: 0.35 })
    );
    group.add(ring2);

    /* the dish inside it */
    var loader = new THREE.TextureLoader();
    var disc = new THREE.Mesh(
      new THREE.CircleGeometry(1.5, 72),
      new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })
    );
    group.add(disc);

    var texCache = {}, preloaded = false;
    function setTexture(n) {
      if (texCache[n]) {
        disc.material.map = texCache[n]; disc.material.needsUpdate = true; return;
      }
      loader.load(DISHES[n].tex, function (t) {
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
        texCache[n] = t;
        if (n === i) { disc.material.map = t; disc.material.needsUpdate = true; }
        /* once the first dish is in, fetch the rest quietly so a tap never shows an empty plate */
        if (!preloaded) {
          preloaded = true;
          DISHES.forEach(function (d, k) {
            if (k === n) return;
            loader.load(d.tex, function (tt) {
              tt.colorSpace = THREE.SRGBColorSpace;
              tt.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
              texCache[k] = tt;
            });
          });
        }
      });
    }
    setTexture(0);

    /* embers */
    var N = window.innerWidth < 700 ? 90 : 150;
    var pos = new Float32Array(N * 3);
    var vel = new Float32Array(N);
    for (var p = 0; p < N; p++) {
      pos[p * 3] = (Math.random() - 0.5) * 7;
      pos[p * 3 + 1] = (Math.random() - 0.5) * 6;
      pos[p * 3 + 2] = (Math.random() - 0.5) * 2.5;
      vel[p] = 0.004 + Math.random() * 0.012;
    }
    var pgeo = new THREE.BufferGeometry();
    pgeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    var sprite = (function () {
      var c = document.createElement('canvas'); c.width = c.height = 64;
      var g = c.getContext('2d');
      var rg = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      rg.addColorStop(0, 'rgba(255,190,120,1)');
      rg.addColorStop(0.4, 'rgba(255,140,60,.45)');
      rg.addColorStop(1, 'rgba(255,120,40,0)');
      g.fillStyle = rg; g.fillRect(0, 0, 64, 64);
      var tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; return tx;
    })();
    var pts = new THREE.Points(pgeo, new THREE.PointsMaterial({
      size: 0.14, map: sprite, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, opacity: 0.85
    }));
    scene.add(pts);

    function size() {
      var r = stage.getBoundingClientRect();
      renderer.setSize(r.width, r.height, false);
      cam.aspect = r.width / r.height;
      cam.fov = r.width < 640 ? 46 : 38;
      cam.updateProjectionMatrix();
    }
    size();
    window.addEventListener('resize', size);

    /* pointer: drag to spin, tap or swipe to move on */
    var drag = false, lastX = 0, velX = 0, moved = 0, downAt = 0;
    var spin = 0, targetSpin = 0;

    function down(x) { drag = true; lastX = x; moved = 0; downAt = Date.now(); }
    function move(x) {
      if (!drag) return;
      var dx = x - lastX; lastX = x; moved += Math.abs(dx);
      targetSpin += dx * 0.006;
      velX = dx * 0.0009;
    }
    function up() {
      drag = false;
      var quick = Date.now() - downAt < 400;
      if (moved < 8 && quick) next(1);
      else if (Math.abs(targetSpin - spin) > 0.9) next(targetSpin > spin ? 1 : -1);
    }
    function next(dir) {
      i = (i + dir + DISHES.length) % DISHES.length;
      paintText(i);
      setTexture(i);
      targetSpin += dir * 0.55;
      punch = 1;
    }
    var punch = 0;

    canvas.addEventListener('pointerdown', function (e) { down(e.clientX); canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', function (e) { move(e.clientX); });
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);

    /* frame budget: if it is slow, halve the work once, then stop trying */
    var frames = 0, slow = 0, tuned = false, t0 = 0, running = true, raf = 0;

    function frame(now) {
      if (!running) return;
      var dt = t0 ? Math.min(50, now - t0) : 16; t0 = now;

      if (!tuned) {
        frames++;
        if (dt > 26) slow++;
        if (frames === 70) {
          if (slow > 34) {
            tuned = true;
            renderer.setPixelRatio(1);
            pts.material.size = 0.1;
            N = Math.round(N * 0.55);
          }
        }
      }

      if (!drag) { targetSpin += velX * dt * 0.06; velX *= 0.94; targetSpin += 0.0007 * dt; }
      spin += (targetSpin - spin) * 0.09;
      group.rotation.y = spin;
      /* the plate sways with the spin rather than turning its back to you */
      disc.rotation.y = -spin + Math.sin(spin * 0.5) * 0.5;
      group.rotation.x = Math.sin(spin * 0.6) * 0.06;
      ring2.rotation.z = spin * 0.5;

      punch *= 0.92;
      var s = 1 + punch * 0.05;
      disc.scale.set(s, s, s);

      var arr = pgeo.attributes.position.array;
      for (var k = 0; k < N; k++) {
        arr[k * 3 + 1] += vel[k] * dt * 0.06;
        arr[k * 3] += Math.sin((now * 0.0004) + k) * 0.0016;
        if (arr[k * 3 + 1] > 3.4) {
          arr[k * 3 + 1] = -3.4;
          arr[k * 3] = (Math.random() - 0.5) * 7;
        }
      }
      pgeo.attributes.position.needsUpdate = true;
      pgeo.setDrawRange(0, N);

      renderer.render(scene, cam);
      raf = requestAnimationFrame(frame);
    }
    live = true;
    raf = requestAnimationFrame(frame);

    /* stop drawing when the stage is off screen */
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          if (e.isIntersecting && !running) { running = true; t0 = 0; raf = requestAnimationFrame(frame); }
          else if (!e.isIntersecting && running) { running = false; cancelAnimationFrame(raf); }
        });
      }, { threshold: 0.05 }).observe(stage);
    }
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { running = false; cancelAnimationFrame(raf); }
      else if (live && !running) { running = true; t0 = 0; raf = requestAnimationFrame(frame); }
    });
  }
})();
