(() => {
  const $ = s => document.querySelector(s);
  const T = 480, DUR = 14000;              // 8 hours played in 14 seconds
  const WIN = [60, 180, 420], WLEN = 6;    // maintenance windows (illustrative)
  const MSG = [45, 105, 165, 225, 285, 345, 405, 465];
  const defer = r => { const w = WIN.find(w => w >= r); return w === undefined ? null : w; };

  const stage = $('#stage');
  WIN.forEach(w => {
    const d = document.createElement('i');
    d.className = 'win';
    d.style.left = (w / T * 100) + '%';
    d.style.width = (WLEN / T * 100) + '%';
    stage.prepend(d);
  });
  const wins = [...stage.querySelectorAll('.win')];

  let dots = [];
  function build() {
    $('#ln').innerHTML = ''; $('#lh').innerHTML = ''; dots = [];
    const lane = { n: $('#ln').parentNode, h: $('#lh').parentNode };
    const slot = {};
    MSG.forEach(r => {
      [['n', defer(r)], ['h', r]].forEach(([k, at]) => {
        const el = document.createElement('i');
        el.className = 'dot';
        el.style.left = (r / T * 100) + '%';
        lane[k].appendChild(el);
        const idx = at === null ? 0 : (slot[k + at] = (slot[k + at] || 0));
        if (at !== null) slot[k + at]++;
        dots.push({ k, r, at, idx, el });
      });
    });
  }

  const fmt = m => Math.floor(m / 60) + 'h ' + String(Math.floor(m % 60)).padStart(2, '0') + 'm';
  let raf, start;

  function draw(t) {
    $('#cur').style.left = (t / T * 100) + '%';
    $('#clk').textContent = fmt(t);
    const st = t < 5 ? 0 : t < 30 ? 1 : 2;
    document.querySelectorAll('.chip').forEach(c => c.classList.toggle('on', +c.dataset.s === st));
    wins.forEach((w, i) => w.classList.toggle('open', t >= WIN[i] && t <= WIN[i] + WLEN));
    const wait = { n: 0, h: 0 };
    dots.forEach(d => {
      const shown = t >= d.r;
      const done = shown && d.at !== null && t >= d.at;
      d.el.classList.toggle('show', shown);
      d.el.classList.toggle('done', done);
      if (done) d.el.style.left = 'calc(' + (d.at / T * 100) + '% + ' + (d.idx * 18) + 'px)';
      else d.el.style.left = (d.r / T * 100) + '%';
      if (shown && !done) wait[d.k]++;
    });
    $('#c-n').textContent = wait.n;
    $('#c-h').textContent = wait.h;
  }

  function play() {
    cancelAnimationFrame(raf);
    build(); draw(0);
    $('#go').textContent = 'Replay';
    start = performance.now();
    (function tick(now) {
      const t = Math.min(T, (now - start) / DUR * T);
      draw(t);
      if (t < T) raf = requestAnimationFrame(tick);
    })(start);
  }

  $('#go').addEventListener('click', play);
  build(); draw(0);
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(e => {
      if (e[0].isIntersecting) { io.disconnect(); play(); }
    }, { threshold: 0.6 });
    io.observe($('#demo'));
  } else play();
})();
