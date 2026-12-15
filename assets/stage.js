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
    cam.position.set(0, 0.55, 5.2);

    scene.add(new THREE.AmbientLight(0xfff2e2, 1.15));
    var fill = new THREE.DirectionalLight(0xfff0dc, 1.5); fill.position.set(0.6, 2.4, 5.0); scene.add(fill);
    var key = new THREE.PointLight(0xffe3c0, 55, 26); key.position.set(2.4, 3.6, 4.0); scene.add(key);
    var emberLight = new THREE.PointLight(0xff6a1a, 34, 18); emberLight.position.set(-2.4, -1.5, 2.2); scene.add(emberLight);
    var rimLight = new THREE.PointLight(0xC9A46A, 26, 14); rimLight.position.set(-3.2, 1.8, 1.0); scene.add(rimLight);

    var group = new THREE.Group();
    group.rotation.x = 0.34;          /* the plate tilts toward you, so you see its rim and depth */
    scene.add(group);
    var spinG = new THREE.Group();    /* the plate's own axis: the food turns, the ring stays */
    group.add(spinG);

    /* the brass ring */
    var ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.56, 0.036, 20, 128),
      new THREE.MeshStandardMaterial({ color: 0xC9A46A, metalness: 0.95, roughness: 0.28, emissive: 0x2a1605 })
    );
    group.add(ring);

    var ring2 = new THREE.Mesh(
      new THREE.TorusGeometry(1.72, 0.006, 8, 128),
      new THREE.MeshBasicMaterial({ color: 0xC9A46A, transparent: true, opacity: 0.35 })
    );
    group.add(ring2);

    /* the plate: body, rim, and the food raised on it */
    var plate = new THREE.Mesh(
      new THREE.CylinderGeometry(1.46, 1.30, 0.10, 80),
      new THREE.MeshStandardMaterial({ color: 0x17130f, roughness: 0.55, metalness: 0.18 })
    );
    plate.position.y = -0.02;
    group.add(plate);

    var plateRim = new THREE.Mesh(
      new THREE.TorusGeometry(1.46, 0.032, 10, 100),
      new THREE.MeshStandardMaterial({ color: 0xC9A46A, metalness: 0.9, roughness: 0.34, emissive: 0x1a0e04 })
    );
    plateRim.rotation.x = Math.PI / 2;
    plateRim.position.y = 0.03;
    group.add(plateRim);

    /* contact shadow on the table under the plate */
    var shadow = (function () {
      var c = document.createElement('canvas'); c.width = c.height = 128;
      var g = c.getContext('2d');
      var rg = g.createRadialGradient(64, 64, 6, 64, 64, 62);
      rg.addColorStop(0, 'rgba(0,0,0,.72)');
      rg.addColorStop(0.55, 'rgba(0,0,0,.34)');
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rg; g.fillRect(0, 0, 128, 128);
      var t = new THREE.CanvasTexture(c);
      var m = new THREE.Mesh(new THREE.PlaneGeometry(3.9, 3.9),
        new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
      m.rotation.x = -Math.PI / 2;
      m.position.set(0.06, -0.10, 0.22);
      group.add(m);
      return m;
    })();

    /* the food: the photo kept flat, the surface gently domed so light moves across it */
    var foodGeo = new THREE.CircleGeometry(1.30, 96);
    (function dome() {
      var pos = foodGeo.attributes.position;
      for (var v = 0; v < pos.count; v++) {
        var x = pos.getX(v), y = pos.getY(v);
        var r = Math.min(1, Math.sqrt(x * x + y * y) / 1.30);
        pos.setZ(v, 0.20 * (1 - r * r));
      }
      pos.needsUpdate = true;
      foodGeo.computeVertexNormals();
    })();
    var food = new THREE.Mesh(foodGeo, new THREE.MeshStandardMaterial({
      color: 0xffffff, roughness: 0.62, metalness: 0.04,
      emissive: 0xffffff, emissiveIntensity: 0.5, side: THREE.DoubleSide
    }));
    food.rotation.x = -Math.PI / 2;
    food.position.y = 0.035;
    spinG.add(food);

    var loader = new THREE.TextureLoader();

    var texCache = {}, preloaded = false;
    function setTexture(n) {
      if (texCache[n]) {
        food.material.map = texCache[n]; food.material.emissiveMap = texCache[n];
        food.material.needsUpdate = true; return;
      }
      loader.load(DISHES[n].tex, function (t) {
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
        texCache[n] = t;
        if (n === i) {
          food.material.map = t; food.material.emissiveMap = t;
          food.material.needsUpdate = true;
        }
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
    var N = window.innerWidth < 700 ? 30 : 52;
    var pos = new Float32Array(N * 3);
    var vel = new Float32Array(N);
    for (var p = 0; p < N; p++) {
      pos[p * 3] = (Math.random() - 0.5) * 6.4;
      pos[p * 3 + 1] = -2.9 + Math.random() * 3.2;   /* kept low, near the fire */
      pos[p * 3 + 2] = (Math.random() - 0.5) * 2.2;
      vel[p] = 0.0016 + Math.random() * 0.0042;
    }
    var pgeo = new THREE.BufferGeometry();
    pgeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    var sprite = (function () {
      var c = document.createElement('canvas'); c.width = c.height = 96;
      var g = c.getContext('2d');
      var rg = g.createRadialGradient(48, 48, 0, 48, 48, 48);
      rg.addColorStop(0, 'rgba(255,214,160,.95)');
      rg.addColorStop(0.18, 'rgba(255,176,104,.55)');
      rg.addColorStop(0.55, 'rgba(226,87,31,.16)');
      rg.addColorStop(1, 'rgba(226,87,31,0)');
      g.fillStyle = rg; g.fillRect(0, 0, 96, 96);
      var tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; return tx;
    })();
    var pts = new THREE.Points(pgeo, new THREE.PointsMaterial({
      size: 0.34, map: sprite, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, opacity: 0.5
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
            pts.material.size = 0.26;
            N = Math.round(N * 0.55);
          }
        }
      }

      if (!drag) { targetSpin += velX * dt * 0.06; velX *= 0.94; targetSpin += 0.0007 * dt; }
      spin += (targetSpin - spin) * 0.09;
      spinG.rotation.y = spin;
      group.rotation.x = 0.34 + Math.sin(now * 0.0004) * 0.02;
      group.rotation.z = Math.sin(now * 0.0003) * 0.012;
      ring2.rotation.z = spin * 0.5;
      /* the ember light walks slowly round the plate, so the shading moves with it */
      emberLight.position.x = Math.cos(now * 0.00028) * 2.6;
      emberLight.position.y = -1.5 + Math.sin(now * 0.00022) * 1.1;
      emberLight.position.z = 2.2 + Math.sin(now * 0.00028) * 1.1;

      punch *= 0.92;
      var s = 1 + punch * 0.05;
      spinG.scale.set(s, s, s);

      var arr = pgeo.attributes.position.array;
      for (var k = 0; k < N; k++) {
        arr[k * 3 + 1] += vel[k] * dt * 0.06;
        arr[k * 3] += Math.sin((now * 0.00022) + k) * 0.0012;
        if (arr[k * 3 + 1] > 0.5) {
          arr[k * 3 + 1] = -2.9;
          arr[k * 3] = (Math.random() - 0.5) * 6.4;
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
