(function () {
  'use strict';

  var comparison = document.querySelector('.comparison');
  var slider = comparison.querySelector('input');
  function showSplit() {
    comparison.style.setProperty('--pos', slider.value + '%');
    slider.setAttribute('aria-valuetext', slider.value + '% photo, ' + (100 - slider.value) + '% estimated reflectance');
  }
  const roomButton = document.getElementById('room-switch');
  const lamps = document.querySelector('.lamp-pair');
  roomButton.hidden = false;
  roomButton.addEventListener('click', () => {
    const kitchen = comparison.hidden;
    lamps.hidden = kitchen;
    comparison.hidden = !kitchen;
    roomButton.setAttribute('aria-pressed',String(kitchen));
    roomButton.textContent = kitchen ? 'Back to lamp' : 'Try another room';
    document.getElementById('room-note').textContent = kitchen ? 'Drag to reveal surface colour' : 'Compare the lampshades';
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
