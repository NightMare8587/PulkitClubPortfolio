(() => {
  const $ = s => document.querySelector(s);
  const REPLY = 3, MAX = 5;
  function set(id, text, waited, bad) {
    $(id + ' .st').textContent = text;
    $(id + ' .bar i').style.width = (waited / MAX * 100) + '%';
    $(id).classList.toggle('dead', bad);
  }
  function render() {
    const leave = +$('#n').value;
    const early = leave < REPLY;   // at 3 s and later the reply has already arrived
    $('#leave').textContent = leave + ' s';
    set('#j-none', early ? 'setState after dispose' : 'name shown', REPLY, early);
    set('#j-mounted', early ? 'reply ignored at 3 s' : 'name shown', REPLY, false);
    set('#j-cancel', early ? 'stopped at ' + leave + ' s' : 'name shown', early ? leave : REPLY, false);
    $('#log').textContent = early
      ? 'The user left before the reply. Without a check, this is the error.'
      : 'The reply arrived first, so all three behave the same. This is why it hides on a fast network.';
  }
  $('#n').addEventListener('input', render);
  render();
})();
