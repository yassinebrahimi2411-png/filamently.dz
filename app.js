(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // hero headline word stagger
  $$('#h1 span').forEach((s, i) => s.style.animationDelay = (0.15 + i * 0.12) + 's');

  // floating pellets in hero
  const pel = $('#pellets');
  for (let i = 0; i < 26; i++) {
    const p = document.createElement('i'), s = 5 + Math.random() * 10;
    p.style.cssText = `left:${Math.random() * 100}%;width:${s}px;height:${s}px;animation-duration:${9 + Math.random() * 14}s;animation-delay:${-Math.random() * 20}s;opacity:.4`;
    pel.appendChild(p);
  }

  // reveal on scroll
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .15, rootMargin: '0px 0px -6% 0px' });
  $$('.reveal').forEach(el => io.observe(el));

  // nav + progress + parallax
  const nav = $('#nav'), prog = $('#progress'); let lastY = 0;
  const heroEl = $('#top');
  function onScroll() {
    const y = scrollY, h = document.documentElement.scrollHeight - innerHeight;
    prog.style.width = (y / h * 100) + '%';
    nav.classList.toggle('solid', y > heroEl.offsetHeight - 120);
    if (y > lastY + 4 && y > heroEl.offsetHeight) nav.classList.add('hide'); else if (y < lastY - 4) nav.classList.remove('hide');
    lastY = y;
    if (heroV) { heroV.scrollAz = Math.min(y, 900) / 900 * 1.2; heroV.speed = 1 + Math.min(8, Math.abs(y - (onScroll.py || 0)) / 12); }
    onScroll.py = y;
    // roadmap line
    const tl = $('#timeline'), r = tl.getBoundingClientRect(), p = Math.max(0, Math.min(1, (innerHeight * .75 - r.top) / (r.height + 80)));
    $('#lineFill').style.width = (p * 100) + '%';
    $$('.ms', tl).forEach((m, i) => m.classList.toggle('done', p >= i / 3 - 0.02));
    // process auto step by scroll
    autoStep();
  }
  addEventListener('scroll', onScroll, { passive: true });

  // cursor glow
  const glow = $('#glow');
  addEventListener('pointermove', e => { glow.style.left = e.clientX + 'px'; glow.style.top = e.clientY + 'px'; });

  // 3D viewers
  let heroV = null, machV = null;
  function mk(id, fbId, opts) {
    const c = $(id); const fb = $(fbId);
    const v = new FilamentlyViewer(c, opts);
    c.addEventListener('nogl', () => { c.style.display = 'none'; fb.hidden = false; });
    return v;
  }
  heroV = mk('#heroCanvas', '#heroFallback', { view: 'hero', idleSpin: 0.12 });
  machV = mk('#machineCanvas', '#machineFallback', { view: 'overview', idleSpin: 0 });
  $$('.gallery canvas').forEach(c => {
    const v = new FilamentlyViewer(c, { view: c.dataset.view, idleSpin: 0.25 });
    if (v.cur) { v.cur.dist *= 1.55; v.tgt.dist *= 1.55; }
    c.addEventListener('nogl', () => { c.style.display = 'none'; });
  });
  const setTool = name => $$('.viewer-tools button').forEach(b => b.classList.toggle('on', b.dataset.view === name));
  $$('.viewer-tools button').forEach(b => b.addEventListener('click', () => { machV && machV.setView && machV.setView(b.dataset.view); setTool(b.dataset.view); $$('.features li').forEach(l => l.classList.remove('on')); }));
  $$('.features li').forEach(li => {
    const go = () => { machV && machV.setView && machV.setView(li.dataset.view); setTool(li.dataset.view); $$('.features li').forEach(l => l.classList.toggle('on', l === li)); };
    li.addEventListener('mouseenter', go); li.addEventListener('click', go);
  });

  // process steps
  const proc = $('#process'), steps = $$('.step');
  function setStage(i) {
    steps.forEach((s, k) => s.classList.toggle('active', k === i));
    proc.classList.add('focus');
    $$('.stage', proc).forEach(g => g.classList.toggle('on', g.classList.contains(steps[i].dataset.stage)));
  }
  steps.forEach((s, i) => s.addEventListener('click', () => { manual = Date.now(); setStage(i); }));
  let manual = 0, curStep = -1;
  function autoStep() {
    if (Date.now() - manual < 4000) return;
    const r = $('#steps').getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return;
    const p = Math.max(0, Math.min(.999, (innerHeight * .8 - r.top) / (r.height + innerHeight * .3)));
    const i = Math.floor(p * 4); if (i !== curStep) { curStep = i; setStage(i); }
  }
  setInterval(() => { // gentle auto-cycle when idle
    const r = $('#steps').getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight || Date.now() - manual < 6000) return;
    curStep = (curStep + 1) % 4; setStage(curStep);
  }, 3500);

  // tilt gallery
  if (!reduce) $$('.tilt').forEach(f => {
    f.addEventListener('pointermove', e => { const r = f.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5; f.style.transform = `perspective(700px) rotateY(${x * 10}deg) rotateX(${-y * 10}deg) scale(1.03)`; });
    f.addEventListener('pointerleave', () => f.style.transform = '');
  });
  // magnetic buttons
  if (!reduce) $$('.btn').forEach(b => {
    b.addEventListener('pointermove', e => { const r = b.getBoundingClientRect(); b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * .15}px,${(e.clientY - r.top - r.height / 2) * .25}px)`; });
    b.addEventListener('pointerleave', () => b.style.transform = '');
  });

  // contact form -> mailto
  $('#form').addEventListener('submit', e => {
    e.preventDefault(); const f = new FormData(e.target);
    location.href = 'mailto:hello@filamently.com?subject=' + encodeURIComponent('Filamently — message from ' + f.get('name')) + '&body=' + encodeURIComponent(f.get('msg') + '\n\n' + f.get('name') + ' <' + f.get('email') + '>');
  });
  onScroll();
})();
