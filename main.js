(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const body = document.body;
  const NS = 'http://www.w3.org/2000/svg';

  // ---------- time of day ----------
  const phaseFor = h => h >= 5 && h < 8 ? 'dawn' : h >= 8 && h < 16 ? 'day' : h >= 16 && h < 19 ? 'sunset' : 'night';
  const greet = { dawn: 'Good morning', day: 'Good afternoon', sunset: 'Good evening', night: 'Good night' };
  // sun/moon centre in the 1200x700 viewBox
  const sunPos = { dawn: [250, 400], day: [620, 130], sunset: [830, 430], night: [900, 150] };
  let mode = 'auto', phase = '';

  function applyPhase(p) {
    phase = p; body.dataset.phase = p;
    const [x, y] = sunPos[p];
    const sun = $('#sun'); sun.dataset.x = x; sun.dataset.y = y;
    $('#stars').style.opacity = p === 'night' ? 1 : p === 'dawn' ? .25 : 0;
    $('#craters').setAttribute('opacity', p === 'night' ? 1 : 0);
    $('#phase-label').textContent = { dawn: 'sunrise', day: 'noon', sunset: 'sunset', night: 'night' }[p];
    $('#greeting').textContent = greet[p];
    $$('.phase-switch button').forEach(b => b.classList.toggle('on', b.dataset.set === (mode === 'auto' ? 'auto' : p)));
    onScroll();
  }
  function tick() {
    const d = new Date();
    $('#clock').textContent = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    if (mode === 'auto') { const p = phaseFor(d.getHours()); if (p !== phase) applyPhase(p); }
  }
  $$('.phase-switch button').forEach(b => b.addEventListener('click', () => {
    mode = b.dataset.set; applyPhase(mode === 'auto' ? phaseFor(new Date().getHours()) : mode);
  }));

  // ---------- procedural scenery ----------
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function trees(id, baseY, count, hMin, hMax, wRatio) {
    const g = $('#' + id); let d = '';
    for (let i = 0; i < count; i++) {
      const x = -20 + (1240 / count) * i + rnd() * 20, h = hMin + rnd() * (hMax - hMin), w = h * wRatio, tiers = 3;
      d += `M${x} ${baseY}`;
      for (let t = 0; t < tiers; t++) {
        const y1 = baseY - h * (t / tiers) * .85, y2 = baseY - h * ((t + 1) / tiers) * .95 - 4;
        const tw = w * (1 - t / (tiers + .6));
        d += `L${x - tw / 2} ${y1}L${x - tw / 5} ${y1}L${x - tw / 3} ${y2 + h * .12}`;
      }
      d += `L${x} ${baseY - h}`;
      for (let t = tiers - 1; t >= 0; t--) {
        const y1 = baseY - h * (t / tiers) * .85, y2 = baseY - h * ((t + 1) / tiers) * .95 - 4;
        const tw = w * (1 - t / (tiers + .6));
        d += `L${x + tw / 3} ${y2 + h * .12}L${x + tw / 5} ${y1}L${x + tw / 2} ${y1}`;
      }
      d += 'Z';
    }
    const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d + `M-20 ${baseY}H1240V720H-20Z`); g.appendChild(p);
  }
  trees('f1', 520, 70, 40, 85, .32); trees('f2', 590, 46, 80, 160, .34); trees('f3', 680, 28, 140, 290, .36);
  $('#hills').setAttribute('d', 'M0 520Q150 430 300 480T620 470T920 500T1200 450V700H0Z');
  for (let i = 0; i < 90; i++) {
    const c = document.createElementNS(NS, 'circle');
    c.setAttribute('cx', rnd() * 1200); c.setAttribute('cy', rnd() * 380); c.setAttribute('r', .5 + rnd() * 1.4);
    c.setAttribute('opacity', .4 + rnd() * .6); $('#stars').appendChild(c);
  }

  // ---------- scroll parallax: hero landscape animates away ----------
  const hero = $('.hero'), layers = $$('.layer'), copy = $('.hero-copy');
  function onScroll() {
    const max = hero.offsetHeight - innerHeight;
    const p = Math.min(1, Math.max(0, scrollY / max));
    layers.forEach(l => {
      const s = +l.dataset.speed, id = l.id;
      if (id === 'sun') { // sun/moon sinks (or rises at night) as you scroll
        const x = +l.dataset.x || 830, y = +l.dataset.y || 430;
        const dir = phase === 'night' ? 1 : 1;
        l.setAttribute('transform', `translate(${x} ${y + p * 260 * dir})`);
      } else if (!l.classList.contains('clouds') && !l.classList.contains('birds')) {
        l.style.transform = `translateY(${-p * s * 90}px) scale(${1 + p * s * .06})`;
      } else if (l.classList.contains('birds')) {
        l.style.transform = `translate(${-p * 400}px,${-p * 220}px)`;
      } else { l.style.transform = `translateY(${-p * 40}px)`; }
    });
    copy.style.opacity = 1 - p * 1.6; copy.style.transform = `translateY(${-p * 80}px)`;
  }
  addEventListener('scroll', () => requestAnimationFrame(onScroll), { passive: true });
  addEventListener('resize', onScroll);

  // ---------- reveal on scroll ----------
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .2 });
  $$('.reveal').forEach(el => io.observe(el));

  // ---------- offline screen ----------
  const off = $('#offline');
  const sync = () => { off.hidden = navigator.onLine; };
  addEventListener('online', sync); addEventListener('offline', sync);
  $('#retry').addEventListener('click', () => { if (navigator.onLine) location.reload(); else off.animate([{ translate: '0' }, { translate: '8px' }, { translate: '0' }], 200); });
  sync();

  const cp = $('#copy-mail');
  cp.addEventListener('click', async () => {
    const i = $('i', cp);
    try { await navigator.clipboard.writeText(cp.dataset.mail); i.textContent = 'copied ✓'; cp.classList.add('done'); }
    catch { i.textContent = 'press ⌘/Ctrl+C'; const r = document.createRange(); r.selectNodeContents(cp.firstChild); getSelection().removeAllRanges(); getSelection().addRange(r); }
    setTimeout(() => { i.textContent = 'copy'; cp.classList.remove('done'); }, 2000);
  });

  // Message form. The Web3Forms access key is public by design: it only lets a form send mail to its owner.
  const WEB3FORMS_KEY = 'e9f62f2b-1c60-4aa0-9c5c-fddb07a5a8db';
  const form = $('#msg'), status = $('#msg-status');
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(form));
    status.className = 'msg-status';
    if (d.botcheck) return;
    if (!d.name.trim() || !/^\S+@\S+\.\S+$/.test(d.email) || !d.message.trim()) { status.textContent = 'Please fill in your name, a valid email and a message.'; status.classList.add('err'); return; }
    const btn = $('button', form);
    // Until the key is set, fall back to the visitor's own mail app so the form never silently drops a message.
    if (WEB3FORMS_KEY.startsWith('REPLACE')) {
      status.textContent = 'Opening your mail app… if nothing opens, email contact@pulkit.club directly.'; status.classList.add('err');
      location.href = 'mailto:contact@pulkit.club?subject=' + encodeURIComponent('Hello from ' + d.name) + '&body=' + encodeURIComponent(d.message + '\n\n' + d.name + ' (' + d.email + ')');
      return;
    }
    btn.disabled = true; status.textContent = 'Sending…';
    try {
      const r = await fetch('https://api.web3forms.com/submit', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ access_key: WEB3FORMS_KEY, subject: 'Message from pulkit.club', from_name: d.name, name: d.name, email: d.email, message: d.message }),
      });
      const j = await r.json();
      if (!j.success) throw new Error(j.message || 'failed');
      form.reset(); status.textContent = 'Sent. I will get back to you soon.'; status.classList.add('ok');
    } catch { status.textContent = 'Could not send. Please email contact@pulkit.club instead.'; status.classList.add('err'); }
    btn.disabled = false;
  });

  $('#yr').textContent = new Date().getFullYear();
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
  applyPhase(phaseFor(new Date().getHours())); tick(); setInterval(tick, 30000);

  // ---------- featured works carousel (endless) ----------
  (() => {
    const track = $('#cards'); if (!track) return;
    const slides = $$('.work', track), n = slides.length, count = $('#car-count');
    const clone = el => { const c = el.cloneNode(true); c.setAttribute('aria-hidden', 'true'); c.tabIndex = -1; $$('a', c).forEach(x => x.tabIndex = -1); c.removeAttribute('id'); return c; };
    track.prepend(clone(slides[n - 1])); track.append(clone(slides[0]));
    const w = () => track.clientWidth;
    const raw = () => Math.round(track.scrollLeft / w());
    const jump = r => track.scrollTo({ left: r * w(), behavior: 'auto' });
    const show = () => { const i = ((raw() - 1) % n + n) % n; count.textContent = String(i + 1).padStart(2, '0') + ' / ' + String(n).padStart(2, '0'); };
    // Buttons: snapping is switched off while we scroll (Safari fights smooth scroll inside a snap container),
    // then we make sure we landed exactly on the slide and switch snapping back on.
    let t, g, moving = false;
    const settle = () => { if (moving) return; const r = raw(); if (r === 0) jump(n); else if (r === n + 1) jump(1); show(); };
    const go = d => {
      const target = (raw() + d) * w();
      moving = true; track.style.scrollSnapType = 'none';
      track.scrollTo({ left: target, behavior: 'smooth' });
      clearTimeout(g);
      g = setTimeout(() => {
        if (Math.abs(track.scrollLeft - target) > 2) track.scrollLeft = target;
        track.style.scrollSnapType = ''; moving = false; settle();
      }, 600);
    };
    jump(1); show();
    $('#car-prev').addEventListener('click', () => go(-1));
    $('#car-next').addEventListener('click', () => go(1));
    track.addEventListener('scroll', () => { show(); clearTimeout(t); t = setTimeout(settle, 120); }, { passive: true });
    track.addEventListener('scrollend', settle);
    track.addEventListener('keydown', e => { if (e.key === 'ArrowRight') { e.preventDefault(); go(1); } if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); } });
    addEventListener('resize', () => !moving && jump(((raw() - 1 + n) % n) + 1));
  })();
})();
