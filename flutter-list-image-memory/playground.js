(() => {
  const $ = s => document.querySelector(s);
  const PX = 288;   // 96 logical pixels at 3x
  const mb = b => (b / 1e6 >= 100 ? Math.round(b / 1e6) : (b / 1e6).toFixed(1)) + ' MB';
  function render() {
    const n = +$('#n').value;
    const [w, h] = $('#src').value.split('x').map(Number);
    const full = w * h * 4 * n;
    const small = Math.round(w * PX / h) * PX * 4 * n;
    const max = 8160 * 6120 * 4 * 40;
    $('#rows').textContent = n;
    $('#j-full .st').textContent = mb(full);
    $('#j-small .st').textContent = mb(small);
    // square-root scale, so the small bar stays visible
    $('#j-full .bar i').style.width = Math.sqrt(full / max) * 100 + '%';
    $('#j-small .bar i').style.width = Math.sqrt(small / max) * 100 + '%';
    $('#j-full').classList.toggle('dead', full > 104857600);
    $('#log').textContent = 'Full size needs ' + Math.round(full / small) + ' times more memory for the same pixels on screen.';
  }
  $('#n').addEventListener('input', render);
  $('#src').addEventListener('change', render);
  render();
})();
