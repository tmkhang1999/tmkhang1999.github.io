/* Each path has its own gap between sections. On wide screens a
   character can also turn the corner into the empty outer margin. */
(function () {
  'use strict';
  const toggle = document.querySelector('#motion');
  if (!toggle || !Element.prototype.animate) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let paused = document.documentElement.classList.contains('still');
  const cast = [];
  const paths = [
    // character, anchor, start and end across the gap, optional margin excursion
    ['space', '.hero-sky', .08, .27, 0],
    ['pup', '.hero-grid', .04, .42, -180],
    ['basketball', '.hero-grid', .96, .64, 130],
    ['game', '#ocr', .06, .82, -125],
    ['camera', '[aria-labelledby="work-title"]', .93, .26, 160],
    ['learn', '[aria-labelledby="edu-title"]', .09, .76, -145],
    ['lift', '[aria-labelledby="contact-title"]', .95, .63, -85],
    ['cook', '[aria-labelledby="contact-title"]', .05, .37, 85],
    ['kitty', '.footer-bottom', .91, .21, -80]
  ];

  function perform(pet) {
    if (paused) return;
    const {button, name} = pet;
    const part = selector => button.querySelector(selector);
    const body = part('.body');
    button.getAnimations({subtree:true}).forEach(a => {
      if (a !== pet.walk && a !== pet.bounce) a.cancel();
    });
    function animate(el, frames, duration = 800, delay = 0) {
      if (typeof el === 'string') el = part(el);
      return el.animate(frames, {duration, delay, easing:'ease-in-out'});
    }
    function act(target, poses, duration, delay) {
      animate(target, {transform:poses}, duration, delay);
    }
    function pop(poses, duration, delay) {
      animate('.effect', {opacity:[0,1,1,0], transform:poses}, duration, delay);
    }
    const rest = 'none';
    switch (name) {
      case 'pup':
        act(body, [rest,'rotate(-15deg)','translateY(-7px) rotate(9deg)','rotate(-8deg)',rest]);
        button.querySelectorAll('.ear').forEach((ear,i) => {
          ear.style.transformOrigin = (i ? '64px' : '36px') + ' 28px';
          const flap = i ? 'rotate(-36deg)' : 'rotate(36deg)';
          act(ear,[rest,flap,rest,flap,rest],650);
        });
        act('.tongue',[rest,'translateY(4px)',rest,'translateY(4px)',rest],700);
        pop(['translateY(15px) scale(.3)','scale(1.12)','translateY(-6px)'],950,110);
        break;
      case 'basketball':
        animate(body, [
          { transform:rest }, { transform:'translateY(6px) scale(1.13,.82)',offset:.15 },
          { transform:'translateY(-26px) rotate(180deg)',offset:.4 },
          { transform:'translateY(6px) rotate(360deg) scale(1.18,.79)',offset:.65 },
          { transform:'translateY(-9px) rotate(360deg)',offset:.8 },
          { transform:'rotate(360deg)' }
        ],970);
        act('.shade',[rest,'scaleX(1.2)','scaleX(.4)','scaleX(1.25)','scaleX(.8)',rest],970);
        break;
      case 'cook':
        act('.lid',[rest,'translateY(-23px) rotate(-13deg)','translateY(-20px) rotate(8deg)',rest],840);
        act('.rise',[rest,'translateY(-16px)',rest],740);
        pop(['translateY(12px)','translateY(-7px)','translateY(12px)'],650,80);
        break;
      case 'space':
        part('.effect').style.transformOrigin='50px 49px';
        pop(['rotate(0deg)','rotate(360deg)'],1200);
        act(body,[rest,'rotate(18deg)','rotate(-14deg)',rest],1200);
        break;
      case 'camera':
        act('.turn',[rest,'scale(.35)','scale(1.16)',rest],520);
        act(body,[rest,'rotate(-8deg)','translateY(-6px)',rest],620);
        pop(['scale(.25)','scale(1.12)','scale(.6)'],420,180);
        break;
      case 'lift':
        part('.arms').style.transformOrigin='50px 64px';
        act('.arms',[rest,'scaleY(1.82)','scaleY(1.82)',rest],1020);
        act('.up',[rest,'translateY(-18px)','translateY(-18px)',rest],1020);
        pop(['scale(.85)','scale(1.1)'],530,250);
        break;
      case 'game':
        act(body,[rest,'rotate(-13deg)','rotate(11deg)','rotate(-7deg)',rest],680);
        button.querySelectorAll('.key').forEach((key,i) => act(key,[rest,'scale(.4)',rest],240,i*180));
        pop(['translateY(8px) scale(.5)','translateY(-4px)','scale(1)'],820,190);
        break;
      case 'learn':
        act('.move',[rest,'translate(5px,5px)','translate(17px,-9px)','translate(9px,-14px)',rest],880);
        animate('.network',{fill:['#C6B9FF','#FFDB91','#C6B9FF']});
        pop(['scale(.6)','scale(1.1)','scale(1)'],800,340);
        break;
      case 'kitty':
        act('.eyes ellipse:last-child',[rest,'scaleY(.1)','scaleY(.1)',rest],650);
        act(body,[rest,'rotate(-9deg)',rest],960);
        pop(['translateY(18px)','translateY(-9px) rotate(-15deg)','translateY(-9px) rotate(15deg)','translateY(18px)'],1050);
    }
  }

  function place(pet) {
    const {button, anchor, name, start, end, rise} = pet;
    const rect = anchor.getBoundingClientRect();
    const size = button.offsetWidth;
    const margin = (document.documentElement.clientWidth - rect.width) / 2;
    const room = margin > size + 8;
    const sky = name === 'space';
    const y = sky ? 6 : 0;
    const corner = start < .5 ? -margin / 2 : rect.width + margin / 2;
    const x = f => Math.max(size/2+4, Math.min(rect.width-size/2-4,rect.width*f));
    const point = (cx, dy) => 'translate(' + (cx-size/2) + 'px,' + dy + 'px)';
    const outer = room && rise;
    const from = outer ? point(corner,rise) : point(x(start),y);
    const turn = outer ? point(corner,0) : point(x((start+end)/2),sky ? 22 : -3);
    const to = point(x(end),sky ? 5 : 0);
    const progress = pet.walk ? pet.walk.currentTime / pet.duration : 0;
    if (pet.walk) { pet.walk.onfinish = null; pet.walk.cancel(); }
    pet.bounce?.cancel();
    const distance = Math.abs((outer ? corner : x(start)) - x(end)) + (outer ? Math.abs(rise) : 0);
    pet.duration = Math.max(2200, Math.min(7800, distance * 10));
    const timing = {duration:pet.duration, direction:pet.reverse ? 'reverse' : 'normal', fill:'both'};
    pet.walk = button.animate([
      {transform:from,easing:'ease-in-out'},
      {transform:turn,offset:outer ? .3 : .5,easing:'ease-in-out'},
      {transform:to}
    ], timing);
    if (name === 'basketball') {
      const hops = Math.max(2,Math.round(distance / 80));
      const frames = Array.from({length:2*hops+1}, (_,k) => ({
        transform:k%2 ? 'translateY(-13px)' : 'translateY(0)',
        easing:k%2 ? 'ease-in' : 'ease-out'
      }));
      pet.bounce = button.querySelector('.move').animate(frames,timing);
    }
    for (const track of [pet.walk,pet.bounce]) {
      if (!track) continue;
      track.pause();
      track.currentTime = progress * pet.duration;
    }
    pet.walk.onfinish = () => {
      if (current !== pet) return;
      current = null;
      schedule(5200);
      pet.reverse = !pet.reverse;
      pet.walk.currentTime = 0;
      place(pet);
    };
    sync(pet);
  }

  // Take turns, even when several tracks are visible on the same screen.
  let current = null;
  let next = 1;
  let timer;
  function schedule(delay = 2400) {
    if (timer || current || paused || document.hidden) return;
    timer = setTimeout(() => {
      timer = null;
      if (paused || document.hidden) return;
      for (let count = 0; count < paths.length; count++) {
        const index = next;
        next = (next + 1) % paths.length;
        const pet = cast.find(p => p.index === index);
        if (!pet || !pet.visible || pet.busy || pet.focus || pet.hover) continue;
        current = pet;
        sync(pet);
        return;
      }
    }, delay);
  }
  function sync(pet) {
    const stop = paused || !pet.visible || pet.hover || pet.focus || pet.busy || document.hidden;
    if (stop && current === pet) current = null;
    for (const track of [pet.walk, pet.bounce]) {
      if (!track) continue;
      if (current === pet) track.play();
      else track.pause();
    }
    if (!current && cast.some(p => p.visible)) schedule();
  }
  function setPaused(value) {
    paused = value;
    toggle.textContent = paused ? 'Play motion' : 'Pause motion';
    cast.forEach(pet => {
      if (paused) pet.button.getAnimations({subtree:true}).forEach(a => {
        if (a !== pet.walk && a !== pet.bounce) a.cancel();
      });
      pet.button.disabled = paused;
      sync(pet);
    });
  }
  window.addEventListener('motionchange', () => setPaused(document.documentElement.classList.contains('still')));
  document.addEventListener('visibilitychange', () => cast.forEach(sync));

  const resize = new ResizeObserver(() => cast.forEach(place));
  const observer = new IntersectionObserver(entries => entries.forEach(entry => {
    const pet = cast.find(p => p.button === entry.target);
    pet.visible = entry.isIntersecting;
    sync(pet);
  }));
  async function add([name,selector,start,end,rise], i) {
    const anchor = document.querySelector(selector);
    const response = await fetch('/images/personal/' + name + '.svg?v=2');
    if (!response.ok) return;
    const svg = new DOMParser().parseFromString(await response.text(),'image/svg+xml').documentElement;
    if (svg.localName !== 'svg') return;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'companion';
    button.setAttribute('aria-label','Play animation for ' + svg.querySelector('title').textContent);
    svg.setAttribute('aria-hidden','true');
    button.append(svg);
    anchor.classList.add('trail');
    if (name === 'space') anchor.querySelector('figcaption').before(button);
    else anchor.append(button);
    const pet = {button,anchor,name,start,end,rise,index:i};
    cast.push(pet);
    place(pet);
    resize.observe(anchor);
    observer.observe(button);
    const react = () => {
      if (paused) return;
      pet.busy = true;
      sync(pet);
      perform(pet);
      clearTimeout(pet.timer);
      pet.timer = setTimeout(() => {pet.busy = false; sync(pet);},1250);
    };
    button.addEventListener('pointerenter', e => {
      if (e.pointerType === 'touch') return;
      pet.hover = true;
      react();
    });
    button.addEventListener('pointerleave', () => {pet.hover = false; sync(pet);});
    button.addEventListener('focus', () => {
      if (button.matches(':focus-visible')) {pet.focus = true; react();}
    });
    button.addEventListener('blur', () => {pet.focus = false; sync(pet);});
    button.addEventListener('click', react);
    button.disabled = paused;
    toggle.hidden = reduced.matches;
  }
  setPaused(paused);
  paths.forEach((path,i) => add(path,i).catch(() => console.warn('Illustration unavailable:', path[0])));
})();
