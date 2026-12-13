(() => {
  const $ = s => document.querySelector(s);
  const LIMIT = 5000, MAX = 7000;
  function draw() {
    const lg = +$('#in-logic').value, ui = +$('#in-ui').value;
    $('#v-logic').textContent = (lg / 1000).toFixed(1) + ' s';
    $('#v-ui').textContent = (ui / 1000).toFixed(1) + ' s';
    $('#bar-logic').style.width = (lg / MAX * 100) + '%';
    $('#bar-ui').style.width = (ui / MAX * 100) + '%';
    const total = lg + ui, bad = total >= LIMIT;
    const v = $('#verdict');
    v.className = 'verdict ' + (bad ? 'bad' : 'ok');
    v.textContent = (total / 1000).toFixed(1) + ' s on the main thread · ' + (bad ? 'ANR' : 'app still responds');
  }
  $('#lim').style.left = (LIMIT / MAX * 100) + '%';
  ['#in-logic', '#in-ui'].forEach(s => $(s).addEventListener('input', draw));
  draw();
})();
