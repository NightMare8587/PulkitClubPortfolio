(() => {
  const $ = s => document.querySelector(s);
  let sent = false;
  function run() {
    sent = true;
    const share = $('#f-share').checked, check = $('#f-check').checked, late = $('#f-late').checked;
    let calls, why;
    if (share) {
      calls = late && !check ? 2 : 1;
      why = !late ? 'All five waited for the same refresh, then succeeded.'
        : check ? 'The late request saw a newer token and simply retried.'
        : 'All five succeeded, but the late 401 started a second refresh.';
    } else {
      calls = check && late ? 4 : 5;
      why = 'The same refresh token was used more than once. The server ended the session.';
    }
    $('#count').textContent = calls;
    $('#unit').textContent = (calls === 1 ? 'refresh call' : 'refresh calls') + (share ? ', still signed in' : ', logged out');
    $('#count').style.color = !share ? '#c4300a' : calls > 1 ? '#b8620a' : 'var(--green)';
    $('#log').textContent = why;
  }
  $('#a-send').addEventListener('click', run);
  ['#f-share', '#f-check', '#f-late'].forEach(id => $(id).addEventListener('change', () => sent && run()));
})();
