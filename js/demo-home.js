/* Home page draft: the eye, the image comparisons and the demo film.
   The eye drawing is one image with a hole where the iris goes. Behind the hole sits one of
   Khang's photos, and the pupil shows that photo after a small filter computed here in the
   browser. No model runs on this page. */
(function () {
  'use strict';

  var root = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var $ = function (id) { return document.getElementById(id); };
  root.classList.add('js');

  /* ---------- Pause motion: same stored choice as the rest of the site ---------- */
  var motion = $('motion'), still = false;
  function readStill() {
    still = reduce.matches;
    try { still = still || localStorage.getItem('pauseMotion') === 'yes'; } catch (e) { /* private mode: keep the system setting */ }
    setStill(still);
  }
  function setStill(value) {
    still = value;
    root.classList.toggle('still', still);
    motion.hidden = reduce.matches;
    motion.textContent = still ? 'Play motion' : 'Pause motion';
    wake();
  }
  motion.addEventListener('click', function () {
    var next = !still;
    try { localStorage.setItem('pauseMotion', next ? 'yes' : 'no'); } catch (e) { /* the choice then lasts for this page only */ }
    setStill(next);
  });
  reduce.addEventListener('change', readStill);
  window.addEventListener('pageshow', readStill);
  window.addEventListener('storage', readStill);

  /* ---------- The eye ---------- */
  // Hole in the drawing (centre x, centre y, radius), measured by fitting a circle to it.
  // Units: fractions of the image width.
  var hole = $('eye-canvas').dataset.hole.split(' ').map(Number);
  var HOLE = { x: hole[0], y: hole[1], r: hole[2] };
  // look: points worth a glance, in photo coordinates from 0 to 1.
  var SCENES = {
    'ha-giang': { place: 'H\u00e0 Giang, Vietnam', look: [[.6, .5], [.4, .42], [.62, .66], [.44, .6]] },
    'gjovik-lake': { place: 'Lake Mj\u00f8sa, Norway', look: [[.5, .45], [.4, .36], [.6, .64], [.42, .62]] },
    'vinh': { place: 'Vinh, Vietnam', look: [[.48, .42], [.42, .64], [.62, .62], [.52, .54]] }
  };
  var NOTES = {
    edges: ['A Sobel filter marks where brightness changes sharply.'],
    copies: ['Each tile is replaced by its closest match elsewhere in this photo.', '#memory', 'Do generators copy training images?'],
    surface: ['A simple filter evens out light and shade. It cannot tell a dark surface from a shadow.', '#ciai', 'My thesis works on that'],
    noise: ['The photo minus a smoothed copy, 5 times stronger: noise, texture and edges.', '#deqa', 'Scoring noise and texture apart']
  };
  var N = 480; // working size of the filtered photo
  var canvas = $('eye-canvas'), g = canvas.getContext('2d');
  var art = null, scene = '', wanted = '', mode = 'edges', photo = null, before = null, fade = 1, cache = {}, base = null;
  var gaze = { x: .56, y: .48 }, goal = { x: .56, y: .48 };
  var lastTouch = 0, nextGlance = 0, glance = 0, raf = 0, visible = true, W = 0, H = 0;

  function sheet(n) { var c = document.createElement('canvas'); c.width = c.height = n; return c; }

  function boxBlur(src, r) {
    // Running mean along rows, then columns.
    var tmp = new Float32Array(N * N), out = new Float32Array(N * N), a, b, i, s;
    for (a = 0; a < N; a++) {
      s = 0;
      for (i = -r; i <= r; i++) { s += src[a * N + Math.min(N - 1, Math.max(0, i))]; }
      for (b = 0; b < N; b++) { tmp[a * N + b] = s / (2 * r + 1); s += src[a * N + Math.min(N - 1, b + r + 1)] - src[a * N + Math.max(0, b - r)]; }
    }
    for (b = 0; b < N; b++) {
      s = 0;
      for (i = -r; i <= r; i++) { s += tmp[Math.min(N - 1, Math.max(0, i)) * N + b]; }
      for (a = 0; a < N; a++) { out[a * N + b] = s / (2 * r + 1); s += tmp[Math.min(N - 1, a + r + 1) * N + b] - tmp[Math.max(0, a - r) * N + b]; }
    }
    return out;
  }

  function luminance(d) {
    var y = new Float32Array(N * N);
    for (var i = 0; i < y.length; i++) { y[i] = .2126 * d[4 * i] + .7152 * d[4 * i + 1] + .0722 * d[4 * i + 2]; }
    return y;
  }

  var FILTERS = {
    edges: function (d, o) {
      var y = boxBlur(luminance(d), 1);
      for (var a = 1; a < N - 1; a++) {
        for (var b = 1; b < N - 1; b++) {
          var i = a * N + b;
          var dx = y[i - N + 1] + 2 * y[i + 1] + y[i + N + 1] - y[i - N - 1] - 2 * y[i - 1] - y[i + N - 1];
          var dy = y[i + N - 1] + 2 * y[i + N] + y[i + N + 1] - y[i - N - 1] - 2 * y[i - N] - y[i - N + 1];
          var v = Math.min(1, Math.hypot(dx, dy) / 210);
          o[4 * i] = 8 + 240 * v; o[4 * i + 1] = 14 + 222 * v; o[4 * i + 2] = 20 + 180 * v;
        }
      }
    },
    surface: function (d, o) {
      var y = luminance(d), light = boxBlur(boxBlur(y, 13), 13);
      for (var i = 0; i < y.length; i++) {
        var k = 150 / (light[i] + 8);
        for (var c = 0; c < 3; c++) { o[4 * i + c] = d[4 * i + c] * k; }
      }
    },
    noise: function (d, o) {
      for (var c = 0; c < 3; c++) {
        var p = new Float32Array(N * N), i;
        for (i = 0; i < p.length; i++) { p[i] = d[4 * i + c]; }
        var s = boxBlur(p, 2);
        for (i = 0; i < p.length; i++) { o[4 * i + c] = 118 + 5 * (p[i] - s[i]); }
      }
    },
    copies: function (d, o) {
      // Closest match by mean colour in a 4 x 4 grid; the tile's own neighbourhood is excluded.
      var T = 24, q = T / 4, far = 72, step = 6, cand = [], x, y, i, j, c;
      function describe(x0, y0) {
        var v = new Float32Array(48);
        for (var yy = 0; yy < T; yy++) {
          for (var xx = 0; xx < T; xx++) {
            var s = ((yy / q | 0) * 4 + (xx / q | 0)) * 3, k = ((y0 + yy) * N + x0 + xx) * 4;
            v[s] += d[k]; v[s + 1] += d[k + 1]; v[s + 2] += d[k + 2];
          }
        }
        return v;
      }
      for (y = 0; y <= N - T; y += step) { for (x = 0; x <= N - T; x += step) { cand.push([x, y, describe(x, y)]); } }
      for (y = 0; y < N; y += T) {
        for (x = 0; x < N; x += T) {
          var me = describe(x, y), best = Infinity, pick = cand[0];
          for (i = 0; i < cand.length; i++) {
            c = cand[i];
            if (Math.abs(c[0] - x) < far && Math.abs(c[1] - y) < far) { continue; }
            var e = 0;
            for (j = 0; j < 48 && e < best; j++) { var t = me[j] - c[2][j]; e += t * t; }
            if (e < best) { best = e; pick = c; }
          }
          for (var yy = 0; yy < T; yy++) {
            for (var xx = 0; xx < T; xx++) {
              var a = ((y + yy) * N + x + xx) * 4, b = ((pick[1] + yy) * N + pick[0] + xx) * 4;
              o[a] = d[b]; o[a + 1] = d[b + 1]; o[a + 2] = d[b + 2];
            }
          }
        }
      }
    }
  };

  function filtered() {
    var key = scene + mode;
    if (!cache[key] && base) {
      var c = sheet(N), x = c.getContext('2d'), out = x.createImageData(N, N);
      FILTERS[mode](base.data, out.data);
      for (var i = 3; i < out.data.length; i += 4) { out.data[i] = 255; }
      x.putImageData(out, 0, 0);
      cache[key] = c;
    }
    return cache[key];
  }

  function disc(x, y, r) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); }

  function draw() {
    if (!W) { return; }
    g.clearRect(0, 0, W, H);
    var cx = HOLE.x * W, cy = HOLE.y * W, R = HOLE.r * W * 1.02;
    if (photo) {
      // The photo is a touch larger than the hole, so it can shift with the gaze.
      var P = R * 1.08, ox = cx - (gaze.x - .5) * R * .16, oy = cy - (gaze.y - .5) * R * .16;
      g.save(); disc(cx, cy, R); g.clip();
      if (before && fade < 1) { g.drawImage(before, ox - P, oy - P, 2 * P, 2 * P); }
      g.globalAlpha = fade; g.drawImage(photo, ox - P, oy - P, 2 * P, 2 * P); g.globalAlpha = 1;

      // Depth: a dark rim, and the shadow the upper lid throws on a wet surface.
      var rim = g.createRadialGradient(cx, cy, R * .74, cx, cy, R);
      rim.addColorStop(0, 'rgba(4,10,16,0)'); rim.addColorStop(.7, 'rgba(4,10,16,.34)'); rim.addColorStop(1, 'rgba(4,10,16,.9)');
      g.fillStyle = rim; g.fillRect(cx - R, cy - R, 2 * R, 2 * R);
      var shade = g.createLinearGradient(0, cy - R, 0, cy - R * .35);
      shade.addColorStop(0, 'rgba(4,10,16,.78)'); shade.addColorStop(1, 'rgba(4,10,16,0)');
      g.fillStyle = shade; g.fillRect(cx - R, cy - R, 2 * R, R);

      var px = cx + (gaze.x - .5) * 2 * R, py = cy + (gaze.y - .5) * 2 * R, pr = R * .52, view = filtered();
      if (view) {
        g.save(); disc(px, py, pr); g.clip();
        g.imageSmoothingEnabled = mode !== 'copies';
        g.drawImage(view, ox - P, oy - P, 2 * P, 2 * P);
        g.restore();
      }
      g.strokeStyle = 'rgba(4,10,16,.55)'; g.lineWidth = W * .009; disc(px, py, pr + W * .003); g.stroke();
      g.strokeStyle = '#e6d3ae'; g.lineWidth = Math.max(1, W * .0015); disc(px, py, pr); g.stroke();
      g.restore();
    }
    if (art) { g.drawImage(art, 0, 0, W, H); }
  }

  function showLab() {
    if (!$('lab')) { return; }
    if (!base) { return; }
    var k = (Math.min(N - 1, gaze.y * N | 0) * N + Math.min(N - 1, gaze.x * N | 0)) * 4;
    var rgb = [base.data[k], base.data[k + 1], base.data[k + 2]];
    var v = rgb.map(function (c) { c /= 255; return c > .04045 ? Math.pow((c + .055) / 1.055, 2.4) : c / 12.92; });
    var xyz = [(.4124 * v[0] + .3576 * v[1] + .1805 * v[2]) / .95047, .2126 * v[0] + .7152 * v[1] + .0722 * v[2], (.0193 * v[0] + .1192 * v[1] + .9505 * v[2]) / 1.08883]
      .map(function (t) { return t > .008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116; });
    $('swatch').style.background = 'rgb(' + rgb.join(',') + ')';
    $('lab').textContent = 'L* ' + Math.round(116 * xyz[1] - 16) + '  a* ' + Math.round(500 * (xyz[0] - xyz[1])) + '  b* ' + Math.round(200 * (xyz[1] - xyz[2]));
  }

  function frame(now) {
    raf = 0;
    if (!visible || document.hidden) { return; }
    if (!still && scene && now - lastTouch > 5000 && now > nextGlance) {
      var pts = SCENES[scene].look; glance = (glance + 1) % pts.length;
      goal.x = pts[glance][0]; goal.y = pts[glance][1]; nextGlance = now + 2800;
    }
    var ease = still ? 1 : .14;
    gaze.x += (goal.x - gaze.x) * ease; gaze.y += (goal.y - gaze.y) * ease;
    fade = still ? 1 : Math.min(1, fade + .05);
    draw(); showLab();
    if (!still) { raf = requestAnimationFrame(frame); }
  }
  function wake() { if (!raf && canvas) { raf = requestAnimationFrame(frame); } }

  function press(buttons, on) { buttons.forEach(function (b) { b.setAttribute('aria-pressed', String(b === on)); }); }
  var modeButtons = [].slice.call(document.querySelectorAll('[data-mode]')), sceneButtons = [].slice.call(document.querySelectorAll('button[data-scene]'));

  // Only the last photo asked for may land; slower earlier loads are dropped.
  function load(name) {
    wanted = name;
    var img = new Image();
    img.onload = function () {
      if (wanted !== name) { return; }
      before = photo; fade = photo ? 0 : 1; photo = img; scene = name; root.dataset.scene = name;
      var x = sheet(N).getContext('2d', { willReadFrequently: true });
      x.drawImage(img, 0, 0, N, N); base = x.getImageData(0, 0, N, N);
      goal.x = SCENES[name].look[0][0]; goal.y = SCENES[name].look[0][1];
      $('place').textContent = SCENES[name].place;
      press(sceneButtons, sceneButtons.filter(function (b) { return b.dataset.scene === name; })[0]);
      wake();
    };
    img.onerror = function () {
      if (wanted !== name) { return; }
      $('eye-note').textContent = photo ? 'That photo did not load, so the last one stays.' : 'The photo did not load.';
    };
    img.src = '/images/hero/' + name + '.jpg';
  }

  modeButtons.forEach(function (b) {
    b.addEventListener('click', function () {
      mode = b.dataset.mode; press(modeButtons, b);
      var n = NOTES[mode]; $('eye-note').textContent = n[0] + ' ';
      if (n[1]) { var a = document.createElement('a'); a.href = n[1]; a.textContent = n[2]; $('eye-note').append(a); }
      wake();
    });
  });
  sceneButtons.forEach(function (b) { b.addEventListener('click', function () { load(b.dataset.scene); }); });

  function lookAt(e) {
    var r = canvas.getBoundingClientRect(), R = r.width * HOLE.r;
    var x = (e.clientX - r.left - r.width * HOLE.x) / (2 * R), y = (e.clientY - r.top - r.width * HOLE.y) / (2 * R), d = Math.hypot(x, y);
    if (d > .2) { x *= .2 / d; y *= .2 / d; }          // keep the whole pupil inside the iris
    goal.x = .5 + x; goal.y = .5 + y; lastTouch = performance.now(); wake();
  }
  $('hero').addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse' || e.target === canvas) { lookAt(e); } });
  canvas.addEventListener('pointerdown', lookAt);

  function size() {
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    W = canvas.width = Math.round(canvas.clientWidth * dpr); H = canvas.height = Math.round(canvas.clientHeight * dpr); wake();
  }
  new ResizeObserver(size).observe(canvas);
  new IntersectionObserver(function (e) { visible = e[0].isIntersecting; if (visible) { wake(); } }).observe(canvas);
  document.addEventListener('visibilitychange', wake);
  var drawing = new Image();
  drawing.onload = function () { art = drawing; wake(); };
  drawing.onerror = function () { console.warn('demo-home.js: eye drawing did not load; the photo is shown alone'); };
  drawing.src = canvas.dataset.art;
  readStill();
  load('ha-giang');
})();
