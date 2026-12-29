// Five questions, weighed. Left is quiet, right is loud; the scale's lean is the answer.
const Q = [
  ['How should it feel?', 'Calm', 'Awake'],
  ['How much should move?', 'Almost nothing', 'Almost everything'],
  ['Explain it, or show it?', 'Explain it', 'Show it'],
  ["Who's it for?", 'People who know me', "People who don't yet"],
  ['When?', "When it's right", 'As soon as it can be'],
];
const END = [
  { name: 'Quiet.', line: 'One idea a page, a lot of air, and nothing that moves without a reason.', type: 'website' },
  { name: 'Even.', line: 'Calm pages, and one moment people tell somebody about.', type: 'website' },
  { name: 'Loud.', line: 'Things to push, spin and hear. People come back to play with it.', type: 'motion' },
];
// how each answer reads once it's in the form
const NOTE = [['Calm.', 'Awake.'], ['Almost nothing moves.', 'Almost everything moves.'], ['Explain it.', 'Show it.'], ['For people who know me.', "For people who don't know me yet."]];
export function initQuiz(root, { drop = () => {}, lean = () => {}, empty = () => {}, take = () => {}, changed = () => {}, sound, calm }) {
  if (!root) return null; const $ = s => root.querySelector(s), q = $('.quiz__q'), A = [...root.querySelectorAll('.quiz__a')], end = $('.quiz__end'); let n = 0, said = [];
  const label = (b, t) => { if (b._press) b._press.say(t); else b.querySelector('.btn__label').textContent = t; };
  const show = () => { const done = n >= Q.length; q.hidden = done; A.forEach(b => { b.hidden = done; }); end.hidden = !done;
    if (!done) { q.textContent = Q[n][0]; A.forEach((b, k) => { label(b, Q[n][k + 1]); b.setAttribute('aria-label', `${Q[n][0]} ${Q[n][k + 1]}`); }); }
    else { const loud = said.filter(s => s > 0).length, r = END[loud < 2 ? 0 : loud < 4 ? 1 : 2]; $('.quiz__r').textContent = r.name; $('.quiz__s').textContent = r.line; root.result = { ...r, said }; }
    changed(); };
  const answer = side => { if (n >= Q.length || root.busy) return; const k = n; said[k] = side; root.busy = true; lean(0); drop(side, k); q.classList.add('out'); A.forEach(b => b.classList.add('out')); sound?.play('latch', k, .8, side * .5);
    // the last marble lands before the verdict is read out
    setTimeout(() => { n++; root.busy = false; q.classList.remove('out'); A.forEach(b => b.classList.remove('out')); const had = A.includes(document.activeElement); show(); if (had && n >= Q.length) $('[data-take]').focus({ preventScroll: true }); if (n >= Q.length) sound?.play('verdict', said.filter(s => s > 0).length, 1); }, calm ? 60 : k === Q.length - 1 ? 1500 : 620); };
  A.forEach(b => { const s = +b.dataset.side; b.addEventListener('click', () => answer(s)); b.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') lean(s); }); b.addEventListener('pointerleave', () => lean(0)); b.addEventListener('focus', () => lean(s)); b.addEventListener('blur', () => lean(0)); });
  $('[data-again]').addEventListener('click', () => { n = 0; said = []; empty(); sound?.play('spill', 0, 1); show(); if (root.contains(document.activeElement) || !document.activeElement) A[0].focus({ preventScroll: true }); });
  $('[data-take]').addEventListener('click', () => { const r = root.result, w = said.slice(0, 4).map((s, k) => NOTE[k][s > 0 ? 1 : 0]); take({ type: r.type, time: said[4] > 0 ? 'As soon as possible' : 'Not sure yet', idea: `The scale says ${r.name} ${w.join(' ')}\nWhat it is: ` }); });
  show(); return { get n() { return n; }, answer };
}
