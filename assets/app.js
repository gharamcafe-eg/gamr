/* جمر — motion: veil, header, reveals, hero parallax, ember field.
   Everything here degrades to a still, elegant page. */

(function () {
  'use strict';

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- veil ---------- */
  var veil = document.getElementById('veil');
  if (veil) {
    var lift = function () {
      veil.classList.add('is-gone');
      window.setTimeout(function () {
        if (veil && veil.parentNode) veil.parentNode.removeChild(veil);
      }, 800);
    };
    if (document.readyState === 'complete') lift();
    else {
      window.addEventListener('load', lift);
      window.setTimeout(lift, 1400); /* never hold the page hostage */
    }
  }

  /* ---------- header ---------- */
  var top = document.querySelector('.top');
  var heroImg = document.querySelector('.hero__band img');
  var ticking = false;

  function frame() {
    var y = window.pageYOffset || document.documentElement.scrollTop;
    if (top) top.classList.toggle('is-stuck', y > 28);

    if (heroImg && !reduce.matches && y < window.innerHeight * 1.6) {
      heroImg.style.transform = 'translate3d(0,' + (y * 0.1).toFixed(1) + 'px,0) scale(1.06)';
    }
    ticking = false;
  }
  function onScroll() {
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(frame);
    }
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  frame();

  /* ---------- reveals ---------- */
  var items = document.querySelectorAll('[data-reveal]');
  if ('IntersectionObserver' in window && !reduce.matches) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          e.target.classList.add('is-in');
          io.unobserve(e.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    items.forEach(function (el) { io.observe(el); });
  } else {
    items.forEach(function (el) { el.classList.add('is-in'); });
  }

  /* ---------- ember field ---------- */
  var canvas = document.getElementById('embers');
  if (!canvas || reduce.matches) {
    if (canvas && reduce.matches) canvas.style.display = 'none';
    return;
  }

  var ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) { canvas.style.display = 'none'; return; }

  var W = 0, H = 0, dpr = 1, parts = [], running = false, raf = 0;
  var last = 0, frames = 0, slowFrames = 0, tuned = false;

  /* soft ember sprite, drawn once per tint */
  function sprite(rgb) {
    var s = document.createElement('canvas');
    s.width = s.height = 64;
    var c = s.getContext('2d');
    var g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(' + rgb + ',1)');
    g.addColorStop(0.35, 'rgba(' + rgb + ',.55)');
    g.addColorStop(1, 'rgba(' + rgb + ',0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
    return s;
  }
  var hot = sprite('255,168,86');
  var gold = sprite('255,206,140');

  function count() {
    var n = Math.round((W * H) / 11000);
    return Math.max(26, Math.min(120, n));
  }

  function spawn(p, initial) {
    p.x = Math.random() * W;
    p.y = initial ? Math.random() * H : H + 8 + Math.random() * 30;
    p.r = 0.7 + Math.random() * 2.1;
    p.vy = 0.18 + Math.random() * 0.55;
    p.sway = 0.15 + Math.random() * 0.5;
    p.f = 0.004 + Math.random() * 0.012;
    p.ph = Math.random() * Math.PI * 2;
    p.a = 0;
    p.peak = 0.35 + Math.random() * 0.6;
    p.spr = Math.random() < 0.62 ? hot : gold;
    return p;
  }

  function build() {
    var n = count();
    parts = [];
    for (var i = 0; i < n; i++) parts.push(spawn({}, true));
  }

  function resize() {
    var box = canvas.parentNode.getBoundingClientRect();
    W = Math.max(1, Math.round(box.width));
    H = Math.max(1, Math.round(box.height));
    dpr = Math.min(window.devicePixelRatio || 1, tuned ? 1 : 1.6);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    build();
  }

  function step(now) {
    if (!running) return;
    var dt = last ? Math.min(2.2, (now - last) / 16.667) : 1;
    last = now;

    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';

    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      p.y -= p.vy * dt;
      p.ph += p.f * dt * 16.667;
      p.x += Math.sin(p.ph) * p.sway * dt;
      if (p.a < p.peak) p.a = Math.min(p.peak, p.a + 0.012 * dt);
      var top = H * 0.42;
      if (p.y < top) p.a -= 0.006 * dt * (1 + (top - p.y) / 40);
      if (p.y < -20 || p.a <= 0.002) { spawn(p, false); continue; }

      ctx.globalAlpha = Math.max(0, p.a) * 0.9;
      var d = p.r * 4.6;
      ctx.drawImage(p.spr, p.x - d / 2, p.y - d / 2, d, d);
    }
    ctx.globalAlpha = 1;

    /* one quiet degradation step on a slow device */
    if (!tuned && now > 0) {
      frames++;
      if (dt > 1.9) slowFrames++;
      if (frames === 90) {
        if (slowFrames > 45) {
          tuned = true;
          parts = parts.slice(0, Math.max(16, Math.round(parts.length * 0.5)));
          dpr = 1;
          canvas.width = Math.round(W);
          canvas.height = Math.round(H);
          ctx.setTransform(1, 0, 0, 1, 0, 0);
        }
      }
    }

    raf = window.requestAnimationFrame(step);
  }

  function start() {
    if (running) return;
    running = true;
    last = 0;
    raf = window.requestAnimationFrame(step);
  }
  function stop() {
    running = false;
    window.cancelAnimationFrame(raf);
  }

  resize();
  if ('ResizeObserver' in window) {
    var ro = new ResizeObserver(function () { resize(); });
    ro.observe(canvas.parentNode);
  } else {
    window.addEventListener('resize', resize);
  }

  if ('IntersectionObserver' in window) {
    var vio = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { e.isIntersecting ? start() : stop(); });
    }, { threshold: 0.05 });
    vio.observe(canvas);
  } else {
    start();
  }

  document.addEventListener('visibilitychange', function () {
    document.hidden ? stop() : start();
  });
})();

/* ---------- one numeral face ----------
   Amiri's Arabic-Indic digits drift apart at display size, so every run of
   digits in running text is moved onto the sans face, tabular, no tracking. */
(function () {
  'use strict';
  var DIGITS = /[٠-٩]+(?:[.,٫٬][٠-٩]+)?٪?/g;
  var SKIP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, INPUT: 1 };

  function wrap(root) {
    if (!root) return;
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        if (!n.nodeValue || !/[٠-٩]/.test(n.nodeValue)) return NodeFilter.FILTER_REJECT;
        var p = n.parentNode;
        if (!p || SKIP[p.nodeName] || (p.classList && p.classList.contains('num'))) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    var nodes = [], n;
    while ((n = walker.nextNode())) nodes.push(n);
    nodes.forEach(function (node) {
      var text = node.nodeValue, frag = document.createDocumentFragment(), last = 0, m;
      DIGITS.lastIndex = 0;
      while ((m = DIGITS.exec(text))) {
        if (m.index > last) frag.appendChild(document.createTextNode(text.slice(last, m.index)));
        var span = document.createElement('span');
        span.className = 'num';
        span.textContent = m[0];
        frag.appendChild(span);
        last = m.index + m[0].length;
      }
      if (!last) return;
      if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last)));
      node.parentNode.replaceChild(frag, node);
    });
  }
  window.numWrap = wrap;
  wrap(document.body);
})();

/* ---------- wording that matches the pointer ---------- */
(function () {
  var note = document.getElementById('orderNote');
  if (!note) return;
  var fine = window.matchMedia('(hover:hover) and (pointer:fine)');
  function paint() {
    note.textContent = fine.matches
      ? 'لفّ الطبق بالماوس، ودوس عليه تشوف اللي بعده.'
      : 'اسحب بإيدك تلف الطبق، ودوس عليه تشوف اللي بعده.';
  }
  paint();
  if (fine.addEventListener) fine.addEventListener('change', paint);
})();

/* ---------- one dish, opened ----------
   A row in the menu opens that dish: its photo with depth, its facts, its price,
   one brass order button. Nothing loads until a dish is opened. */
(function () {
  'use strict';
  var DATA = window.GAMR_DISHES || {};
  var sheet = document.getElementById('sheet');
  if (!sheet) return;

  var px = document.getElementById('px');
  var pxBg = document.getElementById('pxBg');
  var pxFg = document.getElementById('pxFg');
  var gallery = document.getElementById('gallery');
  var elKicker = document.getElementById('shKicker');
  var elName = document.getElementById('shName');
  var elDesc = document.getElementById('shDesc');
  var elItems = document.getElementById('shItems');
  var elServes = document.getElementById('shServes');
  var elPrice = document.getElementById('shPrice');
  var elCta = document.getElementById('shCta');
  var closeBtn = sheet.querySelector('.sheet__close');
  var lastFocus = null, current = null;

  function orderLink(name) {
    return 'https://wa.me/201229137671?text=' + encodeURIComponent('أهلاً، عايز أطلب ' + name + ' من جمر');
  }

  function setShot(n) {
    if (!current) return;
    var src = current.photos[n] || current.photos[0];
    pxBg.src = src;
    pxFg.src = src;
    pxFg.alt = current.alt || current.name;
    Array.prototype.forEach.call(gallery.children, function (d, k) {
      d.classList.toggle('is-on', k === n);
    });
  }

  function open(id) {
    var d = DATA[id];
    if (!d) return;
    current = d;
    lastFocus = document.activeElement;
    elKicker.textContent = d.kicker;
    elName.textContent = d.name;
    elDesc.textContent = d.desc;
    elItems.textContent = d.items.join('، ');
    elServes.textContent = d.serves;
    elPrice.textContent = d.price;
    elCta.href = orderLink(d.name);
    setShot(0);
    sheet.classList.add('is-open');
    sheet.setAttribute('aria-hidden', 'false');
    document.documentElement.classList.add('is-locked');
    document.body.classList.add('is-locked');
    sheet.querySelector('.sheet__panel').scrollTop = 0;
    closeBtn.focus({ preventScroll: true });
    if (window.numWrap) window.numWrap(sheet);
  }

  function close() {
    sheet.classList.remove('is-open');
    sheet.setAttribute('aria-hidden', 'true');
    document.documentElement.classList.remove('is-locked');
    document.body.classList.remove('is-locked');
    px.style.removeProperty('--fx'); px.style.removeProperty('--fy');
    px.style.removeProperty('--bx'); px.style.removeProperty('--by');
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }

  document.addEventListener('click', function (e) {
    var row = e.target.closest ? e.target.closest('[data-dish]') : null;
    if (row) { e.preventDefault(); open(row.getAttribute('data-dish')); return; }
    if (e.target.closest && e.target.closest('[data-close]')) { e.preventDefault(); close(); return; }
    var dot = e.target.closest ? e.target.closest('[data-shot]') : null;
    if (dot) setShot(parseInt(dot.getAttribute('data-shot'), 10) || 0);
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && sheet.classList.contains('is-open')) { close(); return; }
    var row = e.target.closest ? e.target.closest('[data-dish]') : null;
    if (row && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      open(row.getAttribute('data-dish'));
    }
  });

  /* depth on the photograph: the dish drifts a few pixels off its background
     under the finger, and settles back when you let go. */
  var target = { x: 0, y: 0 }, pos = { x: 0, y: 0 }, raf = 0, live = false;

  function paint() {
    pos.x += (target.x - pos.x) * 0.12;
    pos.y += (target.y - pos.y) * 0.12;
    px.style.setProperty('--fx', (pos.x * 1.0).toFixed(2));
    px.style.setProperty('--fy', (pos.y * 1.0).toFixed(2));
    px.style.setProperty('--bx', (pos.x * 0.32).toFixed(2));
    px.style.setProperty('--by', (pos.y * 0.32).toFixed(2));
    var moving = Math.abs(target.x - pos.x) > 0.05 || Math.abs(target.y - pos.y) > 0.05 || target.x !== 0 || target.y !== 0;
    if (moving) { raf = requestAnimationFrame(paint); }
    else { live = false; px.classList.remove('is-live'); raf = 0; }
  }

  function kick() {
    if (live) return;
    live = true; px.classList.add('is-live');
    raf = requestAnimationFrame(paint);
  }

  px.addEventListener('pointermove', function (e) {
    var r = px.getBoundingClientRect();
    target.x = ((e.clientX - r.left) / r.width - 0.5) * -16;
    target.y = ((e.clientY - r.top) / r.height - 0.5) * -12;
    kick();
  });
  function rest() { target.x = 0; target.y = 0; kick(); }
  px.addEventListener('pointerleave', rest);
  px.addEventListener('pointercancel', rest);
  px.addEventListener('pointerup', function () { setTimeout(rest, 900); });

  /* a swipe across the photo moves to the other shot */
  var sx = null;
  px.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; }, { passive: true });
  px.addEventListener('touchend', function (e) {
    if (sx === null) return;
    var dx = e.changedTouches[0].clientX - sx;
    if (Math.abs(dx) > 40) {
      var on = Array.prototype.findIndex.call(gallery.children, function (d) { return d.classList.contains('is-on'); });
      setShot(dx < 0 ? Math.min(on + 1, 1) : Math.max(on - 1, 0));
    }
    sx = null;
  }, { passive: true });
})();
