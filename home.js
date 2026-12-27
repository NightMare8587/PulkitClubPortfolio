const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const SERVICES = { mobile: 'Mobile app', web: 'Website or web app', backend: 'Backend and APIs', rescue: 'App audit and rescue', unsure: 'Not sure yet' };
const days = [];
for (let d = new Date(); days.length < 3;) { d.setDate(d.getDate() + 1); if (d.getDay() % 6) days.push(new Date(d)); }
const fmt = d => d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
const validPhone = p => /^\+?[\d\s()-]+$/.test(p.trim()) && p.replace(/\D/g, '').length >= 10;
let svc = '';
const dlg = $('#quickbook'), qf = dlg.querySelector('form'), ok = dlg.querySelector('.ok');
let slot;
function drawQuick() {
  $$('[data-quick]').forEach(box => box.replaceChildren(...days.map(d =>
    el('button', { type: 'button', textContent: fmt(d), onclick: () => openQuick(d) }))));
}
function pickDate(d) {
  slot = d;
  $('#q-dates').replaceChildren(...days.map(x => el('button', { type: 'button', textContent: fmt(x), ariaPressed: String(x === d), onclick: () => pickDate(x) })));
}
function openQuick(d = days[0], service = '') {
  if (!ok.hidden) qf.reset();
  svc = service;
  ok.hidden = true; qf.hidden = false; qf.querySelector('.err').textContent = '';
  pickDate(d);
  dlg.showModal();
}
// Every callback button opens the dialog where the visitor is, without scrolling.
$$('a[href="#book"], [data-pick]').forEach(b => b.onclick = e => { e.preventDefault(); openQuick(days[0], b.dataset.pick); });
dlg.querySelector('.x').onclick = () => dlg.close();
dlg.onclick = e => { if (e.target === dlg) dlg.close(); };
// The Web3Forms access key is public by design: it only sends mail to its owner.
const WEB3FORMS_KEY = 'e9f62f2b-1c60-4aa0-9c5c-fddb07a5a8db';
qf.onsubmit = async e => {
  e.preventDefault();
  const v = Object.fromEntries(new FormData(qf));
  if (v.botcheck) return;
  const err = qf.querySelector('.err'), btn = qf.querySelector('.btn');
  err.textContent = !v.name.trim() ? 'Add your name.' : !validPhone(v.phone) ? 'Add a valid phone number.' : '';
  if (err.textContent) return;
  const date = slot, ref = 'PC-' + Date.now().toString(36).slice(-5).toUpperCase();
  btn.disabled = true; btn.textContent = 'Sending…';
  try {
    const r = await fetch('https://api.web3forms.com/submit', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      signal: AbortSignal.timeout(15000),
      body: JSON.stringify({ access_key: WEB3FORMS_KEY, subject: `Callback request: ${v.name.trim()}, ${fmt(date)}`, from_name: 'pulkit.club callback',
        name: v.name.trim(), phone: v.phone.trim(), call_on: fmt(date), service: SERVICES[svc] || 'Not specified', about: v.about.trim() || '-', reference: ref }),
    });
    if (!(await r.json()).success) throw new Error('rejected');
    ok.replaceChildren(el('h3', { textContent: 'We’ll call you' }), el('p', { textContent: `${fmt(date)} on ${v.phone.trim()}.` }),
      el('p', { textContent: `Reference ${ref}` }), el('button', { type: 'button', className: 'btn', textContent: 'Done', onclick: () => dlg.close() }));
    qf.hidden = true; ok.hidden = false; ok.focus();
  } catch {
    err.textContent = 'Could not send. Please try again, or email contact@pulkit.club.';
  }
  btn.disabled = false; btn.textContent = 'Call me back';
};
drawQuick();
if (matchMedia('(prefers-reduced-motion: no-preference)').matches) document.documentElement.classList.add('anim');
const io = new IntersectionObserver(es => es.forEach(e => e.isIntersecting && e.target.classList.add('on')), { rootMargin: '0px 0px -30% 0px' });
$$('.panel').forEach(p => io.observe(p));
