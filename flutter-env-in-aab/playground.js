(() => {
  const $ = s => document.querySelector(s);
  function row(id, exposed) {
    $(id + ' .st').textContent = exposed ? 'readable in the bundle' : 'not in the bundle';
    $(id + ' .bar i').style.width = exposed ? '100%' : '1%';
    $(id).classList.toggle('dead', exposed);
  }
  function render() {
    row('#j-env', true);
    row('#j-def', true);
    row('#j-srv', false);
    $('#log').textContent = $('#obf').checked
      ? 'Obfuscation is on. The two keys in the app are still readable.'
      : 'Anyone with the app can unzip it and read the first two keys.';
  }
  $('#obf').addEventListener('change', render);
  render();
})();
