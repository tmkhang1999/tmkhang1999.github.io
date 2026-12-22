(() => {
  const button = document.querySelector('#motion');
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  function apply() {
    let paused = media.matches;
    try { paused ||= localStorage.getItem('pauseMotion') === 'yes'; } catch {}
    document.documentElement.classList.toggle('still', paused);
    button.hidden = media.matches;
    button.textContent = paused ? 'Play motion' : 'Pause motion';
    window.dispatchEvent(new Event('motionchange'));
  }
  button.addEventListener('click', () => {
    const paused = !document.documentElement.classList.contains('still');
    try { localStorage.setItem('pauseMotion', paused ? 'yes' : 'no'); }
    catch {
      document.documentElement.classList.toggle('still', paused);
      button.textContent = paused ? 'Play motion' : 'Pause motion';
      window.dispatchEvent(new Event('motionchange'));
      return;
    }
    apply();
  });
  media.addEventListener('change', apply);
  window.addEventListener('pageshow', apply);
  window.addEventListener('storage', apply);
  apply();
})();
