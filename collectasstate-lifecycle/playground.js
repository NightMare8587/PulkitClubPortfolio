(() => {
  const $ = s => document.querySelector(s);
  const TICK = 400, CAP = 30, GRACE = 5000;
  let timer = null, inBg = false, started = false, bgSince = 0;
  const rows = {
    plain: { el: $('#j-plain'), got: 0, wasted: 0, up: 'running' },
    life: { el: $('#j-life'), got: 0, wasted: 0, up: 'running' }
  };

  function paint() {
    const p = rows.plain, l = rows.life;
    // collectAsState: always collecting, so the upstream never stops
    p.el.querySelector('.st').textContent = !started ? 'not started'
      : (inBg ? 'still collecting in the background · ' : 'collecting · ') + p.got + ' values'
        + (p.wasted ? ' (' + p.wasted + ' while hidden)' : '');
    p.el.classList.toggle('leak', started && inBg);
    p.el.querySelector('.bar i').style.width = Math.min(100, p.got / CAP * 100) + '%';
    // collectAsStateWithLifecycle: pauses below STARTED, upstream stops after 5 s
    let ls;
    if (!started) ls = 'not started';
    else if (!inBg) ls = 'collecting · ' + l.got + ' values';
    else if (l.up === 'running') {
      const left = Math.max(0, Math.ceil((GRACE - (Date.now() - bgSince)) / 1000));
      ls = 'paused · upstream stops in ' + left + ' s · ' + l.got + ' values';
    } else ls = 'paused · upstream stopped · ' + l.got + ' values';
    l.el.querySelector('.st').textContent = ls;
    l.el.classList.toggle('done', started && !inBg);
    l.el.querySelector('.bar i').style.width = Math.min(100, l.got / CAP * 100) + '%';
  }

  function tick() {
    const p = rows.plain, l = rows.life;
    if (p.got < CAP) { p.got++; if (inBg) p.wasted++; }
    if (!inBg && l.got < CAP) l.got++;
    if (inBg && l.up === 'running' && Date.now() - bgSince >= GRACE) l.up = 'stopped';
    paint();
    if (p.got >= CAP && (l.got >= CAP || inBg)) { /* keep ticking to show the countdown */ }
  }

  function log(t) { $('#log').textContent = t; }

  $('#start').addEventListener('click', () => {
    started = true; inBg = false;
    Object.values(rows).forEach(r => { r.got = 0; r.wasted = 0; r.up = 'running'; });
    clearInterval(timer); timer = setInterval(tick, TICK);
    $('#a-home').disabled = false; $('#a-back').disabled = true;
    log('Both screens collect a Flow that emits every 0.4 s. Press Home.');
    paint();
  });
  $('#a-home').addEventListener('click', () => {
    inBg = true; bgSince = Date.now();
    $('#a-home').disabled = true; $('#a-back').disabled = false;
    log('App is in the background. collectAsState does not know and keeps working. collectAsStateWithLifecycle stopped at once.');
    paint();
  });
  $('#a-back').addEventListener('click', () => {
    inBg = false; rows.life.up = 'running';
    $('#a-home').disabled = false; $('#a-back').disabled = true;
    log('Back on screen. The lifecycle version resumes from its last value, with no empty flash.');
    paint();
  });
  paint();
})();
