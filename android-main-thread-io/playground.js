(() => {
  const $ = s => document.querySelector(s);
  const FRAME = 16;   // frame budget at 60 Hz, in ms
  function row(id, ms, text) {
    $(id + ' .st').textContent = text;
    $(id + ' .bar i').style.width = Math.max(1, ms / 200 * 100) + '%';
    $(id).classList.toggle('dead', ms > FRAME);
  }
  function render() {
    const ms = +$('#n').value;
    const frames = Math.floor(ms / FRAME);
    $('#ms').textContent = ms + ' ms';
    row('#j-commit', ms, 'main thread waits ' + ms + ' ms');
    row('#j-stop', ms, 'main thread waits up to ' + ms + ' ms');
    row('#j-bg', 0, 'write runs off the main thread');
    $('#log').textContent = ms > FRAME
      ? 'About ' + frames + (frames === 1 ? ' frame is' : ' frames are') + ' missed while the main thread waits.'
      : 'Fits inside one frame on this run. A slower device may not.';
  }
  $('#n').addEventListener('input', render);
  render();
})();
