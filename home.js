(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;

  // ---------- greeting, clock, year ----------
  const tick = () => {
    const d = new Date(), h = d.getHours();
    $('#greeting').textContent = h >= 5 && h < 12 ? 'Good morning' : h >= 12 && h < 17 ? 'Good afternoon' : h >= 17 && h < 22 ? 'Good evening' : 'Up late';
    $('#clock').textContent = "It's " + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' where you are.';
  };
  tick(); setInterval(tick, 30000);
  $('#yr').textContent = new Date().getFullYear();

  // ---------- articles: five first, the rest one click away ----------
  const list = $('.posts'), more = $('#more');
  list.classList.add('short');
  more.textContent = 'Show all ' + list.children.length + ' articles';
  more.addEventListener('click', () => {
    const open = !list.classList.toggle('short');
    more.setAttribute('aria-expanded', open);
    more.textContent = open ? 'Show fewer' : 'Show all ' + list.children.length + ' articles';
    window.ScrollTrigger?.refresh();
    if (!open) go($('#articles'));
  });

  // ---------- smooth scrolling ----------
  const smooth = !still && window.Lenis && window.gsap;
  const lenis = smooth ? new Lenis({ lerp: 0.1 }) : null;
  const go = (el) => lenis ? lenis.scrollTo(el, { duration: 1.4 }) : el.scrollIntoView({ behavior: still ? 'auto' : 'smooth' });
  $$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
    const el = $(a.getAttribute('href'));
    if (!el) return;
    e.preventDefault();
    go(el);
    history.replaceState(null, '', a.getAttribute('href'));
    if (!el.hasAttribute('tabindex')) el.tabIndex = -1;
    el.focus({ preventScroll: true });
  }));

  // ---------- progress rail, header tone, project counter ----------
  const chapters = $$('.rail a').map((a) => $(a.getAttribute('href'))), dots = $$('.rail a'), rail = $('.rail'), fill = $('.track>i'), top = $('.top');
  const stops = $$('.stop'), show = $('.show'), items = $$('.p');
  let current = -1;
  function update() {
    const y = scrollY, max = document.documentElement.scrollHeight - innerHeight;
    const starts = chapters.map((c) => Math.min(Math.round(c.getBoundingClientRect().top + y), max));
    starts[starts.length - 1] = Math.min(starts.at(-1), max);
    let i = 0;
    while (i < starts.length - 1 && y >= starts[i + 1] - 2) i++;
    const next = starts[i + 1] ?? max;
    const part = next > starts[i] ? Math.min(1, Math.max(0, (y - starts[i]) / (next - starts[i]))) : 0;
    const done = y >= max - 4;
    fill.style.transform = `scaleY(${done ? 1 : (i + part) / (starts.length - 1)})`;
    if (done) i = starts.length - 1;
    if (i !== current) {
      current = i;
      dots.forEach((d, n) => { d.classList.toggle('done', n <= i); d.classList.toggle('now', n === i); n === i ? d.setAttribute('aria-current', 'step') : d.removeAttribute('aria-current'); });
      $('#chapter').textContent = String(i + 1).padStart(2, '0');
    }
    const contactTop = $('#contact').getBoundingClientRect().top;
    const dark = show.getBoundingClientRect().bottom > 60;
    top.classList.toggle('light', !dark);
    top.classList.toggle('dim', dark && y > 40 && !show.classList.contains('live'));
    top.classList.toggle('on-accent', contactTop < 40);
    top.classList.toggle('solid', !dark && contactTop >= 40);
    rail.classList.toggle('on-accent', contactTop < innerHeight / 2);
    rail.classList.toggle('finished', done);
    stops.forEach((s) => s.classList.toggle('lit', s.getBoundingClientRect().top < innerHeight * 0.68));
  }
  addEventListener('scroll', update, { passive: true });
  addEventListener('resize', update);
  update();

  // ---------- the stage: seven screens become one phone ----------
  const STEPS = 7.3;                                   // timeline length, one unit per project
  const live = window.gsap && window.ScrollTrigger && !still && innerHeight >= 560;
  if (live) show.classList.add('live');
  const at = (t) => show.offsetTop + (show.offsetHeight - innerHeight) * (t / STEPS);
  // keyboard users: scroll to the project whose link has focus
  items.forEach((item, n) => item.addEventListener('focusin', (e) => {
    if (!live || !e.target.matches(':focus-visible')) return;
    lenis ? lenis.scrollTo(at(n + 1.15), { immediate: true }) : scrollTo(0, at(n + 1.15));
  }));
  function buildStage() {
    const phones = items.map((p) => $('.device', p)), copies = items.map((p) => $('.copy', p));
    const slot = [0, -1, 1, -2, 2, -3, 3];             // the first project starts in the middle
    const narrow = () => innerWidth < 821;
    const fanScale = () => (narrow() ? 0.5 : Math.min(0.52, innerWidth / (phones[0].offsetWidth * 7.9)));
    const restX = () => (narrow() ? 0 : innerWidth * 0.2);
    const restY = () => (narrow() ? -innerHeight * 0.17 : 24);
    gsap.set(phones, { xPercent: -50, yPercent: -50 });
    gsap.set(copies, { opacity: 0 });
    const tl = gsap.timeline({ defaults: { ease: 'power2.inOut' }, scrollTrigger: { trigger: show, start: 'top top', end: 'bottom bottom', scrub: 0.4, invalidateOnRefresh: true,
      onUpdate: (s) => { const t = s.progress * STEPS, n = t < 0.7 ? -1 : Math.min(6, Math.max(0, Math.floor(t - 0.6))); items.forEach((p, i) => p.classList.toggle('on', i === n)); } } });
    phones.forEach((el, i) => {
      tl.fromTo(el, {
        x: () => slot[i] * phones[0].offsetWidth * fanScale() * 1.1,
        y: () => innerHeight * (narrow() ? 0.33 : 0.34) + Math.abs(slot[i]) * 22,
        scale: fanScale, rotation: slot[i] * 4, opacity: 1,
      }, { x: restX, y: restY, scale: 1, rotation: 0, duration: 1 }, 0);
    });
    // the first screen stays on top while the others tuck in behind it, so nothing turns see-through
    tl.fromTo(phones[0], { zIndex: 20 }, { zIndex: 1, duration: 0.01, immediateRender: true }, 1.02);
    tl.to(phones.slice(1), { opacity: 0, duration: 0.01 }, 1.01);
    tl.to('.head', { opacity: 0, y: -90, duration: 0.45 }, 0);
    tl.fromTo(copies[0], { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 0.3 }, 0.75);
    tl.to(show, { backgroundColor: items[0].dataset.tone, duration: 0.3 }, 0.7);
    for (let i = 1; i < 7; i++) {
      const t = i + 0.45;
      tl.to(copies[i - 1], { opacity: 0, y: -40, duration: 0.25 }, t);
      tl.fromTo(phones[i], { clipPath: 'inset(100% 0% 0% 0% round 34px)' },
        { clipPath: 'inset(0% 0% 0% 0% round 34px)', duration: 0.55, immediateRender: false }, t);
      tl.to(phones[i], { opacity: 1, duration: 0.01 }, t);
      tl.fromTo($('img', phones[i]), { scale: 1.25 }, { scale: 1, duration: 0.55 }, t);
      tl.to(show, { backgroundColor: items[i].dataset.tone, duration: 0.5 }, t);
      tl.fromTo(copies[i], { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 0.25, immediateRender: false }, t + 0.3);
    }
    tl.to({}, { duration: 0.01 }, STEPS - 0.01);
  }

  // ---------- scroll choreography ----------
  if (window.gsap && window.ScrollTrigger && !still) {
    gsap.registerPlugin(ScrollTrigger);
    if (lenis) {
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add((t) => lenis.raf(t * 1000));
      gsap.ticker.lagSmoothing(0);
    }
    const scrub = (trigger, start, end) => ({ trigger, start, end, scrub: true });

    if (live) buildStage();

    // 02: words arrive as you scroll, the photo unmasks
    const about = $('.about'), words = $('.words');
    words.innerHTML = words.textContent.trim().split(/\s+/).map((w) => `<span>${w}</span>`).join(' ');
    if (innerHeight > 620) about.classList.add('pinned');
    gsap.fromTo('.words span', { opacity: 0.14 }, { opacity: 1, stagger: 0.1, ease: 'none', scrollTrigger: scrub(about, 'top 45%', 'bottom 115%') });
    gsap.fromTo('.frame', { clipPath: 'inset(100% 0% 0% 0% round 18px)' }, { clipPath: 'inset(0% 0% 0% 0% round 18px)', ease: 'none', scrollTrigger: scrub(about, 'top 80%', 'top 5%') });
    gsap.fromTo('.frame img', { scale: 1.45 }, { scale: 1.08, ease: 'none', scrollTrigger: scrub(about, 'top 80%', 'bottom bottom') });

    // 04: the line draws itself
    gsap.fromTo('.line i', { scaleY: 0 }, { scaleY: 1, ease: 'none', scrollTrigger: scrub('.line-wrap', 'top 68%', 'bottom 68%') });
    stops.forEach((s) => gsap.from(s.children, { x: 36, autoAlpha: 0, stagger: 0.08, duration: 0.7, ease: 'power3.out', scrollTrigger: { trigger: s, start: 'top 82%', toggleActions: 'play none none reverse' } }));

    // 05: headings wipe in from the side
    $$('.title').forEach((t) => gsap.fromTo(t, { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', ease: 'none', scrollTrigger: scrub(t, 'top 92%', 'top 55%') }));

    // 06: the colour opens up, then the words rise
    gsap.fromTo('.contact', { clipPath: 'inset(0% 7% 0% 7% round 40px)' }, { clipPath: 'inset(0% 0% 0% 0% round 0px)', ease: 'none', scrollTrigger: scrub('.contact', 'top bottom', 'top 20%') });
    gsap.from('.contact h2 .mask>span', { yPercent: 108, stagger: 0.12, duration: 1, ease: 'power4.out', scrollTrigger: { trigger: '.contact', start: 'top 55%', toggleActions: 'play none none reverse' } });

    addEventListener('load', () => ScrollTrigger.refresh());
    document.fonts?.ready.then(() => ScrollTrigger.refresh());
  }

  // ---------- pointer details ----------
  if (fine && !still) {
    $$('.magnetic').forEach((el) => {
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        el.style.translate = `${(e.clientX - r.left - r.width / 2) * 0.22}px ${(e.clientY - r.top - r.height / 2) * 0.3}px`;
      });
      el.addEventListener('pointerleave', () => { el.style.translate = ''; });
    });
    const peek = $('.peek'), img = $('img', peek);
    $$('.post').forEach((p) => {
      p.addEventListener('pointerenter', () => { img.src = $('.thumb', p).getAttribute('src'); peek.classList.add('on'); });
      p.addEventListener('pointerleave', () => peek.classList.remove('on'));
    });
    addEventListener('pointermove', (e) => {
      peek.style.translate = `${Math.min(e.clientX + 28, innerWidth - 370)}px ${e.clientY - 90}px`;
    }, { passive: true });
  }

  // ---------- offline screen ----------
  const off = $('#offline');
  const sync = () => { off.hidden = navigator.onLine; };
  addEventListener('online', sync); addEventListener('offline', sync);
  $('#retry').addEventListener('click', () => { if (navigator.onLine) location.reload(); });
  sync();
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});

  // ---------- copy email ----------
  const cp = $('#copy-mail');
  cp.addEventListener('click', async () => {
    const i = $('i', cp);
    try { await navigator.clipboard.writeText(cp.dataset.mail); i.textContent = 'copied'; }
    catch { i.textContent = 'select and copy'; }
    setTimeout(() => { i.textContent = 'copy'; }, 2000);
  });

  // ---------- message form. The Web3Forms access key is public by design: it only sends mail to its owner. ----------
  const form = $('#msg'), status = $('#msg-status');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(form));
    if (d.botcheck) return;
    if (!d.name.trim() || !/^\S+@\S+\.\S+$/.test(d.email) || !d.message.trim()) { status.textContent = 'Please fill in your name, a valid email and a message.'; return; }
    const btn = $('button', form);
    btn.disabled = true; status.textContent = 'Sending…';
    try {
      const r = await fetch('https://api.web3forms.com/submit', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ access_key: 'e9f62f2b-1c60-4aa0-9c5c-fddb07a5a8db', subject: 'Message from pulkit.club', from_name: d.name, name: d.name, email: d.email, message: d.message }),
      });
      const j = await r.json();
      if (!j.success) throw new Error(j.message || 'failed');
      form.reset(); status.textContent = 'Sent. I will get back to you soon.';
    } catch { status.textContent = 'Could not send. Please email contact@pulkit.club instead.'; }
    btn.disabled = false;
  });
})();
