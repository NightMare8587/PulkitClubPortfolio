(() => {
  const $ = s => document.querySelector(s);
  const DUR = 8000;
  const jobs = {
    vm: { el: $('#j-vm') }, lc: { el: $('#j-lc') }, gl: { el: $('#j-gl') }
  };
  const btn = { rot: $('#a-rot'), home: $('#a-home'), back: $('#a-back') };
  let raf = 0, last = 0, screenGone = false;

  const set = (j, cls, text) => {
    j.el.className = 'job' + (cls ? ' ' + cls : '');
    j.el.querySelector('.st').textContent = text;
  };
  const alive = j => j.state === 'run';
  const kill = (j, why) => { if (alive(j)) { j.state = 'dead'; set(j, 'dead', 'cancelled: ' + why); } };
  const log = t => { $('#log').textContent = t; };
  const lock = on => Object.values(btn).forEach(b => b.disabled = on);

  function tick(now) {
    const dt = now - last; last = now;
    let running = false;
    Object.values(jobs).forEach(j => {
      if (!alive(j)) return;
      j.p = Math.min(1, j.p + dt / DUR);
      j.el.querySelector('i').style.width = (j.p * 100) + '%';
      if (j.p >= 1) {
        j.state = 'done';
        set(j, 'done', screenGone && j === jobs.gl ? 'finished, but the screen is gone' : 'done');
      } else {
        running = true;
        const pct = Math.round(j.p * 100) + '%';
        if (screenGone && j === jobs.gl) set(j, 'leak', 'still running, nobody is watching ' + pct);
        else set(j, '', 'running ' + pct);
      }
    });
    if (running) raf = requestAnimationFrame(tick);
    else { lock(true); }
  }

  $('#start').addEventListener('click', () => {
    cancelAnimationFrame(raf);
    screenGone = false;
    Object.values(jobs).forEach(j => { j.p = 0; j.state = 'run'; j.el.querySelector('i').style.width = '0'; set(j, '', 'running 0%'); });
    lock(false);
    $('#start').textContent = 'Restart';
    log('Jobs started. Now do something to the screen.');
    last = performance.now();
    raf = requestAnimationFrame(tick);
  });

  btn.rot.addEventListener('click', () => {
    kill(jobs.lc, 'Activity destroyed');
    log('Rotate: the Activity is recreated. lifecycleScope died. viewModelScope and GlobalScope kept going.');
  });
  btn.home.addEventListener('click', () => {
    log('Home: the app goes to the background. Nothing is cancelled, because nothing was destroyed.');
  });
  btn.back.addEventListener('click', () => {
    screenGone = true;
    kill(jobs.vm, 'ViewModel cleared');
    kill(jobs.lc, 'Activity destroyed');
    lock(true);
    log('Back: the screen is closed for good. The ViewModel is cleared. GlobalScope keeps running with no screen. That is a leak.');
  });
})();
