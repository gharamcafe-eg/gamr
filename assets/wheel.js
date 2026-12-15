/* جمر — the wheel. Same geometry, same drag, same four dishes.
   Only the cut-out treatment differs between the two preview pages. */
(function () {
  var band = document.getElementById('wheel');
  var stage = document.getElementById('wheelStage');
  var disc = document.getElementById('wheelDisc');
  var cap = document.getElementById('wheelCap');
  var capName = document.getElementById('capName');
  var capPrice = document.getElementById('capPrice');
  if (!band || !stage) return;

  var BASE = (band.getAttribute('data-imgbase') || 'img/d/');
  var DISHES = [
    { key: 'mixed',   name: 'مشويات مشكل', price: '٦٥٠', img: BASE + 'mixed-2.jpg' },
    { key: 'kebab',   name: 'كباب لحم',    price: '٣٢٠', img: BASE + 'kebab-2.jpg' },
    { key: 'kofta',   name: 'كفتة مشوية',  price: '٢٤٠', img: BASE + 'kofta-2.jpg' },
    { key: 'chicken', name: 'فراخ مشوية',  price: '٢٦٠', img: BASE + 'chicken-2.jpg' }
  ];

  var COPIES = 4;
  var n = DISHES.length * COPIES;
  var step = 360 / n;            // degrees between neighbouring plates
  var rot = 0;                   // wheel rotation in degrees
  var active = -1;
  var R = 800, apexY = 220, base = 340, W = 0, H = 0, degPerPx = 0.07;

  // ---- build the plates ----
  var items = [];
  for (var c = 0; c < COPIES; c++) {
    for (var d = 0; d < DISHES.length; d++) {
      var dish = DISHES[d];
      var el = document.createElement('button');
      el.type = 'button';
      el.className = 'wheel__item';
      el.setAttribute('data-dish', dish.key);
      el.setAttribute('aria-label', dish.name + '، ' + dish.price + ' جنيه');
      el.innerHTML = '<span class="wheel__media"><img src="' + dish.img + '" alt="' + dish.name + ' على الفحم" width="640" height="400" loading="' + (c === 0 ? 'eager' : 'lazy') + '" decoding="async"></span>';
      stage.appendChild(el);
      items.push(el);
    }
  }

  function norm(deg) {
    deg = ((deg + 180) % 360 + 360) % 360 - 180;
    return deg;
  }

  function layout() {
    W = stage.clientWidth;
    H = stage.clientHeight;
    var narrow = W < 640;
    R = narrow ? Math.max(W * 0.92, 280) : Math.min(W * 0.52, 780);
    apexY = H * (narrow ? 0.30 : 0.28);
    base = narrow ? Math.min(W * 0.78, 322) : Math.min(W * 0.285, 404);
    degPerPx = step / Math.max(R * Math.sin(step * Math.PI / 180), 1);

    var ar = parseFloat(band.getAttribute('data-ar') || '1');
    var discR = narrow ? Math.max(W * 0.62, 300) : Math.max(Math.min(W * 0.34, 520), 420);
    var discTop = apexY + base * ar * 0.5 + 12;
    disc.style.width = (discR * 2) + 'px';
    disc.style.height = (discR * 2) + 'px';
    disc.style.left = '50%';
    disc.style.top = discTop + 'px';
    if (cap) cap.style.top = Math.round(discTop + (narrow ? 18 : Math.max(30, H * 0.045))) + 'px';

    for (var i = 0; i < items.length; i++) items[i].style.width = base + 'px';
    paint();
  }

  function paint() {
    var apexItem = 0, apexD = 1e9;
    for (var i = 0; i < items.length; i++) {
      var raw = i * step + rot;
      var a = raw * Math.PI / 180;
      var x = W / 2 + R * Math.sin(a);
      var y = apexY + R * (1 - Math.cos(a));
      var deg = norm(raw);
      var dist = Math.abs(deg);

      var s = 1 - 0.44 * Math.min(dist / step, 1) - 0.16 * Math.min(Math.max(dist - step, 0) / (step * 2), 1);
      var op = dist < step * 1.45 ? 1 : Math.max(0, 1 - (dist - step * 1.45) / (step * 0.55));

      var el = items[i];
      el.style.transform = 'translate(-50%,-50%) rotate(' + (deg * 0.62).toFixed(2) + 'deg) scale(' + s.toFixed(3) + ')';
      el.style.left = x.toFixed(1) + 'px';
      el.style.top = y.toFixed(1) + 'px';
      el.style.opacity = op.toFixed(2);
      el.style.zIndex = String(Math.round(1000 - dist * 4));
      el.style.pointerEvents = op < 0.15 ? 'none' : 'auto';

      if (dist < apexD) { apexD = dist; apexItem = i; }
    }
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

  // ---- settle ----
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

  function nearestTarget(projected) {
    return Math.round(projected / step) * step;
  }

  // ---- drag ----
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
    var projected = rot + vel * 7;
    settleTo(nearestTarget(projected), 520);
  }
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);

  // tap a plate: bring it to the front (or open it if it is already front)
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

  // keyboard
  band.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft') { settleTo(nearestTarget(rot - step), 380); e.preventDefault(); }
    if (e.key === 'ArrowRight') { settleTo(nearestTarget(rot + step), 380); e.preventDefault(); }
  });

  var cta = document.getElementById('capCta');
  if (cta) cta.addEventListener('click', function () {
    cta.classList.add('is-pulse');
    setTimeout(function () { cta.classList.remove('is-pulse'); }, 400);
  });
  band.addEventListener('pointerdown', function (e) { if (e.target.closest('.wheel__cta')) dragging = false; }, true);

  var ro = ('ResizeObserver' in window) ? new ResizeObserver(function () { layout(); }) : null;
  if (ro) ro.observe(stage);
  window.addEventListener('resize', layout);
  window.addEventListener('load', layout);
  layout();

  // keep the float still for anyone who asked for less motion
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    band.classList.add('no-float');
  }
})();
