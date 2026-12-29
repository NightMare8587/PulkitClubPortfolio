(() => {
  const $ = s => document.querySelector(s);
  let last = null;
  function run(kind) {
    last = kind;
    const guard = $('#f-btn').checked, key = $('#f-key').checked;
    let orders = 2, why;
    if (key) {
      orders = 1;
      why = kind === 'double' && guard
        ? 'The second tap never left the phone.'
        : 'The server saw the same key again and returned the first order.';
    } else if (kind === 'double' && guard) {
      orders = 1;
      why = 'The second tap was ignored. Now try the timeout.';
    } else if (kind === 'double') {
      why = 'Two taps, two requests, two orders.';
    } else {
      why = guard
        ? 'The first request had finished, so the button was free again. The server cannot know it is a retry.'
        : 'The first order was saved, the reply was lost, and the retry made another.';
    }
    $('#count').textContent = orders;
    $('#unit').textContent = orders === 1 ? 'order created' : 'orders created';
    $('#count').style.color = orders > 1 ? '#c4300a' : 'var(--green)';
    $('#log').textContent = why;
  }
  $('#a-double').addEventListener('click', () => run('double'));
  $('#a-retry').addEventListener('click', () => run('retry'));
  ['#f-btn', '#f-key'].forEach(id => $(id).addEventListener('change', () => last && run(last)));
})();
