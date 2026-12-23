/* Cookie-free visit counts through GoatCounter.
   CODE is the part before .goatcounter.com in the dashboard address. Empty = nothing is loaded or sent.
   Local previews are never counted. To leave out your own visits, open any live page once
   with #toggle-goatcounter at the end of the address, in each browser you use. */
(function () {
  'use strict';
  var CODE = 'tmkhang1999';
  if (!CODE) { return; }

  // One row per page: /, /index.html and /?ref=x are the same page. The ref is still sent on its own.
  window.goatcounter = { path: function () { return location.pathname.replace(/index\.html$/, ''); } };

  var s = document.createElement('script');
  s.async = true;
  s.src = 'https://gc.zgo.at/count.js';
  s.setAttribute('data-goatcounter', 'https://' + CODE + '.goatcounter.com/count');
  s.onerror = function () { console.info('visits.js: count.js did not load (blocked or offline); this visit is not counted'); };
  s.onload = function () { waiting.splice(0).forEach(send); };

  // One count per action per page load, so replaying the video does not inflate the number.
  // Actions made before count.js has loaded wait for it.
  var seen = {}, waiting = [];
  function send(e) { window.goatcounter.count(e); }
  function event(path, title) {
    if (seen[path]) { return; }
    seen[path] = true;
    var e = { path: path, title: title, event: true };
    if (window.goatcounter && window.goatcounter.count) { send(e); } else { waiting.push(e); }
  }
  function link(e) {
    if (e.type === 'auxclick' && e.button !== 1) { return; }
    var a = e.target.closest && e.target.closest('a[href]');
    if (a && /\/Khang-Tran-CV\.pdf$/.test(a.pathname)) { event('cv-open', 'Opened the CV'); }
  }
  document.addEventListener('click', link, true);
  document.addEventListener('auxclick', link, true);
  // play does not bubble, so listen while it travels down.
  document.addEventListener('play', function (e) {
    if (/planask-demo\.mp4/.test(e.target.currentSrc || '')) { event('planask-video-play', 'Played the PlanAsk video'); }
  }, true);
  document.head.appendChild(s);

  // Site total at the end of the footer line. Needs "Allow adding visitor counts on your website"
  // in the GoatCounter settings. If the number is not available the footer stays as it is.
  var line = document.querySelector('.footer-bottom p');
  if (line && window.fetch) {
    fetch('https://' + CODE + '.goatcounter.com/counter/TOTAL.json')
      .then(function (r) { if (!r.ok) { throw new Error('HTTP ' + r.status); } return r.json(); })
      .then(function (d) {
        var n = document.createElement('span');
        n.className = 'visit-total';
        n.textContent = ' \u00b7 ' + d.count + (d.count === '1' ? ' visit' : ' visits');
        line.appendChild(n);
      })
      .catch(function (e) { console.info('visits.js: no visit total to show (' + e.message + ')'); });
  }
})();
