// Gallery: strips open on hover, focus or first tap, and the page takes its ground colour from the open photo.
// Loaded before lightbox.js, so a first tap can open a strip without also opening the large view.
(function () {
  'use strict';
  var root = document.documentElement, list = document.getElementById('spectrum');
  var strips = Array.prototype.slice.call(list.children), timer = 0;

  function open(li) {
    if (li.classList.contains('open')) { return; }
    strips.forEach(function (s) { s.classList.toggle('open', s === li); });
    root.style.setProperty('--bg', li.dataset.bg);
    root.style.setProperty('--sclera', li.dataset.line);
    var img = li.querySelector('img');
    if (window.devicePixelRatio > 1 && img.src !== img.dataset.full) { img.src = img.dataset.full; }
  }

  strips.forEach(function (li) {
    // A short wait keeps strips from flickering open while the pointer crosses the band.
    li.addEventListener('pointerenter', function (e) {
      if (e.pointerType !== 'mouse') { return; }
      clearTimeout(timer); timer = setTimeout(function () { open(li); }, 70);
    });
    li.addEventListener('pointerleave', function () { clearTimeout(timer); });
    li.addEventListener('focusin', function () { if (li.querySelector(':focus-visible')) { open(li); } });
    li.addEventListener('click', function (e) {
      if (!li.classList.contains('open')) { e.preventDefault(); e.stopPropagation(); open(li); }
    });
  });
  open(strips.filter(function (li) { return li.querySelector('img').src.indexOf('/ha-giang.') > -1; })[0] || strips[0]);

  // Country filter; aria-pressed tells screen readers which one is on.
  var places = document.querySelectorAll('.places button');
  places.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var c = btn.dataset.country;
      places.forEach(function (b) { b.setAttribute('aria-pressed', String(b === btn)); });
      document.querySelectorAll('#photos figure').forEach(function (f) { f.hidden = c !== 'All' && f.dataset.country !== c; });
    });
  });
})();
