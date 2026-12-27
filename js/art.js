// Shared by the home, Research and Projects pages: the image comparisons, the demo film and the engraved line.
// Load after the script that sets the "still" class (demo-home.js or motion.js).
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };

  if ($('room')) { compare($('room')); }
  function compare(room) {
  var slider = room.querySelector('input'), result = room.classList.contains('result');
  slider.addEventListener('input', function () { room.style.setProperty('--pos', slider.value + '%'); });
  $('room-switch').addEventListener('click', function () {
    result = !result;
    room.classList.toggle('result', result);
    $('room-l').textContent = result ? 'Photo' : 'Before'; $('room-r').textContent = result ? 'Surface colour' : 'Edit by 3DUniversum';
    $('room-note').textContent = result ? 'CIAI output, test scene' : 'The use case';
    this.textContent = result ? 'See the use case' : 'See CIAI output';
    slider.setAttribute('aria-label', result ? 'Compare the kitchen photo and the estimated surface colour' : 'Compare the original and the edited room');
  });
  }
  if ($('pair')) { lenses($('pair')); }
  /* One round lens per portrait, always over the same spot, so grain and smoothing can be compared directly. */
  function lenses(pair) {
    var at = { x: .36, y: .62 }, ZOOM = 1.7; // starts on the cheek; more zoom than this only blurs the 471 px source
    var halves = Array.from(pair.querySelectorAll('div')).map(function (box) {
      var el = document.createElement('i'); el.className = 'lens'; el.setAttribute('aria-hidden', 'true'); box.append(el);
      return { box: box, img: box.querySelector('img'), el: el };
    });
    function place() {
      halves.forEach(function (h) {
        var w = h.box.clientWidth, t = h.box.clientHeight, r = h.el.offsetWidth / 2, nw = h.img.naturalWidth, nh = h.img.naturalHeight;
        if (!nw) { h.el.hidden = true; return; }
        h.el.hidden = false;
        var s = Math.max(w / nw, t / nh), x = Math.min(w - r - 6, Math.max(r + 6, at.x * w)), y = Math.min(t - r - 6, Math.max(r + 6, at.y * t));
        h.el.style.left = x + 'px'; h.el.style.top = y + 'px';
        h.el.style.backgroundImage = 'url("' + h.img.currentSrc + '")';
        h.el.style.backgroundSize = nw * s * ZOOM + 'px ' + nh * s * ZOOM + 'px';
        h.el.style.backgroundPosition = r - (x - (w - nw * s) / 2) * ZOOM + 'px ' + (r - (y - (t - nh * s) / 2) * ZOOM) + 'px';
      });
    }
    function move(e) {
      var h = halves.find(function (h) { return h.box.contains(e.target); });
      if (!h) { return; }
      var b = h.box.getBoundingClientRect();
      at.x = (e.clientX - b.left) / b.width; at.y = (e.clientY - b.top) / b.height;
      place();
    }
    pair.addEventListener('pointermove', move); pair.addEventListener('pointerdown', move);
    halves.forEach(function (h) { h.img.addEventListener('load', place); });
    new ResizeObserver(place).observe(pair);
  }
  // The card is too small for a video, so the demo opens large over the page.
  if ($('film')) { $('film').addEventListener('click', function (e) {
    var link = this, box = document.createElement('dialog');
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !box.showModal) { return; }
    e.preventDefault();
    var v = document.createElement('video'), close = document.createElement('button');
    v.src = '/planask/media/planask-demo.mp4'; v.controls = true; v.playsInline = true; v.poster = '/planask/media/planask-poster.jpg';
    v.setAttribute('aria-label', 'PlanAsk demo with English captions');
    close.type = 'button'; close.className = 'plain'; close.textContent = 'Close';
    box.className = 'cinema'; box.setAttribute('aria-label', 'PlanAsk demo'); box.append(v, close); document.body.append(box);
    close.addEventListener('click', function () { box.close(); });
    box.addEventListener('click', function (ev) { if (ev.target === box) { box.close(); } });
    box.addEventListener('close', function () { v.pause(); box.remove(); link.focus(); });
    box.showModal(); v.focus();
    v.play().catch(function (err) { if (err.name !== 'AbortError' && err.name !== 'NotAllowedError') { location.assign(link.href); } });
  }); }

  // The road lights up once, from left to right, when the picture is on screen.
  var journey = $('journey'), still = document.documentElement.classList.contains('still');
  if (journey && !still && 'IntersectionObserver' in window) {
    journey.classList.add('wait');
    new IntersectionObserver(function (e, seen) {
      if (e[0].isIntersecting) { journey.classList.remove('wait'); seen.disconnect(); }
    }, { threshold: .5 }).observe(journey.querySelector('.plate'));
  }
})();
