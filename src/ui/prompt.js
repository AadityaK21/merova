// A prompt page. It arrives without its prompt: the server checks the access code and only then sends the text (api/foundry.js).
import { prompt, sections } from './markdown.js';
const $ = s => document.querySelector(s), gate = $('#gate'), code = $('#code'), note = $('#gate-note'), send = gate.querySelector('button'), idle = note.textContent, text = $('#prompt'), say = $('#copied'), buttons = document.querySelectorAll('[data-copy-from]');
const tell = (t, state = '') => { note.textContent = t; note.dataset.state = state; }, refuse = t => { tell(t, 'error'); code.setAttribute('aria-invalid', 'true'); code.focus(); };
let md = '', busy = false;

gate.noValidate = true; // our own words instead of the browser's bubble
code.addEventListener('input', () => { if (busy || !note.dataset.state) return; code.removeAttribute('aria-invalid'); tell(idle); });
gate.addEventListener('submit', async e => {
  e.preventDefault(); if (busy) return; if (!code.value.trim()) return refuse('Type your access code first.');
  busy = true; tell('Checking…');
  try {
    const r = await fetch(send.getAttribute('formaction'), { method: 'POST', body: new URLSearchParams({ code: code.value }), signal: AbortSignal.timeout?.(15000) });
    if (r.ok && /^text\/plain/.test(r.headers.get('content-type'))) open(await r.text()); else if (r.status === 403) refuse("That code doesn't work. Check it and try again."); else tell("Codes can't be checked right now. Please try again later.", 'error');
  } catch { tell("Couldn't reach the server. Check your connection and try again.", 'error'); } finally { busy = false; }
});

function open(t) {
  md = t; text.innerHTML = prompt(md); $('.toc ol').innerHTML = sections(md).map(s => `<li><a href="#${s.id}">${s.name}</a></li>`).join('');
  $('.is-locked').classList.remove('is-locked'); gate.hidden = note.hidden = true; $('#copy').hidden = false; buttons[0].focus({ preventScroll: true }); say.textContent = 'The prompt is open, further down this page.';
  // mark the section you're reading, as page.js does for contents lists that are there from the start
  const links = [...document.querySelectorAll('.toc a')], heads = links.map(a => $(a.hash)), mark = () => { const k = Math.max(0, heads.findLastIndex(h => h.getBoundingClientRect().top < innerHeight * .35)); links.forEach((a, i) => a.classList.toggle('on', i === k)); }; addEventListener('scroll', mark, { passive: true }); mark();
}

// the copy buttons
buttons.forEach(b => {
  const label = b.querySelector('.btn__label'), was = label.dataset.t || label.textContent /* press.js has already split it into letters */, turn = t => b._press ? b._press.say(t) : label.textContent = t; let timer;
  b.addEventListener('click', async () => {
    b.style.minWidth = b.offsetWidth + 'px'; clearTimeout(timer);
    try { await navigator.clipboard.writeText(md); turn('Copied'); say.textContent = 'The prompt is copied.'; }
    catch { getSelection().selectAllChildren(text); turn('Now copy it'); say.textContent = 'Your browser blocked copying. The prompt is selected, so copy it yourself.'; } // no permission: select it, so one key press finishes the job
    timer = setTimeout(() => { turn(was); say.textContent = ''; }, 2600);
  });
});
