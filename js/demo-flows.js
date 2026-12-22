/* Workflow demos for the OCR, CV-JD Matching, Viettel and Pionero cards.
   Mounts into <div class="demo" data-demo="ocr|cvjd|viettel|pionero">; anything inside
   (the fallback image) is replaced, and put back if the demo cannot be built.
   Plain JS + inline SVG, no dependencies.

   Each demo is a list of timed steps. render(t) rebuilds the whole frame for any time t,
   so playing, pausing, resizing and reduced motion (t = end) share one code path.
   The loop runs only while the demo is on screen and the tab is visible. */
(function () {
  'use strict';

  var NS = 'http://www.w3.org/2000/svg';

  var WIDE_MIN = 560;
  var WIDE_MAX = 720;
  var uidCount = 0;
  var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

  function reducedMotion() { return document.documentElement.classList.contains('still') || !!(mq && mq.matches); }
  function clamp01(p) { return p < 0 ? 0 : (p > 1 ? 1 : p); }
  function easeOut(p) { return 1 - Math.pow(1 - p, 3); }
  function r1(v) { return Math.round(v * 10) / 10; }
  function warn(msg) { if (window.console) console.warn('[demo-flows] ' + msg); }

  /* ---------- Batched writes ----------
     Steps call put(); flush() then touches the DOM only where a value really changed.
     Keys starting with "." are class names (value = on/off). */
  var dirty = [];
  function put(node, key, val) {
    var next = node._dfNext || (node._dfNext = {});
    next[key] = val;
    if (!node._dfDirty) { node._dfDirty = true; dirty.push(node); }
  }
  function flush() {
    for (var i = 0; i < dirty.length; i++) {
      var n = dirty[i], next = n._dfNext, cur = n._dfCur || (n._dfCur = {});
      for (var k in next) {
        if (cur[k] === next[k]) continue;
        cur[k] = next[k];
        if (k.charAt(0) === '.') n.classList.toggle(k.slice(1), !!next[k]);
        else n.setAttribute(k, next[k]);
      }
      n._dfNext = {};
      n._dfDirty = false;
    }
    dirty.length = 0;
  }

  // Hand-drawn line for handwriting and text placeholders
  function squiggle(x0, x1, y, seed) {
    var d = 'M' + x0 + ' ' + y, x = x0, i = 0, s = seed;
    while (x < x1 - 1) {
      s = (s * 9301 + 49297) % 233280;
      var w = 5 + (s / 233280) * 5, nx = Math.min(x1, x + w);
      var a = (i % 2 ? 1 : -1) * (2 + (s % 3) * 0.7);
      d += ' Q' + r1(x + (nx - x) / 2) + ' ' + r1(y + a) + ' ' + r1(nx) + ' ' + y;
      x = nx; i++;
    }
    return d;
  }

  /* ---------- Scene: builds the SVG and holds the timeline ---------- */
  function Scene(svg, uid, sx) {
    this.svg = svg; this.uid = uid; this.sx = sx || 1;
    this.resets = []; this.steps = []; this.total = 0;
    this.measureFailed = false;
    var defs = this.el('defs', {}, svg);
    var mk = this.el('marker', { id: uid + '-arr', viewBox: '0 0 10 10', refX: 9, refY: 5,
      markerWidth: 8, markerHeight: 8, markerUnits: 'userSpaceOnUse', orient: 'auto' }, defs);
    this.el('path', { d: 'M1 1 L9 5 L1 9', 'class': 'df-arrow' }, mk);
    this.layer = this.el('g', {}, svg);
    this.top = this.el('g', {}, svg);
    this.dot = this.el('circle', { r: 4, cx: -20, cy: -20, 'class': 'df-dot', opacity: 0 }, this.top);
    this.base(this.dot, 'opacity', 0);
  }
  var P = Scene.prototype;

  /* Layouts are drawn for 560 wide; a wider box stretches x only, so text and circles keep
     their size and the boxes and gaps get wider. */
  var XKEYS = { x: 1, cx: 1, width: 1 };
  function stretchPath(d, sx) {
    return d.replace(/([MLQHV])([^MLQHV]*)/g, function (m, cmd, args) {
      var v = args.trim().split(/[\s,]+/);
      for (var i = 0; i < v.length; i++) {
        if (cmd === 'H' || (cmd !== 'V' && i % 2 === 0)) v[i] = r1(parseFloat(v[i]) * sx);
      }
      return cmd + v.join(' ') + ' ';
    }).trim();
  }
  P.X = function (x) { return r1(x * this.sx); };
  P.el = function (tag, attrs, parent) {
    var n = document.createElementNS(NS, tag), sx = this.sx;
    for (var k in attrs) {
      var v = attrs[k];
      if (v === undefined || v === null) continue;
      if (sx !== 1 && tag !== 'marker' && tag !== 'svg') {
        if (XKEYS[k]) v = r1(v * sx);
        else if (k === 'd' && !(parent && parent.tagName === 'marker')) v = stretchPath(v, sx);
      }
      n.setAttribute(k, v);
    }
    (parent || this.layer).appendChild(n);
    return n;
  };
  P.g = function (cls, parent) { return this.el('g', { 'class': cls }, parent); };
  P.text = function (x, y, str, cls, anchor, parent) {
    var t = this.el('text', { x: x, y: y, 'class': 'df-t' + (cls ? ' ' + cls : ''),
      'text-anchor': anchor || 'start' }, parent);
    t.textContent = str;
    return t;
  };
  P.rect = function (b, cls, parent, rx) {
    return this.el('rect', { x: b[0], y: b[1], width: b[2], height: b[3],
      rx: rx == null ? 8 : rx, 'class': cls }, parent);
  };
  P.path = function (d, cls, parent) { return this.el('path', { d: d, 'class': cls }, parent); };
  P.base = function (node, key, val) { this.resets.push(function () { put(node, key, val); }); };

  /* A box with a label. o.top puts the label at the top left (panels); o.sub adds a
     muted second line; o.cls adds classes (df-opt = dashed, optional step; r-model,
     r-code, r-out, r-note, r-infra = the role fill it takes when lit). */
  P.node = function (b, label, sub, o) {
    o = o || {};
    var g = this.g('df-node' + (o.cls ? ' ' + o.cls : ''), o.parent);
    this.rect(b, 'df-box', g, o.rx);
    var n = { g: g, x: b[0], y: b[1], w: b[2], h: b[3], cx: b[0] + b[2] / 2, cy: b[1] + b[3] / 2,
      r: b[0] + b[2], b: b[1] + b[3] };
    if (o.top) {
      this.text(n.x + 12, n.y + 20, label, 'b', 'start', g);
    } else if (sub) {
      this.text(n.cx, n.cy - 3, label, 'b', 'middle', g);
      this.text(n.cx, n.cy + 14, sub, 'm', 'middle', g);
    } else if (label) {
      this.text(n.cx, n.cy + 4.5, label, 'b', 'middle', g);
    }
    this.resets.push(function () { put(g, '.is-on', false); });
    return n;
  };
  P.chip = function (b, label, role) {
    var n = this.node(b, null, null, { cls: 'df-chip' + (role ? ' ' + role : ''), rx: b[3] / 2 });
    this.text(n.cx, n.cy + 4.5, label, '', 'middle', n.g);
    return n;
  };

  P.len = function (path) {
    var L = 0;
    try { L = path.getTotalLength(); } catch (e) { L = 0; }
    if (!(L > 0)) { this.measureFailed = true; return 0; }
    return L;
  };
  /* Prepare a path for draw-in; it starts hidden on every loop. */
  P.dashable = function (path) {
    var L = this.len(path);
    if (!L) return 0;
    var D = Math.ceil(L) + 1;
    path.setAttribute('stroke-dasharray', D + ' ' + D);
    this.base(path, 'stroke-dashoffset', D);
    return D;
  };
  /* A connection: a faint base line (with arrow) plus a cyan copy that fills in as
     the dot passes. o.ghost hides the base line (the caller draws its own). */
  P.track = function (d, o) {
    o = o || {};
    var base = this.path(d, o.ghost ? 'df-ghost' : ('df-track' + (o.dash ? ' df-dash' : '')));
    if (!o.ghost && !o.noArrow) base.setAttribute('marker-end', 'url(#' + this.uid + '-arr)');
    var lit = this.path(d, 'df-lit');
    return { base: base, lit: lit, len: this.len(base), dl: this.dashable(lit) };
  };

  /* ---------- Timeline ---------- */
  P.step = function (dur, fn) { this.steps.push({ s: this.total, d: dur, fn: fn }); this.total += dur; };
  P.wait = function (ms) { this.total += ms; };
  P.render = function (t) {
    var i, st;
    for (i = 0; i < this.resets.length; i++) this.resets[i]();
    for (i = 0; i < this.steps.length; i++) {
      st = this.steps[i];
      if (t < st.s) break;
      var raw = st.d ? clamp01((t - st.s) / st.d) : 1;
      st.fn(easeOut(raw), raw);
    }
    flush();
  };

  /* The dot moves along a track and the track lights up behind it. o.back = reverse. */
  P.travel = function (tr, dur, o) {
    o = o || {};
    var dot = this.dot, back = !!o.back;
    this.step(dur, function (e) {
      if (!back && tr.dl) put(tr.lit, 'stroke-dashoffset', r1(tr.dl * (1 - e)));
      if (e < 1 && tr.len) {
        var pt = tr.base.getPointAtLength((back ? 1 - e : e) * tr.len);
        put(dot, 'cx', r1(pt.x)); put(dot, 'cy', r1(pt.y)); put(dot, 'opacity', 1);
      } else {
        put(dot, 'opacity', 0);
      }
    });
  };
  /* Park the dot at the end of a track (a job waiting). */
  P.park = function (tr, dur) {
    var dot = this.dot;
    this.step(dur, function () {
      if (!tr.len) return;
      var pt = tr.base.getPointAtLength(0);
      put(dot, 'cx', r1(pt.x)); put(dot, 'cy', r1(pt.y)); put(dot, 'opacity', 1);
    });
  };
  P.on = function (n, dur, cls) {
    var g = n.g || n, key = '.' + (cls || 'is-on');
    this.step(dur || 0, function () { put(g, key, true); });
  };
  P.cls = function (node, cls, val, dur) {
    var key = '.' + cls;
    this.step(dur || 0, function () { put(node, key, val); });
  };
  /* Draw one or many paths in; many paths are drawn one after the other within dur. */
  P.draw = function (paths, dur) {
    paths = [].concat(paths);
    var Ls = [], n = paths.length, i;
    for (i = 0; i < n; i++) Ls[i] = this.dashable(paths[i]);
    this.step(dur, function (e, raw) {
      for (var j = 0; j < n; j++) {
        if (!Ls[j]) continue;
        var lp = n === 1 ? e : easeOut(clamp01(raw * n - j));
        put(paths[j], 'stroke-dashoffset', r1(Ls[j] * (1 - lp)));
      }
    });
  };
  /* Fade one or many elements in, one after the other. */
  P.reveal = function (els, dur) {
    els = [].concat(els);
    var n = els.length, i;
    for (i = 0; i < n; i++) this.base(els[i], 'opacity', 0);
    this.step(dur || 0, function (e, raw) {
      for (var j = 0; j < n; j++) {
        var lp = n === 1 ? e : easeOut(clamp01(raw * n - j));
        put(els[j], 'opacity', Math.round(lp * 100) / 100);
      }
    });
  };
  P.hide = function (els, dur) {
    els = [].concat(els);
    this.step(dur || 0, function (e) {
      for (var j = 0; j < els.length; j++) put(els[j], 'opacity', Math.round((1 - e) * 100) / 100);
    });
  };

  /* Small shared drawings */
  P.doc = function (b, back) {
    var g = this.g('df-doc');
    if (back) this.path('M' + (b[0] + 6) + ' ' + (b[1] - 6) + ' H' + (b[0] + b[2] + 6) +
      ' V' + (b[1] + b[3] - 6), 'df-line', g);
    this.rect(b, 'df-line', g, 3);
    for (var i = 0; i < 3; i++) {
      var y = b[1] + 12 + i * 9;
      this.path('M' + (b[0] + 7) + ' ' + y + ' H' + (b[0] + b[2] - 7 - (i === 2 ? 8 : 0)), 'df-line', g);
    }
    return g;
  };
  P.check = function (x, y, parent) {
    return this.path('M' + (x - 5) + ' ' + y + ' L' + (x - 1.5) + ' ' + (y + 4) + ' L' + (x + 5) +
      ' ' + (y - 4), 'df-check', parent);
  };
  P.person = function (cx, cy, parent) {
    return [
      this.el('circle', { cx: cx, cy: cy, r: 12, 'class': 'df-ink' }, parent),
      this.path('M' + (cx - 22) + ' ' + (cy + 44) + ' Q' + (cx - 21) + ' ' + (cy + 20) + ' ' + cx + ' ' +
        (cy + 20) + ' Q' + (cx + 21) + ' ' + (cy + 20) + ' ' + (cx + 22) + ' ' + (cy + 44), 'df-ink', parent)
    ];
  };

  /* ================= OCR: handwritten form reader =================
     Sources: demos-brief OCR line and facts.md section 5 (crop, second check, retry queues, breaker). */
  var VALS = [62, 88, 50, 96, 70, 58, 84, 66, 92, 54, 78, 46, 100, 72];
  var UNSURE = 8; // index of the field that goes to the second check

  function buildOcr(S, W) {
    var c = W ? {
      formLab: [54, 30], form: [12, 44, 84, 132], rowStep: 16, row0: 32, band: [22, 14],
      q: [112, 88, 76, 44], fq: 'M96 110 H112',
      cr: [204, 88, 80, 44], qc: 'M188 110 H204',
      brk: { x: 304, y: 110, dir: 'h', a: 'M284 110 H294', b: 'M314 110 H324', ghost: 'M284 110 H324',
        lab: [304, 66, 'middle'], tie: 'M304 72 V100' },
      m: [324, 80, 100, 60], mp: 'M424 110 H436',
      lane: [12, 190, 288, 60], laneTitle: [288, 207],
      qs: [[22, 216, 48, 24], [76, 216, 62, 24], [144, 216, 46, 24], [204, 216, 84, 24]],
      retry: 'M150 132 V200 H46 V216',
      panel: [436, 16, 108, 226], prow0: 52, pstep: 13.4, valMax: 56,
      scLab: [300, 262, 'start'], ifLab: [426, 262, 'middle'],
      rr: [440, 270, 104, 44], rv: [300, 270, 112, 44], sv: [184, 270, 100, 44],
      toRr: function (y) { return 'M538 ' + y + ' H552 V292 H544'; },
      rrRv: 'M440 292 H412', rvSv: 'M300 292 H284'
    } : {
      formLab: [58, 20], form: [12, 30, 92, 104], rowStep: 12, row0: 28, band: [20, 10],
      q: [128, 64, 160, 44], fq: 'M104 86 H128',
      cr: [12, 250, 276, 44], qc: 'M264 108 V250',
      brk: { x: 264, y: 314, dir: 'v', a: 'M264 294 V304', b: 'M264 324 V334', ghost: 'M264 294 V334',
        lab: [252, 318, 'end'] },
      m: [12, 334, 276, 48], mp: 'M96 382 V402',
      lane: [12, 146, 228, 90], laneTitle: [228, 164],
      qs: [[22, 172, 48, 24], [76, 172, 62, 24], [144, 172, 46, 24], [22, 202, 84, 24]],
      retry: 'M150 108 V138 H46 V172',
      panel: [12, 402, 160, 222], prow0: 438, pstep: 13.2, valMax: 100,
      scLab: [200, 446, 'start'], ifLab: [237, 515, 'end'],
      rr: [200, 454, 88, 44], rv: [200, 524, 88, 44], sv: [200, 588, 88, 36],
      toRr: function (y) { return 'M166 ' + y + ' H188 V476 H200'; },
      rrRv: 'M244 498 V524', rvSv: 'M244 568 V588'
    };
    var tFq = S.track(c.fq), tQc = S.track(c.qc);
    var tRetry = S.track(c.retry, { dash: true, noArrow: true });
    var k = c.brk;
    S.path(k.a, 'df-track');
    S.path(k.b, 'df-track').setAttribute('marker-end', 'url(#' + S.uid + '-arr)');
    var tQm = S.track(k.ghost, { ghost: true });
    var tMp = S.track(c.mp);
    var rowY = function (i) { return r1(c.panel[1] + (c.prow0 - c.panel[1]) + i * c.pstep); };
    var uy = rowY(UNSURE);
    var tRr = S.track(c.toRr(uy));
    var tRv = S.track(c.rrRv);
    var tSv = S.track(c.rvSv);
    var f = c.form;
    S.text(c.formLab[0], c.formLab[1], 'Handwritten form', 'b', 'middle');
    S.rect(f, 'df-paper', null, 6);
    S.path('M' + (f[0] + 10) + ' ' + (f[1] + 14) + ' H' + (f[0] + 46), 'df-line df-thick');
    var ink = [], fieldBox = [];
    for (var i = 0; i < 6; i++) {
      var y = f[1] + c.row0 + i * c.rowStep;
      S.path('M' + (f[0] + 10) + ' ' + y + ' H' + (f[0] + 22), 'df-line');
      ink.push(S.path(squiggle(f[0] + 28, f[0] + f[2] - 10 - (i % 3) * 8, y - 1, 11 + i * 7), 'df-ink'));
      fieldBox.push(S.rect([f[0] + 6, y - 7, f[2] - 12, 12], 'df-ground', null, 2));
    }
    // Header and footer: greyed out when the crop step trims them away
    var cut = [
      S.rect([f[0] + 1, f[1] + 1, f[2] - 2, c.band[0] - 1], 'df-cut', null, 0),
      S.rect([f[0] + 1, f[1] + f[3] - c.band[1], f[2] - 2, c.band[1] - 1], 'df-cut', null, 0)
    ];

    var q = S.node(c.q, 'Queue', 'RabbitMQ', { cls: 'r-infra' });
    var cr = W ? S.node(c.cr, 'Crop', 'top, bottom', { cls: 'r-code' }) : S.node(c.cr, 'Crop header and footer', null, { cls: 'r-code' });
    var lab = k.lab;
    S.text(lab[0], lab[1], 'Redis circuit breaker', '', lab[2]);
    if (k.tie) S.path(k.tie, 'df-line df-dash');
    var h = k.dir === 'h';
    var t1 = h ? [k.x - 10, k.y] : [k.x, k.y - 10], t2 = h ? [k.x + 10, k.y] : [k.x, k.y + 10];
    var lever = S.path('M' + t1[0] + ' ' + t1[1] + ' L' + t2[0] + ' ' + t2[1], 'df-lever');
    S.el('circle', { cx: t1[0], cy: t1[1], r: 2.5, 'class': 'df-pin' });
    S.el('circle', { cx: t2[0], cy: t2[1], r: 2.5, 'class': 'df-pin' });
    S.base(lever, 'transform', 'rotate(0 ' + S.X(t1[0]) + ' ' + t1[1] + ')');
    S.base(lever, '.is-on', false);
    var openAngle = h ? -35 : 35;

    var m = S.node(c.m, 'Qwen3-VL-8B', 'ground + read', { cls: 'r-model' });
    S.rect(c.lane, 'df-lane', null, 10);
    S.text(c.laneTitle[0], c.laneTitle[1], 'Retry queues', 'm', 'end');
    var qn = ['Short', 'Medium', 'Long', 'Dead letter'], qNodes = [];
    for (i = 0; i < 4; i++) qNodes.push(S.chip(c.qs[i], qn[i], 'r-note'));
    for (i = 0; i < 3; i++) {
      var A = c.qs[i], B = c.qs[i + 1];
      if (A[1] === B[1]) S.path('M' + (A[0] + A[2]) + ' ' + (A[1] + 12) + ' H' + B[0], 'df-track');
      else S.path('M' + (A[0] + A[2] / 2) + ' ' + (A[1] + A[3]) + ' V' + (A[1] + A[3] + 4) + ' H' +
        (B[0] + 20) + ' V' + B[1], 'df-track');
    }

    // Fields panel: 14 rows fill in one by one
    var pn = S.node(c.panel, '14 fields', null, { top: true, cls: 'r-out' });
    var vals = [], px = c.panel[0];
    for (i = 0; i < 14; i++) {
      var ry = rowY(i);
      S.path('M' + (px + 12) + ' ' + ry + ' H' + (px + 28), 'df-line');
      vals.push(S.path('M' + (px + 36) + ' ' + ry + ' H' + r1(px + 36 + VALS[i] / 100 * c.valMax), 'df-val'));
    }
    var flag = S.rect([px + 6, uy - 7, c.panel[2] - 12, 14], 'df-flag', null, 4);
    var okMark = S.check(c.panel[0] + c.panel[2] - 14, uy);
    S.text(c.scLab[0], c.scLab[1], 'Second check', 'm', c.scLab[2]);
    S.text(c.ifLab[0], c.ifLab[1], 'If unsure', 'm', c.ifLab[2]);
    var rr = S.node(c.rr, 'Re-read', 'by the model', { cls: 'r-model' });
    var rv = S.node(c.rv, 'Review', 'by a person', { cls: 'r-note' });
    var sv = S.node(c.sv, 'Saved', null, { cls: 'r-out' });

    S.base(vals[UNSURE], '.df-amber', false);
    S.base(flag, 'opacity', 0);
    S.wait(200);
    S.draw(ink, 600);
    S.travel(tFq, 450); S.on(q, 250);
    S.travel(tRetry, 450); S.on(qNodes[0], 250);
    S.travel(tRetry, 450, { back: true });
    S.travel(tQc, 350); S.on(cr, 200);
    S.reveal(cut, 350);
    S.step(300, function (e) {
      put(lever, 'transform', 'rotate(' + r1(openAngle * e) + ' ' + S.X(t1[0]) + ' ' + t1[1] + ')');
      put(lever, '.is-on', true);
    });
    S.park(tQm, 450);
    S.step(300, function (e) {
      put(lever, 'transform', 'rotate(' + r1(openAngle * (1 - e)) + ' ' + S.X(t1[0]) + ' ' + t1[1] + ')');
      put(lever, '.is-on', true);
    });
    S.travel(tQm, 450); S.on(m, 250);
    S.reveal(fieldBox, 600);
    S.travel(tMp, 350); S.on(pn);
    for (i = 0; i < 14; i++) S.draw(vals[i], 120);
    S.reveal(flag, 300); S.cls(vals[UNSURE], 'df-amber', true);
    S.travel(tRr, 600); S.on(rr, 250);
    S.travel(tRv, 350); S.on(rv, 250);
    S.reveal(okMark, 300); S.hide(flag); S.cls(vals[UNSURE], 'df-amber', false);
    S.travel(tSv, 400); S.on(sv, 250);
  }

  /* ================= CV-JD Matching =================
     Order follows the public repo (backend/app): routes_cv.py upload + extraction, embeddings.py,
     matching.py (filters + pgvector search, 50/50 score, top_k 10), symbolic_scoring.py, reranking.py. */
  var PTS = [[0.12, 0.2], [0.3, 0.75], [0.42, 0.3], [0.48, 0.62], [0.62, 0.32], [0.68, 0.7],
    [0.75, 0.45], [0.88, 0.18], [0.9, 0.8], [0.2, 0.5], [0.58, 0.86], [0.36, 0.08]];
  var FILTERED = { 2: 1, 7: 1, 10: 1 };

  function buildCvjd(S, W) {
    var c = W ? {
      cv: [22, 28, 36, 46], cvLab: [[43, 92, 'middle'], [43, 108, 'middle']],
      job: [25, 124, 36, 46], jobLab: [43, 188, 'middle'],
      ex: [108, 74, 104, 48], cvEx: 'M64 50 H86 V92 H108', jobEx: 'M61 147 H86 V104 H108',
      sp: [232, 16, 164, 164], area: [244, 48, 140, 104], ring: 40,
      chips: [[232, 190, 78, 22], [318, 190, 78, 22]], es: 'M212 98 H232',
      ru: [416, 16, 132, 112], rows: [[428, 58], [428, 80], [428, 102]], sr: 'M396 72 H416',
      sc: [416, 236, 132, 60], bar: [428, 536, 278], rs: 'M482 128 V236',
      rk: [232, 226, 164, 80], rkSub: [244, 264], reason: [[244, 380, 284], [244, 330, 295]],
      sk: 'M416 266 H396',
      top: [12, 206, 196, 124], cols: [24, 116], top0: 246, topStep: 17, topLen: 70,
      kt: 'M232 266 H208'
    } : {
      cv: [16, 16, 32, 42], cvLab: [[66, 32, 'start'], [66, 50, 'start']],
      job: [168, 12, 32, 42], jobLab: [210, 38, 'start'],
      ex: [12, 80, 276, 44], cvEx: 'M32 58 V80', jobEx: 'M184 54 V80',
      sp: [12, 144, 276, 132], area: [24, 174, 252, 80], ring: 44,
      chips: [[12, 284, 78, 22], [98, 284, 78, 22]], es: 'M150 124 V144',
      ru: [12, 326, 276, 64], rows: [[24, 368], [100, 368], [196, 368]], sr: 'M232 276 V326',
      sc: [12, 410, 132, 60], bar: [24, 132, 452], rs: 'M78 390 V410',
      rk: [156, 410, 132, 60], rkSub: [168, 448], reason: [[168, 270, 460]],
      sk: 'M144 440 H156',
      top: [12, 490, 276, 100], cols: [24, 156], top0: 524, topStep: 14, topLen: 100,
      kt: 'M222 470 V490'
    };
    var i;
    var tCv = S.track(c.cvEx), tJob = S.track(c.jobEx), tEs = S.track(c.es), tSr = S.track(c.sr),
      tRs = S.track(c.rs), tSk = S.track(c.sk), tKt = S.track(c.kt);

    S.doc(c.cv, true);
    S.text(c.cvLab[0][0], c.cvLab[0][1], 'CVs', 'b', c.cvLab[0][2]);
    S.text(c.cvLab[1][0], c.cvLab[1][1], 'PDF, Word', 'm', c.cvLab[1][2]);
    S.doc(c.job, false);
    S.text(c.jobLab[0], c.jobLab[1], 'Job post', 'b', c.jobLab[2]);

    var ex = S.node(c.ex, 'Extract fields', 'LLM', { cls: 'r-model' });
    var sp = S.node(c.sp, 'Meaning space', null, { top: true, cls: 'r-code' });
    S.text(c.sp[0] + c.sp[2] - 12, c.sp[1] + c.sp[3] - 10, 'pgvector', 'm', 'end', sp.g);
    var a = c.area, jx = a[0] + 0.55 * a[2], jy = a[1] + 0.5 * a[3];
    var ring = S.el('circle', { cx: r1(jx), cy: r1(jy), r: c.ring, 'class': 'df-ring' });
    var pts = [], hits = [], dimmed = [];
    for (i = 0; i < PTS.length; i++) {
      var px = a[0] + PTS[i][0] * a[2], py = a[1] + PTS[i][1] * a[3];
      var pt = S.el('circle', { cx: r1(px), cy: r1(py), r: 4, 'class': 'df-pt' });
      pts.push(pt);
      if (FILTERED[i]) dimmed.push(pt);
      else if (Math.sqrt((px - jx) * (px - jx) + (py - jy) * (py - jy)) < c.ring - 4) hits.push(pt);
    }
    var job = S.el('circle', { cx: r1(jx), cy: r1(jy), r: 5.5, 'class': 'df-pt-job' });
    var kw = S.chip(c.chips[0], 'Keywords', 'r-code'), mn = S.chip(c.chips[1], 'Meaning', 'r-code');
    var ru = S.node(c.ru, 'Rule checks', null, { top: true, cls: 'r-code' });
    var rn = ['Skills', 'Languages', 'Experience'], ticks = [];
    for (i = 0; i < 3; i++) {
      var rx = c.rows[i][0], rc = c.rows[i][1];
      S.rect([rx, rc - 6, 12, 12], 'df-cb', ru.g, 3);
      ticks.push(S.check(rx + 6, rc, ru.g));
      S.text(rx + 20, rc + 4.5, rn[i], '', 'start', ru.g);
    }

    // Weighted score
    var sc = S.node(c.sc, 'Weighted score', null, { top: true, cls: 'r-code' });
    S.path('M' + c.bar[0] + ' ' + c.bar[2] + ' H' + c.bar[1], 'df-bar-track', sc.g);
    var bar = S.path('M' + c.bar[0] + ' ' + c.bar[2] + ' H' + r1(c.bar[0] + 0.78 * (c.bar[1] - c.bar[0])), 'df-bar', sc.g);
    var rk = S.node(c.rk, 'LLM rerank', null, { top: true, cls: 'df-opt r-model' });
    S.text(c.rkSub[0], c.rkSub[1], W ? 'Optional, with a reason' : 'Optional', 'm', 'start', rk.g);
    var reason = [];
    for (i = 0; i < c.reason.length; i++) {
      reason.push(S.path(squiggle(c.reason[i][0], c.reason[i][1], c.reason[i][2], 5 + i * 13), 'df-ink', rk.g));
    }

    // Top 10 shortlist: two columns of five
    var top = S.node(c.top, 'Top 10', null, { top: true, cls: 'r-out' });
    var rows = [];
    for (i = 0; i < 10; i++) {
      var col = c.cols[i < 5 ? 0 : 1], ty = c.top0 + (i % 5) * c.topStep;
      var rg = S.g('', top.g);
      S.el('circle', { cx: col + 3, cy: ty, r: 3, 'class': 'df-rank' }, rg);
      S.path('M' + (col + 12) + ' ' + ty + ' H' + (col + 12 + c.topLen - (i % 3) * 10), 'df-row', rg);
      rows.push(rg);
    }

    for (i = 0; i < dimmed.length; i++) { S.base(dimmed[i], 'opacity', 1); }
    for (i = 0; i < hits.length; i++) S.base(hits[i], '.is-hit', false);
    S.base(ring, 'r', 0); S.base(ring, 'opacity', 0);
    S.wait(200);
    S.travel(tCv, 450); S.travel(tJob, 450); S.on(ex, 250);
    S.travel(tEs, 400); S.on(sp);
    S.reveal(pts, 600); S.reveal(job, 250);
    S.on(kw, 250);
    S.step(400, function (e) { for (var j = 0; j < dimmed.length; j++) put(dimmed[j], 'opacity', r1(1 - 0.75 * e)); });
    S.on(mn, 250);
    S.step(600, function (e) { put(ring, 'opacity', 1); put(ring, 'r', r1(c.ring * e)); });
    S.step(250, function () { for (var j = 0; j < hits.length; j++) put(hits[j], '.is-hit', true); });
    S.travel(tSr, 400); S.on(ru);
    S.draw(ticks, 900);
    S.travel(tRs, 450); S.on(sc);
    S.draw(bar, 600);
    S.travel(tSk, 400); S.on(rk);
    S.draw(reason, 600);
    S.travel(tKt, 400); S.on(top);
    S.reveal(rows, 1000);
  }

  /* ================= Viettel: face-recognition serving prototype =================
     Sources: demos-brief Viettel line and facts.md section 5 (VHT flow, high level only).
     Khang's parts (Triton, load/unload, service discovery) keep a cyan outline. */
  function buildViettel(S, W) {
    var c = W ? {
      pill: [468, 6, 80, 26], frame: [8, 36, 544, 300], k8s: [20, 54],
      cam: [20, 66, 92, 44], det: [128, 66, 100, 44], rq: [244, 66, 88, 44], wk: [348, 66, 72, 44],
      ctx: ['M112 88 H128', 'M228 88 H244', 'M332 88 H348'],
      tri: [148, 128, 268, 140], triLab: [160, 260], par: [330, 256, 'middle'],
      bt: [160, 140, 80, 96], btLab: [[200, 160, 'middle'], [200, 176, 'middle']],
      sq: [[166, 200], [182, 200], [198, 200], [214, 200]], br: [162, 194, 68, 24],
      wb: 'M384 110 V124 H200 V140',
      cp: [[256, 144, 148, 40], [256, 196, 148, 40]],
      bIn: ['M230 206 H246 V164 H256', 'M230 206 H246 V216 H256'],
      toS: ['M404 164 H418 V174 H428', 'M404 216 H418 V174 H428'],
      se: [428, 150, 116, 48], id: [444, 214, 100, 32], si: 'M494 198 V214',
      repo: [20, 284, 124, 44], load: 'M144 306 H330 V268', loadLab: [230, 298, 'middle'],
      sd: [420, 284, 124, 44], reg: 'M416 258 H482 V284'
    } : {
      pill: [208, 6, 80, 26], frame: [6, 40, 288, 528], k8s: [18, 58],
      cam: [18, 68, 124, 44], det: [158, 68, 124, 44], rq: [18, 128, 124, 44], wk: [158, 128, 124, 44],
      ctx: ['M142 90 H158', 'M220 112 V120 H80 V128', 'M142 150 H158'],
      tri: [18, 196, 264, 156], triLab: [30, 216], par: [30, 286, 'start'],
      bt: [30, 226, 240, 44], btLab: [[42, 244, 'start'], [42, 260, 'start']],
      sq: [[170, 242], [188, 242], [206, 242], [224, 242]], br: [166, 236, 74, 24],
      wb: 'M220 172 V226',
      cp: [[30, 300, 114, 40], [156, 300, 114, 40]],
      bIn: ['M203 260 V294 H87 V300', 'M203 260 V294 H213 V300'],
      toS: ['M87 340 V372', 'M213 340 V372'],
      se: [18, 372, 264, 44], id: [90, 432, 120, 36], si: 'M150 416 V432',
      repo: [18, 488, 124, 44], load: 'M18 510 H11 V320 H18', loadLab: [18, 552, 'start'],
      sd: [158, 488, 124, 44], reg: 'M282 330 H289 V510 H282'
    };
    var i, j;
    var tCtx = [], tIn = [], tS = [];
    for (i = 0; i < 3; i++) tCtx.push(S.track(c.ctx[i]));
    var tWb = S.track(c.wb);
    for (i = 0; i < 2; i++) { tIn.push(S.track(c.bIn[i])); tS.push(S.track(c.toS[i])); }
    var tSi = S.track(c.si), tLoad = S.track(c.load, { dash: true }), tReg = S.track(c.reg, { dash: true });

    var pill = S.g('df-pill');
    S.rect(c.pill, 'df-pill-box', pill, 13);
    S.text(c.pill[0] + c.pill[2] / 2, c.pill[1] + 17.5, 'Prototype', 'b', 'middle', pill);
    S.rect(c.frame, 'df-frame', null, 14);
    S.text(c.k8s[0], c.k8s[1], 'Kubernetes', 'm');
    S.node(c.cam, 'Camera', 'stream', { cls: 'r-infra' });
    S.node(c.det, 'Face detector', 'DeepStream', { cls: 'r-model' });
    S.node(c.rq, 'Redis queue', null, { cls: 'r-infra' });
    S.node(c.wk, 'Worker', null, { cls: 'r-code' });
    S.node(c.se, 'Search server', 'GPU vector match', { cls: 'r-code' });
    S.node(c.id, 'Identity', null, { cls: 'r-out' });
    S.rect(c.tri, 'df-tri df-mine', null, 10);
    S.text(c.triLab[0], c.triLab[1], 'NVIDIA Triton', 'b');
    S.text(c.par[0], c.par[1], 'Parallel copies', 'm', c.par[2]);
    var bt = S.node(c.bt, null, null, { cls: 'r-code' });
    S.text(c.btLab[0][0], c.btLab[0][1], 'Dynamic', 'b', c.btLab[0][2], bt.g);
    S.text(c.btLab[1][0], c.btLab[1][1], 'batching', 'b', c.btLab[1][2], bt.g);
    var sqs = [];
    for (i = 0; i < 4; i++) sqs.push(S.rect([c.sq[i][0], c.sq[i][1], 12, 12], 'df-sq', null, 3));
    var bracket = S.rect(c.br, 'df-bracket', null, 5);
    var cp = [S.node(c.cp[0], 'Face features', 'ONNX', { cls: 'r-model' }), S.node(c.cp[1], 'Face features', 'ONNX', { cls: 'r-model' })];

    S.node(c.repo, 'Model repository', 'S3 storage', { cls: 'r-infra' });
    S.text(c.loadLab[0], c.loadLab[1], 'Load / unload while running', '', c.loadLab[2]);
    var sd = S.node(c.sd, 'Service discovery', null, { cls: 'df-mine r-infra' });

    for (i = 0; i < 4; i++) S.base(sqs[i], 'opacity', 0);
    S.base(bracket, 'opacity', 0);
    S.wait(200);
    for (i = 0; i < 3; i++) S.travel(tCtx[i], 300);
    for (j = 0; j < 2; j++) {
      if (j === 1) S.step(0, function () { put(bracket, 'opacity', 0); });
      for (i = 0; i < 4; i++) { S.travel(tWb, 240); S.reveal(sqs[i], 0); }
      S.on(bt);
      S.reveal(bracket, 250);
      S.hide(sqs.concat([bracket]), 0);
      S.travel(tIn[j], 350); S.on(cp[j], 200);
      S.travel(tS[j], 350);
      if (j === 0) S.travel(tSi, 250);
    }
    S.travel(tLoad, 600);
    S.travel(tLoad, 500, { back: true });
    S.travel(tReg, 500); S.on(sd, 200);
  }

  /* ================= Pionero: face check-in =================
     Sources: demos-brief Pionero line and facts.md section 5 (RTSP, classifier). Outlines only. */
  function buildPionero(S, W) {
    var c = W ? {
      cam: [12, 12], camLab: [38, 22],
      view: [12, 32, 220, 212], floor: 'M24 214 H220', door: [176, 96, 40, 118], knob: [208, 156],
      ppl: [[44, 150], [98, 124], [150, 150]], move: 6,
      yoloLab: [122, 266, 'middle'],
      fn: [256, 36, 116, 48], cl: [256, 112, 116, 48], tr: [256, 188, 116, 48], again: [314, 256, 'middle'],
      list: [396, 32, 152, 212], rows: [84, 118, 152], rowX: [416, 434, 510, 530],
      vf: 'M232 60 H256', fc: 'M314 84 V112', ft: 'M314 160 V188', tl: 'M372 212 H396'
    } : {
      cam: [12, 10], camLab: [38, 20],
      view: [12, 30, 276, 174], floor: 'M24 184 H276', door: [236, 76, 40, 108], knob: [268, 130],
      ppl: [[64, 108], [128, 96], [190, 116]], move: 10,
      yoloLab: [150, 226, 'middle'],
      fn: [12, 244, 128, 48], cl: [160, 244, 128, 48], tr: [160, 312, 128, 48], again: [150, 340, 'end'],
      list: [12, 392, 276, 112], rows: [438, 464, 490], rowX: [32, 50, 220, 250],
      vf: 'M76 204 V244', fc: 'M140 268 H160', ft: 'M224 292 V312', tl: 'M262 360 V392'
    };
    var i;
    var tVf = S.track(c.vf), tFc = S.track(c.fc), tFt = S.track(c.ft), tTl = S.track(c.tl);
    var cx0 = c.cam[0], cy0 = c.cam[1];
    S.rect([cx0, cy0, 15, 11], 'df-line', null, 2);
    S.path('M' + (cx0 + 15) + ' ' + (cy0 + 3) + ' L' + (cx0 + 21) + ' ' + cy0 + ' V' + (cy0 + 11) +
      ' L' + (cx0 + 15) + ' ' + (cy0 + 8), 'df-line');
    S.text(c.camLab[0], c.camLab[1], 'Office camera', 'b');
    S.text(136, c.camLab[1], 'RTSP stream', 'm');
    S.rect(c.view, 'df-paper', null, 8);
    var art = [S.path(c.floor, 'df-ink'),
      S.path('M' + c.door[0] + ' ' + (c.door[1] + c.door[3]) + ' V' + c.door[1] + ' H' + (c.door[0] + c.door[2]) +
        ' V' + (c.door[1] + c.door[3]), 'df-ink')];
    S.el('circle', { cx: c.knob[0], cy: c.knob[1], r: 2, 'class': 'df-pin' });
    var groups = [], boxes = [];
    for (i = 0; i < 3; i++) {
      var g = S.g('');
      var p = c.ppl[i];
      art = art.concat(S.person(p[0], p[1], g));
      boxes.push(S.rect([p[0] - 18, p[1] - 18, 36, 36], 'df-fbox', g, 3));
      groups.push(g);
    }
    S.text(c.yoloLab[0], c.yoloLab[1], 'YOLOv5 face boxes', 'b', c.yoloLab[2]);

    var fn = S.node(c.fn, 'Face features', 'FaceNet', { cls: 'r-model' });
    var cl = S.node(c.cl, 'Classifier', 'Who is it', { cls: 'r-model' });
    var tr = S.node(c.tr, 'Tracking', 'Checked in once', { cls: 'r-code' });
    var again = S.text(c.again[0], c.again[1], 'Already in', 'm', c.again[2]);

    var list = S.node(c.list, 'Check-in', null, { top: true, cls: 'r-out' });
    var rows = [], rx = c.rowX;
    for (i = 0; i < 3; i++) {
      var y = c.rows[i], rg = S.g('', list.g);
      S.el('circle', { cx: rx[0], cy: y - 4, r: 5, 'class': 'df-line' }, rg);
      S.path('M' + (rx[0] - 8) + ' ' + (y + 9) + ' Q' + rx[0] + ' ' + (y + 1) + ' ' + (rx[0] + 8) + ' ' + (y + 9), 'df-line', rg);
      S.path('M' + rx[1] + ' ' + y + ' H' + (rx[2] - i * 12), 'df-row', rg);
      S.check(rx[3], y, rg);
      rows.push(rg);
    }
    S.base(groups[0], 'transform', 'translate(0 0)');
    S.wait(200);
    S.draw(art, 700);
    for (i = 0; i < 3; i++) {
      S.draw(boxes[i], 300);
      S.travel(tVf, 300); S.on(fn);
      S.travel(tFc, 300); S.on(cl);
      S.travel(tFt, 300); S.on(tr);
      S.travel(tTl, 350);
      S.reveal(rows[i], 300);
    }
    // The first person walks a little and is seen again: no second check-in row
    S.step(400, function (e) { put(groups[0], 'transform', 'translate(' + r1(c.move * e) + ' 0)'); });
    var L0 = S.dashable(boxes[0]);
    S.step(300, function (e) { if (L0) put(boxes[0], 'stroke-dashoffset', r1(L0 * (1 - e))); });
    S.travel(tVf, 300);
    S.travel(tFc, 300);
    S.travel(tFt, 300);
    S.reveal(again, 300);
  }

  /* ---------- Demo definitions ---------- */
  var DEFS = {
    ocr: {
      size: { wide: [560, 340], tall: [300, 638] },
      build: buildOcr,
      caption: 'Drawn sample form, no real data. About 2,000 forms an hour.',
      label: 'Animated workflow of the handwritten form reader. A drawn form image goes into a ' +
        'RabbitMQ queue and its header and footer are cropped off. A Redis circuit breaker on the link to the model server opens, the job ' +
        'waits in the queue, and the breaker closes again. Qwen3-VL-8B, fine-tuned with LoRA and ' +
        'served on vLLM, finds each field box on the form with visual grounding and reads the 14 fields one by one. An uncertain field gets a second check: the ' +
        'model re-reads it and, if it is unsure again, a person reviews it, then it is saved. ' +
        'Failed jobs go to RabbitMQ retry queues with short, medium and long delays, then a ' +
        'dead-letter queue. About 2,000 forms an hour.'
    },
    cvjd: {
      size: { wide: [560, 340], tall: [300, 600] },
      build: buildCvjd,
      caption: 'Step order follows the public CV-JD Matching code. Top 10 shortlist per role.',
      label: 'Animated workflow of CV-JD Matching. CVs in PDF or Word and a job post go to an LLM ' +
        'that extracts fields. Each document becomes a point in a meaning space stored in pgvector. ' +
        'Keyword filters and a meaning search pick the CVs near the job post, rule checks compare ' +
        'skills, languages and experience, and a weighted score ranks them. An optional LLM rerank ' +
        'adds a short reason, and a top 10 shortlist builds.'
    },
    viettel: {
      size: { wide: [560, 340], tall: [300, 572] },
      build: buildViettel,
      caption: 'Prototype. About 3x more work in internal tests.',
      label: 'Animated prototype of face-recognition serving in a video surveillance system, on ' +
        'Kubernetes. A camera stream goes to a DeepStream face detector, a Redis queue and a worker. ' +
        'The worker sends requests to NVIDIA Triton, where dynamic batching groups them and two ' +
        'parallel copies of the ONNX face features model run. A GPU search server matches the ' +
        'features to an identity. Models load from S3 storage and load or unload while running, ' +
        'and Triton registers with a service discovery server. About 3x more work in internal tests.'
    },
    pionero: {
      size: { wide: [560, 300], tall: [300, 512] },
      build: buildPionero,
      caption: 'Simple outlines, no real faces. Check-in waiting time down 70%.',
      label: 'Animated workflow of face check-in. An office camera view, drawn as simple outlines, ' +
        'read as an RTSP stream, shows three people. YOLOv5 draws a box around each face, FaceNet turns it into features, a classifier decides who it is, and tracking ' +
        'makes sure each person is checked in once, so the check-in list gets one row per person. ' +
        'When the first person is seen again, no new row is added. Check-in waiting time down 70%.'
    }
  };

  /* ---------- Player: one per container ---------- */
  function Demo(root, name, def) {
    this.root = root; this.name = name; this.def = def;
    this.t = 0; this.fresh = true; this.visible = false;
    this.raf = 0; this.timer = 0; this.last = 0; this.mode = ''; this.scene = null;
    var self = this;
    this.tick = function (now) { self.frame(now); };
  }
  Demo.prototype.mount = function () {
    var root = this.root;
    this.fallback = Array.prototype.slice.call(root.childNodes);
    try {
      this.build();
    } catch (e) {
      root.textContent = '';
      for (var i = 0; i < this.fallback.length; i++) root.appendChild(this.fallback[i]);
      root.classList.remove('df-ready');
      warn('"' + this.name + '" kept the static image because the demo could not be built: ' +
        (e && e.message ? e.message : e));
      return false;
    }
    root.setAttribute('role', 'group');
    root.setAttribute('aria-label', this.def.label);
    root._dfDemo = this;
    return true;
  };
  Demo.prototype.width = function () {
    return this.root.clientWidth || this.root.getBoundingClientRect().width || 0;
  };
  Demo.prototype.pickMode = function () { return this.width() >= 420 ? 'wide' : 'tall'; };
  Demo.prototype.pickSx = function () {
    return this.pickMode() === 'wide' ? Math.max(1, Math.min(WIDE_MAX, this.width()) / WIDE_MIN) : 1;
  };
  Demo.prototype.build = function () {
    var mode = this.pickMode(), size = this.def.size[mode], root = this.root, sx = this.pickSx();
    this.mode = mode; this.sx = sx;
    root.textContent = '';
    root.classList.add('df-ready');
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + r1(size[0] * sx) + ' ' + size[1]);
    svg.style.maxWidth = mode === 'wide' ? r1(size[0] * sx) + 'px' : '';
    svg.setAttribute('class', 'df-svg df-' + mode);
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    root.appendChild(svg);
    var cap = document.createElement('p');
    cap.className = 'df-cap';
    cap.setAttribute('aria-hidden', 'true');
    cap.textContent = this.def.caption;
    root.appendChild(cap);
    var replay = document.createElement('button'), demo = this;
    replay.className = 'ask-replay';
    replay.type = 'button';
    replay.textContent = '↻ Replay workflow';
    replay.addEventListener('click', function () {
      demo.stop();
      demo.t = 0;
      demo.fresh = false;
      demo.start();
    });
    root.appendChild(replay);
    var S = new Scene(svg, 'df' + (++uidCount), sx);
    this.def.build(S, mode === 'wide');
    if (S.measureFailed) warn('"' + this.name + '": some line lengths could not be measured; those lines show without the draw-in.');
    this.scene = S;
    if (this.t > S.total) this.t = S.total;
    S.render(this.fresh || reducedMotion() ? S.total : this.t);
  };
  Demo.prototype.setState = function (s) { this.root.setAttribute('data-df-state', s); };
  Demo.prototype.start = function () {
    if (this.raf || this.timer) return;
    var S = this.scene;
    if (reducedMotion()) { S.render(S.total); this.setState('static'); return; }
    if (this.fresh) { this.t = 0; this.fresh = false; }
    if (this.t >= S.total) { this.hold(); return; }
    this.last = 0;
    this.raf = requestAnimationFrame(this.tick);
    this.setState('playing');
  };
  Demo.prototype.frame = function (now) {
    this.raf = 0;
    if (!this.last) this.last = now;
    this.t += Math.min(now - this.last, 100);
    this.last = now;
    var S = this.scene;
    if (this.t >= S.total) { this.t = S.total; S.render(S.total); this.hold(); return; }
    S.render(this.t);
    this.raf = requestAnimationFrame(this.tick);
  };
  Demo.prototype.hold = function () {
    this.setState('complete');
  };
  Demo.prototype.stop = function () {
    if (this.raf) cancelAnimationFrame(this.raf);
    if (this.timer) clearTimeout(this.timer);
    this.raf = 0; this.timer = 0;
  };
  Demo.prototype.update = function () {
    if (reducedMotion()) { this.stop(); this.scene.render(this.scene.total); this.setState('static'); return; }
    if (this.visible && !document.hidden) this.start();
    else { this.stop(); this.setState('paused'); }
  };
  Demo.prototype.relayout = function () {
    if (this.pickMode() === this.mode && Math.abs(this.pickSx() - this.sx) < 0.02) return;
    this.stop();
    try { this.build(); } catch (e) { warn('"' + this.name + '" could not switch layout: ' + (e && e.message ? e.message : e)); }
    this.update();
  };

  function init() {
    var nodes = document.querySelectorAll('.demo[data-demo]'), demos = [], i;
    for (i = 0; i < nodes.length; i++) {
      var name = nodes[i].getAttribute('data-demo');
      if (!DEFS.hasOwnProperty(name) || nodes[i]._dfDemo) continue;
      var d = new Demo(nodes[i], name, DEFS[name]);
      if (d.mount()) demos.push(d);
    }
    if (!demos.length) return;
    function each(fn) { for (var j = 0; j < demos.length; j++) fn(demos[j]); }

    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        for (var j = 0; j < entries.length; j++) {
          var dm = entries[j].target._dfDemo;
          if (!dm) continue;
          dm.visible = entries[j].isIntersecting;
          dm.update();
        }
      }, { threshold: 0.25 });
      each(function (dm) { io.observe(dm.root); });
    } else {
      warn('IntersectionObserver is missing, so the demos play without pausing off screen.');
      each(function (dm) { dm.visible = true; dm.update(); });
    }
    document.addEventListener('visibilitychange', function () { each(function (dm) { dm.update(); }); });
    window.addEventListener('motionchange', function () { each(function (dm) { dm.update(); }); });
    if (mq) {
      var onMq = function () { each(function (dm) { dm.update(); }); };
      if (mq.addEventListener) mq.addEventListener('change', onMq); else if (mq.addListener) mq.addListener(onMq);
    }
    if ('ResizeObserver' in window) {
      var ro = new ResizeObserver(function (entries) {
        for (var j = 0; j < entries.length; j++) if (entries[j].target._dfDemo) entries[j].target._dfDemo.relayout();
      });
      each(function (dm) { ro.observe(dm.root); });
    } else {
      var to = 0;
      window.addEventListener('resize', function () {
        clearTimeout(to);
        to = setTimeout(function () { each(function (dm) { dm.relayout(); }); }, 150);
      });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
