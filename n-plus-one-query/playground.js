(() => {
  const $ = s => document.querySelector(s);
  const RT = 4, ROW = 0.1;      // illustrative: ms per round trip, ms per row returned
  const MAX = (200 + 1) * RT + 200 * ROW;
  function render() {
    const n = +$('#n').value;
    $('#rows').textContent = n;
    const q1 = n + 1, t1 = q1 * RT + n * ROW;
    const t2 = RT + n * ROW;
    $('#j-n1 .st').textContent = q1 + ' queries · ' + Math.round(t1) + ' ms';
    $('#j-jn .st').textContent = '1 query · ' + Math.round(t2) + ' ms';
    $('#j-n1 .bar i').style.width = (t1 / MAX * 100) + '%';
    $('#j-jn .bar i').style.width = (t2 / MAX * 100) + '%';
    $('#j-n1').classList.toggle('dead', t1 > 100);
    $('#log').textContent = n === 1
      ? 'With one row there is no difference. This is why it passes testing.'
      : 'The joined query is ' + (t1 / t2).toFixed(0) + 'x faster, and the gap grows with every row you add.';
  }
  $('#n').addEventListener('input', render);
  render();
})();
