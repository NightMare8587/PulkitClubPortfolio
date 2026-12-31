(() => {
  const $ = s => document.querySelector(s);
  let last = null;
  function run(kind) {
    last = kind;
    const where = $('input[name=where]:checked').value;
    const kept = where === 'disk' || (where === 'saved' && kind === 'kill');
    let why;
    if (where === 'memory') why = 'The process ended and the value went with it.';
    else if (where === 'disk') why = 'Read back from storage.';
    else why = kind === 'kill'
      ? 'The system handed the saved state to the new process.'
      : 'Swiping the app away throws saved state out.';
    $('#field').textContent = kept ? '12 Park Street' : 'Empty field';
    $('#field').style.color = kept ? 'var(--green)' : '#c4300a';
    $('#log').textContent = why;
  }
  $('#a-kill').addEventListener('click', () => run('kill'));
  $('#a-swipe').addEventListener('click', () => run('swipe'));
  document.querySelectorAll('input[name=where]').forEach(i => i.addEventListener('change', () => last && run(last)));
})();
