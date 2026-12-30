// Turns a prompt's Markdown into readable HTML without losing a character. Its #, **, ` and - stay in the page, only quieter,
// so the text on screen is the file itself, and the copy button can take it straight from there.
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'), mk = s => `<span class="mk" aria-hidden="true">${s}</span>`;
const inline = s => esc(s).replace(/(`)([^`]+)`|(\*\*)(.+?)\*\*/g, (_, tick, code, stars, bold) => tick ? `<code>${mk('`')}${code}${mk('`')}</code>` : `<strong>${mk('**')}${bold}${mk('**')}</strong>`);
const slug = s => s.toLowerCase().replace(/\(.*?\)/g, '').trim().replace(/[^a-z0-9]+/g, '-');
export function prompt(md) {
  const lines = md.replace(/\r\n/g, '\n').split('\n'), kind = l => /^- /.test(l) ? 'ul' : /^\d+\. /.test(l) ? 'ol' : '';
  return lines.map((l, i) => {
    const list = kind(l), h = /^(#{1,2}) (.+)$/.exec(l);
    if (list) { const [, m, t] = /^(- |\d+\. )(.*)$/.exec(l); return `${kind(lines[i - 1] ?? '') === list ? '' : `<${list}>`}<li>${mk(m)}${inline(t)}</li>${kind(lines[i + 1] ?? '') === list ? '' : `</${list}>`}`; }
    if (h) return h[1] === '#' ? `<h2>${mk('# ')}${inline(h[2])}</h2>` : `<h3 id="${slug(h[2])}">${mk('## ')}${inline(h[2])}</h3>`;
    return !l ? '' : l === '---' ? `<p class="cutline">${mk('---')}</p>` : `<p>${inline(l)}</p>`;
  }).join('\n');
}
// its sections, for the contents list beside it
export const sections = md => [...md.matchAll(/^## (.+)$/gm)].map(([, t]) => ({ id: slug(t), name: esc(t.replace(/\s*\(.*?\)|[`*]/g, '').trim()) }));
