(() => {
  const $ = s => document.querySelector(s);
  const CARD = 0.15, BUDGET = 16;   // illustrative: ms to build one card; frame budget at 60 Hz
  const MAX = 200 * CARD;
  function render() {
    const n = +$('#n').value;
    $('#rows').textContent = n;
    const top = n * CARD;
    $('#j-top .st').textContent = n + (n === 1 ? ' card · ' : ' cards · ') + top.toFixed(1) + ' ms';
    $('#j-leaf .st').textContent = '0 cards · under 1 ms';
    $('#j-top .bar i').style.width = (top / MAX * 100) + '%';
    $('#j-leaf .bar i').style.width = '1%';
    $('#j-top').classList.toggle('dead', top > BUDGET);
    $('#log').textContent = top > BUDGET
      ? 'Building alone is over the 16 ms frame budget, so this tick drops a frame.'
      : 'Still inside 16 ms, but layout and paint need part of that budget too.';
  }
  $('#n').addEventListener('input', render);
  render();
})();
