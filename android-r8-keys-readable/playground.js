(() => {
  const found = {
    const: 'Found in classes.dex: FAKE_const_key_111',
    build: 'Found in classes.dex: FAKE_buildconfig_key_222',
    res: 'Found in resources.pb: FAKE_resource_key_333',
    split: 'Found in classes.dex, already joined: FAKE_split_key_444',
    b64: 'Found in classes.dex: RkFLRV9iYXNlNjRfa2V5XzU1NQ== (decodes in one command)',
  };
  const log = document.querySelector('#log');
  const render = () => { log.textContent = found[document.querySelector('input[name=k]:checked').value]; };
  document.querySelectorAll('input[name=k]').forEach(i => i.addEventListener('change', render));
  render();
})();
