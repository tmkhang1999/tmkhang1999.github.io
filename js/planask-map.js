// Trace one valid path. The other routes stay readable throughout.
(() => {
  const map = document.querySelector('.planask-map');
  if (!map || !Element.prototype.animate) return;
  const replay = map.querySelector('.ask-replay');
  const steps = map.querySelectorAll('.ask-input, .ask-router, .ask-routes > :last-child, .ask-result');
  const motion = matchMedia('(max-width: 991.98px) and (prefers-reduced-motion: no-preference)');
  let animations = [];
  let played = false;

  function play() {
    if (!motion.matches || document.documentElement.classList.contains('still')) return;
    played = true;
    animations.forEach(animation => animation.cancel());
    animations = Array.from(steps, (step, index) => step.animate([
      { outline: '2px solid transparent', outlineOffset: '1px' },
      { outline: '2px solid var(--ink)', outlineOffset: '1px', offset: 0.22 },
      { outline: '2px solid var(--ink)', outlineOffset: '1px', offset: 0.75 },
      { outline: '2px solid transparent', outlineOffset: '1px' }
    ], { duration: 1500, delay: index * 1450, easing: 'ease-in-out' }));
  }

  const observer = new IntersectionObserver(entries => {
    if (!played && entries.some(entry => entry.intersectionRatio >= 0.75)) play();
  }, { threshold: 0.75 });

  function sync() {
    replay.hidden = !motion.matches || document.documentElement.classList.contains('still');
    observer.disconnect();
    if (!replay.hidden && !played) observer.observe(map);
    if (replay.hidden) animations.forEach(animation => animation.cancel());
  }
  window.addEventListener('motionchange', sync);
  replay.addEventListener('click', play);
  motion.addEventListener('change', sync);
  sync();
})();
