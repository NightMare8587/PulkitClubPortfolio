(() => {
  const $ = s => document.querySelector(s);
  const KB = { 10: 10, 50: 50, 500: 500, 5000: 5000, 20000: 20000 };
  let size = 5000;
  const cache = {};

  function payload(kb) {
    if (cache[kb]) return cache[kb];
    const rows = [];
    let s = 0;
    while (s < kb * 1024) {
      const r = { id: rows.length, name: 'item ' + rows.length, price: rows.length * 1.5, tags: ['a', 'b', 'c'], active: true };
      rows.push(r);
      s += 90;
    }
    return (cache[kb] = JSON.stringify(rows));
  }

  const REPEAT = 10; // a phone is slower than a computer, so decode several times
  const workerSrc = 'onmessage=e=>{let n;for(let i=0;i<' + REPEAT + ';i++)n=JSON.parse(e.data).length;postMessage(n)}';
  const worker = new Worker(URL.createObjectURL(new Blob([workerSrc])));

  // spinners driven by JS so a blocked thread visibly freezes them
  const spinners = ['#spin-main', '#spin-iso'].map(id => {
    const el = $(id), st = { el, a: 0, last: performance.now(), max: 0 };
    return st;
  });
  (function loop(t) {
    spinners.forEach(s => {
      s.max = Math.max(s.max, t - s.last);
      s.last = t;
      s.a = (s.a + 4) % 360;
      s.el.style.transform = 'rotate(' + s.a + 'deg)';
    });
    requestAnimationFrame(loop);
  })(performance.now());

  const frame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));

  async function run(which) {
    const btns = document.querySelectorAll('.col button');
    btns.forEach(b => (b.disabled = true));
    const st = spinners[which], out = which ? $('#out-iso') : $('#out-main');
    out.textContent = 'working…'; out.className = 'out';
    const text = payload(size);
    await frame();
    st.max = 0;
    await frame();
    st.max = 0;
    const t0 = performance.now();
    if (which === 0) { for (let i = 0; i < REPEAT; i++) JSON.parse(text); }
    else await new Promise(r => { worker.onmessage = r; worker.postMessage(text); });
    const took = Math.round(performance.now() - t0);
    await frame();
    const freeze = Math.round(st.max);
    const bad = freeze > 100;
    out.className = 'out ' + (bad ? 'bad' : 'ok');
    out.textContent = 'Done in ' + took + ' ms · screen froze ' + (freeze < 40 ? '0' : freeze) + ' ms';
    btns.forEach(b => (b.disabled = false));
  }

  document.querySelectorAll('.sizes button').forEach(b => b.addEventListener('click', () => {
    size = +b.dataset.kb;
    document.querySelectorAll('.sizes button').forEach(x => x.classList.toggle('on', x === b));
    $('#out-main').textContent = ''; $('#out-iso').textContent = '';
  }));
  $('#run-main').addEventListener('click', () => run(0));
  $('#run-iso').addEventListener('click', () => run(1));
})();
