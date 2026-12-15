/* جمر — the dishes as baked turntables.
   Each dish is 30 path-traced frames (contact shadow baked in, transparent edges), drawn on
   one 2D canvas at the positions the wheel already computes. No WebGL, no three.js. */
(function () {
  var band = document.getElementById('wheel');
  if (!band) return;
  var N = 30, PW = 300, PCX = 150, PCY = 155;
  var PLATE_W = { mixed: 225, kebab: 189, kofta: 220, chicken: 190 };
  var frames = {}, ready = {}, yaw = {};

  var canvas = document.createElement('canvas');
  canvas.className = 'wheel__gl';
  canvas.setAttribute('aria-hidden', 'true');
  var ctx = canvas.getContext('2d');
  if (!ctx) return;
  band.appendChild(canvas);

  var dpr = Math.min(window.devicePixelRatio || 1, 2), W = 1, H = 1;

  function load(k) {
    if (frames[k]) return;
    frames[k] = new Array(N); ready[k] = 0;
    for (var i = 0; i < N; i++) {
      (function (i) {
        var im = new Image();
        im.decoding = 'async';
        im.onload = function () {
          ready[k]++;
          if (ready[k] === N) band.classList.add('has-3d');
        };
        im.src = 'img/spin/' + k + '_' + (i < 10 ? '0' : '') + i + '.webp';
        frames[k][i] = im;
      })(i);
    }
  }
  yaw.mixed = 0.6; yaw.chicken = 2.1; yaw.kebab = 4.0; yaw.kofta = 5.2;
  load('mixed'); load('chicken');
  setTimeout(function () { load('kebab'); load('kofta'); }, 1200);

  function resize() {
    var r = band.getBoundingClientRect();
    W = Math.max(1, Math.round(r.width)); H = Math.max(1, Math.round(r.height));
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
  }
  resize();
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(band);
  window.addEventListener('resize', resize);

  var onScreen = true;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) { onScreen = es[0].isIntersecting; }, { rootMargin: '160px' }).observe(band);
  }

  var last = performance.now(), TWO_PI = Math.PI * 2;
  function frame(now) {
    requestAnimationFrame(frame);
    var dt = Math.min((now - last) / 1000, 0.05); last = now;
    if (!onScreen || document.hidden) return;
    var st = band.__state;
    if (!st || !st.items) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    var claim = {}, i, it;
    for (i = 0; i < st.items.length; i++) {
      it = st.items[i];
      if (it.op <= 0.12) continue;
      if (claim[it.key] === undefined || it.op > st.items[claim[it.key]].op) claim[it.key] = i;
    }
    var draw = [];
    for (var k in claim) draw.push(claim[k]);
    draw.sort(function (a, b) { return st.items[a].y - st.items[b].y; });

    for (var d = 0; d < draw.length; d++) {
      i = draw[d]; it = st.items[i];
      var apex = (i === st.apex && Math.abs(it.deg) < 1);
      yaw[it.key] = (yaw[it.key] + dt * (apex ? 0.30 : 0.55)) % TWO_PI;
      var f = frames[it.key];
      if (!f) continue;
      var im = f[Math.floor(yaw[it.key] / TWO_PI * N) % N];
      if (!im || !im.complete || !im.naturalWidth) continue;
      var pw = PLATE_W[it.key] || PW;
      var s = (st.plateW * it.s) / pw;
      ctx.save();
      ctx.globalAlpha = it.op;
      ctx.translate(it.x, it.y);
      ctx.rotate(it.deg * 0.62 * Math.PI / 180);
      ctx.scale(s, s);
      ctx.drawImage(im, -PCX, -PCY, PW, PW);
      ctx.restore();
    }
  }
  requestAnimationFrame(frame);
  window.__spin = { ready: ready };
})();
