(() => {
  const $ = s => document.querySelector(s);
  let sent = false;
  const how = {
    launch: [10, 'Still collecting. The screen was updated 10 times while nobody could see it.'],
    when: [0, 'Your code was paused, but the producer behind the flow kept running.'],
    repeat: [0, 'Collection was cancelled at stop and started again on return.']
  };
  function run() {
    sent = true;
    const v = $('input[name=how]:checked').value, [n, why] = how[v];
    $('#count').textContent = n;
    $('#count').style.color = v === 'launch' ? '#c4300a' : v === 'when' ? '#b8620a' : 'var(--green)';
    $('#log').textContent = why;
  }
  $('#a-away').addEventListener('click', run);
  document.querySelectorAll('input[name=how]').forEach(i => i.addEventListener('change', () => sent && run()));
})();
