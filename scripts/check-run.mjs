import { buildRun } from '../src/world/path.js';
const r = buildRun(), a = r.samples; const jumps = [];
for (let i = 1; i < r.count; i++) { const d = Math.hypot(a[i*4]-a[i*4-4], a[i*4+1]-a[i*4-3], a[i*4+2]-a[i*4-2]) * 120; if (d > 18) jumps.push([(i/120).toFixed(2), d.toFixed(1)]); }
console.log('duration', r.duration.toFixed(2), 'jumps over 18u/s:', JSON.stringify(jumps.slice(0, 12)));
console.log(Object.entries(r.marks).map(([k, v]) => k + ':' + v.toFixed(2)).join('  '));
