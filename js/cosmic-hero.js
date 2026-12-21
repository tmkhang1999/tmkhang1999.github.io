/* Home hero: the career route drawn as a flight path between stars.
   Drawn at the panel's real pixel size (ResizeObserver), so labels keep the site's
   type sizes on phones and desktops. Hover, focus or tap a star to read one line about it.
   If anything fails, the panel stays empty and the hero text still works. */
(function () {
  'use strict';

  var svg = document.getElementById('hero-sky');
  var tip = document.getElementById('sky-tip');
  if (!svg || !tip) { return; }

  var NS = 'http://www.w3.org/2000/svg';
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var DEFAULT_TIP = tip.textContent;

  // Facts come from the Experience and Projects pages; keep them in sync there first.
  var STOPS = [
    { name: 'SUNY Oswego', year: '2019', x: 0.10, y: 0.86, text: 'BSc Computer Science, Summa Cum Laude, GPA 3.81/4.0.' },
    { name: 'Pionero', year: '2021', x: 0.22, y: 0.73, text: 'Face-recognition attendance: check-in waiting time fell by 70%.' },
    { name: 'Viettel', year: '2023', x: 0.36, y: 0.61, text: 'Model serving with Triton and Kubernetes: about 3x more work per machine in internal tests.' },
    { name: 'Vitex', year: '2023', x: 0.50, y: 0.49, text: 'Built an LLM chat assistant now in production with real users, and an OCR system that reads about 2,000 handwritten forms an hour.' },
    { name: 'COSI', year: '2024', x: 0.62, y: 0.38, text: 'Erasmus Mundus MSc in colour and spectral imaging, admitted 1st of 198 applicants.' },
    { name: 'DXOMARK', year: '2025', x: 0.76, y: 0.25, text: 'Portrait noise and texture scores; the paper won Best Student Paper at EI 2026.' },
    { name: 'CIAI thesis', year: '2026', x: 0.88, y: 0.13, text: 'MSc thesis: material-luminance variation fell by 39% in a matched ablation.' }
  ];

  function el(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) { if (Object.prototype.hasOwnProperty.call(attrs, k)) { e.setAttribute(k, attrs[k]); } }
    if (parent) { parent.appendChild(e); }
    return e;
  }

  // Seeded random so the star field does not jump on every resize.
  function rng(seed) {
    var s = seed;
    return function () { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  }

  // Map contour lines reborn as gravity rings around a planet.
  function rings(g, cx, cy, r0, n, skew, scale) {
    for (var i = 1; i <= n; i++) {
      var r = (r0 + i * 18) * scale, d = '';
      for (var j = 0; j <= 60; j++) {
        var a = j / 60 * Math.PI * 2;
        var k = r * (1 + 0.06 * Math.sin(3 * a + skew) + 0.04 * Math.sin(5 * a + skew * 2));
        d += (j ? 'L' : 'M') + (cx + k * Math.cos(a) * 1.4).toFixed(1) + ' ' + (cy + k * Math.sin(a)).toFixed(1);
      }
      el('path', { d: d + 'Z', fill: 'none', stroke: 'var(--ink)', 'stroke-width': i % 3 ? 0.6 : 1.1, opacity: (0.12 + 0.015 * (n - i)).toFixed(3) }, g);
    }
  }

  function planet(g, cx, cy, r, fill) {
    el('circle', { cx: cx, cy: cy, r: r, fill: fill, stroke: 'var(--ink)', 'stroke-width': 1.8 }, g);
    el('path', { d: 'M' + (cx - r) + ' ' + cy + ' a' + r + ' ' + r + ' 0 0 0 ' + 2 * r + ' 0 a' + r + ' ' + (r * 0.55) + ' 0 0 1 ' + (-2 * r) + ' 0', fill: '#000', opacity: 0.18 }, g);
  }

  function show(i) { tip.textContent = STOPS[i].name + ', ' + STOPS[i].year + ': ' + STOPS[i].text; tip.classList.add('on'); }
  function hide() { tip.textContent = DEFAULT_TIP; tip.classList.remove('on'); }

  var drawn = false;

  function draw() {
    var w = svg.clientWidth, h = svg.clientHeight;
    if (!w || !h) { return; }
    while (svg.firstChild) { svg.removeChild(svg.firstChild); }
    svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
    var rnd = rng(11), sc = Math.min(1, w / 560), small = w < 460;

    var n = Math.round(w * h / 2600);
    for (var i = 0; i < n; i++) {
      var st = el('circle', { cx: (rnd() * w).toFixed(1), cy: (rnd() * h).toFixed(1), r: (rnd() * 1.4 + 0.3).toFixed(2), fill: i % 11 ? 'var(--ink)' : 'var(--gold)', opacity: (0.2 + rnd() * 0.55).toFixed(2) }, svg);
      if (!reduce && i % 7 === 0) { st.style.animation = 'sky-twinkle ' + (2 + rnd() * 3).toFixed(1) + 's ease-in-out ' + (rnd() * 3).toFixed(1) + 's infinite'; }
    }

    var bg = el('g', {}, svg);
    rings(bg, w * 0.90, h * 0.58, 26, 6, 1.3, sc); planet(bg, w * 0.90, h * 0.58, 30 * sc, 'var(--accent)');
    rings(bg, w * 0.53, h * 0.91, 20, 5, 2.1, sc); planet(bg, w * 0.53, h * 0.91, 22 * sc, '#F1ABC4');
    el('circle', { cx: w * 0.73, cy: h * 0.80, r: 11 * sc, fill: 'var(--gold)', stroke: 'var(--ink)', 'stroke-width': 1.4 }, bg);

    var P = STOPS.map(function (s) { return [s.x * w, s.y * h]; });
    var d = 'M' + P[0][0].toFixed(1) + ' ' + P[0][1].toFixed(1);
    for (var p = 1; p < P.length; p++) {
      var a = P[p - 1], b = P[p];
      d += ' Q' + ((a[0] + b[0]) / 2 + 24 * sc).toFixed(1) + ' ' + ((a[1] + b[1]) / 2 + 16 * sc).toFixed(1) + ' ' + b[0].toFixed(1) + ' ' + b[1].toFixed(1);
    }
    el('path', { d: d, fill: 'none', stroke: 'var(--ink)', 'stroke-width': 1.1, opacity: 0.25, 'stroke-dasharray': '3 7' }, svg);
    var route = el('path', { d: d, fill: 'none', stroke: 'var(--gold)', 'stroke-width': 2.6, 'stroke-linecap': 'round' }, svg);
    // Draw the route once on first load only, not on every resize.
    if (!reduce && !drawn) {
      var len = route.getTotalLength();
      route.style.strokeDasharray = len;
      route.style.strokeDashoffset = len;
      route.getBoundingClientRect();
      route.style.transition = 'stroke-dashoffset 1.4s ease-out';
      route.style.strokeDashoffset = 0;
    }
    drawn = true;

    STOPS.forEach(function (s, k) {
      var x = P[k][0], y = P[k][1], last = k === STOPS.length - 1, right = k <= 3;
      var g = el('g', { tabindex: 0, role: 'button', 'aria-label': s.name + ', ' + s.year + '. ' + s.text, class: 'sky-stop' }, svg);
      if (last) {
        el('circle', { cx: x, cy: y, r: 24, fill: 'var(--gold)', opacity: 0.14 }, g);
        el('circle', { cx: x, cy: y, r: 15, fill: 'var(--gold)', opacity: 0.22 }, g);
      }
      el('circle', { cx: x, cy: y, r: 20, fill: 'transparent' }, g);
      el('circle', { cx: x, cy: y, r: last ? 8 : 5.5, fill: last ? 'var(--gold)' : 'var(--ink)', stroke: 'var(--bg)', 'stroke-width': 2 }, g);
      var tx = x + (right ? 12 : -16), anchor = right ? 'start' : 'end';
      var labelY = y + (right ? 14 : -12);
      var t = el('text', { x: tx, y: labelY, 'text-anchor': anchor, class: last ? 'sky-name sky-top' : 'sky-name' }, g);
      t.textContent = s.name;
      var yr = el('text', { x: tx, y: labelY + (small ? 15 : 17), 'text-anchor': anchor, class: 'sky-year' }, g);
      yr.textContent = s.year;
      g.addEventListener('mouseenter', function () { show(k); });
      g.addEventListener('focus', function () { show(k); });
      g.addEventListener('click', function () { show(k); });
      g.addEventListener('mouseleave', hide);
      g.addEventListener('blur', hide);
      g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); show(k); } });
    });
  }

  try {
    if ('ResizeObserver' in window) {
      var skyObserver = new ResizeObserver(function () { draw(); });
      skyObserver.observe(svg);
    } else {
      draw();
      window.addEventListener('resize', draw);
    }
  } catch (err) {
    // Leave the panel empty; the hero text and links do not depend on it.
    if (window.console) { console.warn('cosmic-hero: sky not drawn:', err); }
  }
})();
