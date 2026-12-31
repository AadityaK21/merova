// The words. They stand in the picture on their own, with nothing round them.
// What I say is upright. What you said leans: anything between “ ” and anything between * *.
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = x => x * x * (3 - 2 * x), FACE = '"Instrument Serif", "Iowan Old Style", Palatino, Georgia, serif';
const ruler = document.createElement('canvas').getContext('2d');
export const plain = t => t.replace(/\*/g, '').replace(/\s+/g, ' ').trim();
// rows of words, each word in upright and leaning pieces: [[text, leans], ...]
function read(text, lean) {
  let star = false, said = false; const rows = [[]]; let word = []; const end = () => { if (word.length) rows.at(-1).push(word); word = []; };
  for (const c of text) { if (c === '*') { star = !star; continue; } if (c === '\u201c') said = true; if (c === '\n') { end(); rows.push([]); continue; } if (/\s/.test(c)) { end(); continue; } const l = (star || said) !== lean; if (word.length && word.at(-1)[1] === l) word.at(-1)[0] += c; else word.push([c, l]); if (c === '\u201d') said = false; }
  end(); return rows.filter(r => r.length);
}
const wide = (words, px) => words.reduce((n, w, i) => { ruler.font = `400 ${px}px ${FACE}`; if (i) n += ruler.measureText(' ').width; return w.reduce((m, [t, l]) => { ruler.font = `${l ? 'italic ' : ''}400 ${px}px ${FACE}`; return m + ruler.measureText(t).width; }, n); }, 0);
function write(el, words) { let now = null; words.forEach((w, i) => w.forEach(([t, l], k) => { const text = (i && !k ? ' ' : '') + t; if (now && now.l === l) now.e.textContent += text; else { now = { l, e: document.createElement(l ? 'em' : 'span') }; now.e.textContent = text; el.append(now.e); } })); }
export function fill(el, text) { el.textContent = ''; write(el, read(text, false).flat()); }

export function createVoice(el, { lean = false } = {}) {
  let rows = [], key = '', last = '', box = [0, 0, 0, 0];
  function set(text, room = 9999) { // room: the widest a row may be, in points of the page
    const px = parseFloat(getComputedStyle(el).fontSize), k = [text, px, room | 0].join('|'); if (k === key) return; key = k; last = ''; el.textContent = '';
    const cut = read(text, lean).flatMap(ws => { const all = wide(ws, px); if (all <= room || ws.length < 2) return [ws]; for (let n = Math.ceil(all / room); n < 8; n++) { const out = [[]]; for (const w of ws) { const next = [...out.at(-1), w]; if (out.at(-1).length && out.length < n && wide(next, px) > all / n * 1.06) out.push([w]); else out[out.length - 1] = next; } if (out.every(r => wide(r, px) <= room)) return out; } return [ws]; });
    rows = cut.map(ws => { const e = document.createElement('span'); e.className = 'row'; write(e, ws); el.append(e, ' '); return e; }); el.classList.toggle('blank', !rows.length); measure();
  }
  const measure = () => { const q = rows.map(r => r.getBoundingClientRect()); box = q.length ? [Math.min(...q.map(r => r.left)), Math.min(...q.map(r => r.top)), Math.max(...q.map(r => r.right)), Math.max(...q.map(r => r.bottom))] : [0, 0, 0, 0]; };
  // i: how far it has been said. o: how far it has gone again. A light passes over the words, from the first to the last, both times
  function pose(i, o = 0) {
    const show = i > 0 && o < .9995 && rows.length > 0, id = show + i.toFixed(3) + '/' + o.toFixed(3); if (id === last) return; last = id; el.classList.toggle('show', show); if (!show) return;
    const n = rows.length, step = n > 1 ? .5 / (n - 1) : 0, part = n > 1 ? .5 : 1; rows.forEach((r, k) => { const a = ease(clamp((i - k * step) / part)), b = ease(clamp((o - k * step) / part)); r.style.setProperty('--a', (a * 145).toFixed(1) + '%'); r.style.setProperty('--b', (b * 145 - 45).toFixed(1) + '%'); });
  }
  return { el, set, pose, measure, get box() { return box; }, get rows() { return rows.length; } };
}
