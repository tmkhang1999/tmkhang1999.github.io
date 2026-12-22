(function () {
  'use strict';

  const comparison = document.querySelector('.comparison');
  const slider = comparison.querySelector('input');
  const roomButton = document.getElementById('room-switch');
  const listing = comparison.querySelector('.listing-view');
  const kitchen = comparison.querySelector('.kitchen-view');
  const labels = comparison.querySelectorAll('.photo-labels span');

  function showSplit() {
    comparison.style.setProperty('--pos', slider.value + '%');
    const left = labels[0].textContent;
    const right = labels[1].textContent;
    slider.setAttribute('aria-valuetext', slider.value + '% ' + left + ', ' + (100 - slider.value) + '% ' + right);
  }

  roomButton.hidden = false;
  roomButton.addEventListener('click', () => {
    const result = kitchen.hidden;
    listing.hidden = result;
    kitchen.hidden = !result;
    labels[0].textContent = result ? 'Photo' : 'Before';
    labels[1].textContent = result ? 'Surface colour' : 'After';
    roomButton.textContent = result ? 'Back to listing' : 'See CIAI output';
    document.getElementById('room-note').textContent = result ? 'CIAI · Kitchen test scene' : '3DUniversum editing example';
    slider.setAttribute('aria-label', result ? 'Compare the kitchen photo and estimated surface colour' : 'Compare the original and edited listing photos');
    slider.value = 50;
    showSplit();
  });
  slider.hidden = false;
  slider.addEventListener('input', showSplit);
  showSplit();

  var pair = document.querySelector('.portrait-pair');
  var zoom = document.getElementById('zoom-pair');
  zoom.hidden = false;
  zoom.addEventListener('click', function () {
    var close = pair.classList.toggle('zoomed');
    zoom.setAttribute('aria-pressed', String(close));
    zoom.textContent = close ? 'Show full portraits' : 'Compare close-ups';
  });

  var poster = document.getElementById('play-film');
  poster.addEventListener('click', function (e) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) { return; }
    e.preventDefault();
    var film = document.createElement('video');
    film.src = '/planask/media/planask-demo.mp4';
    film.controls = true;
    film.playsInline = true;
    film.setAttribute('aria-label', 'PlanAsk demo with English captions');
    film.poster = '/planask/media/planask-poster.jpg';
    poster.replaceWith(film);
    film.focus();
    film.play().catch(function (error) {
      if (error.name !== 'AbortError') { window.location.assign(poster.href); }
    });
  });
})();
