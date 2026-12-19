(() => {
  const $ = s => document.querySelector(s);
  const MAX = 4000;
  // Illustrative milliseconds: [slow, fixed, which fix changes it]
  const phases = [
    { name: 'System starts your process', slow: 350, fast: 350, fix: null, color: '#b9b4a6' },
    { name: 'Before the first screen', slow: 1400, fast: 250, fix: 'f1', color: '#ff5a1f' },
    { name: 'First screen waits', slow: 1300, fast: 300, fix: 'f2', color: '#e8a317' },
    { name: 'Running uncompiled code', slow: 700, fast: 250, fix: 'f3', color: '#6b5bd2' },
    { name: 'Draw the first frame', slow: 250, fast: 250, fix: null, color: '#1fa463' }
  ];
  const tl = $('#tl'), key = $('#key');
  const segs = phases.map(p => {
    const s = document.createElement('i');
    s.style.background = p.color;
    tl.appendChild(s);
    const li = document.createElement('li');
    li.innerHTML = '<span class="sw"></span><span class="nm"></span><span class="ms"></span>';
    li.querySelector('.sw').style.background = p.color;
    li.querySelector('.nm').textContent = p.name;
    key.appendChild(li);
    return { s, ms: li.querySelector('.ms') };
  });

  function render() {
    let total = 0;
    phases.forEach((p, i) => {
      const on = p.fix && $('#' + p.fix).checked;
      const ms = on ? p.fast : p.slow;
      total += ms;
      segs[i].s.style.width = (ms / MAX * 100) + '%';
      segs[i].ms.textContent = ms + ' ms';
    });
    $('#total').textContent = (total / 1000).toFixed(1) + ' s';
    const saved = MAX - total;
    $('#verdict').textContent = saved === 0
      ? 'Feels slow. Switch on a fix.'
      : 'Saved ' + (saved / 1000).toFixed(1) + ' s' + (total <= 1500 ? ', and the app feels quick.' : '.');
  }
  ['f1', 'f2', 'f3'].forEach(id => $('#' + id).addEventListener('change', render));
  render();
})();
