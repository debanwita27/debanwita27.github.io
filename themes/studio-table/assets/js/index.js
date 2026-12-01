/* Blog index (/posts/): a posts/logs swatch switch, and tag tabs for posts. Both controls ship hidden,
   so without JS both lists show under their own headings. Filtering is in place: rows that leave
   drop out of the flow and the rest pack up to the top, animated FLIP-style with transform and
   opacity only. State lives in the URL: ?show=logs, or ?tag=<name> for posts. */
(function(){
  const root = document.querySelector('.ix');
  const showEl = root && root.querySelector('.ix-swatches');
  if (!root || !showEl) return;
  const shows = [...showEl.querySelectorAll('.ix-swatch')];
  const secs = Object.fromEntries([...root.querySelectorAll('.ix-sec')].map(s => [s.dataset.kind, s]));
  const lists = Object.fromEntries(Object.entries(secs).map(([k, s]) => [k, s.querySelector('.ix-list')]));
  const tabsEl = secs.posts && secs.posts.querySelector('.ix-tabs');
  const tabs = tabsEl ? [...tabsEl.querySelectorAll('.ix-tab')] : [];
  const items = [...root.querySelectorAll('.ix-item')];
  const kindOf = new Map(items.map(li => [li, li.closest('.ix-sec').dataset.kind]));
  const status = root.querySelector('[data-ix-status]');
  const known = new Set(tabs.map(t => t.dataset.tag));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const EASE = 'cubic-bezier(.2,.8,.2,1)';
  let cur = {show: '', tag: ''};
  let anims = [];

  const tagsOf = li => (li.dataset.tags || '').split(' ').filter(Boolean);
  const matches = (li, s) => kindOf.get(li) === s.show && (s.show !== 'posts' || !s.tag || tagsOf(li).includes(s.tag));
  const shown = li => !li.hidden && !li.classList.contains('is-leaving');

  // Ends every running animation and settles rows in their final state, so a click that
  // lands mid-animation always starts from a clean layout.
  function settle(){
    anims.forEach(a => a.cancel());
    anims = [];
    items.forEach(li => {
      if (li.classList.contains('is-leaving')){ li.hidden = true; li.classList.remove('is-leaving', 'keep-rule'); li.style.top = ''; }
    });
    if (tabsEl && tabsEl.classList.contains('is-leaving')){ tabsEl.hidden = true; tabsEl.classList.remove('is-leaving'); }
  }

  function apply(next, animate){
    // First: where each row (and the tag row) is on screen right now, mid-animation included.
    const first = new Map();
    const fade = new Map();
    const tabsWere = tabsEl && !tabsEl.hidden;
    if (animate) [...items, ...(tabsWere ? [tabsEl] : [])].forEach(el => {
      if (el.hidden) return;
      first.set(el, el.getBoundingClientRect());
      fade.set(el, +getComputedStyle(el).opacity);
    });
    settle();

    const switching = next.show !== cur.show;
    const announce = cur.show !== '';
    cur = next;
    shows.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.show === cur.show)));
    tabs.forEach(t => t.setAttribute('aria-pressed', String(t.dataset.tag === cur.tag)));
    // Only the active section keeps its heading (visually hidden: the swatches name it on screen).
    Object.entries(secs).forEach(([k, s]) => { s.classList.toggle('is-on', k === cur.show); s.querySelector('.ix-sec-h').hidden = k !== cur.show; });

    // The tag row only belongs to posts. Leaving, it fades in place out of the flow.
    let tabsLeaving = false;
    if (tabsEl){
      const want = cur.show === 'posts';
      if (!want && tabsWere && animate){ tabsEl.classList.add('is-leaving'); tabsLeaving = true; }
      else tabsEl.hidden = !want;
    }

    // Lists' tops after the controls above them have moved, so leaving rows hold their place.
    const leaving = [];
    const tops = new Map();
    items.forEach(li => {
      const on = matches(li, cur);
      if (!on && !li.hidden && animate && first.has(li)){
        const list = li.parentElement;
        if (!tops.has(list)) tops.set(list, list.getBoundingClientRect().top);
        if (getComputedStyle(li).borderTopStyle !== 'none') li.classList.add('keep-rule');
        leaving.push(li);
      } else {
        li.hidden = !on;
      }
    });
    // Two passes: measuring every list top before any row goes absolute keeps the tops stable.
    leaving.forEach(li => {
      li.classList.add('is-leaving');
      li.style.top = (first.get(li).top - tops.get(li.parentElement)) + 'px';
    });

    const n = items.filter(shown).length;
    const word = cur.show === 'logs' ? (n === 1 ? 'log' : 'logs') : (n === 1 ? 'post' : 'posts');
    if (status && announce) status.textContent = cur.tag && cur.show === 'posts' ? `${n} ${word} tagged ${cur.tag}` : `all ${n} ${word}`;
    if (!animate) return;

    // Last, Invert, Play.
    const base = {duration: 340, easing: EASE};
    const enter = (el, delay) => anims.push(el.animate([{transform: 'translateY(8px)', opacity: 0}, {transform: 'none', opacity: 1}], {...base, duration: 300, delay, fill: 'backwards'}));
    items.forEach(li => {
      if (!shown(li)) return;
      const a = first.get(li);
      if (a){
        const dy = a.top - li.getBoundingClientRect().top;
        if (Math.abs(dy) < 0.5 && fade.get(li) >= 0.999) return;
        anims.push(li.animate([{transform: `translateY(${dy}px)`, opacity: fade.get(li)}, {transform: 'none', opacity: 1}], base));
      } else {
        enter(li, switching ? 120 : 90);
      }
    });
    if (tabsEl && !tabsEl.hidden && !tabsLeaving && !tabsWere) enter(tabsEl, 60);
    const out = [...leaving, ...(tabsLeaving ? [tabsEl] : [])];
    out.forEach(el => {
      const a = el.animate([{opacity: fade.get(el)}, {opacity: 0}], {duration: 160, easing: 'ease-out', fill: 'forwards'});
      anims.push(a);
      a.onfinish = () => {
        if (!el.classList.contains('is-leaving')) return;
        el.hidden = true; el.classList.remove('is-leaving', 'keep-rule'); el.style.top = '';
        a.cancel();
      };
    });
  }

  function setURL(){
    const url = new URL(location.href);
    url.searchParams.delete('show');
    url.searchParams.delete('tag');
    if (cur.show === 'logs') url.searchParams.set('show', 'logs');
    else if (cur.tag) url.searchParams.set('tag', cur.tag);
    history.replaceState(history.state, '', url);
  }

  // The tag is remembered across a trip to logs and back, but only posts carry it in the URL.
  let lastTag = '';
  function choose(next){
    if (next.show !== 'logs') next = {show: 'posts', tag: known.has(next.tag) ? next.tag : ''};
    else next = {show: 'logs', tag: ''};
    if (next.show === cur.show && next.tag === cur.tag) return;
    if (cur.show === 'posts') lastTag = cur.tag;
    apply(next, !reduce.matches);
    setURL();
  }

  showEl.addEventListener('click', e => {
    const b = e.target.closest('.ix-swatch');
    if (!b) return;
    choose(b.dataset.show === 'logs' ? {show: 'logs'} : {show: 'posts', tag: lastTag});
  });

  if (tabsEl) tabsEl.addEventListener('click', e => {
    const t = e.target.closest('.ix-tab');
    if (t) choose({show: 'posts', tag: t.dataset.tag});
  });

  // A chip on a row filters in place instead of following its ?tag= link.
  lists.posts && lists.posts.addEventListener('click', e => {
    const chip = e.target.closest('a.tagchip[data-tag]');
    if (!chip || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    if (!known.has(chip.dataset.tag)) return;
    e.preventDefault();
    choose({show: 'posts', tag: chip.dataset.tag});
    if (tabsEl.getBoundingClientRect().top < 0){
      tabsEl.scrollIntoView({block: 'start', behavior: reduce.matches ? 'auto' : 'smooth'});
    }
  });

  root.classList.add('is-switched');
  showEl.hidden = false;
  const q = new URLSearchParams(location.search);
  const initial = q.get('show') === 'logs' ? {show: 'logs', tag: ''} : {show: 'posts', tag: known.has(q.get('tag')) ? q.get('tag') : ''};
  apply(initial, false);
  // Unknown ?tag= or ?show= values are dropped from the address bar.
  if ((q.get('show') || '') !== (initial.show === 'logs' ? 'logs' : '') || (q.get('tag') || '') !== initial.tag) setURL();

  if (!tabsEl) return;
  // On narrow screens the tag row scrolls: keep the pressed tab in view and fade whichever edge has more.
  const pressed = tabs.find(t => t.dataset.tag === cur.tag);
  if (pressed && !tabsEl.hidden && tabsEl.scrollWidth > tabsEl.clientWidth) tabsEl.scrollLeft = pressed.getBoundingClientRect().left - tabsEl.getBoundingClientRect().left - 16;
  function edges(){
    const max = tabsEl.scrollWidth - tabsEl.clientWidth;
    tabsEl.classList.toggle('more-l', tabsEl.scrollLeft > 1);
    tabsEl.classList.toggle('more-r', tabsEl.scrollLeft < max - 1);
  }
  edges();
  tabsEl.addEventListener('scroll', edges, {passive: true});
  addEventListener('resize', edges, {passive: true});
  showEl.addEventListener('click', () => requestAnimationFrame(edges));
})();
