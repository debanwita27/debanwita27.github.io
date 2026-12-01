/* Work page: the "currently" ticker and the ASCII campfire. Both are ambient, so both stop under
   reduced motion (the first ticker item and frame 0 of the fire stay, as rendered), and both pause
   while off screen or while the tab is hidden. */
(function(){
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const visible = new Map();
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => {
    visible.set(e.target, e.isIntersecting);
    sync();
  })) : null;
  const loops = [];
  // A loop runs only while its element is on screen, the tab is visible and motion is allowed.
  function loop(el, ms, step){
    const l = {el, ms, step, id: 0};
    loops.push(l);
    if (io) io.observe(el); else visible.set(el, true);
    return l;
  }
  function sync(){
    loops.forEach(l => {
      const run = !reduce.matches && !document.hidden && visible.get(l.el);
      if (run && !l.id) l.id = setInterval(l.step, l.ms);
      if (!run && l.id){ clearInterval(l.id); l.id = 0; }
    });
  }
  document.addEventListener('visibilitychange', sync);
  reduce.addEventListener && reduce.addEventListener('change', sync);

  /* ticker: 3s per item, crossfaded by CSS; only the shown item is exposed to screen readers */
  const roll = document.querySelector('.tick .roll');
  if (roll && roll.children.length > 1) loop(roll, 3000, () => {
    const s = [...roll.children], i = s.findIndex(x => x.classList.contains('on'));
    s[i].classList.remove('on'); s[i].setAttribute('aria-hidden', 'true');
    const n = s[(i + 1) % s.length]; n.classList.add('on'); n.removeAttribute('aria-hidden');
  });

  /* ASCII campfire: a flame shaped by width per row, flickered by two sine waves. The template
     renders frame 0 (t = 0, 24 x 7), so the fire is there before and without this script. */
  function fire(t, W, H){
    const c = (W - 1) / 2, chars = ' .,:;*^';
    let out = '';
    for (let y = 0; y < H; y++){
      const w = .8 + (y / (H - 1)) * (W / 3.3);
      let row = '';
      for (let x = 0; x < W; x++){
        const dx = Math.abs(x - c);
        const f = .28 * (Math.sin(x * 1.3 + t * 5.1 + y * .9) + Math.sin(x * .7 - t * 3.7 + y * 1.7));
        let v = 1 - dx / w + f - (y === 0 ? .55 : 0);
        if (y === 0 && Math.sin(x * 3.1 + t * 2.3) > .97) v = .3;
        row += v <= .08 ? ' ' : chars[Math.min(chars.length - 1, Math.max(1, Math.round(v * (chars.length - 1))))];
      }
      out += row + '\n';
    }
    return out;
  }
  document.querySelectorAll('[data-fire]').forEach(pre => {
    const fl = pre.querySelector('.fl');
    if (!fl) return;
    let t = 0;
    loop(pre, 140, () => { t += .16; fl.textContent = fire(t, 24, 7); });
  });
  sync();
})();
