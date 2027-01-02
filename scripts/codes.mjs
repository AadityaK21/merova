// Makes access codes for /foundry.  node scripts/codes.mjs <private folder> <prompt file> [how many new codes]
// The folder has to be outside this repository, which is public. It holds:
//   codes.txt   the codes to hand out, one per line. Anything after a space is your own note. Delete a line and run this again to cancel that code.
//               Let the script make them: a word or name you think up can be guessed
//   cloudflare.env  the private settings for Cloudflare. It has the prompt in it, so never commit or share it
import { randomInt } from 'node:crypto'; import fs from 'node:fs'; import path from 'node:path';
import { fingerprint, tidy } from '../api/_codes.js';
const stop = why => { console.error(why); process.exit(1); }, [dir, file, count = '0'] = process.argv.slice(2);
if (!dir || !file || !/^\d{1,3}$/.test(count)) stop('node scripts/codes.mjs <private folder> <prompt file> [how many new codes]');
if (!fs.existsSync(file)) stop(`There is no prompt at ${file}`);
const repo = fs.realpathSync(path.resolve(import.meta.dirname, '..')), inside = p => { const r = path.relative(repo, fs.realpathSync(p)); return !r.startsWith('..') && !path.isAbsolute(r); };
let up = path.resolve(dir); while (!fs.existsSync(up)) up = path.dirname(up); // the nearest folder that exists, so nothing is made before this check
if (inside(up) || inside(file)) stop('Keep the prompt and the codes outside this repository. It is public.');
fs.mkdirSync(dir, { recursive: true });
const list = path.join(dir, 'codes.txt'), lines = fs.existsSync(list) ? fs.readFileSync(list, 'utf8').split(/\r?\n/).filter(l => l.trim()) : [];
const A = '23456789ABCDEFGHJKMNPQRSTVWXYZ', four = () => Array.from({ length: 4 }, () => A[randomInt(A.length)]).join(''); // no 0, O, 1, I, L or U to mix up
for (let i = 0; i < +count; i++) lines.push([four(), four(), four()].join('-'));
const codes = lines.map(l => l.trim().split(/\s+/)[0]), odd = codes.find(c => tidy(c).length < 12 || c.length > 40); if (odd) stop(`"${odd}" won't do. A code needs at least 12 letters and numbers, so it can't be guessed, and at most 40 characters, so it fits the field.`);
if (!codes.length) stop('No codes yet. Say how many to make.');
// Cloudflare takes at most 5 KB per setting and 64 settings, so long ones are cut up. api/foundry.js puts them back together
const cut = (name, text) => text.match(/.{1,4800}/g).map((part, i) => `${name}${i ? `_${i + 1}` : ''}=${part}`);
const settings = [...cut('FOUNDRY_CODES', [...new Set(codes.map(c => fingerprint(c).toString('hex')))].join(',')), ...cut('FOUNDRY_PROMPT_BASE64', fs.readFileSync(file).toString('base64'))];
if (settings.length > 60) stop('Too many codes: Cloudflare allows 64 settings in all. Delete some old ones.');
fs.writeFileSync(list, lines.join('\n') + '\n'); fs.writeFileSync(path.join(dir, 'cloudflare.env'), settings.join('\n') + '\n');
console.log(`${codes.length} codes work (${count} new). Saved codes.txt and cloudflare.env in ${path.resolve(dir)}`);
