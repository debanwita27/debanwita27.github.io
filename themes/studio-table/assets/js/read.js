/* Read depth for posts and logs: one `read` event per 25/50/75/100% of the article body, once each
   per page view. Zero-height markers go between the body's top-level blocks at those points; never
   directly before an aside, so each tangent stays right after its paragraph. The root margin
   reaches far above the viewport, so a marker scrolled past in one jump still counts. */
(function(){
  const body = document.querySelector('.post-body[data-read-slug]');
  if (!body || !('IntersectionObserver' in window)) return;
  const slug = body.dataset.readSlug, kind = body.dataset.readKind;
  const top = body.getBoundingClientRect().top + scrollY, h = body.offsetHeight;
  const blocks = [...body.children].filter(el => !el.matches('aside, .tn'));
  const marks = [25, 50, 75, 100].map(depth => {
    const m = document.createElement('div');
    m.className = 'read-mark';
    m.setAttribute('aria-hidden', 'true');
    m.dataset.depth = depth;
    const y = top + h * depth / 100;
    const at = depth < 100 && blocks.find(el => el.getBoundingClientRect().top + scrollY >= y);
    if (at) at.before(m); else body.append(m);
    return m;
  });
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    io.unobserve(e.target);
    window.track?.('read', {depth: +e.target.dataset.depth, slug, kind});
  }), {rootMargin: '100000px 0px 0px 0px'});
  marks.forEach(m => io.observe(m));
})();
