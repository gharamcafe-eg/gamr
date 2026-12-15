/* جمر — the wheel. One charcoal disc, four dishes on the arc.
   The plate is the subject: it is sized first, then the band, then the arc. */
(function () {
  var band = document.getElementById('wheel');
  var stage = document.getElementById('wheelStage');
  var disc = document.getElementById('wheelDisc');
  var cap = document.getElementById('wheelCap');
  var capName = document.getElementById('capName');
  var capPrice = document.getElementById('capPrice');
  var hint = document.querySelector('.wheel__hint');
  var navEl = document.querySelector('.top');
  if (!band || !stage) return;

  var IMGBASE = band.getAttribute('data-imgbase') || 'img/d/';
  var AR = parseFloat(band.getAttribute('data-ar') || '1');   // plate height / width
  var DISHES = [
    { key: 'mixed',   name: 'مشويات مشكل', price: '٦٥٠', img: IMGBASE + 'mixed-2.jpg' },
    { key: 'kebab',   name: 'كباب لحم',    price: '٣٢٠', img: IMGBASE + 'kebab-2.jpg' },
    { key: 'kofta',   name: 'كفتة مشوية',  price: '٢٤٠', img: IMGBASE + 'kofta-2.jpg' },
    { key: 'chicken', name: 'فراخ مشوية',  price: '٢٦٠', img: IMGBASE + 'chicken-2.jpg' }
  ];

  var items = [], copies = 0, step = 45, rot = 0, active = -1;
  var R = 800, apexY = 220, base = 340, W = 0, H = 0, plateH = 0, degPerPx = 0.07;
  var capH = 130, hintH = 18;

  function build(c) {
    copies = c;
    var n = DISHES.length * c;
    step = 360 / n;
    stage.innerHTML = '';
    items = [];
    for (var k = 0; k < c; k++) {
      for (var d = 0; d < DISHES.length; d++) {
        var dish = DISHES[d];
        var el = document.createElement('button');
        el.type = 'button';
        el.className = 'wheel__item';
        el.setAttribute('data-dish', dish.key);
        el.setAttribute('aria-label', dish.name + '، ' + dish.price + ' جنيه');
        el.innerHTML = '<span class="wheel__media"><img src="' + dish.img + '" alt="' + dish.name + ' على الفحم" width="640" height="400" loading="' + (k === 0 ? 'eager' : 'lazy') + '" decoding="async"></span>';
        stage.appendChild(el);
        items.push(el);
      }
    }
    rot = Math.round(rot / step) * step;
    active = -1;
  }

  function norm(deg) { return ((deg + 180) % 360 + 360) % 360 - 180; }

  function layout() {
    W = stage.clientWidth;
    var vh = window.innerHeight;
    var narrow = W < 640;

    var wantCopies = narrow ? 2 : 3;
    if (wantCopies !== copies) build(wantCopies);

    /* the plate is the subject, so it is sized first and the band is made to fit it.
       desktop: the plate clears the fixed header. mobile: the band ends on the hint. */
    var navH = navEl ? navEl.offsetHeight : 64;
    var topPad = narrow ? 18 : navH + 24;
    var capGap = narrow ? 14 : 30;
    var tail = narrow ? 22 : 30;

    base = narrow ? Math.min(W * 0.82, 330) : Math.min(W * 0.45, 660);
    plateH = base * AR;

    /* never let the plate push the stack past the screen it has to sit in */
    var room = (narrow ? Math.min(vh * 0.78, 600) : Math.min(vh * 0.94, 880))
             - (topPad + 10 + capGap + capH + (narrow ? 34 + hintH : 0) + tail);
    if (room > 140 && plateH > room) { plateH = room; base = plateH / AR; }

    /* ---- no plate may ever overlap another ----
       Every copy sits on one circle of radius R, so the chord between neighbours is
       2R·sin(step/2) at every rotation. A plate's drawn radius is base·s/2, where s is the
       scale the arc gives it (1 at the apex, 0.62 one step out, 0.53 two steps out). The
       tightest pair is therefore apex↔neighbour: 1.96·R·sin(step/2) ≥ 0.81·base.
       Grow the circle first (neighbours slide off the edges and fade), and only shrink the
       plate if the circle has already been pushed as wide as the band allows. */
    R = narrow ? Math.max(W * 0.52, 170) : Math.max(W * 0.84, 700);
    var Rcap = narrow ? W * 3.4 : W * 2.2;
    var want = base, guard = 0;
    for (guard = 0; guard < 8; guard++) {
      var chord = 2 * R * Math.sin(step * Math.PI / 360);
      var fit = (chord * 0.98) / 0.81;
      if (fit >= want || R >= Rcap) { base = Math.min(want, Math.max(fit, want * 0.62)); break; }
      R = Math.min(R * 1.2, Rcap);
    }
    plateH = base * AR;
    apexY = plateH * 0.5 + topPad;
    degPerPx = step / Math.max(R * Math.sin(step * Math.PI / 180), 1);

    var discR = narrow ? Math.max(W * 0.70, 320) : Math.max(W * 0.44, 560);
    var discTop = apexY + plateH * 0.5 + 10;
    disc.style.width = (discR * 2) + 'px';
    disc.style.height = (discR * 2) + 'px';
    disc.style.left = '50%';
    disc.style.top = discTop + 'px';

    for (var i = 0; i < items.length; i++) items[i].style.width = base + 'px';

    var capTop = discTop + capGap;
    if (cap) {
      cap.style.top = Math.round(capTop) + 'px';
      capH = cap.offsetHeight || capH;
    }

    /* the band ends on content, not on void */
    if (narrow) {
      var hTop = capTop + capH + 34;
      if (hint) {
        hintH = hint.offsetHeight || hintH;
        hint.style.bottom = 'auto';
        hint.style.top = Math.round(hTop) + 'px';
      }
      H = Math.round(hTop + hintH + tail);
    } else {
      H = Math.round(capTop + capH + tail);
    }
    band.style.height = H + 'px';

    paint();
  }

  function paint() {
    var apexItem = 0, apexD = 1e9;
    var state = { W: W, H: H, plateW: base, step: step, items: [] };
    for (var i = 0; i < items.length; i++) {
      var raw = i * step + rot;
      var a = raw * Math.PI / 180;
      var x = W / 2 + R * Math.sin(a);
      var y = apexY + R * (1 - Math.cos(a));
      var deg = norm(raw);
      var dist = Math.abs(deg);

      var s = 1 - 0.38 * Math.min(dist / step, 1) - 0.18 * Math.min(Math.max(dist - step, 0) / (step * 2), 1);
      var op = dist < step * 1.45 ? 1 : Math.max(0, 1 - (dist - step * 1.45) / (step * 0.55));

      var el = items[i];
      el.style.transform = 'translate(-50%,-50%) rotate(' + (deg * 0.62).toFixed(2) + 'deg) scale(' + s.toFixed(3) + ')';
      el.style.left = x.toFixed(1) + 'px';
      el.style.top = y.toFixed(1) + 'px';
      el.style.opacity = op.toFixed(2);
      el.style.zIndex = String(Math.round(1000 - dist * 4));
      el.style.pointerEvents = op < 0.15 ? 'none' : 'auto';

      if (dist < apexD) { apexD = dist; apexItem = i; }
      state.items.push({ key: items[i].getAttribute('data-dish'), x: x, y: y, deg: deg, s: s, op: op });
    }
    state.apex = apexItem;
    band.__state = state;
    band.setAttribute('data-rot', rot.toFixed(2));
    setActive(apexItem);
  }

  function setActive(i) {
    if (i === active) return;
    var wasFirst = active === -1;
    active = i;
    var dish = DISHES[i % DISHES.length];
    for (var k = 0; k < items.length; k++) items[k].classList.toggle('is-apex', k === i);
    var ctaBtn = document.getElementById('capCta');
    if (ctaBtn) ctaBtn.setAttribute('data-dish', dish.key);
    if (!cap) return;
    if (!wasFirst) {
      cap.classList.add('is-swap');
      setTimeout(function () {
        capName.textContent = dish.name;
        capPrice.innerHTML = dish.price + '<i>جنيه</i>';
        cap.classList.remove('is-swap');
      }, 150);
    } else {
      capName.textContent = dish.name;
      capPrice.innerHTML = dish.price + '<i>جنيه</i>';
    }
  }

  var settleRaf = null;
  function settleTo(target, ms) {
    cancelAnimationFrame(settleRaf);
    var from = rot, t0 = performance.now(), dur = ms || 460;
    function tick(t) {
      var p = Math.min((t - t0) / dur, 1);
      var e = 1 - Math.pow(1 - p, 3);
      rot = from + (target - from) * e;
      paint();
      if (p < 1) settleRaf = requestAnimationFrame(tick);
    }
    settleRaf = requestAnimationFrame(tick);
  }
  function nearestTarget(projected) { return Math.round(projected / step) * step; }

  var dragging = false, lastX = 0, lastT = 0, vel = 0, moved = 0;

  band.addEventListener('pointerdown', function (e) {
    if (e.target.closest('.wheel__cta')) return;
    dragging = true; moved = 0; vel = 0;
    lastX = e.clientX; lastT = performance.now();
    cancelAnimationFrame(settleRaf);
    band.classList.add('is-dragging');
    e.preventDefault();
  });

  window.addEventListener('pointermove', function (e) {
    if (!dragging) return;
    var now = performance.now();
    var dx = e.clientX - lastX;
    var dt = Math.max(now - lastT, 8);
    lastX = e.clientX; lastT = now; moved += Math.abs(dx);
    rot += dx * degPerPx;
    vel = (dx * degPerPx) / dt * 16;
    paint();
  });

  function endDrag() {
    if (!dragging) return;
    dragging = false;
    band.classList.remove('is-dragging');
    settleTo(nearestTarget(rot + vel * 7), 520);
  }
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);

  /* a tap on the front plate opens it (the page's own [data-dish] handler);
     a tap on a side plate turns the wheel */
  stage.addEventListener('click', function (e) {
    var el = e.target.closest('.wheel__item');
    if (!el) return;
    if (moved > 8) { e.stopPropagation(); return; }
    var i = items.indexOf(el);
    if (i < 0) return;
    if (el.classList.contains('is-apex')) return;
    e.stopPropagation();
    e.preventDefault();
    settleTo(rot + norm(-i * step - rot), 420);
  });

  band.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft') { settleTo(nearestTarget(rot - step), 380); e.preventDefault(); }
    if (e.key === 'ArrowRight') { settleTo(nearestTarget(rot + step), 380); e.preventDefault(); }
  });

  var cta = document.getElementById('capCta');
  if (cta) cta.addEventListener('click', function () {
    cta.classList.add('is-pulse');
    setTimeout(function () { cta.classList.remove('is-pulse'); }, 400);
  });

  var ro = ('ResizeObserver' in window) ? new ResizeObserver(function () { layout(); }) : null;
  if (ro) ro.observe(stage);
  window.addEventListener('resize', layout);
  window.addEventListener('load', layout);
  layout();

  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    band.classList.add('no-float');
  }
})();
